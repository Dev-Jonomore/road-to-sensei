// src/game/bout.js: sparring while it's being played. A friend's kata comes at you with the beat, three times, and you block every cut
// toward the side it comes from. No React, no drawing, and no clock of its own: tick(now) moves it on.
//
// What's in a bout is in shared/kata.js, and the server has the last word on it. Whoever wants to remember the moves one after the other
// instead plays it like any other round, with kata.js.
import { KATA, MOVES } from "../../shared/kata.js";

const BEAT = KATA.BEAT_MS;
export const BOUT = Object.freeze({
  STEPS: [2, 1, 1],            // beats between two cuts, the first time it comes, the second, and the third
  LEAD: 2,                     // beats one is on its way
  BETWEEN: 1,                  // more beats between two moves, to breathe
  PAUSE: { first: 3, row: 4, miss: 3 }, // beats with nothing in the air, before the first one starts
  EARLY_MS: 260, LATE_MS: 180, // around the moment it lands. Anything before that is a swing at the air, and doesn't count
});
const ON_BEAT_MS = 90;

/**
 * @param rows    as in a round: [[[move id or null, "LUR"], ...], ...]
 * @param misses  with so many it's over. Infinity while somebody is learning it
 * @param steps   like BOUT.STEPS
 * @param beatAt  () => the time of any beat, so that it goes along with the music
 * @param onEvent hears:
 *   { type: "look", row, isAgain }      it's about to begin
 *   { type: "move", row, move, id }     the next move is on its way, the how many-th of the row it is, and its id or null
 *   { type: "comes", row, at, cut, lands } one cut is on its way, and when it arrives
 *   { type: "cut", row, at, cut, isOnBeat } that one was blocked
 *   { type: "miss", row, at, cut, wanted, misses } it got through, cut is null if nobody did anything. Then that move comes again, or { type: "over" }
 *   { type: "row", row } after each time, and { type: "done", answers, misses, onBeat, cuts } after the last
 */
export function createBout({ rows, misses: most = KATA.MISSES, steps = BOUT.STEPS, beatAt = () => 0, onEvent }) {
  const wanted = rows.map((row) => row.map(([, cuts]) => cuts).join(""));
  const total = wanted.join("").length;
  let row = 0;
  let misses = 0;
  let onBeat = 0;
  let plan = [];  // what's still to come in this row: [{ at, cut, move, id, isFirst, leaves, lands }, ...]
  let out = [];   // what's in the air, the first to land in front
  let look = null; // when to say that it begins, and for whom
  let isOver = false;

  function beatIn(beats, now) {
    const first = beatAt();
    return first + Math.ceil((now - first) / BEAT + beats - 0.25) * BEAT;
  }

  /** Lines up what's left of the row, from this move on. */
  function begin(from, beats, now, isAgain = false) {
    const step = steps[row] * BEAT;
    const leaves = beatIn(beats, now);
    let lands = leaves + BOUT.LEAD * BEAT;
    let at = 0;
    plan = [];
    out = [];
    rows[row].forEach(([id, cuts], move) => {
      for (const [n, cut] of [...cuts].entries()) {
        if (move >= from) {
          plan.push({ at, cut, move, id: Object.hasOwn(MOVES, id ?? "") ? id : null, isFirst: n === 0, leaves: lands - BOUT.LEAD * BEAT, lands });
          lands += step;
        }
        at += 1;
      }
      if (move >= from) lands += BOUT.BETWEEN * BEAT;
    });
    look = { when: leaves - BEAT, isAgain };
  }

  function miss(cut, now) {
    const [{ at, cut: should, move }] = out;
    misses += 1;
    plan = [];
    out = [];
    onEvent({ type: "miss", row, at, cut, wanted: should, misses });
    if (misses >= most) {
      isOver = true;
      onEvent({ type: "over" });
    } else begin(move, BOUT.PAUSE.miss, now, true);
  }

  return {
    start: (now) => begin(0, BOUT.PAUSE.first, now),

    tick(now) {
      if (isOver) return;
      if (look && now >= look.when) {
        const { isAgain } = look;
        look = null;
        onEvent({ type: "look", row, isAgain });
      }
      while (plan.length > 0 && now >= plan[0].leaves) {
        const one = plan.shift();
        out.push(one);
        if (one.isFirst) onEvent({ type: "move", row, move: one.move, id: one.id });
        onEvent({ type: "comes", row, at: one.at, cut: one.cut, lands: one.lands });
      }
      if (out.length > 0 && now > out[0].lands + BOUT.LATE_MS) miss(null, now);
    },

    /** Nobody was looking for a while, so the move that was coming starts over. */
    resume(now) {
      const next = out[0] ?? plan[0];
      if (!isOver && next) begin(next.move, BOUT.PAUSE.first, now, true);
    },

    /** One of mine. @returns false if there was nothing to block yet */
    cut(cut, now) {
      if (isOver || out.length === 0 || now < out[0].lands - BOUT.EARLY_MS) return false;
      if (cut !== out[0].cut) {
        miss(cut, now);
        return true;
      }
      const { at, lands } = out.shift();
      const isOnBeat = Math.abs(now - lands) <= ON_BEAT_MS;
      onBeat += isOnBeat ? 1 : 0;
      onEvent({ type: "cut", row, at, cut, isOnBeat });
      if (out.length > 0 || plan.length > 0) return true;
      onEvent({ type: "row", row });
      if (row + 1 < rows.length) {
        row += 1;
        begin(0, BOUT.PAUSE.row, now);
      } else {
        isOver = true;
        onEvent({ type: "done", answers: wanted, misses, onBeat, cuts: total });
      }
      return true;
    },
  };
}

/** What somebody gets thrown at who has never done this: one from the side, one from above, and then two. */
export const FIRST_BOUT = [[[null, "R"], [null, "U"]], [[null, "LD"]]];
