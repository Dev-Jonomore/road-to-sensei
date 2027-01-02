// src/scene/pixel/places/grove/alive.js: what only this place has: the light, the fireflies, the spring, and a few that live here.
//
// outside.js asks whatever a place `brings` for these, each of them may be missing:
//   tick(step), things(): more to sort in from the back to the front, [foot line, paint]. hides(person): is drawn in here.
//   night(): instead of the dark from night.png. aim(x, y): where he really goes when somebody taps there.
//   nameAt(person): where the name goes of somebody it draws itself. hear(event), isDry: no rain from the sky, and no snow either, unless it says snows.
import { ON_HEADS } from "../../outside/people.js";
import { chance } from "../../outside/weather.js";
import { createFireflies } from "./fireflies.js";
import { createLight } from "./light.js";
import { PIECES } from "./pieces.js";
import { createSpring } from "./spring.js";

const REACH = 48; // cells, as far as he sees and so as far as he goes
const GRID = 3;
const SLICES = 8; // of a stalk that sways
const SHY = 34; // so close somebody may come to the frog
const BACK = 130; // and so far he has to be before it comes back
const HOP = 0.34; // seconds
const HOPS = 3;
const WARM = 84; // from so far away one sees that there is something

const wrap = (value, size) => ((value % size) + size) % size;

