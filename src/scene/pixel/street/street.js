// src/scene/pixel/street/street.js: draws the street in front of the tea house and lets you walk around in it.
//
// The same manner as the tea room: a small canvas where one unit is one pixel of the art, enlarged by a whole
// number. Who goes where is in life.js, the way in walk.js, the colours in sprites.js, the names in places.js.
import { createDoor } from "../door.js";
import { createLife } from "./life.js";
import { PLACES } from "./places.js";
import { FRAME, SKINS, layer, loadSprites } from "./sprites.js";

const STEP = 1 / 60;
const [WIDTH, HEIGHT] = PLACES.size;
const FINGER = 14; // screen points around the finger in which a place still counts
const INK = "#1c1124";
const GOLD = "#ffd23c";
const NIGHT = "#090b22";
const CATS = [
  { name: "step_cat", at: PLACES.step_cat, eyes: [[3, 5, 3, 2], [7, 5, 3, 2]], lid: "#2c2636", side: 12 },
  { name: "wall_cat", at: PLACES.wall_cat, eyes: [[2, 5, 3, 2], [7, 5, 3, 2]], lid: "#2c2636" },
];
const ARROWS = {
  tea_house: [0, -1], neighbour_door: [0, -1], dojo_steps: [0, -1], market_road: [1, 0], field_path: [0, 1], dark_path: [-1, 0],
};
const NEON = Object.entries(PLACES.things).filter(([name]) => name.startsWith("sign_"));
const DOORS = Object.entries(PLACES.doors);
const COVERS = Object.entries(PLACES.things).filter(([name, { foot }]) => foot > 0 && !DOORS.some(([, { curtain }]) => curtain.thing === name));
const KEYS = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1],
};
const PASSERS = [
  { id: "grandma", look: "grandma", at: [148, 262], does: "strolls" },
  { id: "kid", look: "kid", at: [224, 372], does: "runs" },
  { id: "friend", look: "teal", at: [350, 256], does: "shops" },
];

const wrap = (value, size) => ((value % size) + size) % size;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

/**
 * @param canvas  the visible canvas; its parent decides the size
 * @param options { skin, belt, jacket, from, closed, onEvent(event), keys, clock }
 *   from: the spot he comes out of at the start, "tea_house" when nobody says
 *   onEvent hears { type, who, where }: arrived, leaves, comes, shrugs, pets, door (with `opens`). When it answers "leaves" with true,
 *   the picture stays dark, because you show the next screen.
 *   clock: "hand" means time only moves through advance(seconds)
 * @returns { ready, go, set, advance, look, pointOf, face, stop }, see README.md
 */
