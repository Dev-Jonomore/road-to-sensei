// src/exchange/habits.js: a few plain ways to trade, for the simulation and for the four who play along on the page.
// A habit answers with how many of each good it wants to hold after the next bell, or null for "leave it".
import { EXCHANGE, GOODS, IDS, mostOf, outlook, placeSlip, slipCost, value } from "./rules.js";

export const COMMON = IDS.filter((id) => !GOODS[id].rare);

/** Spends everything evenly on these, and keeps a little for a price that goes up. */
export function share(state, trader, ids) {
  const coins = value(state, trader) * 0.95;
  const most = (id) => Math.min(mostOf(trader), Math.floor(coins / ids.length / state.goods[id].price));
  return Object.fromEntries(COMMON.map((id) => [id, ids.includes(id) ? most(id) : 0]));
}

/** Buys once and waits. */
export const hold = (...ids) => (state, trader) => (state.day === 0 ? share(state, trader, ids) : null);

/** Everything into whatever went up the most at the last bell. With -1, whatever fell. */
export const chase = (sign = 1) => (state, trader) => {
  const change = (id) => (state.goods[id].candle ? (state.goods[id].candle.close / state.goods[id].candle.open - 1) * sign : 0);
  const [best] = [...COMMON].sort((a, b) => change(b) - change(a));
  return change(best) > 0 ? share(state, trader, [best]) : null;
};

/** Has read the rules: buys what should go up by more than the trip is worth, sells what has nothing left to give. */
export function reader(state, trader) {
  const wanted = {};
  for (const id of COMMON) {
    const [next, ...later] = outlook(state, id, 7), gain = Math.max(...later) / next - 1;
    if (gain > 0.055) wanted[id] = mostOf(trader);
    else if (trader.holds[id] > 0 && gain < 0.008) wanted[id] = 0;
  }
  return Object.keys(wanted).length > 0 ? wanted : null;
}

/** Writes the slip that gets from what he holds to what he wants. The sells first, so there are coins for the rest. */
export function fillSlip(state, trader, wanted) {
  let t = trader;
  for (const sign of [-1, 1]) {
    for (const id of IDS) {
      let by = (wanted?.[id] ?? t.holds[id]) - t.holds[id];
      if (Math.sign(by) !== sign) continue;
      if (by > 0) by = Math.min(by, Math.floor((t.coins - slipCost(state, t)) * 0.97 / (state.goods[id].price * (1 + EXCHANGE.FEE))));
      if (by === 0 || Math.sign(by) !== sign) continue;
      const placed = placeSlip(state, t, id, by);
      if (placed.ok) t = placed.trader;
    }
  }
  return t;
}
