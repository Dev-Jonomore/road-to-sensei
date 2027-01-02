// src/scene/pixel/outside/people.js: loads the pictures of a place and of the people in it, and dyes them.
//
// The same two code colours as in the tea room: pure cyan is the jacket, pure magenta the belt, three shades each.
import { GROWS } from "../../../../shared/world.js";
import { BELTS } from "../belts.js";

export const HEADS = new URL("./people/heads.png", import.meta.url).href;
const SHADE = new URL("./people/umbrella.png", import.meta.url).href;
const LENSES = new URL("./people/glasses.png", import.meta.url).href;
const CAT = new URL("./people/cat_walks.png", import.meta.url).href;
const PICTURES = new URL("./people/wants.png", import.meta.url).href;
const PEOPLE = {
  student: new URL("./people/student.png", import.meta.url).href,
  duelist: new URL("./people/duelist.png", import.meta.url).href,
  robot: new URL("./people/robot.png", import.meta.url).href,
  mechanic: new URL("./people/mechanic.png", import.meta.url).href,
  cook: new URL("./people/cook.png", import.meta.url).href,
  ninja: new URL("./people/ninja.png", import.meta.url).href,
  cat: new URL("./people/cat.png", import.meta.url).href,
  knitter: new URL("./people/knitter.png", import.meta.url).href,
  grandma: new URL("./people/grandma.png", import.meta.url).href,
  kid: new URL("./people/kid.png", import.meta.url).href,
  teal: new URL("./people/teal.png", import.meta.url).href,
  beard: new URL("./people/beard.png", import.meta.url).href,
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
/** Frames 9 and 10, sitting with eyes shut and looking up. `top`: the row on which the lowest row of a thing on the head lies. `middle`: the column of the
 *  head's middle. `waist`: for a breath, draw the rows above it one cell lower, over the rest. `ears`: what's above `top` is in front of the
 *  first thing. */
export const SIT = {
  student: { top: 20, middle: 18, waist: 35 },
  duelist: { top: 15, middle: 18, waist: 35 },
  robot: { top: 17, middle: 18, waist: 36 },
  mechanic: { top: 19, middle: 18, waist: 35 },
  cook: { top: 16, middle: 18, waist: 34 },
  ninja: { top: 18, middle: 18, waist: 35 },
  cat: { top: 22, middle: 20, waist: 36, ears: true },
  knitter: { top: 20, middle: 18, waist: 36 },
};
/** In the same two frames: the first row under the chin, where a blanket begins, */
export const CHIN = { student: 30, duelist: 28, robot: 33, mechanic: 31, cook: 29, ninja: 31, cat: 33, knitter: 31 };
/** and the two eyes of a snowman, [left column, right column, row]. */
export const EYES = {
  student: [15, 20, 25], duelist: [15, 20, 23], robot: [15, 20, 24], mechanic: [15, 20, 25], cook: [15, 20, 24], ninja: [15, 20, 26], cat: [17, 22, 27], knitter: [15, 20, 25],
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
  soup: { cut: [92, 0, 13, 9], rests: 6, steam: [6, 1] },
  soup_half: { cut: [106, 0, 13, 9], rests: 6, steam: [6, 2] },
  noodle: { cut: [120, 0, 13, 9], rests: 6 },
  carrot: { cut: [242, 2, 15, 7], rests: 4 },
  big_radish: { cut: [258, 0, 21, 9], rests: 6 },
  // What came out of a drinks machine, by the names in shared/finds.js.
  coal: { cut: [134, 1, 10, 10], rests: 7 },
  nails: { cut: [145, 1, 9, 10], rests: 7 },
  paper: { cut: [155, 1, 12, 10], rests: 7 },
  ink: { cut: [168, 0, 10, 11], rests: 8 },
  clay: { cut: [179, 3, 12, 8], rests: 5 },
  lamp_oil: { cut: [192, 1, 12, 10], rests: 7 },
  tea_leaves: { cut: [205, 1, 12, 10], rests: 7 },
  rubber_duck: { cut: [218, 1, 11, 10], rests: 7 },
  one_sandal: { cut: [230, 1, 10, 10], rests: 7 },
};
/** What grows in the fields. He carries it home on his head, but once he has sat down it falls like everything else when he gets up. */
export const HARVEST = Object.values(GROWS);
const CROOKED = [0, 1, -1, 0, -1, 1, 1];
/** Nobody stacks carrots straight: how many cells the one at this height lies beside the middle. */
export const besideOf = (name, i) => (HARVEST.includes(name) ? CROOKED[i % CROOKED.length] : 0);
/** The same place on a head that walks, [row, column], for frames 0 to 8. */
export const CARRY = {
  student: [[15, 18], [16, 18], [16, 18], [15, 18], [16, 18], [16, 18], [15, 18], [15, 18], [15, 18]],
  duelist: [[10, 17], [11, 17], [11, 17], [10, 17], [11, 17], [11, 17], [10, 18], [10, 18], [10, 18]],
  robot: [[14, 18], [15, 18], [15, 18], [14, 18], [15, 18], [15, 18], [14, 19], [14, 19], [14, 19]],
  mechanic: [[14, 18], [15, 18], [15, 18], [14, 18], [15, 18], [15, 18], [14, 16], [14, 16], [14, 16]],
  cook: [[13, 18], [14, 18], [14, 18], [13, 17], [14, 17], [14, 17], [14, 18], [13, 18], [13, 18]],
  ninja: [[14, 18], [15, 18], [15, 18], [14, 18], [15, 18], [15, 18], [13, 16], [13, 16], [13, 16]],
  cat: [[19, 20], [20, 20], [20, 20], [19, 20], [20, 20], [20, 20], [19, 20], [18, 20], [18, 20]],
  knitter: [[15, 18], [16, 18], [16, 18], [15, 18], [16, 18], [16, 18], [15, 17], [15, 17], [15, 17]],
};
/** Grandma's glasses in `glasses.png`, [cut, x, y] for frames 0 to 8: pushed up into her hair, where she can't find them, or on her nose. From
 *  behind one doesn't see them. */
const UP = [[0, 0, 8, 4], [9, 0, 5, 4]];
const ON = [[15, 0, 8, 4], [24, 0, 8, 4]];
export const GLASSES = {
  hair: [[UP[0], 14, 14], [UP[0], 14, 15], [UP[0], 14, 15], null, null, null, [UP[1], 18, 13], [UP[1], 18, 13], [UP[1], 18, 13]],
  nose: [[ON[0], 14, 19], [ON[0], 14, 20], [ON[0], 14, 20], null, null, null, [ON[1], 16, 19], [ON[1], 15, 19], [ON[1], 15, 19]],
};
/** Everything that lies on the head of somebody who sits: what he came with, and what friends put on it. */
export const pileOf = (p) => [...(p.carries ?? []), ...headOf(p)];
/** What friends put there. `fell`: what came down when he got up. It doesn't come back by itself, only something new does. */
export const headOf = ({ head, fell }) => (!head || String(head) === fell ? [] : head);
/** The cat who was on somebody's head, in `cat_walks.png`, looking right: how she looks at him, and three pictures of a step. */
export const CAT_WALKS = { width: 16, height: 11, looks: 0, steps: [1, 2, 3, 2], stands: 2 };
/** The umbrella a friend leaves, in `umbrella.png`: shut, three pictures of it opening, and open. Its cloth is code cyan: the jacket of the
 *  friend. The last four are for whoever walks: on the way to it, straight, and leaning to the right and to the left. The top stays where it is while it opens, and the pole is drawn by umbrella.js. */
export const UMBRELLA = { cuts: [[0, 0, 7, 21], [8, 0, 17, 21], [26, 0, 27, 21], [54, 0, 35, 19], [90, 0, 41, 15], [132, 0, 35, 15], [168, 0, 29, 14], [198, 0, 29, 15], [228, 0, 29, 15]] };
/** What somebody can want from you, in `wants.png`. `heart` is the thanks, and `angry` comes when it was too late. */
export const WANTS = {
  glasses: { cut: [0, 0, 13, 11] },
  soup: { cut: [14, 0, 13, 11] },
  coin: { cut: [28, 0, 13, 11] },
  carrot: { cut: [42, 0, 13, 11] },
  train: { cut: [56, 0, 13, 11] },
  fish: { cut: [70, 0, 13, 11] },
  umbrella: { cut: [84, 0, 13, 11] },
  heart: { cut: [98, 0, 13, 11] },
  angry: { cut: [112, 0, 13, 11] },
  noodle: { cut: [126, 0, 13, 11] },
};
export const FRAME = { width: 36, height: 44, middle: 18, foot: 42, count: 11 };
const NEIGHBOUR = ["#58b8b0", "#2f8f8c", "#1c6068"]; // the curtain next door, until it takes the color of a friend
const EDGE = { left: "#46e2ff", right: "#ffce28" }; // the neon on one side, the lamp on the other, as in the tea room

export const layer = (width, height) => Object.assign(document.createElement("canvas"), { width, height });
const pen = (canvas) => canvas.getContext("2d", { willReadFrequently: true });
const rgb = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const shadeOf = (value) => (value > 224 ? 0 : value > 160 ? 1 : 2);

export function load(url) {
  const image = new Image();
  image.src = url;
  return image.decode().then(() => image);
}

/** The sheet in somebody's colors. Without a jacket only the belt is dyed. */
export function dye(image, belt, jacket) {
  const copy = layer(image.width, image.height);
  const c = pen(copy);
  c.drawImage(image, 0, 0);
  const pixels = c.getImageData(0, 0, copy.width, copy.height);
  const d = pixels.data;
  const [magenta, cyan] = [belt.map(rgb), jacket?.map(rgb)];
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    if (d[i + 1] <= 12 && d[i] >= 100 && Math.abs(d[i] - d[i + 2]) <= 12) d.set(magenta[shadeOf(d[i])], i);
    else if (cyan && d[i] <= 12 && d[i + 1] >= 100 && Math.abs(d[i + 1] - d[i + 2]) <= 12) d.set(cyan[shadeOf(d[i + 1])], i);
  }
  c.putImageData(pixels, 0, 0);
  return copy;
}