export function createStreet(canvas, { skin = "student", belt = "yellow", jacket, from = "tea_house", closed = [], onEvent, keys = true, clock = "screen" } = {}) {
  const g = canvas.getContext("2d");
  const holder = canvas.parentElement;
  const listeners = new AbortController();
  const shade = layer(1, 1); // the night with a hole in it, as big as the picture
  const seen = new Set();
  const pressed = new Set();
  let wears = { look: skin, belt, jacket };
  let art = null;
  let life = null;
  let doors = []; // { slide, line, rod(), draws }
  let view = { width: 1, height: 1, scale: 1, x: 0, y: 0 };
  let rings = [];
  let hearts = [];
  let stopped = false;
  let frame = 0;
  let drawnAt = 0;
  let rest = 0;

  // ---- size and camera ----------------------------------------------------------

  function fit() {
    const ratio = window.devicePixelRatio || 1;
    const width = holder.clientWidth * ratio;
    const height = holder.clientHeight * ratio;
    if (!width || !height) return;
    // The smallest whole number at which the street fills the box.
    const zoom = Math.max(1, Math.ceil(width / WIDTH), Math.ceil(height / HEIGHT));
    view.width = Math.min(WIDTH, Math.ceil(width / zoom));
    view.height = Math.min(HEIGHT, Math.ceil(height / zoom));
    view.scale = zoom / ratio;
    for (const sheet of [canvas, shade]) Object.assign(sheet, { width: view.width, height: view.height });
    Object.assign(canvas.style, { width: `${view.width * view.scale}px`, height: `${view.height * view.scale}px` });
    follow(1);
    draw();
  }

  /** The picture glides after him. */
  function follow(part) {
    const p = life?.me();
    if (!p) return;
    const x = clamp(p.x - view.width / 2, 0, WIDTH - view.width);
    const y = clamp(p.y - 16 - view.height / 2, 0, HEIGHT - view.height);
    view.x += (x - view.x) * part;
    view.y += (y - view.y) * part;
  }

  // ---- small things ----------------------------------------------------------------

  const dot = (x, y, width, height, color) => {
    g.fillStyle = color;
    g.fillRect(Math.round(x), Math.round(y), width, height);
  };
  const thing = (name, x, y) => {
    const { cut: [left, top, width, height] } = PLACES.things[name];
    g.drawImage(art.things, left, top, width, height, Math.round(x), Math.round(y), width, height);
  };

  function steam([x, y], seed) {
    for (let i = 0; i < 4; i += 1) {
      const t = wrap(life.time / 2.6 + i / 4 + seed * 0.37, 1);
      const wide = 2 + Math.round(t * 3);
      const color = `rgba(244, 226, 232, ${(Math.ceil(0.75 * (1 - t) * 4) / 5).toFixed(2)})`;
      const [left, top] = [Math.round(x + Math.sin(t * 6 + seed + i * 2) * 2 - wide / 2), Math.round(y - 2 - t * 19)];
      if (wide < 3) dot(left, top, wide, wide, color);
      else {
        // A puff is round: three bars, so that no cell is painted twice.
        dot(left + 1, top, wide - 2, 1, color);
        dot(left, top + 1, wide, wide - 2, color);
        dot(left + 1, top + wide - 1, wide - 2, 1, color);
      }
    }
  }

  const glows = new Map();
  /** Light in steps, as it is drawn in pixel art. */
  function glow(reach, steps, [red, green, blue]) {
    const key = `${reach} ${steps} ${red}`;
    if (!glows.has(key)) {
      const image = layer(reach * 2 + 1, reach * 2 + 1);
      const c = image.getContext("2d");
      const pixels = c.createImageData(image.width, image.height);
      for (let y = 0; y < image.height; y += 1) {
        for (let x = 0; x < image.width; x += 1) {
          const far = Math.hypot(x - reach, (y - reach) * 1.15) / reach;
          const [, alpha] = steps.find(([edge]) => far < edge) ?? [1, 0];
          pixels.data.set([red, green, blue, alpha * 255], (y * image.width + x) * 4);
        }
      }
      c.putImageData(pixels, 0, 0);
      glows.set(key, image);
    }
    return glows.get(key);
  }
  const LAMP = [[0.3, 0.3], [0.55, 0.18], [0.8, 0.1], [1, 0.05]];
  const CIRCLE = [[0.5, 0.92], [0.68, 0.7], [0.84, 0.42], [1, 0.18]];

  // ---- what moves in the picture ------------------------------------------------------

  /** Every row of the water goes its own way, one cell to and fro. */
  function drawWater() {
    const [left, top, right, bottom] = PLACES.water;
    const [gapLeft, gapRight] = PLACES.gap;
    for (let y = top + 1; y < bottom; y += 1) {
      const sway = Math.round(Math.sin(life.time * 1.7 + y * 1.3) * 1.4);
      if (!sway) continue;
      for (const [x0, x1] of [[left, gapLeft], [gapRight, right]]) g.drawImage(art.ground, x0 + 1, y, x1 - x0 - 2, 1, x0 + 1 + sway, y, x1 - x0 - 2, 1);
    }
  }

  /** Neon that stumbles now and then, each sign in its own time. */
  function drawSigns() {
    NEON.forEach(([name, { at }], i) => {
      const t = wrap(life.time + i * 3.7, 9 + i * 2);
      const isOut = (t < 0.07 || (t > 0.16 && t < 0.24) || (t > 0.3 && t < 0.34)) && i !== 1;
      if (!isOut) thing(name, ...at);
    });
  }

  // ---- the doors ----------------------------------------------------------------------

  function hangDoors() {
    doors = DOORS.map(([name, { box, line, opening, curtain: { thing: cloth, rod, halves } }]) => {
      const { cut: [cutX, cutY, wide, tall], at: [x, y] } = PLACES.things[cloth];
      const image = layer(wide, tall);
      image.getContext("2d").drawImage(art.things, cutX, cutY, wide, tall, 0, 0, wide, tall);
      const rows = Array.from({ length: 13 }, (_, row) => rod + row);
      const draws = createDoor({ box, curtain: { image, at: [x, y + rod], halves, rows }, inside: true, spill: 30, shadow: name === "tea_house" });
      return { slide: life.doors[name], box, line, opening, draws, rod: () => g.drawImage(image, 0, 0, wide, rod, x, y, wide, rod) };
    });
    // In the picture the curtain hangs on the wall itself. The posts go on up where it was.
    const wall = layer(WIDTH, HEIGHT);
    const c = wall.getContext("2d");
    c.drawImage(art.ground, 0, 0);
    for (const { box: [x, y, wide] } of doors) for (const post of [x - 4, x + wide]) c.drawImage(art.ground, post, 214, 4, 15, post, y, 4, 15);
    art = { ...art, ground: wall };
  }

  /** Whoever is in the shop is seen through the door only. */
  function drawWho(p) {
    const door = doors.find(({ line, opening: [left, , right] }) => p.y < line && p.y > line - 20 && p.x > left && p.x < right);
    if (door) door.draws.within(g, () => drawPerson(p));
    else drawPerson(p);
  }

  function drawCat({ name, at: [x, y], eyes, lid }, i) {
    const { cut: [, , width, height] } = PLACES.things[name];
    const [left, top] = [x - (width >> 1), y - height + 1];
    thing(name, left, top);
    if (wrap(life.time + i * 1.9, 4.3) < 0.16) eyes.forEach(([dx, dy, wide, tall]) => dot(left + dx, top + dy, wide, tall, lid));
  }

  function drawSitter() {
    const { cut: [left, top, width, height] } = PLACES.things.sitter;
    const [x, y] = [PLACES.stool[0] - (width >> 1), PLACES.stool[1] - height + 1];
    const waist = 22;
    const sinks = wrap(life.time, 3.4) > 2.2 || wrap(life.time, 11) < 0.4 ? 1 : 0; // he breathes, and he eats
    g.drawImage(art.things, left, top + waist, width, height - waist, x, y + waist, width, height - waist);
    g.drawImage(art.things, left, top, width, waist, x, y + sinks, width, waist);
  }

  function frameOf(p) {
    const face = { front: 0, back: 3, side: 6 }[p.face];
    return face + [1, 0, 2, 0][life.stride(p)];
  }

  function drawPerson(p) {
    const sheet = art.person(p.mine ? { ...wears, mine: true } : { look: p.look });
    const image = p.face === "side" && p.flip ? sheet.left : sheet.right;
    const [x, y] = [Math.round(p.x), Math.round(p.y - p.lift)];
    const [left, top] = [x - FRAME.middle, y - FRAME.foot];
    // The shadow stays on the ground.
    dot(x - 7, Math.round(p.y) - 1, 15, 3, "rgba(16, 8, 40, 0.45)");
    dot(x - 5, Math.round(p.y) + 2, 11, 1, "rgba(16, 8, 40, 0.45)");
    const since = life.time - p.shrugs;
    if (since < life.shrug) drawShrug(image, left, top, since);
    else g.drawImage(image, frameOf(p) * FRAME.width, 0, FRAME.width, FRAME.height, left, top, FRAME.width, FRAME.height);
    if (p.look === "grandma") drawUmbrella(p, x, y);
  }

  /** Both arms go up by two cells and down again. */
  function drawShrug(image, left, top, since) {
    const up = since < 0.12 || since > 0.75 ? 1 : 2;
    const arm = 13;
    const neck = 20;
    const hip = 33;
    g.drawImage(image, 0, 0, FRAME.width, FRAME.height, left, top, FRAME.width, FRAME.height);
    for (const from of [0, FRAME.width - arm]) g.drawImage(image, from, neck, arm, hip - neck, left + from, top + neck - up, arm, hip - neck);
  }

  function drawUmbrella(p, x, y) {
    const side = { front: -5, back: 5, side: p.flip ? -7 : 6 }[p.face];
    const hand = p.face === "back" ? 10 : 13;
    dot(x + side - 1, y - 32, 3, 32 - hand - 2, "#14081c");
    dot(x + side, y - 32, 1, 32 - hand, "#c67a42");
    thing("umbrella", x + Math.round(side / 2) - 14, y - 42);
  }

  const showers = Array.from({ length: 64 }, () => ({ x: Math.random(), y: Math.random(), speed: 0.8 + Math.random() * 0.5 }));
  function drawRain() {
    const tall = view.height + 8;
    for (const { x, y, speed } of showers) {
      const column = view.left + Math.floor(wrap(x * view.width - life.time * 12 * speed - view.left, view.width));
      const row = view.top + Math.floor(wrap(y * tall + life.time * 130 * speed - view.top, tall)) - 4;
      dot(column, row, 1, 4, "rgba(170, 190, 255, 0.34)");
    }
    // Where drops hit the stones.
    showers.slice(0, 22).forEach(({ x, y }, i) => {
      const turn = life.time * 2 + i * 0.37;
      const t = wrap(turn, 1);
      if (t > 0.35) return;
      const [column, row] = [wrap(x * 977 + Math.floor(turn) * 61, WIDTH), wrap(y * 1913 + Math.floor(turn) * 47, HEIGHT)];
      if (life.ground.isFree(column, row)) dot(column - (t < 0.15 ? 0 : 1), row, t < 0.15 ? 1 : 3, 1, "rgba(214, 222, 255, 0.55)");
    });
  }

  /** Where nobody has lit a lamp yet there is only the small circle of light round you. */
  function drawNight() {
    const p = life.me();
    const c = shade.getContext("2d");
    c.globalCompositeOperation = "copy";
    c.drawImage(art.night, view.left, view.top, view.width, view.height, 0, 0, view.width, view.height);
    c.globalCompositeOperation = "destination-out";
    const hole = glow(40, CIRCLE, [0, 0, 0]);
    c.drawImage(hole, Math.round(p.x) - 40 - view.left, Math.round(p.y) - 54 - view.top);
    g.drawImage(shade, view.left, view.top);
  }

  // ---- over everything ---------------------------------------------------------------------

  /** Where it goes on, until you have been there once. */
  function drawArrows() {
    for (const [name, [dx, dy]] of Object.entries(ARROWS)) {
      if (seen.has(name)) continue;
      const [x0, y0, x1, y1] = PLACES.spots[name].tap;
      const nudge = wrap(life.time, 0.9) < 0.45 ? 0 : 2;
      let x = Math.round((x0 + x1) / 2);
      let y = Math.round((y0 + y1) / 2);
      if (name === "market_road") x = x1 - 8 + nudge;
      if (name === "dark_path") x = x0 + 8 - nudge;
      if (name === "dojo_steps") y = y1 + 6 - nudge;
      if (name === "tea_house" || name === "neighbour_door") y = y1 + 7 - nudge;
      if (name === "field_path") y = y1 - 9 + nudge;
      for (const [grow, color] of [[1, INK], [0, GOLD]]) {
        for (let i = 0; i < 4; i += 1) {
          const half = i + grow;
          if (dx) dot(x - i * dx - (grow ? 1 : 0), y - half, grow ? 3 : 1, half * 2 + 1, color);
          else dot(x - half, y - i * dy - (grow ? 1 : 0), half * 2 + 1, grow ? 3 : 1, color);
        }
      }
    }
  }

  /** What he says about a lamp he can not light: three dots. */
  function drawBubble() {
    const p = life.me();
    const since = life.time - p.shrugs;
    if (since > life.shrug) return;
    const [x, y] = [Math.round(p.x) + 9, Math.round(p.y) - FRAME.foot];
    dot(x, y, 13, 7, INK);
    dot(x + 1, y - 1, 11, 9, INK);
    dot(x + 1, y, 11, 7, "#fff4df");
    for (let i = 0; i < 3; i += 1) if (since > i * 0.16) dot(x + 2 + i * 3, y + 3, 2, 2, INK);
  }

  function drawMarks() {
    rings = rings.filter(({ since }) => life.time - since < 0.4);
    for (const { x, y, since } of rings) {
      const t = (life.time - since) / 0.4;
      g.globalAlpha = 1 - t * 0.6;
      for (let k = 0; k < 44; k += 1) dot(x + Math.cos(k / 7) * (4 + t * 9), y + Math.sin(k / 7) * (2 + t * 5), 1, 1, k % 2 ? GOLD : "#fff6d8");
      g.globalAlpha = 1;
    }
    hearts = hearts.filter(({ since }) => life.time - since < 1.2);
    for (const { x, y, since } of hearts) {
      const top = Math.round(y - (life.time - since) * 12);
      [[1, 2, 5, 2], [0, 1, 7, 3]].forEach(([dx, dy, wide, tall]) => dot(x - 4 + dx, top + dy, wide + 1, tall, INK));
      [[0, 0, 3, 1], [4, 0, 3, 1], [0, 1, 7, 2], [1, 3, 5, 1], [2, 4, 3, 1], [3, 5, 1, 1]].forEach(([dx, dy, wide, tall]) => dot(x - 3 + dx, top + dy, wide, tall, "#ff6f91"));
    }
  }

  /** The picture closes round him and opens again. */
  function drawDark() {
    if (life.dark <= 0) return;
    const p = life.me();
    const [x, y] = [Math.round(p.x), Math.round(p.y - 14)];
    const reach = Math.hypot(view.width, view.height) * (1 - life.dark) ** 1.6;
    for (let row = view.top; row < view.top + view.height; row += 1) {
      const half = reach > Math.abs(row - y) ? Math.round(Math.sqrt(reach ** 2 - (row - y) ** 2)) : 0;
      const left = clamp(x - half, view.left, view.left + view.width);
      const right = clamp(x + half, view.left, view.left + view.width);
      dot(view.left, row, left - view.left, 1, NIGHT);
      dot(right, row, view.left + view.width - right, 1, NIGHT);
    }
  }

  function draw() {
    if (!art) return;
    const p = life.me();
    // Rounded against him and not by itself: else he would tremble against the ground.
    view.left = clamp(Math.round(p.x) + Math.round(view.x - p.x), 0, WIDTH - view.width);
    view.top = clamp(Math.round(p.y) + Math.round(view.y - p.y), 0, HEIGHT - view.height);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    g.drawImage(art.ground, view.left, view.top, view.width, view.height, 0, 0, view.width, view.height);
    g.translate(-view.left, -view.top);
    drawWater();
    drawSigns();
    doors.forEach(({ slide, draws }) => {
      draws.back(g, slide);
      draws.light(g, slide);
    });
    PLACES.steam.forEach((at, i) => steam(at, i * 2 + 1));

    // From the back to the front: everything has a line on the ground where it stands.
    [
      ...COVERS.map(([name, { at, foot }]) => [foot, () => thing(name, ...at)]),
      ...doors.flatMap(({ slide, line, draws, rod }) => [
        [line, () => draws.halves(g, slide, life.time)],
        [line + 5, () => { rod(); draws.cloth(g, slide); }],
      ]),
      ...CATS.map((cat, i) => [cat.at[1], () => drawCat(cat, i)]),
      [PLACES.stool[1], drawSitter],
      ...life.people.filter((who) => !who.gone).map((who) => [who.y, () => drawWho(who)]),
    ].sort(([a], [b]) => a - b).forEach(([, paint]) => paint());

    g.globalCompositeOperation = "lighter";
    PLACES.flames.forEach(([x, y], i) => {
      const reach = 24 - (Math.floor(life.time * 6 + i * 2.3) % 5 === 0 ? 1 : 0);
      g.drawImage(glow(reach, LAMP, [255, 150, 50]), x - reach, y - reach);
    });
    g.globalCompositeOperation = "source-over";
    drawNight();
    drawRain();
    drawArrows();
    drawMarks();
    drawBubble();
    drawDark();
  }

  // ---- time ------------------------------------------------------------------------------------

  function advance(seconds) {
    if (!life) return;
    rest += seconds;
    while (rest > STEP - 1e-6) {
      rest -= STEP;
      life.tick(STEP);
      follow(life.dark >= 1 ? 1 : 0.09);
    }
  }

  function loop(ms) {
    if (stopped) return;
    // After a sleep the street goes on where it was, it does not run after the lost time.
    advance(Math.min(0.1, (ms - drawnAt) / 1000));
    drawnAt = ms;
    draw();
    frame = requestAnimationFrame(loop);
  }

  // ---- the finger and the keys ---------------------------------------------------------------------

  function tap(event) {
    if (!art || event.button > 0) return;
    const box = canvas.getBoundingClientRect();
    const x = (event.clientX - box.left) / view.scale + view.left;
    const y = (event.clientY - box.top) / view.scale + view.top;
    rings.push({ x: Math.round(x), y: Math.round(y), since: life.time });
    const far = ([x0, y0, x1, y1]) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1));
    const cat = CATS.find(({ at }) => far([at[0] - 8, at[1] - 16, at[0] + 8, at[1]]) < 3);
    if (cat) {
      life.pet(cat);
      return;
    }
    const isGround = life.ground.isFree(x, y);
    const [near] = Object.entries(PLACES.spots).map(([name, { tap: at }]) => [name, far(at)]).sort(([, a], [, b]) => a - b)
      .filter(([name, away]) => away < (isGround || name === "ramen_stand" ? 0.5 : FINGER / view.scale) && name !== "bridge");
    life.go(near ? near[0] : life.ground.closest(x, y));
  }

  function steer() {
    const [dx, dy] = [...pressed].reduce(([x, y], code) => [x + KEYS[code][0], y + KEYS[code][1]], [0, 0]);
    life?.steer(Math.sign(dx), Math.sign(dy));
  }

  function press(event) {
    if (!KEYS[event.code] || event.target.closest?.("input, textarea, select") || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    pressed.add(event.code);
    steer();
  }

  function hear(event) {
    if (event.type === "leaves") seen.add(event.where);
    if (event.type === "pets") {
      const cat = CATS.find(({ name }) => name === event.where);
      hearts.push({ x: cat.at[0], y: cat.at[1] - 24, since: life.time });
    }
    return onEvent?.(event);
  }

  const { signal } = listeners;
  canvas.style.touchAction = "manipulation";
  canvas.addEventListener("pointerdown", tap, { signal });
  if (keys) {
    window.addEventListener("keydown", press, { signal });
    window.addEventListener("keyup", ({ code }) => { if (pressed.delete(code)) steer(); }, { signal });
    window.addEventListener("blur", () => { pressed.clear(); steer(); }, { signal });
  }

  const observer = new ResizeObserver(fit);
  const ready = loadSprites().then((sprites) => {
    if (stopped) return;
    art = sprites;
    life = createLife(art.mask, hear);
    life.closed = closed;
    hangDoors();
    life.add({ id: "me", look: wears.look, at: PLACES.spots.tea_house.at, mine: true });
    PASSERS.forEach(life.add);
    life.arrive(PLACES.spots[from]?.zone ? from : "tea_house");
    life.tick(STEP);
    observer.observe(holder);
    fit();
    if (clock === "screen") frame = requestAnimationFrame((ms) => { drawnAt = ms; loop(ms); });
  });

  return {
    ready,
    /** What a button calls: go("dojo_steps"), or go([x, y]). False when he can not hear it now. */
    go: (where) => life?.go(where) ?? false,
    /** Another skin, belt or jacket, also in the middle of a step. closed: ["neighbour_door"] takes in the curtain of that shop. */
    set({ closed: shops, ...clothes }) {
      wears = { ...wears, ...clothes };
      if (shops) closed = shops;
      if (shops && life) life.closed = shops;
    },
    /** Moves the clock by hand and draws. */
    advance(seconds) {
      advance(seconds);
      draw();
    },
    /** What there is to see, as plain data. */
    look: () => ({
      time: life.time,
      dark: life.dark,
      skin: wears.look,
      doors: Object.fromEntries(Object.entries(life.doors).map(([name, { open, curtain, lit }]) => [name, { open, curtain, lit }])),
      people: life.people.filter((p) => !p.gone).map((p) => ({
        id: p.id, x: p.x, y: p.y, lift: p.lift, face: p.face, flip: p.flip, walks: p.walks, busy: Boolean(p.busy), idle: !p.does,
        onGround: life.ground.isFree(p.x, p.y),
      })),
    }),
    /** Where a spot is on the page, for a script that taps. */
    pointOf(where) {
      const box = canvas.getBoundingClientRect();
      const at = PLACES.spots[where]?.tap;
      const [x, y] = at ? [(at[0] + at[2]) / 2, (at[1] + at[3]) / 2] : where;
      return [box.left + (x - view.left) * view.scale, box.top + (y - view.top) * view.scale];
    },
    /** A small picture of a head, for a button. */
    face(look) {
      const head = layer(22, 22);
      const sheet = art.person({ look, belt: wears.belt });
      const top = clamp(FRAME.foot - sheet.tall - 1, 0, 20);
      head.getContext("2d").drawImage(sheet.right, FRAME.middle - 11, top, 22, 22, 0, 0, 22, 22);
      return head;
    },
    stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      listeners.abort();
    },
  };
}

export { PLACES, SKINS };
