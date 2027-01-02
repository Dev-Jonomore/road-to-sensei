// src/game/machine.js: what comes out of a drinks machine, and which cans are gone.
//
// A STAND-IN, until the server knows about it. Here chance decides in this browser, a can costs nothing, nobody keeps what came
// out, and only you see which ones are gone. To make it real, ask the server in here and answer the same way. Nothing else has to
// change: the picture, the kick and the words don't care where the answer comes from.
import { FINDS } from "../../shared/finds.js";
import { dayIndex } from "../../shared/rules.js";
import { readCans, storeCans } from "./storage.js";

const CANS = 12;
/** How often, out of 100. The rest is nothing: then you can kick it. The one in the bamboo is better, hardly anybody gets that far. */
const CHANCES = {
  street: { trade: 62, useful: 12, joke: 8 },
  grove: { trade: 34, useful: 34, joke: 26 },
};
const KICK = { nothing: 30, coin_back: 30 }; // after a kick, out of 100. The rest is the can, and every fourth time there are two

const anyOf = (list) => list[Math.floor(Math.random() * list.length)];
const some = (kind) => anyOf(Object.keys(FINDS).filter((name) => FINDS[name].kind === kind));

/** @param place where it stands, a name from shared/world.js. Everything that's gone is back the next day */
export function standInMachine(place, now = Date.now()) {
  const day = dayIndex(now);
  const chances = CHANCES[place] ?? CHANCES.street;
  const sum = chances.trade + chances.useful + chances.joke;
  const kindOf = (dice) => (dice < chances.trade ? "trade" : dice < chances.trade + chances.useful ? "useful" : "joke");
  const read = () => {
    const { day: then, cans = [] } = readCans(place);
    return then === day ? cans.filter((slot) => slot >= 0 && slot < CANS) : [];
  };
  return {
    /** Which cans are gone, 0 to 11. */
    sold: read,
    /** This one is gone now. */
    take(slot) { storeCans(place, { day, cans: [...new Set([...read(), slot])] }); },
    /**
     * @param isKick true after a kick, when nothing came the first time
     * @returns {Promise<{ what, more }>} a name from shared/finds.js, "coin_back", or null for nothing at all. more: a second thing
     */
    async ask(isKick = false) {
      await new Promise((resolve) => { setTimeout(resolve, 400 + Math.random() * 500); }); // about as long as the server will take
      if (isKick) {
        const dice = Math.random() * 100;
        if (dice < KICK.nothing) return { what: null };
        if (dice < KICK.nothing + KICK.coin_back) return { what: "coin_back" };
        return { what: some(kindOf(Math.random() * sum)), more: Math.random() < 0.25 ? some(kindOf(Math.random() * sum)) : undefined };
      }
      const dice = Math.random() * 100;
      return { what: dice < sum ? some(kindOf(dice)) : null };
    },
  };
}
