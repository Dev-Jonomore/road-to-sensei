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
const MARK_AT = { x: 72, y: 111 };
const TICK = 1 / 120; // the red brush moves in even steps, so a mark looks the same wherever it's drawn

const WALK = { speed: 37, cycle: 20, from: -128, to: 84 }; // the cat, in cells along its way
const WAY = { x: 0.585, y: 0.811 }; // from corner to corner

const ease = (t) => 1 - (1 - t) ** 3;
const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));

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
  let guideLeft = 0;
  let word = null;
  let wanted = 0; // counts the calls of word(), so a slow one can't overtake
  const known = new Map(); // the words he can tell apart
  let learning = null;
  let sheetDirty = true;
  let finger = null; // { id, x, y } while the brush is on the paper
  let lastInk = -9;
  let poolAt = -9;
  let marked = null; // the mark on the sheet
  let drawing = null; // the red brush at work: { lines, line, way, rest, done }
  let sealed = false;
  let scene = "table"; // or "sealing", "leaving", "wall"
  let since = 0; // when the scene began
  let scroll = null;
  let hung = null; // what to call when it hangs
  let arrive = -9; // when the new sheet came
  let dark = null; // { from, then }: the picture goes dark and comes back as something else
  const cat = { walking: null, sitting: 0, jump: 0, seen: -9, gaze: [0, 0], judges: -9, blink: 3, tilt: -9 };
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
    if (finger || scene !== "table" || dark || !art || (event.pointerType === "mouse" && event.button !== 0)) return;
    event.preventDefault();
    if (drawing) finishMark();
    canvas.setPointerCapture?.(event.pointerId);
    const [x, y] = cellOf(event);
    arrive = -9;
    finger = { id: event.pointerId, x, y, seen: event.timeStamp };
    cat.judges = -9;
    poolAt = now;
    ink.press(x, y, timeOf(event), forceOf(event));
  }
  function onMove(event) {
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
  function onUp(event) {
    if (event.pointerId !== finger?.id) return;
    if (event.type === "pointerup") onMove(event);
    liftBrush();
  }
  function liftBrush() {
    if (!finger) return;
    ink.lift();
    finger = null;
    lastInk = now;
    if (Math.floor(now * 7) % 3 === 0) cat.tilt = now;
    emit("stroke", { strokes: ink.strokes });
  }
  const prevent = (event) => event.preventDefault();
  const listeners = [
    [canvas, "pointerdown", onDown], [canvas, "pointermove", onMove], [canvas, "pointerup", onUp], [canvas, "pointercancel", onUp],
    [canvas, "lostpointercapture", onUp], [canvas, "contextmenu", prevent], [canvas, "touchstart", prevent], [window, "blur", liftBrush],
  ];
  if ("onpointerrawupdate" in window) listeners.push([canvas, "pointerrawupdate", onMove]);
  for (const [target, name, act] of listeners) target.addEventListener(name, act, { passive: false });
  canvas.style.touchAction = "none";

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
    cat.walking = null;
    cat.sitting = now;
    emit("cat", { what: "sits", prints: walk.prints });
  }
  function step(walk, paw, ahead, side) {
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
      cat.sitting = 0;
      cat.jump = now;
    }
    if (cat.jump && now - cat.jump > 0.9) {
      cat.jump = 0;
      cat.seen = now;
      emit("cat", { what: "is back" });
    }
    // Where it looks: at the brush, at the sheet for a while, at you, or about.
    let aim;
    if (now - cat.judges < 3.4) aim = now - cat.judges < 1.4 ? [-0.1, 1] : [0, 0]; // at the sheet, then at you, and that's all
    else if (finger || now - lastInk < 1.2) {
      const spot = finger ?? cat.spot ?? { x: 52, y: 60 };
      cat.spot = { x: spot.x, y: spot.y };
      const [dx, dy] = [at.x + spot.x - headAt().x - 20, at.y + spot.y - 18];
      const far = Math.hypot(dx, dy) || 1;
      aim = [dx / far, dy / far];
    } else {
      const mood = Math.floor(now / 2.3) * 7919 % 5;
      aim = [[0, 0.9], [0.9, 0.3], [0, 0], [-0.9, 0.5], [0, 0.9]][mood];
    }
    const quick = 1 - Math.exp(-seconds / 0.05);
    cat.gaze[0] += (aim[0] - cat.gaze[0]) * quick;
    cat.gaze[1] += (aim[1] - cat.gaze[1]) * quick;
    if (now > cat.blink + 0.13) cat.blink = now + 2.2 + ((now * 997) % 3);
  }
  const headAt = () => ({ x: at.x + 30, y: EDGE - 26 });

  // ---- time

  function advance(seconds) {
    now += seconds;
    if (!art) return;
    ink.rest(clock === "hand" ? now : performance.now() / 1000, seconds);
    const wasWet = ink.liveCount > 0;
    ink.step(seconds, !cat.walking);
    if (wasWet && !ink.liveCount && !finger) emit("dry");
    if (drawing) {
      drawing.spare += seconds;
      while (drawing && drawing.spare >= TICK) {
        drawing.spare -= TICK;
        tickMark();
      }
    }
    red.step(seconds);
    if (guide && guideLeft < 1) {
      guideLeft = Math.max(0, guideLeft - seconds * 1.6);
      sheetDirty = true;
      if (guideLeft === 0) guide = null;
    }
    moveCat(seconds);
    moveScene();
    draw();
  }

  function moveScene() {
    const t = now - since;
    if (scene === "sealing" && t > 0.42 && !sealed) {
      sealed = true;
      sheetDirty = true;
      emit("seal");
    }
    if (scene === "sealing" && t > 1.15) [scene, since] = ["leaving", now];
    else if (scene === "leaving" && t > 0.62 && !dark) fade(() => {
      paint();
      scroll = drawScroll(sheet);
      [scene, since] = ["wall", now];
      const done = hung;
      hung = null;
      emit("hung");
      done?.(true);
    });
    if (dark && dark.then && now - dark.from > (still.matches ? 0 : 0.24)) {
      const { then } = dark;
      dark.then = null;
      dark.from = now;
      then();
    } else if (dark && !dark.then && now - dark.from > 0.3) dark = null;
  }
  const fade = (then) => { dark = { from: now, then }; };

  // ---- drawing

  /** The sheet: paper, the pale word, black ink, red ink, the seal. */
  function paint() {
    if (!sheetDirty && !ink.changed && !red.changed) return;
    ink.changed = false;
    red.changed = false;
    sheetDirty = false;
    for (let i = 0; i < cells.length; i += 1) {
      const [over, under] = [red.shade[i], ink.shade[i]];
      if (over) cells[i] = colors.red[over];
      else if (under) cells[i] = colors.black[under];
      else if (guide?.[i] && (i * 37) % 64 < guideLeft * 64) cells[i] = colors.guide[i % 7 === 0 ? 1 : 0];
      else cells[i] = paper[i];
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
    if (scene === "wall") drawOnWall();
    else drawOnTable();
    if (dark) drawDark();
  }

  function drawOnTable() {
    const t = now - since;
    c.drawImage(table, 0, 0);
    drawHead();
    const right = at.x + WIDTH + 6;
    const top = at.y - 4;
    // The sheet, on its way in or out.
    let lift = 0;
    if (scene === "leaving") lift = -Math.round(clamp(t / 0.6) ** 2 * (at.y + HEIGHT + 8));
    else if (now - arrive < 0.34 && !still.matches) lift = Math.round((1 - ease((now - arrive) / 0.34)) * (view.rows - at.y));
    const thump = scene === "sealing" && t > 0.42 && t < 0.54 && !still.matches ? 1 : 0;
    const [x, y] = [at.x, at.y + lift + thump];
    shade(x + 1, y + 2, WIDTH + 1, HEIGHT);
    c.drawImage(sheet, x, y);
    const slide = scene === "table" ? 0 : Math.round(ease(clamp(t / 0.3)) * 150);
    shade(x + 14 + slide, at.y - 1, 77, 9, 0.28);
    thing("weight", x + 13 + slide, at.y - 4);

    shade(right + 2, top + 3, 29, 36);
    thing("stone", right, top);
    drawPool(right, top);
    const [sealX, sealY] = [right + 11, top + 48];
    if (!finger) {
      shade(right + 4, top + 49, 4, 54, 0.35);
      thing("brush", right + 1, top + 45);
    }
    shade(sealX + 2, sealY + 30, 16, 13, 0.35);
    thing("dish", sealX, sealY + 27);
    if (scene === "sealing" && t < 0.95) {
      const [toX, toY] = [at.x + 7, at.y + HEIGHT - 27];
      const go = t < 0.3 ? ease(t / 0.3) : t < 0.6 ? 1 : 1 - ease((t - 0.6) / 0.35);
      const high = t < 0.3 ? 14 * Math.sin((t / 0.3) * Math.PI * 0.5) : t < 0.42 ? 14 * (1 - ((t - 0.3) / 0.12) ** 2) : t < 0.6 ? 0 : 10 * Math.sin(((t - 0.6) / 0.35) * Math.PI);
      const [px, py] = [Math.round(sealX + (toX - sealX) * go), Math.round(sealY + (toY - sealY) * go)];
      shade(px + 2, py + 12, 15, 8, 0.35);
      thing("seal", px, Math.round(py - high));
    } else {
      shade(sealX + 2, sealY + 6, 16, 14, 0.35);
      thing("seal", sealX, sealY);
    }
    if (finger) drawBrush();
    drawCat();
  }

  /** The ink in the stone trembles when the brush has just been in it. */
  function drawPool(x, y) {
    const t = now - poolAt;
    if (t > 0.9 || t < 0) return;
    for (const late of [0, 0.22]) {
      const r = (t - late) * 13;
      if (r < 1 || r > 8.4) continue;
      c.fillStyle = r < 5 ? "#5d547c" : "#332b49";
      for (let a = 0; a < 44; a += 1) {
        const angle = (a / 44) * Math.PI * 2;
        if ((a >> 2) % 3 === 2) continue;
        c.fillRect(Math.round(x + 14.5 + Math.cos(angle) * r * 1.05), Math.round(y + 12 + Math.sin(angle) * r * 0.82), 1, 1);
      }
    }
  }

  /** The brush in an unseen hand: it leans to the right, and its hair gives way the harder it is pressed. */
  function drawBrush() {
    const s = ink.stroke;
    if (!s) return;
    const [u, v, w, h] = THINGS.brush;
    const [x, y] = [at.x + s.tipX, at.y + s.tipY];
    const pressed = Math.round(clamp(s.radius * 0.9, 0, 5));
    let row = pressed;
    for (let n = 0; row < h; n += 1) {
      const shift = Math.round(n * 0.5);
      if (n > 6) shade(Math.round(x - 3 + shift + 5 + n * 0.16), Math.round(y - n + 5 + n * 0.22), 3, 1, 0.16);
      c.drawImage(art.things, u, v + row, w, 1, Math.round(x - 3.5) + shift, Math.round(y - n), w, 1);
      row += n > 19 ? 2 : 1; // seen from above the handle is shorter than it is
    }
  }

  function drawHead() {
    if (catIsAway()) return;
    const walkedOff = now - cat.seen < 0.3 ? 1 - ease((now - cat.seen) / 0.3) : 0;
    const { x, y } = headAt();
    const down = Math.round(walkedOff * 30);
    const shut = now > cat.blink;
    const tilted = !shut && now - cat.tilt < 1.6 && !finger;
    const frame = shut ? 1 : tilted ? 2 : 0;
    c.save();
    c.beginPath();
    c.rect(0, 0, view.columns, EDGE + 3);
    c.clip();
    if (down < 6) shade(x + 3, EDGE + 1, 36, 3, 0.35);
    c.drawImage(art.peeks, frame * 40, 0, 40, 31, x, y + down - 2, 40, 31);
    if (!shut) {
      const eyes = tilted ? [[13, 18], [25, 21]] : [[13, 19], [25, 19]];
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
    if (cat.walking && cat.walking.wait <= 0) {
      const { way } = cat.walking;
      const frame = Math.floor(((way - WALK.from) / WALK.cycle) * 4) % 4;
      const [x, y] = [Math.round(at.x + WIDTH / 2 + WAY.x * way - 45), Math.round(at.y + HEIGHT / 2 + WAY.y * way - 45)];
      c.save();
      c.beginPath();
      c.rect(0, EDGE, view.columns, view.rows);
      c.clip();
      const [w, h] = [art.walks.width / 4, art.walks.height];
      c.globalAlpha = 0.3;
      c.drawImage(art.shadow, frame * w, 0, w, h, x + 3, y + 4, w, h);
      c.globalAlpha = 1;
      c.drawImage(art.walks, frame * w, 0, w, h, x, y, w, h);
      c.restore();
    } else if (cat.sitting || cat.jump) {
      const x = at.x + WIDTH - 20;
      const y = at.y + HEIGHT - 40;
      const t = cat.jump ? now - cat.jump : 0;
      const fall = Math.round(t * -95 + t * t * 620);
      const pleased = cat.sitting && (now - cat.sitting) % 3 > 1.5 && (now - cat.sitting) % 3 < 2.3;
      if (!cat.jump) shade(x + 5, y + 43, 25, 4, 0.35);
      c.drawImage(art.sits, pleased ? 30 : 0, 0, 30, 46, x, y + fall, 30, 46);
    }
  }

  function drawOnWall() {
    const t = now - since;
    c.drawImage(wall, 0, 0);
    const calm = still.matches;
    const drop = calm ? 0 : Math.round((1 - ease(clamp(t / 0.55))) * -24);
    const swing = calm ? 0 : Math.sin(t * 1.9) * (1.3 + 4.2 * Math.exp(-t / 1.5));
    const { x, y } = wallAt;
    for (const shadow of [true, false]) {
      for (let row = 0; row < SCROLL.height; row += 1) {
        const shift = Math.round(swing * (row / SCROLL.height));
        if (!shadow) c.drawImage(scroll, 0, row, SCROLL.width, 1, x + shift, y + drop + row, SCROLL.width, 1);
        else if (row > 13) shade(x + shift + 8, y + drop + row + 3, SCROLL.width - 9, 1, 0.5);
      }
    }
  }

  function drawDark() {
    const t = clamp((now - dark.from) / (dark.then ? 0.24 : 0.3));
    c.fillStyle = patterns[Math.round(clamp(dark.then ? t : 1 - t) * 8)];
    c.fillRect(0, 0, view.columns, view.rows);
  }
  const patterns = Array.from({ length: 9 }, (_, level) => { // from nothing to black, in dots
    const tile = layer(4, 4);
    const p = tile.getContext("2d");
    p.fillStyle = "#0b0610";
    [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].forEach((order, i) => {
      if (order < level * 2) p.fillRect(i % 4, i >> 2, 1, 1);
    });
    return c.createPattern(tile, "repeat");
  });

  // ---- what the page can ask for

  /** All the words, one after the other and only while the brush is in the air, so that no stroke stutters. */
  async function learn() {
    for (const [text] of WORDS) {
      do await new Promise((resolve) => { setTimeout(resolve, 50); }); while (finger);
      known.set(text, asWord(text, await maskOf(text)));
    }
  }

  function freshSheet() {
    ink.clear();
    drawMark(null);
    guide = null;
    word = null;
    sealed = false;
    finger = null;
    Object.assign(cat, { walking: null, judges: -9 });
    sheetDirty = true;
    arrive = now;
  }

  const brush = {
    /** An empty sheet. Resolves when it lies there. */
    clear() {
      wanted += 1;
      hung?.(false);
      hung = null;
      if (scene === "table") {
        if (dark) dark = null;
        freshSheet();
        return Promise.resolve();
      }
      return new Promise((resolve) => fade(() => {
        scene = "table";
        since = now;
        freshSheet();
        emit("clean");
        resolve();
      }));
    },
    /** A new sheet with a word in pale grey to draw over. Resolves to false when something else came first. */
    async word(text) {
      await brush.clear();
      const mine = wanted;
      const mask = await maskOf(text);
      if (mine !== wanted) return false;
      [guide, guideLeft, word] = [mask, 1, asWord(text, mask)];
      learning ??= learn();
      sheetDirty = true;
      return true;
    },
    /** The cat walks over the sheet. False while it's already on its way. */
    cat() {
      if (catIsAway() || scene !== "table" || dark) return false;
      cat.walking = { way: WALK.from, wait: 0.25, paws: [0, 0, 0, 0], prints: 0, stepped: false };
      emit("cat", { what: "comes" });
      return true;
    },
    /** The old sensei looks at it. Without a word on the sheet, and for a scribble, there is no mark and the cat has a look. */
    mark() {
      if (scene !== "table" || drawing) return null;
      liftBrush();
      const result = word ? judge(ink.shade, word, [...known.values()]) : { mark: null, covered: 0, beside: 0, reads: null };
      if (guide && result.mark) guideLeft = 0.99;
      drawMark(result.mark);
      if (result.mark) drawing.done = () => emit("mark", result);
      else {
        Object.assign(cat, { judges: now, tilt: -9 });
        emit("mark", result);
      }
      return result;
    },
    /** Seal, scroll, wall. Resolves when it hangs. */
    hang() {
      if (scene !== "table" || dark) return Promise.resolve(false);
      liftBrush();
      if (drawing) finishMark();
      ink.settle();
      guide = null;
      wanted += 1;
      Object.assign(cat, { walking: null, sitting: 0, jump: 0 });
      sheetDirty = true;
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
      dark = null;
      hung?.(false);
      hung = null;
      freshSheet();
      ink.unpack(text.slice(2));
      drawMark(MARKS[text[0]]);
      finishMark();
      red.settle();
      sealed = text[1] === "s";
      arrive = -9;
      [scene, since] = ["table", now];
      if (onWall) {
        paint();
        scroll = drawScroll(sheet);
        [scene, since] = ["wall", now - 9];
      }
      draw();
    },
    /** The scroll on its piece of wall as a PNG, every cell `size` pixels wide. */
    picture(size = 4) {
      paint();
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
