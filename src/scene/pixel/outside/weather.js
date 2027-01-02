// src/scene/pixel/outside/weather.js: rain, snow or a clear night. What falls, what lies there, and the moon in the water.
//
// A change takes four seconds. A drop that's on its way still arrives, the next one just doesn't come. The white grows in
// steps of a 4 x 4 pattern and goes the same way. snow.png and things_snow.png lie over the pictures of a place, which
// tools/map/snow.py makes. A place without them simply doesn't get white.
import { layer, load } from "./people.js";

const CHANGE = 4; // seconds
const STEPS = 16;
export const PATTERN = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const FLAKES = [ // from far to near: how many, how fast they fall, how far they sway, how big, and how bright
  { many: 210, falls: 13, sways: 3, size: 1, light: 0.55 },
  { many: 120, falls: 19, sways: 5, size: 2, light: 0.8 },
  { many: 42, falls: 27, sways: 8, size: 3, light: 0.95 },
];
const COMES = 0.7; // seconds until a flake that wasn't there is
const MOONS = { street: [150, 307], market: [300, 486], dojo: [463, 371] }; // in the water, where nothing stands in front of it
const DISC = [2, 4, 5, 5, 5, 5, 5, 4, 2]; // half the width of each row
const MOON = "#fbf3cf";
const SEAS = "#d9cfae";

const wrap = (value, size) => ((value % size) + size) % size;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
/** A number between 0 and 1 that looks like chance and is always the same. */
export const chance = (seed) => wrap(Math.sin(seed * 12.9898 + 4.1) * 43758.5453, 1);

const loading = new Map();
/** What lies on a place: { ground, things }, or null where nobody has made it yet. */
export function snowOn(name, place) {
  const key = `${name} ${place.week}`;
  if (!loading.has(key)) {
    const picture = (file) => load(new URL(`../places/${name}/${file}.png`, import.meta.url).href);
    const made = place.snow ? place.snow() : Promise.all([picture("snow"), picture("things_snow")]).then(([ground, things]) => ({ ground, things }));
    loading.set(key, made.catch(() => { loading.delete(key); return null; }));
  }
  return loading.get(key);
}

/** One of the pictures with as much white on it as lies there now. */
function createWhite(picture, snow) {
  const sheet = layer(picture.width, picture.height);
  const s = sheet.getContext("2d");
  const grain = layer(picture.width, picture.height);
  const c = grain.getContext("2d");
  const cell = layer(4, 4);
  let lies = 0;
  s.drawImage(picture, 0, 0);
  function add(step) {
    const p = cell.getContext("2d");
    p.clearRect(0, 0, 4, 4);
    PATTERN.forEach((row, y) => row.forEach((value, x) => { if (value === step) p.fillRect(x, y, 1, 1); }));
    c.globalCompositeOperation = "copy";
    c.fillStyle = c.createPattern(cell, "repeat");
    c.fillRect(0, 0, grain.width, grain.height);
    c.globalCompositeOperation = "source-in";
    c.drawImage(snow, 0, 0);
    s.drawImage(grain, 0, 0);
  }
  return (steps) => {
    if (steps === lies) return sheet;
    if (steps < lies || steps === STEPS) {
      s.clearRect(0, 0, sheet.width, sheet.height);
      s.drawImage(picture, 0, 0);
      lies = 0;
    }
    if (steps === STEPS) s.drawImage(snow, 0, 0);
    else for (; lies < steps; lies += 1) add(lies);
    lies = steps;
    return sheet;
  };
}

