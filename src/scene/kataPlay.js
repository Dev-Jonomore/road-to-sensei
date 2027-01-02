// src/scene/kataPlay.js: what you see, hear and read while a round of kata or a bout is going on. It connects game/kata.js and
// game/bout.js with the picture in pixel/kata/. No React: KataScene.jsx hands over what it wants to hear about.
import { CUTS, KATA, MOVES } from "../../shared/kata.js";
import { createBout } from "../game/bout.js";
import { createRound } from "../game/kata.js";

/** The row of arrows on the wall. */
function createBoard(scene) {
  let row = [];
  const put = (next) => {
    row = next;
    scene.set({ row });
  };
  return {
    cover: (length) => put(Array.from({ length }, () => ({ cut: null }))),
    write: (cuts) => put([...cuts].map((cut) => ({ cut, look: "next" }))),
    light: (i, change) => put(row.map((one, n) => (n === i ? { ...one, ...change } : one))),
  };
}

const nameRow = (cuts) => `${[...cuts].map((one) => CUTS[one].name).join(", ")}.`;

/**
 * A row is shown, and you do it back, as often as there are rows.
 * @param page {
 *   scene, beatAt, sound(name, ...)  the picture, the time of any beat, and a string, if sounds are on
 *   say([title, text]), sayAloud(text), setTurn(boolean)
 *   onDone({ type: "done" or "over", ... })
 * }
 * @param rows, misses as in createRound(). @param nameOf (row) => "Row 1 of 3" @param teaches what to say about each row, in the lesson
 * @returns the round, for tick() and cut()
 */
export function playRound({ scene, beatAt, sound, say, sayAloud, setTurn, onDone }, { rows, misses = KATA.MISSES, nameOf, teaches }) {
  const cuts = rows.map((row) => row.map(([, some]) => some).join(""));
  const board = createBoard(scene);
  scene.set({ lanterns: KATA.MISSES, plates: 0 });
  const hears = {
    look({ row, isAgain }) {
      board.cover(cuts[row].length);
      if (!isAgain) say(["Look", teaches ? teaches[row] : nameOf(row)]);
      sayAloud(`${isAgain ? "Once more" : `Row ${row + 1}`}: ${nameRow(cuts[row])}`);
    },
    shows({ at, cut }) {
      scene.cut("teacher", cut);
      board.light(at, { cut, look: "lit" });
      sound("cut", cut, false);
    },
    turn({ row }) {
      board.cover(cuts[row].length);
      setTurn(true);
      say(["You", teaches ? teaches[row] : ""]);
    },
    cut({ at, cut, isOnBeat }) {
      scene.cut("me", cut, isOnBeat);
      board.light(at, { cut, look: isOnBeat ? "gold" : "mine" });
      sound("cut", cut, true);
    },
    move: ({ id }) => say([MOVES[id].name, round.isMine() ? MOVES[id].says : ""]),
    miss({ at, wanted, misses: count }) {
      scene.stumble("me");
      board.light(at, { cut: wanted, look: "wrong" });
      if (!teaches) scene.set({ lanterns: KATA.MISSES - count });
      sound("miss");
      setTurn(false);
      say(["Not quite", `It went ${CUTS[wanted].name} there. Look again, it's slower this time.`]);
    },
    row({ row }) {
      scene.set({ plates: row + 1 });
      setTurn(false);
    },
  };
  const round = createRound({ rows, misses, beatAt, onEvent: (event) => (hears[event.type] ?? finish)(event) });
  function finish(event) {
    setTurn(false);
    if (event.type === "done") bow(scene, sound);
    onDone(event);
  }
  return round;
}

const TIMES = ["Every cut flies at you. Block it where it comes from.", "The same again, and faster.", "And now in another order."];
const COMES_FROM = { L: "the left", U: "above", R: "the right", D: "below" };

/**
 * Everything comes at you with the beat, and you block it.
 * @param page as above
 * @param rows, misses, steps as in createBout(). @param whose "Mira's kata" @param teaches as above, for the lesson
 */
export function playBout({ scene, beatAt, sound, say, sayAloud, setTurn, onDone }, { rows, misses = KATA.MISSES, steps, whose, teaches }) {
  const board = createBoard(scene);
  const startsOf = rows.map((row) => row.map((_, n) => row.slice(0, n).reduce((sum, [, cuts]) => sum + cuts.length, 0)));
  let move = 0;    // the one on the board
  let left = 0;    // how many of its cuts are still to be blocked
  let next = null; // the one after it, when it's on its way already
  scene.set({ lanterns: KATA.MISSES, plates: 0, row: [] });

  const isShown = (row) => row === 0 || Boolean(teaches); // after the first time you should know them
  function show({ row, move: n, id }) {
    const [, cuts] = rows[row][n];
    move = n;
    left = cuts.length;
    next = null;
    if (isShown(row)) board.write(cuts);
    else board.cover(cuts.length);
    if (id) say([MOVES[id].name, ""]);
  }

  const hears = {
    look({ row, isAgain }) {
      setTurn(true);
      if (isAgain) return;
      scene.set({ row: [] });
      say(teaches ? ["Look", teaches[row]] : [whose, TIMES[row]]);
      sayAloud(teaches ? teaches[row] : TIMES[row]);
    },
    move(event) {
      if (left > 0) next = event; // the last cut of the one before is just landing
      else show(event);
    },
    comes({ row, cut, lands }) {
      scene.cut("teacher", cut);
      scene.come(cut, (lands - performance.now()) / 1000, isShown(row));
      sound("cut", cut, false);
    },
    cut({ row, at, cut, isOnBeat }) {
      scene.block();
      scene.cut("me", cut, isOnBeat);
      board.light(at - startsOf[row][move], { cut, look: isOnBeat ? "gold" : "mine" });
      sound("cut", cut, true);
      left -= 1;
      if (left === 0 && next) show(next);
    },
    miss({ row, at, cut, wanted, misses: count }) {
      scene.hit();
      scene.stumble("me");
      board.light(at - startsOf[row][move], { cut: wanted, look: "wrong" });
      if (!teaches) scene.set({ lanterns: KATA.MISSES - count });
      sound("miss");
      left = 0;
      next = null;
      say([cut ? "Not quite" : "That one got through", `It came from ${COMES_FROM[wanted]}.`]);
    },
    row({ row }) {
      left = 0;
      scene.set({ plates: row + 1 });
    },
  };
  return createBout({
    rows, misses, steps, beatAt,
    onEvent(event) {
      if (hears[event.type]) {
        hears[event.type](event);
        return;
      }
      setTurn(false);
      if (event.type === "done") bow(scene, sound);
      onDone(event);
    },
  });
}

function bow(scene, sound) {
  scene.bow("teacher");
  scene.bow("me");
  sound("done");
}
