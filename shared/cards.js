// shared/cards.js: your own flashcards. Three straw dummies hold three answers, and you cut down the right one. A deck comes out of
// Quizlet or off the keyboard, it's private until you share it, and what you know stays away for longer and longer. The page and the bot
// both play by this file, and the server checks it. What a round is worth is in rules.js. Decks are kept by worker/decks.js.
import { DAY, HOUR, ROUNDS, beltsEarned, checkIn, creditRound, roundWorthMs, roundsLeft } from "./rules.js";

export const CARDS = Object.freeze({
  ACTIVITY: "martial_arts",
  DECKS: 5,                  // so many of your own with a white belt, and one more with every belt
  FEWEST: 3, MOST: 300,      // cards in one. Three dummies need three answers
  NAME: 60,                  // characters
  LONGEST: 240,              // characters of a question or an answer
  TEXT: 60_000,              // characters of a whole deck, as it's pasted
  ROUND: 8,                  // cards, if there are that many
  NEW: 4,                    // at most so many of them you've never seen, as long as older ones are due
  CHOICES: 3,
  MISSES: 5,                 // a card you get wrong comes again at the end. With the fifth the dummies need new straw, and you a break
  FASTEST_MS: 300,           // nobody reads and cuts faster than that
  KEPT_MS: HOUR,             // how long a round that was started can be finished
  AGAIN_DAYS: Object.freeze([0, 1, 3, 7, 21, 60]), // once you've known it so many times in a row, it's back after that long
});

/** The dojo's own deck, for whoever has none yet. It's everybody's, and it takes no place on a shelf. */
export const FIRST_WORDS = Object.freeze({
  id: "first-words",
  name: "First words of Japanese",
  cards: [
    ["ocha · お茶", "tea"], ["mizu · 水", "water"], ["neko · 猫", "cat"], ["inu · 犬", "dog"], ["ame · 雨", "rain"], ["yuki · 雪", "snow"],
    ["yoru · 夜", "night"], ["asa · 朝", "morning"], ["tsuki · 月", "moon"], ["hoshi · 星", "star"], ["yama · 山", "mountain"], ["kawa · 川", "river"],
    ["take · 竹", "bamboo"], ["sakura · 桜", "cherry blossom"], ["tomodachi · 友達", "friend"], ["sensei · 先生", "teacher"], ["katana · 刀", "sword"],
    ["michi · 道", "road"], ["ie · 家", "house"], ["kasa · 傘", "umbrella"], ["yume · 夢", "dream"], ["ongaku · 音楽", "music"], ["hon · 本", "book"],
    ["sakana · 魚", "fish"], ["akari · 明かり", "light, as from a lamp"], ["ohayō · おはよう", "good morning"], ["arigatō · ありがとう", "thank you"],
    ["tadaima · ただいま", "I'm home"], ["okaeri · おかえり", "welcome back"], ["oyasumi · おやすみ", "good night"],
  ],
});

// ---------------------------------------------------------------------------
// A deck
// ---------------------------------------------------------------------------

const tidy = (text) => text.replace(/\s+/g, " ").trim();
const isSame = (a, b) => a.toLocaleLowerCase("en") === b.toLocaleLowerCase("en");
// What can be between a question and its answer, the surest one first. Quizlet puts a tab there if you don't tell it otherwise.
const BETWEEN = ["\t", " :: ", " | ", " – ", " - ", " = ", ";", ": ", ","];

/**
 * Cards out of a pasted text, one on every line: the question, something in between, the answer.
 * @returns {{ cards: [[question, answer], ...], skipped }} skipped: how many lines didn't become one
 */
export function readCards(text) {
  const lines = text.replace(/\r\n?/g, "\n").split("\n").filter((line) => line.trim() !== "");
  const between = BETWEEN.find((one) => lines.filter((line) => line.includes(one)).length * 2 >= lines.length);
  const cards = [], known = new Set();
  let skipped = 0;
  for (const line of lines) {
    const at = between ? line.indexOf(between) : -1;
    const [question, answer] = at < 0 ? ["", ""] : [tidy(line.slice(0, at)), tidy(line.slice(at + between.length))];
    const key = question.toLocaleLowerCase("en");
    const fits = question && answer && question.length <= CARDS.LONGEST && answer.length <= CARDS.LONGEST && !known.has(key) && cards.length < CARDS.MOST;
    if (fits) {
      cards.push([question, answer]);
      known.add(key);
    } else skipped += 1;
  }
  return { cards, skipped };
}

