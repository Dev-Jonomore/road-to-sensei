// shared/kata.js: playing martial arts yourself. Somebody shows you a row of cuts, and you do them back. The page and the bot
// both play by this file, and the server checks it. The moves are in moves.js, everything else about training is in rules.js.
import { HOUR, ROUNDS, beltsEarned, checkIn, creditRound, dayIndex, levelOf, roadOf, roundWorthMs, roundsLeft } from "./rules.js";
import { FAMILIES, MOVES } from "./moves.js";

export const KATA = Object.freeze({
  ACTIVITY: "martial_arts",
  ROWS: 3,                 // make a round
  MISSES: 3,               // and with the third mistake it's over. It costs nothing, you just start another one
  BEAT_MS: 480,            // between two cuts when they're shown: the beat of Neon Kata
  FASTEST_MS: 90,          // nobody cuts faster than that, so a round that did wasn't one
  KEPT_MS: HOUR,           // how long a round that was started can be finished
  // When you choose a new move: first at this level, then at every tenth.
  FIRST_CHOICE: 5, LEVELS_PER_CHOICE: 10,
  CHOICES: 3,              // to choose from
  MOVES_PER_TIER: 4,       // a longer kind of move turns up with every so many you know
});

// The kata everybody puts together from their own moves, for their friends to get past.
export const SPAR = Object.freeze({
  MOVES: 5,                // the most there can be in it
  CUTS: 8,                 // the most there can be in all of them with a white belt, and one more with every belt
  PASSES: 3,               // so often it comes at you, and the last time in another order
  FASTEST_MS: 350,         // between two cuts that come at you. They come with the beat, so nobody is through any sooner
});

export const CUTS = Object.freeze({
  L: { name: "left", arrow: "←" }, U: { name: "up", arrow: "↑" }, R: { name: "right", arrow: "→" }, D: { name: "down", arrow: "↓" },
});
const CUT_IDS = Object.keys(CUTS);

export const arrowsOf = (cuts) => [...cuts].map((cut) => CUTS[cut].arrow).join(" ");

// ---------------------------------------------------------------------------
// The moves you know
// ---------------------------------------------------------------------------

/** Only the ones that still exist. A move that was taken out of moves.js can be chosen again. */
export const movesOf = ({ kata }) => kata.moves.filter((id) => Object.hasOwn(MOVES, id));

/** How many moves somebody has earned by now. A finished style keeps its own. */
function choicesEarned(state) {
  const upTo = (level) => (level >= KATA.FIRST_CHOICE ? 1 : 0) + Math.floor(level / KATA.LEVELS_PER_CHOICE);
  return state.stylesMastered * upTo(roadOf(state).top) + upTo(levelOf(state));
}

/** The level at which there's the next one to choose. */
function nextChoiceAt(state) {
  const level = levelOf(state);
  const next = level < KATA.FIRST_CHOICE ? KATA.FIRST_CHOICE : (Math.floor(level / KATA.LEVELS_PER_CHOICE) + 1) * KATA.LEVELS_PER_CHOICE;
  return next <= roadOf(state).top ? next : null;
}

