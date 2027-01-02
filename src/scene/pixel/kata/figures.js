// src/scene/pixel/kata/figures.js: the pictures for the dojo, see README.md.
import { BELTS } from "../belts.js";
import { SKINS, dye, load } from "../outside/people.js";

/** Every frame, of everybody: the middle between the feet is at `middle`, in the lowest row. */
export const FRAME = { width: 80, height: 72, middle: 40, foot: 72 };
/** In this order in every sheet. L, U, R and D: where the sword is after a cut. Left is always your left, for the teacher, too. */
export const FRAMES = ["ready", "L", "U", "R", "D", "stumble", "bow"];
/** Only the teacher has these, after the others: on the floor, and how it gets up. */
export const RISING = ["folded", "stirs", "rises"];

const PAINTED = import.meta.glob("./*.png", { query: "?url", import: "default", eager: true });
const painted = (name) => load(PAINTED[`./${name}.png`]);

/** Somebody's sheet, in the colors of their belt and jacket. */
export const loadMe = async (skin, belt, jacket = SKINS[skin]) => dye(await painted(`me_${skin}`), BELTS[belt] ?? BELTS.white, jacket);

export const loadTeacher = () => painted("teacher");

/** What stands in the corner when you've lost the last bout of the day. */
export const loadBroom = () => painted("broom");

/** @returns (view) => canvas, the whole room for a screen of that size. See README.md for where its middle is */
export async function loadRoom() {
  const layers = await Promise.all(["ground", "things", "night"].map(painted));
  return ({ left, top, width, height }) => {
    const canvas = Object.assign(document.createElement("canvas"), { width, height });
    const g = canvas.getContext("2d");
    layers.forEach((image) => g.drawImage(image, -left - ROOM.middle, -top - ROOM.wall));
    return canvas;
  };
}

/** In ground.png: the column in the middle, and the row where the wall meets the floor. */
export const ROOM = { middle: 240, wall: 190 };
