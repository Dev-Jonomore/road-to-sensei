// src/scene/pixel/places/grove/grow.js: the bamboo grows out of a few drawn pieces. What it gives back is what the other
// places have as files: a places.js, and with paint() their four pictures. What moves in there is in alive.js.
import { layer, load } from "../../outside/people.js";
import { chance } from "../../outside/weather.js";
import { createAlive } from "./alive.js";
import { weekOf } from "../../../../../shared/world.js";
import { CELL, CLEARING, SIZE, dice, planGrove } from "./maze.js";
import { PIECES } from "./pieces.js";

const [WIDTH, HEIGHT] = SIZE;
const [WIDE, TALL] = CELL;
const NIGHT = [9, 11, 34];
const DARK = 0.988;
const STRIP = 46; // how high a row of the thicket is in the sheet
const CLUMPS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((i) => `clump_${i}`);
const HEDGES = [1, 2, 3, 4, 5, 6].map((i) => `hedge_${i}`);
const STALKS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => `stalk_${i}`);
const BETWEEN = 9; // cells from one clump to the next in a wall that leads away from us
const BAYER = [[0.2, 0.7], [0.95, 0.45]];
const files = { pieces: new URL("./pieces.png", import.meta.url).href, floor: new URL("./floor.png", import.meta.url).href, snow: new URL("./pieces_snow.png", import.meta.url).href };

const clamp = (value) => Math.max(0, Math.min(1, value));
/** 0 to 1 in steps, with the 2 x 2 pattern in between. */
export const inSteps = (value, x, y, steps) => Math.floor(clamp(value) * steps + BAYER[y & 1][x & 1] * 0.999) / steps;

/** Every row of the thicket with its line on the ground: [{ foot, pieces: [name, left, top, width] }]. */
function plant({ walls, lines, week }) {
  const random = dice(week * 31 + 5);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const rows = new Map();
  const at = (foot) => rows.get(foot) ?? rows.set(foot, { foot, pieces: [] }).get(foot);
  const clump = (x, foot) => {
    const name = pick(CLUMPS);
    const [, , wide, tall] = PIECES[name];
    at(foot).pieces.push([name, x - (wide >> 1), foot - tall + 1, wide]);
  };
  // All around it goes on, so far as one sees.
  for (const foot of [lines.across(0) - 36, lines.across(0) - 18, lines.across(8) + 19, lines.across(8) + 38]) {
    for (let x = -6; x < WIDTH; x += WIDE) at(foot).pieces.push([pick(HEDGES), x, foot - 31, WIDE + 4, Math.floor(random() * 80)]);
  }
  const posts = new Set();
  for (const [line, column] of walls.across) {
    const [x, foot] = [lines.down(column), lines.across(line)];
    const name = pick(HEDGES);
    const from = Math.floor(random() * (PIECES[name][2] - WIDE));
    at(foot).pieces.push([name, x, foot - PIECES[name][3] + 1, WIDE, from]);
    posts.add(`${column} ${line}`).add(`${column + 1} ${line}`);
  }
  for (const [line, row] of walls.down) {
    const top = lines.across(row);
    for (let far = BETWEEN; far < TALL; far += BETWEEN) clump(lines.down(line) + Math.round(random() * 2 - 1), top + far);
    posts.add(`${line} ${row}`).add(`${line} ${row + 1}`);
  }
  for (const post of posts) {
    const [column, line] = post.split(" ").map(Number);
    clump(lines.down(column), lines.across(line));
  }
  // None in front of the spring.
  const isInFront = ([x, y]) => x > CLEARING.box[0] && x < CLEARING.box[2] && y >= CLEARING.box[3] && y < CLEARING.box[3] + 2 * TALL;
  const stalks = [...posts].map((post) => post.split(" ").map(Number)).filter(([column, line]) => random() < 0.5 && !isInFront([lines.down(column), lines.across(line)])).map(([column, line]) => {
    return { name: pick(STALKS), at: [lines.down(column) + Math.round(random() * 8 - 4), lines.across(line)], sways: random() };
  });
  return { rows: [...rows.values()].sort((a, b) => a.foot - b.foot), stalks };
}

const grown = new Map();

/** @param week any whole number. The same one is the same grove, for everybody */
export function growGrove(week = weekOf(Date.now())) {
  if (!grown.has(week)) grown.set(week, grow(week));
  return grown.get(week);
}

