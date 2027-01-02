// src/game/verse.js: how a round of meditation goes, without the picture. A text comes with words missing, you pick the one that
// belongs, and between two times you breathe. What's asked comes from the server, and shared/mind.js knows what's right.
import { MIND, isRight, wordsOf } from "../../shared/mind.js";

/** One breath, in beats of the songs for it: in while the flame grows, and longer out. */
export const BREATH = { BEAT_MS: 800, IN: 4, OUT: 6 };
export const BREATH_MS = BREATH.BEAT_MS * (BREATH.IN + BREATH.OUT);

/** What you learn it with. Nothing is counted there. */
export const FIRST_BREATH = {
  text: "A warm lamp, a quiet room,\nand nothing to do\nuntil the tea is ready.",
  passes: [
    [[2, ["lamp", "room", "tea"], 1], [7, ["ready", "nothing", "quiet"], 1]],
    [[1, ["warm", "quiet", "ready"], 1], [5, ["do", "room", "tea"], 1], [10, ["until", "nothing", "lamp"], 1], [14, ["warm", "ready", "quiet"], 1]],
  ],
};

/** As long as most of it stays, you see all of it first. Later you should know it. */
const isNew = ({ text, passes }) => passes.at(-1).length <= wordsOf(text).length * 0.6;

/**
 * @param round  { text, passes } as in state.mind.round
 * @param allows with so many mistakes it's over
 * @returns where you are: phase "read", "words", "breath", "over" or "done", which pass and gap, what was wrong there, and answers for the server
 */
export const begin = (round, allows = MIND.MISSES) => ({ round, allows, phase: isNew(round) ? "read" : "words", pass: 0, gap: 0, misses: 0, wrong: [], answers: round.passes.map(() => []) });

/** @param choice which of the words, 0 to 2. Nothing happens if it was crossed out already */
export function pick(at, choice) {
  const { round, pass, gap, misses, wrong, allows } = at;
  const gaps = round.passes[pass];
  if (at.phase !== "words" || choice >= gaps[gap][1].length || wrong.includes(choice)) return at;
  if (!isRight(round, gaps[gap], choice)) {
    return { ...at, misses: misses + 1, wrong: [...wrong, choice], phase: misses + 1 >= allows ? "over" : "words" };
  }
  const answers = at.answers.with(pass, [...at.answers[pass], choice]);
  if (gap + 1 < gaps.length) return { ...at, answers, gap: gap + 1, wrong: [] };
  if (pass + 1 < round.passes.length) return { ...at, answers, pass: pass + 1, gap: 0, wrong: [], phase: "breath" };
  return { ...at, answers, gap: gap + 1, wrong: [], phase: "done" };
}

/** Whether there's nothing to pick right now, only to breathe. */
export const isBreath = ({ phase }) => phase === "read" || phase === "breath";
export const breathed = (at) => (isBreath(at) ? { ...at, phase: "words" } : at);

/** How long until the next beat of the music. @param start when one was, in the time of `now`, or null without music */
export const untilBeat = (start, now) => (start === null ? 0 : (((start - now) % BREATH.BEAT_MS) + BREATH.BEAT_MS) % BREATH.BEAT_MS);
