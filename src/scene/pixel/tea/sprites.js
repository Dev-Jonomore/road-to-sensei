// src/scene/pixel/tea/sprites.js: loads the pictures of the tea room and dyes them.
//
// What can have several colours is drawn in pure magenta or pure cyan, in three shades each. Here it
// becomes the tea that is in the pot, or the jacket and the belt of whoever wears it.
import { BELTS } from "../belts.js";
import { JACKETS } from "../jackets.js";
import { SKINS } from "../outside/people.js";

const URLS = {
  room: new URL("./room.png", import.meta.url).href,
  front: new URL("./front.png", import.meta.url).href,
  table: new URL("./table.png", import.meta.url).href,
  cushion: new URL("./cushion.png", import.meta.url).href,
  hearth: new URL("./hearth.png", import.meta.url).href,
  kettle: new URL("./kettle.png", import.meta.url).href,
  drawer: new URL("./drawer.png", import.meta.url).href,
  sideboard: new URL("./sideboard.png", import.meta.url).href,
  sink: new URL("./sink.png", import.meta.url).href,
  tub_back: new URL("./tub_back.png", import.meta.url).href,
  tub_front: new URL("./tub_front.png", import.meta.url).href,
  lantern: new URL("./lantern.png", import.meta.url).href,
  shoes: new URL("./shoes.png", import.meta.url).href,
  pot: new URL("./pot.png", import.meta.url).href,
  potEmpty: new URL("./pot_empty.png", import.meta.url).href,
  potHand: new URL("./pot_hand.png", import.meta.url).href,
  cup: new URL("./cup.png", import.meta.url).href,
  icons: new URL("./icons.png", import.meta.url).href,
  leaf: new URL("./leaf.png", import.meta.url).href,
  student: new URL("./student.png", import.meta.url).href,
  duelist: new URL("./duelist.png", import.meta.url).href,
  robot: new URL("./robot.png", import.meta.url).href,
  robotSip: new URL("./robot_sip.png", import.meta.url).href,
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

// Whoever works here needs all 25 frames of student.png. For each that is: its picture in URLS, under its name in shared/skins.js,
// that name in here, and in places.js where its hands are if they aren't where the student's are. Without a picture he looks like the
// student, in his own jacket.
const WORKERS = ["student", "duelist", "robot", "mechanic", "cook", "ninja", "cat", "knitter"];

/** Light, middle, dark. A new tea is one line here. */
export const TEAS = {
  green: ["#b9dd7a", "#86b84c", "#4f7a30"],
  roasted: ["#eeaa55", "#cf7f2f", "#8a4a1c"],
  cherry: ["#ffc0d0", "#ee8fac", "#a8506f"],
};
export const FRAME = { width: 44, height: 60, middle: 22, foot: 58 };
const EDGE = { left: "#35e0ff", right: "#ffd23c" }; // the neon on one side, the lamp on the other, as in the dojo

export const layer = (width, height) => Object.assign(document.createElement("canvas"), { width, height });
const rgb = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
/** The same tea without any tea in it: one still sees which one belongs in there. */
const dull = (hex) => `#${rgb(hex).map((value, i) => Math.round(value * 0.45 + [46, 38, 62][i] * 0.55).toString(16).padStart(2, "0")).join("")}`;
const shadeOf = (value) => (value > 224 ? 0 : value > 160 ? 1 : 2);

function load(url) {
  const image = new Image();
  image.src = url;
  return image.decode().then(() => image);
}

function recolor(image, magenta, cyan, green) {
  const copy = layer(image.width, image.height);
  const c = copy.getContext("2d", { willReadFrequently: true });
  c.drawImage(image, 0, 0);
  const pixels = c.getImageData(0, 0, copy.width, copy.height);
  const d = pixels.data;
  const [first, second, third] = [magenta?.map(rgb), cyan?.map(rgb), green?.map(rgb)];
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    if (first && d[i + 1] <= 12 && d[i] >= 100 && Math.abs(d[i] - d[i + 2]) <= 12) d.set(first[shadeOf(d[i])], i);
    else if (second && d[i] <= 12 && d[i + 1] >= 100 && Math.abs(d[i + 1] - d[i + 2]) <= 12) d.set(second[shadeOf(d[i + 1])], i);
    else if (third && d[i] <= 12 && d[i + 2] <= 12 && d[i + 1] >= 100) d.set(third[shadeOf(d[i + 1])], i);
  }
  c.putImageData(pixels, 0, 0);
  return copy;
}

