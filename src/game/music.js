// src/game/music.js: plays the loop that belongs to what you're doing. It's off until you turn it on,
// and nothing is downloaded before that. No React in here.
import { LOOP_SECONDS, TRACKS } from "../music/tracks.js";
import { readMusic, storeMusic } from "./storage.js";

// In seconds. `filled` and `empty` are for the drums, when there's oil again and when it runs out.
const FADE = { start: 0.6, next: 1.5, stop: 0.3, filled: 0.8, empty: 1.7 };

export function createMusic() {
  // status: quiet, loading, playing or failed. Quiet with `on` means it's waiting for the first click,
  // because browsers don't allow any sound before that.
  let view = { on: readMusic(), status: "quiet", name: "" };
  let activityId = null;
  let oil = false;
  let film = null;  // while the intro plays: () => how many seconds in it is
  let ctx = null;
  let voice = null; // what you hear: { track, out, startedAt, sources, drums }
  let turn = 0;     // counts requests, so only the newest one gets to play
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

  function ramp(gain, to, seconds) {
    const from = gain.value;
    gain.cancelScheduledValues(ctx.currentTime);
    gain.setValueAtTime(from, ctx.currentTime);
    gain.linearRampToValueAtTime(to, ctx.currentTime + seconds);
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
    const when = Math.max(to.startedAt, ctx.currentTime + 0.05);
    source.start(when, source.loopStart + ((when - to.startedAt) % LOOP_SECONDS));
    to.sources.push(source);
    return fader.gain;
  }

  function hush(old, seconds) {
    if (!old) return;
    ramp(old.out.gain, 0, seconds);
    for (const source of old.sources) source.stop(ctx.currentTime + seconds + 0.05);
  }

  // The intro has its own music, drums included, whatever the player is doing.
  const track = () => TRACKS[film ? "meditation" : activityId];
  const hasOil = () => oil || film !== null;

  /** Brings in the track that belongs here. */
  async function play() {
    const next = track();
    if (!next) return;
    const mine = ++turn;
    if (navigator.audioSession) navigator.audioSession.type = "playback"; // iPhones: also with the ringer off
    ctx ??= new AudioContext({ latencyHint: "playback", sampleRate: 44100 });
    ctx.resume();
    if (voice?.track === next) {
      show({ status: "playing", name: next.name });
      return;
    }
    if (!voice) show({ status: "loading", name: next.name });
    try {
      const base = await load(next.base);
      if (mine !== turn) return;
      const before = voice;
      // The film doesn't wait for the download, so its music joins in where the film is by now.
      voice = { track: next, out: ctx.createGain(), startedAt: ctx.currentTime + 0.05 - (film?.() ?? 0), sources: [], drums: null };
      voice.out.gain.value = 0;
      voice.out.connect(ctx.destination);
      addLayer(voice, base, 1);
      hush(before, FADE.next);
      ramp(voice.out.gain, 1, before ? FADE.next : FADE.start);
      show({ status: "playing", name: next.name });
      matchLamp();
    } catch (error) {
      if (mine !== turn) return;
      console.warn("The music didn't load.", error.message);
      if (!voice) show({ status: "failed" }); // otherwise the track before it just goes on
    }
  }

  /** The drums play only while there's oil in the lamp. */
  async function matchLamp() {
    const now = voice;
    if (!now) return;
    if (now.drums) {
      ramp(now.drums, hasOil() ? 1 : 0, hasOil() ? FADE.filled : FADE.empty);
    } else if (hasOil() && !now.fetching) {
      now.fetching = true;
      try {
        const drums = await load(now.track.drums);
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
    hush(voice, FADE.stop);
    voice = null;
    show({ status: "quiet" });
    setTimeout(() => { if (view.status === "quiet") ctx?.suspend(); }, 500); // no work for the phone while it's off
  }

  /** Any click will do to start it after a reload. Also when a phone call has interrupted it. */
  function wake(event) {
    if (!view.on || event.target.closest?.(".music")) return; // that button decides for itself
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

    /** What the player is doing, and whether there's oil in their lamp. */
    follow(nextActivityId, nextOil) {
      const newTrack = TRACKS[nextActivityId] !== TRACKS[activityId];
      const hasChanged = nextOil !== oil;
      activityId = nextActivityId;
      oil = nextOil;
      if (film) return;
      if (view.status === "quiet") show({ name: TRACKS[activityId]?.name ?? "" });
      else if (newTrack) play();
      else if (hasChanged) matchLamp();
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
        show({ on: false, name: TRACKS[activityId]?.name ?? "" });
      }
    },

    toggle() {
      if (view.on && (view.status === "loading" || view.status === "playing")) {
        storeMusic(false);
        silence();
        show({ on: false });
      } else {
        storeMusic(true);
        show({ on: true });
        play();
      }
    },
  };
}
