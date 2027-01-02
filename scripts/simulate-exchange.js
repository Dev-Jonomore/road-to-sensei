// scripts/simulate-exchange.js: 60 days at the exchange. Usage: node scripts/simulate-exchange.js [seed] [runs]
// Run it after changing any number in src/exchange/rules.js. Every number of the exchange comes from there.
// The constants here describe PEOPLE only, and they are guesses until real ones have played.
import * as x from "../src/exchange/rules.js";
import { COMMON, chase, fillSlip, hold, reader, share } from "../src/exchange/habits.js";

const SEED = Number(process.argv[2] ?? 1), RUNS = Number(process.argv[3] ?? 400);
const DAYS = 60, COINS = 5000, GROUPS = [3, 6, 15];
const SHOP_A_DAY = 120 * 24; // a full tea house that never closes

// Who plays, and what one day of theirs looks like. Hours are trained hours, half speed counted as half.
const KINDS = {
  once: { comes: 0.72, hours: [17, 3], lampFull: 0.35, drains: 0.5, pours: 0.35, shopHours: [7, 3], quests: 0.7 },
  thrice: { comes: 0.97, hours: [22, 1.5], lampFull: 0.75, drains: 1, pours: 0.25, shopHours: [9, 3], quests: 1.2 },
  never_away: { comes: 1, hours: [23.5, 0.4], lampFull: 0.95, drains: 1.3, pours: 0.2, shopHours: [10, 3], quests: 1.8 },
};
const MIX = ["thrice", "once", "never_away", "once", "thrice"];
const AWAY_FOR_A_WEEK = 0.015; // chance a day that somebody is gone for 7 days
const BAD_QUEST = 0.25;
const SIGNPOST_TURNED = 0.06; // chance a day that somebody turns the signposts: twice as many go wrong
const NEW_VERSION = 0.3;
const DRAINS_A_DAY = 3; // as in shared/rules.js: after three lamps the cat is full
const SHOP_GROWS = [14, 30]; // guests an hour at first, and with a full house after about 40 days

function createRng(seed) { // mulberry32, as in simulate.js
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** What a group does in 60 days. The traders look on, except for the one who drains. */
function playGroup(size, seed) {
  const rng = createRng(seed), people = Array.from({ length: size }, (_, i) => ({ kind: KINDS[MIX[i % MIX.length]], awayUntil: -1, started: -Math.floor(rng() * 40) }));
  const about = ([middle, wide]) => middle + wide * (rng() + rng() + rng() - 1.5) * 2;
  const count = (most, mean) => { let n = 0; for (let i = 0; i < most; i++) if (rng() < mean / most) n++; return n; };
  let mischief = 1; // pranks come in waves: who gets drained drains back
  return Array.from({ length: DAYS }, (_, day) => {
    const facts = { active: 0, hours: 0, drains: 0, pours: 0, fullLamps: 0, guests: 0, badQuests: 0, newVersion: rng() < NEW_VERSION };
    mischief = Math.min(2.2, Math.max(0.3, 1 + (mischief - 1) * 0.6 + (rng() - 0.5) * 1.3));
    const bad = BAD_QUEST * (rng() < SIGNPOST_TURNED ? 2 : 1);
    for (const p of people) {
      if (day >= p.awayUntil && rng() < AWAY_FOR_A_WEEK) p.awayUntil = day + 7;
      if (day < p.awayUntil || rng() > p.kind.comes) continue;
      const k = p.kind, grown = Math.min(1, (day - p.started) / 40);
      facts.active += 1;
      facts.hours += Math.min(24, Math.max(6, about(k.hours)));
      facts.drains += count(DRAINS_A_DAY, Math.min(DRAINS_A_DAY, k.drains * mischief));
      facts.pours += count(3, k.pours);
      facts.fullLamps += rng() < k.lampFull ? 1 : 0;
      facts.guests += Math.max(0, about(k.shopHours)) * (SHOP_GROWS[0] + (SHOP_GROWS[1] - SHOP_GROWS[0]) * grown);
      for (let i = count(3, k.quests); i > 0; i--) if (rng() < bad) facts.badQuests += 1;
    }
    return facts;
  });
}

// ---------- Who trades ----------
const PLANS = {
  "A bit of everything": { plan: hold(...COMMON) },
  "Only rice": { plan: hold("rice") },
  "Only radishes": { plan: hold("radishes") },
  "Whatever went up": { plan: chase(1) },
  "Whatever fell": { plan: chase(-1) },
  "Anything, every day": { plan: (s, t, rng) => share(s, t, COMMON.filter(() => rng() < 0.4)) },
  "Every ANTHROPURR, for a week": { plan: (s, t) => (s.listed.includes("anthropurr") && t.holds.anthropurr === 0 ? { anthropurr: x.mostOf(t) } : s.day % 7 === 0 && t.holds.anthropurr > 0 ? { anthropurr: 0 } : null) },
  "Has read the rules": { plan: reader },
  "Drains for his own oil": { drains: true },
  "The same, and two friends pour": { drains: true, friends: 2 },
};

function trade(plan, days, seed, { coins = COINS, belt = "brown" } = {}) {
  const rng = createRng(seed + 7);
  let s = x.newExchange(seed), t = x.newTrader({ coins, belt }), trips = 0, fees = 0;
  const worth = [coins], at = [s];
  days.forEach((played, day) => {
    const facts = { ...played };
    if (plan.drains) { // buys oil when it's cheap, sends his cat once he has it, and sells at that bell
      if (t.holds.oil > 0) {
        facts.drains += DRAINS_A_DAY;
        facts.pours += (plan.friends ?? 0) * 3;
        t = fillSlip(s, t, { oil: 0 });
      } else if (day % 4 === 0 && s.goods.oil.price <= 103) t = fillSlip(s, t, { oil: x.mostOf(t) });
    } else t = fillSlip(s, t, plan.plan(s, t, rng));
    if (Object.values(t.slip.orders).some((n) => n !== 0)) trips += 1;
    s = x.bell(s, facts);
    const settled = x.settleSlip(s, t);
    t = settled.trader;
    fees += settled.done.reduce((sum, { fee }) => sum + fee, 0);
    if (t.coins < 0 || Object.values(t.holds).some((n) => n < 0)) throw new Error("somebody owes something");
    worth.push(x.value(s, t));
    at.push(s);
  });
  return { worth, trips, fees, at };
}

// ---------- Report ----------
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const at = (list, share) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * share))];
const percent = (n) => `${n > 0 ? "+" : ""}${(n * 100).toFixed(1)}%`;
const groupSeed = (size, run) => SEED * 1_000_003 + size * 10_007 + run;

