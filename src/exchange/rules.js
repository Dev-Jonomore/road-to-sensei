// src/exchange/rules.js: every rule and number of the exchange. The simulation, the page to try it on and, one day,
// the server all use this exact file. What it is meant to feel like is in docs/EXCHANGE.md.
//
// Like shared/rules.js: no imports, no clock, no Math.random, and nothing is ever mutated. You get new state back.
// Only + - * / and Math.imul/round/ceil/floor/sqrt/abs/min/max, so every engine gets the same prices.

export const EXCHANGE = Object.freeze({
  START: 100, // what everything costs on the first day, in coins
  FLOOR: 20,
  CEILING: 500,
  MOST_A_DAY: 0.25, // no price moves further than this at one bell
  FELT: Object.freeze([0.6, 0.3, 0.1]), // how much of a push is felt at this bell, the next one and the one after
  PULL: 0.06, // how much of the way home a price goes every day
  BREATH: 0.012, // luck, up or down, so that nobody can be quite sure
  FEE: 0.01, // on buying, rounded up to a whole coin
  HOLD: Object.freeze({ brown: 20, black: 26 }), // at most this many of each
  CHANGES: 3, // how often a day you may change your mind. After that, the bucket
  FUSE_HOURS: 2, // how long he stands at the counter before the slip counts
  LEARNS: 0.12, // how fast "as usual" follows what the group really does
  SPREAD_LEARNS: 0.06,
  MOST_UNUSUAL: 2.5,
});

// What moves what. `parts` are facts since the last bell, added up over everybody, each with a weight.
//   moves    how far a day that is as unusual as an unusual day gets moves the price
//   usually  how much one player alone differs from day to day. Only a starting point, the exchange learns the rest
//   grows    how many coins its home price rises every day
//   creeps   how much it rises on a day with none of it
//   follows  it has no facts of its own: it does what another one did, `after` bells later
export const GOODS = Object.freeze({
  rice: { name: "rice", moves: 0.01, usually: 4, grows: 0.16, parts: { hours: 1 } },
  oil: { name: "oil", moves: 0.07, usually: 1.1, grows: 0.05, parts: { drains: 1, pours: -1, fullLamps: -0.5 } },
  tea: { name: "tea", moves: 0.035, usually: 150, grows: 0.05, parts: { guests: 1 } },
  sardines: { name: "sardines", moves: 0.045, grows: 0.05, follows: "oil", after: 2 },
  radishes: { name: "radishes", moves: 0.08, usually: 0.6, grows: 0.05, creeps: 0.01, parts: { badQuests: -1 } },
  anthropurr: { name: "ANTHROPURR", moves: 0.1, usually: 0.4, grows: 0, rare: true, parts: { newVersion: 1 } },
});
export const IDS = Object.freeze(Object.keys(GOODS));
const KEPT = 6; // pushes remembered: three bells, and two more for the sardines

const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const split = (n) => ({ up: Math.max(0, n), down: Math.min(0, n) });
const times = (push, by) => ({ up: push.up * by, down: push.down * by });
const NONE = Object.freeze({ up: 0, down: 0 });

/** A number from 0 to 1 for this seed, day and place. */
function luck(seed, day, place) {
  let t = Math.imul(seed ^ Math.imul(day + 1, 0x9e3779b1) ^ Math.imul(place + 1, 0x85ebca6b), 1 | 0xc2b2ae35);
  t = Math.imul(t ^ (t >>> 15), 0x2c1b3c6d);
  t = Math.imul(t ^ (t >>> 12), 0x297a2d39);
  return ((t ^ (t >>> 15)) >>> 0) / 2 ** 32;
}

export function newExchange(seed = 1) {
  const good = () => ({ exact: EXCHANGE.START, price: EXCHANGE.START, home: EXCHANGE.START, usual: null, spread: null, pushes: [], candle: null });
  return { seed, day: 0, listed: IDS.filter((id) => !GOODS[id].rare), goods: Object.fromEntries(IDS.map((id) => [id, good()])) };
}

/**
 * How unusual was this day? Every fact is counted per active player and compared with what is usual in this group,
 * and by how much it usually differs. That makes three people and fifteen about equally exciting, and a habit moves nothing.
 */
