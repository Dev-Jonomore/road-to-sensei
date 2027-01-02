// tools/cards/scenes.js: what there is a card picture of, and how each one is drawn. All of it is the game's own drawing
// code, with its clock stopped. So nothing is painted here, only chosen: which piece of a place, and which moment.
import { noChance, seed } from "./seed.js"; // first, see there
import { ACTIVITIES, OUTSIDE, isInYard } from "../../shared/rules.js";
import { PLACES } from "../../shared/world.js";
import { BELTS } from "../../src/scene/pixel/belts.js";
import { createOutside } from "../../src/scene/pixel/outside/outside.js";
import { loadTrainee } from "../../src/scene/pixel/outside/training.js";
import { createKata } from "../../src/scene/pixel/kata/kata.js";
import { brush } from "../../src/scene/pixel/scroll.js";
import { createStage } from "../../src/scene/pixel/stage.js";
import { createTeaRoom } from "../../src/scene/pixel/tea/room.js";

const ROOM = [300, 168]; // cells. Four pixels each are 1200 x 672, what Discord shows well
const SHOP = [400, 224]; // three pixels each
const CLOSE = [200, 112]; // six
const NEAR = [150, 84]; // eight

/** What he does in the quiet room. @param seconds the moment */
const room = (activityId, seconds) => ({
  size: ROOM,
  async open(canvas, skin) {
    const word = ACTIVITIES[activityId].kanji;
    await brush(word); // so that the font is here
    const state = { activityId, word, season: "winter", skin, belt: "white", oil: 1 };
    let stage = null;
    await new Promise((resolve) => {
      stage = createStage(canvas, { clock: () => seconds * 1000, onLayout: resolve });
      stage.set(state);
    });
    await brush(word); // asked for after the stage did, so it's done with the scroll, too
    return {
      wear(belt) {
        stage.set({ ...state, belt });
        stage.draw();
      },
      stop: stage.stop,
    };
  },
});

const DONE = ["L", "U", "D", "R"]; // of the row on the board. The last one is the cut he's in
const TO_COME = ["L", "R"];
const ARRIVED = 0.15; // seconds after a cut begins: the sword is there, and its trail still hangs in the air

/**
 * In the dojo, in the middle of a row. His last cut went to the right, that's where one sees the belt and both hands of everybody.
 * From close up, because from behind one has to look twice to know who it is, and Discord shows this 400 pixels wide.
 */
const hall = {
  size: NEAR,
  drawn: [300, 192], // what the engine draws,
  corner: [75, 78],  // and where in it the picture begins: him, the teacher and the two lamps
  async open(canvas, skin) {
    // The belt is in his sheet from the start, so there's one of him for each. They share the canvas, and whoever is worn draws last.
    const katas = Object.fromEntries(Object.keys(BELTS).map((belt) => [belt, createKata(canvas, { skin, belt, clock: "hand", weather: "clear" })]));
    await Promise.all(Object.values(katas).map(({ ready }) => ready));
    const row = [...DONE, ...TO_COME].map((cut, i) => ({ cut, look: i < DONE.length ? "gold" : i === DONE.length ? "next" : "off" }));
    for (const kata of Object.values(katas)) {
      kata.rise();
      kata.advance(1);
      kata.set({ row, plates: 1 });
      kata.beat();
      kata.cut("me", DONE.at(-1), true);
      kata.advance(ARRIVED);
    }
    return {
      wear: (belt) => katas[belt].advance(0),
      stop: () => Object.values(katas).forEach((kata) => kata.stop()),
    };
  },
};

// Who is there. None of them could be you: the eight never sit there as guests.
const GUESTS = [
  { id: "guest-1", look: "grandma", table: 0, side: 1 }, { id: "guest-2", look: "kid", table: 1, side: 0 },
  { id: "guest-3", look: "teal", table: 1, side: 1 }, { id: "guest-4", look: "beard", table: 2, side: 0 },
];

