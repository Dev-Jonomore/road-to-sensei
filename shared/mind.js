// shared/mind.js: what's on your mind, and how you meditate yourself. Texts you want to know by heart come back with more and more
// words missing. The page and the bot both play by this file, and the server checks it. The haiku are in verses.js, and everything
// else about training is in rules.js.
import { DAY, HOUR, ROUNDS, beltsEarned, checkIn, creditRound, roundWorthMs, roundsLeft } from "./rules.js";
import { HAIKU } from "./verses.js";

export const MIND = Object.freeze({
  ACTIVITY: "meditation",
  THOUGHTS: 3,               // so many of your own fit in there with a white belt, and one more with every belt
  LONGEST: 240,              // characters
  FEWEST_WORDS: 4, MOST_WORDS: 48, // of something to learn by heart
  STAGES: 6,                 // good rounds until every word is missing. The next one you get through like that, and you know it
  PASSES: [0.25, 0.5, 1],    // it comes three times a round, and the last time with all the gaps of the stage
  BUTTON_GAPS: 8,            // in DMs it comes once, with so many gaps at most. Then a gap is a few words in a row
  CHOICES: 3,                // words to pick from for every gap
  MISSES: 3,                 // and with the third your mind has wandered off. It costs nothing, you just start over
  FASTEST_MS: 150,           // nobody reads and taps faster than that
  KEPT_MS: HOUR,             // how long a round that was started can be finished
  AGAIN_DAYS: [1, 3, 7, 21, 60], // what you know by heart comes back after so many days, and after the last one always after that long
});

// ---------------------------------------------------------------------------
// A text and its words
// ---------------------------------------------------------------------------

/**
 * A text in parts: [{ gap: what's in front of it, like " " or a new line, open: "(", word: "pond", close: "." }, ...].
 * A dash on its own has no word. Together they are the text again.
 */
export const partsOf = (text) => [...text.matchAll(/(\s*)(\S+)/gu)].map(([, gap, all]) => {
  const [, open, word, close] = /^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/su.exec(all);
  return { gap, open, word, close };
});
export const wordsOf = (text) => partsOf(text).map(({ word }) => word).filter(Boolean);

/** The same for a round: what's in a gap is one part, even if it's several words, and `n` says which of the gaps it is. */
export function piecesOf(text, gaps) {
  const starts = new Map(gaps.map(([word, , many], n) => [word, { n, many }]));
  const pieces = [];
  let word = -1;
  let more = 0; // words that still belong to the gap before
  for (const part of partsOf(text)) {
    if (part.word) word += 1;
    if (more > 0) {
      const last = pieces.at(-1);
      last.word += last.close + part.gap + part.open + part.word;
      last.close = part.close;
      if (part.word) more -= 1;
    } else {
      const start = part.word ? starts.get(word) : undefined;
      pieces.push({ ...part, n: start?.n });
      more = start ? start.many - 1 : 0;
    }
  }
  return pieces;
}

