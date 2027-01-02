// src/game/strings.js: a plucked string for every cut, so a row is a small melody and can be remembered with the ears, too, and for
// every word while you meditate, for every cup of tea, and for every dummy. All
// four belong to the scale of Neon Kata, whatever part of the song is playing. Made up on the spot, there's nothing to download.
const NOTES = { D: 220, L: 293.66, R: 329.63, U: 440 }; // A, D, E and A
const CALM = [293.66, 311.13, 392, 440, 466.16, 587.33]; // D, E flat, G, A, B flat and D: the scale of the songs for meditation
const WRONG = 116.54; // and the B flat that doesn't
const RINGS = 1.1;    // seconds

/** A string that was plucked: noise that runs in a circle and gets softer and duller each time (Karplus and Strong). */
function paint(ctx, pitch, dull) {
  const length = Math.round(ctx.sampleRate * RINGS);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const out = buffer.getChannelData(0);
  const turn = Math.round(ctx.sampleRate / pitch);
  let seed = 1;
  const noise = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
  for (let i = 0; i < length; i += 1) {
    out[i] = i < turn ? noise() * 0.5 : dull * 0.5 * (out[i - turn] + out[i - turn + 1]);
  }
  for (let i = 0; i < 400; i += 1) out[length - 1 - i] *= i / 400; // no click at the end
  return buffer;
}

export function createStrings() {
  // One of its own: the one for the music may be late by a tenth of a second, and a cut has to be heard when it's made.
  let ctx = null;
  const painted = new Map();

  function play(pitch, volume, { dull = 0.994, after = 0 } = {}) {
    ctx ??= new AudioContext({ latencyHint: "interactive" });
    if (ctx.state === "suspended") ctx.resume();
    const name = `${pitch} ${dull}`;
    if (!painted.has(name)) painted.set(name, paint(ctx, pitch, dull));
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = painted.get(name);
    gain.gain.value = volume;
    source.connect(gain).connect(ctx.destination);
    source.start(ctx.currentTime + after);
  }

  /** Water into a cup: the sound goes up while it fills. @param higher how much higher than the biggest one, in steps */
  function trickle(higher) {
    ctx ??= new AudioContext({ latencyHint: "interactive" });
    if (ctx.state === "suspended") ctx.resume();
    const [starts, lasts] = [ctx.currentTime + 0.26, 0.42];
    const length = Math.round(ctx.sampleRate * lasts);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const out = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) out[i] = (Math.random() * 2 - 1) * Math.min(1, i / 600, (length - i) / 2400);
    const source = ctx.createBufferSource(), cup = ctx.createBiquadFilter(), gain = ctx.createGain();
    source.buffer = buffer;
    cup.type = "bandpass";
    cup.Q.value = 9;
    cup.frequency.setValueAtTime(520 * 1.12 ** higher, starts);
    cup.frequency.exponentialRampToValueAtTime(1500 * 1.12 ** higher, starts + lasts);
    gain.gain.value = 0.5;
    source.connect(cup).connect(gain).connect(ctx.destination);
    source.start(starts);
  }

  return {
    /** A cup is filled, and it was the right one. @param pot 0 to 2, so each has its own note */
    pour(pot) {
      trickle(pot);
      play(CALM[[0, 2, 3][pot]], 0.26, { dull: 0.997, after: 0.66 });
    },
    /** @param isMine louder than when it's only shown */
    cut: (cut, isMine) => play(NOTES[cut], isMine ? 0.5 : 0.3),
    /** One for every word that comes back to you. @param n the how many-th it is. It goes up and comes down again */
    word: (n) => play(CALM[n % 10 < 6 ? n % 10 : 10 - (n % 10)], 0.28, { dull: 0.997 }),
    calm() { [0, 3, 5].forEach((note, n) => play(CALM[note], 0.26, { dull: 0.997, after: 0.12 + n * 0.2 })); },
    miss: () => play(WRONG, 0.5, { dull: 0.93 }),
    done() { [NOTES.D, NOTES.R, NOTES.U, NOTES.R * 2].forEach((pitch, n) => play(pitch, 0.32, { after: 0.12 + n * 0.09 })); },
    stop() { ctx?.close(); ctx = null; painted.clear(); },
  };
}
