// src/scene/pixel/outside/outside.js: draws the places outside and lets you walk around in them, from one to the next.
//
// The same manner as the tea room: a small canvas where one unit is one pixel of the art, enlarged by a whole
// number. Who goes where is in life.js, who is there in crowd.js, which place is next to which in map.js, the way
// over the ground in walk.js, and the colours in people.js. What a place looks like is in ../places/.
import { isInYard } from "../../../../shared/rules.js";
import { createDoor } from "../door.js";
import { jacketOf, JACKETS } from "../jackets.js";
import { createBlankets } from "./blanket.js";
import { carriedHeight, createCarry } from "./carry.js";
import { CROWD, HOME, STARGAZERS, STOPS } from "./crowd.js";
import { createFalls } from "./falls.js";
import { createLife } from "./life.js";
import { createSmallMachine } from "./machine.js";
import { WAYS, placeIn, wayTo } from "./map.js";
import { FRAME, HARVEST, ON_HEADS, SKINS, headOf, layer, loadPeople, loadPlace, pileOf } from "./people.js";
import { createSnowed } from "./snowed.js";
import { APART, createTraining } from "./training.js";
import { createUmbrellas } from "./umbrella.js";
import { createWants } from "./wants.js";
import { createWeather, snowOn } from "./weather.js";

const STEP = 1 / 60;
const FINGER = 14; // screen points around the finger in which a place still counts
const INK = "#1c1124";
const GOLD = "#ffd23c";
const NIGHT = "#090b22";
const EYES = [[3, 5, 3, 2], [7, 5, 3, 2]];
const CATS = { step_cat: { eyes: EYES, side: 12 }, wall_cat: { eyes: [[2, 5, 3, 2], [7, 5, 3, 2]] }, exchange_cat: { eyes: EYES, side: 14 } };
const LID = "#2c2636";
const WAIST = 22; // what is above this row of somebody who sits or sells sinks when he breathes
const NEON = ["sign_tea", "sign_music", "sign_bath", "sign_arcade"]; // these stumble now and then
const IN_FRONT_OF_TRAIN = ["lamp_station", "board_station"];
const TRAIN = { near: 105, far: 24, every: 52 }; // cells a second close by and far away, and seconds from one to the next
const DUCKS = 9; // cells behind a door until nothing of what he carries sticks out above it
const TURN = 7; // seconds until the big screen shows something else
const KEYS = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1],
};

const wrap = (value, size) => ((value % size) + size) % size;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const isPlaced = ({ at: [x, y], foot }) => foot > 0 || x !== 0 || y !== 0; // the others have no place of their own

/** What places.js says, sorted by how it is drawn. */
function readPlace(name, week) {
  const place = placeIn(name, week);
  const { things, size: [width, height] } = place;
  const turning = [...(place.screens ?? []), ...(place.fuse ?? []), ...(place.signposts ?? [])];
  const curtains = Object.values(place.doors ?? {}).map(({ curtain }) => curtain.thing);
  const covers = Object.entries(things).filter(([thing, { foot }]) => foot > 0 && !curtains.includes(thing) && !CATS[thing] && !turning.includes(thing) && !thing.startsWith("seller_"));
  const middle = ({ cut: [, , wide, tall], at: [x, y] }) => [x + (wide >> 1), y + tall - 1];
  const [left, top, right, bottom] = place.water ?? [];
  const ways = WAYS[name];
  return {
    ...place, name, width, height, covers, ways,
    signs: Object.entries(things).filter(([thing, box]) => box.foot === 0 && isPlaced(box) && !turning.includes(thing)),
    sellers: Object.entries(things).filter(([thing]) => thing.startsWith("seller_")).map(([thing, { foot, ...box }]) => ({ thing, at: middle(box), foot })),
    cats: Object.entries(CATS).filter(([cat]) => things[cat]).map(([cat, { eyes, side }]) => ({ name: cat, at: place[cat] ?? middle(things[cat]), eyes, side })),
    waters: place.waters ?? (place.gap ? [[left, top, place.gap[0], bottom], [place.gap[1], top, right, bottom]] : [place.water]),
    // Steam that rises out of something one can walk around is in front of it.
    steam: place.steam.map((at) => ({ at, foot: Math.max(0, ...covers.filter(([, { at: [x, y], cut: [, , wide, tall] }]) => at[0] >= x && at[0] < x + wide && at[1] >= y && at[1] < y + tall).map(([, { foot }]) => foot)) })),
    arrows: Object.entries(place.spots).filter(([spot, { zone, quiet }]) => zone && ways[spot] && !quiet).map(([spot, { zone, tap: [x0, y0, x1, y1] }]) => {
      const [x, y] = [Math.round((x0 + x1) / 2), Math.round((y0 + y1) / 2)];
      if (zone[2] <= 10) return { spot, at: [x0 + 8, y], to: [-1, 0] };
      if (zone[0] >= width - 10) return { spot, at: [x1 - 8, y], to: [1, 0] };
      return zone[3] >= height - 10 ? { spot, at: [x, y0 + 7], to: [0, 1] } : { spot, at: [x, y1 + 7], to: [0, -1] };
    }),
  };
}

/**
 * @param canvas  the visible canvas; its parent decides the size
 * @param options { place, from, skin, belt, jacket, head, umbrella, friends, still, onEvent(event), keys, clock }
 *   place, from: where he starts, and the spot he comes out of there, or the point [x, y] where he sits
 *   friends: [{ id, name, belt, skin, place, at, head, umbrella }], the real people who are out there. With `at`, [x, y], they sit there,
 *   and without it they walk around. head: what's piled up on the head of one who sits, by the names in ON_HEADS in people.js.
 *   umbrella: the id of the friend who left one over them
 *   head, umbrella: the same for himself. What's on a head falls off when he gets up, the umbrella comes along
 *   wants, left: what a friend would like from you, by the names in WANTS, and how much of the time is left, 1 to 0
 *   locals: { grandma: { wants, left, glasses } }, the same for the ones who live there. glasses: "hair" or "nose", grandma's
 *   carries: what somebody has on the head while walking, for friends and for himself: ["soup"]
 *   still: nothing moves but him
 *   closed: the shops that are closed, by the names in `doors` in places.js. The curtain hangs in front of the whole door, and the paper is dark
 *   onEvent hears { type, who, where, whom, place }, see README.md. When it answers "leaves" with true, the picture
 *   stays dark, because you show the next screen.
 *   machines: { street: "sold", grove: "full" }, whose drinks machine is empty. It glows low
 *   week: which bamboo it is, any whole number. Without it the date says it. gift: what lies on its flat rock, a name in ON_HEADS
 *   weather: "rain", "snow" or "clear", see shared/weather.js. Without it, it rains. In the snow an umbrella is a blanket
 *   snowed: how white somebody is who sits in the snow, 0 to 1, for friends and for himself. since: or when a friend sat down, in milliseconds
 *   lit: the dark places somebody has lit: ["fields"]. beds: how many are left in the carrot beds there, { bed_1: 4 }
 *   onPull(bed, isBroad) says what comes out there, { what: "carrot", "radish", "mole" or null }, or promises it. Without it chance does
 *   shows: [left, top] for a picture of always this piece of the place, without the arrows and the stargazers, who look like one of the eight.
 *     Otherwise it follows him
 *   clock: "hand" means time only moves through advance(seconds)
 * @returns { ready, enter, go, goTo, pull, meet, act, sit, set, advance, look, pointOf, boxOf, face, stop }, see README.md
 */
