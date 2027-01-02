// scripts/simulate.js: how long the road to Sensei takes. Usage: npm run simulate [-- short|real] [-- seed]
// Run it after changing any number in shared/rules.js.
// Every game number comes from rules.js. The constants here describe PLAYER BEHAVIOUR only.
import { readFile } from "node:fs/promises";

// There are two roads, and the game is on one of them. Here you can walk either: it's the same file with that one word changed.
const args = process.argv.slice(2);
const ROAD = args.find((arg) => arg === "short" || arg === "real") ?? "real";
const source = await readFile(new URL("../shared/rules.js", import.meta.url), "utf8");
const line = /^const ROAD = "\w+";/m;
if (!line.test(source)) throw new Error("shared/rules.js has no line that says which road it is");
const rules = await import(`data:text/javascript,${encodeURIComponent(source.replace(line, `const ROAD = "${ROAD}";`))}`);

const DAYS = ROAD === "real" ? 420 : 60;
const SEED = Number(args.find((arg) => /^\d+$/.test(arg)) ?? 1);
const SPREAD_SEEDS = ROAD === "real" ? 15 : 60; // runs used for the "range across seeds" table
const SHOP_DAYS = 90, SHOP_SEEDS = 60;
const START = rules.nextDayAt(Date.UTC(2027, 0, 1)); // any fixed instant; aligned to a daily reset
const MILESTONE_DAYS = [1, 3, 7, 14, 30, 60, 90, 120, 150, 180, 240, 300, 360, 420].filter((day) => day <= DAYS);
const { HOUR, DAY } = rules;
const ACTIVITY_IDS = Object.keys(rules.ACTIVITIES);

// Three play styles, not game modes. Visit times are hours after the daily reset (about 5am for
// a US East player). Every visit fills the lamp and moves on to the next activity.
const PROFILES = {
  // Opens the game about 5 days in 7, once, at no fixed time.
  Lazy: [{ from: 4, to: 17, chance: 0.7 }],
  // Morning, after work, before bed. Misses 1 visit in 10.
  Normal: [{ from: 2.5, to: 3.5, chance: 0.9 }, { from: 11.5, to: 13, chance: 0.9 }, { from: 17, to: 18, chance: 0.9 }],
  // Never more than two hours away, day and night.
  Nolife: Array.from({ length: 12 }, (_, i) => ({ from: i * 2, to: i * 2, chance: 1 })),
};
const names = Object.keys(PROFILES);

// How many good rounds they play themselves, on a day when they come by.
const ROUNDS = { Lazy: 1, Normal: 2, Nolife: rules.ROUNDS.PER_DAY };

// What friends do to this player's lamp, every single day, at any time of day.
const FRIENDS = {
  "Nobody": { drains: 0, pours: 0 },
  "3 drains a day, if everyone spreads theirs": { drains: 3, pours: 0 },
  "9 drains, three friends all on you": { drains: 9, pours: 0 },
  "One friend pours some in": { drains: 0, pours: 1 },
  "3 drains, and two friends pour": { drains: 3, pours: 2 },
};

// Small seeded generator (mulberry32).
function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

