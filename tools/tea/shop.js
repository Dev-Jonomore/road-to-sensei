// tools/tea/shop.js: a MADE-UP tea shop, only to try the room out. The real numbers and rules belong in
// shared/rules.js and on the server. Nothing in src/ uses this file, so it can be thrown away.
import { CUPS_PER_POT } from "../../src/scene/pixel/tea/life.js";
import { SKINS } from "../../shared/skins.js";

const NUMBERS = {
  startCoins: 0,
  startCups: 1,
  cupPrice: (bought) => 4 + 2 * bought,
  tablePrices: [12, 24], // the second and the third table
  cupsPerTable: 2,
  leavesPrice: 3,
  portions: 5, // what one buys at once, and what a new table brings along
  teas: ["green", "roasted", "cherry"], // table 1, 2, 3
  nextGuest: [2, 3], // seconds until somebody comes for a free seat
  rightTea: { coins: 3, stars: 1 },
  wrongTea: { coins: 1, stars: 0 },
  washedCup: 1,
  tubFree: 8, // seconds
  tubCoinEvery: 2, // seconds
  tubPeaceEvery: 2, // seconds
  oilSeconds: 420, // how long the lamp burns
};
const LOOKS = [
  { look: "grandma" }, { look: "kid" }, { look: "teal" }, { look: "beard" },
  { look: "student", jacket: "red", belt: "blue" }, { look: "student", jacket: "ochre", belt: "black" }, { look: "student", jacket: "plum", belt: "orange" },
];
export const ME = "me";
const FRIEND = "friend";
// What the other seven do while everybody is here. Those with a seat drink one tea after the other, until the lamp is out: then all doze off.
const JOBS = [
  { job: "make", at: [110, 97] }, { job: "serve", at: [196, 97] }, { job: "wash", at: [70, 97] }, { job: "soak", at: [230, 97] },
  { job: "soak", at: [250, 97] }, { job: "guest", stays: true, table: 0, side: 0 }, { job: "guest", stays: true, table: 1, side: 1 },
];
const BELTS = ["green", "blue", "orange", "purple", "brown", "red", "white"];

const between = ([from, to]) => from + Math.random() * (to - from);
const shuffled = (list) => list.map((item) => [Math.random(), item]).sort(([a], [b]) => a - b).map(([, item]) => item);

