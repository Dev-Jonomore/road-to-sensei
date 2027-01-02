// src/scene/pixel/outside/umbrella.js: the umbrella a friend leaves over somebody who sits in the rain.
//
// Everything that draws it is in here. It has the color of that friend's jacket and stands behind whoever sits, leaning
// a little. Its pole is as long as it has to be: the more lies on the head, the higher the umbrella.
import { jacketOf, JACKETS } from "../jackets.js";
import { FRAME, ON_HEADS, UMBRELLA, layer, pileOf } from "./people.js";

const RISE = 0.35; // seconds: it comes up closed behind him,
const SPREAD = 0.3; // opens,
const TOO_FAR = 0.14; // stays one cell too high for a moment,
const DONE = 1.3; // and by now the last drops have flown off
const SHUTS_FROM = RISE + SPREAD + TOO_FAR;
const LOOKS = 2; // seconds he looks up at it
const OVER = 3; // cells between its lowest tip and the highest thing under it
const MIDDLE = 4; // the cloth's middle is this far right of his,
const GRIP = 13; // and the pole's lower end this far
const POLE = { edge: "#14081c", light: "#e0a35c", dark: "#9a5a34", knot: "#6e3a2a", every: 8 };
const TIPS = [-19, -14, 14, 19]; // where the water runs off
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
  let shadow = null;

  const now = () => (still ? 1 : time);
  const isWanted = (u) => Boolean(u.who.sits) && u.who.umbrella === u.from && !u.isGone;
  const isOpen = (u) => u.t >= RISE + SPREAD;
  const stepOf = ({ t }) => (t < RISE ? 0 : Math.min(UMBRELLA.cuts.length - 1, 1 + Math.floor(((t - RISE) / SPREAD) * (UMBRELLA.cuts.length - 2))));

  /** Once for every picture, before anything is drawn. */
  function update(nowLife, nowPeople, sheetOf) {
    const isElsewhere = nowLife !== life;
    if (isElsewhere) {
      all.clear();
      open = [];
    }
    const passed = isElsewhere ? 0 : Math.max(0, nowLife.time - time);
    [life, people, time] = [nowLife, nowPeople, nowLife.time];
    for (const u of open) u.isGone = !life.people.includes(u.who);
    for (const who of life.people) {
      if (!who.sits || !who.umbrella) {
        if (!all.has(who.id)) all.set(who.id, null); // seen without one: the next one opens before our eyes
        continue;
      }
      const before = all.get(who.id);
      if (before && (before.t > 0 || before.from === who.umbrella) && !before.isGone) continue;
      // Whoever was already sitting under it when we came has it open.
      const isThere = before === undefined || before?.isGone || still || time < 0.2;
      all.set(who.id, { who, from: who.umbrella, t: isThere ? DONE : 0, speed: 0, opened: -9, seed: who.x * 0.7 + who.y });
    }
    for (const [id, u] of all) {
      if (!u) continue;
      if (isWanted(u)) {
        const wasShut = u.t < RISE;
        u.t = Math.min(DONE, u.t + passed);
        u.isOpening = true;
        if (wasShut && u.t >= RISE) u.opened = time;
        const { x, y, lift } = u.who;
        const sheet = sheetOf(u.who);
        const wants = crownOf(sheet, pileOf(u.who)) + OVER;
        Object.assign(u, { x: Math.round(x), y: Math.round(y - lift), foot: y, tall: sheet.sit.tall });
        if (u.up === undefined || still || passed > 1) Object.assign(u, { up: wants, speed: 0 });
        for (let left = Math.min(passed, 1); left > 1e-6; left -= 1 / 60) {
          const step = Math.min(left, 1 / 60);
          u.speed += ((wants - u.up) * 90 - u.speed * 12) * step;
          u.up += u.speed * step;
        }
      } else {
        u.t = still ? 0 : Math.min(u.t, SHUTS_FROM) - passed;
        u.isOpening = false;
        if (u.t <= 0) all.set(id, null);
      }
    }
    for (const [id, u] of all) {
      if (!u && !life.people.some((p) => p.id === id)) all.delete(id);
      if (u) place(u);
    }
    open = [...all.values()].filter(Boolean);
  }

  /** Where everything about it is in this picture. */
  function place(u) {
    const step = stepOf(u);
    const risen = ease(Math.min(1, u.t / RISE));
    const full = u.up + UMBRELLA.cuts.at(-1)[3] - 1; // its top, in cells over his feet
    const high = between(u.tall - 4, full, risen) + (u.t >= RISE + SPREAD && u.t < SHUTS_FROM ? 1 : 0);
    const sway = still ? 0 : Math.round(Math.sin(time * 0.8 + u.seed) * 1.1 * risen);
    const picture = people.umbrella(JACKETS[u.from === true ? "red" : jacketOf(String(u.from))]);
    const [, , width] = UMBRELLA.cuts[step];
    Object.assign(u, {
      step, risen, picture, middle: u.x + MIDDLE + sway, top: u.y - Math.round(high), grip: u.x + between(MIDDLE, GRIP, risen),
      left: u.x + MIDDLE + sway - (width >> 1), roof: picture.roofs[step], eaves: picture.eaves[step],
    });
  }

  // ---- drawing --------------------------------------------------------------------------

  function drawPole(u) {
    const [from, to] = [u.top + 4, u.y - 2];
    const runs = []; // rows with the same column
    for (let y = from; y <= to; y += 1) {
      const x = Math.round(between(u.middle, u.grip, (y - from) / (to - from)));
      if (runs.at(-1)?.x === x) runs.at(-1).rows += 1;
      else runs.push({ x, y, rows: 1 });
    }
    for (const { x, y, rows } of runs) dot(x - 1, y, 4, rows, POLE.edge);
    for (const { x, y, rows } of runs) dot(x, y, 1, rows, POLE.light);
    for (const { x, y, rows } of runs) dot(x + 1, y, 1, rows, POLE.dark);
    for (const { x, y, rows } of runs) {
      for (let row = y; row < y + rows; row += 1) if ((to - row) % POLE.every === POLE.every - 1) dot(x, row, 2, 1, POLE.knot);
    }
  }

  function drawBehind(u) {
    drawPole(u);
    const [x, y, width, height] = UMBRELLA.cuts[u.step];
    g.drawImage(u.picture.sheet, x, y, width, height, u.left, u.top, width, height);
    if (still) return;
    if (isOpen(u)) drawSplashes(u);
    TIPS.forEach((tip, i) => { if (Math.abs(tip) > 15) drawBead(u, tip, i); });
  }

  /** What falls between him and us. */
  function drawInFront(u) {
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
    if (!isOpen(u)) return;
    const x = u.middle + tip;
    const eave = u.eaves[x - u.left];
    const from = u.top + eave + 1;
    const ground = u.y + (Math.abs(tip) < 15 ? 5 : 1);
    const falls = Math.sqrt((2 * Math.max(1, ground - from)) / PULL);
    const t = wrap(now() + i * 0.83 + u.seed, 2.1 + i * 0.17);
    if (t < 0.5) {
      const part = 0.3 + t * 1.4;
      dot(u.middle + tip * part, u.top + between(4, eave, part ** 1.6), 1, 1, WET);
    } else if (t < 0.75) dot(x, from, 1, t < 0.62 ? 1 : 2, WET);
    else if (t < 0.75 + falls) dot(x, from + (PULL / 2) * (t - 0.75) ** 2, 1, 2, WET);
    else if (t < 1.05 + falls && life.ground.isFree(x, ground)) {
      const wide = t < 0.85 + falls ? 1 : 2;
      dot(x - wide, ground, 1, 1, RING);
      dot(x + wide, ground, 1, 1, RING);
      dot(x - wide + 1, ground + 1, wide * 2 - 1, 1, RING);
      if (wide === 2) dot(x - 1, ground - 1, 3, 1, RING);
    }
  }

  return {
    update,
    /** The dry place under each, right on the ground. */
    drawShadows() {
      if (!shadow) {
        shadow = layer(37, 9);
        const c = shadow.getContext("2d");
        for (const [smaller, rows] of [[0, 0], [5, 2]]) {
          c.fillStyle = "rgba(16, 8, 40, 0.2)";
          DRY.forEach((half, y) => { if (y >= rows && y < 9 - rows) c.fillRect(18 - half + smaller, y, (half - smaller) * 2 + 1, 1); });
        }
      }
      for (const u of open) {
        g.globalAlpha = u.step / (UMBRELLA.cuts.length - 1);
        g.drawImage(shadow, u.x + MIDDLE - 18, Math.round(u.foot) - 4);
        g.globalAlpha = 1;
      }
    },
    /** What is drawn and the line on the ground where it stands, as outside.js sorts it. `above`: only those that reach above this row. */
    parts: (above = Infinity) => open.filter(({ top }) => top < above).flatMap((u) => [[u.foot - 0.01, () => drawBehind(u)], [u.foot + 0.01, () => drawInFront(u)]]),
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
    isDry: (column, row) => open.some((u) => Math.abs(row - u.foot) < 5 && Math.abs(column - u.x - MIDDLE) <= 18),
    /** How high it is over somebody's feet, 0 without one. */
    heightOf: ({ id }) => (all.get(id) ? all.get(id).y - all.get(id).top : 0),
    has: ({ id }) => Boolean(all.get(id)),
    /** He looks up at it. */
    isNew: ({ id }) => time - (all.get(id)?.opened ?? -9) < LOOKS,
  };
}