/** As it's kept: without spaces nobody sees, and never more than one empty line. */
export const tidy = (text) => text.replace(/\r\n?/g, "\n").replace(/[^\S\n]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

const isSame = (a, b) => a.toLocaleLowerCase("en") === b.toLocaleLowerCase("en");

// ---------------------------------------------------------------------------
// What's on your mind
// ---------------------------------------------------------------------------

/** How many of your own there's room for. */
export const mindHolds = (state) => MIND.THOUGHTS + beltsEarned(state);

/**
 * Puts something there. Nobody else ever sees it.
 * @param thought { text, isVerse, until }. isVerse: to learn it by heart, otherwise it only drifts by now and then.
 *   until: the moment it's about, for a reminder, or null
 */
export function addThought(state, { text, isVerse, until = null }, dice, now) {
  const s = checkIn(state, now);
  const { thoughts } = s.mind;
  const kept = tidy(text);
  const words = wordsOf(kept).length;
  if (thoughts.length >= mindHolds(s)) return { ok: false, code: "MIND_FULL", state: s };
  if (kept.length === 0) return { ok: false, code: "NO_THOUGHT", state: s };
  if (kept.length > MIND.LONGEST) return { ok: false, code: "THOUGHT_TOO_LONG", state: s };
  if (isVerse && (words < MIND.FEWEST_WORDS || words > MIND.MOST_WORDS)) return { ok: false, code: "NOT_A_VERSE", state: s };
  const thought = { id: `t${idOf(dice)}`, text: kept, isVerse, since: now, until: isVerse ? null : until };
  return { ok: true, state: { ...s, mind: { ...s.mind, thoughts: [...thoughts, thought] } } };
}

/** Lets go of it, and of how far you were with it. */
export function forgetThought(state, id, now) {
  const s = checkIn(state, now);
  const learned = Object.fromEntries(Object.entries(s.mind.learned).filter(([one]) => one !== id));
  const round = s.mind.round?.verse === id ? null : s.mind.round;
  return { ok: true, state: { ...s, mind: { ...s.mind, thoughts: s.mind.thoughts.filter((one) => one.id !== id), learned, round } } };
}

/** How well somebody knows a text. stage: good rounds so far, up to MIND.STAGES. times: how often it came back since they knew it. next: when it's due */
const learnedOf = ({ mind }, id) => mind.learned[id] ?? { stage: 0, times: 0, next: 0 };
const isByHeart = (learned) => learned.stage > MIND.STAGES;

/** A text one can meditate on, by its id: one of their own or a haiku. Or null. */
export function verseOf(state, id) {
  const own = state.mind.thoughts.find((one) => one.id === id && one.isVerse);
  if (own) return { id, text: own.text, by: null };
  return Object.hasOwn(HAIKU, id ?? "") ? { id, ...HAIKU[id] } : null;
}

/** The one that comes next if nobody chooses: your own that are due, then the haiku you're at, then a new one, then whatever was away the longest. */
export function nextVerse(state, now) {
  const isDue = (id) => learnedOf(state, id).next <= now;
  const byDate = (ids) => ids.toSorted((a, b) => learnedOf(state, a).next - learnedOf(state, b).next);
  const own = state.mind.thoughts.filter(({ isVerse }) => isVerse).map(({ id }) => id);
  const haiku = Object.keys(HAIKU);
  const started = haiku.filter((id) => state.mind.learned[id] && !isByHeart(learnedOf(state, id)));
  const known = haiku.filter((id) => isByHeart(learnedOf(state, id)));
  const fresh = haiku.filter((id) => !state.mind.learned[id]);
  // Everybody starts with another one.
  const first = fresh.length > 0 ? [fresh[Math.abs(state.seed) % fresh.length]] : [];
  const [id] = [...byDate(own.filter(isDue)), ...byDate(known.filter(isDue)), ...byDate(started), ...first, ...byDate([...own, ...known])];
  return verseOf(state, id);
}

// ---------------------------------------------------------------------------
// A round
// ---------------------------------------------------------------------------

const idOf = (dice) => Math.floor(dice() * 36 ** 6).toString(36).padStart(6, "0");
const drawFrom = (list, dice) => list.splice(Math.min(list.length - 1, Math.floor(dice() * list.length)), 1)[0];
const shuffled = (list, dice) => {
  const left = [...list];
  return list.map(() => drawFrom(left, dice));
};

/** How many words are missing in the end, for somebody who is that far. */
const gapsAt = (words, { stage }) => Math.min(words.length, Math.max(2, Math.ceil((words.length * (stage + 1)) / MIND.STAGES)));

/** A word written the way the missing one is, or the capital at the start of a sentence would give it away. "I" always has one. */
function dressedLike(word, right) {
  const [first] = word;
  const isBig = right[0] !== right[0].toLocaleLowerCase("en") && !/^I\b/.test(right);
  return /^I\b/.test(word) ? word : (isBig ? first.toLocaleUpperCase("en") : first.toLocaleLowerCase("en")) + word.slice(first.length);
}

/** The words of a text, so many in a row each. */
const inRuns = (words, run) => Array.from({ length: Math.ceil(words.length / run) }, (_, i) => words.slice(i * run, (i + 1) * run).join(" "));

/**
 * Gaps for so many words, in order: [[the first word that's missing, what there is to pick from, how many words that is], ...].
 * The long words go first, they say more.
 */
function rollGaps(all, many, run, dice) {
  const words = inRuns(all, run);
  const order = shuffled(words.map((_, i) => i), dice);
  const chosen = [...order.filter((i) => words[i].length > 3), ...order.filter((i) => words[i].length <= 3)].slice(0, Math.ceil(many / run)).sort((a, b) => a - b);
  const others = Object.values(HAIKU).flatMap(({ text }) => inRuns(wordsOf(text), run));
  return chosen.map((i) => {
    const choices = [words[i]];
    // Out of the same text if there's enough in it. That's harder, and nothing odd gets into something that's dear to somebody.
    for (const pool of [[...words], others]) {
      const fits = pool.filter((word) => !isSame(word, words[i]));
      while (choices.length < MIND.CHOICES && fits.length > 0) {
        const word = drawFrom(fits, dice);
        if (!choices.some((one) => isSame(one, word))) choices.push(dressedLike(word, words[i]));
      }
    }
    return [i * run, shuffled(choices, dice), Math.min(run, all.length - i * run)];
  });
}

/**
 * Starts a round. Another one that was still open is gone.
 * @param id       what to meditate on, or nothing for nextVerse()
 * @param isShort  for DMs: once, with a few gaps
 * @param dice     () => 0 to 1, the server's
 */
export function startVerse(state, id, { isShort = false }, dice, now) {
  const s = checkIn(state, now);
  const verse = id ? verseOf(s, id) : nextVerse(s, now);
  if (!verse) return { ok: false, code: "NO_VERSE", state: s };
  const words = wordsOf(verse.text);
  const most = gapsAt(words, learnedOf(s, verse.id));
  const sizes = isShort ? [most] : MIND.PASSES.map((share) => Math.ceil(most * share));
  const run = isShort && most > MIND.BUTTON_GAPS ? Math.ceil(words.length / MIND.BUTTON_GAPS) : 1;
  const round = { id: idOf(dice), verse: verse.id, text: verse.text, by: verse.by, passes: sizes.map((many) => rollGaps(words, many, run, dice)), at: now, pass: 0, gap: 0, misses: 0 };
  return { ok: true, state: { ...s, mind: { ...s.mind, round } } };
}

/** The round that's still open, or null. */
export const openVerse = ({ mind: { round } }, now) => (round && now - round.at < MIND.KEPT_MS ? round : null);

/** Ends the round. @param isGood whether it was one. Then there's less of the text next time, or it's away for a while */
function closed(s, isGood, now) {
  const { verse } = s.mind.round;
  const before = learnedOf(s, verse);
  const stage = isGood ? Math.min(before.stage + 1, MIND.STAGES + 1) : isByHeart(before) ? MIND.STAGES : before.stage;
  const times = stage > MIND.STAGES ? before.times + (isByHeart(before) ? 1 : 0) : 0;
  const days = stage > MIND.STAGES ? MIND.AGAIN_DAYS[Math.min(times, MIND.AGAIN_DAYS.length - 1)] : 0;
  const learned = isGood || stage !== before.stage ? { ...s.mind.learned, [verse]: { stage, times, next: now + days * DAY } } : s.mind.learned;
  return { ...s, mind: { ...s.mind, round: null, learned } };
}

function finished(s, now) {
  const { state, worthMs } = creditRound(closed(s, true, now), MIND.ACTIVITY, now);
  return { ok: true, state, news: "done", worthMs };
}
const lost = (s, now) => ({ ok: true, state: closed(s, false, now), news: "over", worthMs: 0 });

/** Whether that's the word. @param gap one of a pass: [the first word, what there is to pick from, how many words] */
export const isRight = (round, [word, choices, many], choice) => choices[choice] !== undefined && isSame(choices[choice], wordsOf(round.text).slice(word, word + many).join(" "));

/**
 * A whole round at once, from the page, where it's played.
 * @param answers for each pass which of the words was picked in the end for each gap: [[0, 2], ...]. misses: how many were wrong before
 * @returns {{ ok, state, news, worthMs }} worthMs is 0 when today's rounds are used up, or when it didn't work out
 */
export function finishVerse(state, id, { answers, misses }, now) {
  const s = checkIn(state, now);
  const round = openVerse(s, now);
  if (!round || round.id !== id) return { ok: false, code: "ROUND_IS_OVER", state: s };
  if (misses >= MIND.MISSES) return lost(s, now);
  const isDone = answers.length === round.passes.length
    && round.passes.every((gaps, i) => answers[i].length === gaps.length && gaps.every((gap, n) => isRight(round, gap, answers[i][n])));
  const isPossible = now - round.at >= round.passes.flat().length * MIND.FASTEST_MS;
  if (!isDone || !isPossible) return { ok: false, code: "NOT_A_ROUND", state: s };
  return finished(s, now);
}

/**
 * One word after the other, for DMs.
 * @param step "pass.gap.misses", where the player was when the button was made, so one that's pressed twice counts once
 * @returns {{ ok, state, news, worthMs }} news: "right", "miss", "again" for an old button, "over" or "done"
 */
export function pickWord(state, id, step, choice, now) {
  const s = checkIn(state, now);
  const round = openVerse(s, now);
  if (!round || round.id !== id) return { ok: false, code: "ROUND_IS_OVER", state: s };
  if (step !== `${round.pass}.${round.gap}.${round.misses}`) return { ok: true, state: s, news: "again", worthMs: 0 };
  const go = (change, news) => ({ ok: true, state: { ...s, mind: { ...s.mind, round: { ...round, ...change } } }, news, worthMs: 0 });
  if (!isRight(round, round.passes[round.pass][round.gap], choice)) return round.misses + 1 >= MIND.MISSES ? lost(s, now) : go({ misses: round.misses + 1 }, "miss");
  if (round.gap + 1 < round.passes[round.pass].length) return go({ gap: round.gap + 1 }, "right");
  if (round.pass + 1 < round.passes.length) return go({ pass: round.pass + 1, gap: 0 }, "right");
  return finished(s, now);
}

// ---------------------------------------------------------------------------
// What there is to show
// ---------------------------------------------------------------------------

/** share: how much of it is missing by now, 0 to 1. isByHeart, and next: then it comes back at that moment. */
export function progressOf(state, id) {
  const learned = learnedOf(state, id);
  return { stage: learned.stage, share: Math.min(1, learned.stage / MIND.STAGES), isByHeart: isByHeart(learned), next: isByHeart(learned) ? learned.next : null };
}

export function describeMind(state, now) {
  const { thoughts } = state.mind;
  const verse = nextVerse(state, now);
  return {
    roundsLeft: roundsLeft(state, now), // that count today, whatever you play. More are only for yourself
    roundsPerDay: ROUNDS.PER_DAY,
    worthMs: roundWorthMs(state),
    holds: mindHolds(state),
    thoughts: thoughts.map((one) => ({ ...one, ...(one.isVerse ? progressOf(state, one.id) : { isOver: one.until !== null && one.until < now }) })),
    next: { ...verse, ...progressOf(state, verse.id) },           // what the next round is about if you don't choose
    haiku: { known: Object.keys(HAIKU).filter((id) => progressOf(state, id).isByHeart).length, all: Object.keys(HAIKU).length },
    drifts: thoughts.filter(({ until }) => until === null || until >= now), // what goes by while you meditate
  };
}

/** One of the things that drift by, another one every hour, or null. */
export function thoughtAt({ drifts }, now) {
  return drifts.length > 0 ? drifts[Math.floor(now / HOUR) % drifts.length] : null;
}
