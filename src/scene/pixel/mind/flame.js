// src/scene/pixel/mind/flame.js: a flame on a wick in a dish of oil, from close up. It grows while you breathe in and sinks while
// you breathe out.
//
// A stand-in, made of numbers, until flame.png lies in this folder: see README.md. What the page needs of it is at the bottom.
import { load } from "../outside/people.js";

const PAINTED = import.meta.glob("./flame.png", { query: "?url", import: "default", eager: true })["./flame.png"];
const SIZES = 7, FLICKERS = 4; // columns and rows of it, from small to big
const WIDE = 64, TALL = 72; // cells
const WICK = { x: 32, y: 58 };
const FPS = 12;
const REST = 0.55; // how big it is when nobody breathes: between 0.3, all out, and 1, all in
const LOW = 0.34;
const SETTLES = 900; // milliseconds from wherever it is back to rest
const FIRE = ["#fff6d8", "#ffd98a", "#ff9f54", "#d9562f"]; // from the inside out
const GLOW = [[30, "rgb(255 145 82 / 0.06)"], [22, "rgb(255 145 82 / 0.07)"], [14, "rgb(255 170 100 / 0.09)"]];
const DISH = { rim: "#8f6a4b", body: "#5d4234", shade: "#3c2a26", oil: "#c98a3c", wick: "#2a211c" };

const ease = (share) => 0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, share))) / 2;

/** @param still no flickering, and it keeps its size, for whoever asked their device for less motion */
export function createFlame(canvas, { still }) {
  canvas.width = WIDE;
  canvas.height = TALL;
  const c = canvas.getContext("2d");
  let breath = null; // { from, inMs, outMs }
  let left = null;   // { at, size }: when the last breath ended or was skipped, and how big the flame was then
  let frame = 0;
  let last = -Infinity;
  let sheet = null;
  if (PAINTED) load(PAINTED).then((image) => { sheet = image; draw(performance.now()); });

  /** Nobody breathes: at rest, or on its way there. */
  const restAt = (now) => (left ? left.size + (REST - left.size) * ease((now - left.at) / SETTLES) : REST);

  function sizeAt(now) {
    if (still) return REST;
    if (!breath || now < breath.from) return restAt(now);
    const { from, inMs, outMs } = breath;
    const at = now - from;
    const start = restAt(from);
    if (at < inMs) return start + (1 - start) * ease(at / inMs);
    if (at < inMs + outMs) return 1 + (LOW - 1) * ease((at - inMs) / outMs);
    return LOW + (REST - LOW) * ease((at - inMs - outMs) / SETTLES);
  }

  function draw(now) {
    const size = sizeAt(now);
    const t = still ? 0 : now / 1000;
    c.clearRect(0, 0, WIDE, TALL);
    if (sheet) {
      const column = Math.round(((size - LOW) / (1 - LOW)) * (SIZES - 1));
      c.drawImage(sheet, column * WIDE, (Math.floor(t * 7) % FLICKERS) * TALL, WIDE, TALL, 0, 0, WIDE, TALL);
      return;
    }
    for (const [radius, color] of GLOW) disc(WICK.x, WICK.y - 14 * size, Math.round(radius * (0.6 + size * 0.5)), color);
    // the dish, with oil in it and the wick lying over its edge
    row(WICK.x, WICK.y + 2, 17, DISH.rim);
    row(WICK.x, WICK.y + 3, 15, DISH.oil);
    row(WICK.x, WICK.y + 4, 17, DISH.rim);
    [16, 15, 13, 10, 7].forEach((half, n) => row(WICK.x, WICK.y + 5 + n, half, n < 2 ? DISH.body : DISH.shade));
    c.fillStyle = DISH.wick;
    c.fillRect(WICK.x - 1, WICK.y - 1, 2, 4);
    // the flame: a drop that leans a little, each colour a smaller one inside the last
    const high = 12 + 34 * size;
    const half = 3.5 + 5.5 * size;
    FIRE.toReversed().forEach((color, n) => {
      const part = 1 - n * 0.23;
      const tall = high * part;
      c.fillStyle = color;
      for (let y = 0; y < tall; y += 1) {
        const up = y / tall; // 0 at the wick
        const width = half * part * Math.sin(Math.PI * Math.min(1, 0.22 + up * 0.78) ** 0.72) * (1 - up * 0.25);
        const lean = up * up * (Math.sin(t * 2.1) * 1.6 + Math.sin(t * 5.3 + y * 0.18) * 0.9);
        const left = Math.round(WICK.x + lean - width);
        c.fillRect(left, Math.round(WICK.y - 1 - y), Math.max(1, Math.round(width * 2)), 1);
      }
    });
  }
  function row(middle, y, half, color) {
    c.fillStyle = color;
    c.fillRect(middle - half, y, half * 2, 1);
  }
  function disc(x, y, radius, color) {
    c.fillStyle = color;
    for (let dy = -radius; dy <= radius; dy += 1) {
      const half = Math.round(Math.sqrt(radius * radius - dy * dy));
      c.fillRect(x - half, Math.round(y) + dy, half * 2, 1);
    }
  }

  const loop = (now) => {
    if (now - last >= 1000 / FPS) {
      last = now;
      draw(now);
    }
    if (!still) frame = requestAnimationFrame(loop);
  };
  loop(performance.now());

  return {
    stop: () => cancelAnimationFrame(frame),
    /** One breath. @param from when it starts, in the time of performance.now() */
    breathe(from, inMs, outMs) { breath = { from, inMs, outMs }; },
    /** The breath is over or was skipped: softly back to rest, from however big it is. */
    rest() {
      const now = performance.now();
      left = { at: now, size: sizeAt(now) };
      breath = null;
    },
  };
}
