// src/scene/pixel/tea/lesson.js: your first round of tea, step by step. It only watches what happens, and says
// where the arrow goes. The words for it are in src/components/Lesson.jsx.
const ME = "me";
// What you've learned once this happened. A pot that's ready already counts as made.
const LEARNED = { brewed: 1, filled: 1, served: 2, washed: 3 };

/** @param onStep hears how many steps are done, from 0 to 3, whenever it's one more */
export function createLesson(onStep) {
  let done = 0;
  const learn = (steps) => {
    done = steps;
    onStep(done);
  };

  return {
    /** Only what you did counts, not what he does by himself when nobody taps. */
    hear({ type, who }, look) {
      const isMine = who === ME && look.people.some(({ id, away }) => id === ME && !away);
      if (isMine && LEARNED[type] > done) learn(LEARNED[type]);
    },

    /** The spot that's good to tap next, or null while there's nothing to do but wait. */
    next({ people, cups, pots }) {
      const me = people.find(({ id }) => id === ME);
      if (!me || me.sits || me.soaks || done === 3) return null;
      const holdsTea = me.pot && cups.some(({ who }) => who === ME);
      if (done === 0 && holdsTea && !me.away) learn(1); // you took over when he was just on his way with it
      const hasCup = cups.some(({ at }) => at === "shelf");
      if (done === 0 && me.queue.length === 0 && (pots[0].state === "empty" || (pots[0].state === "ready" && hasCup))) return "pot-1";
      const waiting = people.find((p) => p.waiting && p.id !== ME);
      const table = waiting ? `table-${waiting.seat.n + 1}` : null;
      if (me.queue[0]?.startsWith("pot") || holdsTea) return table;
      if (me.hands === "used" || cups.some(({ at }) => at === "sink")) return "sink";
      const used = cups.find(({ at, state }) => at === "table" && state === "used");
      if (used) return `table-${used.table + 1}`;
      return waiting && hasCup ? `pot-${pots.findIndex(({ tea }) => tea === waiting.wish) + 1}` : null;
    },
  };
}
