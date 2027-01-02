// src/game/beds.js: what comes out of the carrot beds, and what is left in them.
//
// A STAND-IN, until the server knows about it. Here chance decides in this browser, and nobody keeps what came out. To make it
// real, ask the server in `ask` and answer the same way, and let `left` say what the server says. Nothing else has to change: he
// holds on until the answer is there, and the picture and the words don't care where it comes from.
import { dayIndex } from "../../shared/rules.js";
import { readBeds, storeBeds } from "./storage.js";

const BEDS = ["bed_1", "bed_2", "bed_3"];
const PER_BED = 10;
const MOLES = 0.11; // it keeps its carrot, so nothing is gone

/** What is out of each bed today. Everything is back the next day. */
function outOfBeds() {
  const { day, out } = readBeds();
  return Object.fromEntries(BEDS.map((bed) => [bed, day === dayIndex(Date.now()) && Array.isArray(out?.[bed]) ? out[bed] : []]));
}

/** How many are left, { bed_1: 10, ... }. */
export const leftInBeds = () => Object.fromEntries(Object.entries(outOfBeds()).map(([bed, out]) => [bed, Math.max(0, PER_BED - out.length)]));

/**
 * He has hold of something. Called once for every pull, and every answer is pulled to the end.
 * @param isBroad true when it's the one with the broader leaves. Here that's the radish, but nobody has to keep to it
 * @returns {Promise<{ what, left }>} what: "carrot", "radish", "mole", or null when nothing comes out
 */
export async function askBed(bed, isBroad = false) {
  await new Promise((resolve) => { setTimeout(resolve, 300 + Math.random() * 600); }); // about as long as the server will take
  const out = outOfBeds();
  const left = PER_BED - out[bed].length;
  if (left <= 0) return { what: null, left: 0 };
  if (!isBroad && Math.random() < MOLES) return { what: "mole", left };
  const what = isBroad && !out[bed].includes("radish") ? "radish" : "carrot";
  storeBeds({ day: dayIndex(Date.now()), out: { ...out, [bed]: [...out[bed], what] } });
  return { what, left: left - 1 };
}
