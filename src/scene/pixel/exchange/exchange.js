// src/scene/pixel/exchange/exchange.js: the counter of the exchange. Draws what it's told, and knows no rules.
//
// One unit is one pixel of back.png. Everything, letters too, is drawn on that grid first and enlarged as a whole.
// Nothing is there or gone from one picture to the next: what changes rolls, grows or melts, always from what one sees.
import { loadSprites } from "../street/sprites.js";

export const WORLD = { width: 216, height: 188 };
/** Where things are in things.png: x, y, width, height. */
export const THINGS = {
  cat_sit: [0, 0, 33, 46], cat_hold: [34, 0, 36, 51], cat_throw: [71, 0, 44, 54], bucket: [116, 0, 31, 45], bell: [148, 5, 19, 23],
  rice: [168, 0, 47, 36], oil: [216, 0, 37, 44], tea: [254, 0, 42, 46], sardines: [297, 0, 47, 48], radishes: [345, 0, 42, 55], anthropurr: [388, 0, 42, 40],
};
const PICTURE = new URL("./things.png", import.meta.url).href, BACK = new URL("./back.png", import.meta.url).href;
const SCREEN = { left: 15, right: 200, top: 18, bottom: 91 };
const CANDLES = { top: 38, bottom: 88, step: 6, most: 31 };
const BELL = { x: 55, y: 117 }, FUSE = { left: 80, right: 113, top: 134, bottom: 155 };
const COUNTER = 152, TURN = 0.28, MELT = 0.2; // the top edge of the counter, and how long things take, in seconds
const CAT = { middle: 167, foot: 185 }, BUCKET = { x: 117, foot: 186 };
const UP = "#46e2ff", DOWN = "#ff5fa2", AMBER = "#ffb13d", QUIET = "#8d82b5";
const WATER = ["#bff1ff", "#7fd4f7", "#4aa9e6", "#2f78c4"];

