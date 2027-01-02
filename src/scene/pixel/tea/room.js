// src/scene/pixel/tea/room.js: draws the tea room and lets you walk around in it. No React in here.
//
// The same manner as stage.js: a small canvas where one unit is one pixel of the art, enlarged by a whole
// number. World coordinates: x 0 to 288 and y 0 to 206 is the room, below it is the street.
// What people do is in life.js, the way around the furniture in walk.js, the colours in sprites.js.
import { createDoor } from "../door.js";
import { CUPS_PER_POT, DRINK_SECONDS, STEEP_SECONDS, createLife, readSpot, tableSpot } from "./life.js";
import { HANDS, PLACES } from "./places.js";
import { FRAME, TEAS, layer, loadSprites } from "./sprites.js";

const STEP = 1 / 30; // people walk here, so ten pictures a second as in the dojo are too few
const CEILING = "#150c1c";
const FINGER = 22; // screen points around the finger in which the nearest thing counts
const REACH = 30; // cells in which the key for "do it" finds something
const RING = ["#fff6d8", "#ffd23c"];
const INK = "#1c1124";
const KETTLE = { grip: [9, 2], spout: [1, 9] }; // in kettle.png, tipping it turns it around the grip
const LID = [6, 4, 8, 4]; // in pot.png: left, top, width, height
const BAND = [0, 11, 18, 5]; // the stripe that fills up while the tea steeps
const SPOUT = { grip: [10, 3], tip: [19, 12] }; // in pot_hand.png: where the fist is, and where the tea comes out when it is tipped
const { art: ART, spots: SPOTS, street: STREET } = PLACES;
// The smoke around the ninja, from where he stands: [x, y, size, when it comes, when it goes], in cells and seconds.
const SMOKE = [
  [-8, -6, 8, 0, 0.56], [8, -7, 8, 0.03, 0.6], [1, -5, 7, 0.02, 0.52], [0, -14, 10, 0, 0.62], [-10, -24, 9, 0.05, 0.6],
  [10, -25, 9, 0.02, 0.66], [0, -30, 11, 0.04, 0.7], [-7, -39, 9, 0.07, 0.72], [8, -41, 9, 0.06, 0.78], [0, -48, 7, 0.09, 0.82],
];
const COVERED = 0.2; // seconds until nobody can see him in there
// How the robot drinks. His arm is so long that one has to see it come and go, so there's a sheet of its own for it, robot_sip.png:
// [from which second of a sip on, picture, x, y], where x and y are the corner of the cup in his frame. Between two sips his hand stays on it.
const SIP = [
  [0, 2], [0.49, 3, 37, 35], [0.557, 4, 32, 27], [0.623, 5, 31, 16], [0.69, 6, 29, 6], [0.757, 7, 22, 10], [0.823, 8, 23, 12],
  [0.89, 9, 23, 12], [1.257, 10, 23, 12], [1.323, 7, 22, 10], [1.39, 6, 29, 6], [1.457, 5, 31, 16], [1.523, 4, 32, 27], [1.59, 3, 37, 35],
];
const TIPPED = 7; // from this picture on the cup is in the picture itself
const REACH_STEP = 0.067; // seconds for each of the first three pictures, from his lap to the cup
const ICON = { coin: 0, star: 1, heart: 2, half: 3, cup: 4, drop: 5, dots: 6, moon: 7 };
const ICONS = Object.keys(ICON).length;
// Digits of three by five cells: one number per row, its bits are the cells.
const DIGITS = {
  0: [7, 5, 5, 5, 7], 1: [2, 6, 2, 2, 7], 2: [7, 1, 7, 4, 7], 3: [7, 1, 7, 1, 7], 4: [5, 5, 7, 1, 1], 5: [7, 4, 7, 1, 7],
  6: [7, 4, 7, 5, 7], 7: [7, 1, 1, 2, 2], 8: [7, 5, 7, 5, 7], 9: [7, 5, 7, 1, 7], "+": [0, 2, 7, 2, 0], "-": [0, 0, 7, 0, 0],
};
const KEYS = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1],
};

const wrap = (value, size) => ((value % size) + size) % size;

/**
 * @param canvas  the visible canvas; its parent decides the size
 * @param options { onEvent(event), onTap(spot, side), onLayout(toPage), things, onThing(name), keys, clock }
 *   onEvent hears { type, who, where, ... }: brewed, filled, poured, served, collected, washed, tasted, soaking, left, nothing,
 *   and { type: "door", where: "street", opens }
 *   onTap may return true: then the tap is dealt with and nobody walks
 *   onLayout hears about a new size, with a function that turns a box in the room [left, top, right, bottom] into one on
 *   the canvas [x, y, width, height] in CSS pixels
 *   things: { name: [left, top, right, bottom] }, what else there is in the room that the key for "do it" finds. Then
 *   onThing hears its name. A finger doesn't find them, they have buttons of their own
 *   keys: true hears them on the whole page, an element only while it has the focus. What's inside of something with
 *   data-own-keys keeps its keys
 *   clock: "hand" means time only moves through advance(seconds)
 * @returns { ready, set, go, pop, advance, look, pointOf, stop }, see README.md
 */