/** @param tools { g, place, art, life, view, people, sheetOf, dot, now, hear, still, weather, gift(): what lies on the flat rock } */
export function createAlive(tools) {
  const { g, place, art, life, view, dot, now, gift } = tools;
  const { finds, stalks, spots, rock } = place;
  const spring = createSpring(tools);
  const drawLight = createLight(tools);
  const flies = createFireflies({ routeTo: (from) => life.ground.route(from, spots.hot_spring.at) });
  const [machineX, machineY] = finds.drinks_machine.at;
  const frog = { gone: false, since: null };

  const piece = (name, left, top, { from = 0, rows, flip = false } = {}) => {
    const [x, y, wide, tall] = PIECES[name];
    const high = rows ?? tall - from;
    if (!flip) {
      g.drawImage(art.things, x, y + place.below + from, wide, high, Math.round(left), Math.round(top) + from, wide, high);
      return;
    }
    g.save();
    g.translate(Math.round(left) + wide, 0);
    g.scale(-1, 1);
    g.drawImage(art.things, x, y + place.below + from, wide, high, 0, Math.round(top) + from, wide, high);
    g.restore();
  };

  /** Thin and tall, further up it goes further. */
  function drawStalk({ name, at: [x, y], sways }) {
    const [, , wide, tall] = PIECES[name];
    if (x + wide < view.left || x - wide > view.left + view.width || y < view.top || y - tall > view.top + view.height) return;
    const swing = Math.sin(now() * (0.35 + sways * 0.35) + sways * 40) * 3.4 + Math.sin(now() * 0.9 + sways * 17) * 0.8;
    const slice = Math.ceil(tall / SLICES);
    for (let from = 0; from < tall; from += slice) {
      const high = 1 - (from + slice / 2) / tall;
      piece(name, x - (wide >> 1) + Math.round(swing * high ** 1.6), y - tall + 1, { from, rows: Math.min(slice, tall - from) });
    }
  }

  function drawCat() {
    const [x, y] = finds.sleeping_cat.at;
    const [, , wide, tall] = PIECES.sleeping_cat;
    const [left, top] = [x - (wide >> 1), y - tall + 1];
    dot(left + 2, y - 1, wide - 4, 3, "rgba(16, 8, 40, 0.45)");
    const sinks = wrap(now(), 4.2) > 2.4 ? 1 : 0;
    piece("sleeping_cat", left, top, { from: 9 });
    piece("sleeping_cat", left, top + sinks, { rows: 9 });
  }

  /** Away into the thicket, in three hops. */
  function drawFrog() {
    if (frog.gone) return;
    const { at: [x, y], flip } = finds.frog;
    const [, , wide, tall] = PIECES.frog;
    const t = frog.since === null ? 0 : (life.time - frog.since) / HOP;
    const away = flip ? -1 : 1;
    const high = t ? Math.abs(Math.sin(t * Math.PI)) * 9 : 0;
    const left = x + away * t * 9 - (wide >> 1);
    dot(left + 3, y - 1, wide - 6, 2, "rgba(16, 8, 40, 0.45)");
    piece("frog", left, y - tall + 1 - high, { flip: away < 0 });
    if (!t && wrap(now(), 3.4) < 0.5) dot(left + 5, y - 5, 6, 2, "#d9e6a0"); // it takes a breath
  }

  /** It hardly gets through the leaves: single drops that fall off them. */
  function drawDrops() {
    for (let i = 0; i < 9; i += 1) {
      const turn = now() / 1.9 + i * 0.731;
      const t = wrap(turn, 1);
      const [x, y] = [wrap(i * 271 + Math.floor(turn) * 97, place.size[0]), wrap(i * 433 + Math.floor(turn) * 151, place.size[1])];
      if (t < 0.28) dot(x, y - 34 + (t / 0.28) ** 2 * 34, 1, 3, "rgba(190, 210, 255, 0.5)");
      else if (t < 0.42 && life.ground.isFree(x, y)) dot(x - (t < 0.34 ? 1 : 2), y, t < 0.34 ? 3 : 5, 1, "rgba(214, 222, 255, 0.4)");
    }
  }

  /** In the winter it's too much for a leaf now and then: a clump slips off, and there's a puff. Always somewhere near him. */
  const slips = [0, 1, 2].map(() => ({ turn: null }));
  function drawSlips() {
    slips.forEach((slip, i) => {
      const turns = now() / 3.7 + i * 0.37;
      const t = wrap(turns, 1) * 3.7;
      if (slip.turn !== Math.floor(turns)) {
        const { x, y } = life.me();
        const seed = Math.floor(turns) * 7 + i * 31;
        Object.assign(slip, { turn: Math.floor(turns), x: Math.round(x - 44 + chance(seed) * 88), y: Math.round(y - 26 + chance(seed + 1) * 52) });
      }
      const falls = 0.62;
      const high = 46 * (1 - (t / falls) ** 2);
      if (t < falls) {
        dot(slip.x - 2, slip.y - high - 2, 4, 3, "#d8def8");
        dot(slip.x - 1, slip.y - high - 3, 3, 1, "#f3f5ff");
        for (const k of [1, 2, 3]) if (t > k * 0.07) dot(slip.x + ((k * 5) % 7) - 3, slip.y - 46 * (1 - ((t - k * 0.07) / falls) ** 2) - 3, 1, 1, "#d8def8");
      } else if (t < falls + 0.6) {
        const u = (t - falls) / 0.6;
        const color = `rgba(226, 232, 255, ${(Math.ceil((1 - u) * 5) * 0.16).toFixed(2)})`;
        for (const [dx, dy] of [[-1, 0], [1, 0], [-0.7, -0.6], [0.7, -0.6], [0, -0.9]]) dot(slip.x + dx * (2 + u * 7) - 1, slip.y + dy * (1 + u * 6), 3, 2, color);
      }
      if (t > falls) {
        g.globalAlpha = Math.ceil(Math.min(1, (3.7 - t) / 1.2) * 5) / 5;
        dot(slip.x - 3, slip.y, 7, 2, "#b8c0ea");
        dot(slip.x - 2, slip.y - 1, 4, 1, "#d8def8");
        g.globalAlpha = 1;
      }
    });
  }

  function drawGift() {
    const { cut: [x, y, wide, tall] } = ON_HEADS[gift()];
    dot(rock[0] - 6, rock[1] - 14, 13, 2, "rgba(16, 8, 40, 0.4)");
    g.drawImage(tools.people.heads, x, y, wide, tall, rock[0] - (wide >> 1), rock[1] - 13 - tall, wide, tall);
  }

  function tick(step) {
    const me = life.me();
    spring.tick(step);
    flies.tick(step, me, Boolean(me.sits) && !spring.isHere(me), spring.isHere(me));
    if (!finds.frog) return;
    const far = Math.hypot(me.x - finds.frog.at[0], me.y - finds.frog.at[1]);
    if (frog.since === null && !frog.gone && far < SHY) frog.since = life.time;
    if (frog.since !== null && life.time - frog.since > HOP * HOPS) Object.assign(frog, { gone: true, since: null });
    if (frog.gone && far > BACK) frog.gone = false;
  }

  /**
   * He doesn't know more than he sees. From all the ground that his lamp reaches and that he gets to without leaving its
   * light, the piece closest to where somebody tapped. Undefined: he sees it, so he simply goes there.
   */
  function aim(x, y) {
    const me = life.me();
    if (spring.isHere(me) && spring.isHere({ x, y: y + 8 })) return undefined;
    const start = life.ground.closest(me.x, me.y);
    const seen = new Set(["0 0"]);
    const line = [[0, 0]];
    for (const [column, row] of line) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const [nextX, nextY] = [column + dx, row + dy];
        const key = `${nextX} ${nextY}`;
        if (seen.has(key) || Math.hypot(nextX, nextY) * GRID > REACH || !life.ground.isFree(start[0] + nextX * GRID, start[1] + nextY * GRID)) continue;
        seen.add(key);
        line.push([nextX, nextY]);
      }
    }
    const points = line.map(([column, row]) => [start[0] + column * GRID, start[1] + row * GRID]);
    const isReached = ([toX, toY]) => points.some((point) => Math.hypot(point[0] - toX, point[1] - toY) < GRID);
    const isHit = ({ tap: [x0, y0, x1, y1], at }) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && isReached(at);
    if (Object.values(spots).some(isHit) || isReached([x, y])) return undefined;
    const far = Math.hypot(x - me.x, y - me.y);
    const part = Math.min(1, REACH / far);
    const [toX, toY] = [me.x + (x - me.x) * part, me.y + (y - me.y) * part];
    return points.sort((a, b) => Math.hypot(a[0] - toX, a[1] - toY) - Math.hypot(b[0] - toX, b[1] - toY))[0];
  }

  return {
    isDry: true,
    tick,
    aim,
    hides: spring.hides,
    nameAt: spring.nameAt,
    hear({ type, where, who }) {
      if (type === "arrived" && where === "hot_spring" && who === "me") life.me().bathes = [life.me().x, life.me().y];
    },
    things: () => [
      ...(finds.signpost ? [[finds.signpost.at[1], () => {
        const { at: [x, y], flip } = finds.signpost;
        const [, , wide, tall] = PIECES.signpost;
        piece("signpost", flip ? x - wide + 8 : x - 8, y - tall + 1, { flip });
      }]] : []),
      ...(finds.sleeping_cat ? [[finds.sleeping_cat.at[1], drawCat]] : []),
      ...(finds.frog ? [[finds.frog.at[1], drawFrog]] : []),
      ...(ON_HEADS[gift()] ? [[rock[1] + 0.1, drawGift]] : []),
      ...stalks.map((stalk) => [stalk.at[1] + 0.2, () => drawStalk(stalk)]),
      ...spring.things(),
      ...(tools.still || tools.weather.kind === "clear" ? [] : [[place.size[1], tools.weather.kind === "snow" ? drawSlips : drawDrops]]),
    ],
    night() {
      const me = life.me();
      const [x0, y0, x1, y1] = place.clearing;
      const far = Math.hypot(Math.max(x0 - me.x, 0, me.x - x1), Math.max(y0 - me.y, 0, me.y - y1));
      const near = Math.max(0, Math.min(1, 1 - (far - 6) / WARM));
      const warm = near * near * (3 - 2 * near);
      const lamps = life.people.filter((p) => !p.gone && (p.mine || p.sits)).map((p) => {
        const [x, y] = spring.placeOf(p);
        return { x, y: y - 14 - p.lift };
      });
      drawLight({ lamps, flies: flies.all(), machine: [machineX, machineY - 32], glows: tools.machine.light, warm, time: now() });
    },
    /** For the tests. */
    get flies() { return flies.count; },
  };
}
