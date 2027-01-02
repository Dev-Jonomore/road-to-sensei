// src/scene/pixel/machine/machine.js: the drinks machine from close up. A coin goes in, and nobody tells you what's in the cans. No React.
//
// Like arrive.js this draws on a small canvas where one unit is one pixel of the art, and the browser enlarges it by a whole number.
// What comes out is not decided in here: press() begins, the machine hums for as long as it takes, and give() says what it was.
// Positions on the machine are cells of machine.png, everything else is cells of back.png.
import catUrl from "../cat.png";
import backUrl from "./back.png";
import groveUrl from "./grove.png";
import heldUrl from "./held.png";
import machineUrl from "./machine.png";
import partsUrl from "./parts.png";
import { BELTS } from "../belts.js";
import { SKINS, dye, layer } from "../outside/people.js";
import { FINDS, FINDS_URL } from "./finds.js";

const ROOM = { width: 400, height: 340, middle: 200, center: 158 };
const SEEN = { width: 130, height: 190 }; // what every screen has to show, around the middle
const BODY = { x: 154, y: 80, width: 92, height: 150 };
const WINDOW = { x: 7, y: 18, width: 59, height: 84 };
const SLOT = { x: 9, y: 20, across: 14, down: 28, width: 11, height: 17, columns: 4, strip: 21, high: 7 }; // strip: from the top of a row to its buttons
const SLOTS = 12;
const DISPLAY = { x: 73, y: 22, width: 12, height: 9 };
const SLIT = [78.5, 43]; // where the coin goes in
const TRAY = { x: 74, y: 86, width: 10, height: 10 }; // where it comes back out
const FLAP = { x: 15, y: 112, width: 56, height: 17 };
const CAT = { x: 137, y: 193, width: 36, height: 44, waist: 24 };
const HAND = { cut: [0, 0, 70, 200], palm: [38, 20], in: 0.62 }; // in: how big it is while it's as far away as the flap
const LEG = { cut: [71, 0, 176, 46], sole: [226, 176] };
const SIGN = [71, 47, 11, 19]; // sold out
const HOLDS = [200, 166]; // the lowest row of what is held up

// Seconds.
const FLIES = 0.5; // the coin, from you to the slot
const TIPS = 0.3; // over the edge
const CLICKS = 0.16;
const HUMS = 0.7; // at least
const LEANS = 0.36;
const SHOWS = 2;
const KICKS = { in: 0.17, stays: 0.12, out: 0.4 };
const STARES = { machine: 0.9, you: 2 }; // the cat, when nothing came

const CANS = [["#e8596a", "#b92f52", "#741b42"], ["#4fc3c9", "#2a8796", "#1b4f6c"], ["#a87be0", "#7449b6", "#45297c"]];
const GOLD = ["#fff09a", "#eeb52c", "#a8661c"];
const INK = "#120a1e";
/** Whose hand isn't like everybody else's: from dark to light. */
const HANDS = { cat: ["#17131c", "#26202c", "#372f3c", "#4b4250"], robot: ["#26305e", "#40558c", "#6d8cc0", "#a9c8e8"] };

const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const soft = (t) => t * t * (3 - 2 * t);
const mix = (from, to, part) => from + (to - from) * part;
const towards = (value, goal, step) => value + clamp(goal - value, -step, step);
const wrap = (value, size) => ((value % size) + size) % size;
/** Always the same number between 0 and 1 for the same n. */
const chance = (n) => Math.abs(Math.sin(n * 127.1 + 11.7) * 43758.5) % 1;
/** The 2 x 2 pattern between two steps of light. */
const pattern = (x, y) => [0.125, 0.625, 0.875, 0.375][(y % 2) * 2 + (x % 2)];
const placeOf = (slot) => [SLOT.x + (slot % SLOT.columns) * SLOT.across, SLOT.y + Math.floor(slot / SLOT.columns) * SLOT.down];

/** Not with decode(): when nothing else moves on the page, it sometimes never answers. */
const load = (url) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error(`no picture at ${url}`));
  image.src = url;
});

function sheet(width, height) {
  const canvas = layer(width, height);
  const c = canvas.getContext("2d", { willReadFrequently: true });
  const dot = (x, y, wide, tall, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, wide, tall);
  };
  return { canvas, c, dot };
}

// ---- painted once --------------------------------------------------------------

/** A can with nothing on it but a question mark: [standing, lying, behind another one] */
function paintCan([light, middle, dark], isGold) {
  const { width, height } = SLOT;
  const up = sheet(width, height);
  up.dot(1, 0, 9, height, INK);
  up.dot(0, 2, width, height - 4, INK);
  up.dot(2, 1, 7, 1, isGold ? "#fff6c8" : "#dfe6f0");
  up.dot(1, 2, 9, 1, isGold ? GOLD[1] : "#9aa6bf");
  up.dot(1, 3, 9, 11, middle);
  up.dot(1, 3, 2, 11, light);
  up.dot(8, 3, 2, 11, dark);
  up.dot(1, 14, 9, 1, isGold ? GOLD[2] : "#7f8aa8");
  up.dot(2, 15, 7, 1, isGold ? GOLD[1] : "#b8c2d4");
  const mark = isGold ? "#7a3f14" : "#fff4df";
  [[4, 5, 3, 1], [3, 6, 1, 1], [7, 6, 1, 2], [5, 8, 2, 1], [5, 9, 1, 1], [5, 11, 1, 1]].forEach((cells) => up.dot(...cells, mark));
  const down = sheet(height, width);
  down.c.setTransform(0, 1, -1, 0, height, 0);
  down.c.drawImage(up.canvas, 0, 0);
  const behind = sheet(width, height);
  behind.c.drawImage(up.canvas, 0, 0);
  behind.c.globalCompositeOperation = "source-atop";
  behind.dot(0, 0, width, height, "rgba(96, 44, 40, 0.66)");
  return [up.canvas, down.canvas, behind.canvas];
}

/** A round light in steps. */
function paintGlow(reach, [red, green, blue], strength, flat = 1) {
  const size = reach * 2 + 1;
  const { canvas, c } = sheet(size, size);
  const pixels = c.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const far = Math.hypot(x - reach, (y - reach) / flat) / reach;
      const power = Math.floor(clamp(1 - far) * 6 + pattern(x, y) - 0.1) / 6;
      pixels.data.set([red, green, blue, 255 * strength * clamp(power)], (y * size + x) * 4);
    }
  }
  c.putImageData(pixels, 0, 0);
  return canvas;
}