function simulate(name, { drains, pours }, seed, rounds = ROUNDS[name]) {
  // One stream for the visits and one for the friends, so that the visits are the same whatever the
  // friends do, and any difference comes from them alone.
  const visits = createRng(seed * 1000 + names.indexOf(name)), friends = createRng(seed * 1000 + 500);
  const p = { state: rules.createState(START), withOilMs: 0, pouredMs: 0, lostMs: 0, masteredOn: [], beltOn: {}, daily: [], longestGap: 0 };
  let lastStep = "0:1", lastStepAt = START, turn = 0, played = 0;
  const dayOf = (now) => (now - START) / DAY;

  /** Moves the clock, and counts the hours with oil. */
  function pass(now) {
    p.withOilMs += Math.min(now - p.state.settledAt, rules.oilLeft(p.state, p.state.settledAt));
    p.state = rules.settle(p.state, now);
  }
  const does = {
    visit(now) {
      p.state = rules.setActivity(p.state, ACTIVITY_IDS[turn++ % ACTIVITY_IDS.length], now).state;
      while (rules.canPrestige(p.state)) {
        p.state = rules.prestige(p.state, now).state;
        p.masteredOn.push(dayOf(now));
      }
      if (played < rounds) {
        played++;
        const id = rules.activityOf(p.state), hours = rules.roundWorthMs(p.state) / HOUR;
        p.state = { ...p.state, progress: { ...p.state.progress, [id]: (p.state.progress[id] ?? 0) + hours * rules.PROGRESSION.BASE_PER_HOUR } };
      }
      const filled = rules.fillLamp(p.state, now);
      p.state = filled.state;
      p.pouredMs += filled.ms;
      // Progress feel: longest wait between visits that showed a new level or style.
      const step = `${p.state.stylesMastered}:${rules.levelOf(p.state)}`;
      if (step !== lastStep) {
        p.longestGap = Math.max(p.longestGap, dayOf(now) - dayOf(lastStepAt));
        lastStep = step;
        lastStepAt = now;
      }
      p.beltOn[rules.beltOf(p.state)] ??= dayOf(now);
    },
    drain(now) {
      const result = rules.drain(rules.createState(now), p.state, now);
      p.state = result.them;
      p.lostMs += result.ms;
    },
    pour(now) { p.state = rules.pourFor(rules.createState(now), p.state, now).them; },
    look(now) {
      const s = p.state; // a snapshot is not a visit
      p.daily.push({ styles: s.stylesMastered, level: rules.levelOf(s), students: rules.studentCount(s), studentsPerHour: rules.hourlyRates(s).students });
      return now;
    },
  };

  for (let day = 0; day < DAYS && !p.masteredOn.length; day++) {
    const from = START + day * DAY;
    played = 0;
    const events = PROFILES[name].map((slot) => ({
      goes: visits() < slot.chance, at: from + Math.round((slot.from + visits() * (slot.to - slot.from)) * HOUR), does: "visit",
    })).filter(({ goes }) => goes);
    for (let i = 0; i < drains; i++) events.push({ at: from + Math.round(friends() * (DAY - 2)), does: "drain" });
    for (let i = 0; i < pours; i++) events.push({ at: from + Math.round(friends() * (DAY - 2)), does: "pour" });
    events.sort((a, b) => a.at - b.at).push({ at: from + DAY - 1, does: "look" });
    for (const event of events) {
      pass(event.at);
      does[event.does](event.at);
    }
  }
  return p;
}

// ---------- Report ----------
const fmt = (n) => (n === undefined ? "-" : n.toFixed(1));
const perPlayer = (cell) => Object.fromEntries(names.map((name) => [name, cell(name)]));

const TOP = rules.PROGRESSION.MAX_LEVEL;
console.log(`rules ${rules.RULES_VERSION}, the ${ROAD} road, level ${TOP}, seed ${SEED}\n`);

const alone = perPlayer((name) => simulate(name, FRIENDS.Nobody, SEED));
console.log("LEVEL, with nobody at the lamp");
console.table(Object.fromEntries(MILESTONE_DAYS.map((d) => [`day ${d}`, perPlayer((name) => alone[name].daily[d - 1]?.level ?? "there")])));

console.log("DAY EACH BELT CAME, and the day he could be Sensei");
console.table(Object.fromEntries([
  ...rules.BELTS.map(({ id, level }) => [`${id}, level ${level}`, perPlayer((name) => fmt(alone[name].beltOn[id]))]),
  [`level ${TOP}`, perPlayer((name) => fmt(alone[name].masteredOn[0]))],
]));

console.log("DAYS FROM ONE LEVEL TO THE NEXT, all day with oil and without playing yourself");
console.table(Object.fromEntries([1, 10, 30, 50, 71, 120, 180, 239].filter((level) => level < TOP).map((level) => [
  `level ${level}`, fmt((rules.progressForLevel(level + 1) - rules.progressForLevel(level)) / (24 * rules.PROGRESSION.BASE_PER_HOUR))])));

console.log("WHAT FRIENDS DO (this seed)");
console.table(Object.entries(FRIENDS).flatMap(([friends, what]) => names.map((name) => {
  const p = simulate(name, what, SEED), days = p.masteredOn[0] ?? DAYS;
  return {
    friends, player: name, [`level ${TOP} on day`]: fmt(p.masteredOn[0]), "h with oil/day": fmt(p.withOilMs / HOUR / days),
    "h poured/day": fmt(p.pouredMs / HOUR / days), "h drained/day": fmt(p.lostMs / HOUR / days), "longest wait for a level": fmt(p.longestGap),
  };
})));