function grow(week) {
  const plan = planGrove(week);
  const { rows, stalks } = plant(plan);
  const below = rows.length * STRIP; // there the single pieces begin in the sheet
  const things = Object.fromEntries(rows.map(({ foot }, i) => [`thicket_${i + 1}`, { cut: [0, i * STRIP, WIDTH, STRIP], at: [0, foot - STRIP + 2], foot }]));
  const cutOf = (name) => {
    const [x, y, wide, tall] = PIECES[name];
    return [x, y + below, wide, tall];
  };
  const stand = (name, [x, y], foot = y) => {
    const [, , wide, tall] = PIECES[name];
    things[name] = { cut: cutOf(name), at: [x - (wide >> 1), y - tall + 1], foot };
  };
  for (const { name, at } of plan.finds) {
    if (name !== "frog" && name !== "sleeping_cat" && name !== "signpost") stand(name, at);
  }
  const { pool, bench, lantern, rock, bucket, tunnel, box } = CLEARING;
  const [left, top, wide, tall] = pool;
  stand("pool", [left + (wide >> 1), top + tall], top + 12);
  stand("bench", bench);
  stand("towels", [bench[0] - 10, bench[1] - 10], bench[1] + 0.1);
  stand("lantern", lantern);
  stand("rock", rock);
  stand("ladle", bucket);
  stand("gap", [tunnel[0], tunnel[1] + 1], tunnel[1] + 0.1);

  return {
    size: SIZE,
    week,
    things,
    spots: plan.spots,
    flames: [[lantern[0], lantern[1] - 26]],
    steam: [],
    waters: [],
    // everything below is only for alive.js
    finds: Object.fromEntries(plan.finds.map(({ name, at, flip }) => [name, { at, flip }])),
    below,
    stalks,
    pool,
    rock,
    clearing: box,
    grow: growGrove,
    brings: createAlive,
    paint: once(() => paint({ plan, rows, below })),
    snow: once(() => paintSnow({ rows, below })), // what lies on it in the winter
  };
}

/** The pictures are made once, the first time somebody comes by. After an error the next one tries again. */
function once(make) {
  let made = null;
  return () => {
    made ??= make().catch((error) => { made = null; throw error; });
    return made;
  };
}

async function paint({ plan, rows, below }) {
  const [pieces, floor] = await Promise.all([files.pieces, files.floor].map(load));
  return { ground: paintGround(floor, rows), things: paintThings(pieces, rows, below), night: paintNight(plan), glow: paintGlow(), mask: paintMask(plan) };
}

function paintThings(pieces, rows, below) {
  const things = layer(WIDTH, below + pieces.height);
  const t = things.getContext("2d");
  rows.forEach(({ foot, pieces: row }, i) => {
    for (const [name, x, y, wide, from = 0] of row) {
      const [left, top, , tall] = PIECES[name];
      t.drawImage(pieces, left + from, top, wide, tall, x, y - (foot - STRIP + 2) + i * STRIP, wide, tall);
    }
  });
  t.drawImage(pieces, 0, below);
  return things;
}

/** Soft hills between 0 and 1. */
function hills(x, y) {
  const [left, top] = [Math.floor(x), Math.floor(y)];
  const ease = (t) => t * t * (3 - 2 * t);
  const at = (dx, dy) => chance((left + dx) * 3.7 + (top + dy) * 57.3);
  const [u, v] = [ease(x - left), ease(y - top)];
  return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
}

/** Little gets through the leaves: patches on the ground, most of them right in front of the thicket. */
async function paintSnow({ rows, below }) {
  const ground = layer(WIDTH, HEIGHT);
  const g = ground.getContext("2d");
  const pixels = g.createImageData(WIDTH, HEIGHT);
  const near = new Float32Array(WIDTH * HEIGHT);
  for (const { foot, pieces } of rows) {
    for (const [, x, , wide] of pieces) {
      for (let dy = 0; dy < 12; dy += 1) for (let dx = Math.max(0, -x); dx < wide && x + dx < WIDTH; dx += 1) if (foot + dy >= 0 && foot + dy < HEIGHT) near[(foot + dy) * WIDTH + x + dx] = Math.max(near[(foot + dy) * WIDTH + x + dx], 1 - dy / 12);
    }
  }
  const { pool: [left, top, wide, tall] } = CLEARING;
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      const warm = Math.hypot((x - left - wide / 2) / wide, (y - top - tall / 2) / tall) < 0.95; // none where the spring is
      const deep = (hills(x / 15, y / 11) - 0.5) * 1.5 + (hills(x / 5 + 40, y / 4) - 0.5) * 0.5 + near[y * WIDTH + x] * 0.5 - 0.36;
      if (deep < 0 || warm) continue;
      pixels.data.set([...(deep > 0.34 ? [216, 222, 250] : deep > 0.1 ? [184, 192, 234] : [146, 154, 210]), 255], (y * WIDTH + x) * 4);
    }
  }
  g.putImageData(pixels, 0, 0);
  return { ground, things: paintThings(await load(files.snow), rows, below) };
}