/** The cat, looking to the right, its head from low to high, and looking at you. */
const LIFTS = [-0.26, -0.2, -0.14, -0.07, 0, 0.07, 0.14, 0.2, 0.26, 0.32];
function paintCat(image) {
  const { width, height } = CAT;
  const side = LIFTS.map((lift) => {
    const { canvas, c } = sheet(width, height);
    c.drawImage(image, 0, 20, width, height - 20, 0, 20, width, height - 20);
    for (let x = 0; x < width; x += 1) c.drawImage(image, x, 0, 1, 23, x, -Math.round(Math.max(0, x - 15) * lift), 1, 23);
    return canvas;
  });
  const front = sheet(width, height);
  front.c.drawImage(image, width, 0, width, height, 0, 0, width, height);
  return { side, front: front.canvas };
}

/** His arm, in the colours of his jacket, with his own hand on it. */
function paintHand(parts, skin, jacket) {
  const [x, y, width, height] = HAND.cut;
  const { canvas, c } = sheet(width, height);
  c.drawImage(parts, x, y, width, height, 0, 0, width, height);
  const fur = HANDS[skin]?.map((color) => [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16)));
  if (fur) {
    const pixels = c.getImageData(0, 0, width, height);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const [red, green, blue, alpha] = pixels.data.slice(i, i + 4);
      if (alpha && red > green + 20 && red > 90) pixels.data.set(fur[clamp(Math.floor((red + green + blue - 180) / 130), 0, 3)], i);
    }
    c.putImageData(pixels, 0, 0);
  }
  return dye(canvas, BELTS.white, jacket);
}

/** Which part of back.png a picture of this size shows. */
export function viewOf(columns, rows) {
  return {
    left: Math.round(ROOM.middle - columns / 2),
    top: rows >= ROOM.height ? ROOM.height - rows : clamp(Math.round(ROOM.center - rows / 2), 0, ROOM.height - rows),
    width: columns,
    height: rows,
  };
}

/**
 * @param canvas  the visible canvas; its parent decides the size
 * @param skin    a name from SKINS in outside/people.js, for the sleeve and the hand. jacket: other colours for the sleeve, as in jackets.js
 * @param sold    the cans that are gone, 0 to 11, row by row
 * @param rich    true: the one in the bamboo
 * @param weather "rain", "snow" or "clear": what falls in front of it
 * @param onEvent hears { type: "pressed", slot } at the very beginning, { type: "coin" } when it falls in, { type: "falls" } and { type: "lands" }
 *   for every can, { type: "flap", opens }, { type: "takes", what } when it's held up, { type: "coin_back" }, { type: "kick" } when the foot
 *   hits, and { type: "ready" } when one can press again
 * @param still   true: nothing moves, one sees what it comes to
 * @param clock   () => milliseconds, or "hand": then only advance() moves the time
 * @returns { ready, press(slot), give(what, { more }), kick(), set({ sold, rich, skin, jacket }), slotAt(x, y), look(), advance(seconds), stop() },
 *   see README.md
 */
