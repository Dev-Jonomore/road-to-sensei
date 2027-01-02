// src/game/farmer.js: what the farmer in the fields wants, and what she says to what you bring her.
//
// A STAND-IN, until the favors are there: who wants what, for how long, and what happens when it's too late. Then they say what is in
// `wantedOutside`, and what `offer` answers. Here she wants ten a day, she has all the time in the world, and you get nothing for it.
import { dayIndex } from "../../shared/rules.js";
import { GROWS } from "../../shared/world.js";
import { readFarmer, storeFarmer } from "./storage.js";

const WANTS = 10;
const NUMBERS = [
  "no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen",
  "eighteen", "nineteen", "twenty",
];
const inWords = (n) => NUMBERS[n] ?? String(n);
const big = (text) => text[0].toUpperCase() + text.slice(1);
const isContent = () => readFarmer().day === dayIndex(Date.now());

/** What everybody who lives out there wants right now, for the bubbles over their heads. */
export const wantedOutside = () => (isContent() ? {} : { farmer: { wants: "carrot", left: 1 } });

function count(carrots, radishes) {
  const both = `${big(inWords(carrots))} carrots and ${radishes === 1 ? "a radish" : `${inWords(radishes)} radishes`}.`;
  if (radishes === 0) return `${big(inWords(carrots))} carrots and no radish. She counts again. She doesn't trust it.`;
  if (radishes > 1) return `${both} She looks at you. She looks for a while.`;
  return carrots === WANTS - 1 ? `"${both} It's always like that."` : `"${both} I said ten. I'm not giving any back."`;
}

/**
 * You stand in front of her.
 * @param worn what's on your head, by the names of the pictures
 * @returns { says, takes } takes: true when everything you pulled is hers now
 */
export function offer(worn) {
  if (isContent()) return { says: "Asleep, with her hand on the pile. Tomorrow she wants ten again.", takes: false };
  const [carrots, radishes] = [GROWS.carrot, GROWS.radish].map((name) => worn.filter((one) => one === name).length);
  const all = carrots + radishes;
  if (all === 0) return { says: "\"Ten carrots. I'd get them myself, but I'm asleep.\"", takes: false };
  if (all < WANTS) return { says: `"${big(inWords(all))}. I asked for ten."`, takes: false };
  storeFarmer({ day: dayIndex(Date.now()) }); // what a favor is worth is for the server to say, here
  return { says: count(carrots, radishes), takes: true };
}