export function createOutside(canvas, { place: startsAt = "dojo", from, skin = "student", belt = "white", jacket, head, umbrella, carries, locals = {}, friends = [], still = false, closed = [], onEvent, keys = true, clock = "screen", week, gift, lit = [], beds = {}, machines = {}, onPull, weather: sky = "rain", snowed: white, shows } = {}) {
  const g = canvas.getContext("2d");
  const holder = canvas.parentElement;
  const listeners = new AbortController();
  const shade = layer(1, 1); // the night with a hole in it, as big as the picture
  const used = new Set(); // the ways he has been, so their arrows are gone
  const pressed = new Set();
  const names = new Map(); // what floats over the heads of real people
  let wears = { look: skin, belt, jacket };
  const fits = (names) => names?.filter((name) => Object.hasOwn(ON_HEADS, name)); // not everything from a drinks machine has a picture for a head
  let gifts = { head, umbrella, carries: fits(carries), snowed: white }; // what friends left with him
  let real = friends;
  let living = locals;
  let lies = gift;
  let shines = lit;
  let grow = beds;
  const soil = new Map(); // which carrots are still in the ground, also while he's elsewhere
  let people = null;
  let place = null;
  let art = null;
  let life = null;
  let doors = []; // { slide, box, line, opening, draws, rod() }
  let machine = null; // the drinks machine, where there is one
  let own = {}; // what only this place has, see places/grove/alive.js
  let view = { width: 1, height: 1, scale: 1, x: 0, y: 0, left: 0, top: 0 };
  let rings = [];
  let hearts = [];
  let goal = null; // { place, spot } he walks to, through as many places as it takes
  let isTurned = false; // the signpost
  let isBroken = false; // the vase
  let entering = 0;
  let stopped = false;
  let frame = 0;
  let drawnAt = 0;
  let rest = 0;

  /** For everything that moves by itself. */
  const now = () => (still ? 1 : life.time);

  // ---- size and camera ----------------------------------------------------------

  function fit() {
    const ratio = window.devicePixelRatio || 1;
    const width = holder.clientWidth * ratio;
    const height = holder.clientHeight * ratio;
    if (!width || !height) return;
    // The smallest whole number at which the place fills the box.
    const zoom = Math.max(1, Math.ceil(width / place.width), Math.ceil(height / place.height));
    view.width = Math.min(place.width, Math.ceil(width / zoom));
    view.height = Math.min(place.height, Math.ceil(height / zoom));
    view.scale = zoom / ratio;
    for (const sheet of [canvas, shade]) Object.assign(sheet, { width: view.width, height: view.height });
    Object.assign(canvas.style, { width: `${view.width * view.scale}px`, height: `${view.height * view.scale}px` });
    follow(1);
    draw();
  }

  /** The picture glides after him. */
  function follow(part) {
    if (shows) [view.x, view.y] = shows;
    const p = life?.me();
    if (!p || shows) return;
    const x = clamp(p.x - view.width / 2, 0, place.width - view.width);
    const y = clamp(p.y - 16 - view.height / 2, 0, place.height - view.height);
    view.x += (x - view.x) * part;
    view.y += (y - view.y) * part;
  }

  // ---- small things ----------------------------------------------------------------

  const dot = (x, y, width, height, color) => {
    g.fillStyle = color;
    g.fillRect(Math.round(x), Math.round(y), width, height);
  };
  const thing = (name, x, y) => {
    const { cut: [left, top, width, height] } = place.things[name];
    g.drawImage(art.things, left, top, width, height, Math.round(x), Math.round(y), width, height);
  };

  const umbrellas = createUmbrellas({ g, dot, still });
  const weather = createWeather({ g, dot, still, kind: sky });
  const snowed = createSnowed({ g, dot, still });
  const training = createTraining({ g, still });
  const blankets = createBlankets({ g, dot, still });
  const wishes = createWants({ g, dot, still });
  const askAll = () => wishes.ask({ ...Object.fromEntries(real.map(({ id, wants, left }) => [id, { wants, left }])), ...living });

  function steam([x, y], seed) {
    for (let i = 0; i < 4; i += 1) {
      const t = wrap(now() / 2.6 + i / 4 + seed * 0.37, 1);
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

  const carry = createCarry({ g, dot, steam });
  const falls = createFalls({ g, dot, steam, still });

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
    for (const [x0, top, x1, bottom] of place.waters) {
      for (let y = top + 1; y < bottom; y += 1) {
        const sway = Math.round(Math.sin(now() * 1.7 + y * 1.3) * 1.4);
        if (sway) g.drawImage(art.ground, x0 + 1, y, x1 - x0 - 2, 1, x0 + 1 + sway, y, x1 - x0 - 2, 1);
      }
    }
  }

  /** What hangs on the walls. Neon stumbles now and then, each sign in its own time. */
  function drawSigns() {
    place.signs.forEach(([name, { at }], i) => {
      const t = wrap(now() + i * 3.7, 9 + i * 2);
      const isOut = NEON.includes(name) && (t < 0.07 || (t > 0.16 && t < 0.24) || (t > 0.3 && t < 0.34));
      if (!isOut) thing(name, ...at);
    });
    // The fuse only burns while the exchange is open, and it isn't open yet.
    if (place.screens) {
      const name = place.screens[Math.floor(now() / TURN) % place.screens.length];
      thing(name, ...place.things[name].at);
    }
  }

  function hangDoors() {
    doors = Object.entries(place.doors ?? {}).map(([name, { box, line, opening, shadow, curtain: { thing: cloth, rod, loops = [], tones } }]) => {
      const { cut: [cutX, cutY, wide, tall], at: [x, y] } = place.things[cloth];
      const image = layer(wide, tall);
      const c = image.getContext("2d", { willReadFrequently: true });
      c.drawImage(art.things, cutX, cutY, wide, tall, 0, 0, wide, tall);
      const colors = tones.map((tone) => (Array.isArray(tone) ? `rgb(${c.getImageData(...tone, 1, 1).data.slice(0, 3)})` : tone));
      for (const loop of loops) c.drawImage(image, loop + 1, rod - 1, 1, 1, loop, rod - 1, 1, 1);
      const draws = createDoor({ box, curtain: { tones: colors, over: 2 }, inside: true, spill: 30, shadow });
      return { slide: life.doors[name], box, line, opening, draws, rod: () => g.drawImage(image, 0, 0, wide, rod, x, y, wide, rod) };
    });
  }

  function drawDoorways() {
    for (const { slide, box: [x, y, wide], draws } of doors) {
      // In the picture a short curtain hangs on the wall itself. The posts go on up where it was, and below the rod it is dark.
      g.fillStyle = "#070315";
      g.fillRect(x - 2, y - 1, wide + 4, 1);
      for (const post of [x - 4, x + wide]) g.drawImage(art.ground, post, y + 15, 4, 15, post, y, 4, 15);
      draws.back(g, slide);
      draws.light(g, slide);
    }
  }

  /** Whoever is in the shop is seen through the door only, and so is what he carries. */
  function drawWho(p, paint = () => drawPerson(p)) {
    const door = doors.find(({ line, opening: [left, , right] }) => p.y < line && p.y > line - 20 && p.x > left && p.x < right);
    if (door) door.draws.within(g, paint);
    else paint();
    // A whole tower doesn't fit through: what's above the door is gone row by row, as if he ducked.
    const over = door && p.carries?.length > 2 ? 1 - (door.line - p.y) / DUCKS : 0;
    if (over <= 0) return;
    const [x, y, wide] = door.box;
    const rows = Math.round((carriedHeight({ ...p, look: lookOf(p) }) - 30) * over);
    g.save();
    g.beginPath();
    g.rect(x - 20, y - rows, wide + 40, rows);
    g.clip();
    paint();
    g.restore();
  }

  /** From 0 to 1 on the last steps to a door, where an umbrella has to be folded. */
  function doorwayOf(p) {
    const door = doors.find(({ line, opening: [left, , right] }) => p.y < line + 16 && p.y > line - 20 && p.x > left && p.x < right);
    return door ? clamp((door.line + 16 - p.y) / 11, 0, 1) : 0;
  }

  /** The last train. Far below it is only a row of lit windows, drawn right after the ground. */
  function drawTrain() {
    const { y, enter, leave, clip } = place.track;
    const way = leave - enter;
    const t = wrap(now() + TRAIN.every - 9, TRAIN.every) * (clip ? TRAIN.far : TRAIN.near);
    if (t > Math.abs(way)) return;
    g.save();
    if (clip) {
      g.beginPath();
      g.rect(clip[0], clip[1], clip[2] - clip[0], clip[3] - clip[1]);
      g.clip();
    }
    thing("train", enter + Math.sign(way) * t, y);
    g.restore();
    IN_FRONT_OF_TRAIN.filter((name) => place.things[name]).forEach((name) => thing(name, ...place.things[name].at));
  }

  function drawCat({ name, at: [x, y], eyes }, i) {
    const { cut: [, , width, height] } = place.things[name];
    const [left, top] = [x - (width >> 1), y - height + 1];
    thing(name, left, top);
    if (wrap(now() + i * 1.9, 4.3) < 0.16) eyes.forEach(([dx, dy, wide, tall]) => dot(left + dx, top + dy, wide, tall, LID));
  }

  /** Somebody who sits or stands behind a counter: he breathes. */
  function drawSitter(name, [middle, foot], seed) {
    const { cut: [left, top, width, height] } = place.things[name];
    const [x, y] = [middle - (width >> 1), foot - height + 1];
    const sinks = wrap(now() + seed * 1.3, 3.4) > 2.2 ? 1 : 0;
    g.drawImage(art.things, left, top + WAIST, width, height - WAIST, x, y + WAIST, width, height - WAIST);
    g.drawImage(art.things, left, top, width, WAIST, x, y + sinks, width, WAIST);
  }

  function frameOf(p) {
    const face = { front: 0, back: 3, side: 6 }[p.face];
    return face + [1, 0, 2, 0][life.stride(p)];
  }

  const picturesOf = (name) => placeIn(name, week).paint?.() ?? loadPlace(name);

  const lookOf = (p) => (p.mine ? wears.look : p.look);
  const sheetOf = (p) => people.person(p.mine ? { ...wears, mine: true } : p);

  /** Left alone in front of the dojo, with nothing on his head. Under an umbrella there's no room for a sword. */
  const isTraining = (p) => Boolean(p.sits && (p.mine || p.name) && isInYard({ place: place.name, x: p.x, y: p.y }))
    && training.isReady(asHeIs(p), Boolean(p.umbrella) && weather.kind !== "clear");
  const asHeIs = (p) => (p.mine ? { ...p, ...wears } : p);

  /** Somebody who is always out here. Friends and you shake it off, and grandma has her parasol. */
  const isNeighbour = (p) => !p.mine && !p.name && !p.settles && p.look !== "grandma";

  function drawPerson(p) {
    const sheet = sheetOf(p);
    const image = p.face === "side" && p.flip ? sheet.left : sheet.right;
    const [x, y] = [Math.round(p.x) + snowed.shakes(p), Math.round(p.y - p.lift)];
    const [left, top] = [x - FRAME.middle, y - FRAME.foot];
    // The shadow stays on the ground.
    const trains = isTraining(p);
    const wide = trains ? 13 : 7; // he stands with his feet apart
    dot(x - wide, Math.round(p.y) - 1, wide * 2 + 1, 3, "rgba(16, 8, 40, 0.45)");
    dot(x - wide + 2, Math.round(p.y) + 2, wide * 2 - 3, 1, "rgba(16, 8, 40, 0.45)");
    const since = life.time - p.shrugs;
    const kicks = life.time - (p.kicks ?? -9);
    if (trains && life.time - (p.greets ?? -9) < 2.2) g.drawImage(sheet.right, 0, 0, FRAME.width, FRAME.height, left, top, FRAME.width, FRAME.height); // somebody has come to see him
    else if (trains) training.draw(asHeIs(p), x, y, now());
    else if (p.sits) drawSeated(sheet, p, left, top);
    else {
      const at = since < life.shrug ? 0 : frameOf(p);
      const head = (rows) => g.drawImage(image, at * FRAME.width, 0, FRAME.width, rows, left, top, FRAME.width, rows);
      blankets.drawCape(p, at, [left, top], true, head);
      if (since < life.shrug) drawShrug(image, left, top, since);
      else if (kicks < 0.42) g.drawImage(image, (kicks < 0.34 ? 4 : 3) * FRAME.width, 0, FRAME.width, FRAME.height, left, top - (kicks > 0.1 && kicks < 0.3 ? 2 : 1), FRAME.width, FRAME.height);
      else g.drawImage(image, at * FRAME.width, 0, FRAME.width, FRAME.height, left, top, FRAME.width, FRAME.height);
      if (weather.white && isNeighbour(p)) snowed.drawDust(p, image, at, [left, top], weather.white);
      blankets.drawCape(p, at, [left, top], false, head);
      carry.draw(p, lookOf(p), at, image, image === sheet.left, [left, top], people.heads, p.walks);
      if (living[p.id]?.glasses) carry.drawGlasses(living[p.id].glasses, at, image === sheet.left, [left, top], people.glasses, now());
    }
    if (weather.white > 0.5 && !trains) snowed.drawBreath(p, sheet, lookOf(p));
    if (p.look === "grandma" && place.things.umbrella) drawUmbrella(p, x, y);
  }

  /**
   * Cross-legged and quiet: only the chest goes up and down, everybody's in their own time. Whoever has company looks up.
   * p.head is what lies on the head, from the bottom to the top, by the names in ON_HEADS.
   */
  function drawSeated(sheet, p, left, top) {
    const { right, sit: { top: crown, middle, waist, ears } } = sheet;
    const breath = (seconds) => (wrap(now() + p.x, seconds) > seconds * 0.55 ? 1 : 0);
    const sinks = breath(5.4);
    const from = (life.time - (p.greets ?? -9) < 2.2 || life.time - (p.wakes ?? -9) < 1 || umbrellas.isNew(p) || blankets.isNew(p) || p.looksUp ? 10 : 9) * FRAME.width;
    g.drawImage(right, from, 0, FRAME.width, FRAME.height, left, top, FRAME.width, FRAME.height);
    if (sinks) {
      snowed.drawBehind(p, sheet, from / FRAME.width, [left, top]);
      g.drawImage(right, from, 0, FRAME.width, waist, left, top + 1, FRAME.width, waist);
    }
    snowed.drawOn(p, sheet, from / FRAME.width, [left, top], sinks);
    const head = (rows) => {
      g.drawImage(right, from, 0, FRAME.width, rows - sinks, left, top + sinks, FRAME.width, rows - sinks);
      snowed.drawOn(p, sheet, from / FRAME.width, [left, top], sinks, rows);
    };
    blankets.drawOn(p, { left, top, head });
    const isSnowman = snowed.isSnowman(p);
    const inFront = ears && (() => {
      g.drawImage(right, from, 0, FRAME.width, crown, left, top + sinks, FRAME.width, crown);
      snowed.drawOnEars(p, sheet, from / FRAME.width, [left, top], crown);
    });
    falls.drawOn(p, { left, top, crown, middle, sinks: isSnowman ? 0 : sinks, breath, ears: inFront, powder: (...thing) => snowed.powder(p, people.heads, ...thing) });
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
      const column = view.left + Math.floor(wrap(x * view.width - now() * 12 * speed - view.left, view.width));
      const row = view.top + Math.floor(wrap(y * tall + now() * 130 * speed - view.top, tall)) - 4;
      if (!weather.falls("rain", now() - (row - view.top + 4) / (130 * speed))) continue;
      const [top, long] = umbrellas.dropAt(column, row, 4);
      dot(column, top, 1, long, "rgba(170, 190, 255, 0.34)");
    }
    // Where drops hit the stones.
    showers.slice(0, 22).forEach(({ x, y }, i) => {
      const turn = now() * 2 + i * 0.37;
      const t = wrap(turn, 1);
      if (t > 0.35 || !weather.falls("rain", now() - t / 2)) return;
      const [column, row] = [wrap(x * 977 + Math.floor(turn) * 61, place.width), wrap(y * 1913 + Math.floor(turn) * 47, place.height)];
      if (life.ground.isFree(column, row) && !umbrellas.isDry(column, row)) dot(column - (t < 0.15 ? 0 : 1), row, t < 0.15 ? 1 : 3, 1, "rgba(214, 222, 255, 0.55)");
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
    if (shows) return;
    const nudge = wrap(now(), 0.9) < 0.45 ? 0 : 2;
    for (const { spot, at, to: [dx, dy] } of place.arrows) {
      if (used.has(`${place.name} ${spot}`)) continue;
      const [x, y] = [at[0] + dx * nudge, at[1] + dy * nudge];
      for (const [grow, color] of [[1, INK], [0, GOLD]]) {
        for (let i = 0; i < 4; i += 1) {
          const half = i + grow;
          if (dx) dot(x - i * dx - (grow ? 1 : 0), y - half, grow ? 3 : 1, half * 2 + 1, color);
          else dot(x - half, y - i * dy - (grow ? 1 : 0), half * 2 + 1, grow ? 3 : 1, color);
        }
      }
    }
  }

  function bubble(p) {
    const high = umbrellas.has(p) ? 25 : FRAME.foot; // under the umbrella, not on it
    const [x, y] = [Math.round(p.x) + 9, Math.round(p.y - p.lift) - high];
    dot(x, y, 13, 7, INK);
    dot(x + 1, y - 1, 11, 9, INK);
    dot(x + 1, y, 11, 7, "#fff4df");
    return [x, y];
  }

  /** What he says about the dark: three dots. What somebody says you walked up to: a smile. */
  function drawBubbles() {
    for (const p of life.people) {
      const since = life.time - p.shrugs;
      if (since < life.shrug) {
        const [x, y] = bubble(p);
        for (let i = 0; i < 3; i += 1) if (since > i * 0.16) dot(x + 2 + i * 3, y + 3, 2, 2, INK);
      } else if (life.time - (p.greets ?? -9) < 2.2 && !wishes.has(p)) {
        const [x, y] = bubble(p);
        [[3, 2, 1, 2], [9, 2, 1, 2], [3, 5, 1, 1], [9, 5, 1, 1], [4, 6, 5, 1]].forEach(([dx, dy, wide, tall]) => dot(x + dx, y + dy - 1, wide, tall, INK));
      }
    }
  }

  function drawWants() {
    for (const p of life.people) {
      const crown = p.sits || p.carries?.length || p.umbrella || p.look === "grandma" ? heightOf(p) : sheetOf(p).tall;
      if (!p.gone) wishes.draw(p, Math.round(p.y - p.lift), crown, [view.left, view.top, view.left + view.width], people.wants);
    }
  }

  /** How far somebody's highest cell is over their feet, with everything that's piled up there. */
  function heightOf(p) {
    if (!p.sits) return Math.max(FRAME.foot + 1, carriedHeight({ ...p, look: lookOf(p) }), umbrellas.heightOf(p));
    if (isTraining(p)) return Math.max(training.TALL, umbrellas.heightOf(p));
    const { top, tall } = sheetOf(p).sit;
    const pile = pileOf(p);
    const height = pile.length ? pile.reduce((sum, name) => sum + ON_HEADS[name].rests, FRAME.foot - top + 4) : tall;
    return Math.max(height, umbrellas.heightOf(p));
  }

  /** Names are real text over the canvas, as in the tea room: people are called what they like, in any script. */
  function drawNames() {
    const seen = new Set();
    for (const p of life.people) {
      if (!p.name || p.gone || life.dark > 0.5) continue;
      seen.add(p.id);
      let label = names.get(p.id);
      if (!label) {
        label = Object.assign(document.createElement("span"), { className: "tea-name" });
        names.set(p.id, label);
        holder.append(label);
      }
      if (label.textContent !== p.name) label.textContent = p.name;
      const [nameX, nameY] = own.nameAt?.(p) ?? [p.x, Math.round(p.y - p.lift) - heightOf(p) - wishes.heightOf(p)];
      const [x, y] = [(Math.round(nameX) - view.left) * view.scale, (Math.round(nameY) - 2 - view.top) * view.scale];
      label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    }
    for (const [id, label] of names) {
      if (seen.has(id)) continue;
      label.remove();
      names.delete(id);
    }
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
    if (!life) return;
    const p = life.me();
    // Rounded against him and not by itself: else he would tremble against the ground.
    view.left = clamp(Math.round(p.x) + Math.round(view.x - p.x), 0, place.width - view.width);
    view.top = clamp(Math.round(p.y) + Math.round(view.y - p.y), 0, place.height - view.height);
    weather.update(life.time);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    g.drawImage(art.ground, view.left, view.top, view.width, view.height, 0, 0, view.width, view.height);
    g.translate(-view.left, -view.top);
    if (place.track?.clip) drawTrain();
    drawWater();
    weather.drawMoon(place.waters.filter(Boolean), (x) => place.gap && x > place.gap[0] - 2 && x < place.gap[1] + 2);
    drawSigns();
    drawDoorways();
    machine?.drawOnGround();
    wishes.update(life);
    falls.update(life, people, sheetOf, place.width);
    const isOpen = !own.isDry || Boolean(own.snows); // to the snow
    const hides = (who) => Boolean(own.hides?.(who));
    umbrellas.update(life, people, { sheetOf, lookOf, doorwayOf, hides: (who) => weather.kind !== "rain" || hides(who) });
    blankets.update(life, people, { kind: weather.kind, lookOf, doorwayOf, hides, paws: snowed.press });
    snowed.update(life, { snows: weather.kind === "snow" && isOpen, white: weather.white, isCovered: (p) => blankets.isCovered(p) || isTraining(p) }); // whoever moves doesn't get white
    snowed.drawPrints(weather.white);
    umbrellas.drawShadows();

    // From the back to the front: everything has a line on the ground where it stands.
    const signpost = place.signposts?.[isTurned ? 1 : 0];
    [
      ...place.covers.filter(([name]) => !(isBroken && name === "vase")).map(([name, { at, foot }]) => [foot, () => (name === "drinks_machine" ? machine.draw() : thing(name, ...at))]),
      ...(signpost ? [[place.things[signpost].foot, () => thing(signpost, ...place.things[signpost].at)]] : []),
      ...(isBroken ? [[place.shards[1], () => thing("vase_broken", ...place.shards)]] : []),
      ...place.steam.map(({ at, foot }, i) => [foot + 0.1, () => steam(at, i * 2 + 1)]),
      ...place.cats.map((cat, i) => [cat.at[1], () => drawCat(cat, i)]),
      ...(place.stool ? [[place.stool[1], () => drawSitter("sitter", place.stool, 0)]] : []),
      ...place.sellers.map(({ thing: name, at, foot }, i) => [foot, () => drawSitter(name, at, i + 1)]),
      ...doors.flatMap(({ slide, line, draws, rod }) => [
        [line, () => draws.halves(g, slide, now())],
        [line + 0.5, () => draws.cloth(g, slide, now())], // the cat on the step sits in front of it
        [line + 5, rod],
      ]),
      ...life.people.filter((who) => !who.gone && !own.hides?.(who)).map((who) => [who.y, () => drawWho(who)]),
      ...umbrellas.parts().map(([foot, paint, who]) => [foot, () => drawWho(who, paint)]),
      ...falls.parts(),
      ...blankets.parts(),
      ...(own.things?.() ?? []),
    ].sort(([a], [b]) => a - b).forEach(([, paint]) => paint());

    g.globalCompositeOperation = "lighter";
    place.flames.forEach(([x, y], i) => {
      const reach = 24 - (Math.floor(now() * 6 + i * 2.3) % 5 === 0 ? 1 : 0);
      g.drawImage(glow(reach, LAMP, [255, 150, 50]), x - reach, y - reach);
    });
    machine?.drawGlow();
    g.globalCompositeOperation = "source-over";
    (own.night ?? drawNight)();
    if (place.track && !place.track.clip) {
      drawTrain();
      // Whoever stands at the top of the steps is closer to us than the train.
      const bottom = place.track.y + place.things.train.cut[3];
      const inFront = life.people.filter((who) => !who.gone && who.y - Math.max(FRAME.foot, umbrellas.heightOf(who)) < bottom);
      [...umbrellas.parts(bottom), ...falls.parts(bottom), ...inFront.map((who) => [who.y, () => drawPerson(who)])].sort(([a], [b]) => a - b).forEach(([, paint]) => paint());
    }
    snowed.drawClumps();
    if (!still && !own.isDry) drawRain();
    if (!still && isOpen) weather.drawFlakes(view);
    drawArrows();
    drawMarks();
    drawBubbles();
    drawWants();
    drawDark();
    drawNames();
  }

  // ---- time ------------------------------------------------------------------------------------

  function advance(seconds) {
    if (!life) return;
    rest += seconds;
    while (rest > STEP - 1e-6) {
      rest -= STEP;
      life.tick(STEP);
      own.tick?.(STEP);
      machine?.tick(STEP);
      follow(still || life.dark >= 1 ? 1 : 0.09);
    }
  }

  function loop(ms) {
    if (stopped) return;
    // After a sleep the world goes on where it was, it does not run after the lost time.
    advance(Math.min(0.1, (ms - drawnAt) / 1000));
    drawnAt = ms;
    draw();
    frame = requestAnimationFrame(loop);
  }

  // ---- from place to place --------------------------------------------------------------------------

  /** The real people first, each in a place somebody keeps free for them, then everybody who is always there. */
  function gather() {
    const wearing = (friend) => ({ id: friend.id, name: friend.name, look: Object.hasOwn(SKINS, friend.skin ?? "") ? friend.skin : "student", belt: friend.belt, jacket: JACKETS[jacketOf(friend.id)], head: friend.head, umbrella: friend.umbrella, carries: friend.carries, snowed: friend.snowed, since: friend.since });
    const inPlace = real.filter((friend) => friend.place === place.name);
    const here = inPlace.filter((friend) => !friend.at);
    const you = life.me();
    const free = (stops) => {
      const open = stops.filter((name) => !life.people.some((p) => p.stop === name) && Math.hypot(STOPS[place.name][name][0] - you.x, STOPS[place.name][name][1] - you.y) > 30);
      return open[Math.floor(Math.random() * open.length)] ?? stops[0];
    };
    // Each where they sat down, but nobody on top of anybody. Whoever has a seat keeps it.
    const sitting = [];
    for (const friend of inPlace.filter(({ at }) => at)) {
      const [x, y] = friend.at;
      const apart = isInYard({ place: place.name, x, y }) ? APART : 24;
      const before = life.people.find((p) => p.id === friend.id && p.sits && p.wants === `${x} ${y}`);
      const isFree = ([toX, toY]) => life.ground.isFree(toX, toY)
        && ![...sitting.map(({ at }) => at), [you.x, you.y]].some((at) => Math.hypot(at[0] - toX, (at[1] - toY) * 1.5) < apart);
      const at = before ? [before.x, before.y]
        : [0, 26, 52, 78].flatMap((far) => [[x + far, y], [x - far, y], [x, y + far * 0.6], [x, y - far * 0.6]]).find(isFree) ?? life.ground.closest(x, y);
      sitting.push({ ...wearing(friend), sits: true, at, wants: `${x} ${y}` });
    }
    const slots = CROWD[place.name].filter((slot) => slot.friend);
    const wanted = [
      ...sitting,
      ...slots.map((slot, i) => here[i] && { ...slot, ...wearing(here[i]) }),
      ...CROWD[place.name].filter((slot) => !slot.friend && !still),
    ].filter(Boolean);
    // Whoever got up or sat down since the last time starts anew. Who gets up does so where he sat.
    const sat = new Map(life.people.filter((p) => p.sits && !p.mine).map((p) => [p.id, p]));
    for (const { id, mine, sits, settles } of life.people) if (!mine && !settles && !wanted.some((p) => p.id === id && Boolean(p.sits) === Boolean(sits))) life.remove(id);
    for (const one of wanted) {
      const there = life.people.find((p) => p.id === one.id);
      if (there) Object.assign(there, { name: one.name, look: one.look, belt: one.belt, head: one.head, umbrella: one.umbrella, carries: one.carries, snowed: one.snowed, since: one.since, ...(one.sits && { x: one.at[0], y: one.at[1], wants: one.wants }) });
      else if (one.sits) life.add(one);
      else {
        const stop = free(one.stops);
        const [x, y, face] = STOPS[place.name][stop];
        const seat = sat.get(one.id);
        life.add({ ...one, at: seat ? [seat.x, seat.y] : [x, y], face, stop: seat ? null : stop, ...(still && { stops: undefined }) });
      }
    }
  }

  /** In a clear night more people sit around. `walk`: somebody is watching, so they come from the edge and go back there. */
  function stargaze(walk) {
    const edge = place.spots[HOME[place.name]]?.at;
    if (still || shows || !edge) return;
    if (weather.kind !== "clear") {
      life.sendHome(edge);
      return;
    }
    for (const { at, ...one } of STARGAZERS[place.name] ?? []) {
      const isTaken = life.people.some((p) => p.id === one.id || Math.hypot(p.x - at[0], (p.y - at[1]) * 1.5) < 24);
      if (!isTaken) life.add({ ...one, settles: true, ...(walk ? { at: edge, settlesAt: at } : { at, sits: true }) });
    }
  }

  /** Another weather, while somebody watches. */
  function changeTo(kind) {
    weather.set(kind);
    if (!life) return;
    stargaze(true);
    if (kind !== "snow") return;
    const here = place;
    snowOn(place.name, placeIn(place.name, week)).then((snow) => weather.cover(here, snow));
  }

  /** Shows another place, where he comes in at this spot, or sits at this point. */
  async function enter(name, spot) {
    entering += 1;
    const turn = entering;
    const [someone, pictures, snow] = await Promise.all([loadPeople(), picturesOf(name), weather.kind === "snow" && snowOn(name, placeIn(name, week))]);
    if (stopped || turn !== entering) return false;
    const isFirst = !life;
    people = someone;
    art = { ...pictures }; // the weather lays its snow on it
    place = readPlace(name, week);
    [rings, hearts, rest] = [[], [], 0];
    isTurned = Boolean(place.signposts) && Math.random() < 0.3;
    isBroken = Boolean(place.shards) && Math.random() < 0.12;
    const sitsAt = Array.isArray(spot);
    const door = place.spots[spot]?.zone ? spot : Object.keys(place.ways)[0];
    life = createLife({ place, ways: place.ways, mask: art.mask, stops: STOPS[name], closedShops: closed, asks: (id) => Boolean(living[id]?.wants) }, hear);
    hangDoors();
    weather.enter(place, art, snow);
    machine = place.things.drinks_machine ? createSmallMachine({ g, dot, thing, glow, now, place }, () => machines[name] === "sold") : null;
    own = place.brings?.({ machine, g, place, art, life, view, people, sheetOf, dot, now, hear, still, weather, gift: () => lies, soil, beds: () => grow, isLit: () => shines.includes(name), wears: () => wears, give, goOn, onPull, asks: (id) => living[id]?.wants, thanks }) ?? {};
    life.add({ id: "me", at: sitsAt ? life.ground.closest(...spot) : place.spots[door].at, mine: true, ...gifts });
    gather();
    if (!sitsAt) {
      used.add(`${name} ${door}`);
      life.arrive(door);
    }
    stargaze(false);
    life.tick(STEP);
    steer();
    fit();
    // What is next to it, so that the next door opens without waiting. What paints itself does that once he's there, while it's dark.
    for (const way of Object.values(place.ways)) if (Array.isArray(way) && !placeIn(way[0], week).paint) picturesOf(way[0]).catch(() => {});
    const [x, y] = sitsAt ? [life.me().x, life.me().y] : place.spots[door].out; // in front of the door, not in it
    hear({ type: "enters", who: "me", where: sitsAt ? undefined : door, at: [Math.round(x), Math.round(y)] });
    if (sitsAt) {
      life.me().fell = undefined; // he sat here all along, so what friends put on his head is still there
      life.sit();
    }
    if (isFirst) {
      observer.observe(holder);
      if (clock === "screen") frame = requestAnimationFrame((ms) => { drawnAt = ms; loop(ms); });
    }
    return true;
  }

  /** What he carries on his head from now on. */
  function give(next) {
    gifts = { ...gifts, carries: next };
    Object.assign(life.me(), gifts);
  }

  /** The heart over somebody who lives there. */
  function thanks(id) {
    living = { ...living, [id]: { wants: "heart" } };
    askAll();
  }

  /** What he pulled out of the ground lies loose: once he sits it belongs to the pile that falls when he gets up. */
  function loosen(type) {
    const loose = (gifts.carries ?? []).filter((name) => HARVEST.includes(name));
    if (type === "sits" && loose.length) {
      gifts = { ...gifts, carries: gifts.carries.filter((name) => !HARVEST.includes(name)), head: [...loose, ...headOf(life.me())] };
    } else if (type === "stands" && gifts.head?.some((name) => HARVEST.includes(name))) {
      gifts = { ...gifts, head: gifts.head.filter((name) => !HARVEST.includes(name)) };
    } else return;
    Object.assign(life.me(), gifts);
  }

  /** The next part of a longer way. */
  function goOn() {
    if (!goal) return;
    const { place: to, spot } = goal;
    if (to === place.name) goal = null;
    life.go(to === place.name ? spot : wayTo(place.name, to));
  }

  // ---- the finger and the keys ---------------------------------------------------------------------

  function tap(event) {
    if (!life || event.button > 0 || own.isBusy) return;
    goal = null;
    const box = canvas.getBoundingClientRect();
    const x = (event.clientX - box.left) / view.scale + view.left;
    const y = (event.clientY - box.top) / view.scale + view.top;
    rings.push({ x: Math.round(x), y: Math.round(y), since: life.time });
    hear({ type: "starts", who: "me" });
    const far = ([x0, y0, x1, y1]) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1));
    const wants = (p) => Boolean(living[p.id]?.wants);
    const person = life.people.filter((p) => !p.mine && !p.gone && !place.spots[p.id])
      .map((p) => ({ id: p.id, away: far([p.x - 9, p.y - (p.name ? 56 : 38) - wishes.heightOf(p), p.x + 9, p.y]), room: wants(p) ? FINGER / view.scale : 1 })) // the name counts, too, and the picture over the head
      .filter(({ away, room }) => away < room).sort((a, b) => a.away - b.away)[0];
    const cat = place.cats.find(({ at }) => far([at[0] - 8, at[1] - 16, at[0] + 8, at[1]]) < 3);
    if (cat) {
      life.pet(cat);
      return;
    }
    // Somebody who wants something may be running around, so near enough will do. Unless it was meant for something else.
    const isMeant = ([x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
    if (person && (person.away < 1 || !Object.values(place.spots).some(({ tap: at }) => isMeant(at)))) {
      life.meet(person.id);
      return;
    }
    const instead = own.aim?.(x, y);
    if (instead) {
      life.go(instead);
      return;
    }
    const isGround = life.ground.isFree(x, y);
    const [near] = Object.entries(place.spots).map(([name, { tap: at }]) => [name, far(at)]).sort(([, a], [, b]) => a - b)
      .filter(([name, away]) => away < (isGround || name === "ramen_stand" ? 0.5 : FINGER / view.scale) && name !== "bridge");
    if (near && own.uses?.(near[0], x)) return;
    life.go(near ? near[0] : life.ground.closest(x, y));
  }

  function steer() {
    const [dx, dy] = [...pressed].reduce(([x, y], code) => [x + KEYS[code][0], y + KEYS[code][1]], [0, 0]);
    life?.steer(Math.sign(dx), Math.sign(dy));
  }

  /** What he stands next to: he goes there, or up to whoever it is. */
  function act() {
    const { where, who } = life?.near() ?? {};
    if (own.isBusy) return false;
    goal = null;
    if (own.uses?.(where)) return true;
    return who ? life.meet(who) : Boolean(where) && life.go(where);
  }

  function press(event) {
    if (event.target.closest?.("input, textarea, select, [data-own-keys]") || event.ctrlKey || event.metaKey || event.altKey) return;
    if (KEYS[event.code]) {
      event.preventDefault();
      if (event.repeat) return;
      goal = null;
      pressed.add(event.code);
      steer();
      if (life) hear({ type: "starts", who: "me" }); // before the pictures are there he only remembers which way
      return;
    }
    const isUse = event.code === "KeyE" || (event.code === "Space" && !event.target.closest?.("button, a"));
    if (!isUse || event.repeat) return;
    event.preventDefault();
    act();
  }

  function hear(event) {
    const { type, where } = event;
    own.hear?.(event);
    if (event.who === "me") loosen(type);
    if (type === "leaves") {
      used.add(`${place.name} ${where}`);
      const way = place.ways[where];
      if (Array.isArray(way)) {
        enter(...way).catch(() => life.arrive(where)); // without the pictures he comes back out, and can try again
        return true;
      }
    }
    if (type === "pets") {
      const { at: [x, y] } = place.cats.find(({ name }) => name === where);
      hearts.push({ x, y: y - 24, since: life.time });
    }
    if (type === "arrived" && where === "signpost") isTurned = !isTurned;
    const answer = onEvent?.({ ...event, place: place.name });
    if (type === "comes") goOn();
    return answer;
  }

  const { signal } = listeners;
  canvas.style.touchAction = "manipulation";
  canvas.addEventListener("pointerdown", tap, { signal });
  if (keys) {
    window.addEventListener("keydown", press, { signal });
    window.addEventListener("keyup", ({ code }) => { if (pressed.delete(code)) steer(); }, { signal });
    window.addEventListener("blur", () => { pressed.clear(); steer(); }, { signal });
  }

  const observer = new ResizeObserver(() => { if (life) fit(); });
  askAll();
  const ready = enter(startsAt, from);

  return {
    ready,
    enter,
    /** What a button calls: go("dojo_steps"), or go([x, y]). False when he can not hear it now. */
    go(where) {
      goal = null;
      return life?.go(where) ?? false;
    },
    /** To a spot in any place, through all the places on the way, until somebody taps something else. */
    goTo(name, spot) {
      goal = { place: name, spot };
      if (life && !life.me().busy) goOn(); // else he goes on as soon as he has come in
    },
    /** Pulls something out of one of the carrot beds. `what`: "carrot", "radish" or "mole", or it's whatever grows there. */
    pull(spot, what) {
      goal = null;
      return own.pull?.(spot, what) ?? false;
    },
    /** What he has pulled goes over to somebody who lives there, so far only "farmer". False when he has nothing for her, or is at something. */
    hand: (to) => own.hand?.(to) ?? false,
    meet: (id) => life?.meet(id) ?? false,
    act,
    /** He sits down where he is. Anything he's asked to do gets him up again. False while he can't. */
    sit() {
      goal = null;
      return life?.sit() ?? false;
    },
    /** He kicks the drinks machine he stands in front of. False when there is none, or he's on his way. */
    kicks() {
      const me = life?.me();
      if (!me || !machine || me.does || me.busy || me.sits || life.near().where !== "drinks_machine" || life.time - (me.kicks ?? -9) < 0.6) return false;
      Object.assign(me, { face: "back", kicks: life.time });
      machine.kick();
      return true;
    },
    /** { skin, belt, jacket, head, umbrella, carries, locals, friends, closed, gift, lit, beds, machines, weather, snowed }, also in the middle of a step. */
    set({ skin: look, friends: next, locals: others = living, closed: shops, gift: left = lies, lit: light = shines, beds: planted = grow, machines: filled = machines, weather: turns, ...more }) {
      closed = shops ?? closed;
      [lies, shines, grow, machines] = [left, light, planted, filled];
      if (life) life.closedShops = closed;
      const { head: onHead = gifts.head, umbrella: over = gifts.umbrella, carries: has = gifts.carries, snowed: lying = gifts.snowed, ...clothes } = more;
      const grown = (gifts.head ?? []).filter((name) => HARVEST.includes(name)); // what friends put on top doesn't take the carrots away
      gifts = { head: onHead && more.head ? [...grown, ...onHead.filter((name) => !HARVEST.includes(name))] : onHead, umbrella: over, carries: fits(has), snowed: lying };
      if (life) Object.assign(life.me(), gifts);
      wears = { ...wears, ...clothes, ...(look && { look }) };
      living = others;
      if (next) real = next;
      askAll();
      if (turns) changeTo(turns);
      if (life && (next || turns)) gather();
    },
    /** Moves the clock by hand and draws. */
    advance(seconds) {
      advance(seconds);
      draw();
    },
    /** What there is to see, as plain data. */
    look: () => ({
      place: place.name, time: life.time, dark: life.dark, skin: wears.look, near: life.near(), goal,
      doors: Object.fromEntries(Object.entries(life.doors).map(([name, { open, hangs, lit }]) => [name, { open, hangs, lit }])),
      people: life.people.filter((p) => !p.gone).map((p) => ({
        id: p.id, name: p.name, x: p.x, y: p.y, lift: p.lift, face: p.face, flip: p.flip, walks: p.walks, busy: Boolean(p.busy), idle: !p.does, sits: Boolean(p.sits), head: p.sits ? headOf(p) : [], umbrella: p.umbrella ?? null,
        onGround: life.ground.isFree(p.x, p.y),
      })),
    }),
    /** Where a spot is on the page, for a script that taps. */
    pointOf(where) {
      const box = canvas.getBoundingClientRect();
      const at = place.spots[where]?.tap;
      const [x, y] = at ? [(at[0] + at[2]) / 2, (at[1] + at[3]) / 2] : where;
      return [box.left + (x - view.left) * view.scale, box.top + (y - view.top) * view.scale];
    },
    /** What can be seen of a spot, or of somebody: [x, y, width, height] in CSS pixels of the canvas. */
    boxOf(name) {
      const p = life.people.find(({ id }) => id === name);
      const [x0, y0, x1, y1] = p ? [p.x - 9, p.y - FRAME.foot, p.x + 9, p.y] : place.spots[name].tap;
      const [left, top] = [clamp(x0 - view.left, 0, view.width), clamp(y0 - view.top, 0, view.height)];
      return [left, top, clamp(x1 - view.left, 0, view.width) - left, clamp(y1 - view.top, 0, view.height) - top].map((cells) => cells * view.scale);
    },
    /** A small picture of a head, for a button. */
    face(look) {
      const head = layer(22, 22);
      const sheet = people.person({ look, belt: wears.belt });
      const top = clamp(FRAME.foot - sheet.tall - 1, 0, 20);
      head.getContext("2d").drawImage(sheet.right, FRAME.middle - 11, top, 22, 22, 0, 0, 22, 22);
      return head;
    },
    stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      listeners.abort();
      for (const label of names.values()) label.remove();
    },
  };
}

export { MAP } from "./map.js";
export { SKINS, placeIn };
