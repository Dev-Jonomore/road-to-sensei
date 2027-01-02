// src/scene/pixel/outside/umbrella.js: the umbrella a friend leaves over somebody who sits in the rain.
//
// Everything that draws it is in here. It has the color of that friend's jacket and stands behind whoever sits, leaning
// a little. Its pole is as long as it has to be: the more lies on the head, the higher the umbrella. Whoever gets up
// takes it along, a smaller one in the hand, and folds it for a moment to fit through a door.
import { jacketOf, JACKETS } from "../jackets.js";
import { carriedHeight } from "./carry.js";
import { FRAME, ON_HEADS, UMBRELLA, layer, pileOf } from "./people.js";

const RISE = 0.35; // seconds: it comes up closed behind him,
const SPREAD = 0.3; // opens,
const TOO_FAR = 0.14; // stays one cell too high for a moment,
const DONE = 1.3; // and by now the last drops have flown off
const SHUTS_FROM = RISE + SPREAD + TOO_FAR;
const OPEN = 4; // the pictures in UMBRELLA.cuts: the big one,
const HALFWAY = 5; // on the way to the one he carries,
const HELD = { straight: 6, right: 7, left: 8 }; // and that one
const CHANGE = 0.28; // seconds from one to the other
const LOOKS = 2; // seconds he looks up at it
const OVER = 3; // cells between its lowest tip and the highest thing under it
const MIDDLE = 4; // the cloth's middle is this far right of his,
const GRIP = 13; // and the pole's lower end this far
const POLE = { edge: "#14081c", light: "#e0a35c", dark: "#9a5a34", knot: "#6e3a2a", every: 8 };
const TIPS = [-19, -14, 14, 19]; // where the water runs off
const FISTS = { robot: "#6f76a8", cat: "#3a3248" };
const FIST = "#ffc98f";
const WET = "rgba(214, 226, 255, 0.8)";
const RING = "rgba(214, 222, 255, 0.55)";
const DRY = [9, 14, 17, 18, 18, 18, 17, 14, 9]; // half the width of each row of the shadow
const PULL = 260; // how fast drops fall faster, in cells a second, a second

const wrap = (value, size) => ((value % size) + size) % size;
const between = (from, to, part) => from + (to - from) * part;
const ease = (t) => 1 - (1 - t) ** 3;

/** How many cells the highest thing on somebody who sits is above his feet. */
function crownOf({ sit: { top, tall } }, pile) {
  let lies = FRAME.foot - top;
  return pile.reduce((highest, name) => {
    const { cut, rests } = ON_HEADS[name];
    const here = lies + cut[3] - 1;
    lies += rests;
    return Math.max(highest, here);
  }, tall);
}

/**
 * @param g      the pen of the small canvas
 * @param dot    (x, y, width, height, color)
 * @param still  nothing moves: it is simply there
 */