/** @param still  nothing moves: it has snowed, or it hasn't */
export function createWeather({ g, dot, still, kind: first = "rain" }) {
  const amount = { rain: 0, snow: 0, clear: 0, [first]: 1 };
  let kind = first;
  let before = first;
  let since = -99; // when it last changed
  let time = 0;
  let place = null;
  let art = null;
  let plain = null; // the pictures without any snow
  let whites = null;
  let steps = 0;

  const settle = () => { for (const name of Object.keys(amount)) amount[name] = name === kind ? 1 : 0; };

  function dress() {
    const now = whites ? Math.round(amount.snow * STEPS) : 0;
    if (now === steps || !art) return;
    steps = now;
    Object.assign(art, now ? { ground: whites.ground(now), things: whites.things(now) } : plain);
  }

  /** The white has come later than he did. */
  function cover(where, snow) {
    if (where === place && snow && !whites) whites = { ground: createWhite(plain.ground, snow.ground), things: createWhite(plain.things, snow.things) };
  }

  return {
    get kind() { return kind; },
    /** How much snow is there, 0 to 1. */
    get white() { return amount.snow; },
    /** The same in steps: it changes whenever the pictures in `art` do. */
    get steps() { return steps; },
    get clear() { return amount.clear; },
    /** Did this drop leave the sky while it rained? */
    falls: (what, t) => (what === kind ? before === kind || t >= since : what === before && t < since),
    cover,

    /** Another place, with its pictures. It was like this there before he came. */
    enter(nowPlace, pictures, snow) {
      [place, art, plain, steps, time, since, before, whites] = [nowPlace, pictures, { ground: pictures.ground, things: pictures.things }, 0, 0, -99, kind, null];
      settle();
      cover(nowPlace, snow);
      dress();
    },
    set(next) {
      if (next === kind) return;
      [before, kind, since] = [kind, next, time];
      if (still) settle();
    },
    /** Once for every picture. */
    update(now) {
      const part = Math.max(0, now - time) / CHANGE;
      time = now;
      for (const name of Object.keys(amount)) amount[name] = clamp(amount[name] + (name === kind ? part : -part), 0, 1);
      if (before !== kind && time - since > CHANGE * 2) before = kind;
      dress();
    },

    /** Flakes in front of everything. They keep to the ground when the picture moves. */
    drawFlakes(view) {
      if (!amount.snow) return;
      const [wide, tall] = [view.width + 12, view.height + 12];
      FLAKES.forEach(({ many, falls: fast, sways, size, light }, depth) => {
        for (let i = 0; i < many; i += 1) {
          const seed = i * 3.1 + depth * 71;
          const speed = 0.8 + chance(seed) * 0.5;
          const shows = clamp((amount.snow * (CHANGE + COMES) - chance(seed + 2) * CHANGE) / COMES, 0, 1);
          if (!shows) continue;
          const swing = Math.sin(time * 0.7 * speed + seed) * sways + Math.sin(time * 1.7 + seed * 2) * 0.8;
          const x = view.left - 6 + Math.floor(wrap(chance(seed + 1) * wide + swing - time * 2.5 - view.left, wide));
          const y = view.top - 6 + Math.floor(wrap(chance(seed + 3) * tall + time * fast * speed - view.top, tall));
          const color = `rgba(240, 244, 255, ${(Math.ceil(light * shows * 8) / 8).toFixed(3)})`;
          if (size < 3) dot(x, y, size, size, color);
          else {
            dot(x - 1, y, 3, 1, color);
            dot(x, y - 1, 1, 1, color);
            dot(x, y + 1, 1, 1, color);
          }
        }
      });
    },

    /** The moon and a few stars. Every row of the water goes its own way, so they tremble. */
    drawMoon(waters, isGap) {
      if (!amount.clear || !waters.length) return;
      const sizeOf = ([x0, y0, x1, y1]) => (x1 - x0) * (y1 - y0);
      const [x0, y0, x1, y1] = waters.reduce((big, box) => (sizeOf(box) > sizeOf(big) ? box : big));
      const [x, y] = MOONS[place.name] ?? [Math.round((x0 + x1) / 2), Math.round((y0 + y1) / 2)];
      const t = still ? 1 : time;
      const light = Math.ceil(amount.clear * 8) / 8;
      g.globalAlpha = light;
      DISC.forEach((half, row) => {
        const sway = Math.round(Math.sin(t * 1.1 + row * 0.8) * (row > 5 ? 1.2 : 0.62));
        dot(x - half + sway, y - 4 + row, half * 2 + 1, 1, MOON);
        if (row === 2 || row === 3) dot(x - 2 + sway, y - 4 + row, 2, 1, SEAS);
        if (row === 5) dot(x + 1 + sway, y - 4 + row, 2, 1, SEAS);
      });
      // Its light goes on under it, in pieces.
      for (let row = 0; row < 3 && y + 5 + row < y1; row += 1) {
        const half = 3 - row + Math.round(Math.sin(t * 1.6 + row * 2));
        if (half > 0) dot(x - half + Math.round(Math.sin(t * 1.1 + row * 1.9) * 2), y + 5 + row, half * 2, 1, "rgba(251, 243, 207, 0.55)");
      }
      for (const [left, top, right, bottom] of waters) {
        const many = Math.ceil(sizeOf([left, top, right, bottom]) / 300);
        for (let i = 0; i < many; i += 1) {
          const starX = left + 4 + Math.floor(chance(i * 5 + left) * (right - left - 8));
          const starY = top + 3 + Math.floor(chance(i * 7 + top) * (bottom - top - 5));
          if (Math.abs(starX - x) < 13 || isGap(starX)) continue;
          const shines = Math.sin(t * (1 + chance(i) * 1.3) + i * 2);
          const at = starX + Math.round(Math.sin(t * 1.7 + starY * 1.3) * 0.8);
          g.globalAlpha = light * (0.68 + 0.1 * Math.round(shines * 3));
          dot(at, starY, 1, 1, "#eaf0ff");
          if (i % 4 === 0 && shines > 0.2) {
            g.globalAlpha = light * 0.45;
            dot(at - 1, starY, 3, 1, "#eaf0ff");
          }
        }
      }
      g.globalAlpha = 1;
    },
  };
}
