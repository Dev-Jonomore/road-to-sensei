// src/scene/pixel/arrive/arrive.js: who are you? The front door of the dojo from inside, on the first evening. No React.
//
// It is open, it rains, and whoever you might be stands in it. For the next one it slides shut, one sees their shadow
// on the paper, and it slides open again. Like stage.js this draws on a small canvas where one unit is one pixel of the
// art, and the browser enlarges it by a whole number. All positions are cells of room.png.
import catUrl from "../cat.png";
import lampUrl from "../lamp.png";
import outsideUrl from "./outside.png";
import roomUrl from "./room.png";
import shoesUrl from "./shoes.png";
import { BELTS } from "../belts.js";
import { FRONT, HEROES } from "../heroes.js";
import { SKINS, dye, layer } from "../outside/people.js";

const ROOM = { width: 400, height: 300, middle: 200, center: 148, ceiling: "#140b1d" };
const SEEN = { width: 130, height: 190 }; // what every screen has to show, around the middle
const DOOR = { x: 168, y: 73, width: 64, height: 79, stays: 2 }; // stays: what one still sees of an open half
const OUTSIDE = { x: 164, y: 70 };
const FLOOR = { x: 150, y: 158, width: 100, height: 14 }; // the stones behind the door, the night shines on them
const SHELF = { x: 137, y: 114, across: 11, down: 12, width: 10, height: 8 }; // two columns of four, in the order of HEROES
const LAMP = { x: 204, y: 194, width: 22, height: 38, mat: 183, reach: 62 };
const CAT = { x: 226, y: 192, width: 36, height: 44, waist: 24 };
const FIGURE = { x: 177, foot: 151, inside: 166, waist: 34, width: FRONT.width + 2, height: FRONT.height + 2 }; // with one cell of space around

// Seconds.
const SHUTS = 0.28;
const SWAPS = 0.28; // one shadow goes, the next one comes
const HOLDS = 0.12; // and stays long enough to wonder who that is
const OPENS = 0.28;
const BOUNCE = 1 / (DOOR.width / 2 - DOOR.stays); // one cell too far, and back
const STEP = 0.42; // each of the two steps in
const FOLLOWS = 0.6; // after that the door shuts behind them
const TURNS = 0.95; // and the cat looks
const ENTERED = 1.7;
const DRIPS = 3.7; // from one drop off the sleeve to the next

const WOOD = { edge: "#130a1d", light: "#b4622f", middle: "#7e3e26", dark: "#562b23", deep: "#401f27" };
const PAPER = ["#b394c6", "#957ab2", "#765d98", "#58457c"]; // the neon outside makes it glow a bit
const SHADOW = { color: "#2a1a46", left: 15, up: 13 }; // it falls on one half, so that the head is not behind the wood in the middle
const NIGHT = { left: "#38cbe8", right: "#f05a9e", lamp: "#f2a444" }; // the edges of whoever stands there

const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const soft = (t) => t * t * (3 - 2 * t);
const towards = (value, goal, step) => value + clamp(goal - value, -step, step);
const wrap = (value, size) => ((value % size) + size) % size;
/** Always the same number between 0 and 1 for the same n. */
const chance = (n) => Math.abs(Math.sin(n * 127.1 + 11.7) * 43758.5) % 1;
/** The 2 x 2 pattern between two steps of light. */
const pattern = (x, y) => [0.125, 0.625, 0.875, 0.375][(y % 2) * 2 + (x % 2)];

const IDS = Object.keys(HEROES);

/** Not with decode(): when nothing else moves on the page, it sometimes never answers. */
const load = (url) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error(`no picture at ${url}`));
  image.src = url;
});

function sheet(width, height) {
  const canvas = layer(width, height);
  const c = canvas.getContext("2d", { willReadFrequently: true });
  const dot = (x, y, wide, tall, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, wide, tall);
  };
  return { canvas, c, dot };
}

