// src/scene/pixel/tea/scene.js: the tea room as the game shows it, with the player's own tables, cups and
// oil. The same two functions as createStage() in ../stage.js. The room and its pictures are only loaded
// once somebody runs their shop.
import { createGuests } from "./guests.js";

const TEAS = ["green", "roasted", "cherry"]; // what each table serves

/**
 * @param still true draws one picture per change, without guests walking around
 * @returns { set(state), stop() }. state: { oil, leaves, belt, cups, tables, isOpen }, where oil and leaves are
 *   the share left in the lamp and in the tea chest, from 1 to 0
 */
export function createTeaScene(canvas, { still = false } = {}) {
  let room = null;
  let guests = null;
  let state = null;
  let stopped = false;

  function apply(before = null) {
    const { oil, leaves, tables, cups, belt, isOpen } = state;
    // Without oil the room is closed: dim, and the curtain is taken in.
    room.set({ tables: TEAS.slice(0, tables).map((tea) => ({ tea })), cups, leaves, oil: oil > 0 ? oil : null });
    guests.set({ belt, cups, tables, isOpen: isOpen && !still, worksAlone: !still });
    if (still) room.advance(0.1);
    else if (before && leaves - before.leaves > 0.05) TEAS.slice(0, tables).forEach((_, n) => room.pop(`pot-${n + 1}`, "leaf"));
  }

  import("./room.js").then(async ({ createTeaRoom }) => {
    if (stopped) return;
    const made = createTeaRoom(canvas, { onEvent: (event) => guests?.hear(event), keys: canvas, clock: still ? "hand" : "screen" });
    room = made;
    guests = createGuests(made);
    await made.ready;
    if (!stopped && state) apply();
  }).catch((error) => console.warn("The tea room didn't load", error.message)); // the rest of the page goes on

  return {
    set(next) {
      const before = state;
      state = next;
      if (room && guests && JSON.stringify(next) !== JSON.stringify(before)) apply(before);
    },
    stop() {
      stopped = true;
      room?.stop();
    },
  };
}
