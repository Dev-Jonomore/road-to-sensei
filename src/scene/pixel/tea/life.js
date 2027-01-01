// src/scene/pixel/tea/life.js: who is in the tea room and what they do there. Nothing is drawn in here.
//
// Everybody has one generator that says what he does, and every step of the clock moves each of them on by
// one `yield`. Cups are things that exist once and are always in exactly one place, so none can get lost.
// Money, stars and who likes what are not in here either: whoever calls this hears events and decides.
import { PLACES } from "./places.js";
import { createGround } from "./walk.js";

export const DRINK_SECONDS = 5;
export const WASH_SECONDS = 1.2;
export const POTS = ["green", "roasted", "cherry"]; // pot-1, pot-2, pot-3
const SPEED = 60; // cells a second
const AFK = 20; // seconds without an order, then your own student goes on by himself until the next one
const STRIDE = 7.5; // cells a step: with SPEED that is eight steps a second
const STACK = 3; // used cups one can carry
const ORDERS = 3; // how many things can be tapped ahead
const { spots, street } = PLACES;
const SIDES = [0, 1]; // left, right

export const tableSpot = (n) => spots[`table-${n + 1}`];

/** "table-2" -> { kind: "table", n: 1 }, and "seat-2-left" -> { kind: "seat", n: 1, side: 0 } */
export function readSpot(spot) {
  const [kind, number, side] = spot.split("-");
  return { spot, kind, n: Number(number || 1) - 1, side: side ? SIDES[side === "right" ? 1 : 0] : undefined };
}

