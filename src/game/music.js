// src/game/music.js: plays the songs that belong to what you're doing. It's off until you turn it on, and
// nothing is downloaded before that. No React in here.
//
// The songs of an activity share their tempo, their key and their length, and each ends on the chord that
// leads home. So one can follow the other exactly where it would have started over: at the seam.
//
// Outside each place has its song, mostly the same one, and it never stops: it goes on out there while you're in, so
// you come out into the middle of it. And while the menu is open, the theme starts small and grows.
import { ACTIVITIES } from "../../shared/rules.js";
import { SONGS_OF_PLACES, THEME } from "../../shared/world.js";
import { LOOP_SECONDS, MENU_RECORDING, RECORDINGS, RECORDINGS_OUTSIDE } from "../music/tracks.js";
import { readHeard, readMusic, readPicks, storeHeard, storeMusic, storePicks } from "./storage.js";

export const SHUFFLE = "shuffle";
export const OUTSIDE = "outside"; // in the choices of songs it stands next to the activities
export const THERE = "there";     // the choice for what plays out there
export const INSIDE = "inside";   // and for somebody who'd rather keep the songs from inside
const FILM = { activityId: "meditation", song: "midnight-oil" }; // the intro has this song, whatever the player is doing

// In seconds. `filled` and `empty` are for the drums, when there's oil again and when it runs out.
const FADE = { start: 0.6, next: 1.5, stop: 0.3, filled: 0.8, empty: 1.7, menu: 0.9 };
// At a seam the old song goes on under the new one for a moment. Its drums don't, or there'd be two of them.
// And the new one comes in a blink early, with the very end of its own loop. Started cold, it would click.
const SEAM = { song: 0.8, drums: 0.05, early: 0.012 };
const LOOK_AHEAD = 20; // how long before a seam the next song is chosen and downloaded
const LINE_UP = 1.5;   // and how long before it everything is set, because a hidden page wakes up only once a second
const TWICE = 2;       // how often a song may come in a row when it's shuffled