export function createTeaRoom(canvas, { onEvent, onTap, onLayout, things = {}, onThing, keys = true, clock = "screen" } = {}) {
  const g = canvas.getContext("2d");
  const holder = canvas.parentElement;
  const listeners = new AbortController();
  const life = createLife((event) => {
    react(event);
    onEvent?.(event);
  });
  let art = null;
  let door = null;
  let state = { oil: 1, tub: { coins: 0 }, hint: null };
  let view = { left: 0, top: 0, width: 1, height: 1, scale: 1 };
  let floats = []; // hearts and coins on their way up
  let drops = []; // water
  let rings = [];
  let warmth = 1;
  let stopped = false;
  let frame = 0;
  let drawnAt = 0;
  const labels = new Map();
  const pressed = new Set();

  // ---- size ----------------------------------------------------------------

  function fit() {
    const ratio = window.devicePixelRatio || 1;
    const width = holder.clientWidth * ratio;
    const height = holder.clientHeight * ratio;
    if (!width || !height) return;
    // The largest whole number that still shows the three tables, the shelf and the step at the door.
    const zoom = Math.max(1, Math.floor(Math.min(width / 276, height / 232)));
    const columns = Math.ceil(width / zoom);
    const rows = Math.ceil(height / zoom);
    Object.assign(canvas, { width: columns, height: rows });
    Object.assign(canvas.style, { width: `${(columns * zoom) / ratio}px`, height: `${(rows * zoom) / ratio}px` });
    view = {
      left: Math.round(144 - columns / 2),
      top: rows < 242 ? 242 - rows : -Math.round((rows - 242) * 0.5),
      width: columns,
      height: rows,
      scale: zoom / ratio,
    };
    draw();
    const { left, top, scale } = view;
    onLayout?.(([x0, y0, x1, y1]) => [(x0 - left) * scale, (y0 - top) * scale, (x1 - x0) * scale, (y1 - y0) * scale]);
  }

  // ---- small things ----------------------------------------------------------

  const sprite = (image, at, frames, x, y) => {
    const width = image.width / frames;
    g.drawImage(image, at * width, 0, width, image.height, Math.round(x), Math.round(y), width, image.height);
  };
  const dot = (x, y, width, height, color) => {
    g.fillStyle = color;
    g.fillRect(Math.round(x), Math.round(y), width, height);
  };
  /** Two cells up for a moment: this was tapped, or something happened to it. */
  const hopOf = (name) => {
    const t = life.time - (life.jolts[name] ?? -9);
    if (t > 0.24) return 0;
    return t > 0.06 && t < 0.18 ? 2 : 1;
  };

  function number(text, x, y) {
    [...String(text)].forEach((sign, i) => {
      (DIGITS[sign] ?? []).forEach((bits, row) => {
        for (let k = 0; k < 3; k += 1) {
          if (!(bits & (4 >> k))) continue;
          dot(x + i * 4 + k, y + row + 1, 1, 1, INK);
          dot(x + i * 4 + k, y + row, 1, 1, "#fff3d6");
        }
      });
    });
  }

  function steam(x, y, seed, { count = 3, rise = 14, size = 2, seconds = 2.6, strength = 0.7 } = {}) {
    for (let i = 0; i < count; i += 1) {
      const t = wrap(life.time / seconds + i / count + seed * 0.37, 1);
      const sway = Math.sin(t * 6 + seed + i * 2) * (1 + rise / 14);
      const wide = Math.max(1, Math.round(size * (0.6 + t * 0.8)));
      const color = `rgba(232, 232, 244, ${(Math.ceil(strength * (1 - t) * 4) / 5).toFixed(2)})`;
      const [left, top] = [Math.round(x + sway - wide / 2), Math.round(y - t * rise)];
      if (wide < 3) dot(left, top, wide, wide, color);
      else {
        // A puff is round: three bars, so that no cell is painted twice.
        dot(left + 1, top, wide - 2, 1, color);
        dot(left, top + 1, wide, wide - 2, color);
        dot(left + 1, top + wide - 1, wide - 2, 1, color);
      }
    }
  }

  function splash(x, y, count, color = "#bfe6ff") {
    for (let i = 0; i < count; i += 1) {
      drops.push({ x, y, dx: (Math.random() - 0.5) * 42, dy: -18 - Math.random() * 34, floor: y + 5, color });
    }
  }

  /** A few icons or a number that rise from somebody's head or from a spot, and fade. */
  function pop(from, icon, { text = "", count = 1, delay = 0 } = {}) {
    const p = life.person(from);
    let at = from;
    if (p) at = [p.x, p.y - heightOf(p) - 2];
    else if (!Array.isArray(from)) at = middleOf(from);
    for (let i = 0; i < count; i += 1) {
      floats.push({ x: at[0] + (i - (count - 1) / 2) * 11, y: at[1], icon, text, since: life.time + delay + i * 0.12 });
    }
  }

  function react({ type, who }) {
    const p = life.person(who);
    if (type === "soaking") splash(p.x, p.y - 16, 16);
    if (type === "washed") splash(SPOTS.sink.stand[0], SPOTS.sink.foot - 14, 7);
  }

  const glows = new Map();
  /** Light in steps, as it is drawn in pixel art. */
  function glow(reach, power) {
    const key = `${reach} ${power}`;
    if (!glows.has(key)) {
      const size = reach * 2 + 1;
      const image = layer(size, size);
      const c = image.getContext("2d");
      const pixels = c.createImageData(size, size);
      for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
          const far = Math.hypot(x - reach, (y - reach) * 1.15) / reach;
          const step = [[0.42, 1], [0.58, 0.76], [0.73, 0.5], [0.86, 0.27], [1, 0.12]].find(([edge]) => far < edge)?.[1] ?? 0;
          pixels.data.set([104 * step * power, 54 * step * power, 4 * step, step ? 255 : 0], (y * size + x) * 4);
        }
      }
      c.putImageData(pixels, 0, 0);
      glows.set(key, image);
    }
    return glows.get(key);
  }
  function light(x, y, reach, power, alpha) {
    if (alpha <= 0) return;
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = alpha;
    g.drawImage(glow(reach, power), Math.round(x) - reach, Math.round(y) - reach);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  // ---- people ----------------------------------------------------------------

  const sheetOf = (p, sip = false) => art.person({ look: p.look, jacket: p.jacket, belt: p.belt, mine: Boolean(p.steered), sip });
  /** Has he the cup in his hand? Then it isn't on the table. */
  const sipping = (p) => p.drinks && wrap(life.time - p.since, DRINK_SECONDS / 3) > (p.look === "robot" ? SIP[1][0] : DRINK_SECONDS / 6);

  const reached = new WeakMap(); // the robot -> when his hand was last out for a cup
  /** What he does with his arm right now, as [picture, x, y] of SIP. Nothing while it lies in his lap, and nothing for all the others. */
  function sipOf(p) {
    if (p.look !== "robot" || !p.sits) return null;
    const since = life.time - p.since;
    if (p.drinks) reached.set(p, life.time);
    // Seconds until he lifts it for the first time, or since he put it down for the last time.
    const away = p.drinks ? SIP[1][0] - since : life.time - (reached.get(p) ?? -9) + 0.01;
    if (away > 0) return away < REACH_STEP * 3 ? [2 - Math.floor(away / REACH_STEP)] : null;
    return (SIP.filter(([from]) => wrap(since, DRINK_SECONDS / 3) > from).at(-1) ?? SIP[0]).slice(1);
  }

  function frameOf(p, sheet) {
    const student = sheet.frames > 11; // the others have no frames for carrying, soaking and dozing off
    if (p.soaks) return student ? 22 + Number(wrap(life.time + p.id.length, 7) > 4.5) : 0;
    if (p.dozes) return student ? 24 : 9;
    if (p.sits) return sipping(p) ? 10 : 9;
    if ((p.doing === "pour" || p.doing === "water") && student) return wrap(life.time, 0.5) > 0.25 ? 21 : 20;
    const face = { front: 0, back: 3, side: 6 }[p.face];
    const step = life.isStepping(p) ? [1, 0, 2, 0][life.stride(p)] : 0;
    const busy = life.hands(p) !== "empty" || p.doing === "wash";
    return face + step + (student && busy ? 11 : 0);
  }

  function heightOf(p) {
    if (!art) return 50;
    const sheet = sheetOf(p);
    let at = 0;
    if (p.sits) at = 9;
    else if (sheet.frames > 11 && (p.soaks || p.dozes)) at = p.soaks ? 22 : 24;
    return FRAME.foot - sheet.top(at);
  }

  function drawHeld(p, at, x, y) {
    const [hx, hy] = (HANDS[p.look] ?? HANDS.student)[at] ?? HANDS.student[at] ?? [FRAME.middle, 36];
    const side = p.face === "side" && p.flip ? -1 : 1;
    const handX = x + (hx - FRAME.middle) * side;
    const handY = y - FRAME.foot + hy;
    const held = life.heldBy(p);
    if (p.doing === "water") {
      drawWater(p, handX, handY);
      return;
    }
    if (!p.pot) {
      held.forEach((cup, i) => sprite(art.withTea("cup", "green"), 2, 3, handX - 4, handY - 6 - i * PLACES.shelf.stackStep));
      return;
    }
    const pouring = p.doing === "pour" && life.time - p.since > 0.25 && life.time - p.since < 1.3;
    const { tea } = p.pot;
    const pot = art.withTea("potHand", tea, !p.pot.cups && p.doing !== "pour");
    const apart = p.face === "side" ? 0 : 5; // the pot in one hand, the cup in the other
    if (held.length) sprite(art.withTea("cup", tea), 0, 3, handX - 4 + (apart ? 7 : -7 * side), handY - 5);
    g.save();
    g.translate(Math.round(handX - apart), Math.round(handY));
    g.scale(side, 1);
    sprite(pot, pouring ? 1 : 0, 2, -SPOUT.grip[0], -SPOUT.grip[1]);
    g.restore();
    if (pouring) drawStream(p, handX + (SPOUT.tip[0] - SPOUT.grip[0]) * side, handY + SPOUT.tip[1] - SPOUT.grip[1]);
  }

  /** He has the kettle in his hand, and the pot stands on the edge of the hearth (see drawHearth). */
  function drawWater(p, x, y) {
    const t = life.time - p.since;
    const tips = t > 0.15 && t < 0.9;
    g.save();
    g.translate(Math.round(x), Math.round(y));
    if (tips) g.rotate(-Math.PI / 9);
    g.drawImage(art.kettle, -KETTLE.grip[0], -KETTLE.grip[1]);
    g.restore();
    if (!tips) return;
    const [potX, potY] = PLACES.hearth.rim;
    const from = [x + KETTLE.spout[0] - KETTLE.grip[0] + 1, y + KETTLE.spout[1] - KETTLE.grip[1] + 3];
    for (let row = Math.round(from[1]); row < potY - 12; row += 1) {
      const far = (row - from[1]) / (potY - 12 - from[1]);
      dot(from[0] + (potX - from[0]) * Math.sqrt(far), row, 2, 1, wrap(row - Math.floor(life.time * 40), 5) < 2 ? "#e6f6ff" : "#8fc8f0");
    }
  }

  /** From the spout into the cup, and the light and the middle shade run down in it. */
  function drawStream(p, x, y) {
    const [cupX, cupY] = p.pours;
    const shades = TEAS[p.pot.tea] ?? TEAS.green;
    const end = cupY - 5;
    for (let row = Math.round(y); row < end; row += 1) {
      const t = (row - y) / (end - y);
      dot(x + (cupX - x) * Math.sqrt(t), row, 2, 1, shades[wrap(row - Math.floor(life.time * 40), 5) < 2 ? 0 : 1]);
    }
    if (Math.random() < 0.3) drops.push({ x: cupX, y: cupY - 6, dx: (Math.random() - 0.5) * 16, dy: -14, floor: cupY, color: shades[0] });
  }

  const tricks = new WeakMap(); // the ninja -> { isLog, since, was, seen }
  /** He is never seen turning into the log he leaves behind, or back: there is smoke first, where he was, and it clears when it's done. */
  function trickOf(p, seen) {
    const isLog = seen.at === 24;
    const trick = tricks.get(p) ?? { isLog, since: -9 };
    if (trick.isLog !== isLog) Object.assign(trick, { isLog, since: life.time, was: trick.seen });
    trick.seen = seen;
    tricks.set(p, trick);
    return trick;
  }

  /** Round puffs that grow until they hide him, and then get smaller on their way up. */
  function drawSmoke(x, y, t) {
    for (const [color, less] of [["#6c6a86", 0], ["#b9b8cf", 1], ["#e8e8f4", 4]]) {
      for (const [dx, dy, size, comes, goes] of SMOKE) {
        const grown = Math.min(1, (t - comes) / 0.1);
        const left = Math.min(1, (goes - t) / 0.34);
        const r = Math.round(size * Math.min(grown, left)) - less;
        if (r < 1) continue;
        const up = Math.round(Math.max(0, t - COVERED) * 14);
        const aside = Math.round(Math.sign(dx) * Math.max(0, t - COVERED) * 9);
        const light = less > 1 ? 2 : 0; // the lightest shade sits where the light comes from
        for (let row = -r; row <= r; row += 1) {
          const half = Math.round(Math.sqrt(r * r + r - row * row));
          dot(x + dx + aside - half - light, y + dy - up + row - light, half * 2 + 1, 1, color);
        }
      }
    }
  }

  const teaOf = ({ seat: { n, side } }) => life.cupOn(n, side)?.tea ?? "green";

  /** The cup that is on its way, with its steam. In the pictures where he tips it only the steam is missing. */
  function drawLifted(p, [picture, cupX, cupY], x, y) {
    const { n, side } = p.seat;
    const left = p.flip ? x + 15 - cupX : x - FRAME.middle + cupX; // mirrored around his middle
    if (picture < TIPPED) sprite(art.withTea("cup", teaOf(p)), 1, 3, left, y - FRAME.foot + cupY);
    steam(left + 4, y - FRAME.foot + cupY - 2, n * 2 + side);
  }

  function drawPerson(p) {
    const sip = sipOf(p);
    const sheet = sheetOf(p, sip ? teaOf(p) : false);
    const at = sip ? sip[0] : frameOf(p, sheet);
    const shaking = life.time - p.shakes < 0.3 ? [-1, 1][Math.floor(life.time * 20) % 2] : 0;
    const x = Math.round(p.x) + shaking;
    const y = Math.round(p.y - p.lift);
    const image = p.face === "side" && p.flip ? sheet.left : sheet.right;
    const trick = p.look === "ninja" ? trickOf(p, { at, x, y, image }) : null;
    const smokes = trick ? life.time - trick.since : 9;
    if (smokes < COVERED) {
      const { was } = trick;
      g.drawImage(was.image, was.at * FRAME.width, 0, FRAME.width, FRAME.height, was.x - FRAME.middle, was.y - FRAME.foot, FRAME.width, FRAME.height);
      drawSmoke(was.x, was.y, smokes);
      return;
    }
    const held = life.hands(p) !== "empty";
    const behind = p.face === "back"; // his back hides most of it
    if (held && behind) drawHeld(p, at, x, y - 2);
    const left = x - FRAME.middle;
    const top = y - FRAME.foot;
    const part = (from, height, sink = 0) => g.drawImage(image, at * FRAME.width, from, FRAME.width, height, left, top + from + sink, FRAME.width, height);
    const sinks = (p.sits || p.dozes) && wrap(life.time + p.id.length, 3.6) > 2;
    if (p.soaks) part(0, 48, p.look !== "cat" && wrap(life.time, 4) > 2 ? 1 : 0); // the cat sits on the rim and doesn't float
    else if (sinks) {
      // Breathing: what is above the waist sinks by one cell.
      const waist = FRAME.foot - 14;
      part(waist, FRAME.height - waist);
      part(0, waist, 1);
    } else part(0, FRAME.height);
    if (held && !behind) drawHeld(p, at, x, y);
    if (sip?.length > 1) drawLifted(p, sip, x, y + Number(sinks));
    if (p.doing === "wash" && Math.random() < 0.25) splash(SPOTS.sink.stand[0] + (Math.random() - 0.5) * 16, SPOTS.sink.foot - 14, 1);
    if (p.dozes) drawSleep(x + 9, y - heightOf(p) + 6);
    if (smokes < 1) drawSmoke(trick.was.x, trick.was.y, smokes);
  }

  function drawSleep(x, y) {
    for (let i = 0; i < 2; i += 1) {
      const t = wrap(life.time / 4.5 + i / 2, 1);
      const size = 3 + Math.round(t * 2);
      const [zx, zy] = [x + Math.round(t * 8), y - Math.round(t * 18)];
      const color = `rgba(190, 205, 245, ${(0.9 * (1 - t)).toFixed(2)})`;
      dot(zx, zy, size, 1, color);
      dot(zx, zy + size - 1, size, 1, color);
      for (let k = 1; k < size - 1; k += 1) dot(zx + size - 1 - k, zy + k, 1, 1, color);
    }
  }

  // ---- furniture -----------------------------------------------------------------

  function drawCups(n, drop) {
    for (const side of [0, 1]) {
      const cup = life.cupOn(n, side);
      if (!cup) continue;
      const guest = life.sitter(n, side);
      if (guest && sipping(guest)) continue; // he has it at his mouth
      const [x, y] = tableSpot(n).cups[side];
      const look = { clean: 0, full: 1, used: 2 }[cup.state];
      const blinks = cup.state === "used" && life.time - life.wobble < 1.4 && wrap(life.time, 0.28) < 0.14;
      sprite(art.withTea("cup", cup.tea ?? "green"), look, 3, x - 4, y - 7 - drop - (blinks ? 3 : 0));
      if (cup.state === "full") steam(x, y - 9, n * 2 + side);
    }
  }

  function drawTable({ tea, since }, n) {
    const { at } = tableSpot(n);
    const t = life.time - since;
    // A new one falls in and bounces twice.
    const drop = since > 0.1 && t < 0.7 ? Math.round(Math.abs(Math.cos(t * 9)) * 46 * (1 - t / 0.7) ** 2) : 0;
    const up = drop + hopOf(`table-${n + 1}`);
    sprite(art.withTea("table", tea), 0, 1, at[0], at[1] - up);
    drawCups(n, up);
  }

  /**
   * Empty: open, the lid beside it, no colour. Steeping: the colour comes into the stripe and the lid rattles.
   * Ready: coloured lid and steam, and the stripe is as long as there are cups left.
   */
  function drawPot({ tea, state: is, since, n, cups, rattles }) {
    const image = art.withTea("pot", tea);
    const pale = art.withTea("pot", tea, true);
    const shakes = life.time - rattles < 0.5 ? [-1, 0, 1, 0][Math.floor(life.time * 24) % 4] : 0;
    const x = SPOTS[`pot-${n + 1}`].at[0] - image.width / 2 + shakes;
    const y = SPOTS[`pot-${n + 1}`].at[1] - image.height + 1 - hopOf(`pot-${n + 1}`);
    if (is === "empty") {
      const open = art.withTea("potEmpty", tea, true);
      sprite(open, 0, 1, x - (open.width - image.width) / 2, y);
      return;
    }
    const part = (from, [left, top, width, height], up = 0) => g.drawImage(from, left, top, width, height, x + left, y + top - up, width, height);
    const [bandX, bandY, bandWide, bandTall] = BAND;
    const ready = is === "ready";
    const filled = Math.round(bandWide * (ready ? cups / CUPS_PER_POT : Math.min(1, (life.time - since) / STEEP_SECONDS)));
    sprite(pale, 0, 1, x, y);
    if (filled) part(image, [bandX, bandY, filled, bandTall]);
    if (ready) {
      part(image, LID);
      if (state.oil !== null) steam(x + 11, y + 2, n + 4, { count: 5, rise: 18, size: 4, seconds: 2.2, strength: 0.85 });
      return;
    }
    if (wrap(life.time, 0.3) < 0.15) part(pale, LID, 1);
    steam(x + 11, y + 3, n + 4, { count: 2, rise: 8, size: 1, seconds: 1.2, strength: 0.6 });
  }

  /** The leaves lie in the drawer one portion beside the other, and what is more than five on top of them. */
  function drawDrawer({ tea, leaves, dry }, n) {
    const { x: lefts, y, window: [inX, inY], portions } = PLACES.drawer;
    const left = lefts[n];
    const inside = leaves - Number(dry && life.isCounted()); // one portion is already in the pot in his hands
    sprite(art.drawer, inside > 0 ? 0 : 1, 2, left, y + Number(inside > 0 && hopOf(`drawer-${n + 1}`) > 0));
    const [light, middle, dark] = TEAS[tea] ?? TEAS.green;
    const heap = (at, row) => {
      dot(at + 1, row - 2, 1, 1, light);
      dot(at, row - 1, 2, 1, light);
      dot(at + 2, row - 1, 1, 1, middle);
      dot(at, row, 2, 1, middle);
      dot(at + 2, row, 1, 1, dark);
    };
    for (let i = portions; i < Math.min(inside, portions * 2 - 1); i += 1) heap(left + inX + 2 + (i - portions) * 3, y + inY - 2);
    for (let i = 0; i < Math.min(inside, portions); i += 1) heap(left + inX + i * 3, y + inY);
  }

  function drawSideboard() {
    sprite(art.sideboard, 0, 1, ...PLACES.sideboard.at);
    life.pots.forEach((pot, n) => {
      drawDrawer(pot, n);
      if (!pot.who) drawPot(pot);
    });
  }

  function drawHearth() {
    const { hearth } = PLACES;
    sprite(art.hearth, Math.floor(life.time * 4) % 3, 3, ...hearth.at);
    const cook = life.people.find((p) => p.doing === "water");
    if (!cook) {
      sprite(art.kettle, 0, 1, ...hearth.kettle);
      steam(...hearth.steam, 1, { count: 5, rise: 24, size: 3, seconds: 3.4 });
      return;
    }
    const [x, y] = hearth.rim;
    const pot = art.withTea("potHand", cook.pot.tea, life.time - cook.since < 0.6);
    sprite(pot, 0, 2, x - 7, y - pot.height + 1);
    steam(x, y - 12, 2, { count: 6, rise: 22, size: 4, seconds: 1, strength: 0.8 });
  }

  function drawSink() {
    const runs = life.people.some((p) => p.doing === "wash");
    const up = hopOf("sink");
    sprite(art.sink, runs ? 1 : 0, 2, SPOTS.sink.at[0], SPOTS.sink.at[1] - up);
    const { heap } = SPOTS.sink;
    life.cupsAt("sink").forEach((cup, i) => {
      const [x, y] = heap[i % heap.length];
      sprite(art.withTea("cup", "green"), 2, 3, x - 4, y - 7 - Math.floor(i / heap.length) * PLACES.shelf.stackStep - up);
    });
  }

  /** Its halves stand in the frame, on a sill. Without oil the curtain hangs in front of them. */
  function drawFront() {
    door.halves(g, life.door);
    const [x, y, wide] = PLACES.door.sill;
    ["#c24d43", "#6f2b33", "#0c041c"].forEach((color, row) => dot(x, y + row, wide, 1, color));
    g.drawImage(art.front, -ART.originX, -ART.originY);
    door.cloth(g, life.door, life.time);
  }

  function drawLantern({ at, lamp }) {
    const lit = state.oil !== null;
    sprite(art.lantern, lit ? 0 : 1, 2, ...at);
    if (!lit || !lamp) return;
    const width = art.lantern.width / 2;
    PLACES.panes.forEach(([x, y, w, h], i) => {
      // Each pane is a sixth of the oil. The upper ones go dark first.
      const full = Math.min(1, Math.max(0, state.oil * PLACES.panes.length - (PLACES.panes.length - 1 - i)));
      g.globalAlpha = 1 - Math.ceil(full * 4) / 4;
      g.drawImage(art.lantern, width + x, y, w, h, at[0] + x, at[1] + y, w, h);
    });
    g.globalAlpha = 1;
  }

  function slotPlace(slot) {
    const { x, y, stackStep } = PLACES.shelf;
    return [x[slot % x.length], y - Math.floor(slot / x.length) * stackStep];
  }

  function drawShelf() {
    const wobbles = life.time - life.wobble < 0.5 ? [-1, 0, 1, 0][Math.floor(life.time * 24) % 4] : 0;
    for (const cup of life.cupsAt("shelf")) {
      if (cup.fly && life.time - cup.fly.since < 0.55) continue;
      const [x, y] = slotPlace(cup.slot);
      sprite(art.withTea("cup", "green"), 0, 3, x - 4 + wobbles, y - 7);
    }
    if (life.time - life.wobble < 1.4 && !life.cupsAt("shelf").length && wrap(life.time, 0.28) < 0.18) {
      // Nothing there to wobble, so the empty place shows itself.
      const [x, y] = slotPlace(0);
      for (const [dx, dy, wide, tall] of [[-5, -8, 3, 1], [-5, -8, 1, 3], [3, -8, 3, 1], [5, -8, 1, 3], [-3, -1, 2, 1], [2, -1, 2, 1]]) dot(x + dx + wobbles, y + dy, wide, tall, RING[0]);
    }
  }

  function drawFlyingCups() {
    for (const cup of life.cupsAt("shelf")) {
      const t = cup.fly ? (life.time - cup.fly.since) / 0.55 : 1;
      if (t >= 1) continue;
      const [x, y] = slotPlace(cup.slot);
      const [fromX, fromY] = cup.fly.from;
      const eased = 1 - (1 - t) ** 2;
      const [atX, atY] = [fromX + (x - fromX) * eased, fromY + (y - fromY) * eased - Math.sin(t * Math.PI) * 14];
      sprite(art.withTea("cup", "green"), 0, 3, atX - 4, atY - 7);
      if (t > 0.3) dot(atX + 5, atY - 9, 1, 1, "#ffffff");
    }
  }

  function drawTub() {
    sprite(art.tub_back, 0, 1, ...SPOTS.tub.back);
    life.people.filter((p) => p.soaks).forEach(drawPerson);
    sprite(art.tub_front, 0, 1, SPOTS.tub.front[0], SPOTS.tub.front[1] - (hopOf("tub") > 1 ? 1 : 0));
    const [[left, y]] = SPOTS.tub.edge;
    for (let i = 0; i < Math.min(10, state.tub.coins); i += 1) {
      const x = left - 4 + (i % 5) * 6;
      const row = y - 1 - Math.floor(i / 5) * 3;
      dot(x, row - 2, 4, 3, "#7a4a12");
      dot(x, row - 3, 4, 2, "#ffcf4a");
      dot(x + 1, row - 3, 1, 1, "#fff0b0");
    }
    SPOTS.tub.heads.forEach(([x, chin], i) => steam(x + 2, chin - 6, i * 3, { count: 7, rise: 30, size: 5, seconds: 5, strength: 0.42 }));
  }

  const showers = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), speed: 0.8 + Math.random() * 0.5 }));
  function drawRain() {
    const top = 207;
    const bottom = view.top + view.height;
    if (bottom <= top) return;
    const tall = bottom - top + 8;
    if (state.weather === "clear") return;
    if (state.weather === "snow") {
      for (const { x, y, speed } of showers) {
        const row = top + Math.floor(wrap(y * tall + life.time * 15 * speed, tall));
        const column = view.left + Math.floor(wrap(x * view.width + Math.sin(life.time * 0.8 * speed + x * 40) * 4, view.width));
        const size = speed > 1.1 ? 2 : 1;
        if (row + size <= bottom) dot(column, row, size, size, "rgba(240, 244, 255, 0.8)");
      }
      return;
    }
    for (const { x, y, speed } of showers) {
      const fallen = wrap(y * tall + life.time * 105 * speed, tall);
      const column = view.left + Math.floor(wrap(x * view.width - life.time * 12 * speed, view.width));
      const row = top + Math.floor(fallen);
      dot(column, row, 1, Math.min(4, bottom - row), "rgba(160, 190, 255, 0.4)");
    }
    // Where drops hit the stones.
    showers.slice(0, 16).forEach(({ x, y }, i) => {
      const t = wrap(life.time * 2.2 + i * 0.37, 1);
      if (t < 0.35) dot(view.left + wrap(x * 977 + Math.floor(life.time * 2.2 + i * 0.37) * 61, view.width), top + 4 + y * (tall - 14), t < 0.15 ? 1 : 3, 1, "rgba(190, 215, 255, 0.5)");
    });
  }

  // ---- over everything -----------------------------------------------------------

  function drawBubble(p) {
    const since = life.time - p.since;
    const x = Math.round(p.x + (p.seat.side ? 3 : -3)) - 9;
    const y = Math.round(p.y - heightOf(p)) - 21 - (wrap(since, 2.4) < 0.2 ? 1 : 0) + (since < 0.1 ? 3 : 0);
    dot(x + 1, y, 16, 17, INK);
    dot(x, y + 1, 18, 15, INK);
    dot(x + 1, y + 1, 16, 15, "#fff4df");
    dot(x + 7, y + 16, 4, 2, INK);
    dot(x + 8, y + 16, 2, 1, "#fff4df");
    sprite(art.withTea("icons", p.wish), ICON.cup, ICONS, x + 3, y + 2);
  }

  function drawFloats() {
    floats = floats.filter(({ since }) => life.time - since < 1.3);
    for (const { x, y, icon, text, since } of floats) {
      const t = life.time - since;
      if (t < 0) continue;
      const row = y - 8 - Math.round((1 - (1 - Math.min(1, t)) ** 2) * 16);
      const wide = 12 + (text ? String(text).length * 4 + 1 : 0);
      g.globalAlpha = t > 1 ? 0.5 : 1;
      if (text) number(text, Math.round(x - wide / 2), row - 2);
      if (icon === "leaf") sprite(art.leaf, 0, 1, x + wide / 2 - 12, row - 6);
      else sprite(art.icons, ICON[icon], ICONS, x + wide / 2 - 12, row - 6);
      g.globalAlpha = 1;
    }
  }

  function drawRings() {
    rings = rings.filter(({ since }) => life.time - since < 0.4);
    for (const { x, y, since } of rings) {
      const t = (life.time - since) / 0.4;
      g.globalAlpha = 1 - t * 0.6;
      for (let k = 0; k < 44; k += 1) dot(x + Math.cos(k / 7) * (5 + t * 11), y + Math.sin(k / 7) * (3 + t * 6), 1, 1, RING[k % 2]);
      g.globalAlpha = 1;
    }
  }

  /** A small mark over what is still to come, and an arrow over what would be good to do next. */
  function drawMarks() {
    const me = mine();
    for (const { spot, kind, side } of me?.queue ?? []) {
      if (kind === "floor" || kind === "street" || (me.busy && spot === me.queue[0].spot)) continue;
      const [x, y] = middleOf(spot, side);
      [INK, RING[1]].forEach((color, over) => [5, 3, 1].forEach((wide, i) => dot(x - (wide >> 1), y - 3 - over + i, wide, 1, color)));
    }
    // While he makes the tea, the arrow already shows the table it is for.
    const comesNext = me?.queue.length === 1 && me.queue[0].kind === "pot" && state.hint?.startsWith("table");
    if (!state.hint || (me?.queue.length && !comesNext)) return;
    const [x, y] = middleOf(state.hint);
    const row = y - 7 + (wrap(life.time, 0.9) < 0.45 ? 0 : 2);
    dot(x - 2, row - 5, 5, 5, INK);
    [9, 9, 7, 5, 3].forEach((wide, i) => dot(x - (wide >> 1), row - 1 + i, wide, 1, INK));
    dot(x - 1, row - 4, 3, 4, RING[1]);
    [7, 5, 3, 1].forEach((wide, i) => dot(x - (wide >> 1), row + i - 1, wide, 1, RING[1]));
  }

  /** The point just above a spot. */
  function middleOf(name, side) {
    const { kind, n, side: own } = readSpot(name);
    const at = side ?? own;
    if (kind === "table" && life.tables[n]) {
      const table = tableSpot(n);
      const guest = at !== undefined ? life.sitter(n, at) : life.waitingAt(n)[0];
      if (guest?.waiting) return [guest.x + (guest.seat.side ? 3 : -3), guest.y - heightOf(guest) - 24];
      const used = at !== undefined ? life.cupOn(n, at) : life.usedOn(n)[0];
      return used ? [table.cups[used.side][0], table.cups[used.side][1] - 11] : [table.stand[0], table.at[1] - 3];
    }
    if (kind === "seat") return [tableSpot(n).seats[at ?? 0][0], tableSpot(n).seats[at ?? 0][1] - 10];
    if (kind === "pot") return [SPOTS[name].at[0], SPOTS[name].at[1] - 24];
    if (kind === "tub") return [(SPOTS.tub.tap[0] + SPOTS.tub.tap[2]) / 2, SPOTS.tub.back[1] - 8];
    if (kind === "sink") return [SPOTS.sink.stand[0], SPOTS.sink.at[1] - 4];
    return STREET.step;
  }

  /** Names are real text over the canvas: people are called what they like, in any script. */
  function drawNames() {
    const seen = new Set();
    for (const p of life.people) {
      if (!p.name || p.steered) continue;
      seen.add(p.id);
      let label = labels.get(p.id);
      if (!label) {
        label = Object.assign(document.createElement("span"), { className: "tea-name" });
        labels.set(p.id, label);
        holder.append(label);
      }
      if (label.textContent !== p.name) label.textContent = p.name;
      const x = (Math.round(p.x) - view.left) * view.scale;
      const y = (Math.round(p.y - p.lift) - heightOf(p) - (p.waiting ? 24 : 3) - view.top) * view.scale;
      label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    }
    for (const [id, label] of labels) {
      if (seen.has(id)) continue;
      label.remove();
      labels.delete(id);
    }
  }

  // ---- one picture -----------------------------------------------------------------

  function drawRoom() {
    const [left, top] = [-ART.originX, -ART.originY];
    const [right, bottom] = [left + ART.width, top + ART.height];
    // On very wide or very tall screens the last column or row simply goes on.
    if (view.left < left) g.drawImage(art.room, 0, 0, 1, ART.height, view.left, top, left - view.left, ART.height);
    if (view.left + view.width > right) g.drawImage(art.room, ART.width - 1, 0, 1, ART.height, right, top, view.left + view.width - right, ART.height);
    if (view.top + view.height > bottom) g.drawImage(art.room, 0, ART.height - 20, ART.width, 20, left, bottom, ART.width, view.top + view.height - bottom);
    g.drawImage(art.room, left, top);
  }

  function drawFloorThings() {
    life.tables.forEach(({ since }, n) => {
      const drop = since > 0.1 ? Math.max(0, Math.round((0.35 - (life.time - since)) * 90)) : 0;
      tableSpot(n).cushions.forEach(([x, y]) => sprite(art.cushion, 0, 1, x, y - drop));
    });
    life.people.filter((p) => p.shoes).slice(0, PLACES.shoes.length).forEach((p, i) => {
      const [x, y] = PLACES.shoes[i];
      const pair = [...p.id].reduce((sum, sign) => sum + sign.charCodeAt(0), 0) % 4;
      sprite(art.shoes, pair, 4, x - art.shoes.width / 8, y - art.shoes.height + 1);
    });
  }

  function draw() {
    if (!art) return;
    const seconds = life.time;
    const flicker = state.oil === null ? 0 : [0, 0.03, 0, 0.05, 0.02][Math.floor(seconds * 5) % 5];
    const { hearth } = PLACES;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    dot(0, 0, view.width, view.height, CEILING);
    g.translate(-view.left, -view.top);
    drawRoom();
    drawTub();
    drawShelf();
    for (const { at, foot, lamp } of PLACES.lanterns) {
      light(at[0] + art.lantern.width / 4, foot - 14, 46, 1, (lamp ? warmth : Math.min(1, warmth * 1.4)) * (1 - flicker * 2));
    }
    light(hearth.steam[0], hearth.foot - 10, 40, 0.5, 0.9 - flicker);
    door.light(g, life.door);
    drawFloorThings();

    // From the back to the front: everything has a line on the floor where it stands.
    const things = [
      [SPOTS.sink.foot, drawSink],
      [PLACES.sideboard.foot, drawSideboard],
      [hearth.foot, drawHearth],
      [PLACES.front.foot, drawFront],
      ...PLACES.lanterns.map((lantern) => [lantern.foot, () => drawLantern(lantern)]),
      ...life.tables.map((table, n) => [tableSpot(n).foot, () => drawTable(table, n)]),
      // Whoever reaches over his table is in front of it.
      ...life.people.filter((p) => !p.soaks).map((p) => [sipOf(p) ? tableSpot(p.seat.n).foot + 1 : p.y, () => drawPerson(p)]),
    ];
    things.sort(([a], [b]) => a - b).forEach(([, paint]) => paint());
    drawRain();
    drawFlyingCups();
    for (const { x, y, color } of drops) dot(x, y, 1, 1, color);

    if (warmth < 1) {
      // Dim and cool, with the embers as the last light.
      g.globalCompositeOperation = "multiply";
      g.globalAlpha = (1 - warmth) * 0.72;
      dot(view.left, view.top, view.width, 206 - view.top, "#4a4a86");
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
      light(hearth.steam[0], hearth.foot - 10, 34, 0.55, (1 - warmth) * (0.8 - flicker));
    }
    life.people.filter((p) => p.waiting).forEach(drawBubble);
    drawMarks();
    drawFloats();
    drawRings();
    drawNames();
  }

  // ---- time --------------------------------------------------------------------------

  function advance(seconds) {
    for (let left = seconds; left > 1e-6; left -= STEP) {
      const step = Math.min(STEP, left);
      life.tick(step);
      const wanted = state.oil === null ? 0 : Math.min(1, 0.6 + state.oil * 0.8);
      warmth += Math.max(-step, Math.min(step, wanted - warmth));
      for (const drop of drops) {
        drop.x += drop.dx * step;
        drop.y += drop.dy * step;
        drop.dy += 150 * step;
      }
      drops = drops.filter(({ y, floor }) => y < floor).slice(-90);
      onEvent?.({ type: "tick", seconds: step });
    }
  }

  function loop(ms) {
    if (stopped) return;
    if (ms - drawnAt >= 1000 * STEP - 3) {
      // After a sleep the room goes on where it was, it does not run after the lost time.
      advance(Math.min(0.1, (ms - drawnAt) / 1000));
      drawnAt = ms;
      draw();
    }
    frame = requestAnimationFrame(loop);
  }

  // ---- the finger and the keys -----------------------------------------------------

  function mine() {
    return life.people.find((p) => p.steered);
  }

  function targets(me) {
    const list = [{ spot: "sink", box: SPOTS.sink.tap }, { spot: "tub", box: SPOTS.tub.tap }];
    const empty = !me || life.hands(me) === "empty";
    life.tables.forEach((_, n) => {
      const spot = `table-${n + 1}`;
      const table = tableSpot(n);
      list.push({ spot: `pot-${n + 1}`, box: SPOTS[`pot-${n + 1}`].tap });
      list.push({ spot, box: [table.at[0], table.at[1] - 6, table.at[0] + art.table.width, table.foot] });
      for (const side of [0, 1]) {
        const [x, y] = table.seats[side];
        const [cupX, cupY] = table.cups[side];
        const guest = life.sitter(n, side);
        const used = life.cupOn(n, side)?.state === "used";
        if (guest && guest !== me) {
          list.push({ spot, side, box: [x - 11, y - heightOf(guest) - (guest.waiting ? 22 : 0), x + 11, y + 3], bonus: guest.waiting && me?.pot ? 8 : 0 });
        } else if (used || !empty) list.push({ spot, side, box: [x - 10, y - 8, x + 10, y + 4] });
        else if (!guest) list.push({ spot: `seat-${n + 1}-${side ? "right" : "left"}`, box: [x - 9, y - 7, x + 9, y + 4] });
        if (used) list.push({ spot, side, box: [cupX - 5, cupY - 9, cupX + 5, cupY], bonus: 3 });
      }
    });
    return list;
  }

  /** What is nearest to this point of the room, within `reach` cells. */
  function pick(x, y, reach, me, more = []) {
    let best = null;
    for (const thing of [...targets(me), ...more]) {
      const [x0, y0, x1, y1] = thing.box;
      const far = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1));
      if (far > reach) continue;
      const score = far + Math.hypot((x0 + x1) / 2 - x, (y0 + y1) / 2 - y) * 0.2 - (thing.bonus ?? 0);
      if (!best || score < best.score) best = { ...thing, score };
    }
    return best;
  }

  function act({ spot, side }, me) {
    life.jolt(spot);
    if (onTap?.(spot, side)) return;
    if (me) life.go(me.id, spot, side === undefined ? undefined : { side });
  }

  function tap(event) {
    if (!art || event.button > 0) return;
    const box = canvas.getBoundingClientRect();
    const x = (event.clientX - box.left) / view.scale + view.left;
    const y = (event.clientY - box.top) / view.scale + view.top;
    rings.push({ x: Math.round(x), y: Math.round(y), since: life.time });
    const me = mine();
    const thing = pick(x, y, FINGER / view.scale, me);
    if (thing) act(thing, me);
    else if (me && y > 74 && !onTap?.("floor")) life.go(me.id, life.ground.isFree(x, y) ? [x, y] : life.ground.closest(x, y));
  }

  function steer() {
    const me = mine();
    if (!me) return;
    const [dx, dy] = [...pressed].reduce(([x, y], code) => [x + KEYS[code][0], y + KEYS[code][1]], [0, 0]);
    life.steer(me.id, Math.sign(dx), Math.sign(dy));
  }

  function press(event) {
    if (event.target.closest?.("input, textarea, select, [data-own-keys]") || event.ctrlKey || event.metaKey || event.altKey) return;
    if (KEYS[event.code]) {
      event.preventDefault();
      pressed.add(event.code);
      steer();
      return;
    }
    const wanted = event.code === "KeyE" || (event.code === "Space" && !event.target.closest?.("button, a"));
    const me = mine();
    if (!wanted || event.repeat || !me || !art) return;
    event.preventDefault();
    // From his middle, a bit in the direction he looks.
    const ahead = { back: [0, -14], front: [0, 8], side: [me.flip ? -12 : 12, 0] }[me.face];
    // What he works with comes first, if it's just as near.
    const thing = pick(me.x + ahead[0], me.y + ahead[1], REACH, me, Object.entries(things).map(([name, box]) => ({ name, box, bonus: -4 })));
    if (thing?.name) onThing?.(thing.name);
    else if (thing) act(thing, me);
  }

  const { signal } = listeners;
  canvas.style.touchAction = "manipulation";
  canvas.addEventListener("pointerdown", tap, { signal });
  if (keys) {
    (keys === true ? window : keys).addEventListener("keydown", press, { signal });
    if (keys !== true) keys.addEventListener("blur", () => { pressed.clear(); steer(); }, { signal });
    window.addEventListener("keyup", ({ code }) => { if (pressed.delete(code)) steer(); }, { signal });
    window.addEventListener("blur", () => { pressed.clear(); steer(); }, { signal });
  }

  const observer = new ResizeObserver(fit);
  const ready = loadSprites().then((sprites) => {
    if (stopped) return;
    art = sprites;
    door = createDoor({ box: PLACES.door.box, curtain: PLACES.curtain, stays: 2, lattice: [5, 5], spill: 34 });
    // How far in front of his middle the spout ends when he pours.
    life.reach = HANDS.student[20][0] - FRAME.middle + SPOUT.tip[0] - SPOUT.grip[0];
    observer.observe(holder);
    fit();
    if (clock === "screen") frame = requestAnimationFrame((ms) => { drawnAt = ms; loop(ms); });
  });

  return {
    ready,
    /** Only what is given changes: { people, tables, cups, leaves, oil, tub, hint }. */
    set({ people, tables, cups, leaves, ...rest }) {
      if (tables) life.setTables(tables);
      if (leaves !== undefined) life.setLeaves(leaves); // 0 is a number too
      if (cups !== undefined) life.setCups(cups);
      state = { ...state, ...rest };
      life.open = state.oil !== null;
      if (!life.time) Object.assign(life.door, { lit: Number(life.open), hangs: Number(!life.open) }); // closed from the start
      if (people) life.setPeople(people);
    },
    go: (id, spot) => life.go(id, spot),
    pop,
    /** Moves the clock by hand and draws. */
    advance(seconds) {
      advance(seconds);
      draw();
    },
    /** What there is to see, as plain data. */
    look: () => ({
      time: life.time,
      door: { open: life.door.open, hangs: life.door.hangs, lit: life.door.lit },
      people: life.people.map((p) => ({
        id: p.id, job: p.job, away: life.isAway(p), x: p.x, y: p.y, hands: life.hands(p), pot: p.pot?.tea ?? null, seat: life.wantedSeat(p) ?? p.seat, sits: p.sits, waiting: p.waiting, wish: p.wish,
        drinks: p.drinks, soaks: p.soaks, dozes: p.dozes, busy: p.busy, walks: p.walks, walksSince: p.walksSince, queue: p.queue.map(({ spot }) => spot),
        blocked: !p.sits && !p.busy && p.tub === null && life.ground.isBlocked(p.x, p.y),
      })),
      cups: life.cups.map(({ id, at, state: is, table, side, who }) => ({ id, at, state: is, table, side, who })),
      tables: life.tables.map(({ tea }) => tea),
      // `leaves` is null when nobody counts them. `who` has it in his hands.
      pots: life.pots.map(({ tea, state: is, cups, leaves, who }) => ({ tea, state: is, cups, leaves: Number.isFinite(leaves) ? leaves : null, who })),
    }),
    /** Where a spot is on the page, for a script that taps. */
    pointOf(spot, side) {
      const box = canvas.getBoundingClientRect();
      const target = targets(mine()).filter((thing) => thing.spot === spot && (side === undefined || thing.side === side)).at(-1);
      const [x, y] = target ? [(target.box[0] + target.box[2]) / 2, (target.box[1] + target.box[3]) / 2] : STREET.inside;
      return [box.left + (x - view.left) * view.scale, box.top + (y - view.top) * view.scale];
    },
    stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      listeners.abort();
      for (const label of labels.values()) label.remove();
    },
  };
}