/** The same the other way round, to write on in it. */
export const writeCards = (cards) => cards.map((card) => card.join("\t")).join("\n");

/** How many of your own there's room for. */
export const decksFit = (state) => CARDS.DECKS + beltsEarned(state);

/** Why this can't be a deck, or null. @param deck { name, cards } */
export function deckRefusal({ name, cards }) {
  if (name.length === 0 || name.length > CARDS.NAME) return "NO_DECK_NAME";
  const answers = new Set(cards.map(([, answer]) => answer.toLocaleLowerCase("en")));
  return cards.length < CARDS.FEWEST || answers.size < CARDS.CHOICES ? "TOO_FEW_CARDS" : null;
}

/** What a card is remembered by, so it's still known when others come or go: a short number made of its question. */
export function keyOf([question]) {
  let n = 2166136261;
  for (const letter of question.toLocaleLowerCase("en")) n = Math.imul(n ^ letter.codePointAt(0), 16777619) >>> 0;
  return n.toString(36);
}

const newOne = { times: 0, next: 0 };
/** @param learned { [key of a card]: [how many times in a row you've known it, when it's back] } of one player and one deck */
const learnedOf = (learned, card) => {
  const [times, next] = learned[keyOf(card)] ?? [];
  return next === undefined ? null : { times, next };
};

/** How far somebody is with a deck. known: cards that won't be back before a week, due: to be asked again, fresh: never seen */
export function progressOf(cards, learned, now) {
  const all = cards.map((card) => learnedOf(learned, card));
  return {
    many: cards.length,
    known: all.filter((one) => one && one.times >= 3).length,
    due: all.filter((one) => one && one.next <= now).length,
    fresh: all.filter((one) => !one).length,
  };
}

// ---------------------------------------------------------------------------
// A round
// ---------------------------------------------------------------------------

const idOf = (dice) => Math.floor(dice() * 36 ** 6).toString(36).padStart(6, "0");
const shuffled = (list, dice) => {
  const left = [...list];
  return list.map(() => left.splice(Math.min(left.length - 1, Math.floor(dice() * left.length)), 1)[0]);
};

/** Which cards come: what's due, the longest first, and a few new ones in their order. Then whatever would be back the soonest. */
function drawCards(cards, learned, now) {
  const byDate = (list) => list.toSorted((a, b) => learnedOf(learned, a).next - learnedOf(learned, b).next);
  const seen = cards.filter((card) => learnedOf(learned, card));
  const due = byDate(seen.filter((card) => learnedOf(learned, card).next <= now));
  const fresh = cards.filter((card) => !learnedOf(learned, card));
  const later = byDate(seen.filter((card) => learnedOf(learned, card).next > now));
  const news = Math.max(Math.min(CARDS.NEW, fresh.length), CARDS.ROUND - due.length);
  const first = [...due.slice(0, CARDS.ROUND - Math.min(news, fresh.length)), ...fresh.slice(0, news)];
  return [...first, ...later].slice(0, CARDS.ROUND);
}

/**
 * Starts a round. Another one that was still open is gone.
 * @param deck     { id, name, cards }
 * @param learned  see learnedOf()
 * @param isTurned the answers are asked, and the questions are what hangs on the dummies
 * @param dice     () => 0 to 1, the server's
 */
export function startCards(state, { id, name, cards }, learned, { isTurned = false }, dice, now) {
  const s = checkIn(state, now);
  const sides = (card) => (isTurned ? card.toReversed() : card);
  const asks = shuffled(drawCards(cards, learned, now), dice).map((card) => {
    const [question, answer] = sides(card);
    const choices = [answer];
    for (const other of shuffled(cards, dice)) {
      const [asked, wrong] = sides(other);
      // Two cards with the same front have two right answers, and nobody could know which one is meant.
      if (choices.length < CARDS.CHOICES && !isSame(asked, question) && !choices.some((one) => isSame(one, wrong))) choices.push(wrong);
    }
    const hung = shuffled(choices, dice);
    return { key: keyOf(card), isNew: !learnedOf(learned, card), question, choices: hung, right: hung.indexOf(answer) };
  });
  const round = { id: idOf(dice), deck: id, name, asks, at: now, ...beginning(asks) };
  return { ok: true, state: { ...s, cards: { round } } };
}

