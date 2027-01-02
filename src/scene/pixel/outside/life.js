// src/scene/pixel/outside/life.js: who is out there and where they go. Nothing is drawn in here.
//
// One of them is you. Nobody steps aside for anybody: you walk around the others, and they walk around you. Only
// when two people really can't get past each other do they squeeze through, so nobody is ever stuck.
// Everybody else has a generator that says what he does, as in the tea room.
import { createSlide } from "../door.js";
import { headOf } from "./people.js";
import { createGround, isClose } from "./walk.js";

const SPEED = 64; // cells a second, yours
const STRIDE = 5.5; // cells a step
const TOUCH = [10, 4]; // closer than this two people would stand in each other
const APART = [12, 5]; // what the others keep between each other
const PATIENCE = { mine: 0.7, theirs: 2.5 }; // seconds in front of somebody who doesn't move, until he squeezes past
const DARK = 0.38; // seconds until the picture is dark, and until it is bright again
const SHRUG = 1.1;
const WAKES = 0.4; // seconds he sits there with his eyes open before everything falls off his head,
const STARES = 2.3; // and looks at it. Who wants him to go on at once asks twice
const NEAR = [24, 26]; // from here on he can use something
const TALKS = 26; // as long as you're this close, somebody you went to stays
const AWAY = [8, 20]; // seconds somebody is gone who left the picture
const AHEAD = 32; // cells before a door at which it opens for him: half a second
const ROLLS_UP = 18; // and so many more when the curtain has to go up first
const INDOORS = 9; // cells behind a door he stops at, while the picture goes dark

