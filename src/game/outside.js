// src/game/outside.js: what the world outside needs to know about the dojo: who is out there, and which door is which.
import { isDry, oilLeft } from "../../shared/rules.js";
import { FIRST_PLACE, GROWS, ON_HEADS, isOutside } from "../../shared/world.js";

/** The places that are lit. Until there is the rule that a belt lights a place, this one always is. */
export const LIT = ["fields"];

const FINDS = 3;
const isGrown = (name) => Object.values(GROWS).includes(name);

/** What you carry on your head without what you pulled: that falls when you sit down. */
export const withoutHarvest = (carried) => (carried.some(isGrown) ? carried.filter((name) => !isGrown(name)) : carried);

/** One more on your head. Of what came out of a drinks machine only the last three stay, a harvest is as high as it gets. */
export function withOneMore(carried, name) {
  const finds = withoutHarvest(carried);
  const tooMany = !isGrown(name) && finds.length >= FINDS ? carried.indexOf(finds[0]) : -1;
  return [...carried.filter((_, i) => i !== tooMany), name];
}

/**
 * What somebody has on them out there, as the picture takes it: whose umbrella, what friends piled up, and the towel from the
 * spring. Soup keeps them dry, too, but there's nothing to see.
 */
export const wornOutside = ({ outside }, now) => ({
  head: (outside?.head ?? []).map(({ what }) => what).filter((what) => Object.hasOwn(ON_HEADS, what)),
  umbrella: isDry({ outside }, now) ? outside.umbrella.by ?? outside.umbrella.small ?? null : null, // true is one of their own
  carries: outside?.towel ? ["towel"] : [],
});

/** Who can be seen outside: whoever sits somewhere or trains in the yard, and those who train martial arts inside and only take a walk. Only for the eye. */
export const seenOutside = (players, now) => players.flatMap(({ id, name, belt, skin, outside, activityId, asleep }) => {
  if (isOutside(outside)) return [{ id, name, belt, skin, place: outside.place, at: [outside.x, outside.y], ...wornOutside({ outside }, now) }];
  return activityId === "martial_arts" && !asleep ? [{ id, name, belt, skin, place: FIRST_PLACE }] : [];
});

/** The doors on the street that are closed: yours without tea leaves, and the one next door if no friend has opened. */
export const closedShops = (shop, players, now) => [
  ...(shop.leavesLeft === 0 ? ["tea_house"] : []),
  ...(players.some((player) => player.shop.guestsPerHour > 0 && oilLeft(player, now) > 0) ? [] : ["neighbour_door"]),
];

/** What the door of a room leads to. */
export const outOf = (room) => (room === "tea room" ? { place: "street", spot: "tea_house" } : { place: FIRST_PLACE, spot: "dojo_door" });