/** Both halves, shut, and a mask of their paper. */
function paintDoor() {
  const { width, height } = DOOR;
  const { canvas, dot } = sheet(width, height);
  const paper = sheet(width, height);
  const half = width / 2;
  const board = 65; // the row where the paper ends
  dot(0, 0, width, height, WOOD.middle);
  for (const from of [0, half]) {
    for (let y = 2; y < board; y += 1) {
      for (let i = 2; i < half - 3; i += 1) { // from the outside to where they meet
        const x = from ? width - 1 - i : i;
        if ((i - 2) % 9 === 8 || (y - 2) % 16 === 15) {
          dot(x, y, 1, 1, WOOD.dark);
          continue;
        }
        const far = Math.hypot((x - 18) / 46, (y - 34) / 50) * 3.2;
        dot(x, y, 1, 1, PAPER[clamp(Math.floor(far + pattern(x, y) - 0.3), 0, 3)]);
        paper.dot(x, y, 1, 1, "#000");
      }
    }
    dot(from, 0, half, 1, WOOD.light);
    dot(from, 1, half, 1, WOOD.dark);
    dot(from + 2, board, half - 4, 1, WOOD.light);
    dot(from + 2, board + 1, half - 4, height - board - 3, WOOD.deep);
    for (let x = from + 5; x < from + half - 3; x += 5) dot(x, board + 2, 1, height - board - 5, "#2b1520");
    dot(from, height - 1, half, 1, WOOD.edge);
    dot(from ? width - 1 : 0, 0, 1, height, WOOD.dark);
    // Where they meet: one is a bit in front of the other. And the grips, dark hollows with a light rim.
    const meets = from ? from : half - 3;
    dot(meets + 1, 2, 1, height - 3, WOOD.light);
    dot(from ? from : half - 1, 0, 1, height, from ? WOOD.edge : WOOD.dark);
    dot(meets + 1, 42, 1, 7, WOOD.edge);
  }
  return { canvas, paper: paper.canvas };
}

/** The colours of the night on the wet stones inside: cyan, amber, pink, in broken strokes. */
function paintFloor() {
  const { width, height } = FLOOR;
  const { canvas, dot } = sheet(width, height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const far = Math.abs(x + 0.5 - width / 2) - 30 - y * 0.8;
      const power = clamp(Math.floor(clamp(1 - far / 12) * 3 + pattern(x, y) - 0.1), 0, 3) * (1 - y / 22);
      if (power > 0) dot(x, y, 1, 1, `rgba(104, 84, 196, ${(power * 0.13).toFixed(2)})`);
    }
  }
  [[24, "56, 190, 226"], [50, "240, 160, 78"], [76, "240, 90, 158"]].forEach(([at, color], n) => {
    for (let y = 0; y < height; y += 1) {
      for (let i = 0; i < 2; i += 1) {
        const k = n * 97 + y * 7 + i * 3;
        const wide = Math.round(2 + chance(k) * 9);
        if (chance(k + 1) < 0.3) continue;
        dot(Math.round(at + (at - 50) * y * 0.012 - wide / 2 + (chance(k + 2) - 0.5) * 8), y, wide, 1, `rgba(${color}, ${(0.34 * (1 - y / 18)).toFixed(2)})`);
      }
    }
  });
  return canvas;
}

/** The lamp's light in steps, as in the dojo. */
function paintGlow() {
  const size = LAMP.reach * 2 + 1;
  const { canvas, c } = sheet(size, size);
  const pixels = c.createImageData(size, size);
  const mat = LAMP.mat - (LAMP.y + 21 - LAMP.reach); // the row where the mat begins
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const far = Math.hypot(x - LAMP.reach, y - LAMP.reach) / LAMP.reach;
      const power = [[0.36, 1], [0.52, 0.78], [0.68, 0.52], [0.83, 0.3], [1, 0.14]].find(([edge]) => far < edge)?.[1] ?? 0;
      const [red, green] = y < mat ? [126, 62] : [122, 62];
      pixels.data.set([red * power, green * power, 2, power ? 255 : 0], (y * size + x) * 4);
    }
  }
  c.putImageData(pixels, 0, 0);
  return canvas;
}