/** Numbers from 0 to 1 that look like chance, but are always the same ones for the same seed. */
function series(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

const drawFrom = (list, dice) => list[Math.min(list.length - 1, Math.floor(dice() * list.length))];

/**
 * The ids of the moves to choose from, or null if it isn't time. Everyone gets other ones, and they stay the same
 * until you've chosen, so looking away and back doesn't help.
 */
export function offerFor(state) {
  const known = movesOf(state);
  if (known.length >= choicesEarned(state)) return null;
  const dice = series(state.seed + (known.length + 1) * 7919);
  const highest = 1 + Math.floor(known.length / KATA.MOVES_PER_TIER);
  let pool = Object.keys(MOVES).filter((id) => !known.includes(id) && MOVES[id].tier <= highest);
  if (pool.length === 0) pool = Object.keys(MOVES).filter((id) => !known.includes(id));
  const offer = [];
  while (offer.length < KATA.CHOICES && pool.length > 0) {
    const longest = Math.max(...pool.map((id) => MOVES[id].tier));
    const first = offer.length === 0 ? pool.filter((id) => MOVES[id].tier === longest) : pool; // one of the newest kind is always there
    const id = drawFrom(first, dice);
    offer.push(id);
    const others = pool.filter((one) => MOVES[one].family !== MOVES[id].family);
    pool = others.length > 0 ? others : pool.filter((one) => one !== id);
  }
  return offer.length > 0 ? offer : null;
}

/** Learns one of the moves from offerFor(). */
export function chooseMove(state, id, now) {
  const s = checkIn(state, now);
  if (!offerFor(s)?.includes(id)) return { ok: false, code: "NOT_OFFERED", state: s };
  return { ok: true, state: { ...s, kata: { ...s.kata, moves: [...movesOf(s), id] } } };
}

// ---------------------------------------------------------------------------
// Your own kata
// ---------------------------------------------------------------------------

export const cutsInAll = (ids) => ids.reduce((sum, id) => sum + MOVES[id].cuts.length, 0);
/** How many cuts fit into it. */
export const kataHolds = (state) => SPAR.CUTS + beltsEarned(state);

/** The moves in somebody's kata, in order. Whoever hasn't put one together yet has the newest moves in it that fit. */
export function ownKataOf(state) {
  const known = movesOf(state);
  const own = state.kata.own.filter((id) => known.includes(id));
  if (own.length > 0) return own;
  const newest = [];
  for (const id of known.toReversed()) {
    if (newest.length < SPAR.MOVES && cutsInAll([...newest, id]) <= kataHolds(state)) newest.unshift(id);
  }
  return newest;
}

/** @param ids moves one knows, each once. None at all: back to the newest ones */
export function setOwnKata(state, ids, now) {
  const s = checkIn(state, now);
  const known = movesOf(s);
  if (!ids.every((id) => known.includes(id)) || new Set(ids).size < ids.length) return { ok: false, code: "UNKNOWN_MOVE", state: s };
  if (ids.length > SPAR.MOVES || cutsInAll(ids) > kataHolds(s)) return { ok: false, code: "KATA_TOO_LONG", state: s };
  return { ok: true, state: { ...s, kata: { ...s.kata, own: ids } } };
}

// ---------------------------------------------------------------------------
// A round
// ---------------------------------------------------------------------------

/** How many cuts are in each row: 3, 4 and 5 with a white belt, 8, 9 and 10 with a black one. */
const lengthsFor = (state) => Array.from({ length: KATA.ROWS }, (_, i) => 3 + i + Math.round((beltsEarned(state) * 5) / 7));

/** One row, as [[move id or null for a single cut, its cuts], ...]. @param first a move that has to be in it */
function rollRow(known, length, dice, first = null) {
  const row = [];
  let left = length;
  const add = (id, cuts) => { row.push([id, cuts]); left -= cuts.length; };
  if (first && MOVES[first].cuts.length <= left) add(first, MOVES[first].cuts);
  while (left > 0) {
    const fits = known.filter((id) => MOVES[id].cuts.length <= left && id !== row.at(-1)?.[0]);
    // A single cut in between now and then, or everything would be known by heart.
    if (fits.length > 0 && dice() < 0.8) {
      const id = drawFrom(fits, dice);
      add(id, MOVES[id].cuts);
    } else {
      const before = row.map(([, cuts]) => cuts).join("").slice(-2);
      add(null, drawFrom(CUT_IDS.filter((cut) => before !== cut + cut), dice)); // never the same three times by chance
    }
  }
  return row;
}

const idOf = (dice) => Math.floor(dice() * 36 ** 6).toString(36).padStart(6, "0");
const cutsOf = (row) => row.map(([, cuts]) => cuts).join("");

/**
 * Starts a round. Another one that was still open is gone.
 * @param dice () => 0 to 1, the server's
 */
export function startRound(state, dice, now) {
  const s = checkIn(state, now);
  const known = movesOf(s);
  const rows = lengthsFor(s).map((length, i) => rollRow(known, length, dice, i === 0 ? known.at(-1) : null)); // the newest gets practised
  return { ok: true, state: { ...s, kata: { ...s.kata, round: { id: idOf(dice), rows, at: now, row: 0, cuts: 0, misses: 0 } } } };
}

/** Who one has sparred with today: their id, and whether one got past their kata. Only the first time a day is written down. */
const boutsOf = ({ kata: { bouts } }, now) => (bouts.day === dayIndex(now) ? bouts.with : {});

function shuffled(list, dice) {
  const left = [...list];
  return list.map(() => left.splice(Math.min(left.length - 1, Math.floor(dice() * left.length)), 1)[0]);
}

/**
 * Sparring: a round against a friend's kata. It doesn't matter where the friend is meanwhile.
 * @param friend { id, name, state }
 * @param isSlow one move after the other to remember, like any other round. Otherwise all of it comes at you with the beat, three times
 */
export function startBout(state, friend, { isSlow = false }, dice, now) {
  const s = checkIn(state, now);
  const own = ownKataOf(friend.state);
  if (own.length === 0) return { ok: false, code: "NO_KATA", state: s };
  const moves = own.map((id) => [id, MOVES[id].cuts]);
  const rows = isSlow ? moves.map((one) => [one]) : Array.from({ length: SPAR.PASSES }, (_, i) => (i < SPAR.PASSES - 1 ? moves : shuffled(moves, dice)));
  const today = boutsOf(s, now);
  const round = {
    id: idOf(dice), rows, at: now, row: 0, cuts: 0, misses: 0, isSlow,
    with: { id: friend.id, name: friend.name }, counts: !Object.hasOwn(today, friend.id),
  };
  // Lost until it's won, so that nobody starts over when it looks bad.
  return { ok: true, state: { ...s, kata: { ...s.kata, round, bouts: { day: dayIndex(now), with: { [friend.id]: false, ...today } } } } };
}

/** The round that's still open, or null. */
export const openRound = ({ kata: { round } }, now) => (round && now - round.at < KATA.KEPT_MS ? round : null);

const closed = (s) => ({ ...s, kata: { ...s.kata, round: null } });

/** What others get to know about it, if it was a bout. */
const boutIn = ({ with: friend, counts }, isWon) => (friend ? { bout: { with: friend, counts, isWon } } : {});

function finished(s, now) {
  const { round } = s.kata;
  const bouts = round.with && round.counts ? { day: dayIndex(now), with: { ...boutsOf(s, now), [round.with.id]: true } } : s.kata.bouts;
  const { state, worthMs } = creditRound(closed({ ...s, kata: { ...s.kata, bouts } }), KATA.ACTIVITY, now);
  return { ok: true, state, news: "done", worthMs, ...boutIn(round, true) };
}

const lost = (s) => ({ ok: true, state: closed(s), news: "over", worthMs: 0, ...boutIn(s.kata.round, false) });

/**
 * A whole round at once, from the page, where it's played. The order of the cuts is what counts, so that's what's checked.
 * @param answers what was done for each row, like ["LUR", ...]. @param misses how many rows had to be shown again
 * @returns {{ ok, state, news, worthMs, bout }} worthMs is 0 when today's rounds are used up, or when it didn't work out.
 *   bout: { with, counts, isWon } if it was one, and whether it's to be written down
 */
export function finishRound(state, id, { answers, misses }, now) {
  const s = checkIn(state, now);
  const round = openRound(s, now);
  if (!round || round.id !== id) return { ok: false, code: "ROUND_IS_OVER", state: s };
  if (misses >= KATA.MISSES) return lost(s);
  const wanted = round.rows.map(cutsOf);
  const isRight = answers.length === wanted.length && wanted.every((cuts, i) => cuts === answers[i]);
  const isPossible = now - round.at >= wanted.join("").length * (round.with && !round.isSlow ? SPAR.FASTEST_MS : KATA.FASTEST_MS);
  if (!isRight || !isPossible) return { ok: false, code: "NOT_A_ROUND", state: s };
  return finished(s, now);
}

/**
 * One cut after the other, for DMs.
 * @param step "row.cuts", where the player believes they are, so a button that's pressed twice counts once
 * @returns {{ ok, state, news, worthMs }} news: "right", "row" when that row is done, "miss", "over" or "done"
 */
export function cutOnce(state, id, step, cut, now) {
  const s = checkIn(state, now);
  const round = openRound(s, now);
  if (!round || round.id !== id) return { ok: false, code: "ROUND_IS_OVER", state: s };
  if (step !== `${round.row}.${round.cuts}`) return { ok: true, state: s, news: "again", worthMs: 0 };
  const wanted = cutsOf(round.rows[round.row]);
  const go = (change, news) => ({ ok: true, state: { ...s, kata: { ...s.kata, round: { ...round, ...change } } }, news, worthMs: 0 });
  if (wanted[round.cuts] !== cut) {
    if (round.misses + 1 >= KATA.MISSES) return lost(s);
    return go({ cuts: 0, misses: round.misses + 1 }, "miss");
  }
  if (round.cuts + 1 < wanted.length) return go({ cuts: round.cuts + 1 }, "right");
  if (round.row + 1 < round.rows.length) return go({ row: round.row + 1, cuts: 0 }, "row");
  return finished(s, now);
}

/** Everything to show about it. */
export function describeKata(state, now) {
  return {
    roundsLeft: roundsLeft(state, now), // that count today, whatever you play. More are only for fun
    roundsPerDay: ROUNDS.PER_DAY,
    worthMs: roundWorthMs(state),
    moves: movesOf(state),
    offer: offerFor(state),       // ids to choose from, or null
    nextChoiceAt: nextChoiceAt(state), // the level, or null once there are none left
    own: ownKataOf(state),        // what friends have to get past
    isOwnChosen: state.kata.own.length > 0,
    holds: kataHolds(state),      // cuts
    bouts: boutsOf(state, now),   // { friend's id: whether one got past their kata today }
  };
}

/**
 * How everybody's kata has done, from what was written down about it.
 * @param bouts [{ at, isWon, actor: { id, name }, target: { id, name } }, ...], the newest first
 * @returns {{ held: { id: n }, passed: { id: n }, sweeps }} sweeps: whoever lost last today, { loser, winner }, or null. They have the broom
 */
export function standings(bouts, now) {
  const held = {}, passed = {};
  for (const { isWon, target } of bouts) {
    const count = isWon ? passed : held;
    count[target.id] = (count[target.id] ?? 0) + 1;
  }
  const last = bouts.find(({ at }) => dayIndex(at) === dayIndex(now));
  return { held, passed, sweeps: last ? { loser: last.isWon ? last.target : last.actor, winner: last.isWon ? last.actor : last.target } : null };
}

export { FAMILIES, MOVES };
