// tools/tea/shop.js: a MADE-UP tea shop, only to try the room out. The real numbers and rules belong in
// shared/rules.js and on the server. Nothing in src/ uses this file, so it can be thrown away.
const NUMBERS = {
  startCoins: 0,
  startCups: 1,
  cupPrice: (bought) => 4 + 2 * bought,
  tablePrices: [12, 24], // the second and the third table
  cupsPerTable: 2,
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

const between = ([from, to]) => from + Math.random() * (to - from);
const shuffled = (list) => list.map((item) => [Math.random(), item]).sort(([a], [b]) => a - b).map(([, item]) => item);

/** @returns the shop. `onChange` is called when a number or a button changes. */
export function createShop(room, onChange) {
  const shop = {
    coins: NUMBERS.startCoins, stars: 0, peace: 0, cups: NUMBERS.startCups, tables: 1, oil: 1,
    friendWashes: false, friendServes: false, served: 0, washed: 0, soaking: false, tub: 0,
  };
  let guests = []; // { id, kind, look, jacket, belt, table, side, done }, done once he has had his tea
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
  };
  const canBuy = {
    cup: () => shop.coins >= price.cup() && shop.cups < shop.tables * NUMBERS.cupsPerTable,
    table: () => shop.tables <= NUMBERS.tablePrices.length && shop.coins >= price.table(),
  };

  function friendJob() {
    if (helpsOut || (shop.friendWashes && shop.friendServes)) return "help";
    if (shop.friendWashes) return "wash";
    return shop.friendServes ? "serve" : null;
  }

  function setPeople() {
    const job = friendJob();
    room.set({
      people: [
        { id: ME, name: "You", look: "student", jacket: "night", belt: "yellow", job: "hands", at: [196, 142] },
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
    if (me.pot) return waiting ? `table-${waiting.seat.n + 1}` : null;
    if (me.hands === "used" || look.cups.some(({ at }) => at === "sink")) return "sink";
    const used = look.cups.find(({ at, state }) => at === "table" && state === "used");
    if (used) return `table-${used.table + 1}`;
    return waiting && look.cups.some(({ at }) => at === "shelf") ? `pot-${NUMBERS.teas.indexOf(waiting.wish) + 1}` : null;
  }

  function invite(look) {
    if (shop.oil === null || time < nextGuestAt || guests.filter(({ done }) => !done).length >= shop.cups) return;
    const taken = new Set([
      ...look.people.filter(({ seat }) => seat).map(({ seat }) => `${seat.n} ${seat.side}`),
      ...guests.map(({ table, side }) => `${table} ${side}`),
      ...look.cups.filter(({ at }) => at === "table").map(({ table, side }) => `${table} ${side}`),
    ]);
    const free = [];
    for (let table = 0; table < shop.tables; table += 1) for (const side of [1, 0]) if (!taken.has(`${table} ${side}`)) free.push({ table, side });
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
      if (shop.oil <= 0) shop.oil = null;
    }
    const look = room.look();
    if (shop.soaking) soak(seconds);
    invite(look);
    helpIfNeeded(look);
    room.set({ oil: shop.oil, hint: hint(look) });
    shop.clean = look.cups.filter(({ at }) => at === "shelf").length;
    const now = JSON.stringify([shop.coins, shop.stars, shop.peace, shop.clean, shop.cups, shop.tables, shop.oil === null, shop.served, shop.soaking, friendJob()]);
    if (now !== shown) {
      shown = now;
      onChange(shop);
    }
  }

  const reactions = {
    tick: ({ seconds }) => tick(seconds),
    served({ who }) {
      shop.served += 1;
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

  return Object.assign(shop, {
    price, canBuy, numbers: NUMBERS,
    start() {
      room.set({ tables: [{ tea: NUMBERS.teas[0] }], cups: shop.cups, oil: shop.oil });
      setPeople();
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
      room.set({ tables: NUMBERS.teas.slice(0, shop.tables).map((tea) => ({ tea })) });
    },
    toggle(which) {
      shop[which] = !shop[which];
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
    },
    /** For films and pictures: as if you had been here for a while. */
    skipTo({ tables, cups, coins = shop.coins, oil = shop.oil }) {
      Object.assign(shop, { tables, cups, coins, oil, washed: 9 });
      room.set({ tables: NUMBERS.teas.slice(0, tables).map((tea) => ({ tea })), cups, oil });
    },
  });
}