/** A light edge one cell wide, outside of the figure: so you find yourself at once. */
function addEdge(sheet) {
  const c = sheet.getContext("2d", { willReadFrequently: true });
  const { data } = c.getImageData(0, 0, sheet.width, sheet.height);
  const solid = (x, y) => y >= 0 && y < sheet.height && data[(y * sheet.width + x) * 4 + 3] > 0;
  for (let at = 0; at < sheet.width; at += FRAME.width) {
    const end = at + FRAME.width;
    for (let y = 0; y < FRAME.height; y += 1) {
      for (let x = at; x < end; x += 1) {
        if (solid(x, y)) continue;
        const beside = (x + 1 < end && solid(x + 1, y)) || (x > at && solid(x - 1, y)) || solid(x, y + 1);
        if (!beside) continue;
        let before = false;
        let after = false;
        for (let k = at; k < x; k += 1) before ||= solid(k, y);
        for (let k = x + 1; k < end; k += 1) after ||= solid(k, y);
        if (before && after) continue; // a gap between arm and body, not the outline
        const left = before === after ? x - at < FRAME.middle : after;
        c.fillStyle = left ? EDGE.left : EDGE.right;
        c.fillRect(x, y, 1, 1);
      }
    }
  }
}

/** What a guest wants has to be seen at once: in his bubble the whole cup has the colour of the tea. */
function dyeCup(icons, tea) {
  const size = icons.height;
  const c = icons.getContext("2d", { willReadFrequently: true });
  const pixels = c.getImageData(size * 4, 0, size, size);
  const d = pixels.data;
  const shades = tea.map(rgb);
  for (let i = 0; i < d.length; i += 4) {
    const isGreen = d[i + 3] && d[i + 1] > d[i] + 8 && d[i + 1] > d[i + 2] + 8 && d[i + 1] > 60;
    if (isGreen) d.set(shades[d[i + 1] > 175 ? 0 : d[i + 1] > 125 ? 1 : 2], i);
  }
  c.putImageData(pixels, size * 4, 0);
  return icons;
}

function mirror(sheet) {
  const copy = layer(sheet.width, sheet.height);
  const c = copy.getContext("2d", { willReadFrequently: true });
  for (let at = 0; at < sheet.width; at += FRAME.width) {
    c.setTransform(-1, 0, 0, 1, at * 2 + FRAME.width, 0);
    // The middle is cell 22 of 44, so the mirrored picture sits one cell to the right of a plain flip.
    c.drawImage(sheet, at, 0, FRAME.width, FRAME.height, at - 1, 0, FRAME.width, FRAME.height);
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  return copy;
}

/** The first row of a frame that has something in it: where the hair begins. */
function topOf(sheet, at) {
  const { data } = sheet.getContext("2d", { willReadFrequently: true }).getImageData(at * FRAME.width, 0, FRAME.width, FRAME.height);
  const first = data.findIndex((value, i) => i % 4 === 3 && value > 0);
  return first < 0 ? 0 : Math.floor(first / 4 / FRAME.width);
}

export async function loadSprites() {
  const names = Object.keys(URLS);
  const images = await Promise.all(names.map((name) => load(URLS[name])));
  const plain = Object.fromEntries(names.map((name, i) => [name, images[i]]));
  const made = new Map();
  const remember = (key, make) => {
    if (!made.has(key)) made.set(key, make());
    return made.get(key);
  };
  return {
    ...plain,
    /** A picture with the tea in it: table, pot, potEmpty, potHand, cup, icons. `empty` takes the tea out again. */
    withTea: (name, tea, empty = false) => remember(`${name} ${tea} ${empty}`, () => {
      const colors = (TEAS[tea] ?? TEAS.green).map((hex) => (empty ? dull(hex) : hex));
      const dyed = recolor(plain[name], colors);
      return name === "icons" ? dyeCup(dyed, colors) : dyed;
    }),
    /** Somebody's sheet, looking right and looking left. `sip` is a tea: then it's the sheet of how he drinks that, which only the robot has. */
    person: ({ look, jacket, belt, mine, sip = false }) => remember(`${look} ${jacket} ${belt} ${mine} ${sip}`, () => {
      const own = WORKERS.includes(look) ? look : "student";
      const right = Object.hasOwn(SKINS, look)
        ? recolor(plain[sip ? `${own}Sip` : own], BELTS[belt] ?? BELTS.white, JACKETS[jacket] ?? SKINS[jacket] ?? JACKETS.night, sip ? TEAS[sip] ?? TEAS.green : undefined)
        : recolor(plain[look] ?? plain.kid);
      const left = mirror(right);
      if (mine) [right, left].forEach(addEdge);
      const tops = new Map();
      const top = (at) => {
        if (!tops.has(at)) tops.set(at, topOf(right, at));
        return tops.get(at);
      };
      return { right, left, frames: right.width / FRAME.width, top };
    }),
  };
}
