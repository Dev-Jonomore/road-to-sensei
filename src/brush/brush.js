// src/brush/brush.js: a table in the lamplight, a sheet of paper and a brush that follows your finger.
//
// The whole picture is drawn in cells on a small canvas, and the browser enlarges it by a whole number.
// ink.js is the brush and the ink, words.js the words to practice, places.js the table, the wall and the scroll.
import { HEIGHT, Ink, WIDTH } from "./ink.js";
import { SCROLL, SEAL_SIZE, drawScroll, drawSeal, drawTable, drawWall, layer } from "./places.js";
import { WORDS, asWord, judge, maskOf } from "./words.js";

export { HEIGHT, WIDTH, WORDS };

const PICTURES = {
  things: new URL("./things.png", import.meta.url).href,
  walks: new URL("./cat_walks.png", import.meta.url).href,
  sits: new URL("./cat_sits.png", import.meta.url).href,
  peeks: new URL("./cat_peeks.png", import.meta.url).href,
};
const THINGS = { stone: [0, 0, 29, 37], brush: [30, 0, 7, 61], seal: [38, 0, 17, 19], dish: [56, 0, 17, 15], weight: [0, 63, 77, 11] };
const NEED = { width: 146, height: 250 }; // what has to fit into every window
const EDGE = 31; // the row where the table begins, above it the cat looks over
const SHEET_X = 6;

// How a cell looks, in the order of LOOK in ink.js. The first is the paper's own.
const BLACK = ["", "#8f8184", "#4a3b4c", "#241b29", "#17101d", "#0b0711", "#5d547c"];
const RED = ["", "#d4564a", "#c43334", "#b3222a", "#ab1e28", "#a81626", "#f0907c"];
const PAPER = ["#f1e4cd", "#ede0c8", "#e8d9bf", "#f5ead6"];
const GUIDE = ["#d3c6b5", "#cfc2b2"];
const word32 = (hex) => (255 << 24 | parseInt(hex.slice(5, 7), 16) << 16 | parseInt(hex.slice(3, 5), 16) << 8 | parseInt(hex.slice(1, 3), 16)) >>> 0;

const MARKS = { "-": null, c: "circle", d: "double", f: "flower" };
const ROLL = ["#fff6e4", "#fbeeda", "#f1e4cd", "#e3d3b8", "#cdb99f", "#a8937f"]; // the paper while it is rolled up, from above to below
const MARK_AT = { x: 72, y: 111 };
const TICK = 1 / 120; // the red brush moves in even steps, so a mark looks the same wherever it's drawn

const WALK = { speed: 42, cycle: 20, from: -128, to: 84 }; // the cat, in cells along its way
const WAY = { x: 0.585, y: 0.811 }; // from corner to corner

// Nothing here appears or goes from one picture to the next. Everything takes its time, in seconds:
const LAY = 0.6; // a new sheet is rolled out over the old one
const SOON = 0.1; // what's left of a movement when somebody begins to write
const SEALING = { there: 0.4, down: 0.5, up: 0.66, back: 1.05, end: 1.15 };
const UP = { begin: 0.12, room: 0.95, cloth: 0.98, end: 1.5 }; // from the table up to the wall
const DOWN = 0.85; // and back
const MELT = 0.2; // for a device that asks for less motion: nothing slides, pictures melt into each other
const HOME = { x: WIDTH + 10.5, y: 101 }; // where the tip of the brush lies, seen from the sheet
const AIR = 6; // how high it waits above the paper

const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
/** From 0 to 1, slow at both ends. */
const smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
const between = (from, to, t) => from + (to - from) * t;

/** One step of a critically damped spring: `thing[name]` goes to `goal` without a jerk, even when the goal changes on the way. */
function pull(thing, name, goal, pace, seconds) {
  const speed = thing.speed[name] ?? 0;
  const off = thing[name] - goal;
  const go = speed + pace * off;
  const left = Math.exp(-pace * seconds);
  thing[name] = goal + (off + go * seconds) * left;
  thing.speed[name] = (speed - pace * go * seconds) * left;
}

/** A colour on its way to another one. */
function mix(from, to, t) {
  let color = 0;
  for (let bits = 0; bits < 32; bits += 8) {
    const [a, b] = [(from >>> bits) & 255, (to >>> bits) & 255];
    color |= (Math.abs(b - a) < 7 ? b : Math.round(between(a, b, t))) << bits;
  }
  return color >>> 0;
}
const copyOf = (picture) => {
  const copy = layer(picture.width, picture.height);
  copy.getContext("2d").drawImage(picture, 0, 0);
  return copy;
};

function load(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`The picture ${url} is missing.`));
    image.src = url;
  });
}

/**
 * @param {HTMLCanvasElement} canvas fills its parent
 * @param {object} options
 *   onEvent({ type, ... })  see README.md
 *   margins()  { bottom, right } in CSS pixels: what your buttons cover
 *   clock      "screen", or "hand": then only advance(seconds) moves the time
 */