/** @returns the shop. `onChange` is called when a number or a button changes. */
export function createShop(room, onChange, { skin = "student", everybody = false } = {}) {
  const shop = {
    skin, everybody,
    coins: NUMBERS.startCoins, stars: 0, peace: 0, cups: NUMBERS.startCups, tables: 1, oil: 1, leaves: [NUMBERS.portions],
    friendMakes: false, friendWashes: false, friendServes: false, brewed: 0, served: 0, washed: 0, soaking: false, tub: 0,
  };
  let guests = []; // { id, kind, look, jacket, belt, table, side, served, done }, done once he has had his tea
  let nextGuestAt = 0;
  let guestNumber = 0;
  let lastLook = null;
  let helpsOut = false; // the friend came because you sat down or went into the tub
  let time = 0;
  let soakedFor = 0;
  let taste = null; // what you like on this visit: { ranks, regular, last }
  let shown = "";

  const price = {
    cup: () => NUMBERS.cupPrice(shop.cups - NUMBERS.startCups),
    table: () => NUMBERS.tablePrices[shop.tables - 1],
    // Never a dead end: without leaves, tea and coins there is a gift.
    leaves: () => (shop.coins < NUMBERS.leavesPrice && !room.look().pots.some(({ cups }, n) => cups || shop.leaves[n]) ? 0 : NUMBERS.leavesPrice),
  };
  const canBuy = {
    cup: () => shop.coins >= price.cup() && shop.cups < shop.tables * NUMBERS.cupsPerTable,
    table: () => shop.tables <= NUMBERS.tablePrices.length && shop.coins >= price.table(),
    leaves: () => shop.coins >= price.leaves(),
  };

  /** What is switched on, and everything while you sit or soak. */
  function friendJob() {
    if (helpsOut) return "help";
    const jobs = [shop.friendMakes && "make", shop.friendServes && "serve", shop.friendWashes && "wash"].filter(Boolean);
    return jobs.length ? jobs : null;
  }

  const jacketOf = (look) => (look === "student" ? "night" : look);

  function friends() {
    if (!shop.everybody) return [];
    return Object.keys(SKINS).filter((look) => look !== shop.skin)
      .map((look, i) => ({ id: look, name: SKINS[look].name.replace("The ", ""), look, jacket: jacketOf(look), belt: BELTS[i], ...JOBS[i], ...(shop.oil === null && JOBS[i].job === "guest" ? { job: "help" } : {}) }));
  }

  function setPeople() {
    const job = friendJob();
    room.set({
      people: [
        ...friends(),
        { id: ME, name: "You", look: shop.skin, jacket: jacketOf(shop.skin), belt: "yellow", job: "hands", at: [196, 142] },
        ...(job ? [{ id: FRIEND, name: "Hana", look: "student", jacket: "teal", belt: "green", job }] : []),
        ...guests.map((guest) => ({ ...guest, job: "guest" })),
      ],
    });
  }

  /** The arrow over the next thing to do, for the first two guests. */
  function hint(look) {
    if (shop.washed > 1 || shop.oil === null || friendJob()) return null;
    const me = look.people.find(({ id }) => id === ME);
    if (!me || me.sits || me.soaks || me.away) return null;
    const waiting = look.people.find((p) => p.waiting);
    const table = waiting ? `table-${waiting.seat.n + 1}` : null;
    if (me.queue[0]?.startsWith("pot") || (me.pot && look.cups.some(({ who }) => who === ME))) return table;
    if (me.hands === "used" || look.cups.some(({ at }) => at === "sink")) return "sink";
    const used = look.cups.find(({ at, state }) => at === "table" && state === "used");
    if (used) return `table-${used.table + 1}`;
    const pot = waiting && NUMBERS.teas.indexOf(waiting.wish);
    return waiting && (look.pots[pot].cups || shop.leaves[pot]) && look.cups.some(({ at }) => at === "shelf") ? `pot-${pot + 1}` : null;
  }

  /** Is there tea for one more at this table, after those who sit there without one? */
  function hasTea(look, table) {
    const promised = guests.filter((guest) => guest.table === table && !guest.served).length;
    return look.pots[table].cups + shop.leaves[table] * CUPS_PER_POT > promised;
  }

  function invite(look) {
    if (shop.oil === null || time < nextGuestAt || guests.filter(({ done }) => !done).length >= shop.cups) return;
    const taken = new Set([
      ...friends().filter(({ job }) => job === "guest").map(({ table, side }) => `${table} ${side}`),
      ...look.people.filter(({ seat }) => seat).map(({ seat }) => `${seat.n} ${seat.side}`),
      ...guests.map(({ table, side }) => `${table} ${side}`),
      ...look.cups.filter(({ at }) => at === "table").map(({ table, side }) => `${table} ${side}`),
    ]);
    const free = [];
    for (let table = 0; table < shop.tables; table += 1) for (const side of [1, 0]) if (!taken.has(`${table} ${side}`) && hasTea(look, table)) free.push({ table, side });
    if (!free.length) return;
    // To the emptiest table first, so a new one is used at once.
    const count = ({ table }) => guests.filter((guest) => guest.table === table).length;
    const seat = shuffled(free).sort((a, b) => count(a) - count(b))[0];
    guestNumber += 1;
    const here = new Set(guests.map(({ kind }) => kind));
    lastLook = shuffled(LOOKS.filter((kind) => kind !== lastLook && !here.has(kind)))[0];
    guests.push({ id: `guest-${guestNumber}`, kind: lastLook, ...lastLook, ...seat });
    nextGuestAt = time + between(NUMBERS.nextGuest);
    setPeople();
  }

  function setLeaves(n, more) {
    shop.leaves = shop.leaves.map((portions, i) => portions + (i === n ? more : 0));
    room.set({ leaves: shop.leaves });
  }

  function earn(coins, stars, from) {
    shop.coins += coins;
    shop.stars += stars;
    room.pop(from, "coin", { text: `+${coins}`, delay: stars ? 0.5 : 0.2 });
    if (stars) room.pop(from, "star", { delay: 1 });
  }

  /** You drank a tea yourself. What you like is a secret, and another one on every visit. */
  function enjoy(tea) {
    taste ??= { ranks: shuffled(NUMBERS.teas), regular: Math.random() < 0.5, last: null };
    let hearts = 3 - taste.ranks.indexOf(tea);
    if (taste.last === tea) hearts += taste.regular ? 1 : -1;
    hearts = Math.max(1, Math.min(3, hearts));
    taste.last = tea;
    shop.peace += hearts;
    room.pop(ME, "heart", { count: hearts });
    room.pop(ME, "moon", { text: `+${hearts}`, delay: 0.8 });
  }

  function soak(seconds) {
    const before = soakedFor;
    soakedFor += seconds;
    const passes = (every, from = 0) => Math.floor((soakedFor - from) / every) > Math.floor((before - from) / every);
    if (passes(NUMBERS.tubPeaceEvery)) {
      shop.peace += 1;
      room.pop(ME, "moon", { text: "+1" });
    }
    if (soakedFor < NUMBERS.tubFree || !passes(NUMBERS.tubCoinEvery, NUMBERS.tubFree)) return;
    if (shop.tub > 0) {
      shop.tub -= 1;
      room.set({ tub: { coins: shop.tub } });
    } else {
      shop.soaking = false; // only what lay on the edge is taken, then he climbs out
      room.go(ME, [226, 96]);
    }
  }

  /** What still lies on the edge of the tub is yours again. */
  function takeBack() {
    shop.coins += shop.tub;
    shop.tub = 0;
    room.set({ tub: { coins: 0 } });
  }

  function helpIfNeeded(look) {
    const me = look.people.find(({ id }) => id === ME);
    if (shop.tub && !shop.soaking && me && !me.soaks && !me.queue.includes("tub")) takeBack(); // changed his mind on the way
    const needed = Boolean(me && (me.sits || me.soaks || /^(seat|tub)/.test(me.queue[0] ?? "")));
    if (needed === helpsOut) return;
    helpsOut = needed;
    setPeople();
  }

  function tick(seconds) {
    time += seconds;
    if (shop.oil !== null) {
      shop.oil -= seconds / NUMBERS.oilSeconds;
      if (shop.oil <= 0) {
        shop.oil = null;
        setPeople();
      }
    }
    const look = room.look();
    if (shop.soaking) soak(seconds);
    invite(look);
    helpIfNeeded(look);
    room.set({ oil: shop.oil, hint: hint(look) });
    shop.clean = look.cups.filter(({ at }) => at === "shelf").length;
    const now = JSON.stringify([shop.coins, shop.stars, shop.peace, shop.clean, shop.cups, shop.tables, shop.oil === null, shop.served, shop.soaking, shop.leaves, price.leaves(), friendJob(), shop.skin, shop.everybody]);
    if (now !== shown) {
      shown = now;
      onChange(shop);
    }
  }

  const reactions = {
    tick: ({ seconds }) => tick(seconds),
    brewed({ who, tea }) {
      shop.brewed += 1;
      const n = NUMBERS.teas.indexOf(tea);
      setLeaves(n, -1);
      if (who === ME) room.pop(ME, "leaf", { text: "-1" });
    },
    served({ who, guest: id }) {
      shop.served += 1;
      const guest = guests.find((one) => one.id === id);
      if (guest) guest.served = true;
      if (who === ME) taste = null; // back at work: that visit is over
    },
    tasted({ who, tea, wish }) {
      if (who === ME) {
        enjoy(tea);
        return;
      }
      const guest = guests.find(({ id }) => id === who);
      if (guest) guest.done = true;
      nextGuestAt = Math.max(nextGuestAt, time + NUMBERS.nextGuest[0]);
      const right = tea === wish;
      room.pop(who, right ? "heart" : "half");
      const { coins, stars } = right ? NUMBERS.rightTea : NUMBERS.wrongTea;
      earn(coins, stars, who);
    },
    washed() {
      shop.washed += 1;
      earn(NUMBERS.washedCup, 0, "sink");
    },
    soaking({ who }) {
      if (who !== ME) return;
      shop.soaking = true;
      soakedFor = 0;
    },
    left({ who, where }) {
      if (where === "tub" && who === ME) {
        shop.soaking = false;
        takeBack();
      }
      if (where !== "street" || !guests.some(({ id }) => id === who)) return;
      guests = guests.filter(({ id }) => id !== who);
      setPeople();
    },
  };

  /** So many people need all three tables, and cups for everybody. */
  const makeRoom = () => shop.skipTo({ tables: 3, cups: 6 });

  return Object.assign(shop, {
    price, canBuy, numbers: NUMBERS,
    start() {
      room.set({ tables: [{ tea: NUMBERS.teas[0] }], cups: shop.cups, oil: shop.oil, leaves: shop.leaves });
      if (shop.everybody) makeRoom();
      setPeople();
    },
    be(look) {
      shop.skin = look;
      setPeople();
      onChange(shop);
    },
    hear: (event) => reactions[event.type]?.(event),
    buyCup() {
      if (!canBuy.cup()) return;
      shop.coins -= price.cup();
      shop.cups += 1;
      room.set({ cups: shop.cups });
    },
    buyTable() {
      if (!canBuy.table()) return;
      shop.coins -= price.table();
      shop.tables += 1;
      shop.leaves = [...shop.leaves, NUMBERS.portions];
      room.set({ tables: NUMBERS.teas.slice(0, shop.tables).map((tea) => ({ tea })), leaves: shop.leaves });
    },
    /** Five portions of the tea there is least of. */
    buyLeaves() {
      if (!canBuy.leaves()) return;
      shop.coins -= price.leaves();
      const n = shop.leaves.indexOf(Math.min(...shop.leaves));
      setLeaves(n, NUMBERS.portions);
      room.pop(`pot-${n + 1}`, "leaf", { text: `+${NUMBERS.portions}` });
    },
    toggle(which) {
      shop[which] = !shop[which];
      if (which === "everybody" && shop.everybody) makeRoom();
      setPeople();
    },
    bathe(coins) {
      if (coins > shop.coins || shop.soaking || shop.tub) return;
      shop.coins -= coins;
      shop.tub = coins;
      room.set({ tub: { coins } });
      room.go(ME, "tub");
    },
    fillLamp() {
      shop.oil = 1;
      room.set({ oil: 1 });
      setPeople();
    },
    /** For films and pictures: as if you had been here for a while. */
    skipTo({ tables, cups, coins = shop.coins, oil = shop.oil, leaves = Array(tables).fill(NUMBERS.portions) }) {
      Object.assign(shop, { tables, cups, coins, oil, leaves, washed: 9 });
      room.set({ tables: NUMBERS.teas.slice(0, tables).map((tea) => ({ tea })), cups, oil, leaves });
    },
  });
}
