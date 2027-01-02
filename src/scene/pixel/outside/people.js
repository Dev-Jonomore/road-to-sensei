// src/scene/pixel/outside/people.js: loads the pictures of a place and of the people in it, and dyes them.
//
// The same two code colours as in the tea room: pure cyan is the jacket, pure magenta the belt, three shades each.
import { BELTS } from "../belts.js";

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
export const FRAME = { width: 36, height: 44, middle: 18, foot: 42, count: 9 };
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

/**
 * Somebody who sits cross-legged, seen from the front. Made out of the one who stands, until there is a picture of it:
 * everything above the legs comes down by a few rows, and the legs are folded under it.
 */
function seat(sheet) {
  const seated = layer(FRAME.width, FRAME.height);
  const c = pen(seated);
  const at = pen(sheet).getImageData(0, 0, FRAME.width, FRAME.height).data;
  const colorAt = (x, y) => { const i = (y * FRAME.width + x) * 4; return at[i + 3] ? `rgb(${at[i]}, ${at[i + 1]}, ${at[i + 2]})` : null; };
  const cloth = colorAt(FRAME.middle + 4, 38) ?? colorAt(FRAME.middle - 4, 38) ?? "#302f58";
  const foot = colorAt(FRAME.middle + 3, 41) ?? "#f1efeb";
  // Each row of the legs: how far it reaches to both sides, from the knees at the top down to the ground.
  [[8, 37], [10, 38], [11, 39], [12, 40], [11, 41], [9, 42]].forEach(([reach, y], i) => {
    c.fillStyle = "#14081c";
    c.fillRect(FRAME.middle - reach, y, reach * 2 + 1, 1);
    c.fillStyle = cloth;
    if (i > 0 && i < 5) c.fillRect(FRAME.middle - reach + 1, y, reach * 2 - 1, 1);
  });
  c.fillStyle = "#14081c";
  for (const [x, y, wide] of [[-4, 40, 9], [-6, 41, 2], [5, 41, 2]]) c.fillRect(FRAME.middle + x, y, wide, 1);
  c.fillStyle = foot;
  for (const x of [-4, 2]) c.fillRect(FRAME.middle + x, 41, 3, 1);
  c.drawImage(sheet, 0, 0, FRAME.width, HIP, 0, FRAME.foot - 38, FRAME.width, HIP);
  return seated;
}
const HIP = 35; // the row of a front picture where the legs begin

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

/** @returns { person({ look, jacket, belt, mine }) }: somebody's sheets, looking right, looking left and seated */
export const loadPeople = () => once("people", async () => {
  const names = Object.keys(PEOPLE);
  const images = await Promise.all(names.map((name) => load(PEOPLE[name])));
  const plain = Object.fromEntries(names.map((name, i) => [name, images[i]]));
  const made = new Map();
  return {
    person({ look, jacket, belt = "white", mine = false }) {
      const key = `${look} ${jacket} ${belt} ${mine}`;
      if (!made.has(key)) {
        const right = dye(plain[look] ?? plain.student, BELTS[belt] ?? BELTS.white, jacket ?? SKINS[look] ?? SKINS.student);
        const left = mirror(right);
        const seated = seat(right);
        if (mine) [right, left, seated].forEach(addEdge);
        const { data } = pen(right).getImageData(0, 0, FRAME.width, FRAME.height);
        const first = data.findIndex((value, i) => i % 4 === 3 && value > 0);
        made.set(key, { right, left, seated, tall: FRAME.foot - Math.floor(first / 4 / FRAME.width) });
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