export function createBrush(canvas, { onEvent = () => {}, margins = () => ({}), clock = "screen" } = {}) {
  const c = canvas.getContext("2d", { alpha: false });
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const ink = new Ink();
  const red = new Ink({ scale: 0.4, spread: 0, load: 1e6 });
  const sheet = layer(WIDTH, HEIGHT); // the paper with everything on it
  const sheetPen = sheet.getContext("2d");
  const pixels = sheetPen.createImageData(WIDTH, HEIGHT);
  const cells = new Uint32Array(pixels.data.buffer);
  const shown = new Uint8Array(WIDTH * HEIGHT); // which shade a cell shows or is on its way to
  const colors = { black: BLACK.map((hex) => (hex ? word32(hex) : 0)), red: RED.map((hex) => (hex ? word32(hex) : 0)), guide: GUIDE.map(word32) };
  const paper = Uint32Array.from({ length: WIDTH * HEIGHT }, (_, i) => {
    const [x, y] = [i % WIDTH, Math.floor(i / WIDTH)];
    const edge = x === 0 || y === 0 || x === WIDTH - 1 || y === HEIGHT - 1;
    return word32(PAPER[edge ? 2 : ink.fibre[i] > 0.83 ? 3 : ink.fibre[i] < 0.19 ? 1 : 0]);
  });
  for (let n = 0; n < 15; n += 1) { // a few long fibres
    let [x, y] = [(n * 37) % WIDTH, (n * 53 + 11) % HEIGHT];
    for (let k = 0; k < 9 + (n % 4) * 3; k += 1) {
      if (x < WIDTH - 1 && y > 0 && y < HEIGHT - 1) paper[y * WIDTH + x] = word32(n % 3 ? PAPER[2] : PAPER[3]);
      x += 1;
      if (k % 4 === n % 4) y += n % 2 ? 1 : -1;
    }
  }

  let art = null;
  let seal = null;
  let view = { scale: 1, columns: NEED.width, rows: NEED.height, ratio: 1 };
  let at = { x: SHEET_X, y: 44 }; // the left upper corner of the sheet on the table
  let wallAt = { x: 9, y: 12 };
  let table = null;
  let wall = null;

  let now = 0;
  let guide = null; // the pale word, one number per cell
  let guideLevel = 0; // how much of it one sees
  let guideGoal = 0;
  let word = null;
  let wanted = 0; // counts the calls of word(), so a slow one can't overtake
  const known = new Map(); // the words he can tell apart
  let learning = null;
  let sheetDirty = true;
  let fading = false; // some ink is still changing its colour
  let paintedAt = 0;
  let finger = null; // { id, x, y } while the brush is on the paper
  let early = null; // a finger that came down before the table was there
  let poolAt = -9;
  let marked = null; // the mark on the sheet
  let drawing = null; // the red brush at work: { lines, line, way, rest, done }
  let sealed = false;
  let scene = "table"; // or "sealing", "leaving", "wall"
  let since = 0; // when the scene began
  let scroll = null;
  let hung = null; // what to call when it hangs
  let hungAt = -9;
  let cleaned = null; // the calls of clear() that wait for the table
  let clearedAt = -9;
  // What's moving. `way` goes from 0 to 1, `pace` is how much of it a second.
  let laying = null; // a new sheet on its way: { way, pace, under, over, next }
  let room = 0; // where one looks: 0 at the table, 1 up at the wall
  let away = null; // the scroll on its way out: { way, pace, room, x, y, open, scroll }
  let sealBack = null; // the seal, if somebody changed their mind while it was in the air
  let melting = null; // { from, picture }, only for less motion
  const weight = { x: 0, speed: {} };
  // There is one brush, and it's always somewhere. Seen from the sheet: the tip, its height above the paper, 0 lies and 1 is held.
  const hand = { ...HOME, high: 0, lean: 0, pressed: 0, speed: {}, until: -9, spot: null, hover: null, catching: null, goal: "home", was: null };
  const cat = { walking: null, sitting: 0, jump: 0, hidden: 0, gaze: [0, 0], judges: -9, blink: 3, shut: 0.13, tilted: false, turns: false };
  const emit = (type, more = {}) => onEvent({ type, ...more });

  // ---- the size

  function fit() {
    const parent = canvas.parentElement.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const [width, height] = [Math.round(parent.width * ratio), Math.round(parent.height * ratio)];
    if (!width || !height) return;
    const scale = Math.max(1, Math.floor(Math.min(width / NEED.width, height / NEED.height)));
    const [columns, rows] = [Math.ceil(width / scale), Math.ceil(height / scale)];
    const { bottom = 0, right = 0 } = margins();
    const [low, side] = [Math.ceil((bottom * ratio) / scale), Math.ceil((right * ratio) / scale)];
    view = { scale, columns, rows, ratio, low };
    canvas.width = columns;
    canvas.height = rows;
    canvas.style.width = `${(columns * scale) / ratio}px`;
    canvas.style.height = `${(rows * scale) / ratio}px`;
    const room = rows - low;
    at = {
      x: Math.max(0, Math.floor((columns - side - NEED.width) / 2)) + SHEET_X,
      y: EDGE + clamp(Math.floor((room - EDGE - HEIGHT) / 2), 11, 44),
    };
    melting = null;
    wallAt = { x: Math.max(0, Math.floor((columns - side - SCROLL.width) / 2)), y: clamp(Math.floor((room - SCROLL.height) / 2), 3, 40) };
    table = drawTable(columns, rows, EDGE, at);
    wall = drawWall(columns, rows, wallAt);
    draw();
  }

  /** From the window to the sheet, in cells. */
  function cellOf(event) {
    const frame = canvas.getBoundingClientRect();
    const size = view.scale / view.ratio;
    return [(event.clientX - frame.left) / size - at.x, (event.clientY - frame.top) / size - at.y];
  }

  // ---- the finger

  const timeOf = (event) => (clock === "hand" ? now : event.timeStamp / 1000);
  const forceOf = (event) => (event.pointerType === "pen" && event.pressure > 0 ? event.pressure : null);

  function onDown(event) {
    if (finger || scene !== "table" || !art || (event.pointerType === "mouse" && event.button !== 0)) return;
    event.preventDefault();
    if (room > 0.3) early = event.pointerId;
    else begin(event);
  }
  function begin(event) {
    early = null;
    canvas.setPointerCapture?.(event.pointerId);
    const [x, y] = cellOf(event);
    hurry();
    finger = { id: event.pointerId, x, y, seen: event.timeStamp };
    cat.judges = -9;
    if (now - poolAt > 2.5) poolAt = now;
    ink.press(x, y, timeOf(event), forceOf(event));
    const far = Math.hypot(hand.x - x, hand.y - y);
    hand.catching = { from: now, takes: clamp(0.1 + far / 1000, 0.1, 0.18), x: hand.x - x, y: hand.y - y, high: hand.high, speed: { ...hand.speed } };
  }
  /** Somebody wants to write: whatever still moves gets there at once, but it does go there. */
  function hurry() {
    if (laying?.next) laying = { way: 0, pace: 0, under: asSeen(), over: null, next: false };
    for (const one of [laying, away]) if (one) one.pace = Math.max(one.pace, (1 - one.way) / SOON);
  }
  function onMove(event) {
    if (event.pointerType === "mouse") hoverAt(event);
    if (early === event.pointerId && !finger && scene === "table" && room <= 0.3) begin(event);
    if (event.pointerId !== finger?.id) return;
    // Everything the screen noticed since the last time, not only the newest place.
    const all = event.getCoalescedEvents?.() ?? [];
    for (const one of all.length ? all : [event]) {
      if (one.timeStamp <= finger.seen && clock !== "hand") continue; // pointerrawupdate has brought it already
      finger.seen = one.timeStamp;
      [finger.x, finger.y] = cellOf(one);
      ink.move(finger.x, finger.y, timeOf(one), forceOf(one));
    }
  }
  /** A mouse shows where it is before it writes, and the brush is there already. */
  function hoverAt(event) {
    const [x, y] = cellOf(event);
    hand.hover = x > -3 && y > -3 && x < WIDTH + 3 && y < HEIGHT + 3 ? { x, y } : null;
  }
  function onUp(event) {
    if (early === event.pointerId) early = null;
    if (event.pointerId !== finger?.id) return;
    if (event.type === "pointerup") onMove(event);
    liftBrush();
  }
  function liftBrush() {
    if (!finger) return;
    const stroke = ink.stroke;
    ink.lift();
    finger = null;
    hand.catching = null;
    if (stroke) hand.spot = { x: stroke.tipX, y: stroke.tipY };
    hand.until = now + 1.5;
    emit("stroke", { strokes: ink.strokes });
  }
  const prevent = (event) => event.preventDefault();
  const listeners = [
    [canvas, "pointerdown", onDown], [canvas, "pointermove", onMove], [canvas, "pointerup", onUp], [canvas, "pointercancel", onUp],
    [canvas, "lostpointercapture", onUp], [canvas, "pointerleave", () => { hand.hover = null; }], [canvas, "contextmenu", prevent], [canvas, "touchstart", prevent], [window, "blur", liftBrush],
  ];
  if ("onpointerrawupdate" in window) listeners.push([canvas, "pointerrawupdate", onMove]);
  for (const [target, name, act] of listeners) target.addEventListener(name, act, { passive: false });
  canvas.style.touchAction = "none";

  // ---- the brush

  function moveHand(seconds) {
    const stroke = finger && ink.stroke;
    const goal = stroke ? "paper" : scene !== "table" || room ? "home" : hand.hover ? "hover" : hand.spot && now < hand.until ? "air" : "home";
    const to = { paper: { x: stroke?.tipX, y: stroke?.tipY }, hover: hand.hover, air: hand.spot, home: HOME }[goal];
    if (still.matches || room === 1) { // it doesn't travel: it melts away here and comes there
      if (still.matches && (goal !== hand.goal || hand.catching)) hand.was = { ...hand, was: null, from: now };
      const held = goal !== "home";
      Object.assign(hand, to, { lean: held ? 1 : 0, high: held && !stroke ? AIR : 0, pressed: 0, catching: null, speed: {} });
    } else if (stroke) {
      // The way to the finger takes a moment, and the ink doesn't wait for it. From then on the tip is exactly on the ink.
      const start = hand.catching;
      const u = start ? clamp((now - start.from) / start.takes) : 1;
      for (const name of ["x", "y"]) {
        const was = hand[name];
        hand[name] = to[name];
        if (u < 1) hand[name] += start[name] * (1 - smooth(u)) + (start.speed[name] ?? 0) * start.takes * u * (1 - u) ** 2;
        if (seconds > 0) hand.speed[name] = clamp((hand[name] - was) / seconds, -140, 140);
      }
      hand.high = u < 1 ? start.high * (1 - smooth(u)) : 0;
      hand.speed.high = 0;
      hand.pressed = smooth(u) * clamp(stroke.radius * 0.9, 0, 5);
      pull(hand, "lean", 1, 20, seconds);
    } else {
      const pace = { hover: 30, air: 15, home: 7.5 }[goal];
      pull(hand, "x", to.x, pace, seconds);
      pull(hand, "y", to.y, pace, seconds);
      const far = Math.hypot(hand.x - to.x, hand.y - to.y);
      pull(hand, "high", goal === "home" ? clamp((far - 1) * 0.3, 0, AIR) : AIR, 14, seconds);
      pull(hand, "lean", goal === "home" ? 0 : 1, goal === "home" ? 7.5 : 12, seconds);
      hand.pressed *= Math.exp(-seconds / 0.04);
    }
    hand.goal = goal;
  }
  const putAway = () => { hand.until = -9; };

  // ---- the old sensei's red brush

  function linesOf(mark) {
    const ring = (radius, turn) => Array.from({ length: 73 }, (_, i) => {
      const a = turn + (i / 72) * Math.PI * 2.12;
      const r = radius * (1 + 0.035 * Math.sin(a * 2 + 1)) + (i / 72) * 1.2;
      return [MARK_AT.x + r * Math.cos(a) * 1.04, MARK_AT.y + r * Math.sin(a)];
    });
    if (mark === "circle") return [ring(21, 2.2)];
    if (mark === "double") return [ring(22.5, 2.2), ring(15, 2)];
    // The hanamaru: a spiral from the inside out, then petals all around it.
    const spiral = Array.from({ length: 121 }, (_, i) => {
      const t = i / 120;
      const a = -1.2 + t * Math.PI * 5.3;
      const r = 1 + 13.5 * t ** 0.85;
      return [MARK_AT.x + r * Math.cos(a), MARK_AT.y + r * Math.sin(a)];
    });
    const petals = Array.from({ length: 181 }, (_, i) => {
      const t = (i / 180) * 1.02;
      const a = -1.57 + t * Math.PI * 2;
      const r = 17.2 + 8 * Math.abs(Math.sin(t * Math.PI * 8)) ** 0.62;
      return [MARK_AT.x + r * Math.cos(a), MARK_AT.y + r * Math.sin(a)];
    });
    return [spiral, petals];
  }

  function drawMark(mark) {
    red.clear();
    marked = mark;
    drawing = mark ? { lines: linesOf(mark), line: 0, way: 0, rest: 0.35, time: 0, spare: 0, done: null } : null;
    sheetDirty = true;
  }
  /** Where on a line one is after this many cells. */
  function pointOn(line, way) {
    let left = way;
    for (let i = 1; i < line.length; i += 1) {
      const length = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
      if (left <= length) {
        const t = left / (length || 1);
        return [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t];
      }
      left -= length;
    }
    return null;
  }
  function tickMark() {
    const d = drawing;
    d.time += TICK;
    if (d.rest > 0) {
      d.rest -= TICK;
      return;
    }
    const line = d.lines[d.line];
    if (!line) {
      drawing = null;
      d.done?.();
      return;
    }
    if (!red.stroke) red.press(...line[0], d.time);
    d.way += TICK * 190;
    const point = pointOn(line, d.way);
    if (point) red.move(...point, d.time);
    else {
      red.lift();
      Object.assign(d, { line: d.line + 1, way: 0, rest: 0.16 });
    }
  }
  function finishMark() {
    while (drawing) tickMark();
    red.step(0);
  }

  // ---- the cat

  function walkCat(seconds) {
    const walk = cat.walking;
    if (!walk) return;
    walk.wait -= seconds;
    if (walk.wait > 0) return;
    const was = walk.way;
    walk.way += WALK.speed * seconds;
    // Two paws come down at a time, one in front and the one across from it behind.
    const half = WALK.cycle / 2;
    for (let n = Math.ceil((was - WALK.from) / half); n * half + WALK.from < walk.way; n += 1) {
      const right = n % 2 === 0;
      step(walk, right ? 0 : 1, n * half + WALK.from + 22, right ? 7.5 : -7.5);
      step(walk, right ? 2 : 3, n * half + WALK.from - 15, right ? -6 : 6);
    }
    if (walk.way < WALK.to) return;
    melt();
    cat.walking = null;
    cat.sitting = now;
    emit("cat", { what: "sits", prints: walk.prints });
  }
  function step(walk, paw, ahead, side) {
    if (scene !== "table") return; // the sheet is on its way to the wall
    const x = WIDTH / 2 + WAY.x * ahead - WAY.y * side;
    const y = HEIGHT / 2 + WAY.y * ahead + WAY.x * side;
    if (ink.isWet(x, y, 3.5)) {
      if (!walk.stepped) emit("cat", { what: "steps in" });
      walk.stepped = true;
      walk.paws[paw] = 1;
    } else if (walk.paws[paw] > 0.28) {
      ink.paw(x, y, 1, 1, walk.paws[paw]);
      walk.paws[paw] *= 0.84;
      walk.prints += 1;
    }
  }
  const catIsAway = () => Boolean(cat.walking || cat.sitting || cat.jump);

  function moveCat(seconds) {
    walkCat(seconds);
    if (cat.sitting && (now - cat.sitting > 4.2 || (finger && now - cat.sitting > 1))) {
      melt();
      cat.sitting = 0;
      cat.jump = now;
    }
    if (cat.jump && now - cat.jump > (still.matches ? 0 : 0.9)) {
      cat.jump = 0;
      emit("cat", { what: "is back" });
    }
    // Its head ducks behind the edge before it comes, and looks over it again when it's back.
    if (still.matches) cat.hidden = catIsAway() ? 1 : 0;
    else cat.hidden = clamp(cat.hidden + (catIsAway() ? seconds / 0.2 : -seconds / 0.4));
    // Where it looks: at the brush, at the sheet for a while, at you, or about.
    let aim;
    if (now - cat.judges < 3.4) aim = now - cat.judges < 1.4 ? [-0.1, 1] : [0, 0]; // at the sheet, then at you, and that's all
    else if (finger || now < hand.until) {
      const [dx, dy] = [at.x + hand.x - headAt().x - 20, at.y + hand.y - 18];
      const far = Math.hypot(dx, dy) || 1;
      aim = [dx / far, dy / far];
    } else {
      const mood = Math.floor(now / 2.3) * 7919 % 5;
      aim = [[0, 0.9], [0.9, 0.3], [0, 0], [-0.9, 0.5], [0, 0.9]][mood];
    }
    const quick = 1 - Math.exp(-seconds / 0.09);
    cat.gaze[0] += (aim[0] - cat.gaze[0]) * quick;
    cat.gaze[1] += (aim[1] - cat.gaze[1]) * quick;
    if (now > cat.blink + cat.shut) {
      if (cat.turns) cat.tilted = !cat.tilted;
      cat.blink = now + 2.2 + ((now * 997) % 3);
      // Now and then it holds its head another way, and its eyes are shut while it turns.
      cat.turns = !still.matches && (now * 131) % 1 < (cat.tilted ? 0.7 : 0.4);
      cat.shut = cat.turns ? 0.27 : 0.13;
    }
  }
  const headAt = () => ({ x: at.x + 30, y: EDGE - 26 });

  // ---- time

  function advance(seconds) {
    now += seconds;
    if (!art) return;
    ink.rest(clock === "hand" ? now : performance.now() / 1000, seconds);
    const wasWet = ink.liveCount > 0;
    if (scene === "sealing") for (let n = 0; n < 3; n += 1) ink.step(seconds * 2); // it has to be dry when it goes up
    else ink.step(seconds, !cat.walking);
    if (wasWet && !ink.liveCount && !finger && scene === "table") emit("dry");
    if (drawing) {
      drawing.spare += seconds * (scene === "sealing" ? 4 : 1);
      while (drawing && drawing.spare >= TICK) {
        drawing.spare -= TICK;
        tickMark();
      }
    }
    red.step(seconds);
    if (guide && guideLevel !== guideGoal) {
      guideLevel = clamp(guideLevel + Math.sign(guideGoal - guideLevel) * seconds * 2);
      sheetDirty = true;
      if (!guideLevel && !guideGoal) guide = null;
    }
    moveScene(seconds);
    moveHand(seconds);
    moveCat(seconds);
    draw();
  }

  function moveScene(seconds) {
    if (cleaned) backToTheTable();
    if (away) {
      away.way = clamp(away.way + seconds * away.pace);
      room = away.room * (1 - smooth(away.way));
      if (away.way === 1) [away, room] = [null, 0];
    }
    if (laying) {
      laying.way = clamp(laying.way + seconds * laying.pace);
      if (laying.way === 1) laying = laying.next ? { way: 0, pace: 1 / LAY, under: laying.over, over: null, next: false } : null;
    }
    pull(weight, "x", scene === "sealing" || scene === "leaving" ? 150 : 0, 9, seconds);
    if (sealBack && now - sealBack.from > 0.4) sealBack = null;

    if (scene === "sealing") {
      if (drawing || away || laying) since = now; // one after the other
      const t = now - since;
      if (t > (still.matches ? 0.2 : SEALING.down) && !sealed) {
        melt();
        sealed = true;
        sheetDirty = true;
        emit("seal");
      }
      if (t > SEALING.end) {
        ink.settle();
        guide = null;
        sheetDirty = true;
        paint(true);
        scroll = drawScroll(sheet);
        melt();
        [scene, since] = ["leaving", now];
      }
    }
    if (scene === "leaving") {
      const t = now - since;
      room = still.matches ? 1 : smooth((t - UP.begin) / UP.room);
      if (t > UP.end || still.matches) {
        [scene, since, hungAt, room] = ["wall", now, now, 1];
        Object.assign(weight, { x: 0, speed: {} });
        Object.assign(cat, { walking: null, sitting: 0, jump: 0, hidden: 0 });
        const done = hung;
        hung = null;
        emit("hung");
        done?.(true);
      }
    }
  }

  /** The wall goes up again and takes along what hangs there, and the table comes from below. */
  function backToTheTable() {
    const calls = cleaned;
    cleaned = null;
    melt();
    if (scene === "sealing") {
      sealBack = { from: now, ...sealSpot(now - since) };
      [scene, since] = ["table", now];
      freshSheet();
    } else if (scene !== "table") {
      if (still.matches) room = 0;
      else away = { way: 0, pace: 1 / DOWN, room, scroll, ...scrollSpot() };
      [scene, since] = ["table", now];
      freshSheet(away && room < 1 ? "bare" : "there");
    }
    emit("clean");
    for (const resolve of calls) resolve();
  }

  /** For a device that asks for less motion: what one sees now melts into what comes next. */
  function melt() {
    if (still.matches && table && art) melting = { from: now, picture: copyOf(canvas) };
  }

  // ---- drawing

  /**
   * The sheet: paper, the pale word, black ink, red ink, the seal. New ink is there at once, but ink that dries or begins to
   * shine takes a moment to change its colour.
   */
  function paint(atOnce = false) {
    const soft = atOnce ? 1 : 1 - Math.exp((paintedAt - now) / 0.07);
    paintedAt = now;
    if (!sheetDirty && !fading && !ink.changed && !red.changed) return;
    ink.changed = false;
    red.changed = false;
    sheetDirty = false;
    fading = false;
    const level = Math.round(guideLevel * 16) / 16;
    for (let i = 0; i < cells.length; i += 1) {
      const [over, under] = [red.shade[i], ink.shade[i]];
      const shade = over ? over + 8 : under;
      const was = shown[i];
      shown[i] = shade;
      if (!shade) {
        cells[i] = guide?.[i] ? mix(paper[i], colors.guide[i % 7 === 0 ? 1 : 0], level) : paper[i];
        continue;
      }
      const color = over ? colors.red[over] : colors.black[under];
      if (cells[i] === color) continue;
      const isNew = !was || (was < 8) !== (shade < 8) || ((shade & 7) > 3 && (was & 7) < 4);
      cells[i] = isNew ? color : mix(cells[i], color, soft);
      if (cells[i] !== color) fading = true;
    }
    sheetPen.putImageData(pixels, 0, 0);
    if (sealed) sheetPen.drawImage(seal, 7, HEIGHT - SEAL_SIZE - 7);
  }

  const thing = (name, x, y) => {
    const [u, v, w, h] = THINGS[name];
    c.drawImage(art.things, u, v, w, h, x, y, w, h);
  };
  const shade = (x, y, width, height, strength = 0.4) => {
    c.fillStyle = `rgb(10 4 16 / ${strength})`;
    c.fillRect(x, y, width, height);
  };

  function draw() {
    if (!art || !table) return;
    paint();
    const down = Math.round(room * view.rows); // the wall is right above the table
    if (room < 1) {
      c.setTransform(1, 0, 0, 1, 0, down);
      drawOnTable();
      c.setTransform(1, 0, 0, 1, 0, 0);
    }
    if (room > 0) c.drawImage(wall, 0, down - view.rows);
    if (away) hangUp(away.scroll, away.x, away.y - smooth(away.way) * view.rows, away.open, away.open === 1 ? swing() : 0);
    else if (scene === "leaving" || scene === "wall") {
      const { x, y, open } = scrollSpot();
      hangUp(scroll, x, y, open, scene === "wall" ? swing() : 0);
    }
    if (room < 1) {
      c.setTransform(1, 0, 0, 1, 0, down);
      drawCat();
      c.setTransform(1, 0, 0, 1, 0, 0);
    }
    if (melting) {
      c.globalAlpha = 1 - clamp((now - melting.from) / MELT);
      c.drawImage(melting.picture, 0, 0);
      c.globalAlpha = 1;
      if (now - melting.from >= MELT) melting = null;
    }
  }

  function drawOnTable() {
    const t = now - since;
    c.drawImage(table, 0, 0);
    drawHead();
    const right = at.x + WIDTH + 6;
    const top = at.y - 4;
    if (scene !== "leaving") drawSheets(at.x, at.y);
    const slide = Math.round(weight.x);
    shade(at.x + 14 + slide, at.y - 1, 77, 9, 0.28);
    thing("weight", at.x + 13 + slide, at.y - 4);

    shade(right + 2, top + 3, 29, 36);
    thing("stone", right, top);
    drawPool(right, top);
    shade(right + 13, top + 78, 16, 13, 0.35);
    thing("dish", right + 11, top + 75);
    const isAway = hand.goal !== "home" || hand.was;
    if (!isAway) drawBrush(hand);
    const { x, y, high } = sealSpot(t);
    const near = 1 - clamp(high / 5); // in the air its shadow is smaller
    shade(Math.round(x) + 2, Math.round(y + 12 - 6 * near), 16, Math.round(8 + 6 * near), 0.35);
    thing("seal", Math.round(x), Math.round(y - high));
    if (!isAway) return;
    const there = hand.was ? clamp((now - hand.was.from) / MELT) : 1;
    if (there < 1) drawBrush(hand.was, 1 - there);
    else hand.was = null;
    drawBrush(hand, there);
  }

  /** The sheet on the table. A new one is rolled out over the old one, from the paper weight down. */
  function drawSheets(x, y) {
    const top = laying?.next ? laying.over : sheet;
    const front = laying ? Math.round(smooth(laying.way) * HEIGHT) : HEIGHT;
    if (!laying || laying.under) shade(x + 1, y + 2, WIDTH + 1, HEIGHT);
    else shade(x + 1, y + 2, WIDTH + 1, front);
    if (laying?.under) c.drawImage(laying.under, x, y);
    if (front) c.drawImage(top, 0, 0, WIDTH, front, x, y, WIDTH, front);
    // What is still rolled up gets thinner and thinner.
    const thick = Math.round(Math.min(front / 2, 4 + 5 * (1 - front / HEIGHT), (HEIGHT - front) / 2));
    if (thick < 1) return;
    for (let row = 0; row < 5; row += 1) shade(x + 1, y + front + thick + row, WIDTH, 1, 0.34 - row * 0.065);
    for (let row = 0; row < thick; row += 1) {
      c.fillStyle = ROLL[Math.floor(((row + 0.5) / thick) * ROLL.length)];
      c.fillRect(x - 1, y + front + row, WIDTH + 2, 1);
    }
    c.fillStyle = "#a08a78";
    c.fillRect(x - 1, y + front, 1, thick);
    c.fillRect(x + WIDTH, y + front, 1, thick);
  }
  /** What one sees of two sheets right now, as one sheet. */
  function asSeen() {
    const seen = layer(WIDTH, HEIGHT);
    const p = seen.getContext("2d");
    const front = Math.round(smooth(laying.way) * HEIGHT);
    p.drawImage(laying.under ?? laying.over, 0, 0);
    if (front) p.drawImage(laying.over, 0, 0, WIDTH, front, 0, 0, WIDTH, front);
    return seen;
  }

  /** The seal: in its place, on its way to the paper, or on its way back. */
  function sealSpot(t) {
    const home = { x: at.x + WIDTH + 17, y: at.y + 44, high: 0 };
    if (sealBack) {
      const u = smooth((now - sealBack.from) / 0.4);
      return { x: between(sealBack.x, home.x, u), y: between(sealBack.y, home.y, u), high: sealBack.high * (1 - u) };
    }
    if (scene !== "sealing" || still.matches || t <= 0) return home;
    const { there, down, up, back } = SEALING;
    const u = clamp((t - up) / (back - up));
    const go = t < there ? smooth(t / there) : 1 - smooth(u);
    const high = t < there ? 14 * Math.sin(go * Math.PI * 0.5) : t < down ? 14 * (1 - ((t - there) / (down - there)) ** 2) : 10 * Math.sin(u * Math.PI);
    return { x: between(home.x, at.x + 7, go), y: between(home.y, at.y + HEIGHT - 27, go), high };
  }

  /** The ink in the stone trembles when the brush has just been in it. */
  function drawPool(x, y) {
    const t = now - poolAt;
    if (t > 1.3 || t < 0) return;
    for (const late of [0, 0.3]) {
      const r = (t - late) * 9;
      if (r < 1 || r > 8.4) continue;
      c.fillStyle = `rgb(93 84 124 / ${Math.round(Math.sin(((r - 1) / 7.4) * Math.PI) * 10) / 12})`;
      for (let a = 0; a < 44; a += 1) {
        const angle = (a / 44) * Math.PI * 2;
        if ((a >> 2) % 3 === 2) continue;
        c.fillRect(Math.round(x + 14.5 + Math.cos(angle) * r * 1.05), Math.round(y + 12 + Math.sin(angle) * r * 0.82), 1, 1);
      }
    }
  }

  /**
   * The brush. It lies there with its hair toward you, or an unseen hand holds it: then it leans to the right, and its hair
   * gives way the harder it is pressed. Everything in between is `lean`, from 0 to 1.
   */
  function drawBrush({ x, y, high, lean, pressed }, alpha = 1) {
    const [u, v, w, h] = THINGS.brush;
    const [tipX, tipY] = [Math.round(at.x + x - 3.5), Math.round(at.y + y - high)];
    c.globalAlpha = alpha;
    // The higher it is, the further away and the paler is its shadow.
    const dark = between(0.35, 0.24, lean) * (1 - high / (AIR * 3.2));
    const ground = Math.round(at.y + y + 4 + high * 0.5);
    const tall = between(54, 31, lean);
    for (let n = Math.round(6 * lean); n < tall; n += 1) {
      shade(Math.round(at.x + x - 0.5 + high * 0.7 + n * 0.72 * lean), ground - n, lean > 0.5 ? 3 : 4, 1, dark);
    }
    for (let n = 0; ; n += 1) {
      const row = Math.round(pressed + n + Math.max(0, n - 19) * lean); // seen from above the handle is shorter than it is
      if (row >= h) break;
      c.drawImage(art.things, u, v + row, w, 1, tipX + Math.round(n * 0.5 * lean), tipY - n, w, 1);
    }
    c.globalAlpha = 1;
  }

  function drawHead() {
    if (cat.hidden === 1) return;
    const { x, y } = headAt();
    const down = Math.round(smooth(cat.hidden) * 32);
    const shut = now > cat.blink;
    const turn = shut && cat.turns ? smooth((now - cat.blink) / cat.shut) : 0;
    const tilt = cat.tilted ? 1 - turn : turn;
    c.save();
    c.beginPath();
    c.rect(0, 0, view.columns, EDGE + 3);
    c.clip();
    if (down < 6) shade(x + 3, EDGE + 1, 36, 3, 0.35);
    if (shut) for (let i = 0; i < 40; i += 1) c.drawImage(art.peeks, 40 + i, 0, 1, 31, x + i, y + down - 2 + Math.round((i - 16) * 0.2 * tilt), 1, 31);
    else {
      c.drawImage(art.peeks, cat.tilted ? 80 : 0, 0, 40, 31, x, y + down - 2, 40, 31);
      const eyes = cat.tilted ? [[13, 18], [25, 21]] : [[13, 19], [25, 19]];
      const you = Math.hypot(...cat.gaze) < 0.3;
      c.fillStyle = "#1a0f16";
      for (const [ex, ey] of eyes) {
        const [px, py] = [Math.round(x + ex + cat.gaze[0] * 2), Math.round(y + down - 2 + ey + cat.gaze[1] * 1.6)];
        if (you) {
          c.fillRect(px - 1, py - 2, 3, 5);
          c.fillRect(px - 1, py - 1, 3, 3);
        } else c.fillRect(px - 1, py - 2, 2, 4);
      }
    }
    c.restore();
  }

  function drawCat() {
    const [w, h] = [art.walks.width / 4, art.walks.height];
    const t = now - (cat.sitting || cat.jump);
    const curl = cat.sitting && !still.matches ? t / 0.17 : 9; // it pulls itself together and sits up
    c.imageSmoothingEnabled = false;
    if (cat.walking?.wait <= 0 || (cat.sitting && curl < 1)) {
      const way = cat.walking?.way ?? WALK.to;
      const frame = ((Math.floor(((way - WALK.from) / WALK.cycle) * 4) % 4) + 4) % 4;
      const less = cat.walking ? 0 : smooth(curl);
      const [wide, tall] = [1 - 0.32 * less, 1 - 0.52 * less];
      const solid = cat.walking ? 1 : clamp((1 - curl) / 0.35);
      const [footX, footY] = [at.x + WIDTH - 4, at.y + HEIGHT + 2];
      const x = Math.round(footX + (at.x + WIDTH / 2 + WAY.x * way - 45 - footX) * wide);
      const y = Math.round(footY + (at.y + HEIGHT / 2 + WAY.y * way - 45 - footY) * tall);
      c.save();
      c.beginPath();
      c.rect(0, EDGE, view.columns, view.rows);
      c.clip();
      c.globalAlpha = 0.3 * solid;
      c.drawImage(art.shadow, frame * w, 0, w, h, x + 3, y + 4, Math.round(w * wide), Math.round(h * tall));
      c.globalAlpha = solid;
      c.drawImage(art.walks, frame * w, 0, w, h, x, y, Math.round(w * wide), Math.round(h * tall));
      c.restore();
    }
    if ((cat.sitting && curl > 0.4) || cat.jump) {
      c.globalAlpha = clamp((curl - 0.4) / 0.35); // for three pictures one sees both, and it's one black bundle
      const up = cat.sitting ? clamp((curl - 1) / 1.8) : 1;
      const tall = Math.round(46 * (0.52 + 0.48 * smooth(up) + 0.09 * Math.sin(up * Math.PI)));
      const wide = 30 + 2 * Math.round(4 * (1 - smooth(up)));
      const [x, y] = [at.x + WIDTH - 5 - wide / 2, at.y + HEIGHT + 6];
      const fall = cat.jump ? Math.round(t * -95 + t * t * 430) : 0;
      const pleased = cat.sitting && t % 3 > 1.5 && t % 3 < 2.3;
      const near = cat.jump ? 1 - t / 0.15 : 1;
      if (near > 0) shade(x + 5, y - 3, wide - 5, 4, 0.35 * near);
      c.drawImage(art.sits, pleased ? 30 : 0, 0, 30, 46, x, y - tall + fall, wide, tall);
      c.globalAlpha = 1;
    }
  }

  // ---- the scroll

  /** Where the scroll is between table and wall, and how much of its cloth is out. */
  function scrollSpot() {
    if (scene === "wall") return { ...wallAt, open: 1 };
    const t = now - since;
    const go = smooth((t - UP.begin) / UP.room);
    return {
      x: between(at.x - SCROLL.paper.x, wallAt.x, go),
      y: between(at.y - SCROLL.paper.y, wallAt.y, go) - 4 * smooth(t / 0.3) * (1 - go),
      open: clamp((t - UP.cloth) / (UP.end - UP.cloth)),
    };
  }
  /** It begins to sway from nothing, and never quite stops. */
  function swing() {
    const t = now - hungAt;
    return still.matches ? 0 : Math.sin(t * 1.9) * (1.3 + 2.4 * Math.exp(-t / 2.5)) * (1 - Math.exp(-t / 0.9));
  }
  function hangUp(picture, left, upper, open, sway) {
    const [x, y] = [Math.round(left), Math.round(upper)];
    const { width, height, paper: p } = SCROLL;
    if (open === 1) {
      for (const shadow of [true, false]) {
        for (let row = 0; row < height; row += 1) {
          const shift = Math.round(sway * (row / height));
          if (!shadow) c.drawImage(picture, 0, row, width, 1, x + shift, y + row, width, 1);
          else if (row > 13) shade(x + shift + 8, y + row + 3, width - 9, 1, 0.5);
        }
      }
      return;
    }
    // The cloth comes out from behind the paper: first a little to the sides, then up and down with a stick at each end.
    const side = Math.round(between(p.x + 1, 0, smooth(open / 0.45)));
    const first = Math.round(between(p.y + 2, 0, smooth(open)));
    const last = Math.round(between(p.y + HEIGHT - 12, height - 10, smooth(open)));
    const top = Math.min(p.y, first + 14);
    shade(x + Math.max(8, side + 3), y + top + 3, width - 9 - Math.max(0, side - 5) * 2, last + 10 - top, 0.5);
    for (const [from, tall, to] of [[first + 17, last - first - 17, first + 17], [0, 17, first], [height - 10, 10, last]]) {
      if (tall > 0) c.drawImage(picture, side, from, width - side * 2, tall, x + side, y + to, width - side * 2, tall);
    }
    c.drawImage(picture, p.x, p.y, WIDTH, HEIGHT, x + p.x, y + p.y, WIDTH, HEIGHT);
  }

  // ---- what the page can ask for

  /** All the words, one after the other and only while the brush is in the air, so that no stroke stutters. */
  async function learn() {
    for (const [text] of WORDS) {
      do await new Promise((resolve) => { setTimeout(resolve, 50); }); while (finger);
      known.set(text, asWord(text, await maskOf(text)));
    }
  }

  /** An empty sheet. It's rolled out over the last one, or on the bare table, or it's there already because nobody can see it. */
  function freshSheet(how = "over") {
    if (still.matches || how === "there") laying = null;
    else if (how === "bare") laying = { way: 0, pace: 1 / LAY, under: null, over: null, next: false };
    else if (!laying) laying = { way: 0, pace: 1 / LAY, under: copyOf(sheet), over: null, next: false };
    else if (laying.way > 0 && !laying.next) Object.assign(laying, { over: copyOf(sheet), next: true }); // one after the other
    finger = null;
    hand.catching = null;
    putAway();
    ink.clear();
    drawMark(null);
    guide = null;
    word = null;
    sealed = false;
    cat.judges = -9;
    cat.walking?.paws.fill(0); // it walks on, but not with ink from another sheet
    sheetDirty = true;
    clearedAt = now;
  }
  /** Nobody has seen the new sheet yet, so the word can be on it from the beginning. */
  const isUnseen = () => now === clearedAt || room === 1 || Boolean(laying && (laying.next || smooth(laying.way) * HEIGHT < 8));

  const brush = {
    /** An empty sheet. Resolves when it lies there. */
    clear() {
      wanted += 1;
      hung?.(false);
      hung = null;
      if (scene === "table") {
        melt();
        freshSheet();
        return Promise.resolve();
      }
      return new Promise((resolve) => { (cleaned ??= []).push(resolve); });
    },
    /** A new sheet with a word in pale grey to draw over. Resolves to false when something else came first. */
    async word(text) {
      const cleared = brush.clear();
      const mine = wanted;
      const [mask] = await Promise.all([maskOf(text), cleared]);
      if (mine !== wanted) return false;
      [guide, guideLevel, guideGoal, word] = [mask, isUnseen() ? 1 : 0, 1, asWord(text, mask)];
      learning ??= learn();
      sheetDirty = true;
      return true;
    },
    /** The cat walks over the sheet. False while it's already on its way. */
    cat() {
      if (catIsAway() || scene !== "table") return false;
      putAway();
      melt();
      const start = -(WIDTH + at.y - EDGE) / WAY.y; // all of it is still behind the edge
      cat.walking = { way: start, wait: 0.2 + (away ? (1 - away.way) / away.pace : 0), paws: [0, 0, 0, 0], prints: 0, stepped: false };
      emit("cat", { what: "comes" });
      return true;
    },
    /** The old sensei looks at it. Without a word on the sheet, and for a scribble, there is no mark and the cat has a look. */
    mark() {
      if (scene !== "table" || drawing) return null;
      liftBrush();
      putAway();
      const result = word ? judge(ink.shade, word, [...known.values()]) : { mark: null, covered: 0, beside: 0, reads: null };
      if (guide && result.mark) guideGoal = 0;
      drawMark(result.mark);
      if (result.mark) drawing.done = () => emit("mark", result);
      else {
        cat.judges = now;
        emit("mark", result);
      }
      return result;
    },
    /** Seal, scroll, wall. Resolves when it hangs. */
    hang() {
      if (scene !== "table") return Promise.resolve(false);
      liftBrush();
      putAway();
      early = null;
      guideGoal = 0;
      wanted += 1;
      cat.walking?.paws.fill(0);
      [scene, since] = ["sealing", now];
      return new Promise((resolve) => { hung = resolve; });
    },
    /** The sheet as text, always 4994 letters: the mark, the seal, and two bits for every cell. */
    data() {
      const mark = Object.keys(MARKS).find((key) => MARKS[key] === marked);
      return mark + (sealed ? "s" : "-") + ink.pack();
    },
    /** A sheet from data(). `{ hung: true }` shows it on the wall at once. */
    load(data, { hung: onWall = false } = {}) {
      const text = String(data);
      if (!Object.hasOwn(MARKS, text[0] ?? "") || !"s-".includes(text[1] ?? "?")) throw new TypeError("This isn't a sheet of paper.");
      const copy = new Ink();
      copy.unpack(text.slice(2)); // throws before anything here has changed
      wanted += 1;
      hung?.(false);
      for (const resolve of cleaned ?? []) resolve();
      [hung, cleaned, away, sealBack, melting, early] = [null, null, null, null, null, null];
      freshSheet("there");
      ink.unpack(text.slice(2));
      drawMark(MARKS[text[0]]);
      finishMark();
      red.settle();
      sealed = text[1] === "s";
      paint(true);
      [scene, since, room] = ["table", now, 0];
      if (onWall) {
        scroll = drawScroll(sheet);
        [scene, since, room, hungAt] = ["wall", now, 1, now - 9];
      }
      draw();
    },
    /** The scroll on its piece of wall as a PNG, every cell `size` pixels wide. */
    picture(size = 4) {
      paint(true);
      const [width, height] = [SCROLL.width + 24, SCROLL.height + 22];
      const small = layer(width, height);
      const p = small.getContext("2d");
      p.drawImage(drawWall(width, height, { x: 12, y: 12 }), 0, 0);
      p.fillStyle = "rgb(10 4 16 / 0.5)";
      p.fillRect(20, 29, SCROLL.width - 9, SCROLL.height - 14);
      p.drawImage(drawScroll(sheet), 12, 12);
      const large = layer(width * size, height * size);
      const g = large.getContext("2d");
      g.imageSmoothingEnabled = false;
      g.drawImage(small, 0, 0, large.width, large.height);
      return new Promise((resolve) => { large.toBlob(resolve, "image/png"); });
    },
    /** What's going on, for your buttons and for tests. */
    look: () => ({
      scene, time: now, word: word?.text ?? null, mark: marked, drawing: Boolean(drawing), sealed, empty: ink.empty, wet: ink.liveCount > 0,
      cat: cat.walking ? "walks" : cat.sitting ? "sits" : cat.jump ? "jumps" : "watches", sheet: { ...at }, cell: view.scale / view.ratio, view,
      moves: Boolean(laying || away), brush: { x: hand.x, y: hand.y, high: hand.high, lean: hand.lean },
    }),
    advance,
    fit,
    stop() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      for (const [target, name, act] of listeners) target.removeEventListener(name, act);
    },
    ready: null,
  };

  // ---- go

  let frame = 0;
  let last = null;
  function tick(time) {
    frame = requestAnimationFrame(tick);
    const seconds = last === null ? 0 : clamp((time - last) / 1000, 0, 0.1);
    last = time;
    advance(seconds);
  }
  const observer = new ResizeObserver(fit);
  brush.ready = Promise.all(Object.entries(PICTURES).map(async ([name, url]) => [name, await load(url)])).then((loaded) => {
    art = Object.fromEntries(loaded);
    art.shadow = layer(art.walks.width, art.walks.height);
    const s = art.shadow.getContext("2d");
    s.drawImage(art.walks, 0, 0);
    s.globalCompositeOperation = "source-in";
    s.fillStyle = "#0a0410";
    s.fillRect(0, 0, art.shadow.width, art.shadow.height);
    seal = drawSeal();
    observer.observe(canvas.parentElement);
    fit();
    if (clock !== "hand") frame = requestAnimationFrame(tick);
  });
  return brush;
}
