// src/scene/pixel/street/sprites.js: loads the pictures of the street and dyes the people.
//
// The same two code colours as in the tea room: pure cyan is the jacket, pure magenta the belt, three shades each.
import { BELTS } from "../belts.js";

const PICTURES = {
  ground: new URL("./ground.png", import.meta.url).href,
  things: new URL("./things.png", import.meta.url).href,
  night: new URL("./night.png", import.meta.url).href,
  walk: new URL("./walk.png", import.meta.url).href,
  heads: new URL("./heads.png", import.meta.url).href,
};
const PEOPLE = {
  student: new URL("./student.png", import.meta.url).href,
  duelist: new URL("./duelist.png", import.meta.url).href,
  robot: new URL("./robot.png", import.meta.url).href,
  mechanic: new URL("./mechanic.png", import.meta.url).href,
  cook: new URL("./cook.png", import.meta.url).href,
  ninja: new URL("./ninja.png", import.meta.url).href,
  cat: new URL("./cat.png", import.meta.url).href,
  knitter: new URL("./knitter.png", import.meta.url).href,
  grandma: new URL("./grandma.png", import.meta.url).href,
  kid: new URL("./kid.png", import.meta.url).href,
  teal: new URL("./teal.png", import.meta.url).href,
  beard: new URL("./beard.png", import.meta.url).href,
};

/** The eight a player can be, in the order of the sheet, each with a jacket: light, middle, dark. */
export const SKINS = {
  student: ["#4a4a78", "#2e2f58", "#1d1c3c"],
  duelist: ["#b4524e", "#8a3238", "#571d28"],
  robot: ["#b6e04a", "#7fae2c", "#4a6c1e"],
  mechanic: ["#3f9a93", "#28706f", "#174748"],
  cook: ["#c99a45", "#966a2a", "#5e3f1a"],
  ninja: ["#e0566a", "#a8344c", "#6a1e34"],
  cat: ["#4fb3e8", "#2f7fb8", "#1d4e7c"],
  knitter: ["#8a5a9a", "#633c74", "#3d2449"],
};
/** Frames 9 and 10, sitting. `top`: the row on which the lowest row of a thing on the head lies. `middle`: the column of the
 *  head's middle. `waist`: for a breath, draw the rows above it one cell lower, over the rest. */
export const SIT = {
  student: { top: 20, middle: 18, waist: 35 },
  duelist: { top: 15, middle: 18, waist: 35 },
  robot: { top: 17, middle: 18, waist: 36 },
  mechanic: { top: 19, middle: 18, waist: 35 },
  cook: { top: 16, middle: 18, waist: 34 },
  ninja: { top: 18, middle: 18, waist: 35 },
  cat: { top: 22, middle: 20, waist: 36 },
  knitter: { top: 20, middle: 18, waist: 36 },
};
/** What friends put on the head of somebody who sits, in `heads.png`. The first thing's lowest row lies on `SIT.top`, its middle on
 *  `SIT.middle`. `rests`: how many rows higher the next one's lowest row lies. The cat breathes like the people, at its `waist`. */
export const ON_HEADS = {
  radish: { cut: [0, 3, 15, 6], rests: 4 },
  bowl: { cut: [16, 2, 11, 7], rests: 5 },
  towel: { cut: [28, 3, 11, 6], rests: 5 },
  tangerine: { cut: [40, 1, 9, 8], rests: 6 },
  leaf: { cut: [50, 0, 11, 9], rests: 5 },
  sardine: { cut: [62, 3, 15, 6], rests: 4 },
  cat: { cut: [78, 1, 13, 8], rests: 6, waist: 6 },
};
export const FRAME = { width: 36, height: 44, middle: 18, foot: 42, count: 11 };
const NEIGHBOUR = ["#58b8b0", "#2f8f8c", "#1c6068"]; // the curtain next door, until it takes the color of a friend
const EDGE = { left: "#46e2ff", right: "#ffce28" }; // the neon on one side, the lamp on the other, as in the tea room

export const layer = (width, height) => Object.assign(document.createElement("canvas"), { width, height });
const pen = (canvas) => canvas.getContext("2d", { willReadFrequently: true });
const rgb = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const shadeOf = (value) => (value > 224 ? 0 : value > 160 ? 1 : 2);

