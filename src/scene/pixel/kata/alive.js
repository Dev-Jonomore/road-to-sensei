// src/scene/pixel/kata/alive.js: what goes on outside while somebody trains. The rain or the snow in the window, the neon behind the paper
// walls, and now and then somebody who walks by.
//
// figures.js lays the room together as one picture that doesn't move. This is drawn over it, and under everything in kata.js.
// It remembers nothing: what there is to see comes out of the time alone, so the same moment is always the same picture.
import { layer, load } from "../outside/people.js";
import { PLACES } from "../places/dojo_hall/places.js";
import { ROOM } from "./figures.js";

const THINGS = new URL("../places/dojo_hall/things.png", import.meta.url).href;
const GROUND = new URL("./ground.png", import.meta.url).href; // the room without its things: in here the paper is dim

// Seconds and cells. Something that comes every `every` seconds comes up to `late` seconds later than that, each time anew. So it's between
// `every - late` and `every + late` from one to the next.
const WALKS = { first: 5, every: 52, late: 18, speed: 9.5, legs: 4 }; // somebody with an umbrella. legs: drawings a second, two make a step
const CAT = { chance: 0.4, after: 12.5, speed: 11, legs: 6, waits: 2 };  // after: that long after the walk began. Then both walls are empty
// In the snow both take their time. A walk still ends before the next one can begin, and the cat is gone before he gets to the other wall.
const SNOWED = { walks: { ...WALKS, every: 56, speed: 8.2, legs: 3.4 }, cat: { ...CAT, after: 14.5, speed: 9.5, legs: 5 } };
const NEON = { first: 7, every: 17.5, late: 7.5 };
const DIPS = [[0, 0.07], [0.16, 0.24], [0.3, 0.34]];                     // when it's out, as the signs on the street. The last one not always

// Far, in the middle, near: how many drops, how long, how fast they fall, and how far to the left they get on one row.
const RAIN = [
  { drops: 40, long: 2, speed: 62, slant: 0.1, color: "rgba(160, 180, 245, 0.3)" },
  { drops: 20, long: 5, speed: 98, slant: 0.14, color: "rgba(180, 200, 255, 0.38)" },
  { drops: 8, long: 9, speed: 150, slant: 0.18, color: "rgba(206, 220, 255, 0.46)" },
];

// The same three: how many flakes, how fast they fall, how far they sway, how big, and how bright. Slower than in ../outside/weather.js, it's a
// look into the distance.
const FLAKES = [
  { many: 24, falls: 7, sways: 2, size: 1, light: 0.6 },
  { many: 12, falls: 10, sways: 3, size: 2, light: 0.8 },
  { many: 5, falls: 14, sways: 5, size: 3, light: 0.95 },
];
const DRIFT = 1.5; // cells a second to the left, all of them

/** Always the same number between 0 and 1 for the same n. */
const chance = (n) => Math.abs(Math.sin(n * 127.1 + 11.7) * 43758.5) % 1;
const wrap = (value, size) => ((value % size) + size) % size;
/** When the nth one comes, and how long ago the last one came: [n, seconds], or null before the first. */
const startOf = ({ first, every, late }, n, seed) => first + n * every + chance(n * 3.7 + seed) * late;
function latest(rhythm, now, seed) {
  const n = Math.floor((now - rhythm.first) / rhythm.every);
  const at = [n, n - 1].find((one) => one >= 0 && now >= startOf(rhythm, one, seed));
  return at === undefined ? null : [at, now - startOf(rhythm, at, seed)];
}

/** One piece of things.png on a canvas of its own, or the other way round. */
function pieceOf(image, name, isTurned = false) {
  const [x, y, width, height] = PLACES.things[name].cut;
  const piece = layer(width, height);
  const c = piece.getContext("2d");
  if (isTurned) c.setTransform(-1, 0, 0, 1, width, 0);
  c.drawImage(image, x, y, width, height, 0, 0, width, height);
  return piece;
}

/** Only the bars of the lattice, in the color they have in that picture of the wall. */
function barsOf(wall, lattice) {
  const bars = layer(wall.width, wall.height);
  const c = bars.getContext("2d");
  c.drawImage(wall, 0, 0);
  c.globalCompositeOperation = "destination-in";
  c.drawImage(lattice, 0, 0);
  return bars;
}

