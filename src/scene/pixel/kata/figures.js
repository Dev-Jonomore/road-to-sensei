// src/scene/pixel/kata/figures.js: the pictures for the dojo. What's painted is taken, and for what isn't there yet there's a stand-in.
import { BELTS } from "../belts.js";
import { SKINS, dye, load } from "../outside/people.js";

/** Every frame, of everybody: the middle between the feet is at `middle`, in the lowest row. */
export const FRAME = { width: 80, height: 72, middle: 40, foot: 72 };
/** In this order in every sheet. L, U, R and D: where the sword is after a cut. Left is always your left, for the teacher, too. */
export const FRAMES = ["ready", "L", "U", "R", "D", "stumble", "bow"];
/** Only the teacher has these, after the others: on the floor, and how it gets up. */
export const RISING = ["folded", "stirs", "rises"];

// me_student.png, me_robot.png and so on, teacher.png, and the four of the room. None of them has to be there.
const PAINTED = import.meta.glob(["./me_*.png", "./teacher.png", "./ground.png", "./things.png", "./night.png", "./broom.png"], { query: "?url", import: "default", eager: true });

const standIns = () => import("./standIns.js");

/** Somebody's sheet, in the colors of their belt and jacket. */
export async function loadMe(skin, belt, jacket = SKINS[skin]) {
  const url = PAINTED[`./me_${skin}.png`];
  return url ? dye(await load(url), BELTS[belt] ?? BELTS.white, jacket) : (await standIns()).paintMe(skin, belt);
}

export async function loadTeacher() {
  const url = PAINTED["./teacher.png"];
  return url ? load(url) : (await standIns()).paintTeacher();
}

/** What stands in the corner when you've lost the last bout of the day. */
export async function loadBroom() {
  const url = PAINTED["./broom.png"];
  return url ? load(url) : (await standIns()).paintBroom();
}

/** @returns (view) => canvas, the whole room for a screen of that size. See README.md for where its middle is */
export async function loadRoom() {
  if (!PAINTED["./ground.png"]) return (await standIns()).paintRoom;
  const layers = await Promise.all(["ground", "things", "night"].map((name) => PAINTED[`./${name}.png`]).filter(Boolean).map(load));
  return ({ left, top, width, height }) => {
    const canvas = Object.assign(document.createElement("canvas"), { width, height });
    const g = canvas.getContext("2d");
    layers.forEach((image) => g.drawImage(image, -left - ROOM.middle, -top - ROOM.wall));
    return canvas;
  };
}

/** In ground.png: the column in the middle, and the row where the wall meets the floor. */
export const ROOM = { middle: 240, wall: 190 };