/** A light edge one cell wide, outside of the figure: so you find yourself at once. @param frame how big each picture in the sheet is, and its middle */
export function addEdge(sheet, frame = FRAME) {
  const c = pen(sheet);
  const { data } = c.getImageData(0, 0, sheet.width, sheet.height);
  const solid = (x, y) => y >= 0 && y < sheet.height && data[(y * sheet.width + x) * 4 + 3] > 0;
  for (let at = 0; at < sheet.width; at += frame.width) {
    const end = at + frame.width;
    for (let y = 0; y < frame.height; y += 1) {
      const filled = [];
      for (let x = at; x < end; x += 1) if (solid(x, y)) filled.push(x);
      const middle = filled.length ? (filled[0] + filled.at(-1)) / 2 : at + frame.middle;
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

const loaded = new Map();
/** Every picture is loaded once, however often somebody comes by. After an error the next one tries again. */
function once(name, make) {
  if (!loaded.has(name)) loaded.set(name, make().catch((error) => { loaded.delete(name); throw error; }));
  return loaded.get(name);
}

/** For every column of an umbrella its first row and its last one: where the rain ends, and where it drips from. */
function edgesOf(sheet, [x0, y0, width, height]) {
  const { data } = pen(sheet).getImageData(x0, y0, width, height);
  const rows = Array.from({ length: height }, (_, y) => y);
  const solid = (x) => rows.filter((y) => data[(y * width + x) * 4 + 3] > 0);
  return Array.from({ length: width }, (_, x) => [solid(x)[0], solid(x).at(-1)]);
}

/** @returns { heads, wants, glasses, cat, person({ look, jacket, belt, mine }), umbrella(jacket) }: what can lie on a head, what one can want, somebody's sheets, looking right and
 *  left, and an umbrella with the first and the last row of each column: { sheet, roofs, eaves } */
export const loadPeople = () => once("people", async () => {
  const names = Object.keys(PEOPLE);
  const [heads, shade, wants, glasses, cat, ...images] = await Promise.all([HEADS, SHADE, PICTURES, LENSES, CAT, ...names.map((name) => PEOPLE[name])].map(load));
  const plain = Object.fromEntries(names.map((name, i) => [name, images[i]]));
  const made = new Map();
  return {
    heads,
    wants,
    glasses,
    cat,
    umbrella(jacket) {
      const key = `umbrella ${jacket}`;
      if (!made.has(key)) {
        const sheet = dye(shade, BELTS.white, jacket);
        const edges = UMBRELLA.cuts.map((cut) => edgesOf(sheet, cut));
        made.set(key, { sheet, roofs: edges.map((all) => all.map(([first]) => first)), eaves: edges.map((all) => all.map(([, last]) => last)) });
      }
      return made.get(key);
    },
    person({ look, jacket, belt = "white", mine = false }) {
      const key = `${look} ${jacket} ${belt} ${mine}`;
      if (!made.has(key)) {
        const right = dye(plain[look] ?? plain.student, BELTS[belt] ?? BELTS.white, jacket ?? SKINS[look] ?? SKINS.student);
        const left = mirror(right);
        if (mine) [right, left].forEach((one) => addEdge(one));
        const tallIn = (frame) => {
          const { data } = pen(right).getImageData(frame * FRAME.width, 0, FRAME.width, FRAME.height);
          return FRAME.foot - Math.floor(data.findIndex((value, i) => i % 4 === 3 && value > 0) / 4 / FRAME.width);
        };
        made.set(key, { look, right, left, tall: tallIn(0), sit: SIT[look] && { ...SIT[look], tall: tallIn(9) } });
      }
      return made.get(key);
    },
  };
});

/** @param name a folder in ../places/. @returns { ground, things, night, mask }, mask as getImageData gives it */
export const loadPlace = (name) => once(`place ${name}`, async () => {
  const picture = (file) => load(new URL(`../places/${name}/${file}.png`, import.meta.url).href);
  const [ground, things, night, walk] = await Promise.all(["ground", "things", "night", "walk"].map(picture));
  const mask = layer(walk.width, walk.height);
  pen(mask).drawImage(walk, 0, 0);
  // Only the street has something to dye: the curtain next door.
  return { ground, things: name === "street" ? dye(things, BELTS.white, NEIGHBOUR) : things, night, mask: pen(mask).getImageData(0, 0, mask.width, mask.height) };
});
