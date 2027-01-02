// src/game/serve.js: how a round of serving tea goes, without the picture. Everybody says what they'd like, then it's gone, and you pour.
// Who wants what comes from the server, and shared/serve.js knows what they mean.
import { SERVE, cupAt } from "../../shared/serve.js";

/** What you learn it with. Nothing is counted there. */
export const FIRST_TABLE = {
  trays: [
    { orders: [{ who: "grandma", tea: 0, way: "plain", n: 0 }, { who: "kid", tea: 2, way: "changed", n: 0, other: 1 }], turns: [1, 0] },
  ],
};

/**
 * @param round  { trays } as in state.serve.round
 * @param allows with so many wrong cups it's over
 * @returns where you are: phase "orders" while they say it, "pours", "drinks" between two tables, "over" or "done". tray: which table,
 *   heard: who is speaking, turn: whose cup it is, wrong: what you've tried for it, and pours for the server
 */
export const begin = (round, allows = SERVE.MISSES) => ({
  round, allows, phase: "orders", tray: 0, heard: 0, turn: 0, misses: 0, wrong: [], pours: round.trays.map(() => []),
});

/** You've heard it, or they've had their tea. Nothing happens while there's a cup to fill. */
export function goOn(at) {
  if (at.phase === "drinks") return { ...at, phase: "orders", tray: at.tray + 1, heard: 0, turn: 0 };
  if (at.phase !== "orders") return at;
  return at.heard + 1 < at.round.trays[at.tray].orders.length ? { ...at, heard: at.heard + 1 } : { ...at, phase: "pours" };
}

/** @param pot 0 to 2. Nothing happens if it was the wrong one for this cup already */
export function pour(at, pot) {
  const { round, allows, tray, turn, misses, wrong } = at;
  if (at.phase !== "pours" || wrong.includes(pot)) return at;
  if (cupAt(round, tray, turn).tea !== pot) {
    return { ...at, misses: misses + 1, wrong: [...wrong, pot], phase: misses + 1 >= allows ? "over" : "pours" };
  }
  const next = { ...at, wrong: [], pours: at.pours.with(tray, [...at.pours[tray], pot]) };
  if (turn + 1 < round.trays[tray].turns.length) return { ...next, turn: turn + 1 };
  return { ...next, phase: tray + 1 < round.trays.length ? "drinks" : "done" };
}
