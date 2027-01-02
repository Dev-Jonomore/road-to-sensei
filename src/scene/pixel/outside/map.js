// src/scene/pixel/outside/map.js: which places there are outside, and which way out leads where.
//
// A place is a folder in ../places/ with four pictures and a places.js. To add one, paint it, import it here, say in
// shared/world.js what's in it and where its ways out lead, and put some people in it, in crowd.js.
import { PLACES } from "../../../../shared/world.js";
import { PLACES as dojo } from "../places/dojo/places.js";
import { PLACES as fields } from "../places/fields/places.js";
import { growGrove } from "../places/grove/grow.js";
import { PLACES as market } from "../places/market/places.js";
import { PLACES as street } from "../places/street/places.js";

export const MAP = { dojo, street, market, grove: growGrove(), fields };

/** A place as it is in that week. Only the grove is another one every time. */
export const placeIn = (name, week) => (week !== undefined && MAP[name].grow?.(week)) || MAP[name];

/**
 * The ways out of every place, from shared/world.js. [place, spot]: he comes in there. "inside": whoever shows the world
 * decides what's behind it. "ask": he stops in front of it, and the page asks what he wants there.
 * A way out that isn't in here is closed. He looks into the dark, shrugs and turns around.
 */
export const WAYS = Object.fromEntries(Object.entries(PLACES).map(([place, { spots }]) => [place, Object.fromEntries(
  Object.entries(spots).filter(([, { to, inside, card }]) => to || inside || card).map(([spot, { to, inside }]) => [spot, to ?? (inside ? "inside" : "ask")]),
)]));

/** The first way out to take to get from one place to another. Null when he's there already, or can't get there. */
export function wayTo(from, to) {
  const open = [[from, null]];
  const seen = new Set([from]);
  while (open.length) {
    const [place, first] = open.shift();
    if (place === to) return first;
    for (const [spot, way] of Object.entries(WAYS[place] ?? {})) {
      if (!Array.isArray(way) || seen.has(way[0])) continue;
      seen.add(way[0]);
      open.push([way[0], first ?? spot]);
    }
  }
  return null;
}
