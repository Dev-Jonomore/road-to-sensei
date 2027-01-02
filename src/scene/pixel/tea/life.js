// src/scene/pixel/tea/life.js: who is in the tea room and what they do there. Nothing is drawn in here.
//
// Everybody has one generator that says what he does, and every step of the clock moves each of them on by
// one `yield`. Cups and pots are things that exist once and are always in one place, so none can get lost.
// Money, stars and who likes what are not in here either: whoever calls this hears events and decides.
import { createSlide } from "../door.js";
import { PLACES } from "./places.js";
import { createGround } from "./walk.js";

export const DRINK_SECONDS = 5;
export const WASH_SECONDS = 1.2;
export const WATER_SECONDS = 1; // out of the kettle
export const STEEP_SECONDS = 3;
export const CUPS_PER_POT = 3;
export const POTS = ["green", "roasted", "cherry"]; // what a table serves when nobody says
const WORK = ["make", "serve", "wash"];
const TRAY = 2; // clean cups one can carry beside the pot
const PATIENCE = 8; // seconds he waits for a pot that somebody else has in his hands
const NO_TEA = 5; // seconds until a guest sees that there won't be any tea
const SPEED = 60; // cells a second
const AFK = 20; // seconds without an order, then your own student goes on by himself until the next one
const STRIDE = 7.5; // cells a step: with SPEED that is eight steps a second
const STACK = 3; // used cups one can carry
const DRAWER = PLACES.drawer.portions * 2 - 1; // the most one sees in a drawer
const ORDERS = 3; // how many things can be tapped ahead
const AHEAD = 28; // cells before the door at which it opens for somebody: half a second
const ROLLS_UP = 18; // and so many more when the curtain has to go up first
const BEDS = [[92, 152], [200, 152], [110, 97], [182, 97], [60, 154], [232, 154], [214, 97], [78, 97]]; // where one dozes off
const { spots, street, hearth, door: DOOR } = PLACES;
const SIDES = [0, 1]; // left, right

export const tableSpot = (n) => spots[`table-${n + 1}`];

const jobsOf = (job) => (job === "help" ? WORK : [job].flat());

/** "table-2" -> { kind: "table", n: 1 }, and "seat-2-left" -> { kind: "seat", n: 1, side: 0 } */
export function readSpot(spot) {
  const [kind, number, side] = spot.split("-");
  return { spot, kind, n: Number(number || 1) - 1, side: side ? SIDES[side === "right" ? 1 : 0] : undefined };
}

