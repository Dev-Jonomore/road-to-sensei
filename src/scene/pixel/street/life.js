// src/scene/pixel/street/life.js: who is on the street and where they go. Nothing is drawn in here.
//
// One of them is you. Nobody makes you wait: the others step aside, turn around on the bridge or stand still
// until you are past. Everybody else has a generator that says what he does, as in the tea room.
import { WIDE, createSlide } from "../door.js";
import { PLACES } from "./places.js";
import { createGround, isClose } from "./walk.js";

const SPEED = 64; // cells a second, yours
const STRIDE = 5.5; // cells a step
const TOUCH = [10, 4]; // closer than this two people would stand in each other
const ROOM = [12, 5]; // what the others keep between each other
const AIR = [18, 11]; // and so much when they stand around: nobody hides behind anybody
const DARK = 0.38; // seconds until the picture is dark, and until it is bright again
const SHRUG = 1.1;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.8, 0.6], [-0.8, 0.6], [0.8, -0.6], [-0.8, -0.6]];
const { bridge: LANE, spots: SPOTS, doors: DOORS } = PLACES;
const AHEAD = 32; // cells before a door at which it opens for him: half a second
const INDOORS = 9; // cells behind a door he stops at, while the picture goes dark

const inside = ([x0, y0, x1, y1], x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
const isOnBridge = (p) => inside(LANE, p.x, p.y);
/** The door in whose opening this point is. */
const doorAt = (x, y) => Object.keys(DOORS).find((name) => inside(DOORS[name].opening, x, y));

export function createLife(mask, emit) {
  const ground = createGround(mask);
  const life = { time: 0, people: [], dark: 0, ground, closed: [] };
  life.doors = Object.fromEntries(Object.keys(DOORS).map((name) => [name, createSlide()]));
  let keys = [0, 0];

  const me = () => life.people.find((p) => p.mine);
  const othersOf = (p) => life.people.filter((other) => other !== p);

  function look(p, dx, dy) {
    // A bit of a lead for the way he already looks, so that he does not flicker on a diagonal.
    const lead = p.face === "side" ? 1.25 : 0.8;
    if (Math.abs(dx) * lead > Math.abs(dy)) Object.assign(p, { face: "side", flip: dx < 0 });
    else p.face = dy < 0 ? "back" : "front";
  }

  function put(p, x, y) {
    const far = Math.hypot(x - p.x, y - p.y);
    Object.assign(p, { x, y, walked: p.walked + far, movedAt: far > 0.01 ? life.time : p.movedAt });
    // The bridge is an arch: in its middle one walks a bit higher.
    const t = (y - LANE[1]) / (LANE[3] - LANE[1]);
    p.lift = isOnBridge(p) ? Math.sin(t * Math.PI) * 5 : 0;
  }

  // ---- making room ------------------------------------------------------------

  /** Moves somebody out of your way, by as much as it takes. False when there is no room at all. */
  function push(p, at) {
    for (let far = 1; far <= 14; far += 1) {
      const free = SIDES.map(([dx, dy]) => [p.x + dx * far, p.y + dy * far * 0.7])
        .filter((to) => ground.isFree(...to) && !doorAt(...to) && !isClose(at, to, TOUCH) && !othersOf(p).some((o) => !o.mine && isClose([o.x, o.y], to, TOUCH)));
      if (!free.length) continue;
      const [x, y] = free[0];
      look(p, x - p.x, y - p.y);
      put(p, x, y);
      p.way = [];
      p.again = life.time + 0.8;
      return true;
    }
    return false;
  }

  function mayStep(p, x, y) {
    // Nobody walks through a door that is not open yet, and the others have no business in there.
    const door = doorAt(x, y);
    if (door && !doorAt(p.x, p.y) && (!p.mine || life.doors[door].open < WIDE)) return false;
    if (p.mine) {
      for (const other of othersOf(p)) {
        if (isClose([x, y], [other.x, other.y], TOUCH) && !push(other, [x, y])) {
          // Nobody can move: wait a moment, then go on all the same. Nobody is ever stuck.
          p.stuck = (p.stuck ?? 0) + life.step;
          return p.stuck > 0.6;
        }
      }
      p.stuck = 0;
      return true;
    }
    const comes = me();
    if (inside(LANE, x, y) && !isOnBridge(p) && (othersOf(p).some(isOnBridge) || headsForBridge(comes))) return false;
    return !othersOf(p).some((other) => isClose([x, y], [other.x, other.y], ROOM)
      && Math.hypot(other.x - x, other.y - y) < Math.hypot(other.x - p.x, other.y - p.y));
  }

  function headsForBridge(p) {
    if (!p) return false;
    if (isOnBridge(p)) return true;
    const near = inside([LANE[0] - 26, LANE[1] - 34, LANE[2] + 26, LANE[3] + 40], p.x, p.y);
    return near && (p.way.some(([x, y]) => inside([LANE[0] - 4, LANE[1] - 4, LANE[2] + 4, LANE[3] + 4], x, y)) || (p.y < LANE[1] ? keys[1] > 0 : keys[1] < 0));
  }

  /** You come towards somebody: he goes one step to the side and looks at you until you are past. */
  function stepAside(p) {
    const you = me();
    if (!you || p.aside || isOnBridge(p) || life.time - you.movedAt > 0.1) return;
    const [dx, dy] = you.heads;
    const [ox, oy] = [p.x - you.x, p.y - you.y];
    const along = ox * dx + oy * dy;
    const beside = Math.hypot(ox - dx * along, (oy - dy * along) * 1.6);
    if (along < 2 || along > 34 || beside > 12) return;
    const places = SIDES.flatMap(([sx, sy]) => [14, 20].map((far) => [p.x + sx * far, p.y + sy * far * 0.8]))
      .filter((to) => ground.isClear([p.x, p.y], to))
      .filter((to) => !othersOf(p).some((o) => isClose([o.x, o.y], to)))
      .map((to) => {
        const [tx, ty] = [to[0] - you.x, to[1] - you.y];
        const on = tx * dx + ty * dy;
        return { to, room: Math.min(18, Math.hypot(tx - dx * on, (ty - dy * on) * 1.6)) - Math.hypot(to[0] - p.x, to[1] - p.y) * 0.1 };
      })
      .sort((a, b) => b.room - a.room);
    if (places.length && places[0].room > beside - 1) p.aside = { to: places[0].to, until: life.time + 1.2 };
  }

  /** Somebody stands too close to him: he looks for a place of his own. */
  function giveRoom(p) {
    if (p.aside || p.way.length || isOnBridge(p)) return;
    const from = [p.x, p.y];
    const isFull = (at) => othersOf(p).some((o) => !o.gone && isClose(at, [o.x, o.y], AIR));
    if (!isFull(from)) return;
    const [to] = [12, 18, 24, 32].flatMap((far) => SIDES.map(([dx, dy]) => [p.x + dx * far, p.y + dy * far * 0.8]))
      .filter((at) => ground.isClear(from, at) && !isFull(at) && !inside(LANE, ...at));
    if (to) p.aside = { to, until: life.time + 0.8 };
  }

  // ---- the doors ------------------------------------------------------------------

  /** Is he on his way through this door, and close to it? */
  function wantsIn(p, name) {
    const { opening: [left, top, right, bottom] } = DOORS[name];
    if (inside(DOORS[name].opening, p.x, p.y) || p.comesOut === name) return true;
    if (!p.mine || p.busy || p.y < top) return false;
    if (keys[0] || keys[1]) {
      // Where the keys take him. Along the wall he feels his way in, so a bit beside it counts there.
      const x = p.x + keys[0] * (p.y - bottom);
      const beside = p.y < bottom + 8 ? 12 : 4;
      return keys[1] < 0 && p.y < bottom + AHEAD && x > left - beside && x < right + beside;
    }
    let far = 0;
    let from = [p.x, p.y];
    for (const to of p.way) {
      far += Math.hypot(to[0] - from[0], to[1] - from[1]);
      from = to;
    }
    return p.way.length > 0 && far < AHEAD && inside(DOORS[name].opening, ...from);
  }

  function moveDoors(step) {
    for (const [name, slide] of Object.entries(life.doors)) {
      const { opening: [left, top, right, bottom] } = DOORS[name];
      const turns = slide.tick(step, {
        wants: life.people.some((p) => wantsIn(p, name)),
        passes: life.people.some((p) => inside([left, top - 2, right, bottom + 1], p.x, p.y)),
        isLit: !life.closed.includes(name),
        isHung: !life.closed.includes(name),
      });
      if (turns !== null) emit({ type: "door", where: name, opens: turns });
    }
    // The opening is hardly wider than he is: in front of it he comes to its middle.
    const p = me();
    const name = p && doorAt(p.x, p.y - 4);
    if (name) p.x += Math.max(-step * 50, Math.min(step * 50, SPOTS[name].at[0] - p.x));
  }

  // ---- walking ------------------------------------------------------------------

  /** One step along his way. True when he is there. */
  function follow(p, speed) {
    let left = speed * life.step;
    while (p.way.length) {
      const [toX, toY] = p.way[0];
      const far = Math.hypot(toX - p.x, toY - p.y);
      const part = far <= left ? 1 : left / far;
      const [x, y] = [p.x + (toX - p.x) * part, p.y + (toY - p.y) * part];
      if (far > 0.5) {
        look(p, toX - p.x, toY - p.y);
        p.heads = [(toX - p.x) / far, (toY - p.y) / far];
      }
      if (!mayStep(p, x, y)) return false;
      put(p, x, y);
      if (part < 1) return false;
      left -= far;
      p.way.shift();
    }
    return true;
  }

  const standing = (p) => othersOf(p).map((o) => [o.x, o.y]);
  const isCrossed = (p) => {
    let from = [p.x, p.y];
    let far = 0;
    for (const to of p.way) {
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
      for (let at = 0; at < long && far < 50; at += 4, far += 4) {
        const here = [from[0] + ((to[0] - from[0]) * at) / long, from[1] + ((to[1] - from[1]) * at) / long];
        if (othersOf(p).some((o) => isClose(here, [o.x, o.y]))) return true;
      }
      from = to;
    }
    return false;
  };

  function* walk(p, to, speed = SPEED) {
    p.way = ground.route([p.x, p.y], to, standing(p));
    let look = life.time + 0.3;
    let waits = 0;
    for (;;) {
      if (!p.mine) {
        while (p.aside || life.time < (p.again ?? 0)) yield;
        // Somebody stands where he wanted to go: near enough.
        if (Math.hypot(to[0] - p.x, to[1] - p.y) < 30 && othersOf(p).some((o) => isClose(to, [o.x, o.y], AIR))) {
          p.way = [];
          return true;
        }
        if (!p.way.length && Math.hypot(to[0] - p.x, to[1] - p.y) > 4) p.way = ground.route([p.x, p.y], to, standing(p));
      }
      const before = p.walked;
      if (follow(p, speed)) return true;
      waits = p.walked === before ? waits + life.step : 0;
      if ((life.time > look && isCrossed(p)) || waits > 0.7) {
        p.way = ground.route([p.x, p.y], to, standing(p));
        look = life.time + 0.3;
        waits = 0;
      }
      yield;
    }
  }

  function* pause(seconds) {
    for (const end = life.time + seconds; life.time < end - 1e-6;) yield;
  }

  // ---- you ------------------------------------------------------------------------

  const tell = (type, p, where) => emit({ type, who: p.id, where });
  const leadsFrom = (p) => Object.keys(SPOTS).find((name) => SPOTS[name].zone && inside(SPOTS[name].zone, p.x, p.y));

  /** The picture goes dark, and he comes back in where he went out. In the game the next screen begins there. */
  function* leave(p, name) {
    const from = [p.x, p.y];
    Object.assign(p, { busy: true, way: [] });
    const door = DOORS[name];
    for (let t = door ? -0.2 : 0; t < DARK; t += life.step) {
      life.dark = Math.max(0, Math.min(1, t / DARK));
      // Over the threshold into the light, and the door shuts behind him.
      if (door && p.y > door.line - INDOORS) put(p, p.x, p.y - SPEED * life.step);
      yield;
    }
    life.dark = 1;
    const stays = emit({ type: "leaves", who: p.id, where: name });
    while (stays === true) yield;
    yield* pause(0.25);
    yield* comeIn(p, name, from);
  }

  function* comeIn(p, name, from) {
    const { at, out } = SPOTS[name];
    Object.assign(p, { busy: true, way: [] });
    put(p, ...from);
    // Back onto the street on the line he left it.
    p.way = ground.route(from, [out[0] + (at[0] === out[0] ? from[0] - at[0] : 0), out[1] + (at[1] === out[1] ? from[1] - at[1] : 0)]);
    if (DOORS[name]) {
      put(p, from[0], DOORS[name].line - INDOORS);
      p.way.unshift(from);
      p.comesOut = name;
    }
    for (let t = 0; p.way.length || t < DARK; t += life.step) {
      if (p.comesOut && p.y > from[1]) p.comesOut = null;
      life.dark = Math.max(0, 1 - t / DARK);
      follow(p, SPEED);
      yield;
    }
    life.dark = 0;
    p.busy = false;
    tell("comes", p, name);
  }

  function* visit(p, where) {
    const spot = SPOTS[where];
    yield* walk(p, spot ? spot.at : where);
    if (!spot) return;
    if (spot.leads) {
      yield* leave(p, where);
      return;
    }
    p.face = spot.face ?? p.face;
    tell("arrived", p, where);
    if (where !== "dark_lamp") return;
    yield* pause(0.25);
    p.shrugs = life.time;
    tell("shrugs", p, where);
    yield* pause(SHRUG);
  }

  function* pet(p, cat) {
    yield* walk(p, ground.closest(cat.at[0] + (cat.side ?? 0), cat.at[1] + 4));
    look(p, cat.at[0] - p.x, 0);
    emit({ type: "pets", who: p.id, where: cat.name });
  }

  /** The keys: straight on, and along the wall where there is one. */
  function steered(p) {
    const long = Math.hypot(...keys);
    const reach = (SPEED * life.step) / long;
    const [dx, dy] = [keys[0] * reach, keys[1] * reach];
    look(p, dx, dy);
    p.heads = [keys[0] / long, keys[1] / long];
    const tries = [[dx, dy], [dx, 0], [0, dy]];
    // In front of a corner he feels his way around it.
    for (let k = 1; k <= 8; k += 1) {
      if (!dy) tries.push([0, k], [0, -k]);
      if (!dx) tries.push([k, 0], [-k, 0]);
    }
    const isOpen = ([x, y], i) => {
      if (!x && !y) return false;
      if (i < 3) return ground.isFree(p.x + x, p.y + y);
      const reaches = ground.isFree(p.x + x + Math.sign(dx) * 2, p.y + y + Math.sign(dy) * 2);
      return reaches && ground.isFree(p.x + Math.sign(x), p.y + Math.sign(y));
    };
    const at = tries.findIndex(isOpen);
    if (at < 0) return;
    let [x, y] = tries[at];
    if (at > 2) [x, y] = [Math.sign(x) * Math.min(Math.abs(x), SPEED * life.step), Math.sign(y) * Math.min(Math.abs(y), SPEED * life.step)];
    if (mayStep(p, p.x + x, p.y + y)) put(p, p.x + x, p.y + y);
  }

  // ---- the others -------------------------------------------------------------------

  const near = ([x, y], wide, tall) => ground.closest(x + (Math.random() - 0.5) * wide, y + (Math.random() - 0.5) * tall);

  function* strolls(p) {
    const row = LANE[1] - 34;
    for (;;) {
      for (const x of [LANE[0] + 30, LANE[0] - 84]) {
        yield* walk(p, near([x, row], 20, 12), 20);
        p.face = Math.random() < 0.6 ? "front" : p.face;
        yield* pause(1.5 + Math.random() * 3);
      }
    }
  }

  /** Over the bridge, down the path, back again. When you come towards him there he runs back. */
  function* runs(p) {
    const north = [[LANE[0] - 26, LANE[1] - 14], [LANE[2] + 50, LANE[1] - 12]];
    const south = [[LANE[0] + 2, LANE[3] + 60], [LANE[2] + 14, LANE[3] + 128], [LANE[0], LANE[3] + 74]];
    let down = true;
    for (;;) {
      const goals = down ? south : north;
      const way = walk(p, near(goals[Math.floor(Math.random() * goals.length)], 6, 6), 82);
      let turned = false;
      while (!way.next().done) {
        const you = me();
        const isAtBridge = inside([LANE[0] - 8, LANE[1] - 26, LANE[2] + 8, LANE[3] + 30], p.x, p.y) && (isOnBridge(p) || (p.y < LANE[1]) === down);
        if (isAtBridge && headsForBridge(you) && (you.y > p.y) === down) {
          turned = true;
          break;
        }
        yield;
      }
      if (!turned) {
        p.face = "front";
        yield* pause(0.4 + Math.random() * 1.6);
      }
      down = !down;
    }
  }

  /** Comes from the market, looks into the pots, goes back. */
  function* shops(p) {
    const [x, y] = SPOTS.market_road.at;
    for (;;) {
      yield* walk(p, near([SPOTS.ramen_stand.at[0] + 46, y - 8], 14, 6), 34);
      p.face = "back";
      yield* pause(4 + Math.random() * 4);
      yield* walk(p, near([LANE[2] + 48, y + 6], 30, 8), 34);
      p.face = "front";
      yield* pause(3 + Math.random() * 3);
      yield* walk(p, [x - 2, y + 10], 34);
      // Out of the picture, and after a while back in, when nobody stands there.
      p.gone = true;
      p.y = -99;
      yield* pause(6 + Math.random() * 6);
      while (othersOf(p).some((o) => Math.hypot(o.x - x, o.y - y) < 40)) yield;
      put(p, x - 2, y - 4);
      p.gone = false;
    }
  }

  const BRAINS = { strolls, runs, shops };

  // ---- the clock ----------------------------------------------------------------------

  function* asideThenOn(p) {
    p.way = [p.aside.to];
    while (!follow(p, 70)) {
      if (life.time > p.aside.until) break;
      yield;
    }
    const you = me();
    p.way = [];
    look(p, you.x - p.x, you.y - p.y);
    while (life.time < p.aside.until && Math.hypot(you.x - p.x, you.y - p.y) < 30) yield;
    p.aside = null;
  }

  function tick(step) {
    life.time += step;
    life.step = step;
    for (const p of life.people) {
      if (p.mine && !p.busy && (keys[0] || keys[1])) {
        Object.assign(p, { does: null, way: [], steered: true });
        steered(p);
      } else if (p.mine) {
        if (p.does?.next().done) p.does = null;
      } else if (!p.gone || p.does) {
        if (!p.gone) {
          stepAside(p);
          giveRoom(p);
        }
        if (p.aside) {
          p.moves ??= asideThenOn(p);
          if (p.moves.next().done) p.moves = null;
        } else p.does.next();
      }
      if (p.mine && !p.busy) {
        const name = leadsFrom(p);
        if (name && (p.steered || !p.does)) {
          p.does = leave(p, name);
          p.does.next(); // starts at once, or a key that is still held would stop him in the door
        }
        p.steered = false;
      }
    }
    moveDoors(step);
    for (const p of life.people) p.walks = life.time - p.movedAt < step * 1.5;
  }

  return Object.assign(life, {
    tick,
    me,
    shrug: SHRUG,
    /** Which of four pictures of a step: step, stand, other step, stand. */
    stride: (p) => (life.time - p.movedAt > 0.05 ? 1 : Math.floor(p.walked / STRIDE) % 4),
    steer(dx, dy) { keys = [dx, dy]; },
    /** A spot by its name, or a point. While the picture is dark nobody listens. */
    go(where) {
      const p = me();
      if (!p || p.busy || (typeof where === "string" && !SPOTS[where])) return false;
      p.does = visit(p, where);
      return true;
    },
    pet(cat) {
      const p = me();
      if (p && !p.busy) p.does = pet(p, cat);
    },
    add({ id, look: who, at, does, ...rest }) {
      const p = { id, look: who, x: at[0], y: at[1], lift: 0, face: "front", flip: false, walked: 0, movedAt: -9, heads: [0, 1], way: [], shrugs: -9, ...rest };
      p.does = BRAINS[does]?.(p) ?? null;
      put(p, p.x, p.y);
      life.people.push(p);
      return p;
    },
    /** Out of a door or an edge, out of the dark. */
    arrive(name) {
      const p = me();
      life.dark = 1;
      p.does = comeIn(p, name, SPOTS[name].at);
    },
  });
}