/** The cat, looking to the left: [watches the door, blinks, looks up a bit, looks up]. The sheet has only the first. */
function paintCat(image) {
  const { width, height } = CAT;
  return [0, 0, 0.11, 0.21].map((lift, n) => {
    const { canvas, c, dot } = sheet(width, height);
    c.setTransform(-1, 0, 0, 1, width, 0);
    if (!lift) c.drawImage(image, 0, 0, width, height, 0, 0, width, height);
    else {
      c.drawImage(image, 0, 20, width, height - 20, 0, 20, width, height - 20);
      for (let x = 0; x < width; x += 1) c.drawImage(image, x, 0, 1, 23, x, -Math.round(Math.max(0, x - 15) * lift), 1, 23);
    }
    if (n === 1) {
      dot(22, 12, 6, 4, "#1b161f");
      dot(23, 14, 4, 1, "#c99a1a");
    }
    return canvas;
  });
}

/** Somebody from front.png in the colours of this room: [as they stand in the door, nearer to the lamp, only the shadow] */
function paintFigure(front, id, belt) {
  const { width, height } = FIGURE;
  const { canvas, c } = sheet(width, height);
  const steps = Object.keys(BELTS);
  const step = Math.min(FRONT.steps - 1, Math.floor((steps.indexOf(belt) / steps.length) * FRONT.steps));
  const from = (IDS.indexOf(id) * FRONT.steps + step) * FRONT.width;
  c.drawImage(front, from, 0, FRONT.width, FRONT.height, 1, 1, FRONT.width, FRONT.height);
  const plain = dye(canvas, BELTS[belt], SKINS[id]);
  const { data } = plain.getContext("2d").getImageData(0, 0, width, height);
  const solid = (x, y) => x >= 0 && x < width && y >= 0 && y < height && data[(y * width + x) * 4 + 3] > 0;

  const lit = (near) => {
    const one = sheet(width, height);
    const pixels = one.c.createImageData(width, height);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = (y * width + x) * 4;
        if (!data[i + 3]) continue;
        // The lamp stands low in front, on the right: in three steps it is warmer there.
        const warm = clamp(Math.floor(((y - 16) / 40 + (x - 23) / 60 + near) * 3 + pattern(x, y) - 0.4), 0, 3) / 3;
        const [red, green, blue] = [data[i], data[i + 1], data[i + 2]];
        const bright = (red + green + blue) / 765;
        pixels.data.set([
          red * (0.98 + warm * 0.14) + warm * (12 + bright * 30), green * (0.97 + warm * 0.06) + warm * (6 + bright * 12), blue * (1.02 - warm * 0.16), 255,
        ], i);
      }
    }
    one.c.putImageData(pixels, 0, 0);
    // One cell of light around them: the neon from behind, the lamp low on its side.
    for (let y = 0; y < height; y += 1) {
      const row = Array.from({ length: width }, (_, x) => x).filter((x) => solid(x, y));
      const middle = row.length ? (row[0] + row.at(-1)) / 2 : width / 2;
      for (let x = 0; x < width; x += 1) {
        if (solid(x, y) || (row[0] < x && row.at(-1) > x)) continue;
        if (!solid(x + 1, y) && !solid(x - 1, y) && !solid(x, y + 1)) continue;
        const lamp = (y - 30) / 16 + near > pattern(x, y);
        one.dot(x, y, 1, 1, x < middle ? NIGHT.left : lamp ? NIGHT.lamp : NIGHT.right);
      }
    }
    return one.canvas;
  };

  const shadow = sheet(DOOR.width, DOOR.height); // as large as the door
  shadow.c.drawImage(canvas, FIGURE.x - DOOR.x - SHADOW.left, DOOR.height - height - SHADOW.up);
  shadow.c.globalCompositeOperation = "source-in";
  shadow.dot(0, 0, DOOR.width, DOOR.height, SHADOW.color);

  // Where a drop leaves the sleeve: the outermost cell on the left, about where the hands are.
  let drip = [width / 2, 36];
  for (let y = 30; y < 42; y += 1) for (let x = 0; x < drip[0]; x += 1) if (solid(x, y)) drip = [x, y];
  return { door: lit(0), lamp: lit(0.45), shadow: shadow.canvas, drip };
}

