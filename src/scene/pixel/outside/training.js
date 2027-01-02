// src/scene/pixel/outside/training.js: whoever is left alone in front of the dojo doesn't sit down there, he trains. Slowly, one cut after
// the other, with the wooden sword and with his back to us. The pictures are those of the dojo, ../kata/me_*.png, where everybody is as
// tall as out here.
import { FRAME as CUT, FRAMES, loadMe } from "../kata/figures.js";
import { SKINS, addEdge, headOf } from "./people.js";
import { chance } from "./weather.js";

const HOLDS = 1.9;    // seconds for one cut: back to where the sword begins, and there
const BEGINS = 0.62;  // of them with the sword up front
const ROW = 9;        // so many, and then a bow
const CUTS = ["L", "R", "D", "U"]; // the last one goes through the name of whoever has one over their head
const TALL = 46;      // cells, without the sword
const FOOT = CUT.foot - 2; // out here the soles are a little below the line somebody stands on
export const APART = 44; // how far two of them stay away from each other, so nobody is cut

const sheets = new Map(); // null while one is on its way
const nameOf = ({ look, belt, jacket, mine }) => `${look} ${belt} ${jacket} ${Boolean(mine)}`;

/** Somebody's pictures with the sword. They come when they're needed the first time. @param who { look, belt, jacket, mine } */
export async function loadTrainee(who) {
  const { look, belt, jacket = SKINS[look], mine } = who;
  sheets.set(nameOf(who), null);
  const sheet = await loadMe(look, belt, jacket);
  if (mine) addEdge(sheet, CUT);
  sheets.set(nameOf(who), sheet);
}

/** @param still for whoever asked their device for less motion: he only stands there, ready */
export function createTraining({ g, still }) {
  function sheetOf(who) {
    // Until it's there he sits, as everywhere else.
    if (!sheets.has(nameOf(who))) loadTrainee(who).catch((error) => console.warn("The wooden sword didn't load", error.message));
    return sheets.get(nameOf(who));
  }

  function frameAt(p, time) {
    if (still) return "ready";
    const since = time + p.x * 0.37 + p.y * 0.11; // everybody in their own time
    const step = Math.floor(since / HOLDS);
    if (since - step * HOLDS < BEGINS) return "ready";
    if (step % ROW === 0) return "bow";
    return CUTS[Math.floor(chance(step * 3.1 + p.x) * (p.mine ? 4 : 3))];
  }

  return {
    TALL,
    /** Has he got his hands free? With something on his head, or wrapped in a blanket, he holds still. That's training, too. @param isCovered under an umbrella or a blanket */
    isReady: (p, isCovered) => Object.hasOwn(SKINS, p.look) && headOf(p).length === 0 && !p.carries?.length && !isCovered && Boolean(sheetOf(p)),
    /** @param p with the look, belt and jacket he has on right now */
    draw(p, x, y, time) {
      g.drawImage(sheetOf(p), FRAMES.indexOf(frameAt(p, time)) * CUT.width, 0, CUT.width, CUT.height, x - CUT.middle, y - FOOT, CUT.width, CUT.height);
    },
  };
}