const inside = ([x0, y0, x1, y1], x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
const between = ([from, to]) => from + Math.random() * (to - from);

/**
 * @param place one of MAP
 * @param ways  its line in WAYS
 * @param mask  walk.png, as getImageData gives it
 * @param closedShops  the doors with the curtain down
 * @param asks  (id) => whether this one wants something, so that he can go up to them like to a friend
 * @param emit  hears what happens. Answer "leaves" with true and it stays dark
 */
export function createLife({ place, ways, mask, stops = {}, closedShops = [], asks = () => false }, emit) {
  const ground = createGround(mask);
  const { bridge, spots, doors = {} } = place;
  const life = { time: 0, step: 0, people: [], dark: 0, ground, closedShops };
  life.doors = Object.fromEntries(Object.keys(doors).map((name) => [name, createSlide({ closed: closedShops.includes(name) })]));
  let keys = [0, 0];
  let wish = null; // what he starts on as soon as he's out of the door

  const me = () => life.people.find((p) => p.mine);
  const othersOf = (p) => life.people.filter((other) => other !== p && !other.gone);
  const leadsOn = (name) => Boolean(spots[name].zone && ways[name] && ways[name] !== "ask");
  /** Ways out that don't lead anywhere yet: he can't step into them, by foot or by key. */
  const closed = Object.entries(spots).filter(([name, { zone }]) => zone && !leadsOn(name));
  const closedAt = (x, y) => closed.find(([, { zone }]) => inside(zone, x, y))?.[0];

  /** Where he stands to use it. In front of a closed way out that is one step before its end. */
  function standAt(name) {
    const { at, out, zone } = spots[name];
    if (!zone || leadsOn(name)) return at;
    const long = Math.hypot(at[0] - out[0], at[1] - out[1]);
    let last = out;
    for (let far = 0; far < long; far += 1) {
      const here = [out[0] + ((at[0] - out[0]) * (far + 3)) / long, out[1] + ((at[1] - out[1]) * (far + 3)) / long];
      if (closedAt(...here) || !ground.isFree(...here)) break;
      last = [out[0] + ((at[0] - out[0]) * far) / long, out[1] + ((at[1] - out[1]) * far) / long];
    }
    return last;
  }
  const stands = Object.fromEntries(Object.keys(spots).map((name) => [name, standAt(name)]));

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
    p.lift = bridge && inside(bridge, x, y) ? Math.sin(((y - bridge[1]) / (bridge[3] - bridge[1])) * Math.PI) * 5 : 0;
  }

  // ---- past each other ------------------------------------------------------------

  /** Somebody who is in the way of a step to x, y. Whoever moves apart from him is free to do so. */
  const inTheWay = (p) => othersOf(p).filter((other) => !other.soaks); // whoever is in the hot spring isn't on the ground
  const blockerAt = (p, x, y) => inTheWay(p).find((o) => isClose([x, y], [o.x, o.y], p.mine || o.mine ? TOUCH : APART)
    && Math.hypot(o.x - x, o.y - y) < Math.hypot(o.x - p.x, o.y - p.y));

  function maySqueeze(p) {
    p.stuck += life.step;
    return p.stuck > (p.mine ? PATIENCE.mine : PATIENCE.theirs);
  }

  function mayStep(p, x, y) {
    if (isShut(p, x, y)) return false;
    if (!blockerAt(p, x, y)) {
      p.stuck = 0;
      return true;
    }
    return maySqueeze(p);
  }

  // ---- the doors ------------------------------------------------------------------

  /** The door in whose opening this point is. */
  const doorAt = (x, y) => Object.keys(doors).find((name) => inside(doors[name].opening, x, y));

  /** Nobody steps into a door that is not open yet, and the others have no business in there. */
  function isShut(p, x, y) {
    const door = doorAt(x, y);
    return Boolean(door) && !doorAt(p.x, p.y) && (!p.mine || !life.doors[door].isFree);
  }

  /** Is he on his way through this door, and close to it? */
  function wantsIn(p, name) {
    const { opening: [left, top, right, bottom] } = doors[name];
    if (inside(doors[name].opening, p.x, p.y) || p.comesOut === name) return true;
    if (!p.mine || p.busy || p.y < top) return false;
    const ahead = AHEAD + (life.closedShops.includes(name) ? ROLLS_UP : 0);
    if (keys[0] || keys[1]) {
      // Where the keys take him. Along the wall he feels his way in, so a bit beside it counts there.
      const x = p.x + keys[0] * (p.y - bottom);
      const beside = p.y < bottom + 8 ? 12 : 4;
      return keys[1] < 0 && p.y < bottom + ahead && x > left - beside && x < right + beside;
    }
    let far = 0;
    let from = [p.x, p.y];
    for (const to of p.way) {
      far += Math.hypot(to[0] - from[0], to[1] - from[1]);
      from = to;
    }
    return p.way.length > 0 && far < ahead && inside(doors[name].opening, ...from);
  }

  function moveDoors(step) {
    for (const [name, slide] of Object.entries(life.doors)) {
      // Somebody sat down there earlier, and is in the picture all at once: then the door is, too.
      if (!slide.isFree && life.people.some((p) => p.sits && inside(doors[name].opening, p.x, p.y))) slide.openAtOnce();
      const turns = slide.tick(step, {
        wants: life.people.some((p) => wantsIn(p, name)),
        closed: life.closedShops.includes(name),
      });
      if (turns !== null) emit({ type: "door", where: name, opens: turns });
    }
    // The opening is hardly wider than he is: in front of it he comes to its middle.
    const p = me();
    const name = p && !p.sits && doorAt(p.x, p.y - 4);
    if (name) p.x += Math.max(-step * 50, Math.min(step * 50, spots[name].at[0] - p.x));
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
      if (far > 0.5) look(p, toX - p.x, toY - p.y);
      if (!mayStep(p, x, y)) return false;
      put(p, x, y);
      if (part < 1) return false;
      left -= far;
      p.way.shift();
    }
    return true;
  }

  const standing = (p) => inTheWay(p).map((o) => [o.x, o.y]);
  /** Does somebody stand on the next fifty cells of his way? */
  function isCrossed(p) {
    let from = [p.x, p.y];
    let far = 0;
    for (const to of p.way) {
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
      for (let at = 0; at < long && far < 50; at += 4, far += 4) {
        const here = [from[0] + ((to[0] - from[0]) * at) / long, from[1] + ((to[1] - from[1]) * at) / long];
        if (blockerAt(p, ...here)) return true;
      }
      from = to;
    }
    return false;
  }

  function* walk(p, to, speed = SPEED, mustGetThere = false) {
    const plan = () => { p.way = ground.route([p.x, p.y], to, standing(p)); };
    plan();
    let lookAt = life.time + 0.3;
    let waits = 0;
    for (;;) {
      while (isHeld(p)) yield;
      const before = p.walked;
      if (follow(p, speed)) return;
      waits = p.walked === before ? waits + life.step : 0;
      // Somebody stands where he wanted to go: near enough.
      if (waits > 0.2 && !mustGetThere && Math.hypot(to[0] - p.x, to[1] - p.y) < 24) {
        p.way = [];
        return;
      }
      if ((life.time > lookAt && isCrossed(p)) || waits > 0.4) {
        plan();
        lookAt = life.time + 0.3;
        waits = 0;
      }
      yield;
    }
  }

  function* pause(seconds) {
    for (const end = life.time + seconds; life.time < end - 1e-6;) yield;
  }

  // ---- you ------------------------------------------------------------------------

  const tell = (type, p, where, more) => emit({ type, who: p.id, where, at: [Math.round(p.x), Math.round(p.y)], ...more });
  const wayOutAt = (p) => Object.keys(spots).find((name) => leadsOn(name) && inside(spots[name].zone, p.x, p.y));

  /** The picture goes dark. Where he goes on is for whoever listens, and without an answer he comes back in there. */
  function* leave(p, name) {
    const from = [p.x, p.y];
    Object.assign(p, { busy: true, way: [] });
    const door = doors[name];
    for (let t = door ? -0.2 : 0; t < DARK; t += life.step) {
      life.dark = Math.max(0, Math.min(1, t / DARK));
      // Over the threshold into the light, and the door shuts behind him.
      if (door && p.y > door.line - INDOORS) put(p, p.x, p.y - SPEED * life.step);
      yield;
    }
    life.dark = 1;
    const stays = tell("leaves", p, name);
    while (stays === true) yield;
    yield* pause(0.25);
    yield* comeIn(p, name, from);
  }

  function* comeIn(p, name, from) {
    const { at, out } = spots[name];
    Object.assign(p, { busy: true, way: [], stuck: 0 });
    put(p, ...from);
    // Back out on the line he left it.
    p.way = ground.route(from, [out[0] + (at[0] === out[0] ? from[0] - at[0] : 0), out[1] + (at[1] === out[1] ? from[1] - at[1] : 0)]);
    if (doors[name]) {
      put(p, from[0], doors[name].line - INDOORS);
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
    const spot = spots[where];
    yield* walk(p, spot ? stands[where] : where, SPEED, Boolean(spot && leadsOn(where)));
    if (!spot) return;
    if (leadsOn(where)) {
      yield* leave(p, where);
      return;
    }
    yield* reach(p, where);
  }

  function* reach(p, where) {
    const { at, out, face, zone } = spots[where];
    if (zone) look(p, at[0] - out[0], at[1] - out[1]);
    else p.face = face ?? p.face;
    p.used = where;
    const isDark = where === "dark_lamp" || (zone && !ways[where]);
    tell("arrived", p, where);
    if (!isDark) return;
    yield* pause(0.25);
    p.shrugs = life.time;
    yield* pause(SHRUG);
  }

  function* pet(p, cat) {
    yield* walk(p, ground.closest(cat.at[0] + (cat.side ?? 0), cat.at[1] + 4));
    look(p, cat.at[0] - p.x, 0);
    tell("pets", p, cat.name);
  }

  /** Goes up to somebody, who waits for him. */
  function* meet(p, other) {
    Object.assign(other, { held: life.time + 12, greets: undefined });
    const places = [[17, 0], [-17, 0], [14, 9], [-14, 9], [0, 12], [0, -9]].map(([dx, dy]) => [other.x + dx, other.y + dy])
      .filter((at) => ground.isFree(...at) && !closedAt(...at))
      .sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.y) - Math.hypot(b[0] - p.x, b[1] - p.y));
    yield* walk(p, places[0] ?? [other.x, other.y]);
    if (other.gone || Math.hypot(other.x - p.x, other.y - p.y) > TALKS + 8) return;
    look(p, other.x - p.x, other.y - p.y);
    if (!other.sits) look(other, p.x - other.x, p.y - other.y);
    other.greets = life.time;
    tell("meets", p, undefined, { whom: other.id });
  }

  /** The keys: straight on, along the wall where there is one, and around whoever stands there. */
  function steer(p) {
    const long = Math.hypot(...keys);
    const far = SPEED * life.step;
    const [dx, dy] = [(keys[0] * far) / long, (keys[1] * far) / long];
    look(p, dx, dy);
    const shut = closedAt(p.x + dx, p.y + dy);
    if (shut && p.used !== shut) {
      p.does = reach(p, shut);
      p.uses = true;
      return;
    }
    const blocker = blockerAt(p, p.x + dx, p.y + dy);
    const tries = [[dx, dy], [dx, 0], [0, dy]];
    // In front of a corner he feels his way around it, and around people on the side where he already is.
    const first = blocker && (dy ? p.x < blocker.x : p.y < blocker.y) ? -1 : 1;
    for (let k = 1; k <= (blocker ? 12 : 8); k += 1) {
      if (!dy) tries.push([0, k * first], [0, -k * first]);
      if (!dx) tries.push([k * first, 0], [-k * first, 0]);
    }
    const isOpen = (x, y) => ground.isFree(x, y) && !closedAt(x, y) && !blockerAt(p, x, y);
    const at = tries.findIndex(([x, y], i) => {
      if (!x && !y) return false;
      if (i < 3) return isOpen(p.x + x, p.y + y);
      return isOpen(p.x + x + Math.sign(dx) * 2, p.y + y + Math.sign(dy) * 2) && isOpen(p.x + Math.sign(x), p.y + Math.sign(y));
    });
    if (at >= 0) {
      const [x, y] = tries[at].map((by) => Math.sign(by) * Math.min(Math.abs(by), far));
      p.stuck = 0;
      if (!isShut(p, p.x + x, p.y + y)) put(p, p.x + x, p.y + y);
    } else if (blocker && !isShut(p, p.x + dx, p.y + dy) && ground.isFree(p.x + dx, p.y + dy) && maySqueeze(p)) put(p, p.x + dx, p.y + dy);
  }

  /** What he could use from where he stands, and who he could talk to. */
  function findNear(p) {
    const far = ([x, y]) => Math.hypot((x - p.x) / NEAR[0], (y - p.y) / NEAR[1]);
    /** A way out is near from where one comes back out of it on, not only right at its end. And a bed has a whole `row` to stand at. */
    const nearest = (name) => {
      const [[ax, ay], [bx, by]] = spots[name].row ?? [stands[name], spots[name].out ?? stands[name]];
      const long = (bx - ax) ** 2 + (by - ay) ** 2;
      const part = long ? Math.max(0, Math.min(1, ((p.x - ax) * (bx - ax) + (p.y - ay) * (by - ay)) / long)) : 0;
      return [ax + (bx - ax) * part, ay + (by - ay) * part];
    };
    const things = Object.keys(spots).filter((name) => name !== "bridge").map((name) => ({ where: name, far: far(nearest(name)) }));
    const people = othersOf(p).filter((o) => o.name || (asks(o.id) && !spots[o.id])).map((o) => ({ who: o.id, far: far([o.x, o.y]) + 0.15 }));
    const [best] = [...things, ...people].filter((thing) => thing.far < 1).sort((a, b) => a.far - b.far);
    return best ?? {};
  }

  // ---- the others -------------------------------------------------------------------

  /** Somebody you went to stays for as long as you do, but not forever. */
  function isHeld(p) {
    if (!p.held) return false;
    const you = me();
    if (life.time > p.held || (life.time - (p.greets ?? life.time) > 1.5 && Math.hypot(you.x - p.x, you.y - p.y) > TALKS)) p.held = 0;
    return Boolean(p.held);
  }

  function* wanders(p) {
    yield* pause(between(p.waits) * Math.random());
    for (;;) {
      const you = me();
      const isTaken = ([x, y]) => life.people.some((o) => o !== p && !o.mine && ((o.stop && stops[o.stop][0] === x && stops[o.stop][1] === y) || (o.sits && Math.hypot(o.x - x, o.y - y) < 22)))
        || (you && Math.hypot(you.x - x, you.y - y) < 24);
      const free = p.stops.filter((name) => name !== p.stop && !isTaken(stops[name]));
      if (free.length) {
        p.stop = free[Math.floor(Math.random() * free.length)];
        const [x, y, face] = stops[p.stop];
        yield* walk(p, ground.closest(x + Math.random() * 8 - 4, y + Math.random() * 4 - 2), p.speed);
        p.face = face;
        if (face === "side") p.flip = Math.random() < 0.5;
      }
      const end = life.time + between(p.waits);
      while (life.time < end || isHeld(p)) yield;
      if (p.leavesBy && !asks(p.id) && Math.random() < 0.3) yield* goesAway(p);
    }
  }

  /** Out of the picture, and after a while back in, when nobody stands there. */
  function* goesAway(p) {
    const [x, y] = spots[p.leavesBy].at;
    p.stop = null;
    yield* walk(p, [x, y + 9], p.speed, true);
    Object.assign(p, { gone: true, y: -99 });
    yield* pause(between(AWAY));
    while (othersOf(p).some((o) => Math.hypot(o.x - x, o.y - y) < 40)) yield;
    Object.assign(p, { x, y: y - 6, gone: false });
  }

  /** Comes from the edge of the picture and sits down there. */
  function* settles(p, [x, y]) {
    yield* walk(p, [x, y], 40);
    Object.assign(p, { face: "front", flip: false, sits: true });
  }

  /** Gets up and goes home. */
  function* goesHome(p, [x, y]) {
    yield* pause(0.6 + Math.random() * 2);
    Object.assign(p, { sits: false });
    yield* walk(p, [x, y], 40, true);
    life.remove(p.id);
  }

  // ---- the clock ----------------------------------------------------------------------

  function tick(step) {
    life.time += step;
    life.step = step;
    for (const p of life.people) {
      if (!p.mine) {
        p.does?.next();
        continue;
      }
      const isSteered = keys[0] || keys[1];
      if (!p.busy && isSteered && !p.uses) {
        stand(p);
        Object.assign(p, { does: null, way: [] });
        steer(p);
      }
      const { does } = p;
      if (does?.next().done && p.does === does) Object.assign(p, { does: null, uses: false }); // else whoever heard "comes" has sent him on
      if (p.busy) continue;
      if (wish) begin(wish);
      const name = wayOutAt(p);
      if (name && (isSteered || !p.does)) {
        p.does = leave(p, name);
        p.does.next(); // starts at once, or a key that is still held would stop him in the door
        continue;
      }
      if (p.used && Math.hypot(stands[p.used][0] - p.x, stands[p.used][1] - p.y) > NEAR[0]) p.used = null;
      const near = findNear(p);
      if (near.where !== p.near?.where || near.who !== p.near?.who) {
        p.near = near;
        tell("near", p, near.where, { whom: near.who });
      }
    }
    moveDoors(step);
    for (const p of life.people) p.walks = life.time - p.movedAt < step * 1.5;
  }

  /** Starts something new, or keeps it in mind until he's out of the door. */
  function begin(does) {
    const p = me();
    if (!p) return false;
    wish = p.busy ? does : null;
    if (wish) return true;
    const isWarned = life.time - (p.wakes ?? -9) < 1;
    const hasPile = p.sits && headOf(p).length > 0 && !isWarned;
    if (!hasPile) stand(p);
    Object.assign(p, { does: hasPile ? getsUp(p, does) : does(p), uses: false, way: [], stuck: 0 });
    return true;
  }

  function* getsUp(p, does) {
    p.wakes = life.time;
    yield* pause(WAKES);
    stand(p);
    yield* pause(STARES);
    yield* does(p);
  }

  /** To which side it falls, where there is more ground: 1 right, -1 left. */
  function tipsTo({ x, y }) {
    const free = (side) => [14, 20, 26, 32, 40, 50, 60].filter((far) => ground.isFree(x + far * side, y)).length;
    return free(1) >= free(-1) ? 1 : -1;
  }

  function stand(p) {
    if (!p.sits) return;
    if (headOf(p).length) {
      p.tips = tipsTo(p);
      Object.assign(p, { face: "side", flip: p.tips < 0 });
    }
    p.sits = false;
    tell("stands", p);
  }

  /** Cross-legged, right where he is, until somebody wants something from him. False while he's in a door. */
  function sit() {
    const p = me();
    if (p?.sits && p.does) Object.assign(p, { does: null, wakes: -9 }); // he had just opened his eyes
    if (!p || p.sits || p.busy || keys[0] || keys[1]) return Boolean(p?.sits);
    Object.assign(p, { does: null, uses: false, way: [], sits: true, face: "front", flip: false });
    tell("sits", p);
    return true;
  }

  return Object.assign(life, {
    tick,
    me,
    sit,
    tipsTo,
    shrug: SHRUG,
    standAt: (name) => stands[name],
    /** Which of four pictures of a step: step, stand, other step, stand. */
    stride: (p) => (life.time - p.movedAt > 0.05 ? 1 : Math.floor(p.walked / STRIDE) % 4),
    steer(dx, dy) {
      keys = [dx, dy];
      if (dx || dy) wish = null;
    },
    /** A spot by its name, or a point. */
    go(where) {
      if (typeof where === "string" && !spots[where]) return false;
      return begin((p) => visit(p, typeof where === "string" ? where : closedAt(...where) ?? where));
    },
    pet: (cat) => begin((p) => pet(p, cat)),
    meet(id) {
      const other = life.people.find((p) => p.id === id && !p.mine && !p.gone);
      return Boolean(other) && begin((p) => meet(p, other));
    },
    /** What he's next to right now: { where } or { who }, or {}. */
    near: () => me()?.near ?? {},
    add({ id, at, ...rest }) {
      const p = { id, x: at[0], y: at[1], lift: 0, face: "front", flip: false, walked: 0, movedAt: -9, way: [], stuck: 0, shrugs: -9, held: 0, ...rest };
      p.does = p.stops ? wanders(p) : p.settlesAt ? settles(p, p.settlesAt) : null;
      put(p, p.x, p.y);
      life.people.push(p);
      return p;
    },
    /** Everybody who settled down goes home to this point. */
    sendHome(at) {
      for (const p of life.people) if (p.settles && !p.goesHome) Object.assign(p, { goesHome: true, does: goesHome(p, at) });
    },
    remove(id) { life.people = life.people.filter((p) => p.mine || p.id !== id); },
    /** Out of a door or an edge, out of the dark. */
    arrive(name) {
      const p = me();
      life.dark = 1;
      p.does = comeIn(p, name, spots[name].at);
    },
  });
}