function listen(good, rule, facts) {
  const active = Math.max(1, facts.active ?? 1), each = rule.rare ? 1 : active;
  const now = Object.fromEntries(Object.keys(rule.parts).map((part) => [part, Number(facts[part] ?? 0) / each]));
  const least = rule.usually / Math.sqrt(each);
  const usual = good.usual ?? now, spread = good.spread ?? least;
  let up = 0, down = 0;
  for (const [part, weight] of Object.entries(rule.parts)) {
    const by = (now[part] - usual[part]) * weight;
    if (by > 0) up += by; else down += by;
  }
  const wide = Math.max(spread, least / 2), far = (up + down) / wide;
  const fits = Math.abs(far) > EXCHANGE.MOST_UNUSUAL ? EXCHANGE.MOST_UNUSUAL / Math.abs(far) : 1;
  const push = times({ up, down }, (fits * rule.moves) / wide);
  if (rule.creeps && Object.keys(rule.parts).every((part) => now[part] === 0)) push.up += rule.creeps;
  return {
    push,
    usual: Object.fromEntries(Object.keys(now).map((part) => [part, usual[part] + (now[part] - usual[part]) * EXCHANGE.LEARNS])),
    // The average distance is about 0.8 of what statisticians call the spread.
    spread: spread + (Math.abs(up + down) * 1.25 - spread) * EXCHANGE.SPREAD_LEARNS,
  };
}

/** Everything that acts on a price at one bell, as shares of it. */
function forces(good, pushes, breath) {
  const all = EXCHANGE.FELT.map((share, i) => times(pushes[i] ?? NONE, share));
  all.push(split((EXCHANGE.PULL * (good.home - good.exact)) / good.exact), split(breath));
  return all.reduce((sum, { up, down }) => ({ up: sum.up + up, down: sum.down + down }), NONE);
}

const moved = (from, by) => clamp(from * (1 + clamp(by, -EXCHANGE.MOST_A_DAY, EXCHANGE.MOST_A_DAY)), EXCHANGE.FLOOR, EXCHANGE.CEILING);

/**
 * The bell, once a day. `facts` is what everybody did since the last one:
 * { active, hours, drains, pours, fullLamps, guests, badQuests, newVersion }
 */
export function bell(state, facts) {
  const goods = {};
  IDS.forEach((id, place) => {
    const rule = GOODS[id], good = state.goods[id];
    const heard = rule.follows
      ? { push: times(state.goods[rule.follows].pushes[rule.after - 1] ?? NONE, rule.moves / GOODS[rule.follows].moves) }
      : facts.active > 0 || rule.rare ? listen(good, rule, facts) : { push: NONE };
    const { push, ...learned } = heard, pushes = [push, ...good.pushes].slice(0, KEPT);
    const { up, down } = forces(good, pushes, (luck(state.seed, state.day, place) * 2 - 1) * EXCHANGE.BREATH);
    const exact = moved(good.exact, up + down), price = Math.round(exact);
    goods[id] = {
      ...good, ...learned, exact, price, pushes, home: good.home + rule.grows,
      candle: {
        open: good.price, close: price,
        high: Math.max(good.price, price, Math.round(moved(good.exact, up))),
        low: Math.min(good.price, price, Math.round(moved(good.exact, down))),
      },
    };
  });
  return { ...state, day: state.day + 1, listed: IDS.filter((id) => !GOODS[id].rare || facts.newVersion), goods };
}

/**
 * What the next bells bring if nothing unusual happens from now on. Everything in here could be worked out by somebody
 * who read the rules and was awake at the last bells. The robot does.
 */
export function outlook(state, id, bells = 6) {
  const rule = GOODS[id];
  let good = state.goods[id], ahead = rule.follows ? state.goods[rule.follows].pushes.slice(0, rule.after).reverse() : [];
  return Array.from({ length: bells }, () => {
    const [next, ...rest] = ahead;
    ahead = rest;
    const push = next ? times(next, rule.moves / GOODS[rule.follows].moves) : NONE;
    const pushes = [push, ...good.pushes];
    const { up, down } = forces(good, pushes, 0);
    good = { ...good, exact: moved(good.exact, up + down), home: good.home + rule.grows, pushes };
    return good.exact;
  });
}

