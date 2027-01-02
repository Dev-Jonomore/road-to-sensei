// src/scene/pixel/places/fields/alive.js: what only this place has: the moons, the train, the beds, and who lives here.
//
// outside.js asks for it like for the grove's, the list is at the top of ../grove/alive.js. These are in here, too:
//   pull(spot, what), hand(to): what outside.pull and outside.hand call. uses(spot, x): true when he does something there himself.
//   isBusy: he has something in his hands, and hears nobody.
import { layer } from "../../outside/people.js";
import { createAround } from "./around.js";
import { createHanding } from "./hand.js";
import { createPaddies } from "./paddies.js";
import { createPulling } from "./pull.js";

const TRAIN = { speed: 105, every: 52, first: 9 }; // cells a second, and seconds
const WINDOWS = [[20, 15], [37, 15], [54, 15], [113, 15], [130, 15], [146, 15]]; // in its picture, from the left
const LAMP = 42; // cells, as far as he sees while nobody has lit the fields
const STEPS = 7;
const BAYER = [0, 0.5, 0.75, 0.25];

const wrap = (value, size) => ((value % size) + size) % size;

const made = new Map();
/** A round light in steps, with the 2 x 2 pattern of every dark out here between them. */
function round(reach, full, strength, [red, green, blue] = [0, 0, 0]) {
  const key = [reach, full, strength, red].join(" ");
  if (!made.has(key)) {
    const image = layer(reach * 2 + 1, reach * 2 + 1);
    const c = image.getContext("2d");
    const pixels = c.createImageData(image.width, image.height);
    for (let y = 0; y < image.height; y += 1) {
      for (let x = 0; x < image.width; x += 1) {
        const value = Math.max(0, Math.min(1, (1 - Math.hypot(x - reach, (y - reach) * 1.1) / reach) / (1 - full)));
        const step = Math.min(STEPS, Math.floor(value * STEPS + BAYER[(y % 2) * 2 + (x % 2)] * 0.99));
        pixels.data.set([red, green, blue, 255 * strength * (step / STEPS)], (y * image.width + x) * 4);
      }
    }
    c.putImageData(pixels, 0, 0);
    made.set(key, image);
  }
  return made.get(key);
}

/** @param tools what outside.js gives a place */
export function createAlive(tools) {
  const { g, place, art, life, view, now, isLit, still } = tools;
  const shade = layer(1, 1);

  /** Something out of things.png. rows, from: only a part of it. skew: how far its top leans over, in cells. */
  function piece(name, x, y, { from = 0, rows, flip = false, skew = 0 } = {}) {
    const { cut: [left, top, wide, tall] } = place.things[name];
    const high = rows ?? tall - from;
    const [toX, toY] = [Math.round(x), Math.round(y)];
    if (flip) {
      g.save();
      g.translate(toX + wide, 0);
      g.scale(-1, 1);
      g.drawImage(art.things, left, top + from, wide, high, 0, toY + from, wide, high);
      g.restore();
    } else if (Math.abs(skew) < 0.5) g.drawImage(art.things, left, top + from, wide, high, toX, toY + from, wide, high);
    else for (let row = 0; row < high; row += 1) g.drawImage(art.things, left, top + from + row, wide, 1, toX + Math.round(skew * (1 - row / high)), toY + from + row, wide, 1);
  }

  const paddies = createPaddies(tools);
  const pulling = createPulling(tools, piece);
  const around = createAround(tools, piece, paddies);
  const handing = createHanding(tools, pulling.onHead);

  /** Where the last train is right now, its left end. Null while it's elsewhere. */
  function trainAt() {
    if (still) return null;
    const [, , wide] = place.things.train.cut;
    const x = wrap(now() + TRAIN.every - TRAIN.first, TRAIN.every) * TRAIN.speed - wide;
    return x < place.size[0] ? Math.round(x) : null;
  }

  function drawTrain() {
    const x = trainAt();
    if (x !== null) piece("train", x, place.rails - place.things.train.cut[3] + 1);
  }

  const lay = (pen, image, x, y, left = 0, top = 0) => pen.drawImage(image, Math.round(x) - (image.width >> 1) - left, Math.round(y) - (image.height >> 1) - top);

  /** Until somebody has lit this place only the moons shine, and the train. */
  function night() {
    const x = trainAt();
    if (isLit()) {
      g.globalCompositeOperation = "lighter";
      const beats = Math.floor(now() * 6) % 5 === 0 ? 1 : 0;
      for (const [lampX, lampY, reach] of place.lamps) lay(g, round(reach - beats, 0.05, 0.3, around.light), lampX, lampY);
      if (x !== null) for (const [from, wide] of WINDOWS) lay(g, round(26, 0, 0.16, around.light), x + from + wide / 2, place.rails + 4);
      g.globalCompositeOperation = "source-over";
      return;
    }
    if (shade.width !== view.width || shade.height !== view.height) Object.assign(shade, { width: view.width, height: view.height });
    const c = shade.getContext("2d");
    const me = life.me();
    c.globalCompositeOperation = "copy";
    c.drawImage(art.night, view.left, view.top, view.width, view.height, 0, 0, view.width, view.height);
    c.globalCompositeOperation = "destination-out";
    lay(c, round(LAMP, 0.45, 1), me.x, me.y - 14, view.left, view.top);
    for (const [moonX, moonY] of paddies.moons()) {
      lay(c, round(14, 0.5, 1), moonX, moonY, view.left, view.top);
      lay(c, round(44, 0, 0.72), moonX, moonY + 4, view.left, view.top);
    }
    lay(c, round(13, 0.5, 1), ...place.moon, view.left, view.top);
    lay(c, round(70, 0, 0.6), ...place.moon, view.left, view.top);
    if (x !== null) {
      for (const [from, wide] of WINDOWS) lay(c, round(22, 0.3, 0.95), x + from + wide / 2, place.rails - 22, view.left, view.top);
    }
    g.drawImage(shade, view.left, view.top);
  }

  // The water is part of the ground: it's drawn first, so nothing else has to know about it.
  const windows = () => {
    const x = trainAt();
    return x === null ? [] : WINDOWS.map(([from, wide]) => [x + from, wide]);
  };

  return {
    isDry: true, // no rain, or the moons would break all the time
    snows: true,
    night,
    pull: pulling.pull,
    hand: handing.hand,
    /** Somebody taps a bed, or presses E at it: he needn't walk to its middle first. */
    uses: (where, x) => pulling.has(where) && pulling.pull(where, undefined, x),
    get isBusy() { return pulling.isBusy || handing.isBusy; },
    hides: (p) => pulling.hides(p) || around.hides(p),
    tick(step) {
      pulling.tick(step);
      around.tick(step);
      handing.tick(step);
    },
    hear({ type, where }) {
      if (type === "starts") pulling.forget();
      if (type === "arrived" && pulling.has(where)) pulling.pull(where);
    },
    things: () => [
      [-1, () => paddies.draw(windows())],
      [place.things.bridge.foot + 0.5, drawTrain],
      ...around.things(),
      ...pulling.things(),
      ...handing.things(),
    ],
    /** For the tests. */
    get beds() { return pulling.left(); },
  };
}