export function createMusic() {
  // status: quiet, loading, playing or failed. Quiet with `on` means it's waiting for the first click,
  // because browsers don't allow any sound before that.
  let view = { on: readMusic(), status: "quiet", name: "", song: null, pick: SHUFFLE, pickOutside: readPicks()[OUTSIDE] ?? THERE, heard: readHeard() };
  let picks = readPicks();
  let activityId = null;
  let songs = [];     // ids of what's unlocked for this activity
  let there = null;   // outside: the recording that plays where you are
  const since = {};   // when each song outside began, by its name. From then on it goes on, whether you're there or not
  let oil = false;
  let film = null;    // while the intro plays: () => how many seconds in it is
  let ctx = null;
  let room = null;    // the volume of everything but the menu. It goes on silently while the menu plays
  let menu = null;    // the menu's music while it's open: { out, source, startedAt }, or {} while it's loading
  let isAside = false; // while a game in the arcade is open, nothing of ours is heard
  let menuAt = 0;     // how far it was when the menu was last closed. It goes on from there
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
    out.connect(room);
    return { song, out, startedAt, early, endsAt: startedAt + LOOP_SECONDS, sources: [], drums: null };
  }

  function createLoop(buffer) {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    // Some browsers keep the hidden lead at both ends of an MP3. Then the loop starts inside it.
    source.loopStart = buffer.duration > LOOP_SECONDS + 0.01 ? 0.08 : 0;
    source.loopEnd = source.loopStart + LOOP_SECONDS;
    return source;
  }

  /** Adds a recording to a voice, in step with what's already playing there. @returns its volume */
  function addLayer(to, buffer, volume) {
    const source = createLoop(buffer);
    const fader = ctx.createGain();
    fader.gain.value = volume;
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
  const hearsOutside = () => there !== null && !film && picks[OUTSIDE] !== INSIDE;
  const isOutside = (song) => Object.hasOwn(RECORDINGS_OUTSIDE, song ?? "");
  const baseOf = (song) => RECORDINGS_OUTSIDE[song] ?? RECORDINGS[song].base;
  const nameOutside = (song) => Object.values(SONGS_OF_PLACES).find(({ id }) => id === song)?.name ?? THEME.name;
  const nameOf = (song) => (isOutside(song) ? nameOutside(song) : Object.values(ACTIVITIES).flatMap((activity) => activity.songs).find(({ id }) => id === song)?.name ?? "");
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
    if (hearsOutside()) return there;
    if (pickOf() !== SHUFFLE) return pickOf();
    return songs.includes(voice?.song) ? voice.song : draw();
  }

  function announce(song) {
    if (!isOutside(song)) played = [song, ...played].slice(0, 6);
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
    if (!ctx) {
      ctx = new AudioContext({ latencyHint: "playback", sampleRate: 44100 });
      room = ctx.createGain();
      room.gain.value = roomLevel();
      room.connect(ctx.destination);
    }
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
      // The film doesn't wait for the download, so its music joins in where the film is by now. And a song outside where it is.
      const soon = ctx.currentTime + 0.05;
      if (isOutside(next)) since[nameOf(next)] ??= soon;
      voice = createVoice(next, isOutside(next) ? soon - ((soon - since[nameOf(next)]) % LOOP_SECONDS) : soon - (film?.() ?? 0));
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

  // How loud everything but the menu is, and the menu: never both, and neither while we've stepped aside.
  const roomLevel = () => (isAside || menu?.source ? 0 : 1);
  const menuLevel = () => (isAside ? 0 : 1);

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
    const song = hearsOutside() ? there : pickOf() === SHUFFLE ? draw() : pickOf();
    if (song === now.song) stay(now);
    else fetchFor(now, song);
  }

  /** Once more from the top. */
  function stay(now) {
    coming = null;
    now.endsAt += LOOP_SECONDS;
    if (!isOutside(now.song)) played = [now.song, ...played].slice(0, 6);
    lookAhead();
  }

  async function fetchFor(now, song) {
    const mine = (coming = { song });
    try {
      mine.base = await load(baseOf(song));
      if (coming === mine && hasOil() && !isOutside(song)) mine.drums = await load(RECORDINGS[song].drums);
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
    if (!now || isOutside(now.song)) return;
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

  // ---- the menu ------------------------------------------------------------------

  /** What was playing steps back, and the menu's music goes on where it was, or where the same song is outside. */
  async function playMenu() {
    if (menu || film || view.status !== "playing") return;
    const mine = (menu = {});
    try {
      const buffer = await load(MENU_RECORDING);
      if (menu !== mine) return;
      const soon = ctx.currentTime + 0.05;
      const at = voice?.song === THEME.id ? (soon - voice.startedAt) % LOOP_SECONDS : menuAt;
      Object.assign(mine, { out: ctx.createGain(), source: createLoop(buffer), startedAt: soon - at });
      mine.out.gain.value = 0;
      mine.out.connect(ctx.destination);
      mine.source.connect(mine.out);
      mine.source.start(soon, mine.source.loopStart + at);
      ramp(mine.out.gain, menuLevel(), FADE.menu);
      ramp(room.gain, 0, FADE.menu);
    } catch {
      if (menu === mine) menu = null; // then there's simply no music for the menu this time
    }
  }

  function leaveMenu(seconds = FADE.menu) {
    const old = menu;
    menu = null;
    if (!old?.source) return;
    menuAt = (ctx.currentTime - old.startedAt) % LOOP_SECONDS;
    ramp(old.out.gain, 0, seconds);
    old.source.stop(ctx.currentTime + seconds + 0.05);
    ramp(room.gain, roomLevel(), seconds);
  }

  function silence() {
    leaveMenu(FADE.stop);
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

  /** Somebody chose what to hear, so that's what they hear, also in the menu. */
  function turnOn() {
    leaveMenu();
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
     * @param nextThere the recording that plays where they are, while they're outside. Otherwise null
     */
    follow(nextActivityId, nextOil, nextSongs, nextThere = null) {
      const before = hearsOutside() ? there : activityId;
      const hasChanged = nextOil !== oil;
      activityId = nextActivityId;
      oil = nextOil;
      songs = nextSongs;
      there = nextThere;
      const isNew = before !== (hearsOutside() ? there : activityId);
      show({ pick: pickOf() });
      if (film) return;
      if (isNew && view.status !== "quiet") play();
      else if (hasChanged) matchLamp();
    },

    /** When a beat of the song for this activity is, in the time of performance.now(), or null if something else is playing. */
    beatOf(id) {
      if (!ctx || ctx.state !== "running" || menu || !voice || !ACTIVITIES[id].songs.some((song) => song.id === voice.song)) return null;
      return performance.now() + (voice.startedAt - ctx.currentTime + (ctx.outputLatency || ctx.baseLatency || 0)) * 1000;
    },

    /** Fades out like for the menu, while something else wants to be heard, and back in afterwards. */
    stepAside(aside) {
      if (aside === isAside) return;
      isAside = aside;
      if (!ctx) return;
      ramp(room.gain, roomLevel(), FADE.menu);
      if (menu?.source) ramp(menu.out.gain, menuLevel(), FADE.menu);
    },

    /** The menu has its own music, if there was any when it opened. */
    openMenu(isOpen) {
      if (isOpen) playMenu();
      else leaveMenu();
    },

    /** @param song an id, or SHUFFLE. Choosing something turns the music on, too */
    choose(song) {
      picks = { ...picks, [activityId]: song };
      storePicks(picks);
      show({ pick: pickOf() });
      turnOn();
    },

    /** What plays outside. @param song THERE, or INSIDE for what would play in there */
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