export function createLife(emit) {
  const ground = createGround(PLACES);
  const life = { time: 0, people: [], cups: [], tables: [], open: true, reach: 20, jolts: {}, wobble: -9, nextCup: 1 };
  const gone = new Set(); // left by themselves while still on the caller's list: they do not come back in
  let steering = null; // { id, dx, dy }

  // ---- looking around --------------------------------------------------------

  const person = (id) => life.people.find((p) => p.id === id);
  const cupsAt = (at) => life.cups.filter((cup) => cup.at === at);
  const cupOn = (n, side) => life.cups.find((cup) => cup.at === "table" && cup.table === n && cup.side === side);
  const usedOn = (n) => cupsAt("table").filter((cup) => cup.table === n && cup.state === "used");
  const heldBy = (p) => life.cups.filter((cup) => cup.at === "hand" && cup.who === p.id);
  const cleanCup = () => life.cups.find((cup) => cup.at === "shelf");
  /** The cushion he is on his way to, from the moment it was tapped. Nobody else gets it then. */
  const wantedSeat = (p) => p.queue.find(({ kind }) => kind === "seat");
  const sitter = (n, side) => life.people.find((p) => p.seat?.n === n && p.seat.side === side)
    ?? life.people.find((p) => wantedSeat(p)?.n === n && wantedSeat(p).side === side);
  const waitingAt = (n) => life.people.filter((p) => p.waiting && p.seat.n === n && !cupOn(n, p.seat.side));
  const washing = () => life.people.some((p) => p.doing === "wash");
  const hands = (p) => (p.pot ? "pot" : heldBy(p).length ? "used" : "empty");
  const teaOf = (n) => life.tables[n]?.tea;

  function freeSeat(wanted) {
    for (const needClean of [true, false]) {
      const seats = life.tables.flatMap((_, n) => SIDES.map((side) => ({ n, side })))
        .filter(({ n, side }) => !sitter(n, side) && (!needClean || !cupOn(n, side)) && (wanted === undefined || wanted === n));
      if (seats.length) return seats[Math.floor(Math.random() * seats.length)];
    }
    return null;
  }

  const jolt = (name) => { life.jolts[name] = life.time; };
  const tell = (type, p, where, more = {}) => emit({ type, who: p.id, where, ...more });

  function shelve(cup, from) {
    const taken = new Set(cupsAt("shelf").map(({ slot }) => slot));
    let slot = 0;
    while (taken.has(slot)) slot += 1;
    Object.assign(cup, { at: "shelf", state: "clean", tea: null, slot, who: null, table: null, side: null });
    cup.fly = from && { from, since: life.time };
  }

  // ---- moving ----------------------------------------------------------------

  function* pause(seconds) {
    for (const end = life.time + seconds; life.time < end - 1e-6;) yield;
  }

  function look(p, dx, dy) {
    if (Math.abs(dx) > Math.abs(dy) * 0.8) Object.assign(p, { face: "side", flip: dx < 0 });
    else p.face = dy < 0 ? "back" : "front";
  }

  /** Walks there. `never` is asked on the way: true means it is no longer worth going. */
  function* walk(p, x, y, never) {
    p.goal = [x, y];
    const others = life.people.filter((other) => other !== p && !other.walks && !other.sits && other.tub === null).map((other) => [other.x, other.y]);
    const way = ground.route([p.x, p.y], [x, y], others.filter(([ox, oy]) => Math.hypot(ox - x, oy - y) > 14));
    p.walks = true;
    p.walksSince = life.time;
    let left = 0;
    for (const [toX, toY] of way) {
      for (;;) {
        const far = Math.hypot(toX - p.x, toY - p.y);
        if (far > 0.5) look(p, toX - p.x, toY - p.y);
        const reach = left || SPEED * life.step;
        if (far <= reach) {
          Object.assign(p, { x: toX, y: toY, walked: p.walked + far });
          left = reach - far;
          break;
        }
        p.x += ((toX - p.x) * reach) / far;
        p.y += ((toY - p.y) * reach) / far;
        p.walked += reach;
        left = 0;
        yield;
        if (never?.()) {
          p.walks = false;
          return false;
        }
      }
    }
    p.walks = false;
    return true;
  }

  /** Two people at the same sink stand side by side. */
  function besideOthers(p, [x, y]) {
    const taken = (tx) => life.people.some((other) => other !== p && !other.sits && other.tub === null && other.goal
      && Math.abs(other.goal[0] - tx) < 11 && Math.abs(other.goal[1] - y) < 6);
    return [[x, y], [x + 15, y], [x - 15, y], [x + 30, y]].find(([tx, ty]) => !taken(tx) && ground.isFree(tx, ty)) ?? [x, y];
  }

  function* hop(p, x, y, seconds, height) {
    const from = [p.x, p.y];
    const start = life.time;
    p.busy = true;
    while (life.time - start < seconds) {
      const t = (life.time - start) / seconds;
      Object.assign(p, { x: from[0] + (x - from[0]) * t, y: from[1] + (y - from[1]) * t, lift: Math.sin(t * Math.PI) * height });
      yield;
    }
    Object.assign(p, { x, y, lift: 0, busy: false });
  }

  /** Where one stands before sitting down: the nearest free floor beside the cushion. */
  function besideSeat(n, side) {
    const [x, y] = tableSpot(n).seats[side];
    for (let step = 0; step < 24; step += 1) {
      const beside = x + (side ? step : -step);
      if (ground.isFree(beside, y)) return [beside, y];
    }
    return ground.closest(x, y);
  }

  // ---- what one can do -------------------------------------------------------

  /** It did not work. He shakes, and what is missing shows itself. */
  function* nope(p, missing, where) {
    p.shakes = life.time;
    if (missing === "cup") life.wobble = life.time;
    if (missing === "pot") POTS.slice(0, life.tables.length).forEach((_, i) => jolt(`pot-${i + 1}`));
    tell("nothing", p, where, { missing });
    yield* pause(0.35);
  }

  function* fill(p, n) {
    const spot = `pot-${n + 1}`;
    if (hands(p) === "used") yield* wash(p);
    yield* walk(p, ...besideOthers(p, spots[spot].stand));
    p.face = "back";
    if (!POTS[n] || n >= life.tables.length || p.pot === POTS[n]) return;
    if (!p.pot) {
      while (!cleanCup() && washing()) yield; // one is just being washed
      const cup = cleanCup();
      if (!cup) {
        yield* nope(p, "cup", spot);
        return;
      }
      Object.assign(cup, { at: "hand", who: p.id, slot: null, fly: null });
    }
    p.busy = true;
    p.pot = POTS[n];
    jolt(spot);
    yield* pause(0.35);
    p.busy = false;
    tell("filled", p, spot, { tea: p.pot });
  }

  function* serve(p, n, side) {
    const spot = `table-${n + 1}`;
    const table = tableSpot(n);
    const coming = () => life.people.some((g) => g.seat?.n === n && g !== p && !g.waiting && !g.drinks && !g.leaves);
    const choose = () => {
      const guests = waitingAt(n).filter((g) => g !== p);
      return guests.find((g) => g.seat.side === side) ?? guests.find((g) => g.wish === p.pot) ?? guests[0];
    };
    // From behind the table, a bit to the side, so that the spout is over the cup.
    const standFor = (g) => {
      const x = table.cups[g.seat.side][0] + (g.seat.side ? -life.reach : life.reach);
      return ground.isFree(x, table.stand[1]) ? [x, table.stand[1]] : table.stand;
    };
    let guest = choose();
    yield* walk(p, ...(guest ? standFor(guest) : table.stand));
    p.face = "front";
    while (!choose() && coming()) yield; // he is early, the guest is still taking his sandals off
    guest = choose();
    if (!guest) {
      yield* nope(p, null, spot);
      return;
    }
    const goal = standFor(guest);
    if (Math.hypot(goal[0] - p.x, goal[1] - p.y) > 1) yield* walk(p, ...goal);
    if (!guest.waiting || cupOn(n, guest.seat.side)) return;
    const [cup] = heldBy(p);
    Object.assign(p, { busy: true, doing: "pour", face: "side", flip: guest.seat.side === 0, since: life.time, pours: table.cups[guest.seat.side] });
    guest.waiting = false;
    guest.served = true;
    Object.assign(cup, { at: "table", who: null, table: n, side: guest.seat.side, tea: p.pot });
    yield* pause(1.25);
    cup.state = guest.sits ? "full" : "used"; // he may have got up under the spout
    tell("poured", p, spot, { tea: p.pot, guest: guest.id });
    tell("served", p, spot, { tea: p.pot, guest: guest.id, wish: guest.wish });
    guest.servedBy = p.id;
    yield* pause(0.25);
    Object.assign(p, { busy: false, doing: null, pot: null, face: "front" });
  }

  function* collect(p, n, side) {
    const spot = `table-${n + 1}`;
    yield* walk(p, ...besideOthers(p, tableSpot(n).stand));
    p.face = "front";
    const cups = usedOn(n).sort((a, b) => (b.side === side) - (a.side === side)).slice(0, STACK - heldBy(p).length);
    if (!cups.length) {
      yield* nope(p, waitingAt(n).length && hands(p) === "empty" ? "pot" : null, spot);
      return;
    }
    for (const cup of cups) {
      if (cup.at !== "table") continue;
      p.busy = true;
      Object.assign(p, { face: "side", flip: cup.side === 0 });
      Object.assign(cup, { at: "hand", who: p.id, table: null, side: null, tea: null });
      tell("collected", p, spot, { cup: cup.id });
      yield* pause(0.22);
      p.busy = false;
    }
    p.face = "front";
  }

  function* wash(p) {
    yield* walk(p, ...besideOthers(p, spots.sink.stand));
    p.face = "back";
    const held = heldBy(p);
    if (p.pot) {
      // Nobody wanted it. The sink takes it back, and the cup was never used.
      p.busy = true;
      yield* pause(0.3);
      held.forEach((cup) => shelve(cup, [p.x, p.y - 26]));
      Object.assign(p, { pot: null, busy: false });
      tell("poured away", p, "sink");
    } else {
      for (const cup of held) Object.assign(cup, { at: "sink", who: null, washer: null });
    }
    for (;;) {
      const cup = cupsAt("sink").find(({ washer }) => !washer || washer === p.id || person(washer)?.doing !== "wash");
      if (!cup) break;
      cup.washer = p.id;
      Object.assign(p, { doing: "wash", since: life.time });
      yield* pause(WASH_SECONDS);
      cup.washer = null;
      shelve(cup, [p.x, p.y - 26]);
      tell("washed", p, "sink", { cup: cup.id });
    }
    p.doing = null;
  }

  function* soak(p) {
    if (hands(p) !== "empty") yield* wash(p);
    yield* walk(p, ...spots.tub.stand);
    p.face = "back";
    const place = SIDES.find((side) => !life.people.some((other) => other.tub === side));
    if (place === undefined) {
      yield* nope(p, null, "tub");
      return;
    }
    const [x, chin] = spots.tub.heads[place];
    p.tubNext = place;
    p.tub = place;
    yield* hop(p, x, chin + 18, 0.55, 16); // the chin is 18 cells above the foot of his frame
    Object.assign(p, { soaks: true, since: life.time });
    jolt("tub");
    tell("soaking", p, "tub");
  }

  function* sit(p, n, side) {
    if (hands(p) !== "empty") yield* wash(p);
    if (sitter(n, side) && sitter(n, side) !== p) {
      const other = freeSeat(n);
      if (!other) {
        yield* nope(p, null, `table-${n + 1}`);
        return;
      }
      side = other.side;
    }
    p.seat = { n, side };
    const [x, y] = tableSpot(n).seats[side];
    yield* walk(p, ...besideSeat(n, side));
    Object.assign(p, { face: "side", flip: side === 1 });
    yield* hop(p, x, y, 0.3, 4);
    Object.assign(p, { sits: true, face: "side", flip: side === 1, since: life.time });
  }

  /** Up from the cushion, out of the tub, awake. */
  function* rise(p) {
    p.dozes = false;
    if (p.sits) {
      const { n, side } = p.seat;
      const cup = cupOn(n, side);
      if (cup?.state === "full") cup.state = "used";
      Object.assign(p, { sits: false, waiting: false, drinks: false, served: false });
      yield* hop(p, ...besideSeat(n, side), 0.25, 4);
      p.seat = null;
    }
    if (p.tub !== null) {
      p.soaks = false;
      p.face = "front";
      yield* hop(p, ...spots.tub.stand, 0.5, 14);
      p.tub = null;
      tell("left", p, "tub");
    }
  }

  // ---- what one does by himself ------------------------------------------------

  /** One tea, from sitting down to the empty cup. */
  function* drink(p) {
    const { n } = p.seat;
    Object.assign(p, { wish: teaOf(n), served: false, waiting: true, since: life.time });
    while (p.waiting || cupOn(n, p.seat.side)?.state !== "full") {
      if (p.queue.length) return;
      yield;
    }
    const cup = cupOn(n, p.seat.side);
    const { tea } = cup;
    Object.assign(p, { drinks: true, since: life.time });
    yield* pause(DRINK_SECONDS);
    Object.assign(cup, { state: "used" });
    p.drinks = false;
    tell("tasted", p, `table-${n + 1}`, { tea, wish: p.wish, by: p.servedBy });
    yield* pause(0.9);
  }

  function* comeIn(p) {
    const guest = p.job === "guest";
    yield* walk(p, ...street.door);
    yield* walk(p, ...street.step);
    if (guest) {
      p.face = "back";
      yield* pause(0.3);
      p.shoes = true;
    }
    yield* walk(p, ...street.inside);
    p.entering = false;
  }

  function* goHome(p) {
    p.leaves = true;
    yield* rise(p);
    if (hands(p) !== "empty") yield* wash(p);
    yield* walk(p, ...street.inside);
    yield* walk(p, ...street.step);
    if (p.shoes) yield* pause(0.25);
    p.shoes = false;
    yield* walk(p, ...street.door);
    yield* walk(p, ...(p.id.length % 2 ? street.left : street.right));
    gone.add(p.id);
    life.people = life.people.filter((other) => other !== p);
    tell("left", p, "street");
  }

  function* asGuest(p) {
    if (!p.sits) {
      let seat = p.seat ?? p.wants;
      while (!(seat ??= freeSeat())) yield;
      p.wants = null;
      yield* sit(p, seat.n, seat.side);
      if (!p.sits) return;
    }
    yield* drink(p);
    if (!p.stays) p.leaves = true;
    else yield* pause(2);
  }

  /** Nothing to do for a moment: he waits near his work, and not in front of a guest. */
  function stepAside(p) {
    const [x, y] = p.job === "wash" ? [82, 97] : [200, 97];
    if (life.time - p.idleSince < 1.2 || Math.hypot(x - p.x, y - p.y) < 20) return null;
    const work = () => life.people.filter((g) => g.waiting).length * 10 + life.cups.filter((cup) => cup.state === "used").length;
    const before = work();
    return walk(p, x, y, () => work() > before);
  }

  function* doze(p) {
    if (hands(p) !== "empty") yield* wash(p);
    const goal = ground.closest(...[[92, 152], [200, 152], [110, 97], [182, 97]][life.people.filter((other) => other.dozes).length % 4]);
    yield* walk(p, ...goal);
    Object.assign(p, { dozes: true, face: "side", flip: p.x > 145 });
    while (!life.open) yield;
    p.dozes = false;
  }

  const isAway = (p) => p.job === "hands" && life.time - p.orderedAt > AFK;

  /** What somebody with a job does next, or null. */
  function plan(p) {
    if (p.soaks) return p.job === "soak" || p.steered ? null : rise(p);
    if (p.sits || p.job === "guest") return asGuest(p);
    if (p.job === "soak") return soak(p);
    if (p.job === "hands" && !isAway(p)) {
      const nothingToDo = !life.people.some((g) => g.waiting) && life.time - p.idleSince > 5;
      return !life.open && nothingToDo ? doze(p) : null;
    }
    const can = { serve: p.job !== "wash", wash: p.job !== "serve" };
    const others = life.people.filter((other) => other !== p && (other.job === "hands" || other.task));
    const mine = (g) => !others.some((other) => other.task === g.id || (other.job === "hands" && other.pot === g.wish && !other.sits));
    const guests = life.people.filter((g) => g.waiting && g !== p && !cupOn(g.seat.n, g.seat.side)).sort((a, b) => a.since - b.since);
    if (p.pot) {
      const guest = guests.find((g) => g.wish === p.pot && mine(g)) ?? guests.find((g) => g.wish === p.pot);
      if (guest) return serve(p, guest.seat.n, guest.seat.side);
      if (guests.length || !can.serve || !life.open) return wash(p);
      return null;
    }
    const used = heldBy(p).length;
    if (can.serve && !used && cleanCup()) {
      const guest = guests.find(mine);
      if (guest) {
        return (function* bring() {
          p.task = guest.id;
          yield* fill(p, POTS.indexOf(guest.wish));
          if (p.pot && guest.waiting) yield* serve(p, guest.seat.n, guest.seat.side);
          p.task = null;
        })();
      }
    }
    if (can.wash) {
      const tables = life.tables.map((_, n) => n).filter((n) => usedOn(n).length);
      if (tables.length && used < STACK) {
        const near = (n) => Math.hypot(tableSpot(n).stand[0] - p.x, tableSpot(n).stand[1] - p.y);
        return collect(p, tables.sort((a, b) => near(a) - near(b))[0]);
      }
    }
    if (used || (can.wash && cupsAt("sink").some((cup) => !cup.washer))) return wash(p);
    return life.open || life.people.some((g) => g.seat && g !== p) ? stepAside(p) : doze(p);
  }

  function* obey(p, { kind, n, side, x, y }) {
    if (kind !== "seat" || p.seat?.n !== n || p.seat.side !== side) yield* rise(p);
    if (kind === "pot") yield* fill(p, n);
    else if (kind === "sink") yield* wash(p);
    else if (kind === "tub") yield* soak(p);
    else if (kind === "street") yield* walk(p, ...street.door);
    else if (kind === "floor") yield* walk(p, x, y);
    else if (kind === "seat") yield* sit(p, n, side);
    else if (kind === "table") yield* p.pot ? serve(p, n, side) : collect(p, n, side);
  }

  function* live(p) {
    if (p.entering) yield* comeIn(p);
    for (;;) {
      if (p.leaves) {
        yield* goHome(p);
        return;
      }
      if (p.queue.length) {
        yield* obey(p, p.queue[0]);
        p.queue.shift();
        p.idleSince = life.time;
        continue;
      }
      const next = plan(p);
      if (next) {
        yield* next;
        p.idleSince = life.time;
      }
      yield;
    }
  }

  /** Drops what he is doing and starts over with what he shall do now. */
  function restart(p) {
    Object.assign(p, { walks: false, doing: null, task: null });
    if (!p.sits) p.seat = null;
    p.act = live(p);
  }

  // ---- orders ------------------------------------------------------------------

  /** What he will have in his hands when everything ordered so far is done. */
  function handsAfter(p, queue) {
    return queue.reduce((now, { kind, n }) => {
      if (kind === "pot") return "pot";
      if (kind === "table") return now === "pot" ? "empty" : usedOn(n).length ? "used" : now;
      return kind === "sink" ? "empty" : now;
    }, hands(p));
  }

  /** Does `task` go on from `last`, or is it a change of mind? */
  function follows(p, last, task) {
    if (!["pot", "table", "sink"].includes(task.kind) || !["pot", "table", "sink"].includes(last.kind)) return false;
    if (last.kind === "pot") return task.kind === "table";
    if (last.kind === "sink") return true;
    if (task.kind !== "table") return true;
    return handsAfter(p, p.queue.slice(0, -1)) !== "pot" || !waitingAt(task.n).length;
  }

  function order(p, task) {
    const last = p.queue.at(-1);
    if (last && task.kind !== "floor" && last.spot === task.spot) {
      last.side = task.side ?? last.side;
      return;
    }
    if (last && follows(p, last, task)) {
      if (p.queue.length >= ORDERS) p.queue.pop();
      p.queue.push(task);
      return;
    }
    const sameKind = last && last.kind !== "floor" && ["pot", "table", "sink"].includes(task.kind);
    const kept = sameKind ? p.queue.slice(0, -1) : [];
    if (p.busy) p.queue = [...(kept.length ? kept : p.queue.slice(0, 1)), task];
    else {
      p.queue = [...kept, task];
      if (!kept.length) restart(p);
    }
  }

  // ---- for the room --------------------------------------------------------------

  Object.assign(life, {
    person, isAway, wantedSeat, cupOn, usedOn, heldBy, hands, sitter, waitingAt, cupsAt, ground, jolt,

    setPeople(list) {
      const ids = new Set(list.map(({ id }) => id));
      for (const id of gone) if (!ids.has(id)) gone.delete(id);
      for (const wanted of list) {
        const p = person(wanted.id);
        const steered = wanted.job === "hands";
        const { id, name, look: kind = "student", jacket = "night", belt = "white", job = "guest", stays = job !== "guest" } = wanted;
        if (p) {
          const changed = p.job !== job;
          Object.assign(p, { name, look: kind, jacket, belt, job, stays, steered });
          if (changed && !p.busy && !p.entering && !p.leaves && (p.dozes || p.sits || p.soaks)) {
            p.act = (function* again() { yield* rise(p); yield* live(p); })();
          }
          continue;
        }
        if (gone.has(id)) continue;
        const [x, y] = wanted.at ?? (Math.random() < 0.5 ? street.left : street.right);
        const fresh = {
          id, name, look: kind, jacket, belt, job, stays, steered, x, y, lift: 0, face: "front", flip: false, walked: 0, walks: false, goal: null,
          queue: [], pot: null, seat: null, wants: null, sits: false, waiting: false, drinks: false, dozes: false, tub: null, soaks: false, busy: false,
          doing: null, task: null, shakes: -9, since: life.time, idleSince: life.time, orderedAt: life.time, entering: !wanted.at, leaves: false, shoes: false,
        };
        if (wanted.table !== undefined) fresh.seat = { n: wanted.table, side: wanted.side ?? freeSeat(wanted.table)?.side ?? 0 };
        fresh.act = live(fresh);
        life.people.push(fresh);
      }
      for (const p of life.people) if (!ids.has(p.id)) p.leaves = true;
      for (const p of life.people) if (p.leaves && !ids.has(p.id) && (p.dozes || p.sits || p.soaks) && !p.busy) restart(p);
    },

    setTables(list) {
      list.forEach(({ tea }, n) => {
        if (life.tables[n]) life.tables[n].tea = tea;
        else life.tables.push({ tea, since: life.time });
      });
    },

    setCups(count) {
      while (life.cups.length < count) {
        const cup = { id: life.nextCup, washer: null };
        life.nextCup += 1;
        shelve(cup, life.time > 0.2 && [PLACES.shelf.x[0], PLACES.shelf.y - 40]);
        life.cups.push(cup);
      }
      while (life.cups.length > count && cleanCup()) life.cups.splice(life.cups.lastIndexOf(cleanCup()), 1);
    },

    go(id, spot, at) {
      const p = person(id);
      if (!p || p.leaves) return false;
      p.orderedAt = life.time;
      let task = typeof spot === "string" ? { ...readSpot(spot), ...at } : { spot: "floor", kind: "floor", x: spot[0], y: spot[1] };
      if (["table", "seat", "pot"].includes(task.kind) && !life.tables[task.n]) return false;
      if (task.kind === "table" && p.job === "guest") {
        const seat = freeSeat(task.n);
        if (!seat) return false;
        task = { ...task, kind: "seat", spot: `seat-${task.n + 1}`, side: seat.side };
      }
      if (task.kind === "tub" && p.soaks) return false;
      if (p.entering) Object.assign(p, { entering: false });
      order(p, task);
      return true;
    },

    steer(id, dx, dy) {
      steering = dx || dy ? { id, dx, dy } : null;
    },

    tick(seconds) {
      life.step = seconds;
      life.time += seconds;
      const held = steering && person(steering.id);
      for (const p of [...life.people]) {
        if (p === held) p.orderedAt = life.time;
        if (p === held && !p.busy && !p.leaves) {
          if (p.sits || p.tub !== null || p.dozes) {
            p.queue = [];
            p.act = (function* up() { yield* rise(p); yield* live(p); })();
            p.act.next();
            continue;
          }
          if (p.walks || p.queue.length || p.doing) {
            p.queue = [];
            restart(p);
          }
          p.entering = false;
          const length = Math.hypot(steering.dx, steering.dy);
          const [dx, dy] = [(steering.dx / length) * SPEED * seconds, (steering.dy / length) * SPEED * seconds];
          look(p, steering.dx, steering.dy);
          // Along the wall when straight on is not possible.
          const step = [[dx, dy], [dx, 0], [0, dy]].find(([sx, sy]) => (sx || sy) && ground.isFree(p.x + sx, p.y + sy));
          if (step) {
            p.x += step[0];
            p.y += step[1];
            p.walked += Math.hypot(...step);
          } else if (!ground.isFree(p.x, p.y)) [p.x, p.y] = ground.closest(p.x, p.y);
          p.steps = life.time;
          p.goal = [p.x, p.y];
          p.idleSince = life.time;
          continue;
        }
        p.act.next();
      }
    },

    isStepping: (p) => p.walks || p.steps === life.time,
    stride: (p) => Math.floor(p.walked / STRIDE) % 4,
  });
  return life;
}