export function createLife(emit) {
  const ground = createGround(PLACES);
  const life = { time: 0, people: [], cups: [], tables: [], pots: [], leaves: null, open: true, reach: 20, jolts: {}, wobble: -9, nextCup: 1, door: createSlide() };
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
  const isFree = (pot) => !pot.who; // it stands on the sideboard
  const potOf = (tea, fits) => life.pots.find((pot) => pot.tea === tea && fits(pot));
  const canBrew = (pot) => isFree(pot) && pot.state === "empty" && pot.leaves > 0;
  const canPour = (pot) => isFree(pot) && pot.state === "ready";
  const isOut = (tea) => !potOf(tea, (pot) => pot.cups || pot.dry || pot.leaves > 0);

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

  // ---- the door --------------------------------------------------------------

  const isInside = ([x0, y0, x1, y1], x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;

  /** Is he in the door, or on his way through it and close to it? */
  function wantsDoor(p) {
    const [left, top, right, bottom] = DOOR.near;
    if (isInside(DOOR.near, p.x, p.y)) return true;
    const far = Math.hypot(Math.max(left - p.x, 0, p.x - right), Math.max(top - p.y, 0, p.y - bottom));
    if (p.sits || p.tub !== null || far > AHEAD + (life.open ? 0 : ROLLS_UP)) return false;
    const isIn = p.y < top;
    if (steering?.id === p.id) return p.x > left && p.x < right && (isIn ? steering.dy > 0 : steering.dy < 0);
    return p.walks && ((p.goal[1] < top) !== isIn || (p.leaves && p.goal[1] === street.inside[1]));
  }

  /** Nobody walks into it before it is open. dx, dy: where he is going. */
  function waitsForDoor(p, dx, dy) {
    if (life.door.isFree || isInside(DOOR.opening, p.x, p.y)) return false;
    const part = Math.min(1, (SPEED * life.step) / (Math.hypot(dx, dy) || 1));
    return isInside(DOOR.opening, p.x + dx * part, p.y + dy * part);
  }

  function moveDoor(step) {
    const turns = life.door.tick(step, {
      wants: life.people.some(wantsDoor),
      closed: !life.open,
    });
    if (turns !== null) emit({ type: "door", where: "street", opens: turns });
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
        while (waitsForDoor(p, toX - p.x, toY - p.y)) yield;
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
    if (missing === "pot") life.pots.forEach((_, i) => jolt(`pot-${i + 1}`));
    if (missing === "leaves") life.pots[readSpot(where).n].rattles = life.time;
    tell("nothing", p, where, { missing });
    yield* pause(0.35);
  }

  const standOf = (pot) => spots[`pot-${pot.n + 1}`].stand;

  /** Puts the pot down where it belongs. Tea goes on steeping there, dry leaves go back into the drawer. */
  function* putBack(p) {
    const { pot } = p;
    yield* walk(p, ...besideOthers(p, standOf(pot)));
    Object.assign(p, { face: "back", busy: true });
    yield* pause(0.2);
    heldBy(p).forEach((cup) => shelve(cup, [p.x, p.y - 26])); // never used
    Object.assign(pot, { who: null, dry: false, since: life.time });
    Object.assign(p, { pot: null, busy: false });
    jolt(`pot-${pot.n + 1}`);
  }

  /** One step to the side, so that he does not hide the pot. */
  const stepAway = (p, pot) => walk(p, ...besideOthers(p, pot.n ? [197, 98] : [97, 98]));

  /** Hot water out of the kettle. There is one kettle, so the next one waits beside it. */
  function* pourWater(p, pot) {
    const pouring = () => life.people.some((other) => other !== p && other.doing === "water");
    yield* walk(p, ...besideOthers(p, hearth.stand));
    Object.assign(p, { face: "side", flip: true });
    while (pouring()) yield;
    if (Math.hypot(hearth.stand[0] - p.x, hearth.stand[1] - p.y) > 1) yield* walk(p, ...hearth.stand);
    while (pouring()) yield;
    Object.assign(p, { busy: true, doing: "water", face: "side", flip: true, since: life.time });
    yield* pause(WATER_SECONDS);
    Object.assign(pot, { state: "steeping", dry: false, cups: CUPS_PER_POT });
    Object.assign(p, { busy: false, doing: null });
    tell("brewed", p, `pot-${pot.n + 1}`, { tea: pot.tea });
  }

  /** Leaves, water, back onto the sideboard. Goes on where it was left. False when it can not be done. */
  function* make(p, pot) {
    if (pot.state === "empty" && !pot.dry) {
      const spot = `pot-${pot.n + 1}`;
      if (pot.leaves > 0) yield* walk(p, ...besideOthers(p, standOf(pot)));
      if (pot.who && pot.who !== p.id) return false;
      if (pot.state === "empty" && !(pot.leaves > 0)) {
        yield* nope(p, "leaves", spot);
        return false;
      }
      if (pot.state !== "empty") return true; // somebody was faster
      Object.assign(p, { face: "back", busy: true, pot });
      Object.assign(pot, { who: p.id, dry: true });
      jolt(`drawer-${pot.n + 1}`);
      yield* pause(0.35);
      p.busy = false;
    }
    if (pot.dry) yield* pourWater(p, pot);
    if (p.pot === pot) yield* putBack(p);
    return true;
  }

  /** One cup for everybody at the table who wants this tea. Without a table: for the one where most do. */
  function cupsFor(p, pot, n) {
    const wanting = (at) => waitingAt(at).filter((g) => g !== p && g.wish === pot.tea).length;
    const most = n === undefined ? Math.max(...life.tables.map((_, at) => wanting(at))) : wanting(n);
    return Math.max(1, Math.min(TRAY, pot.cups, most));
  }

  /** Waits until nobody else has the pot and the tea in it is ready, and not in front of it. */
  function* awaitPot(p, pot) {
    const isTaken = () => pot.who && pot.who !== p.id;
    const isBusy = () => isTaken() || (isFree(pot) && pot.state === "steeping");
    if (!isBusy()) return;
    yield* walk(p, ...besideOthers(p, pot.n ? [197, 98] : [97, 98]), () => !isBusy());
    Object.assign(p, { face: "side", flip: pot.n > 0 });
    for (const end = life.time + PATIENCE; isBusy() && life.time < end;) yield;
  }

  /** The pot and clean cups into his hands. */
  function* take(p, pot, n) {
    const spot = `pot-${pot.n + 1}`;
    if (p.pot === pot && heldBy(p).length) return;
    yield* awaitPot(p, pot);
    yield* walk(p, ...besideOthers(p, standOf(pot)));
    p.face = "back";
    while (!cleanCup() && washing()) yield; // one is just being washed
    const missing = cleanCup() ? "pot" : "cup";
    if (missing === "cup" || pot.state !== "ready" || (pot.who && pot.who !== p.id)) {
      yield* nope(p, missing, spot);
      return;
    }
    for (let left = cupsFor(p, pot, n); left > 0 && cleanCup(); left -= 1) Object.assign(cleanCup(), { at: "hand", who: p.id, slot: null, fly: null });
    Object.assign(p, { busy: true, pot });
    pot.who = p.id;
    jolt(spot);
    yield* pause(0.35);
    p.busy = false;
    tell("filled", p, spot, { tea: pot.tea });
  }

  /** A pot was tapped: whatever comes next with it. Freshly made tea is only taken when he shall bring it somewhere. */
  function* tend(p, pot, n = undefined) {
    if (hands(p) === "used") yield* wash(p);
    if (p.pot && p.pot !== pot) yield* putBack(p);
    p.lastPot = pot;
    if (pot.who && pot.who !== p.id) yield* awaitPot(p, pot);
    const table = () => (n === undefined ? p.queue.slice(1).find(({ kind }) => kind === "table")?.n : n);
    if (pot.state === "empty" || (p.pot === pot && pot.state === "steeping")) {
      if (!(yield* make(p, pot))) return;
      if (table() === undefined) {
        if (p.queue.length < 2) yield* stepAway(p, pot);
        if (table() === undefined) return;
      }
    }
    if (pot.state === "steeping") yield* awaitPot(p, pot);
    yield* take(p, pot, table());
  }

  /** A table was tapped: pour when there is tea for it, otherwise clear it. */
  function* attend(p, n, side) {
    const pot = p.pot ?? p.lastPot; // he made it a moment ago, so it is meant for this table
    const isWanted = waitingAt(n).some((g) => g !== p) && cupOn(n, side)?.state !== "used";
    if (isWanted && pot && !heldBy(p).length && (pot.cups || pot.dry)) yield* tend(p, pot, n);
    if (p.pot && heldBy(p).length) {
      yield* serve(p, n, side);
      p.lastPot = null;
      return;
    }
    if (isWanted && pot?.cups) return; // it did not work, and he has said so
    if (p.pot) yield* putBack(p);
    p.lastPot = null;
    yield* collect(p, n, side);
  }

  /** Pours for the guest on this side, and for everybody else at the table who wants this tea. */
  function* serve(p, n, side) {
    const spot = `table-${n + 1}`;
    const table = tableSpot(n);
    const { pot } = p;
    const coming = () => life.people.some((g) => g.seat?.n === n && g !== p && !g.waiting && !g.drinks && !g.leaves);
    const wanting = () => waitingAt(n).filter((g) => g !== p && g.wish === pot.tea);
    const choose = () => {
      const guests = waitingAt(n).filter((g) => g !== p);
      return guests.find((g) => g.seat.side === side) ?? wanting()[0] ?? guests[0];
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
    while (guest && heldBy(p).length && pot.cups) {
      const goal = standFor(guest);
      if (Math.hypot(goal[0] - p.x, goal[1] - p.y) > 1) yield* walk(p, ...goal);
      if (guest.waiting && !cupOn(n, guest.seat.side)) yield* pour(p, n, guest);
      [guest] = wanting();
    }
  }

  function* pour(p, n, guest) {
    const spot = `table-${n + 1}`;
    const { pot } = p;
    const { tea } = pot;
    const [cup] = heldBy(p);
    Object.assign(p, { busy: true, doing: "pour", face: "side", flip: guest.seat.side === 0, since: life.time, pours: tableSpot(n).cups[guest.seat.side] });
    guest.waiting = false;
    guest.served = true;
    Object.assign(cup, { at: "table", who: null, table: n, side: guest.seat.side, tea });
    pot.cups -= 1;
    yield* pause(1.25);
    cup.state = guest.sits ? "full" : "used"; // he may have got up under the spout
    if (!pot.cups) pot.state = "empty";
    tell("poured", p, spot, { tea, guest: guest.id });
    tell("served", p, spot, { tea, guest: guest.id, wish: guest.wish });
    guest.servedBy = p.id;
    yield* pause(0.25);
    Object.assign(p, { busy: false, doing: null, face: "front" });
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
    if (p.pot) {
      yield* putBack(p);
      if (!cupsAt("sink").length) return;
    }
    yield* walk(p, ...besideOthers(p, spots.sink.stand));
    p.face = "back";
    for (const cup of heldBy(p)) Object.assign(cup, { at: "sink", who: null, washer: null });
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
      if (p.queue.length || (p.waiting && isOut(p.wish) && life.time - p.since > NO_TEA)) return;
      yield;
    }
    const cup = cupOn(n, p.seat.side);
    const { tea } = cup;
    Object.assign(p, { drinks: true, since: life.time });
    yield* pause(DRINK_SECONDS);
    Object.assign(cup, { state: "used" });
    p.drinks = false;
    tell("tasted", p, `table-${n + 1}`, { tea, wish: p.wish, by: p.servedBy });
    yield* pause(0.9 + p.lingers);
  }

  function* comeIn(p) {
    const guest = ["guest", "visit"].includes(p.job);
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

  const serves = ({ job }) => job === "hands" || jobsOf(job).includes("serve");

  /** Who visits takes a seat by himself, so there's something to see even if nobody taps. */
  function* arrive(p) {
    p.arrives = false;
    const seat = freeSeat();
    if (seat) yield* sit(p, seat.n, seat.side);
  }

  function* asGuest(p) {
    if (!p.sits) {
      let seat = p.seat ?? p.wants;
      while (!(seat ??= freeSeat())) yield;
      p.wants = null;
      yield* sit(p, seat.n, seat.side);
      if (!p.sits) return;
    }
    if (p.job === "visit" && !life.people.some(serves)) {
      yield* pause(1); // nobody here to ask for tea, so he just sits
      return;
    }
    yield* drink(p);
    if (!p.stays) p.leaves = true;
    else yield* pause(2);
  }

  /** Nothing to do for a moment: he waits near his work, and not in front of a guest. */
  function stepAside(p) {
    const [x, y] = besideOthers(p, String(p.job) === "wash" ? [82, 97] : [200, 97]);
    if (life.time - p.idleSince < 1.2 || Math.hypot(x - p.x, y - p.y) < 20) return null;
    const work = () => life.people.filter((g) => g.waiting).length * 10
      + life.cups.filter((cup) => cup.state === "used").length + life.pots.filter((pot) => pot.state === "ready" || canBrew(pot)).length;
    const before = work();
    return walk(p, x, y, () => work() > before);
  }

  function* doze(p) {
    if (hands(p) !== "empty") yield* wash(p);
    // Not on top of each other: everybody takes the first place nobody has taken.
    const free = BEDS.find((bed) => !life.people.some((other) => other !== p && other.bed === bed)) ?? BEDS[0];
    p.bed = free;
    yield* walk(p, ...ground.closest(...free));
    Object.assign(p, { dozes: true, face: "side", flip: p.x > 145 });
    while (!life.open) yield;
    p.dozes = false;
    p.bed = null;
  }

  const isAway = (p) => p.job === "hands" && life.time - p.orderedAt > AFK;

  /** Does somebody else see to one of these already? What was tapped counts too, so nobody gets ahead of the finger. */
  const isTaken = (p, ...names) => life.people.some((other) => other !== p && names.some((name) => other.task?.includes(name)
    || other.queue.some(({ spot, kind, n }) => spot === name || (kind === "table" && name === `cups-${n + 1}`))));

  /** Does it, and until it is done it is his: pot-1, table-1 (bring tea) or cups-1 (clear it). */
  function* claim(p, names, act) {
    p.task = names;
    yield* act;
    p.task = null;
  }

  function planServing(p) {
    const going = life.people.filter((other) => other !== p && other.task?.some((name) => name.startsWith("table")) && !heldBy(other).length).length;
    const hasCup = heldBy(p).length > 0 || cupsAt("shelf").length > going;
    if (!hasCup) return null;
    const guests = life.people.filter((g) => g.waiting && g !== p && !cupOn(g.seat.n, g.seat.side)).sort((a, b) => a.since - b.since);
    for (const { seat, wish } of guests) {
      const pot = p.pot ? p.pot.tea === wish && p.pot.state === "ready" && p.pot : potOf(wish, canPour);
      const names = pot && [`pot-${pot.n + 1}`, `table-${seat.n + 1}`];
      if (!pot || isTaken(p, ...names)) continue;
      return claim(p, names, (function* bring() {
        yield* take(p, pot, seat.n);
        if (p.pot) yield* serve(p, seat.n, seat.side);
      })());
    }
    return null;
  }

  function planMaking(p, pots) {
    const pot = pots.find((one) => one && canBrew(one) && !isTaken(p, `pot-${one.n + 1}`));
    return pot ? claim(p, [`pot-${pot.n + 1}`], make(p, pot)) : null;
  }

  function planWashing(p) {
    const used = heldBy(p).length;
    const far = (n) => Math.hypot(tableSpot(n).stand[0] - p.x, tableSpot(n).stand[1] - p.y);
    const tables = life.tables.map((_, n) => n).filter((n) => usedOn(n).length && !isTaken(p, `cups-${n + 1}`)).sort((a, b) => far(a) - far(b));
    if (tables.length && used < STACK) return claim(p, [`cups-${tables[0] + 1}`], collect(p, tables[0]));
    return used || cupsAt("sink").some((cup) => !cup.washer) ? wash(p) : null;
  }

  /** What somebody with a job does next, or null. */
  function plan(p) {
    if (p.soaks) return p.job === "soak" || p.steered ? null : rise(p);
    if (p.sits && !p.steered && p.job !== "guest") return rise(p); // he got another job on the way to his seat
    if (p.sits || p.job === "guest") return asGuest(p);
    if (p.job === "visit") return p.arrives ? arrive(p) : null;
    if (p.job === "soak") return soak(p);
    if (p.job === "hands" && !isAway(p)) {
      // What is left after serving goes back onto the sideboard, so that his hands are free for the next tap.
      if (p.pot && !p.pot.dry && p.pot.state !== "steeping" && !heldBy(p).length) {
        return (function* tidy({ pot }) { yield* putBack(p); yield* stepAway(p, pot); })(p);
      }
      const nothingToDo = !life.people.some((g) => g.waiting) && life.time - p.idleSince > 5;
      return !life.open && nothingToDo ? doze(p) : null;
    }
    const jobs = isAway(p) ? WORK : jobsOf(p.job);
    const [makes, serves, washes] = WORK.map((job) => jobs.includes(job));
    if (p.pot) {
      const unfinished = p.pot.dry || p.pot.state === "steeping";
      if (unfinished && makes) return claim(p, [`pot-${p.pot.n + 1}`], make(p, p.pot));
      return (serves && planServing(p)) || putBack(p);
    }
    if (hands(p) === "used") return (washes && planWashing(p)) || wash(p);
    const guests = life.people.filter((g) => g.waiting && g !== p).sort((a, b) => a.since - b.since);
    const wanted = guests.map((g) => potOf(g.wish, canBrew));
    return (serves && planServing(p))
      || (washes && guests.length && !cleanCup() && planWashing(p))
      || (makes && planMaking(p, wanted))
      || (washes && planWashing(p))
      || (makes && life.open && planMaking(p, life.pots)) // one pot of each, for whoever comes next
      || (life.open || life.people.some((g) => g.seat && g !== p) ? stepAside(p) : doze(p));
  }

  function* obey(p, { kind, n, side, x, y }) {
    if (kind !== "seat" || p.seat?.n !== n || p.seat.side !== side) yield* rise(p);
    if (kind !== "pot" && kind !== "table") p.lastPot = null;
    if (kind === "pot") yield* tend(p, life.pots[n]);
    else if (kind === "sink") yield* wash(p);
    else if (kind === "tub") yield* soak(p);
    else if (kind === "street") yield* walk(p, ...street.door);
    else if (kind === "floor") yield* walk(p, x, y);
    else if (kind === "seat") yield* sit(p, n, side);
    else if (kind === "table") yield* attend(p, n, side);
  }

  function* live(p) {
    if (p.entering) yield* comeIn(p);
    for (;;) {
      if (p.leaves) {
        yield* goHome(p);
        return;
      }
      if (p.queue.length) {
        const [task] = p.queue;
        yield* obey(p, task);
        if (p.queue[0] === task) p.queue.shift(); // otherwise he has changed his mind meanwhile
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
    Object.assign(p, { walks: false, doing: null, task: null, turns: false, bed: null });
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
    // A second pot is a change of mind while somebody waits, and otherwise the next one to be made.
    if (last.kind === "pot" && task.kind === "pot") return life.pots[last.n].state === "empty" && !life.people.some((g) => g.waiting);
    if (last.kind === "pot") return task.kind === "table";
    if (last.kind === "sink") return true;
    if (task.kind !== "table") return true;
    return handsAfter(p, p.queue.slice(0, -1)) !== "pot" || !waitingAt(task.n).length;
  }

  function order(p, task) {
    const last = p.queue.at(-1);
    // The same pot once more, while the tea is already in it: now he shall take it.
    const again = last?.spot === task.spot && task.kind === "pot" && p.queue.length < ORDERS && life.pots[task.n].state === "steeping";
    if (again) {
      p.queue.push(task);
      return;
    }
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
    p.queue = [...kept, task];
    if (kept.length) return;
    // With tea or water running he finishes that first, but not all the rest of it.
    if (p.busy) p.turns = true;
    else restart(p);
  }

  // ---- for the room --------------------------------------------------------------

  Object.assign(life, {
    person, isAway, wantedSeat, cupOn, usedOn, heldBy, hands, sitter, waitingAt, cupsAt, ground, jolt,

    setPeople(list) {
      const ids = new Set(list.map(({ id }) => id));
      for (const id of gone) if (!ids.has(id)) gone.delete(id);
      for (const wanted of list) {
        const p = person(wanted.id);
        const steered = ["hands", "visit"].includes(wanted.job);
        const { id, name, look: kind = "student", jacket = "night", belt = "white", job = "guest", stays = job !== "guest", lingers = 0, away = false } = wanted;
        if (p) {
          const changed = String(p.job) !== String(job); // it may be a list
          Object.assign(p, { name, look: kind, jacket, belt, job, stays, lingers, steered });
          if (changed && !p.busy && !p.entering && !p.leaves && (p.dozes || p.sits || p.soaks)) {
            p.act = (function* again() { yield* rise(p); yield* live(p); })();
          }
          continue;
        }
        if (gone.has(id)) continue;
        const [x, y] = wanted.at ?? (Math.random() < 0.5 ? street.left : street.right);
        const fresh = {
          id, name, look: kind, jacket, belt, job, stays, lingers, steered, x, y, lift: 0, face: "front", flip: false, walked: 0, walks: false, goal: null,
          queue: [], pot: null, lastPot: null, turns: false, seat: null, wants: null, sits: false, waiting: false, drinks: false, dozes: false, tub: null, soaks: false, busy: false,
          doing: null, task: null, shakes: -9, since: life.time, idleSince: life.time, orderedAt: away ? -Infinity : life.time, entering: !wanted.at, leaves: false, shoes: false,
          arrives: job === "visit", // until he has sat down once, or somebody tells him where to go
        };
        if (wanted.table !== undefined) fresh.seat = { n: wanted.table, side: wanted.side ?? freeSeat(wanted.table)?.side ?? 0 };
        fresh.act = live(fresh);
        life.people.push(fresh);
      }
      for (const p of life.people) if (!ids.has(p.id)) p.leaves = true;
      for (const p of life.people) if (p.leaves && !ids.has(p.id) && (p.dozes || p.sits || p.soaks) && !p.busy) restart(p);
    },

    setTables(list) {
      const isNew = list.length > life.tables.length;
      list.forEach(({ tea: given }, n) => {
        const tea = given ?? POTS[n];
        if (life.tables[n]) life.tables[n].tea = tea;
        else life.tables.push({ tea, since: life.time });
        // Every table brings its pot. Another tea means an empty one.
        life.pots[n] ??= { n, who: null, rattles: -9 };
        if (life.pots[n].tea !== tea) Object.assign(life.pots[n], { tea, state: "empty", cups: 0, dry: false, since: life.time });
      });
      if (isNew) {
        ground.furnish(life.tables.map((_, n) => tableSpot(n).blocked)); // only what's there is in the way
        for (const p of life.people) if (!p.sits && p.tub === null && ground.isBlocked(p.x, p.y)) [p.x, p.y] = ground.closest(p.x, p.y);
      }
      life.setLeaves(life.leaves);
    },

    /** Portions of each table's tea, or how full the one chest is that they all come out of, from 1 to 0. Without it there is enough. */
    setLeaves(given) {
      life.leaves = given;
      const all = typeof given === "number" ? Math.ceil(given * DRAWER) : undefined;
      life.pots.forEach((pot, n) => { pot.leaves = all ?? given?.[n] ?? Infinity; });
    },

    isCounted: () => Array.isArray(life.leaves),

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
      p.arrives = false;
      let task = typeof spot === "string" ? { ...readSpot(spot), ...at } : { spot: "floor", kind: "floor", x: spot[0], y: spot[1] };
      if (["table", "seat", "pot"].includes(task.kind) && !life.tables[task.n]) return false;
      if (p.job === "visit" && ["pot", "sink"].includes(task.kind)) return false; // somebody else's kitchen
      if (task.kind === "table" && ["guest", "visit"].includes(p.job)) {
        if (p.seat?.n === task.n) return false; // he's there already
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
      for (const pot of life.pots) {
        if (pot.state !== "steeping" || pot.who || life.time - pot.since < STEEP_SECONDS) continue;
        Object.assign(pot, { state: "ready", since: life.time });
        jolt(`pot-${pot.n + 1}`);
      }
      const held = steering && person(steering.id);
      for (const p of [...life.people]) {
        if (p === held) Object.assign(p, { orderedAt: life.time, arrives: false });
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
          const step = [[dx, dy], [dx, 0], [0, dy]].find(([sx, sy]) => (sx || sy) && ground.isFree(p.x + sx, p.y + sy) && !waitsForDoor(p, sx, sy));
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
        if (p.turns && !p.busy) restart(p);
        p.act.next();
      }
      moveDoor(seconds);
    },

    isStepping: (p) => p.walks || p.steps === life.time,
    stride: (p) => Math.floor(p.walked / STRIDE) % 4,
  });
  return life;
}
