// src/game/machine.js: the drinks machine in one place, as the server has it: which cans are gone, and what comes out of one.
import { todayCans } from "../../shared/rules.js";

/**
 * @param place where it stands, "street" or "grove"
 * @param dojo from game/dojo.js
 */
export function serverMachine(place, dojo) {
  let slot = null; // the one that was pressed last
  const mine = () => {
    const { state, now } = dojo.getView();
    return todayCans(state, now);
  };
  dojo.refresh(); // which ones the others have had
  return {
    /** Which cans are gone, 0 to 11: mine, and the others'. */
    sold: () => [...new Set([...mine()[place], ...dojo.getView().players.flatMap(({ cans }) => cans?.[place] ?? [])])],
    /** This is the one. It's gone once the server says so. */
    take(pressed) { slot = pressed; },
    /** Whether it took a coin of mine and gave nothing, also when I've walked away since. */
    owes: () => mine().owes === place,
    /**
     * @param isKick true after a kick, when nothing came the first time
     * @returns {Promise<{ what, more, refusal }>} a name from shared/finds.js, "coin_back", or null for nothing at all. more: a second
     *   thing. refusal: why not, in words. Then a coin that went in comes back
     */
    async ask(isKick = false) {
      const { can, refusal } = await (isKick ? dojo.kickMachine(place) : dojo.buyCan(place, slot));
      return refusal ? { what: isKick ? null : "coin_back", refusal } : can;
    },
  };
}