const layer = (width, height) => Object.assign(document.createElement("canvas"), { width, height });
const chance = (a, b = 0) => { const n = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return n - Math.floor(n); }; // only for how things look
const part = (t) => Math.min(1, Math.max(0, t));
const ease = (t) => 1 - (1 - part(t)) ** 3;
const glide = (t) => part(t) ** 2 * (3 - 2 * part(t)); // starts as softly as it stops
async function load(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

/** `water` is a second canvas over the whole page. Nobody sees it until the cat has had enough. */
export function createExchange(canvas, water) {
  const c = canvas.getContext("2d"), paper = () => layer(WORLD.width, WORLD.height).getContext("2d"), world = paper();
  let w = world; // what the drawing goes on right now
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)"); // then nothing moves, it only melts
  const ink = layer(1600, 160), i = ink.getContext("2d", { willReadFrequently: true });
  const show = { name: "", price: "", change: "", candles: [], lines: null, title: null };
  // The lamps of the screen, and who's in front of the counter: `now`, and what was there `before` while it's changing.
  const board = { now: paper(), next: paper(), before: paper(), t: 1, rolled: false, rolls: false };
  const front = { now: paper(), next: paper(), before: paper(), t: 1, key: "" };
  const view = { low: 0, high: 0, from: null }, line = { y: 0, from: 0, seen: 0 }; // the scale of the chart, and the line at 100
  let back, things, sprites, scale = 1, shift = 0, time = 0;
  let grows = 1, fuse = 1, burning = null, laying = false, swing = 9, splash = null, mood = "sit", people = null, standing = 0;

  /** Letters as whole pixels: written eight times as big, then one look into the middle of every cell. */
  const written = new Map();
  function spell(text) {
    if (!written.has(text)) {
      if (written.size > 300) written.clear();
      i.clearRect(0, 0, ink.width, ink.height);
      i.font = '128px "Dojo Digits"';
      i.textBaseline = "alphabetic";
      i.fillText(text, 2, 116);
      const { data } = i.getImageData(0, 0, ink.width, ink.height), cells = [];
      for (let y = 4; y < ink.height; y += 8) for (let x = 4; x < ink.width; x += 8) if (data[(y * ink.width + x) * 4 + 3] > 127) cells.push([x >> 3, y >> 3]);
      written.set(text, { cells, wide: Math.ceil(i.measureText(text).width / 8) });
    }
    return written.get(text);
  }
  function write(text, x, y, color, align = "left") {
    const { cells, wide } = spell(text), left = align === "right" ? x - wide : align === "middle" ? Math.round(x - wide / 2) : x;
    w.fillStyle = color;
    for (const [cx, cy] of cells) w.fillRect(left + cx, y + cy, 1, 1);
  }
  const draw = (name, x, y) => w.drawImage(things, ...THINGS[name], Math.round(x), Math.round(y), THINGS[name][2], THINGS[name][3]);

  function draft(ctx, act) { // draws on an empty sheet instead
    ctx.clearRect(0, 0, WORLD.width, WORLD.height);
    w = ctx;
    act();
    w = world;
  }
  function copy(from, to) {
    to.clearRect(0, 0, WORLD.width, WORLD.height);
    to.drawImage(from.canvas, 0, 0);
  }
  /** One picture melts into the other. What's in both of them stays as solid as it is. */
  function melt({ before, next, now }, t) {
    now.clearRect(0, 0, WORLD.width, WORLD.height);
    now.globalCompositeOperation = "lighter";
    for (const [one, much] of [[before, 1 - t], [next, t]]) {
      now.globalAlpha = much;
      now.drawImage(one.canvas, 0, 0);
    }
    now.globalAlpha = 1;
    now.globalCompositeOperation = "source-over";
  }

  function range() {
    const list = show.candles.slice(-CANDLES.most), low = Math.min(...list.map((k) => k.low)), high = Math.max(...list.map((k) => k.high));
    const wide = Math.max(high - low, 24), middle = (high + low) / 2;
    return { low: middle - wide / 2, high: middle + wide / 2 };
  }
  /** Where a price is on the screen. A new candle that needs more room moves the others along while it grows. */
  function height(price) {
    const t = view.from ? ease(grows) : 1, [low, high] = ["low", "high"].map((end) => (view.from ? view.from[end] + (view[end] - view.from[end]) * t : view[end]));
    return Math.round(CANDLES.bottom - ((price - low) / (high - low)) * (CANDLES.bottom - CANDLES.top));
  }
  const charted = () => !show.title && !show.lines && show.candles.length > 0;
  function moveLine(seconds) { // where everything started. It stays, whatever the lamps around it do
    const there = charted() && view.low < 100 && view.high > 100;
    if (there) {
      const to = height(100);
      if (line.seen === 0) line.from = to;
      line.y = Math.round(line.from + (to - line.from) * glide(board.t));
    }
    line.seen = part(line.seen + (there ? seconds : -seconds) / TURN);
  }
  function drawLine() {
    w.fillStyle = "#3a3060";
    w.globalAlpha = line.seen;
    for (let x = SCREEN.left + 2; x < SCREEN.right; x += 4) w.fillRect(x, line.y, 2, 1);
    w.globalAlpha = 1;
  }

  function drawCandles() {
    const list = show.candles.slice(-CANDLES.most), y = height, old = 0.45 * part((list.length - 11) / 8);
    list.forEach((k, n) => {
      const last = n === list.length - 1, t = last ? ease(grows) : 1, to = (v) => y(k.open + (v - k.open) * t);
      const x = SCREEN.left + 2 + n * CANDLES.step, top = Math.min(y(k.open), to(k.close)), tall = Math.max(1, Math.abs(y(k.open) - to(k.close)));
      w.fillStyle = k.close >= k.open ? UP : DOWN;
      w.globalAlpha = 0.16;
      w.fillRect(x - 1, top - 1, 7, tall + 2);
      w.globalAlpha = last ? 1 : 1 - old * (1 - n / list.length);
      w.fillRect(x + 2, to(k.high), 1, to(k.low) - to(k.high) + 1);
      w.fillRect(x, top, 5, tall);
      w.globalAlpha = 1;
    });
  }

  function drawLines() {
    const all = show.lines.flatMap((l) => l.values), low = Math.min(...all), high = Math.max(...all, low + 1);
    const days = show.lines[0].values.length - 1, wide = SCREEN.right - SCREEN.left - 4;
    for (const { values, color } of show.lines) {
      w.fillStyle = color;
      for (let x = 0; x <= ease(grows) * wide; x += 1) {
        const at = (x / wide) * days, from = Math.floor(at), to = Math.min(days, from + 1);
        const value = values[from] + (values[to] - values[from]) * (at - from);
        w.fillRect(SCREEN.left + 2 + x, Math.round(CANDLES.bottom - ((value - low) / (high - low)) * (CANDLES.bottom - CANDLES.top)), 1, 2);
      }
    }
  }

  function drawScreen() {
    if (show.title) return show.title.forEach(([text, color], n) => write(text, 108, 24 + n * 21, color, "middle"));
    write(show.name, SCREEN.left + 1, SCREEN.top, AMBER);
    if (show.lines) return drawLines();
    write(show.change, SCREEN.right, SCREEN.top, show.change === "0%" ? QUIET : show.change.startsWith("-") ? DOWN : UP, "right");
    write(show.price, SCREEN.right - 42, SCREEN.top, "#fff6e0", "right");
    drawCandles();
  }
  /** Like an old board: words roll up and the next ones come from below, a chart is written over from the left. */
  function turnBoard() {
    const { now, next, before, t, rolled, rolls } = board, title = rolled || rolls;
    if (t === 1) return draft(now, drawScreen);
    draft(next, drawScreen);
    if (calm.matches) return melt(board, t);
    now.clearRect(0, 0, WORLD.width, WORLD.height);
    const put = ({ canvas: from }, x, y, across, down, to = y) => { if (across > 0 && down > 0) now.drawImage(from, x, y, across, down, x, to, across, down); };
    (title ? [[17, 42], [43, 63], [64, 85]] : [[17, 36]]).forEach(([top, end], n, all) => {
      const tall = end - top, up = Math.round(tall * glide(t * (1 + 0.2 * (all.length - 1)) - n * 0.2));
      if (n === 0 || rolled) put(before, 0, top + up, WORLD.width, tall - up, top);
      if (n === 0 || rolls) put(next, 0, top, WORLD.width, up, end - up);
    });
    const top = title ? 42 : 36, edge = Math.round(SCREEN.left + (SCREEN.right + 2 - SCREEN.left) * glide(t));
    if (!rolls) put(next, 0, top, edge, SCREEN.bottom + 1 - top);
    if (!rolled) put(before, edge, top, WORLD.width - edge, SCREEN.bottom + 1 - top);
  }

  function drawFuse() {
    const { left, right, top, bottom } = FUSE, on = burning && Math.floor(time * 9) % 2, wide = right - left;
    const box = (color, x, y, across, down) => { w.fillStyle = color; w.fillRect(x, y, across, down); };
    box("#1a0f1c", left, top, wide + 1, bottom - top + 1);
    box("#c8682f", left + 1, top + 1, wide - 1, 2);
    box("#c8682f", left + 1, bottom - 3, wide - 1, 3);
    box("#8a3c2e", left + 1, top + 3, 1, bottom - top - 6);
    box("#8a3c2e", right - 1, top + 3, 1, bottom - top - 6);
    box("#1d3550", left + 3, top + 4, wide - 5, bottom - top - 8);
    for (let n = 0; n < 9; n += 1) box("#35597a", left + 15 - n, top + 5 + n, 2, 1);
    const from = left + 5, whole = wide - 11, long = Math.round(whole * fuse), y = bottom - 9;
    for (let x = 0; x < long; x += 1) box("#e9d6a8", from + x, y + (x % 6 < 3 ? 0 : 1), 1, 2);
    for (let x = long + 2; x < whole; x += 3) box("#4a3350", from + x, bottom - 6, 1, 1);
    if (fuse <= 0) return;
    const x = from + long;
    box("rgb(255 150 60 / 0.25)", x - 3, y - 3, 8, 8);
    box(on ? "#fff3b0" : "#ffb13d", x, y, 2, 2);
    box(on ? "#ff7a3a" : "#ffd873", x + (on ? 2 : -1), y - 2, 1, 1);
    box(on ? "#ff7a3a" : "#ffd873", x + 1, y - (on ? 4 : 3), 1, 1);
  }

  function drawBell() { // swung row by row, so that it stays on the grid
    const [sx, sy, sw, sh] = THINGS.bell, far = swing < 2.4 && !calm.matches ? Math.sin(swing * 15) * 9 * (1 - swing / 2.4) : 0;
    w.fillStyle = "#1a0f1c";
    w.fillRect(BELL.x + 9, BELL.y - 3, 1, 4);
    for (let row = 0; row < sh; row += 1) w.drawImage(things, sx, sy + row, sw, 1, BELL.x + Math.round((far * row) / sh), BELL.y + row, sw, 1);
    if (swing >= 0.9) return;
    w.fillStyle = "#ffe08a";
    w.globalAlpha = part(swing / 0.1) * part((0.9 - swing) / 0.5);
    const r = 14 + swing * 16;
    for (const a of [-0.5, 0, 0.5]) for (const side of [-1, 1]) w.fillRect(Math.round(BELL.x + 9 + side * r * Math.cos(a)), Math.round(BELL.y + 13 + r * Math.sin(a)), 2, 1);
    w.globalAlpha = 1;
  }

  const posed = () => (splash === null ? (mood === "hold" ? "hold" : "sit") : splash < 0.35 ? "hold" : splash < 1.5 ? "throw" : "sit");
  function drawCat() {
    const pose = posed();
    if (pose === "sit") draw("bucket", BUCKET.x, BUCKET.foot - THINGS.bucket[3]);
    const [, , wide, tall] = THINGS[`cat_${pose}`], x = CAT.middle - Math.floor(wide / 2);
    const shake = pose === "hold" && !calm.matches ? Math.round(Math.sin(time * (splash === null ? 5 : 40))) : 0;
    draw(`cat_${pose}`, x + shake, CAT.foot - tall + (pose === "throw" ? 2 : 0));
    if (pose === "sit" && time % 4.3 < 0.14) { // a blink
      w.fillStyle = "#28222b";
      w.fillRect(x + 12, CAT.foot - tall + 12, 6, 3);
      w.fillRect(x + 21, CAT.foot - tall + 12, 6, 3);
    }
    if (pose === "sit" && mood === "stare") write("!", CAT.middle + 1, CAT.foot - tall - 17 - (!calm.matches && time % 1 < 0.5 ? 1 : 0), AMBER, "middle");
  }

  function drawPeople() { // one after the other they jump over the counter
    people.forEach(({ sheet, first, after }, n) => {
      const t = standing - after, x = 12 + n * 39, up = 0.3, down = 0.2;
      if (t <= 0) return;
      if (calm.matches) w.globalAlpha = part(t / MELT);
      const there = calm.matches || t >= up + down, over = t >= up, high = COUNTER - 44;
      const y = there ? 142 : over ? high + (142 - high) * part((t - up) / down) ** 2 : COUNTER - 44 * ease(t / up);
      const hop = there && first && !calm.matches ? Math.abs(Math.sin((t - up - down) * 5)) * -4 : 0;
      w.fillStyle = `rgb(20 10 40 / ${there ? 0.5 : over ? 0.5 * part((t - up) / down) : 0})`;
      w.fillRect(x + 9, 183, 19, 2);
      const top = Math.round(y + hop), tall = over || there ? 44 : Math.min(44, COUNTER - top);
      if (tall > 0) w.drawImage(sheet, 0, 0, 36, tall, x, top, 36, tall);
      w.globalAlpha = 1;
    });
  }
  function drawFront() {
    const key = people ? "people" : mood === "stare" && posed() === "sit" ? "stare" : posed();
    if (key !== front.key) {
      copy(front.now, front.before);
      front.t = front.key ? 0 : 1;
      front.key = key;
    }
    draft(front.next, people ? drawPeople : drawCat);
    if (front.t === 1) copy(front.next, front.now);
    else melt(front, front.t);
    w.drawImage(front.now.canvas, 0, 0);
  }

  function drawWater() {
    const c2 = water.getContext("2d"), { width, height } = water, t = splash - 0.45;
    const drop = (color, x, y, across, down) => { c2.fillStyle = WATER[color]; c2.fillRect(x, y, across, down); };
    c2.clearRect(0, 0, width, height);
    if (t < 0) return;
    water.style.opacity = calm.matches ? 0.9 * part(t / MELT) * part((1.2 - t) / MELT) : part(t / 0.08) * part((2.55 - t) / 0.5);
    if (calm.matches) return drop(2, 0, 0, width, height);
    const box = canvas.getBoundingClientRect(), cell = scale / (window.devicePixelRatio || 1);
    const from = { x: box.left / cell + CAT.middle - shift, y: box.top / cell + CAT.foot - 28 };
    if (t < 0.5) { // what flies at us gets bigger on its way
      for (let n = 0; n < 90; n += 1) {
        const a = n * 2.4, far = t * (0.5 + (n % 7) / 5) * Math.max(width, height) * 1.5, size = Math.ceil(1 + t * (n % 5) * 5);
        drop(n % 4, Math.round(from.x + Math.cos(a) * far), Math.round(from.y + Math.sin(a) * far * 0.9), size, size);
      }
    }
    for (let x = 0; x < width; x += 1) { // then a wall of it, every column at its own pace
      const own = Math.sin(x * 0.21) * 9 + Math.sin(x * 0.053 + 2) * 16 + chance(x >> 1) * 12;
      const head = (t - 0.22) * height * 2.3 + own, tail = (t - 0.75) * height * 1.35 + own * 1.8 + chance(x >> 1, 5) * 34;
      const top = Math.max(0, Math.round(tail)), end = Math.min(height, Math.round(head));
      if (end > top) {
        c2.globalAlpha = 0.9;
        drop(2, x, top, 1, end - top);
        c2.globalAlpha = 1;
        for (let n = 0; n < 5; n += 1) { // light on it, in short pieces that fall along
          const at = Math.floor((chance(x >> 1, n) + t * (1 + chance(x >> 1, n + 9))) * height) % height, long = 3 + Math.floor(chance(x, n) * 14);
          if (at > top && at + long < end) drop(n % 3 === 0 ? 0 : n % 2 ? 1 : 3, x, at, 1, long);
        }
        if (head < height) drop(0, x, end - 3 - (x % 3), 1, 3 + (x % 3));
        if (tail > 0) drop(1, x, top, 1, 2);
      }
      const late = (t - 0.9) * height * (0.25 + chance(x) * 0.6);
      if (x % 11 === 4 && late > 0 && late < height) { // and the drops that take their time
        drop(1, x, Math.round(late), 2, 5);
        drop(0, x, Math.round(late) + 3, 2, 2);
      }
    }
  }

  function paint() {
    if (!back) return;
    w.drawImage(back, 0, 0);
    drawLine();
    turnBoard();
    w.drawImage(board.now.canvas, 0, 0);
    w.fillStyle = "rgb(4 5 18 / 0.3)"; // the lines of an old screen
    for (let y = SCREEN.top - 1; y < SCREEN.bottom; y += 2) w.fillRect(SCREEN.left - 1, y, SCREEN.right - SCREEN.left + 3, 1);
    drawBell();
    drawFuse();
    drawFront();
    c.imageSmoothingEnabled = false;
    const left = -shift * scale, wide = WORLD.width * scale;
    if (shift < 0) { // a little more wall at the sides, mirrored
      c.setTransform(-1, 0, 0, 1, 0, 0);
      for (const x of [-left, -left - wide * 2]) c.drawImage(back, x, 0, wide, canvas.height);
      c.setTransform(1, 0, 0, 1, 0, 0);
    }
    c.drawImage(world.canvas, left, 0, wide, canvas.height);
    if (splash !== null) drawWater();
  }

  /** Whole device pixels for every cell. A phone may cut off a bit of wall at the sides, but never the screen. */
  function resize() {
    const dpr = window.devicePixelRatio || 1, wide = document.documentElement.clientWidth * dpr, tall = window.innerHeight * dpr;
    const lying = window.innerWidth > window.innerHeight;
    scale = lying ? Math.max(1, Math.floor(Math.min(tall / WORLD.height, (wide - 400 * dpr) / WORLD.width))) : Math.ceil(wide / WORLD.width - 0.01);
    if (!lying && scale > 1 && wide / scale < SCREEN.right - SCREEN.left + 8) scale -= 1;
    canvas.width = lying ? WORLD.width * scale : Math.round(wide);
    canvas.height = WORLD.height * scale;
    shift = Math.round((WORLD.width - canvas.width / scale) / 2);
    water.width = Math.ceil(wide / scale);
    water.height = Math.ceil(tall / scale);
    for (const [one, size] of [[canvas, 1], [water, scale]]) {
      one.style.width = `${(one.width * size) / dpr}px`;
      one.style.height = `${(one.height * size) / dpr}px`;
    }
    paint();
  }

  function advance(seconds) {
    time += seconds;
    swing += seconds;
    standing += seconds;
    grows = Math.min(1, grows + seconds / (show.lines ? 2.2 : 0.7));
    board.t = Math.min(1, board.t + seconds / TURN);
    front.t = Math.min(1, front.t + seconds / (splash === null ? MELT : 0.1));
    moveLine(seconds);
    if (laying) { // a new one, from the left
      fuse = Math.min(1, fuse + seconds / 0.5);
      laying = fuse < 1;
    }
    if (burning) {
      burning.left = Math.max(0, burning.left - seconds);
      fuse = (burning.from * burning.left) / burning.long;
      if (fuse === 0) {
        const { done } = burning;
        burning = null;
        swing = 0;
        done();
      }
    }
    if (splash !== null) {
      splash += seconds;
      if (splash > 3) {
        splash = null;
        water.getContext("2d").clearRect(0, 0, water.width, water.height);
      }
    }
    paint();
  }

  const ready = Promise.all([load(BACK), load(PICTURE), loadSprites(), document.fonts.load('16px "Dojo Digits"', "Aa1+%")]).then(([b, t, s]) => {
    [back, things, sprites] = [b, t, s];
    resize();
  });
  window.addEventListener("resize", resize);
  return {
    ready, advance,
    /** What the screen shows: { name, price, change, candles }, { name, lines } or { title }. `fresh`: the last candle grows. */
    screen(next, fresh = false) {
      const same = charted() && next.name === show.name && !next.lines, was = { low: view.low, high: view.high };
      if (!same || (fresh && calm.matches)) {
        copy(board.now, board.before);
        Object.assign(board, { t: show.name || show.title ? 0 : 1, rolled: show.title !== null, rolls: Boolean(next.title) });
        line.from = line.y;
      }
      Object.assign(show, { lines: null, title: null }, next);
      if (charted()) Object.assign(view, range());
      if (fresh || !same) view.from = same ? was : null;
      if (fresh) grows = calm.matches ? 1 : 0;
      else if (!same) grows = 1;
    },
    /** Other figures on the same picture, while they count. */
    figures(price, change) { Object.assign(show, { price, change }); },
    /** Lights the fuse. When it's gone the bell rings, and `done` is called. */
    burn(seconds, done) {
      laying = false;
      burning = { left: seconds, long: seconds, from: fuse, done };
    },
    hurry() {
      if (burning && burning.left > MELT) Object.assign(burning, { left: MELT, long: MELT, from: fuse });
    },
    newFuse() { laying = true; },
    /** How much of the fuse is left, from 1 to 0. */
    get fuse() { return fuse; },
    /** "sit", "stare" or "hold": how much more the cat is going to put up with. */
    cat(next) { mood = next; },
    splash() {
      mood = "sit";
      splash = 0;
    },
    get wet() { return splash !== null; },
    /** Everybody in a row in front of the counter: [{ look, first, after }], or null for the cat. `after`: seconds until he comes. */
    stand(list) {
      standing = 0;
      people = list?.map(({ look, first, after = 0 }) => ({ first, after, sheet: sprites.person({ look, belt: "brown" }).right })) ?? null;
    },
    /** Everything that is still on its way is there. */
    skip() {
      standing = Math.max(standing, 60);
      board.t = front.t = grows = 1;
    },
    /** Which thing is under this point of the page. */
    at(x, y) {
      const box = canvas.getBoundingClientRect(), cx = ((x - box.left) / box.width) * (canvas.width / scale) + shift, cy = ((y - box.top) / box.height) * WORLD.height;
      if (cy < 100) return "screen";
      if (Math.abs(cx - BELL.x - 9) < 18 && cy > 108 && cy < 156) return "bell";
      return cx > 116 && cy > 134 ? "cat" : null;
    },
  };
}