/** A paper wall: lit and dim, the lattice of both, and what stands in front of it. Everything is cut out once, here. */
function wallOf(things, ground, { box, bars, feet }, paper) {
  const [left, top, right, bottom] = box;
  const [wide, tall] = [right - left, bottom - top];
  const lattice = pieceOf(things, bars);
  const lit = pieceOf(things, paper);
  const dim = layer(wide, tall);
  dim.getContext("2d").drawImage(ground, left, top, wide, tall, 0, 0, wide, tall);
  const front = layer(wide, tall);
  const c = front.getContext("2d");
  Object.values(PLACES.things)
    .filter(({ cut: [, , width, height], at: [x, y], foot }) => foot > 0 && x < right && x + width > left && y < bottom && y + height > top)
    .sort((a, b) => a.foot - b.foot)
    .forEach(({ cut: [x, y, width, height], at }) => c.drawImage(things, x, y, width, height, at[0] - left, at[1] - top, width, height));
  return { left, top, wide, tall, feet, dim, bars: { lit: barsOf(lit, lattice), dim: barsOf(dim, lattice) }, front };
}

/**
 * @returns (g, now, weather) => void. Zero of g is the middle of the edge where the wall meets the floor, now is in seconds, and weather
 * is "rain", "snow" or "clear", as in shared/weather.js
 */