export function createMachine(canvas, { skin = "student", jacket, sold = [], rich = false, weather = "rain", onEvent = () => {}, still = false, clock = () => performance.now() } = {}) {
  const g = canvas.getContext("2d");
  const byHand = clock === "hand";
  const box = sheet(BODY.width, BODY.height); // the machine as it looks right now
  const cans = CANS.map((colors) => paintCan(colors));
  const golden = paintCan(GOLD, true);
  const glowWall = paintGlow(104, [196, 190, 120], 0.3);
  const glowGround = paintGlow(100, [196, 176, 120], 0.3, 0.42);
  const glowSmall = paintGlow(9, [180, 230, 90], 0.6);
  const glowSign = paintGlow(13, [220, 40, 60], 0.7);
  const halos = [1, 2, 3, 4].map((rare) => paintGlow(22 + rare * 8, [255, 204, 110], 0.34 + rare * 0.1));
  const drops = Array.from({ length: 90 }, (_, n) => ({ x: chance(n), y: chance(n + 99), speed: 0.85 + chance(n + 7) * 0.4, near: n % 3 === 0 }));

  let art = null;
  let view = { left: 0, top: 0, width: 1, height: 1 };
  let scale = 1;
  let wears = { skin, jacket };
  let gone = new Set(sold);
  let isRich = rich;
  let now = 0;
  let stopped = false;
  let frame = 0;
  let last = null;
  let showing = 0;

  // What happens, each a generator that gets one step of time after the other.
  let main = null;
  let foot = null;
  let asks = false; // give() is expected
  let answer = null;
  let owes = false; // it took the coin and gave nothing
  let wasKicked = false;
  let lastSlot = 0;
  let stares = -9; // since when the cat can't believe it

  // What one sees of it.
  const empty = Array.from({ length: SLOTS }, (_, slot) => Number(gone.has(slot))); // 0 to 1, how empty each place is
  const nexts = Array.from({ length: SLOTS }, () => 1); // how far the next can has come to the front
  const pushed = Array.from({ length: SLOTS }, () => 0);
  let wild = Number(isRich);
  let lit = 1;
  let dip = 0;
  let hums = 0;
  let coin = null; // { x, y, wide, tall }
  let back = null; // the coin in the tray, { y }
  let falling = []; // { slot, at, turn, x, y, lies }
  let lying = []; // { what, x, seen }
  let flap = 0;
  let hand = null; // { x, y, size, what, holds }
  let leg = null; // how far out of the picture it is
  let bump = { since: 9, power: 0 };
  let hop = 9; // seconds since the cans jumped
  let says = "ask"; // what the display shows
  const shown = { ask: 1, runs: 0, dots: 0, look: 0, none: 0 };
  const cat = { lift: -0.14, front: 0 };

  const isAllGone = () => gone.size >= SLOTS;
  const shake = (power) => { bump = { since: 0, power }; };
  const tell = (type, more) => onEvent({ type, ...more });

  // ---- what happens ----------------------------------------------------------

  /** Calls draws(0 to 1) for so many seconds. */
  function* over(seconds, draws = () => {}) {
    for (let t = 0; t < seconds; t += yield) draws(t / seconds);
    draws(1);
  }

  function* putIn() {
    const from = [ROOM.middle + 6, view.top + view.height + 12];
    const to = [BODY.x + SLIT[0], BODY.y + SLIT[1]];
    yield* over(FLIES, (t) => {
      coin = { x: mix(from[0], to[0] - 1, t), y: mix(from[1], to[1], t) - Math.sin(t * Math.PI) * 26, wide: 2 + 9 * Math.abs(Math.cos(t * Math.PI * 2.5)), tall: 11 };
    });
    // On its edge it stands in the slot, leans, and is gone.
    yield* over(TIPS, (t) => {
      const tips = soft(clamp((t - 0.3) / 0.7));
      coin = { x: to[0] - 1 + tips, y: to[1] - Math.sin(clamp(t / 0.3) * Math.PI) + tips, wide: mix(3, 0, tips), tall: mix(11, 7, tips) };
    });
    coin = null;
    tell("coin");
    shake(0.4);
  }

  function* press(slot) {
    says = "look";
    yield* putIn();
    yield* over(CLICKS, (t) => { pushed[slot] = Math.sin(t * Math.PI * 0.5); });
    asks = answer === null;
    says = "runs";
    yield* wait(HUMS, 1);
    yield* over(0.2, (t) => { pushed[slot] = 1 - t; });
    yield* deliver(slot);
  }

  /** It works, for as long as nobody has said what it is. */
  function* wait(least, power) {
    for (let t = 0; t < least || answer === null; t += yield) hums = towards(hums, power, 1 / 20);
    asks = false;
  }

  function* deliver(slot) {
    const things = answer;
    answer = null;
    if (things === "coin_back") {
      hums = 0;
      yield* giveBack();
    } else if (!things.length) {
      hums = 0;
      says = "dots";
      owes = true;
      yield* over(0.7);
      stares = now;
    } else {
      owes = false;
      yield* drop(things, slot);
      for (let i = 0; i < things.length; i += 1) yield* take(things.length - i === 1);
    }
    says = isAllGone() ? "none" : owes ? "dots" : "ask";
    tell("ready");
  }

  function* giveBack() {
    owes = false;
    tell("coin_back");
    yield* over(0.34, (t) => { back = { y: mix(-7, 0, t * t) }; });
    shake(0.5);
    yield* over(0.16, (t) => { back = { y: -Math.sin(t * Math.PI) * 2 }; });
    yield* over(0.45);
    back = null;
    const from = [BODY.x + TRAY.x + 5, BODY.y + TRAY.y + 5];
    const bottom = view.top + view.height + 12;
    yield* over(0.6, (t) => {
      coin = { x: mix(from[0], ROOM.middle + 4, t), y: mix(from[1], bottom, t * t) - Math.sin(t * Math.PI) * 18, wide: 2 + 9 * Math.abs(Math.cos(t * Math.PI * 2)), tall: 11 };
    });
    coin = null;
  }

  /** The cans lean, fall behind the buttons, and hit something twice on their way. */
  function* drop(things, slot) {
    const others = Array.from({ length: SLOTS }, (_, n) => n).filter((n) => n !== slot && !gone.has(n));
    const from = [slot, others[Math.floor(chance(now) * others.length)]];
    falling = things.map((what, i) => ({ what, i, slot: from[i] ?? null, t: -i * 0.42, lean: 0, x: 0, y: 0, step: 0 }));
    while (falling.length) {
      const step = yield;
      for (const one of falling) {
        const before = one.t;
        one.t += step;
        if (one.t < 0) continue;
        if (before <= 0) tell("falls");
        if (one.slot !== null && one.step === 0) nexts[one.slot] = 0;
        const way = one.slot === null ? 20 : WINDOW.y + WINDOW.height - placeOf(one.slot)[1];
        const side = one.slot !== null && one.slot % SLOT.columns > 1 ? -1 : 1;
        one.lean = clamp(one.t / LEANS);
        const t = one.t - LEANS;
        one.x = side * (one.step > 0 ? 1 : 0) + side * (one.step > 1 ? 1 : 0);
        // How far it has come: [until, from, to], and the little jump after each hit.
        const [end, a, b, jump] = [[0.22, 0, 0.45, 0], [0.5, 0.45, 0.8, 3], [0.74, 0.8, 1, 2]][Math.min(2, one.step)];
        const begin = [0, 0.22, 0.5][Math.min(2, one.step)];
        if (t > 0) {
          const part = clamp((t - begin) / (end - begin));
          const fell = jump ? clamp((part - 0.35) / 0.65) ** 2 : part ** 2;
          one.y = way * mix(a, b, fell) - (jump && part < 0.35 ? Math.sin((part / 0.35) * Math.PI) * jump : 0);
          if (part === 1 && one.step < 3) {
            one.step += 1;
            shake(one.step === 3 ? 1.6 : 1);
            if (one.step === 3) {
              const middle = things.length > 1 ? [-14, 14][one.i] : 0;
              lying.push({ what: one.what, x: FLAP.x + FLAP.width / 2 + middle, seen: 0 });
              one.lands = true;
              tell("lands");
              hums = 0;
              says = "look";
            }
          }
        }
      }
      falling = falling.filter((one) => !one.lands);
    }
    yield* over(0.4, (t) => { flap = Math.abs(Math.sin(t * Math.PI * 2)) * 0.3 * (1 - t); });
    flap = 0;
  }

  /** A hand goes in and holds it up into the light. */
  function* take(isLast) {
    const { what, x } = lying[0];
    const flapAt = [BODY.x + x, BODY.y + FLAP.y + FLAP.height];
    const below = view.top + view.height + 30;
    hand = { x: flapAt[0], y: below, size: HAND.in, what: null, holds: 0 };
    yield* over(0.36, (t) => { hand.y = mix(below, flapAt[1] + 12, soft(t)); });
    tell("flap", { opens: true });
    yield* over(0.24, (t) => {
      flap = soft(t);
      hand.y = flapAt[1] + 12 - 11 * soft(t);
    });
    hand.what = what;
    lying.shift();
    yield* over(0.5, (t) => {
      const part = soft(t);
      Object.assign(hand, { x: mix(flapAt[0], HOLDS[0], part), y: mix(flapAt[1] + 1, HOLDS[1], part) + Math.sin(t * Math.PI) * 9, size: mix(HAND.in, 1, part), holds: clamp(t * 2 - 1) });
      flap = 1 - soft(clamp(t * 1.6));
    });
    tell("flap", { opens: false });
    tell("takes", { what });
    const at = now;
    yield* over(isLast ? SHOWS : SHOWS - 0.3, () => { hand.y = HOLDS[1] + Math.round(Math.sin((now - at) * 2.6) * 1.2); });
    const from = hand.y;
    yield* over(0.42, (t) => Object.assign(hand, { y: mix(from, below + 20, t * t), holds: 1 - clamp(t * 1.6) }));
    hand = null;
  }

  function* kick() {
    const out = view.left + view.width - LEG.sole[0] + 6;
    yield* over(KICKS.in, (t) => { leg = out * (1 - t * t); });
    tell("kick");
    shake(3);
    dip = 1;
    hop = 0;
    stares = -9;
    wasKicked = !main;
    if (owes && !main) main = askAgain();
    yield* over(KICKS.stays);
    yield* over(KICKS.out, (t) => { leg = out * t * t; });
    leg = null;
  }

  function* askAgain() {
    asks = answer === null;
    says = "runs";
    yield* wait(0.75, 0);
    yield* deliver(gone.has(lastSlot) ? null : lastSlot);
  }

  function* giveAgain() {
    yield* over(0.3);
    yield* deliver(gone.has(lastSlot) ? null : lastSlot);
  }

  function run(one, step) {
    if (!one) return null;
    return one.next(step).done ? null : one;
  }

  /** Where the cat looks: up is more than 0. */
  function watch() {
    const since = now - stares;
    if (since < STARES.machine) return [0.2, 0];
    if (since < STARES.machine + STARES.you) return [0, 1];
    if (hand?.what) return [hand.holds > 0.2 ? 0.32 : 0.07, 0];
    if (falling.some(({ t }) => t > 0)) return [falling[0].step > 1 ? -0.07 : 0.14, 0];
    if (coin || back) return [0.2, 0];
    if (hums > 0.1) return [0.2, 0];
    return wrap(now, 11) > 9.2 && !main ? [0, 1] : [-0.2, 0];
  }

  function tick(step) {
    now += step;
    bump.since += step;
    hop += step;
    const before = main;
    const after = run(main, step);
    if (main === before) main = after; // else the foot has started something
    foot = run(foot, step);
    if (!main && wasKicked && answer !== null) {
      wasKicked = false;
      main = giveAgain();
    }
    if (!main && !owes) says = isAllGone() ? "none" : "ask";
    for (const [name, value] of Object.entries(shown)) shown[name] = towards(value, Number(name === says), step * 7);
    for (let slot = 0; slot < SLOTS; slot += 1) {
      const isOut = falling.some((one) => one.slot === slot && one.t > 0);
      empty[slot] = towards(empty[slot], Number(gone.has(slot)), step * 2.5);
      if (!isOut) nexts[slot] = towards(nexts[slot], 1, step * 2.2);
    }
    for (const one of lying) one.seen = towards(one.seen, 1, step * 6);
    dip = dip > 0 ? Math.max(0, dip - step / 1.1) : 0;
    const goal = (isAllGone() ? 0.1 : 1) * (1 - 0.55 * Math.sin(clamp(dip) ** 2.2 * Math.PI));
    lit = towards(lit, goal, step * 3);
    wild = towards(wild, Number(isRich), step * 2);
    const [lift, front] = watch();
    cat.lift = towards(cat.lift, lift, step * 1.5);
    cat.front = front;
  }

  // ---- the machine itself ------------------------------------------------------

  function drawCan([up, down], x, y, { lean = 0, lies = false, side = 1 } = {}) {
    const { c } = box;
    if (lies) {
      c.drawImage(down, Math.round(x - 3), Math.round(y + 3));
      return;
    }
    if (!lean) {
      c.drawImage(up, Math.round(x), Math.round(y));
      return;
    }
    for (let row = 0; row < SLOT.height; row += 1) c.drawImage(up, 0, row, SLOT.width, 1, Math.round(x + side * lean * 4 * (1 - row / SLOT.height)), Math.round(y) + row, SLOT.width, 1);
  }

  function drawCans() {
    const { c } = box;
    c.save();
    c.beginPath();
    c.rect(WINDOW.x, WINDOW.y, WINDOW.width, WINDOW.height);
    c.clip();
    for (let slot = 0; slot < SLOTS; slot += 1) {
      const [x, y] = placeOf(slot);
      const can = isRich && slot === 6 ? golden : cans[(slot + Math.floor(slot / SLOT.columns)) % cans.length];
      const here = 1 - empty[slot];
      const since = hop - 0.02 - chance(slot + 3) * 0.1;
      const jump = since > 0 && since < 0.3 ? Math.sin((since / 0.3) * Math.PI) * (3 + chance(slot) * 3) : 0;
      if (here <= 0) continue;
      // The one behind it, in the dark, until it's in front.
      const front = soft(nexts[slot]);
      const top = y - Math.round(2 * (1 - front)) - Math.round(jump);
      c.globalAlpha = here;
      if (front < 1) c.drawImage(can[2], x, top);
      c.globalAlpha = here * front;
      if (front > 0) drawCan(can, x, top);
      c.globalAlpha = 1;
    }
    for (const { slot, t, lean, x: aside, y: fell, step } of falling) {
      if (slot === null || t <= 0) continue;
      const [x, y] = placeOf(slot);
      const can = isRich && slot === 6 ? golden : cans[(slot + Math.floor(slot / SLOT.columns)) % cans.length];
      drawCan(can, x + aside, y + fell, { lean, lies: step > 1, side: slot % SLOT.columns > 1 ? -1 : 1 });
    }
    c.restore();
    // In front of what falls: the edges of the shelves with the buttons.
    for (let row = 0; row < SLOTS / SLOT.columns; row += 1) {
      const y = WINDOW.y + row * SLOT.down + SLOT.strip - 2;
      c.drawImage(art.machine, WINDOW.x, y, WINDOW.width, SLOT.high + 2, WINDOW.x, y, WINDOW.width, SLOT.high + 2);
    }
  }

  function drawButtons() {
    const glows = still ? 0.5 : 0.5 + 0.5 * Math.sin(now * 1.6);
    for (let slot = 0; slot < SLOTS; slot += 1) {
      const [x, top] = placeOf(slot);
      const y = top - 2 + SLOT.strip + 1;
      const down = Math.round(pushed[slot]);
      box.dot(x, y, SLOT.width, 5, INK);
      box.dot(x + 1, y + 1 + down, 9, 3 - down, "#2c8ea8");
      box.dot(x + 1, y + 1 + down, 9, 1, "#8fe9f4");
      box.c.globalAlpha = clamp(0.1 + glows * 0.25 + pushed[slot]);
      box.dot(x + 1, y + 1 + down, 9, 3 - down, "#d9fdff");
      box.c.globalAlpha = empty[slot];
      box.dot(x + 1, y + 1, 9, 3, "#4a1230");
      box.c.globalAlpha = 1;
    }
  }

  function drawDisplay() {
    const { x, y, width, height } = DISPLAY;
    const { c, dot } = box;
    dot(x, y, width, height, "#0c1830");
    const marks = {
      ask: () => [[4, 1, 4, 1], [3, 2, 1, 1], [8, 2, 1, 2], [6, 4, 2, 1], [5, 5, 2, 1], [5, 7, 2, 1]].forEach((cells) => dot(x + cells[0], y + cells[1], cells[2], cells[3], "#6ff0c8")),
      // Something goes round for as long as it takes.
      runs: () => [[2, 2], [4, 1], [7, 1], [9, 2], [9, 5], [7, 6], [4, 6], [2, 5]].forEach(([dx, dy], i) => {
        const late = wrap(now * 7 - i, 8);
        dot(x + dx, y + dy, 1, 2, late < 1.5 ? "#e8fff4" : late < 4 ? "#58cfae" : "#1f5a5e");
      }),
      dots: () => [2, 5, 8].forEach((dx) => dot(x + dx, y + 4, 2, 2, "#ffb35c")),
      look: () => {
        // The coin inside: one sees that there's something, and it goes down.
        const at = wrap(now * 2.2, 1) * 2;
        [[5, 0, 2, 3], [3, 3, 6, 1], [4, 4, 4, 1], [5, 5, 2, 1]].forEach(([dx, dy, wide, tall]) => dot(x + dx, y + 1 + dy + Math.floor(at), wide, tall, "#ffe28a"));
      },
      none: () => dot(x + 3, y + 4, 6, 1, "#ff5a5a"),
    };
    for (const [name, draws] of Object.entries(marks)) {
      if (!shown[name]) continue;
      c.globalAlpha = soft(shown[name]);
      draws();
    }
    c.globalAlpha = 1;
  }

  function drawFlap() {
    const { c, dot } = box;
    const { x, y, width, height } = FLAP;
    c.save();
    c.beginPath();
    c.rect(x, y, width, height);
    c.clip();
    for (const { what, x: middle, seen } of lying) {
      const [left, top, wide, tall] = FINDS[what].cut;
      c.globalAlpha = seen;
      c.drawImage(art.finds, left, top, wide, tall, Math.round(middle - wide / 2), y + height - tall, wide, tall);
    }
    c.globalAlpha = 1;
    // The door hangs on its upper edge. One doesn't see much through it.
    const long = Math.round((height - 1) * (1 - flap * 0.82));
    c.globalAlpha = 0.84;
    dot(x, y, width, long, "#1f1838");
    c.globalAlpha = 1;
    dot(x, y, width, 1, "#3a3268");
    dot(x, y + long - 1, width, 1, "#8a7ab8");
    dot(x + 20, y + long - 3, 16, 1, "#4c4384");
    dot(x + 4, y + 2, 1, Math.max(0, long - 5), "#332a58");
    dot(x + 6, y + 2, 1, Math.max(0, long - 8), "#332a58");
    c.restore();
  }

  function paintBody() {
    const { c, dot } = box;
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    c.clearRect(0, 0, BODY.width, BODY.height);
    c.drawImage(art.machine, 0, 0);
    drawCans();
    drawButtons();
    drawFlap();
    if (back) {
      c.save();
      c.beginPath();
      c.rect(TRAY.x, TRAY.y, TRAY.width, TRAY.height);
      c.clip();
      drawCoin(c, { x: TRAY.x + 5, y: TRAY.y + 5 + back.y, wide: 8, tall: 8 });
      c.restore();
    }
    // Less light: what shines gets darker, the metal only a bit.
    const off = Math.round((1 - lit) * 12) / 12;
    if (off > 0) {
      c.globalCompositeOperation = "source-atop";
      dot(0, 0, BODY.width, BODY.height, `rgba(9, 8, 40, ${(off * 0.42).toFixed(3)})`);
      dot(WINDOW.x - 1, WINDOW.y - 1, WINDOW.width + 2, WINDOW.height + 2, `rgba(12, 9, 46, ${(off * 0.8).toFixed(3)})`);
      dot(4, 5, 84, 9, `rgba(12, 9, 46, ${(off * 0.8).toFixed(3)})`);
      c.globalCompositeOperation = "source-over";
    }
    drawDisplay();
    for (let slot = 0; slot < SLOTS; slot += 1) {
      if (!empty[slot]) continue;
      const [x, y] = placeOf(slot);
      c.globalCompositeOperation = "lighter";
      c.globalAlpha = empty[slot] * (1 - lit) * 0.5;
      c.drawImage(glowSign, x - 8, y - 6);
      c.globalCompositeOperation = "source-over";
      c.globalAlpha = empty[slot];
      c.drawImage(art.parts, ...SIGN, x, y - 2, SIGN[2], SIGN[3]);
      c.globalAlpha = 1;
    }
  }

  // ---- the picture -----------------------------------------------------------

  function drawCoin(c, { x, y, wide, tall }) {
    const [w, h] = [Math.round(wide), Math.round(tall)];
    if (w < 1 || h < 3) return;
    const [left, top] = [Math.round(x - w / 2), Math.round(y - h / 2)];
    const dot = (dx, dy, dw, dh, color) => {
      if (dw <= 0 || dh <= 0) return;
      c.fillStyle = color;
      c.fillRect(left + dx, top + dy, dw, dh);
    };
    dot(0, 1, w, h - 2, INK);
    dot(1, 0, w - 2, h, INK);
    if (w < 4) {
      dot(Math.floor(w / 2), 1, 1, h - 2, "#ffd95a");
      return;
    }
    dot(1, 2, w - 2, h - 4, "#eeb52c");
    dot(2, 1, w - 4, h - 2, "#eeb52c");
    dot(2, 1, Math.max(1, w - 5), 1, "#fff09a");
    dot(1, 2, 1, h - 5, "#fff09a");
    dot(w - 2, 3, 1, h - 5, "#a8661c");
    if (w > 6) dot(Math.floor(w / 2) - 1, Math.floor(h / 2) - 1, 2, 3, "#a8661c");
  }

  function drawBack() {
    const draws = (image) => {
      g.drawImage(image, 0, 0);
      // On very wide screens the last columns go on, there and back.
      for (let x = ROOM.width; x < view.left + view.width; x += 1) {
        const from = ROOM.width - 1 - ((x - ROOM.width) % 60);
        g.drawImage(image, from, 0, 1, ROOM.height, x, 0, 1, ROOM.height);
        g.drawImage(image, ROOM.width - 1 - from, 0, 1, ROOM.height, ROOM.width - 1 - x, 0, 1, ROOM.height);
      }
    };
    if (wild < 1) draws(art.back);
    if (!wild) return;
    g.globalAlpha = wild;
    draws(art.grove);
    g.globalAlpha = 1;
  }

  /** It shines on the wall behind it, and the wet stones show it once more, upside down and in pieces. */
  function drawLight(dx) {
    if (lit < 1) {
      g.fillStyle = `rgba(8, 6, 32, ${(Math.round((1 - lit) * 12) * 0.035).toFixed(3)})`;
      g.fillRect(view.left, view.top, view.width, view.height);
    }
    g.globalCompositeOperation = "lighter";
    const power = lit * (still ? 1 : 0.97 + 0.03 * Math.sin(now * 2.1));
    g.globalAlpha = power;
    g.drawImage(glowWall, BODY.x + 36 - 104, BODY.y + 60 - 104);
    g.drawImage(glowGround, BODY.x + 46 - 100, BODY.y + BODY.height + 8 - 100);
    for (let row = 0; row < 78; row += 1) {
      const from = BODY.height - 8 - Math.floor(row < 8 ? row * 4 : 32 + (row - 8) * 1.45); // what is low is soon over, the window is long
      if (from < 0 || chance(row + 40) < 0.16) continue;
      const sways = still ? 0 : Math.round(Math.sin(now * 1.3 + row * 0.9) * 1.3);
      const wide = Math.round(BODY.width * (0.66 + chance(row * 3) * 0.3));
      const left = Math.round((BODY.width - wide) * chance(row * 5 + 1));
      g.globalAlpha = 0.58 * (1 - row / 84);
      g.drawImage(box.canvas, left, from, wide, 1, BODY.x + left + sways + dx, BODY.y + BODY.height + 3 + row, wide, 1);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  /** It sways, and goes out on the wet stones. */
  function drawSnow(isNear) {
    for (const { x, y, speed, near } of drops) {
      if (near !== isNear) continue;
      const tall = view.height + 20;
      const fell = y * tall + now * (near ? 26 : 17) * speed;
      const down = wrap(fell, tall);
      const round = Math.floor(fell / tall);
      const ground = near ? 246 + chance(round * 7 + x * 99) * 70 : 214 + chance(round * 5 + x * 77) * 22;
      const row = Math.floor(view.top - 10 + down);
      if (row > ground) continue;
      const column = Math.floor(view.left + wrap(x * view.width + round * 37 + Math.sin(now * 0.8 * speed + x * 40) * (near ? 7 : 4), view.width));
      g.fillStyle = `rgba(240, 244, 255, ${near ? 0.92 : 0.6})`;
      if (near && speed > 1.05) {
        g.fillRect(column - 1, row, 3, 1);
        g.fillRect(column, row - 1, 1, 3);
      } else g.fillRect(column, row, near ? 2 : 1, near ? 2 : 1);
    }
  }

  const drawFalling = { rain: drawRain, snow: drawSnow }[weather];
  function drawRain(isNear) {
    for (const { x, y, speed, near } of drops) {
      if (near !== isNear) continue;
      const tall = view.height + 20;
      const fell = wrap(y * tall + now * (near ? 210 : 150) * speed, tall);
      const round = Math.floor((y * tall + now * (near ? 210 : 150) * speed) / tall);
      const ground = near ? 246 + chance(round * 7 + x * 99) * 70 : 214 + chance(round * 5 + x * 77) * 22;
      const at = Math.floor(view.left + wrap(x * view.width + round * 37 - fell * 0.1, view.width));
      const down = Math.floor(view.top - 10 + fell);
      if (down > ground) {
        if (down > ground + 14) continue;
        const wide = down > ground + 7 ? 2 : 1;
        g.fillStyle = "rgba(196, 216, 255, 0.4)";
        g.fillRect(at - wide, Math.floor(ground), 1, 1);
        g.fillRect(at + wide, Math.floor(ground), 1, 1);
        continue;
      }
      // It glitters in front of the light.
      const shine = lit * clamp(1 - Math.hypot(at - 196, (down - 150) * 0.8) / 90);
      g.fillStyle = `rgba(${Math.round(150 + shine * 100)}, ${Math.round(178 + shine * 50)}, 255, ${((near ? 0.34 : 0.22) + shine * 0.14).toFixed(2)})`;
      g.fillRect(at, down, 1, Math.min(near ? 7 : 4, Math.ceil(ground - down)));
    }
  }

  /** From the edges of its roof. */
  function drawDrips() {
    [[2, 3.1, 0], [89, 4.3, 1.7], [60, 6.7, 3.9]].forEach(([x, every, late]) => {
      const t = wrap(now + late, every);
      const from = x === 60 ? 13 : 4;
      const hangs = 0.7;
      const down = t < hangs ? 0 : (t - hangs) ** 2 * 260;
      const ground = BODY.height + 2 - from;
      if (down < ground) {
        g.fillStyle = "#b8e8ff";
        g.fillRect(BODY.x + x, Math.round(BODY.y + from + down), 1, t < hangs ? 1 + Math.floor((t / hangs) * 2) : 3);
      } else if (down < ground + 90) {
        g.fillStyle = "rgba(200, 226, 255, 0.55)";
        g.fillRect(BODY.x + x - 2, BODY.y + from + ground - 1, 1, 1);
        g.fillRect(BODY.x + x + 2, BODY.y + from + ground - 1, 1, 1);
      }
    });
  }

  function drawCat() {
    const { x, y, width, height, waist } = CAT;
    const pose = cat.front ? art.cat.front : art.cat.side[LIFTS.reduce((best, lift, i) => (Math.abs(lift - cat.lift) < Math.abs(LIFTS[best] - cat.lift) ? i : best), 0)];
    const since = bump.power > 2 ? bump.since : 9;
    const up = since < 0.36 ? Math.round(Math.sin((since / 0.36) * Math.PI) * 7) : 0;
    const breath = !still && !up && wrap(now + 1, 4.4) > 2.4 ? 1 : 0;
    g.fillStyle = "rgba(10, 5, 26, 0.5)";
    g.fillRect(x + 3, y + height - 1, 29, 1);
    g.fillRect(x + 6, y + height, 23, 1);
    g.drawImage(pose, 0, waist, width, height - waist, x, y + waist - up, width, height - waist);
    g.drawImage(pose, 0, 0, width, waist, x, y + breath - up, width, waist);
    if (still || cat.lift < -0.3 || wrap(now, 5.3) > 0.14) return;
    const eyes = cat.front ? [[12, 11, 5, 5], [21, 11, 5, 5]] : [];
    for (const [dx, dy, wide, tall] of eyes) {
      g.fillStyle = "#1b161f";
      g.fillRect(x + dx, y + dy + breath - up, wide, tall);
    }
  }

  function drawFireflies() {
    for (let i = 0; i < 9; i += 1) {
      const shine = clamp(Math.sin(now * (0.5 + chance(i) * 0.4) + i * 2.1) * 1.6) * wild;
      const side = i % 2 ? 1 : -1;
      const x = Math.round(200 + side * (50 + chance(i + 4) * (i < 4 ? 12 : 110)) + Math.sin(now * 0.4 + i) * 7);
      const y = Math.round(92 + chance(i + 9) * 112 + Math.sin(now * 0.63 + i * 2) * 8);
      if (shine <= 0) continue;
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = Math.ceil(shine * 6) / 6;
      g.drawImage(glowSmall, x - 9, y - 9);
      g.globalCompositeOperation = "source-over";
      g.fillStyle = "#e9ff8a";
      g.fillRect(x, y, 2, 2);
      g.globalAlpha = 1;
    }
  }

  /** When everything is sold, somebody is still interested. */
  function drawMoth() {
    const here = clamp(empty.reduce((sum, one) => sum + one, 0) - (SLOTS - 1));
    if (here <= 0) return;
    const x = Math.round(BODY.x + 44 + Math.sin(now * 1.1) * 34 + Math.sin(now * 2.7) * 7);
    const y = Math.round(BODY.y + 44 + Math.cos(now * 0.8) * 30 + Math.sin(now * 3.3) * 5);
    const open = still || wrap(now * 9, 1) < 0.5;
    g.globalAlpha = here;
    g.fillStyle = "#d8c4b0";
    if (open) {
      g.fillRect(x - 3, y - 1, 3, 2);
      g.fillRect(x + 1, y - 1, 3, 2);
    } else {
      g.fillRect(x - 1, y - 3, 1, 3);
      g.fillRect(x + 1, y - 3, 1, 3);
    }
    g.fillStyle = "#8a6a66";
    g.fillRect(x, y - 1, 1, 4);
    g.globalAlpha = 1;
  }

  /** Light around what is held up, a bit more of it the rarer it is. */
  function drawShine() {
    const { x, y, what, holds } = hand;
    const { rare } = FINDS[what];
    const [cx, cy] = [Math.round(x), Math.round(y) - 14];
    const halo = halos[rare - 1];
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = Math.round(holds * 6) / 6;
    g.drawImage(halo, cx - (halo.width >> 1), cy - (halo.height >> 1));
    g.globalCompositeOperation = "source-over";
    for (let i = 0; i < 3 + rare * 4; i += 1) {
      const t = wrap(now * (0.35 + chance(i) * 0.2) + chance(i + 5), 1);
      const turn = (i / (3 + rare * 4)) * Math.PI * 2 + now * 0.25;
      const far = 19 + t * (8 + rare * 6);
      const [sx, sy] = [Math.round(cx + Math.cos(turn) * far), Math.round(cy + Math.sin(turn) * far)];
      g.globalAlpha = Math.round(Math.sin(t * Math.PI) * holds * 5) / 5;
      g.fillStyle = i % 3 ? "#ffe28a" : "#fffbe0";
      g.fillRect(sx, sy, 1, 1);
      if (i % (6 - rare) === 0) { // a small star
        g.fillRect(sx - 1, sy, 3, 1);
        g.fillRect(sx, sy - 1, 1, 3);
      }
    }
    g.globalAlpha = 1;
  }

  function drawHand() {
    const { x, y, size, what, holds } = hand;
    if (holds > 0) {
      g.fillStyle = `rgba(10, 6, 34, ${(Math.round(holds * 8) / 8) * 0.42})`;
      g.fillRect(view.left, view.top, view.width, view.height);
      if (what) drawShine();
    }
    const [, , width, height] = HAND.cut;
    const put = (image, from, [dx, dy], [wide, tall]) => g.drawImage(image, ...from, wide, tall, Math.round(x - dx * size), Math.round(y - dy * size), Math.round(wide * size), Math.round(tall * size));
    put(art.hand, [0, 0], HAND.palm, [width, height]);
    if (!what) return;
    const [left, top, wide, tall] = FINDS[what].held;
    put(art.held, [left, top], [wide / 2, tall], [wide, tall]);
  }

  function draw() {
    if (!art) return;
    paintBody();
    const { since, power } = bump;
    const swings = since < 0.5 && !still ? Math.round(power * Math.cos(since * 38) * (1 - since / 0.5) ** 2) : 0;
    const trembles = !still && hums > 0.3 && wrap(now * 8, 1) < 0.5 ? 1 : 0;
    const dx = -swings + trembles;
    const dy = power > 2 && since < 0.2 ? -Math.round(Math.sin((since / 0.2) * Math.PI) * 2) : 0;

    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    g.fillStyle = "#0c0720";
    g.fillRect(0, 0, view.width, view.height);
    g.translate(-view.left, -view.top);
    drawBack();
    drawLight(dx);
    if (!still && wild < 1) drawFalling?.(false);
    g.fillStyle = "rgba(8, 4, 24, 0.55)";
    g.fillRect(BODY.x + 2, BODY.y + BODY.height - 2, BODY.width - 4, 3);
    g.fillRect(BODY.x + 5, BODY.y + BODY.height + 1, BODY.width - 10, 1);
    g.drawImage(box.canvas, BODY.x + dx, BODY.y + dy);
    if (!still) drawDrips();
    if (wild > 0) drawFireflies();
    drawMoth();
    drawCat();
    if (leg !== null) {
      const [x, y, wide, tall] = LEG.cut;
      g.drawImage(art.parts, x, y, wide, tall, LEG.sole[0] + Math.round(leg), LEG.sole[1], wide, tall);
    }
    if (!still && wild < 1) drawFalling?.(true);
    if (hand) drawHand();
    if (coin) drawCoin(g, coin);
  }

  // ---- size and time ---------------------------------------------------------

  function fit() {
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.parentElement.clientWidth * ratio;
    const height = canvas.parentElement.clientHeight * ratio;
    if (!width || !height) return;
    const zoom = Math.max(1, Math.floor(Math.min(width / SEEN.width, height / SEEN.height)));
    const columns = Math.ceil(width / zoom);
    const rows = Math.ceil(height / zoom);
    Object.assign(canvas, { width: columns, height: rows });
    Object.assign(canvas.style, { width: `${(columns * zoom) / ratio}px`, height: `${(rows * zoom) / ratio}px` });
    view = viewOf(columns, rows);
    scale = zoom / ratio;
    draw();
  }

  function advance(seconds) {
    for (let left = Math.min(seconds, 60); left > 1e-6 && art && !still; left -= 1 / 60) tick(Math.min(left, 1 / 60));
    draw();
  }

  /** For whoever wants nothing to move: on to where there's something to see, and after a while to the end. */
  function jump() {
    if (!still || !art) return;
    window.clearTimeout(showing);
    const until = (isThere) => { for (let i = 0; i < 1800 && !isThere(); i += 1) tick(1 / 60); };
    const isHeld = () => hand?.holds === 1;
    if (isHeld()) until(() => !isHeld());
    until(() => asks || isHeld() || (!main && !foot));
    draw();
    if (isHeld()) showing = window.setTimeout(jump, SHOWS * 1000);
  }

  function loop() {
    if (stopped) return;
    const ms = clock();
    advance(Math.min(0.1, Math.max(0, (ms - (last ?? ms)) / 1000))); // after a pause in another tab it goes on where it was
    last = ms;
    frame = requestAnimationFrame(loop);
  }

  const dress = () => { art.hand = paintHand(art.parts, wears.skin, wears.jacket ?? SKINS[wears.skin] ?? SKINS.student); };

  const observer = new ResizeObserver(fit);
  const ready = Promise.all([backUrl, groveUrl, machineUrl, partsUrl, heldUrl, FINDS_URL, catUrl].map(load)).then(([street, grove, machine, parts, held, finds, pet]) => {
    if (stopped) return;
    art = { back: street, grove, machine, parts, held, finds, cat: paintCat(pet) };
    dress();
    observer.observe(canvas.parentElement);
    fit();
    if (!still && !byHand) frame = requestAnimationFrame(loop);
  });

  const isKnown = (what) => Object.hasOwn(FINDS, what ?? "");

  return {
    ready,
    /** A coin, and this can. False while it's busy, and for one that's sold out. */
    press(slot) {
      if (!art || main || foot || gone.has(slot) || !Number.isInteger(slot) || slot < 0 || slot >= SLOTS) return false;
      if (still && hand) return false;
      [answer, owes, wasKicked, lastSlot, stares, asks] = [null, false, false, slot, -9, true];
      main = press(slot);
      tell("pressed", { slot });
      jump();
      return true;
    },
    /**
     * What it was: a name from shared/finds.js, two of them, null for nothing at all, or "coin_back". Also before it hums.
     * False when nobody asked, or for a name nobody knows.
     */
    give(what, { more } = {}) {
      if (answer !== null || !(asks || (wasKicked && !main))) return false;
      const things = [what, more].flat().filter((one) => one !== null && one !== undefined);
      if (what !== "coin_back" && !(things.length <= 2 && things.every(isKnown))) return false;
      answer = what === "coin_back" ? what : things;
      asks = false;
      jump();
      return true;
    },
    /** False while the hand is in the way. After nothing came, it waits for give() once more. */
    kick() {
      if (!art || foot || hand) return false;
      foot = kick();
      jump();
      return true;
    },
    /** { sold, rich, skin, jacket }, at any time. */
    set({ sold: next, rich: other = isRich, ...clothes }) {
      if (next) gone = new Set(next);
      isRich = other;
      wears = { ...wears, ...clothes };
      if (art && Object.keys(clothes).length) dress();
      if (still) {
        empty.forEach((_, slot) => { empty[slot] = Number(gone.has(slot)); });
        wild = Number(isRich);
        lit = isAllGone() ? 0.1 : 1;
      }
      draw();
    },
    /** Which can is at this point of the canvas, in CSS pixels? Its button counts, too. Else null. */
    slotAt(x, y) {
      const column = Math.floor((x / scale + view.left - BODY.x - WINDOW.x) / SLOT.across);
      const row = Math.floor((y / scale + view.top - BODY.y - WINDOW.y) / SLOT.down);
      return column >= 0 && column < SLOT.columns && row >= 0 && row < SLOTS / SLOT.columns ? row * SLOT.columns + column : null;
    },
    /** What there is to see, as plain data. machine: its box in CSS pixels of the canvas, [x, y, width, height]. */
    look: () => ({
      ready: Boolean(art), busy: Boolean(main || foot), asks, owes, holds: hand?.what ?? null, hands: Number(Boolean(hand)), cans: falling.length, lies: lying.map(({ what }) => what),
      light: lit, sold: [...gone], rich: isRich, time: now,
      machine: [(BODY.x - view.left) * scale, (BODY.y - view.top) * scale, BODY.width * scale, BODY.height * scale],
    }),
    advance,
    stop() {
      stopped = true;
      window.clearTimeout(showing);
      cancelAnimationFrame(frame);
      observer.disconnect();
    },
  };
}
