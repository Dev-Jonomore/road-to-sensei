// src/game/cards.js: how a round of flashcards goes, without the picture. Which cards come and what hangs on the dummies comes from the
// server, and shared/cards.js knows what happens when you cut one down.
import { FIRST_WORDS, askOf, cutDown, fromTheStart } from "../../shared/cards.js";

const [[tea, tea_], [water, water_], [cat, cat_], [, dog_], [rain, rain_]] = FIRST_WORDS.cards;
/** What you learn it with. Nothing is counted there. */
export const FIRST_ROUND = {
  name: "How it goes",
  asks: [
    { key: "1", isNew: true, question: tea, choices: [rain_, tea_, dog_], right: 1 },
    { key: "2", isNew: true, question: cat, choices: [cat_, water_, tea_], right: 0 },
    { key: "3", isNew: true, question: rain, choices: [dog_, water_, rain_], right: 2 },
    { key: "4", isNew: true, question: water, choices: [water_, rain_, cat_], right: 0 },
  ],
};

/**
 * @param round as in state.cards.round
 * @returns where you are: phase "asks", "right" and "wrong" while you look at what you've done, "over" or "done". ask: the card it's about,
 *   choice: what you cut down, round: as the rules have it after that
 */
export function begin(round) {
  const open = fromTheStart(round);
  return { round: open, phase: "asks", ask: askOf(open), choice: null };
}

/** You cut one down. Nothing happens while you're still looking at the last one. */
export function cut(at, choice) {
  if (at.phase !== "asks") return at;
  const { round, news } = cutDown(at.round, choice);
  return { ...at, round, choice, phase: news === "right" || news === "done" ? "right" : "wrong", ends: news === "done" || news === "over" ? news : null };
}

/** On to the next card, or to the end. */
export function goOn(at) {
  if (at.phase !== "right" && at.phase !== "wrong") return at;
  return at.ends ? { ...at, phase: at.ends } : { ...at, phase: "asks", ask: askOf(at.round), choice: null };
}

/** For the server: what was cut down, one after the other. */
export const choicesOf = ({ round }) => round.cuts.map(([, choice]) => choice);
