// src/game/music.js: plays the songs that belong to what you're doing. It's off until you turn it on, and
// nothing is downloaded before that. No React in here.
//
// The songs of an activity share their tempo, their key and their length, and each ends on the chord that
// leads home. So one can follow the other exactly where it would have started over: at the seam.
//
// Outside there's one song for everything, and it never stops: it goes on out there while you're in, so you
// come out into the middle of it. A new belt brings another mix of it, which takes over at the same spot.
import { ACTIVITIES } from "../../shared/rules.js";
import { THEME } from "../../shared/world.js";
import { LOOP_SECONDS, RECORDINGS, THEME_RECORDINGS } from "../music/tracks.js";
import { readHeard, readMusic, readPicks, storeHeard, storeMusic, storePicks } from "./storage.js";

export const SHUFFLE = "shuffle";
export const OUTSIDE = "outside"; // where the theme plays. In the choices of songs it stands next to the activities
export const INSIDE = "inside";   // the choice out there for somebody who'd rather keep the songs from inside
const FILM = { activityId: "meditation", song: "midnight-oil" }; // the intro has this song, whatever the player is doing

// In seconds. `filled` and `empty` are for the drums, when there's oil again and when it runs out.
const FADE = { start: 0.6, next: 1.5, stop: 0.3, filled: 0.8, empty: 1.7 };
// At a seam the old song goes on under the new one for a moment. Its drums don't, or there'd be two of them.
// And the new one comes in a blink early, with the very end of its own loop. Started cold, it would click.
const SEAM = { song: 0.8, drums: 0.05, early: 0.012 };
const LOOK_AHEAD = 20; // how long before a seam the next song is chosen and downloaded
const LINE_UP = 1.5;   // and how long before it everything is set, because a hidden page wakes up only once a second
const TWICE = 2;       // how often a song may come in a row when it's shuffled

