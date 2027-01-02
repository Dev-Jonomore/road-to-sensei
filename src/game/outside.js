// src/game/outside.js: what the world outside needs to know about the dojo: who is out there, and which door is which.
import { FIRST_PLACE, isOutside } from "../../shared/world.js";

/** Who can be seen outside: whoever sits somewhere, and those who train martial arts, in front of the dojo. Only for the eye. */
export const seenOutside = (players) => players.flatMap(({ id, name, belt, outside, activityId, asleep }) => {
  if (isOutside(outside)) return [{ id, name, belt, place: outside.place, at: [outside.x, outside.y] }];
  return activityId === "martial_arts" && !asleep ? [{ id, name, belt, place: FIRST_PLACE }] : [];
});

/** What the door of a room leads to. */
export const outOf = (room) => (room === "tea room" ? { place: "street", spot: "tea_house" } : { place: FIRST_PLACE, spot: "dojo_door" });
