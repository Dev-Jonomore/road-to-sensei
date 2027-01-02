// src/game/outside.js: what the world outside needs to know about the dojo: who is out there, and which door is which.
import { isDry, oilLeft } from "../../shared/rules.js";
import { FIRST_PLACE, ON_HEADS, isOutside } from "../../shared/world.js";

/** What friends did to somebody who sits out there, as the picture takes it. */
export const carries = ({ outside }, now) => ({
  head: (outside?.head ?? []).map(({ what }) => what).filter((what) => Object.hasOwn(ON_HEADS, what)), umbrella: isDry({ outside }, now),
});

/** Who can be seen outside: whoever sits somewhere, and those who train martial arts, in front of the dojo. Only for the eye. */
export const seenOutside = (players, now) => players.flatMap(({ id, name, belt, outside, activityId, asleep }) => {
  if (isOutside(outside)) return [{ id, name, belt, place: outside.place, at: [outside.x, outside.y], ...carries({ outside }, now) }];
  return activityId === "martial_arts" && !asleep ? [{ id, name, belt, place: FIRST_PLACE }] : [];
});

/** The doors on the street whose curtain is taken in: yours without tea leaves, and the one next door if no friend has opened. */
export const closedShops = (shop, players, now) => [
  ...(shop.leavesLeft === 0 ? ["tea_house"] : []),
  ...(players.some((player) => player.shop.guestsPerHour > 0 && oilLeft(player, now) > 0) ? [] : ["neighbour_door"]),
];

/** What the door of a room leads to. */
export const outOf = (room) => (room === "tea room" ? { place: "street", spot: "tea_house" } : { place: FIRST_PLACE, spot: "dojo_door" });