console.log(`${RUNS} runs of ${DAYS} days each, seed ${SEED}\n\nWhat ${COINS} coins turn into, brown belt (at most ${x.EXCHANGE.HOLD.brown} of each)`);
const played = Object.fromEntries(GROUPS.map((size) => [size, Array.from({ length: RUNS }, (_, run) => playGroup(size, groupSeed(size, run)))]));
const weeksOf = (worth) => Array.from({ length: Math.floor(DAYS / 7) }, (_, w) => worth[(w + 1) * 7] - worth[w * 7]);
const result = {}, rich = {};
for (const [name, plan] of Object.entries(PLANS)) {
  const run = (options) => GROUPS.map((size) => played[size].map((days, i) => trade(plan, days, groupSeed(size, i), options)));
  const row = (groups, coins) => {
    const all = groups.flat(), ends = all.map(({ worth }) => worth.at(-1) / coins - 1), weeks = all.flatMap(({ worth }) => weeksOf(worth));
    return { groups: groups.map((g) => mean(g.map(({ worth }) => worth.at(-1) / coins - 1))), ends, weeks, trips: mean(all.map(({ trips }) => trips)), fees: mean(all.map(({ fees }) => fees / coins)) };
  };
  result[name] = row(run(), COINS);
  rich[name] = row(run({ coins: 25_000, belt: "black" }), 25_000);
}
console.table(Object.fromEntries(Object.entries(result).map(([name, r]) => [name, {
  "3 players": percent(r.groups[0]), "6 players": percent(r.groups[1]), "15 players": percent(r.groups[2]),
  "1 in 10 is worse than": percent(at(r.ends, 0.1)), "1 in 10 is better than": percent(at(r.ends, 0.9)),
  "weeks that lose": `${(r.weeks.filter((n) => n < 0).length / r.weeks.length * 100).toFixed(0)}%`, "fees he paid": percent(-r.fees), slips: r.trips.toFixed(0),
}])));

console.log(`\nWith 25,000 coins and the black belt (at most ${x.EXCHANGE.HOLD.black} of each), in coins a week. Two days of a full tea house are ${2 * SHOP_A_DAY}.`);
console.table(Object.fromEntries(Object.entries(rich).map(([name, r]) => [name, {
  "a week": mean(r.weeks).toFixed(0), "1 week in 10": at(r.weeks, 0.9).toFixed(0), "1 in 1000": at(r.weeks, 0.999).toFixed(0), "best of all": Math.max(...r.weeks).toFixed(0),
  "weeks over two days of tea": `${(r.weeks.filter((n) => n > 2 * SHOP_A_DAY).length / r.weeks.length * 100).toFixed(2)}%`,
  "less the tea he did not serve": (mean(r.weeks) - (r.trips / DAYS) * 7 * x.EXCHANGE.FUSE_HOURS * 120).toFixed(0),
}])));

console.log("\nHow lively the prices are: what a price moves by on a usual day, and where it is after 60");
const nobody = { plan: () => null };
const markets = GROUPS.map((size) => played[size].map((days, i) => trade(nobody, days, groupSeed(size, i)).at));
console.table(Object.fromEntries(x.IDS.map((id) => {
  const last = markets.flat().map((m) => m.at(-1).goods[id].price), row = {};
  GROUPS.forEach((size, g) => {
    row[`${size} players`] = `${(mean(markets[g].flatMap((m) => m.slice(1).map((s) => Math.abs(s.goods[id].candle.close / s.goods[id].candle.open - 1)))) * 100).toFixed(1)}%`;
  });
  const all = markets.flat().flatMap((m) => m.map((s) => s.goods[id].price));
  return [id, { ...row, "day 60, 1 in 10 under": at(last, 0.1), middle: at(last, 0.5), "1 in 10 over": at(last, 0.9), lowest: Math.min(...all), highest: Math.max(...all),
    "stuck at an end": `${(last.filter((p) => p <= x.EXCHANGE.FLOOR || p >= x.EXCHANGE.CEILING).length / last.length * 100).toFixed(1)}%` }];
})));