export function createMusic() {
  // status: quiet, loading, playing or failed. Quiet with `on` means it's waiting for the first click,
  // because browsers don't allow any sound before that.
  let view = { on: readMusic(), status: "quiet", name: "", song: null, pick: SHUFFLE, pickOutside: readPicks()[OUTSIDE] ?? THEME.id, heard: readHeard() };
  let picks = readPicks();
  let activityId = null;
  let songs = [];     // ids of what's unlocked for this activity
  let band = null;    // outside: the belt of whoever joined the band last
  let outsideSince = null; // when the theme began. From then on it goes on, whether you're out there or not
  let oil = false;
  let film = null;    // while the intro plays: () => how many seconds in it is
  let ctx = null;
  let voice = null;   // what you hear: { song, out, startedAt, endsAt, sources, drums }
  let leaving = null; // the one before it, as long as it can still be heard
  let coming = null;  // what has been chosen for the next seam: { song, base, drums }
  let played = [];    // the last few songs, newest first
  let turn = 0;       // counts requests, so only the newest one gets to play
  let timer = null;
  const listeners = new Set();

  function show(change) {
    view = { ...view, ...change };
    for (const listener of listeners) listener();
  }

  async function load(url) {
    const answer = await fetch(url);
    if (!answer.ok) throw new Error(`${url} answered ${answer.status}`);
    return ctx.decodeAudioData(await answer.arrayBuffer());
  }

  function ramp(gain, to, seconds, when = ctx.currentTime) {
    const from = gain.value;
    gain.cancelScheduledValues(ctx.currentTime);
    gain.setValueAtTime(from, when);
    gain.linearRampToValueAtTime(to, when + seconds);
  }

  /** @param startedAt when its first beat is. @param early how much sooner it can already be heard */
  function createVoice(song, startedAt, early = 0) {
    const out = ctx.createGain();
    out.connect(ctx.destination);
    return { song, out, startedAt, early, endsAt: startedAt + LOOP_SECONDS, sources: [], drums: null };
  }

  /** Adds a recording to a voice, in step with what's already playing there. @returns its volume */
  function addLayer(to, buffer, volume) {
    const source = ctx.createBufferSource();
    const fader = ctx.createGain();
    fader.gain.value = volume;
    source.buffer = buffer;
    source.loop = true;
    // Some browsers keep the hidden lead at both ends of an MP3. Then the loop starts inside it.
    source.loopStart = buffer.duration > LOOP_SECONDS + 0.01 ? 0.08 : 0;
    source.loopEnd = source.loopStart + LOOP_SECONDS;
    source.connect(fader).connect(to.out);
    const when = Math.max(to.startedAt - to.early, ctx.currentTime + 0.05);
    source.start(when, source.loopStart + ((when - to.startedAt + LOOP_SECONDS) % LOOP_SECONDS));
    to.sources.push(source);
    return fader.gain;
  }

  function hush(old, seconds, when = ctx?.currentTime) {
    if (!old) return;
    ramp(old.out.gain, 0, seconds, when);
    for (const source of old.sources) source.stop(when + seconds + 0.05);
  }

  const hasOil = () => oil || film !== null;
  const hearsTheme = () => band !== null && !film && picks[OUTSIDE] !== INSIDE;
  const themeBy = (who) => `${THEME.id}:${who}`;
  const isTheme = (song) => song?.startsWith(`${THEME.id}:`) ?? false;
  const baseOf = (song) => (isTheme(song) ? THEME_RECORDINGS[song.split(":")[1]] : RECORDINGS[song].base);
  const nameOf = (song) => (isTheme(song) ? THEME.name : Object.values(ACTIVITIES).flatMap((activity) => activity.songs).find(({ id }) => id === song)?.name ?? "");
  const pickOf = () => (songs.includes(picks[activityId]) ? picks[activityId] : SHUFFLE);

  /** Any song that's unlocked. The longer one hasn't played, the more likely it is, and none comes three times in a row. */
  function draw() {
    const choices = songs.filter((song) => songs.length === 1 || played.slice(0, TWICE).filter((one) => one === song).length < TWICE);
    const weights = choices.map((song) => 1 + (played.includes(song) ? played.indexOf(song) : songs.length));
    let left = Math.random() * weights.reduce((sum, n) => sum + n, 0);
    return choices.find((_, i) => (left -= weights[i]) < 0) ?? choices.at(-1);
  }

  /** What should be playing now. What already plays goes on if it fits. */
  function wanted() {
    if (film) return FILM.song;
    if (hearsTheme()) return themeBy(band);
    if (pickOf() !== SHUFFLE) return pickOf();
    return songs.includes(voice?.song) ? voice.song : draw();
  }

  function announce(song) {
    if (!isTheme(song)) played = [song, ...played].slice(0, 6);
    if (!view.heard.includes(song)) {
      show({ heard: [...view.heard, song] });
      storeHeard(view.heard);
    }
    show({ status: "playing", song, name: nameOf(song) });
  }

  /** Brings in the song that belongs here. */
  async function play() {
    const next = wanted();
    if (!next) return;
    const mine = ++turn;
    coming = null;
    if (navigator.audioSession) navigator.audioSession.type = "playback"; // iPhones: also with the ringer off
    ctx ??= new AudioContext({ latencyHint: "playback", sampleRate: 44100 });
    ctx.resume();
    if (voice?.song === next) {
      show({ status: "playing", song: next, name: nameOf(next) });
      lookAhead();
      return;
    }
    if (!voice) show({ status: "loading", name: nameOf(next) });
    try {
      const base = await load(baseOf(next));
      if (mine !== turn) return;
      const before = voice;
      // The film doesn't wait for the download, so its music joins in where the film is by now. And the theme where it is.
      const soon = ctx.currentTime + 0.05;
      if (isTheme(next)) outsideSince ??= soon;
      voice = createVoice(next, isTheme(next) ? soon - ((soon - outsideSince) % LOOP_SECONDS) : soon - (film?.() ?? 0));
      voice.out.gain.value = 0;
      addLayer(voice, base, 1);
      hush(leaving, FADE.stop);
      hush(before, FADE.next);
      leaving = before;
      ramp(voice.out.gain, 1, before ? FADE.next : FADE.start);
      announce(next);
      matchLamp();
      lookAhead();
    } catch (error) {
      if (mine !== turn) return;
      console.warn("The music didn't load.", error.message);
      if (!voice) show({ status: "failed" }); // otherwise the song before it just goes on
    }
  }

  // ---- from one song to the next -------------------------------------------------

  /** Sleeps until the next seam is near, then chooses what comes after it. A song that stays simply loops. */
  function lookAhead() {
    clearTimeout(timer);
    if (!voice || film) return;
    const now = voice;
    while (now.endsAt < ctx.currentTime + LINE_UP) now.endsAt += LOOP_SECONDS; // slept through it
    const wait = now.endsAt - LOOK_AHEAD - ctx.currentTime;
    if (wait > 0) {
      timer = setTimeout(lookAhead, wait * 1000 + 20);
      return;
    }
    const song = hearsTheme() ? themeBy(band) : pickOf() === SHUFFLE ? draw() : pickOf();
    if (song === now.song) stay(now);
    else fetchFor(now, song);
  }

  /** Once more from the top. */
  function stay(now) {
    coming = null;
    now.endsAt += LOOP_SECONDS;
    if (!isTheme(now.song)) played = [now.song, ...played].slice(0, 6);
    lookAhead();
  }

  async function fetchFor(now, song) {
    const mine = (coming = { song });
    try {
      mine.base = await load(baseOf(song));
      if (coming === mine && hasOil() && !isTheme(song)) mine.drums = await load(RECORDINGS[song].drums);
    } catch {
      if (coming === mine) stay(now); // the song that's playing just starts over
      return;
    }
    if (coming === mine) lineUp(now, mine);
  }

  /** Waits for the last moment, in case somebody changes their mind, and then puts one song behind the other. */
  function lineUp(now, next) {
    clearTimeout(timer);
    const wait = now.endsAt - LINE_UP - ctx.currentTime;
    if (wait > 0.05) {
      timer = setTimeout(() => lineUp(now, next), wait * 1000);
      return;
    }
    if (now.endsAt < ctx.currentTime + 0.1) { // the download was too slow. Next time it comes out of the cache
      stay(now);
      return;
    }
    coming = null;
    hush(leaving, FADE.stop);
    leaving = now;
    voice = createVoice(next.song, now.endsAt, SEAM.early);
    voice.out.gain.value = 0;
    ramp(voice.out.gain, 1, SEAM.early, now.endsAt - SEAM.early);
    addLayer(voice, next.base, 1);
    if (next.drums && hasOil()) voice.drums = addLayer(voice, next.drums, 1);
    if (now.drums) ramp(now.drums, 0, SEAM.drums, now.endsAt);
    hush(now, SEAM.song, now.endsAt);
    announce(next.song);
    matchLamp();
    lookAhead();
  }

  /** The drums play only while there's oil in the lamp. Outside, the band doesn't know about your lamp. */
  async function matchLamp() {
    const now = voice;
    if (!now || isTheme(now.song)) return;
    if (now.drums) {
      ramp(now.drums, hasOil() ? 1 : 0, hasOil() ? FADE.filled : FADE.empty);
    } else if (hasOil() && !now.fetching) {
      now.fetching = true;
      try {
        const drums = await load(RECORDINGS[now.song].drums);
        if (now !== voice) return;
        now.drums = addLayer(now, drums, 0);
        matchLamp();
      } catch {
        now.fetching = false; // it goes on without them, and tries again when the lamp is next filled
      }
    }
  }

  function silence() {
    turn += 1;
    clearTimeout(timer);
    coming = null;
    hush(leaving, FADE.stop);
    hush(voice, FADE.stop);
    voice = null;
    leaving = null;
    show({ status: "quiet", song: null });
    setTimeout(() => { if (view.status === "quiet") ctx?.suspend(); }, 500); // no work for the phone while it's off
  }

  function turnOn() {
    storeMusic(true);
    show({ on: true });
    play();
  }

  /** Any click will do to start it after a reload. Also when a phone call has interrupted it. */
  function wake(event) {
    if (!view.on || event.target.closest?.(".music, .songs")) return; // those decide for themselves
    if (view.status === "quiet") play();
    else if (ctx && ctx.state !== "running") ctx.resume();
  }

  return {
    start() {
      window.addEventListener("click", wake);
      window.addEventListener("keydown", wake);
    },
    stop() {
      window.removeEventListener("click", wake);
      window.removeEventListener("keydown", wake);
      if (voice) silence();
    },
    getView: () => view,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    /**
     * What the player is doing, whether there's oil in their lamp, and the ids of the songs they have for it.
     * @param nextBand who's in the band by now, while they're outside. Otherwise null
     */
    follow(nextActivityId, nextOil, nextSongs, nextBand = null) {
      const before = hearsTheme() ? band : activityId;
      const hasChanged = nextOil !== oil;
      activityId = nextActivityId;
      oil = nextOil;
      songs = nextSongs;
      band = nextBand;
      const isNew = before !== (hearsTheme() ? band : activityId);
      show({ pick: pickOf() });
      if (film) return;
      if (isNew && view.status !== "quiet") play();
      else if (hasChanged) matchLamp();
    },

    /** @param song an id, or SHUFFLE. Choosing something turns the music on, too */
    choose(song) {
      picks = { ...picks, [activityId]: song };
      storePicks(picks);
      show({ pick: pickOf() });
      turnOn();
    },

    /** What plays outside. @param song the theme's id, or INSIDE for what would play in there */
    chooseOutside(song) {
      picks = { ...picks, [OUTSIDE]: song };
      storePicks(picks);
      show({ pickOutside: song });
      turnOn();
    },

    /**
     * Plays Midnight Oil from its start while the intro runs. Afterwards it goes on only for someone who has
     * the music on anyway. @param seconds () => how far the intro is, or null when it's over
     */
    score(seconds) {
      film = seconds;
      if (film) {
        if (voice) silence();
        show({ on: true });
        play();
      } else if (view.on && readMusic()) {
        play();
        matchLamp();
      } else {
        if (voice || view.status === "loading") silence();
        show({ on: false });
      }
    },

    toggle() {
      if (view.on && (view.status === "loading" || view.status === "playing")) {
        storeMusic(false);
        silence();
        show({ on: false });
      } else {
        turnOn();
      }
    },
  };
}