/** Where a round begins. queue: which cards are left, the next one first. cuts: what was cut down so far, [card, choice] each */
const beginning = (asks) => ({ queue: asks.map((_, i) => i), misses: 0, cuts: [] });
/** The same round from the start, for whoever plays it by themselves. */
export const fromTheStart = (round) => ({ ...round, ...beginning(round.asks) });

/** The round that's still open, or null. */
export const openCards = ({ cards: { round } }, now) => (round && now - round.at < CARDS.KEPT_MS ? round : null);

/** The card that's asked now, or undefined once all are down. */
export const askOf = ({ asks, queue }) => asks[queue[0]];

/**
 * You cut one down. The wrong one means the card comes again, after all the others.
 * @returns {{ round, news }} news: "right", "miss", "over" or "done"
 */
export function cutDown(round, choice) {
  const [at, ...left] = round.queue;
  const isRight = round.asks[at].right === choice;
  const next = {
    ...round, cuts: [...round.cuts, [at, choice]], queue: isRight ? left : [...left, at], misses: round.misses + (isRight ? 0 : 1),
  };
  return { round: next, news: isRight ? (left.length === 0 ? "done" : "right") : next.misses >= CARDS.MISSES ? "over" : "miss" };
}

/** What somebody knows after it. Whatever they got wrong once begins again, and what wasn't asked stays as it was. */
function learnedAfter(learned, { asks, cuts }, now) {
  const after = { ...learned };
  asks.forEach(({ key, right }, i) => {
    const first = cuts.find(([at]) => at === i);
    if (!first) return;
    const [times, next] = learned[key] ?? [newOne.times, newOne.next];
    if (first[1] !== right) after[key] = [0, now];
    else if (next <= now) after[key] = [times + 1, now + CARDS.AGAIN_DAYS[Math.min(times + 1, CARDS.AGAIN_DAYS.length - 1)] * DAY];
  });
  return after;
}

/** @returns {{ ok, state, news, worthMs, learned, deck }} learned: to be kept with that deck */
function ended(s, round, news, learned, now) {
  const closed = { ...s, cards: { round: null } };
  const { state, worthMs } = news === "done" ? creditRound(closed, CARDS.ACTIVITY, now) : { state: closed, worthMs: 0 };
  return { ok: true, state, news, worthMs, deck: round.deck, learned: learnedAfter(learned, round, now) };
}

/**
 * A whole round at once, from the page, where it's played. What you've learned counts, even if you didn't get through.
 * @param choices what was cut down, 0 to 2, one after the other
 * @param learned of the round's deck
 */
export function finishCards(state, id, choices, learned, now) {
  const s = checkIn(state, now);
  const open = openCards(s, now);
  if (!open || open.id !== id) return { ok: false, code: "ROUND_IS_OVER", state: s };
  let at = { round: fromTheStart(open), news: null };
  for (const choice of choices) {
    if (at.news === "done" || at.news === "over") return { ok: false, code: "NOT_A_ROUND", state: s };
    at = cutDown(at.round, choice);
  }
  const isPossible = now - open.at >= choices.length * CARDS.FASTEST_MS;
  if ((at.news !== "done" && at.news !== "over") || !isPossible) return { ok: false, code: "NOT_A_ROUND", state: s };
  return ended(s, at.round, at.news, learned, now);
}

/**
 * One after the other, for DMs.
 * @param step how many were cut down when the button was made, so one that's pressed twice counts once
 * @returns as finishCards(), and news can be "right", "miss" or, for an old button, "again"
 */
export function cutOne(state, id, step, choice, learned, now) {
  const s = checkIn(state, now);
  const open = openCards(s, now);
  if (!open || open.id !== id) return { ok: false, code: "ROUND_IS_OVER", state: s };
  if (step !== open.cuts.length) return { ok: true, state: s, news: "again", worthMs: 0 };
  const { round, news } = cutDown(open, choice);
  return news === "done" || news === "over" ? ended(s, round, news, learned, now) : { ok: true, state: { ...s, cards: { round } }, news, worthMs: 0 };
}

export const describeCards = (state, now) => ({
  roundsLeft: roundsLeft(state, now), // that count today, whatever you play. More are only for yourself
  roundsPerDay: ROUNDS.PER_DAY,
  worthMs: roundWorthMs(state),
  fits: decksFit(state),
});