export async function loadAlive() {
  const [things, ground] = await Promise.all([load(THINGS), load(GROUND)]);
  const walls = PLACES.behind_paper.map((wall, i) => wallOf(things, ground, wall, PLACES.papers[i]));
  const shadows = Object.fromEntries(["shadow_umbrella", "shadow_cat"].map((name) => [
    name, [false, true].map((isTurned) => [pieceOf(things, name, isTurned), pieceOf(things, `${name}_2`, isTurned)]),
  ]));
  const whiteRoofs = pieceOf(things, "window_snow");
  const [first, last] = [walls[0], walls[walls.length - 1]];
  const umbrella = shadows.shadow_umbrella[0][0].width;
  const way = last.left + last.wide - first.left + umbrella; // from behind the first post until he's behind the last

  /** Who is behind that wall, [name, left edge, drawing, isTurned], or null. */
  function whoIsBehind(i, now, { walks, cat }) {
    const walk = latest(walks, now, 1);
    if (!walk) return null;
    const [n, t] = walk;
    const wall = walls[i];
    const isTurned = chance(n * 5.3 + 2) < 0.4;
    const gone = Math.round(t * walks.speed);
    const x = isTurned ? last.left + last.wide - gone : first.left - umbrella + gone;
    if (gone < way && x < wall.left + wall.wide && x + umbrella > wall.left) return ["shadow_umbrella", x, Math.floor(t * walks.legs) % 2, isTurned];

    // The cat comes when he's on his way from one wall to the other.
    const since = t - cat.after;
    if (since < 0 || chance(n * 7.9 + 3) >= CAT.chance || Math.floor(chance(n * 2.3 + 4) * walls.length) !== i) return null;
    const { width } = shadows.shadow_cat[0][0];
    const half = (wall.wide + width) / 2;
    const arrives = half / cat.speed;
    const waits = since >= arrives && since < arrives + cat.waits;
    const walked = waits ? half : (since < arrives ? since : since - cat.waits) * cat.speed;
    if (walked >= half * 2) return null;
    const comesBack = chance(n * 9.1 + 5) < 0.5;
    const from = Math.round(comesBack ? wall.left + wall.wide - walked : wall.left - width + walked);
    return ["shadow_cat", from, waits ? 0 : Math.floor(since * cat.legs) % 2, comesBack];
  }

  /** Which wall is out at this moment, or -1. */
  function outAt(now) {
    const neon = latest(NEON, now, 6);
    if (!neon) return -1;
    const [n, t] = neon;
    const dips = chance(n * 4.1 + 7) < 0.5 ? 2 : 3;
    return DIPS.slice(0, dips).some(([from, to]) => t >= from && t < to) ? Math.floor(chance(n * 6.7 + 8) * walls.length) : -1;
  }

  function drawWall(g, wall, who, isOut) {
    const { left, top, wide, tall, feet, dim, bars, front } = wall;
    if (!who && !isOut) return; // it's lit in the picture of the room
    const [x, y] = [left - ROOM.middle, top - ROOM.wall];
    if (isOut) g.drawImage(dim, x, y);
    if (who) {
      const [name, at, step, isTurned] = who;
      const shadow = shadows[name][isTurned ? 1 : 0][step];
      const from = Math.max(left, at);
      const width = Math.min(left + wide, at + shadow.width) - from;
      const row = feet[name] - shadow.height + 1;
      if (width > 0) g.drawImage(shadow, from - at, 0, width, shadow.height, from - ROOM.middle, row - ROOM.wall, width, shadow.height);
      g.drawImage(isOut ? bars.dim : bars.lit, x, y);
    }
    g.drawImage(front, 0, 0, wide, tall, x, y, wide, tall);
  }

  function drawRain(g, now) {
    const [left, top, right, bottom] = PLACES.window;
    const [wide, tall] = [right - left + 1, bottom - top + 1];
    RAIN.forEach(({ drops, long, speed, slant, color }, depth) => {
      g.fillStyle = color;
      const falls = tall + long;
      for (let i = 0; i < drops; i += 1) {
        const seed = depth * 100 + i;
        const turn = (now * speed * (0.9 + chance(seed + 0.5) * 0.2)) / falls + chance(seed);
        const row = Math.floor(wrap(turn, 1) * falls) - long; // of its upper end
        const start = chance(seed * 1.7 + Math.floor(turn) * 0.61) * wide;
        // In pieces that lie on one column, because it's slanted.
        for (let y = Math.max(0, row); y < Math.min(tall, row + long);) {
          const column = Math.floor(start - y * slant);
          let next = y + 1;
          while (next < Math.min(tall, row + long) && Math.floor(start - next * slant) === column) next += 1;
          g.fillRect(left + wrap(column, wide) - ROOM.middle, top + y - ROOM.wall, 1, next - y);
          y = next;
        }
      }
    });
  }

  /** The roofs under the snow, and the flakes before them. At the edge of the window they're cut off, so none of them lies on the frame. */
  function drawSnow(g, now) {
    const [left, top, right, bottom] = PLACES.window;
    g.drawImage(whiteRoofs, left - ROOM.middle, top - ROOM.wall);
    const dot = (x, y, width, height) => {
      const [x0, y0] = [Math.max(left, x), Math.max(top, y)];
      const [wide, tall] = [Math.min(right + 1, x + width) - x0, Math.min(bottom + 1, y + height) - y0];
      if (wide > 0 && tall > 0) g.fillRect(x0 - ROOM.middle, y0 - ROOM.wall, wide, tall);
    };
    FLAKES.forEach(({ many, falls, sways, size, light }, depth) => {
      const [wide, tall] = [right - left + 1 + size, bottom - top + 1 + size]; // a bit more, so they come and go behind the frame
      g.fillStyle = `rgba(240, 244, 255, ${light})`;
      for (let i = 0; i < many; i += 1) {
        const seed = depth * 100 + i + 0.3;
        const speed = 0.8 + chance(seed) * 0.5;
        const swing = Math.sin(now * 0.7 * speed + seed) * sways;
        const x = left - size + Math.floor(wrap(chance(seed + 0.1) * wide + swing - now * DRIFT, wide));
        const y = top - size + Math.floor(wrap(chance(seed + 0.2) * tall + now * falls * speed, tall));
        if (size < 3) dot(x, y, size, size);
        else {
          dot(x, y + 1, 3, 1);
          dot(x + 1, y, 1, 1);
          dot(x + 1, y + 2, 1, 1);
        }
      }
    });
  }

  return (g, now, weather = "rain") => {
    const { a: zoom, e: middle } = g.getTransform();
    const isSeen = (left, wide) => middle + (left + wide - ROOM.middle) * zoom > 0 && middle + (left - ROOM.middle) * zoom < g.canvas.width;
    if (weather === "snow") drawSnow(g, now);
    else if (weather === "rain") drawRain(g, now);
    const pace = weather === "snow" ? SNOWED : { walks: WALKS, cat: CAT };
    const out = outAt(now);
    walls.forEach((wall, i) => {
      if (isSeen(wall.left, wall.wide)) drawWall(g, wall, whoIsBehind(i, now, pace), i === out);
    });
  };
}