/** Which part of the room a picture of this size shows. */
export function viewOf(columns, rows) {
  return {
    left: Math.round(ROOM.middle - columns / 2),
    top: rows >= ROOM.height ? ROOM.height - rows : clamp(Math.round(ROOM.center - rows / 2), 0, ROOM.height - rows),
    width: columns,
    height: rows,
  };
}

/**
 * @param canvas the visible canvas; its parent decides the size
 * @param who     a name from HEROES: who stands there first
 * @param belt    a name from BELTS
 * @param onEvent hears { type: "door", opens }, when it begins to move, { type: "shows", who }, when they stand there, and
 *   { type: "enters", who }, when they are in and the door is shut
 * @param still   true: nothing moves, and show() and enter() change the picture at once
 * @param clock   () => milliseconds, or "hand": then only advance() moves the time
 * @returns { show(id), enter(), look(), advance(seconds), stop() }
 *   show   somebody else. However often it is called, it ends at the last one. While somebody walks in it does nothing
 *   enter  whoever was shown last comes in, as soon as they stand in the door. A show() before that takes it back
 *   look   { who, next, opens, enters, entered, ready, door }: who stands there, who was asked for, how far the door is open, and the
 *     opening in CSS pixels of the canvas, [x, y, width, height]
 */
export function createArrival(canvas, { who = "student", belt = "white", onEvent = () => {}, still = false, clock = () => performance.now() } = {}) {
  const g = canvas.getContext("2d");
  const known = (id) => (Object.hasOwn(HEROES, id ?? "") ? id : "student");
  const worn = Object.hasOwn(BELTS, belt) ? belt : "white";
  const byHand = clock === "hand";
  const figures = new Map();
  const veil = sheet(DOOR.width, DOOR.height); // the shadows on the paper
  const halves = paintDoor();
  const floor = paintFloor();
  const light = paintGlow();
  const drops = Array.from({ length: 54 }, (_, n) => ({ x: chance(n) * 84, y: chance(n + 99) * 90, speed: 0.8 + chance(n + 7) * 0.5, near: n % 3 === 0 }));

  let art = null;
  let view = { left: 0, top: 0, width: 1, height: 1 };
  let scale = 1;
  let now = 0;
  let here = known(who); // who stands in the door, or is about to when it opens
  let next = here;
  let open = 1;
  let waited = 0; // seconds since the shadow is all there
  let move = null; // { from, to, at, long } while the door moves
  const there = Object.fromEntries(IDS.map((id) => [id, Number(id === here)])); // how much of everybody's shadow there is
  let enters = false; // as soon as the door is open
  let inside = null; // seconds since they started to walk in
  let entered = false;
  let leaves = 1; // after that, when somebody else is asked for: how much of whoever is inside is still to be seen
  let stopped = false;
  let frame = 0;
  let last = null;

  const figure = (id) => {
    if (!figures.has(id)) figures.set(id, paintFigure(art.front, id, worn));
    return figures.get(id);
  };

  // ---- what happens ----------------------------------------------------------

  function slide(to) {
    move = { from: open, to, at: 0, long: (to ? OPENS : SHUTS) * Math.sqrt(Math.abs(to - open)) };
    onEvent({ type: "door", opens: Boolean(to) });
  }

  function moveDoor(step) {
    if (!move) return;
    move.at = Math.min(1, move.at + step / Math.max(0.01, move.long));
    const past = move.to ? BOUNCE : 0;
    const way = !past ? soft(move.at) : move.at < 0.75 ? soft(move.at / 0.75) * (1 + past) : 1 + past * (1 - (move.at - 0.75) / 0.25);
    open = move.from + (move.to - move.from) * way;
    if (move.at < 1) return;
    open = move.to;
    move = null;
    if (open && inside === null) onEvent({ type: "shows", who: here });
  }

  function walkIn(step) {
    const before = inside;
    inside += step;
    const passes = (at) => before < at && inside >= at;
    if (passes(FOLLOWS)) slide(0);
    if (passes(ENTERED)) {
      entered = true;
      onEvent({ type: "enters", who: here });
    }
  }

  function tick(step) {
    now += step;
    moveDoor(step);
    if (inside !== null && !(entered && next !== here)) {
      walkIn(step);
      return;
    }
    if (inside !== null) { // somebody else after all: whoever is in goes, and the door starts over
      leaves = towards(leaves, 0, step / SWAPS);
      if (leaves) return;
      [inside, entered, leaves] = [null, false, 1];
      there[here] = 0;
    }
    if (next !== here) {
      if (open && move?.to !== 0) slide(0);
      if (!open) here = next;
    }
    if (!open && !move) {
      for (const id of IDS) there[id] = towards(there[id], Number(id === here), step / SWAPS);
      waited = IDS.every((id) => there[id] === Number(id === here)) ? waited + step : 0;
      if (waited > HOLDS) slide(1);
    } else if (move?.to === 0 && next === here) slide(1); // back to the one before, and the door was not shut yet
    else if (open === 1 && !move && enters && next === here) {
      enters = false;
      inside = 0;
    }
  }

  // ---- the picture -----------------------------------------------------------

  function drawRain() {
    for (const { x, y, speed, near } of drops) {
      const fell = wrap(y + now * (near ? 130 : 84) * speed, 90);
      const at = Math.floor(wrap(x - fell * 0.14, 76)) + OUTSIDE.x - 2;
      const down = Math.floor(fell) + OUTSIDE.y - 6;
      const ground = near ? 146 : 134 + Math.floor(x % 9);
      if (down > ground) {
        if (down > ground + 9) continue;
        g.fillStyle = "rgba(190, 214, 255, 0.5)"; // it splashes
        g.fillRect(at - 1, ground, 1, 1);
        g.fillRect(at + 1, ground, 1, 1);
        continue;
      }
      // It glitters where the light of the door falls on it.
      const shine = clamp((down - 84) / 50);
      g.fillStyle = near ? `rgba(${Math.round(160 + shine * 90)}, ${Math.round(192 + shine * 24)}, ${Math.round(255 - shine * 50)}, ${(0.42 + shine * 0.3).toFixed(2)})` : "rgba(128, 148, 230, 0.42)";
      g.fillRect(at, down, 1, Math.min(near ? 5 : 3, ground - down));
    }
  }

  function drawFigure(alpha) {
    const { door, lamp, drip } = figure(here);
    const { width, height, waist } = FIGURE;
    const t = inside ?? 0;
    const walk = clamp(t / (STEP * 2));
    const foot = Math.min(1, Math.floor(walk * 2)); // the first step or the second
    const within = walk === 1 ? 0 : wrap(walk * 2, 1);
    const lift = walk > 0 && walk < 1 ? Math.round(Math.sin(within * Math.PI) * 2) : 0;
    const x = FIGURE.x + (lift && within < 0.8 ? (foot ? -1 : 1) : 0);
    const y = FIGURE.foot - FRONT.foot - 1 + Math.round((FIGURE.inside - FIGURE.foot) * ((foot + soft(within)) / 2) * (walk < 1 ? 1 : 0) + (walk === 1 ? FIGURE.inside - FIGURE.foot : 0));
    const sink = lift || still ? 0 : wrap(now, 3.4) > 1.9 ? 1 : 0;
    const legs = height - 11;

    g.globalAlpha = alpha * 0.4;
    g.fillStyle = WOOD.edge;
    g.fillRect(x + 12, y + FRONT.foot, 22, 1);
    g.fillRect(x + 9, y + FRONT.foot + 1, 28, 1);
    for (const [image, power] of [[door, 1], [lamp, walk]]) {
      if (!power) continue;
      g.globalAlpha = alpha * power;
      g.drawImage(image, 0, waist, width, legs - waist, x, y + waist, width, legs - waist);
      for (const side of [0, 1]) g.drawImage(image, side * (width / 2), legs, width / 2, 11, x + side * (width / 2), y + legs - (side === foot ? lift : 0), width / 2, 11);
      g.drawImage(image, 0, 0, width, waist, x, y + sink, width, waist);
    }
    g.globalAlpha = 1;
    const fell = wrap(now + 1, DRIPS) - DRIPS + 0.9;
    if (still || inside !== null || fell < 0) return;
    // A drop hangs on the sleeve, and falls.
    const down = Math.round(drip[1] + 1 + Math.max(0, fell - 0.35) ** 2 * 190);
    if (y + down >= FIGURE.foot) return;
    g.fillStyle = "#a8e6ff";
    g.fillRect(x + drip[0], y + down, 1, fell > 0.35 ? 2 : 1);
  }

  const inDoor = (paint) => {
    g.save();
    g.beginPath();
    g.rect(DOOR.x, DOOR.y, DOOR.width, DOOR.height);
    g.clip();
    paint();
    g.restore();
  };

  function drawDoor() {
    const half = DOOR.width / 2;
    const gap = Math.round(open * (half - DOOR.stays));
    const both = (c, image, x, y) => {
      c.drawImage(image, 0, 0, half, DOOR.height, x - gap, y, half, DOOR.height);
      c.drawImage(image, half, 0, half, DOOR.height, x + half + gap, y, half, DOOR.height);
    };
    both(g, halves.canvas, DOOR.x, DOOR.y);
    if (inside !== null || open === 1) return;
    veil.c.globalCompositeOperation = "source-over";
    veil.c.clearRect(0, 0, DOOR.width, DOOR.height);
    for (const id of IDS) {
      if (!there[id]) continue;
      veil.c.globalAlpha = soft(there[id]) * 0.9;
      veil.c.drawImage(figure(id).shadow, 0, 0);
    }
    veil.c.globalAlpha = 1;
    veil.c.globalCompositeOperation = "destination-in";
    // Both halves of the mask have to go on in one go, so they are put together first.
    const mask = sheet(DOOR.width, DOOR.height);
    both(mask.c, halves.paper, 0, 0);
    veil.c.drawImage(mask.canvas, 0, 0);
    g.drawImage(veil.canvas, DOOR.x, DOOR.y);
  }

  function draw() {
    if (!art) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    g.fillStyle = ROOM.ceiling;
    g.fillRect(0, 0, view.width, view.height);
    g.translate(-view.left, -view.top);
    // On very wide screens the last column of the room simply goes on.
    if (view.left < 0) {
      g.drawImage(art.room, 0, 0, 1, ROOM.height, view.left, 0, -view.left, ROOM.height);
      g.drawImage(art.room, ROOM.width - 1, 0, 1, ROOM.height, ROOM.width, 0, view.left + view.width - ROOM.width, ROOM.height);
    }
    if (open || move) {
      inDoor(() => {
        g.drawImage(art.outside, OUTSIDE.x, OUTSIDE.y);
        drawRain();
        if (inside === null) drawFigure(1);
      });
    }
    inDoor(drawDoor);
    g.drawImage(art.room, 0, 0);

    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.25 + 0.75 * Math.min(1, open);
    g.drawImage(floor, FLOOR.x, FLOOR.y);
    const flicker = still ? 0 : (Math.sin(now * 5.1) + Math.sin(now * 8.3 + 1)) * 0.014;
    const burns = 0.6 + 0.34 * soft(clamp(((inside ?? 0) - TURNS) / 0.8)) * leaves + flicker;
    g.globalAlpha = clamp(burns);
    g.drawImage(light, LAMP.x + LAMP.width / 2 - LAMP.reach, LAMP.y + 21 - LAMP.reach);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";

    IDS.forEach((id, n) => { // whoever stands in the door has theirs on
      if (there[id] === 1) return;
      g.globalAlpha = 1 - there[id];
      g.drawImage(art.shoes, n * SHELF.width, 0, SHELF.width, SHELF.height, SHELF.x + (n % 2) * SHELF.across, SHELF.y + Math.floor(n / 2) * SHELF.down, SHELF.width, SHELF.height);
    });
    g.globalAlpha = 1;
    if (inside !== null) drawFigure(leaves);
    g.drawImage(art.lamp, 0, 0, LAMP.width, LAMP.height, LAMP.x, LAMP.y, LAMP.width, LAMP.height);

    const looks = (inside ?? 0) * leaves;
    const pose = looks > TURNS + 0.12 ? 3 : looks > TURNS ? 2 : !still && wrap(now, 4.9) > 4.72 ? 1 : 0;
    const breath = !still && wrap(now + 1, 4.4) > 2.4 ? 1 : 0;
    g.drawImage(art.cats[pose], 0, CAT.waist, CAT.width, CAT.height - CAT.waist, CAT.x, CAT.y + CAT.waist, CAT.width, CAT.height - CAT.waist);
    g.drawImage(art.cats[pose], 0, 0, CAT.width, CAT.waist, CAT.x, CAT.y + breath, CAT.width, CAT.waist);
  }

  // ---- size and time ---------------------------------------------------------

  function fit() {
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.parentElement.clientWidth * ratio;
    const height = canvas.parentElement.clientHeight * ratio;
    if (!width || !height) return;
    const zoom = Math.max(1, Math.floor(Math.min(width / SEEN.width, height / SEEN.height)));
    const columns = Math.ceil(width / zoom);
    const rows = Math.ceil(height / zoom);
    Object.assign(canvas, { width: columns, height: rows });
    Object.assign(canvas.style, { width: `${(columns * zoom) / ratio}px`, height: `${(rows * zoom) / ratio}px` });
    view = viewOf(columns, rows);
    scale = zoom / ratio;
    draw();
  }

  function advance(seconds) {
    for (let left = Math.min(seconds, 60); left > 1e-6 && art && !still; left -= 1 / 60) tick(Math.min(left, 1 / 60));
    draw();
  }

  function loop() {
    if (stopped) return;
    const ms = clock();
    advance(Math.min(0.1, Math.max(0, (ms - (last ?? ms)) / 1000))); // after a pause in another tab it goes on where it was
    last = ms;
    frame = requestAnimationFrame(loop);
  }

  const observer = new ResizeObserver(fit);
  const ready = Promise.all([roomUrl, outsideUrl, shoesUrl, lampUrl, catUrl, FRONT.url].map(load)).then(([room, outside, shoes, lamp, cat, front]) => {
    if (stopped) return;
    art = { room, outside, shoes, lamp, front, cats: paintCat(cat) };
    observer.observe(canvas.parentElement);
    fit();
    onEvent({ type: "shows", who: here });
    if (!still && !byHand) frame = requestAnimationFrame(loop);
  });

  return {
    ready,
    show(id) {
      if (!Object.hasOwn(HEROES, id) || (inside !== null && !entered)) return;
      if (!still) {
        if (id !== next) enters = false;
        next = id;
        return;
      }
      if (id === here && !entered) return;
      there[here] = 0;
      [here, next, open, inside, entered] = [id, id, 1, null, false];
      there[id] = 1;
      draw();
      onEvent({ type: "shows", who: id });
    },
    enter() {
      if (inside !== null) return;
      if (!still) {
        enters = true;
        return;
      }
      [open, inside, entered] = [0, ENTERED + 1, true];
      draw();
      onEvent({ type: "enters", who: here });
    },
    look: () => ({
      who: here, next, opens: open, enters: enters || (inside !== null && !entered), entered, ready: Boolean(art),
      door: [(DOOR.x - view.left) * scale, (DOOR.y - view.top) * scale, DOOR.width * scale, DOOR.height * scale],
    }),
    advance,
    stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
    },
  };
}