// ---------------------------------------------------------------------------
// Somebody who trades
// ---------------------------------------------------------------------------

const EMPTY = Object.freeze({ orders: {}, last: {}, changes: 0, wet: false, late: false });
const noGoods = () => Object.fromEntries(IDS.map((id) => [id, 0]));

/** `ai`: an AI who plays. They may trade everything but the share of the people who made them. */
export const newTrader = ({ coins, belt = "brown", ai = false }) => ({ coins, belt, ai, holds: noGoods(), slip: EMPTY });

export const mostOf = (trader) => EXCHANGE.HOLD[trader.belt] ?? 0;
export const feeOn = (coins) => Math.ceil(coins * EXCHANGE.FEE);
export const value = (state, trader) => IDS.reduce((sum, id) => sum + trader.holds[id] * state.goods[id].price, trader.coins);

/** What the slip would cost at today's prices. Nobody knows what it will be at the bell. */
export const slipCost = (state, trader) => IDS.reduce((sum, id) => {
  const coins = (trader.slip.orders[id] ?? 0) * state.goods[id].price;
  return sum + coins + (coins > 0 ? feeOn(coins) : 0);
}, 0);

/**
 * Writes `by` more (or, below zero, less) of something on the slip. Nothing is bought before the bell.
 * Going on in the same direction is free. Turning around is a change, and after three of them the cat throws the bucket.
 * Answers { ok, code?, trader }. The codes: wet, bucket, insider, not_listed, too_many, not_yours, too_poor.
 */
export function placeSlip(state, trader, id, by) {
  const { slip } = trader, no = (code) => ({ ok: false, code, trader });
  const soaked = (code) => ({ ok: false, code, trader: { ...trader, slip: { ...EMPTY, wet: true } } });
  if (slip.wet) return no("wet");
  if (!GOODS[id] || !Number.isInteger(by) || by === 0) return no("not_listed");
  const order = (slip.orders[id] ?? 0) + by, direction = by > 0 ? 1 : -1;
  if (by > 0 && GOODS[id].rare && trader.ai) return soaked("insider");
  if (order > 0 && !state.listed.includes(id)) return no("not_listed");
  if (trader.holds[id] + order > mostOf(trader)) return no("too_many");
  if (trader.holds[id] + order < 0) return no("not_yours");
  const changes = slip.changes + (slip.last[id] === -direction ? 1 : 0);
  if (changes > EXCHANGE.CHANGES) return soaked("bucket");
  const next = { ...trader, slip: { ...slip, changes, orders: { ...slip.orders, [id]: order }, last: { ...slip.last, [id]: direction } } };
  if (by > 0 && slipCost(state, next) > trader.coins) return no("too_poor");
  return { ok: true, trader: next };
}

/** A friend's cat sits down on the slip: it goes in one bell later. Once per slip. */
export const sitOn = (trader) => ({ ...trader, slip: { ...trader.slip, late: trader.slip.late || !trader.slip.sat, sat: true } });

/**
 * Right after the bell: does what the slip says, at the NEW prices. Sells first, then buys as much as the coins are good
 * for, so nobody ever owes anything. Answers { trader, done: [{ id, count, price, fee, wanted }] }.
 */
export function settleSlip(state, trader) {
  if (trader.slip.late) return { trader: { ...trader, slip: { ...trader.slip, late: false, last: {}, changes: 0 } }, done: [] };
  const holds = { ...trader.holds }, done = [];
  let { coins } = trader;
  const orders = IDS.map((id) => [id, trader.slip.orders[id] ?? 0]).filter(([, count]) => count !== 0);
  for (const [id, wanted] of orders.sort((a, b) => Math.sign(a[1]) - Math.sign(b[1]))) {
    const { price } = state.goods[id];
    let count = wanted < 0 ? -Math.min(-wanted, holds[id]) : Math.min(wanted, mostOf(trader) - holds[id]);
    while (count > 0 && count * price + feeOn(count * price) > coins) count -= 1;
    const fee = count > 0 ? feeOn(count * price) : 0;
    coins -= count * price + fee;
    holds[id] += count;
    done.push({ id, count, price, fee, wanted });
  }
  return { trader: { ...trader, coins, holds, slip: EMPTY }, done };
}
