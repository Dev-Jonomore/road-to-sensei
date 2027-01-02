// src/scene/pixel/tea/scene.js: the tea room as the game shows it, with the player's own tables, cups and
// oil. The same two functions as createStage() in ../stage.js. The room and its pictures are only loaded
// once somebody runs their shop.
import { jacketOf } from "../jackets.js";
import { createGuests } from "./guests.js";
import { createLesson } from "./lesson.js";

const TEAS = ["green", "roasted", "cherry"]; // what each table serves
// What else can be tapped in the room, beside everything he works with: [left, top, right, bottom].
const THINGS = { chest: [107, 76, 186, 90], shelf: [102, 30, 190, 56], lamp: [236, 140, 264, 172], door: [122, 172, 168, 200] };

/**
 * @param still true draws one picture per change, without guests walking around
 * @param onLayout hears { name: [x, y, width, height] } in CSS pixels, for what can be tapped, whenever the size changes
 * @param onThing hears the name of one of those when somebody stands next to it and presses E
 * @param onLesson hears how many steps of the tutorial are done, see lesson.js
 * @returns { set(state), stop() }. state: { oil, leaves, belt, skin, cups, tables, isOpen, host, isLesson, weather }, where oil and leaves are
 *   the share left in the lamp and in the tea chest, from 1 to 0, and host is who it belongs to if it isn't yours:
 *   { id, name, belt, skin }
 */
export function createTeaScene(canvas, { still = false, onLayout, onThing, onLesson } = {}) {
  let room = null;
  let guests = null;
  let lesson = null;
  let state = null;
  let stopped = false;

  function apply(before = null) {
    const { oil, leaves, tables, cups, belt, skin, isOpen, host, isLesson, weather } = state;
    if (isLesson && !lesson) {
      lesson = createLesson(onLesson);
      room.go("me", [196, 142]); // he stops working by himself, and waits for you
    }
    if (!isLesson && lesson) {
      lesson = null;
      room.set({ hint: null });
    }
    // Without oil the room is closed: dim, and the curtain hangs in front of the door.
    room.set({ tables: TEAS.slice(0, tables).map((tea) => ({ tea })), cups, leaves, oil: oil > 0 ? oil : null, weather });
    guests.set({
      belt, skin, cups, tables, isOpen: isOpen && !still, worksAlone: !still,
      host: host && { name: host.name, belt: host.belt, skin: host.skin, jacket: jacketOf(host.id) },
    });
    if (still) room.advance(0.1);
    else if (before && leaves - before.leaves > 0.05) TEAS.slice(0, tables).forEach((_, n) => room.pop(`pot-${n + 1}`, "leaf"));
  }

  function hear(event) {
    guests?.hear(event);
    if (!lesson) return;
    const look = room.look();
    lesson.hear(event, look);
    if (event.type === "tick") room.set({ hint: lesson.next(look) });
  }

  import("./room.js").then(async ({ createTeaRoom }) => {
    if (stopped) return;
    const made = createTeaRoom(canvas, {
      onEvent: hear, clock: still ? "hand" : "screen", things: THINGS, onThing,
      onLayout: (toPage) => onLayout?.(Object.fromEntries(Object.entries(THINGS).map(([name, box]) => [name, toPage(box)]))),
    });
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