export function createUmbrellas({ g, dot, still }) {
  const all = new Map(); // by the id of whoever sits under it
  let open = []; // those that are there in this picture
  let time = 0;
  let people = null;
  let life = null;
  let shadows = null;

  const now = () => (still ? 1 : time);
  const isOpen = (u) => u.t >= RISE + SPREAD;
  const isCarried = (u) => u.carried >= 0.5;
  /** Shut behind him, or held beside him. */
  const isAside = (u) => u.folds > 0.35 || (isCarried(u) && !isOpen(u));
  /** All of it is behind him: in the ground, on its way there, or shut. */
  const isBehind = (u) => !isCarried(u) || Boolean(u.who.sits) || isAside(u);

  function stepOf(u) {
    const part = (u.t - RISE) / SPREAD;
    if (part < 0) return 0;
    if (u.folds > 0.35) return u.folds > 0.75 ? 1 : 2;
    if (isCarried(u) && part < 1) return part < 0.5 ? 1 : 2;
    if (part < 1) return 1 + Math.floor(part * (OPEN - 1));
    if (u.carried < 0.34) return OPEN;
    return u.carried < 0.67 ? HALFWAY : HELD[u.who.face === "side" ? (u.who.flip ? "left" : "right") : "straight"];
  }

  /** What it goes to, in cells from his feet: the middle of the cloth, the lower end of the pole, and how high that is. */
  function holdOf({ who }) {
    if (who.sits) return [MIDDLE, GRIP, 2];
    if (who.face === "side") return who.flip ? [-4 - who.walks, -9, 11] : [4 + who.walks, 9, 11];
    return who.face === "back" ? [-3, -9, 11] : [3, 9, 11];
  }

  function rise(u, wants, passed) {
    if (u.up === undefined || still || passed > 1) Object.assign(u, { up: wants, speed: 0 });
    for (let left = Math.min(passed, 1); left > 1e-6; left -= 1 / 60) {
      const step = Math.min(left, 1 / 60);
      u.speed += ((wants - u.up) * 90 - u.speed * 12) * step;
      u.up += u.speed * step;
    }
  }

  /**
   * Once for every picture, before anything is drawn.
   * @param lookOf    which of the eight somebody is
   * @param doorwayOf how close somebody is to going through a door, 0 to 1
   * @param hides     somebody the place draws by itself, in the hot spring: nobody holds an umbrella in there
   */
  function update(nowLife, nowPeople, { sheetOf, lookOf, doorwayOf, hides = () => false }) {
    const isElsewhere = nowLife !== life;
    if (isElsewhere) {
      all.clear();
      open = [];
    }
    const passed = isElsewhere ? 0 : Math.max(0, nowLife.time - time);
    [life, people, time] = [nowLife, nowPeople, nowLife.time];
    for (const who of life.people) {
      const before = all.get(who.id);
      if (before) before.who = who; // somebody who gets up or sits down can be somebody new
      if (!who.umbrella || hides(who)) {
        if (!before) all.set(who.id, null); // seen without one: the next one opens before our eyes
      } else if (!before) {
        // Whoever already had it when we came has it open.
        const isThere = before === undefined || still || time < 0.2;
        const carried = who.sits ? 0 : 1;
        const [middle, grip, low] = holdOf({ who });
        all.set(who.id, {
          who, from: who.umbrella, t: isThere ? DONE : carried * RISE, speed: 0, opened: -9, seed: who.x * 0.7 + who.y, carried, hold: { middle, grip, low }, folds: doorwayOf(who), sat: who.sits, stood: -9, beads: [],
        });
      }
    }
    for (const [id, u] of all) {
      if (!u) continue;
      const { who } = u;
      const isHere = life.people.includes(who) && !who.gone;
      u.isOpening = isHere && who.umbrella === u.from && !hides(who);
      if (u.isOpening) {
        const wasShut = u.t < RISE;
        u.t = Math.min(DONE, u.t + passed);
        if (wasShut && u.t >= RISE) u.opened = time;
      } else {
        u.t = still ? 0 : Math.min(u.t, SHUTS_FROM) - passed;
        if (u.t <= (isCarried(u) ? RISE : 0)) {
          all.set(id, null);
          continue;
        }
      }
      if (isHere) {
        const sheet = sheetOf(who);
        if (u.sat && !who.sits) u.stood = time;
        u.sat = who.sits;
        Object.assign(u, { look: lookOf(who), x: Math.round(who.x), y: Math.round(who.y - who.lift), foot: who.y, tall: who.sits ? sheet.sit.tall : sheet.tall });
        // While what was on his head tips over it waits up there.
        const waits = time - u.stood < 0.3 && u.up > u.tall + 6;
        const wants = who.sits ? crownOf(sheet, pileOf(who)) + OVER : Math.max(sheet.tall, carriedHeight({ look: lookOf(who), carries: who.carries }) + 2);
        rise(u, waits ? u.up : wants, passed);
        const towards = (from, to, seconds) => (still ? to : from + Math.max(-passed / seconds, Math.min(passed / seconds, to - from)));
        u.carried = towards(u.carried, who.sits ? 0 : 1, CHANGE);
        u.folds = towards(u.folds, who.sits ? 0 : doorwayOf(who), 0.16);
        const part = still ? 1 : 1 - Math.exp(-passed * 13);
        holdOf(u).forEach((to, i) => {
          const name = ["middle", "grip", "low"][i];
          u.hold[name] += (to - u.hold[name]) * part;
        });
      } else if (u.up === undefined) {
        all.set(id, null);
        continue;
      }
      place(u);
    }
    for (const [id, u] of all) if (!u && !life.people.some((p) => p.id === id)) all.delete(id);
    open = [...all.values()].filter(Boolean);
  }

  /** Where everything about it is in this picture. */
  function place(u) {
    const step = stepOf(u);
    const risen = ease(Math.min(1, u.t / RISE));
    const full = u.up + UMBRELLA.cuts[Math.max(OPEN, step)][3] - 1; // its top, in cells over his feet
    const high = between(u.tall - 4, full, risen) - Math.round(u.folds * 9) + (!isCarried(u) && isOpen(u) && u.t < SHUTS_FROM ? 1 : 0);
    const steps = isCarried(u) && u.who.walks && life.stride(u.who) % 2 === 0 ? 1 : 0;
    const sway = still || isCarried(u) ? 0 : Math.round(Math.sin(time * 0.8 + u.seed) * 1.1 * risen);
    const picture = people.umbrella(JACKETS[u.from === true ? "red" : jacketOf(String(u.from))]);
    const [, , width] = UMBRELLA.cuts[step];
    // Shut, the cloth hangs on the pole itself, and in a door both are right behind him.
    const grip = between(MIDDLE, u.hold.grip, risen) * (1 - u.folds * 0.65);
    const shuts = isCarried(u) ? Math.max(u.folds, 1 - Math.min(1, (u.t - RISE) / SPREAD)) : 0;
    const middle = u.x + Math.round(between(u.hold.middle, grip, shuts)) + sway;
    Object.assign(u, {
      step, risen, picture, middle, calm: Math.round(high), top: u.y - Math.round(high) + steps, grip: u.x + grip, end: u.y - Math.round(u.hold.low) + steps,
      left: middle - (width >> 1), half: width >> 1, roof: picture.roofs[step], eaves: picture.eaves[step],
    });
  }

  // ---- drawing --------------------------------------------------------------------------

  function drawPole(u) {
    const [from, to] = [u.top + 4, u.end];
    const runs = []; // rows with the same column
    for (let y = from; y <= to; y += 1) {
      const x = Math.round(between(between(u.middle, u.grip, u.carried), u.grip, (y - from) / (to - from))); // upright in the hand
      if (runs.at(-1)?.x === x) runs.at(-1).rows += 1;
      else runs.push({ x, y, rows: 1 });
    }
    const isThin = isCarried(u);
    for (const { x, y, rows } of runs) dot(x - 1, y, isThin ? 3 : 4, rows, POLE.edge);
    for (const { x, y, rows } of runs) dot(x, y, 1, rows, POLE.light);
    if (!isThin) for (const { x, y, rows } of runs) dot(x + 1, y, 1, rows, POLE.dark);
    for (const { x, y, rows } of runs) {
      for (let row = y; row < y + rows; row += 1) if ((to - row) % POLE.every === POLE.every - 1) dot(x, row, isThin ? 1 : 2, 1, POLE.knot);
    }
    if (!isThin || u.who.sits) return;
    const { x } = runs.at(-1);
    dot(x - 2, to - 4, 5, 4, POLE.edge);
    dot(x - 1, to - 3, 3, 2, FISTS[u.look] ?? FIST);
  }

  function drawCloth(u) {
    const [x, y, width, height] = UMBRELLA.cuts[u.step];
    g.drawImage(u.picture.sheet, x, y, width, height, u.left, u.top, width, height);
    if (!still && isOpen(u) && !isAside(u)) drawSplashes(u);
  }

  /** In the ground it is behind him. Carried, the cloth is over his head, and the pole on our side of him unless we see his back. */
  function drawBehind(u) {
    if (isBehind(u) || u.who.face === "back") drawPole(u);
    if (isBehind(u)) drawCloth(u);
    if (!still) TIPS.forEach((tip, i) => { if (Math.abs(tip) > 15) drawBead(u, tip, i); });
  }

  function drawInFront(u) {
    if (!isBehind(u)) {
      if (u.who.face !== "back") drawPole(u);
      drawCloth(u);
    }
    if (still) return;
    TIPS.forEach((tip, i) => { if (Math.abs(tip) < 15) drawBead(u, tip, i); });
    const since = u.t - RISE - SPREAD * 0.6;
    if (!u.isOpening || since < 0 || u.t >= DONE) return;
    for (let i = 0; i < 8; i += 1) {
      const side = i % 2 ? 1 : -1;
      const [x, y] = [u.middle + side * (17 + since * (16 + i * 7)), u.top + 11 - since * (34 + ((i * 5) % 8) * 4) + (PULL / 2) * since ** 2];
      if (y < u.y + 2) dot(x, y, 1, i % 3 ? 1 : 2, WET);
    }
  }

  /** Where the rain bursts on it. */
  function drawSplashes(u) {
    for (let i = 0; i < 6; i += 1) {
      const turn = now() * 2.1 + i * 0.41 + u.seed;
      const t = wrap(turn, 1);
      if (t > 0.3) continue;
      const column = Math.floor(wrap(Math.sin(Math.floor(turn) * 12.9 + i * 78.2) * 437.5, 1) * u.roof.length);
      const [x, y] = [u.left + column, u.top + u.roof[column] - 1];
      if (t < 0.1) dot(x, y, 1, 1, WET);
      else {
        dot(x - 1, y - 1, 1, 1, WET);
        dot(x + 1, y - (t < 0.2 ? 2 : 1), 1, 1, WET);
      }
    }
  }

  /** One drop after the other: down the cloth, it hangs at the tip, falls, and makes a ring on the stones. */
  function drawBead(u, tip, i) {
    if (!isOpen(u) || isAside(u)) return;
    const out = Math.round((tip * u.half) / 20);
    const turns = now() + i * 0.83 + u.seed;
    const every = 2.1 + i * 0.17;
    const t = wrap(turns, every);
    const eave = u.eaves[u.half + out];
    const from = u.top + eave + 1;
    if (t < 0.5) {
      const part = 0.3 + t * 1.4;
      dot(u.middle + out * part, u.top + between(4, eave, part ** 1.6), 1, 1, WET);
    } else if (t < 0.75) dot(u.middle + out, from, 1, t < 0.62 ? 1 : 2, WET);
    if (t < 0.75) return;
    // Once it has let go it falls where it is, and he walks on.
    const turn = Math.floor(turns / every);
    if (u.beads[i]?.turn !== turn) u.beads[i] = { turn, x: u.middle + out, from, ground: u.y + (Math.abs(tip) < 15 ? 5 : 1) };
    const bead = u.beads[i];
    const falls = Math.sqrt((2 * Math.max(1, bead.ground - bead.from)) / PULL);
    if (t < 0.75 + falls) dot(bead.x, bead.from + (PULL / 2) * (t - 0.75) ** 2, 1, 2, WET);
    else if (t < 1.05 + falls && life.ground.isFree(bead.x, bead.ground)) {
      const wide = t < 0.85 + falls ? 1 : 2;
      dot(bead.x - wide, bead.ground, 1, 1, RING);
      dot(bead.x + wide, bead.ground, 1, 1, RING);
      dot(bead.x - wide + 1, bead.ground + 1, wide * 2 - 1, 1, RING);
      if (wide === 2) dot(bead.x - 1, bead.ground - 1, 3, 1, RING);
    }
  }

  return {
    update,
    /** The dry place under each, right on the ground. */
    drawShadows() {
      shadows ??= [0, 3, 6].map((less) => {
        const shadow = layer(37, 9);
        const c = shadow.getContext("2d");
        for (const [smaller, rows] of [[less, 0], [less + 5, 2]]) {
          c.fillStyle = "rgba(16, 8, 40, 0.2)";
          DRY.forEach((half, y) => { if (y >= rows && y < 9 - rows && half > smaller) c.fillRect(18 - half + smaller, y, (half - smaller) * 2 + 1, 1); });
        }
        return shadow;
      });
      for (const u of open) {
        g.globalAlpha = Math.min(1, u.step / OPEN) * (1 - u.folds);
        g.drawImage(shadows[Math.round(u.carried * 2)], u.x + Math.round(u.hold.middle) - 18, Math.round(u.foot) - 4);
        g.globalAlpha = 1;
      }
    },
    /** What is drawn, the line on the ground where it stands, as outside.js sorts it, and whose it is. `above`: only those that reach above this row. */
    parts: (above = Infinity) => open.filter(({ top }) => top < above).flatMap((u) => [[u.foot - 0.01, () => drawBehind(u), u.who], [u.foot + 0.01, () => drawInFront(u), u.who]]),
    /** What one sees of a drop: [row, length]. Nothing falls through the cloth. */
    dropAt(column, row, long) {
      let [from, to] = [row, row + long];
      for (const u of open) {
        const roof = u.top + u.roof[column - u.left]; // not a number beside it
        if (!(to > roof) || from >= u.y + 3) continue;
        if (from < roof) to = roof;
        else from = Math.min(to, u.y + 3);
      }
      return [from, to - from];
    },
    isDry: (column, row) => open.some((u) => Math.abs(row - u.foot) < 5 && Math.abs(column - u.middle) <= u.half - 2),
    /** How high it is over somebody's feet, 0 without one. */
    heightOf: ({ id }) => all.get(id)?.calm ?? 0,
    has: ({ id }) => Boolean(all.get(id)),
    /** He looks up at it. */
    isNew: ({ id }) => time - (all.get(id)?.opened ?? -9) < LOOKS,
  };
}
