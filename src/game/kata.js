// src/game/kata.js: a round of kata while it's being played. No React, no drawing, and no clock of its own: tick(now) moves it on.
//
// Somebody shows a row on the beat, and then it's your turn, as slowly as you like. Only the order counts. Being on the beat as
// well just looks good. What a round is, and what it's worth, is in shared/kata.js. The server has the last word on it.
import { KATA, MOVES } from "../../shared/kata.js";

const BEAT = KATA.BEAT_MS;
const PAUSE = { first: 2, row: 3, miss: 3, turn: 1 }; // in beats, before somebody shows something, and before it's your turn
const SLOWER = 2;                       // beats between two cuts when a row has to be shown again
const ON_BEAT = { early: 80, late: 120 }; // ms. Hands are rather late than early, and so are screens

/**
 * @param rows    as in a round: [[[move id or null, "LUR"], ...], ...]
 * @param misses  with so many it's over. Infinity while somebody is learning it
 * @param beatAt  () => the time of any beat, so that it goes along with the music
 * @param onEvent hears, in this order:
 *   { type: "look", row, isAgain }       somebody is about to show it
 *   { type: "shows", row, at, cut }      one cut
 *   { type: "turn", row }                now you
 *   { type: "cut", row, at, cut, isOnBeat }, and { type: "move", id } when that was the last one of a move. That one comes while it's shown, too
 *   { type: "miss", row, at, cut, wanted, misses } then it's shown again, or { type: "over" }
 *   { type: "row", row } after each one, and { type: "done", answers, misses, onBeat, cuts } after the last
 */
export function createRound({ rows, misses: most = KATA.MISSES, beatAt = () => 0, onEvent }) {
  const wanted = rows.map((row) => row.map(([, cuts]) => cuts).join(""));
  let row = 0;
  let at = 0;         // the cut that comes next, whoever's turn it is
  let misses = 0;
  let onBeat = 0;     // how many were, in the rows that were right
  let inThisRow = 0;
  let isMyTurn = false;
  let next = null;    // { when, what } happens by itself
  let isAgain = false; // what's being shown right now has been shown before

  /** The first beat that's at least so many away. */
  function beatIn(beats, now) {
    const first = beatAt();
    return first + Math.ceil((now - first) / BEAT + beats - 0.25) * BEAT;
  }

  /** The move whose last cut is this one, if it is. */
  function moveAt(index) {
    let end = 0;
    for (const [id, cuts] of rows[row]) {
      end += cuts.length;
      if (end - 1 === index) return Object.hasOwn(MOVES, id ?? "") ? id : null;
    }
    return null;
  }

  function show(beats, now, again = false) {
    isAgain = again;
    isMyTurn = false;
    at = 0;
    inThisRow = 0;
    const step = (isAgain ? SLOWER : 1) * BEAT;
    const cut = () => {
      const when = next.when;
      const shown = at;
      onEvent({ type: "shows", row, at: shown, cut: wanted[row][shown] });
      const id = moveAt(shown);
      if (id) onEvent({ type: "move", id });
      at += 1;
      if (at < wanted[row].length) next = { when: when + step, what: cut };
      else next = { when: when + PAUSE.turn * step, what: turn };
    };
    // One beat before the first one it says so. Until then you still see how the last row went.
    const first = beatIn(beats, now);
    next = {
      when: first - BEAT,
      what() {
        next = { when: first, what: cut };
        onEvent({ type: "look", row, isAgain });
      },
    };
  }

  function turn() {
    next = null;
    at = 0;
    isMyTurn = true;
    onEvent({ type: "turn", row });
  }

  return {
    start: (now) => show(PAUSE.first, now),

    tick(now) {
      while (next && now >= next.when) next.what();
    },

    isMine: () => isMyTurn,

    /** Nobody was looking for a while, so whatever was being shown starts over. */
    resume(now) { if (next) show(PAUSE.first, now, isAgain); },

    /** One of mine. @returns false if it wasn't my turn */
    cut(cut, now) {
      if (!isMyTurn) return false;
      if (cut !== wanted[row][at]) {
        misses += 1;
        isMyTurn = false;
        onEvent({ type: "miss", row, at, cut, wanted: wanted[row][at], misses });
        if (misses >= most) onEvent({ type: "over" });
        else show(PAUSE.miss, now, true);
        return true;
      }
      const late = (((now - beatAt()) % BEAT) + BEAT) % BEAT;
      const isOnBeat = late <= ON_BEAT.late || late >= BEAT - ON_BEAT.early;
      inThisRow += isOnBeat ? 1 : 0;
      const done = at;
      at += 1;
      onEvent({ type: "cut", row, at: done, cut, isOnBeat });
      const id = moveAt(done);
      if (id) onEvent({ type: "move", id });
      if (at < wanted[row].length) return true;
      isMyTurn = false;
      onBeat += inThisRow;
      onEvent({ type: "row", row });
      if (row + 1 < rows.length) {
        row += 1;
        show(PAUSE.row, now);
      } else onEvent({ type: "done", answers: wanted, misses, onBeat, cuts: wanted.join("").length });
      return true;
    },
  };
}

/** What somebody gets shown who has never done this: one cut, then two, then three. Nothing can go wrong, and the server isn't asked. */
export const FIRST_STEPS = ["R", "UL", "DRU"].map((cuts) => [...cuts].map((cut) => [null, cut]));

/** The cut of a finger that went from one place to another, or null if it hardly moved. In CSS pixels. */
export function cutOfSwipe(dx, dy, least = 24) {
  if (Math.hypot(dx, dy) < least) return null;
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? "L" : "R";
  return dy < 0 ? "U" : "D";
}

export const CUT_OF_KEY = {
  ArrowLeft: "L", ArrowUp: "U", ArrowRight: "R", ArrowDown: "D", KeyA: "L", KeyW: "U", KeyD: "R", KeyS: "D",
};