console.log(`DAY LEVEL ${TOP} WAS REACHED ACROSS ${SPREAD_SEEDS} SEEDS: min / median / max`);
const across = (name, what, rounds) => {
  const days = Array.from({ length: SPREAD_SEEDS }, (_, i) => simulate(name, what, i + 1, rounds).masteredOn[0] ?? Infinity).sort((a, b) => a - b);
  return [days[0], days[days.length >> 1], days.at(-1)].map((d) => (d === Infinity ? `>${DAYS}` : fmt(d))).join(" / ");
};
console.table(Object.fromEntries([
  ...Object.entries(FRIENDS).map(([friends, what]) => [friends, perPlayer((name) => across(name, what))]),
  ["Nobody, and never playing yourself", perPlayer((name) => across(name, FRIENDS.Nobody, 0))],
]));

// ---------- The tea shop ----------

/** Keeps tea first on the list, and on every visit fills the lamp and the tea chest and buys the cheapest thing that helps. */
function runShop(name, drains, seed) {
  const visits = createRng(seed * 1000 + names.indexOf(name)), cats = createRng(seed * 1000 + 500);
  let state = rules.setActivity(rules.createState(START), rules.SHOP.ACTIVITY, START).state;
  const days = { longestWait: 0 };
  let lastBought = START;
  for (let day = 0; day < SHOP_DAYS && days.fullHouse === undefined; day++) {
    const from = START + day * DAY;
    const events = PROFILES[name].map((slot) => ({ goes: visits() < slot.chance, at: from + Math.round((slot.from + visits() * (slot.to - slot.from)) * HOUR) })).filter(({ goes }) => goes);
    for (let i = 0; i < drains; i++) events.push({ at: from + Math.round(cats() * (DAY - 2)), isCat: true });
    for (const { at, isCat } of events.sort((a, b) => a.at - b.at)) {
      if (isCat) {
        state = rules.drain(rules.createState(at), state, at).them;
        continue;
      }
      // If the leaves ran out since the last visit, a bigger chest helps most.
      const ranOut = rules.describe(state, at).shop.leavesLeft === 0;
      state = rules.fillChest(rules.fillLamp(state, at).state, at).state;
      for (;;) {
        const { shop } = rules.describe(state, at);
        const offers = Object.entries(shop.next).filter(([what, next]) => next && (what !== "chest" || ranOut)).sort(([, a], [, b]) => a.price - b.price);
        const wanted = offers.find(([, next]) => next.refusal !== "NO_ROOM_FOR_CUPS");
        if (!wanted || wanted[1].refusal) break;
        state = rules.buy(state, wanted[0], wanted[1].step, at).state;
        days.longestWait = Math.max(days.longestWait, (at - lastBought) / DAY);
        lastBought = at;
      }
      const { shop } = rules.describe(state, at);
      if (shop.cups >= 2) days.twoCups ??= (at - START) / DAY;
      if (shop.cups >= 4) days.fourCups ??= (at - START) / DAY;
      if (shop.next.cup === null && shop.next.tea === null) days.fullHouse ??= (at - START) / DAY;
    }
  }
  return days;
}
const median = (values) => values.map((v) => v ?? Infinity).sort((a, b) => a - b)[values.length >> 1];

console.log(`THE TEA SHOP, median day across ${SHOP_SEEDS} seeds, with tea first on the list`);
console.table(Object.fromEntries([["nobody", 0], ["3 cats a day", 3], ["9 cats a day", 9]].flatMap(([who, drains]) => names.map((name) => {
  const runs = Array.from({ length: SHOP_SEEDS }, (_, i) => runShop(name, drains, i + 1));
  return [`${name}, ${who}`, {
    "2 cups": fmt(median(runs.map((r) => r.twoCups))), "4 cups": fmt(median(runs.map((r) => r.fourCups))),
    "full house": fmt(median(runs.map((r) => r.fullHouse))), "longest wait (days)": fmt(median(runs.map((r) => r.longestWait))),
  }];
}))));