/** He pours for the guest at the left table, and the other three wait for theirs. */
const shop = {
  size: SHOP,
  below: 7, // the room itself is more worth looking at than that much street
  async open(canvas, skin) {
    const tea = createTeaRoom(canvas, { clock: "hand", keys: false });
    await tea.ready;
    const people = (belt, guests = GUESTS) => [
      { id: "me", look: skin, jacket: skin === "student" ? "night" : skin, belt, job: "hands", at: [196, 142] },
      ...guests.map((guest) => ({ ...guest, job: "guest" })),
    ];
    tea.set({ tables: ["green", "roasted", "cherry"].map((name) => ({ tea: name })), cups: 6, oil: 1, people: people("white", []) });
    const until = (isSo) => {
      for (let i = 0; i < 1800 && !isSo(tea.look()); i += 1) tea.advance(1 / 30);
      if (!isSo(tea.look())) throw new Error(`It never came to that, with ${skin}.`);
    };
    for (const n of [3, 2, 1]) {
      tea.go("me", `pot-${n}`);
      until(({ pots }) => pots[n - 1].state === "ready");
    }
    tea.set({ people: people("white") });
    until((look) => {
      tea.go("me", [130, 104]); // or he starts to serve them by himself
      return look.people.filter(({ waiting }) => waiting).length === GUESTS.length;
    });
    tea.go("me", "pot-1");
    until((look) => look.people[0].pot);
    tea.go("me", "table-1");
    until((look) => look.cups.some(({ at }) => at === "table"));
    tea.advance(0.7);
    return {
      wear(belt) {
        tea.set({ people: people(belt) });
        tea.advance(0);
      },
      stop: tea.stop,
    };
  },
};

/**
 * Outside, where somebody sits who comes from Discord, or trains, in front of the dojo.
 * @param piece what of the place is in the picture, { left, top, size }. at: another seat, if it has to be. seconds: how long he has sat there,
 *   so that nobody who walks by is half in the picture or in front of him
 */
const outside = (place, weather, { left, top, size, at = PLACES[place].rest, seconds = 9 }) => ({
  size,
  async open(canvas, skin) {
    seed(4);
    const world = createOutside(canvas, { skin, place, from: at, weather, week: 2, lit: ["fields"], shows: [left, top], clock: "hand", keys: false });
    await Promise.all([world.ready, ...(isInYard({ place, x: at[0], y: at[1] }) ? Object.keys(BELTS).map((belt) => loadTrainee({ look: skin, belt, mine: true })) : [])]);
    world.advance(seconds);
    return {
      wear(belt) {
        world.set({ belt });
        world.advance(0);
      },
      stop: world.stop,
    };
  },
});

const PIECES = {
  street: { left: 180, top: 170, size: ROOM },
  market: { left: 156, top: 282, size: ROOM, seconds: 12 },
  dojo: { left: 246, top: 232, size: CLOSE, seconds: 16.6 }, // anything wider cuts a straw dummy in half
  fields: { left: 10, top: 167, size: ROOM },
  grove: { left: 192, top: 63, size: CLOSE, at: [292, 139], seconds: 7.5 }, // where he sits otherwise is right at the edge of the place
  spring: { left: 142, top: 212, size: CLOSE, at: [OUTSIDE.SPRING.x, OUTSIDE.SPRING.y] },
};
const WEATHERS = ["rain", "snow", "clear"];

/** By the names the files have. */
export const SCENES = {
  meditation: room("meditation", 33.1),
  martial_arts: hall,
  tea_ceremony: shop,
  ...Object.fromEntries(Object.entries(PIECES).flatMap(([name, piece]) => WEATHERS.map((weather) =>
    [`${name}-${weather}`, outside(name === "spring" ? OUTSIDE.SPRING.place : name, weather, piece)]))),
};

/**
 * Draws one scene with one person. `below` in a scene: rows at the bottom that are drawn and left out. Or `drawn` and `corner`: how much is
 * drawn, and the piece of it that begins there.
 * @returns { width, height, belts: [ImageData, ...] }, the same moment with each belt, in the order of BELTS
 */
export async function take(holder, name, skin) {
  const { size: [width, height], below = 0, drawn: [wide, tall] = [width, height + below], corner = [0, 0], open } = SCENES[name];
  const canvas = document.createElement("canvas");
  Object.assign(holder.style, { width: `${wide}px`, height: `${tall}px` });
  holder.replaceChildren(canvas);
  seed(1);
  const scene = await open(canvas, skin);
  noChance();
  const shot = (belt) => {
    scene.wear(belt);
    return canvas.getContext("2d").getImageData(...corner, width, height);
  };
  const names = Object.keys(BELTS);
  const belts = names.map(shot);
  const again = shot(names[0]);
  if (canvas.width !== wide || canvas.height !== tall) throw new Error(`${name} is ${canvas.width} x ${canvas.height} cells.`);
  if (again.data.some((value, i) => value !== belts[0].data[i])) throw new Error(`${name} moves while it's taken.`);
  scene.stop();
  return { width, height, belts };
}