function load(url) {
  const image = new Image();
  image.src = url;
  return image.decode().then(() => image);
}

function dye(image, belt, jacket) {
  const copy = layer(image.width, image.height);
  const c = pen(copy);
  c.drawImage(image, 0, 0);
  const pixels = c.getImageData(0, 0, copy.width, copy.height);
  const d = pixels.data;
  const [magenta, cyan] = [belt.map(rgb), jacket.map(rgb)];
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    if (d[i + 1] <= 12 && d[i] >= 100 && Math.abs(d[i] - d[i + 2]) <= 12) d.set(magenta[shadeOf(d[i])], i);
    else if (d[i] <= 12 && d[i + 1] >= 100 && Math.abs(d[i + 1] - d[i + 2]) <= 12) d.set(cyan[shadeOf(d[i + 1])], i);
  }
  c.putImageData(pixels, 0, 0);
  return copy;
}

/** A light edge one cell wide, outside of the figure: so you find yourself at once. */
function addEdge(sheet) {
  const c = pen(sheet);
  const { data } = c.getImageData(0, 0, sheet.width, sheet.height);
  const solid = (x, y) => y >= 0 && y < sheet.height && data[(y * sheet.width + x) * 4 + 3] > 0;
  for (let at = 0; at < sheet.width; at += FRAME.width) {
    const end = at + FRAME.width;
    for (let y = 0; y < FRAME.height; y += 1) {
      const filled = [];
      for (let x = at; x < end; x += 1) if (solid(x, y)) filled.push(x);
      const middle = filled.length ? (filled[0] + filled.at(-1)) / 2 : at + FRAME.middle;
      for (let x = at; x < end; x += 1) {
        if (solid(x, y)) continue;
        const beside = (x + 1 < end && solid(x + 1, y)) || (x > at && solid(x - 1, y)) || solid(x, y + 1);
        if (!beside || (filled[0] < x && filled.at(-1) > x)) continue; // a gap between arm and body is not the outline
        c.fillStyle = x < middle ? EDGE.left : EDGE.right;
        c.fillRect(x, y, 1, 1);
      }
    }
  }
}

function mirror(sheet) {
  const copy = layer(sheet.width, sheet.height);
  const c = pen(copy);
  for (let at = 0; at < sheet.width; at += FRAME.width) {
    c.setTransform(-1, 0, 0, 1, at * 2 + FRAME.width, 0);
    // The middle is cell 18 of 36, so the mirrored picture sits one cell to the right of a plain flip.
    c.drawImage(sheet, at, 0, FRAME.width, FRAME.height, at - 1, 0, FRAME.width, FRAME.height);
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  return copy;
}

export async function loadSprites() {
  const all = { ...PICTURES, ...PEOPLE };
  const names = Object.keys(all);
  const images = await Promise.all(names.map((name) => load(all[name])));
  const plain = Object.fromEntries(names.map((name, i) => [name, images[i]]));
  plain.things = dye(plain.things, BELTS.white, NEIGHBOUR);
  const made = new Map();
  const mask = layer(plain.walk.width, plain.walk.height);
  pen(mask).drawImage(plain.walk, 0, 0);
  return {
    ...plain,
    mask: pen(mask).getImageData(0, 0, mask.width, mask.height),
    /** Somebody's sheet, looking right and looking left. */
    person({ look, jacket, belt = "white", mine = false }) {
      const key = `${look} ${jacket} ${belt} ${mine}`;
      if (!made.has(key)) {
        const right = dye(plain[look] ?? plain.student, BELTS[belt] ?? BELTS.white, jacket ?? SKINS[look] ?? SKINS.student);
        const left = mirror(right);
        if (mine) [right, left].forEach(addEdge);
        const { data } = pen(right).getImageData(0, 0, FRAME.width, FRAME.height);
        const first = data.findIndex((value, i) => i % 4 === 3 && value > 0);
        made.set(key, { right, left, tall: FRAME.foot - Math.floor(first / 4 / FRAME.width) });
      }
      return made.get(key);
    },
  };
}