/** Earth and leaves, the shadow under the thicket, and wet stones and lamplight round the spring. */
function paintGround(floor, rows) {
  const ground = layer(WIDTH, HEIGHT);
  const g = ground.getContext("2d");
  // Every second one is mirrored, so that each edge meets itself.
  for (let row = 0; row * floor.height < HEIGHT; row += 1) {
    for (let column = 0; column * floor.width < WIDTH; column += 1) {
      const [x, y] = [column * floor.width, row * floor.height];
      g.setTransform(column % 2 ? -1 : 1, 0, 0, row % 2 ? -1 : 1, x + (column % 2 ? floor.width : 0), y + (row % 2 ? floor.height : 0));
      g.drawImage(floor, 0, 0);
    }
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  const pixels = g.getImageData(0, 0, WIDTH, HEIGHT);
  const { data } = pixels;
  const shade = new Float32Array(WIDTH * HEIGHT);
  for (const { foot, pieces } of rows) {
    for (const [, x, , wide] of pieces) {
      for (let dy = -6; dy < 9; dy += 1) {
        for (let dx = -4; dx < wide + 4; dx += 1) {
          const at = (foot + dy) * WIDTH + x + dx;
          if (x + dx < 0 || x + dx >= WIDTH || foot + dy < 0 || foot + dy >= HEIGHT) continue;
          const side = Math.min(1, (Math.min(dx, wide - 1 - dx) + 5) / 5);
          shade[at] = Math.max(shade[at], side * (dy < 2 ? 1 : 1 - (dy - 1) / 8));
        }
      }
    }
  }
  const { pool: [left, top, wide, tall], lantern } = CLEARING;
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      const i = (y * WIDTH + x) * 4;
      const dark = 1 - 0.55 * inSteps(shade[y * WIDTH + x], x, y, 4);
      const wet = inSteps(1.9 - Math.hypot((x - left - wide / 2) / (wide / 2), (y - top - tall / 2) / (tall / 2)) * 1.25, x, y, 4);
      const warm = inSteps(1 - Math.hypot(x - lantern[0], (y - lantern[1]) * 1.3) / 62, x, y, 5);
      data[i] = data[i] * dark * (1 - 0.3 * wet) + 96 * warm;
      data[i + 1] = data[i + 1] * dark * (1 - 0.12 * wet) + 10 * wet + 44 * warm;
      data[i + 2] = data[i + 2] * dark + 20 * wet - 6 * warm;
    }
  }
  g.putImageData(pixels, 0, 0);
  return ground;
}

/** The dark over everything, and a last bit of light from the yard where one comes in. */
function paintNight({ spots }) {
  const night = layer(WIDTH, HEIGHT);
  const c = night.getContext("2d");
  const pixels = c.createImageData(WIDTH, HEIGHT);
  const [, doorY] = spots.way_out.at;
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      const light = 0.45 * (1 - Math.hypot(WIDTH - x, (y - doorY) * 0.9) / 46);
      pixels.data.set([...NIGHT, DARK * (1 - inSteps(light, x, y, 9)) * 255], (y * WIDTH + x) * 4);
    }
  }
  c.putImageData(pixels, 0, 0);
  return night;
}

/** How much of the dark the light of the spring takes away, once somebody comes near. */
function paintGlow() {
  const glow = layer(WIDTH, HEIGHT);
  const c = glow.getContext("2d");
  const pixels = c.createImageData(WIDTH, HEIGHT);
  const [x0, y0, x1, y1] = CLEARING.box;
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      const far = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - 20 - y, 0, y - y1) * 1.1);
      pixels.data[(y * WIDTH + x) * 4 + 3] = 255 * 0.9 * inSteps(1 - far / 46, x, y, 9);
    }
  }
  c.putImageData(pixels, 0, 0);
  return glow;
}

function paintMask({ ground }) {
  const data = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  ground.forEach((value, at) => { data[at * 4 + 3] = value * 255; });
  return { width: WIDTH, height: HEIGHT, data };
}
