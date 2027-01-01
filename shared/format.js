// shared/format.js: wording shared by the Discord cards and the web page. No rules live here.
import { ACTIVITIES, RANKS } from "./rules.js";

/** 3h 12m, 45m, or "under a minute" */
export function duration(ms) {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 1) return "under a minute";
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const parts = days > 0 ? [[days, "d"], [hours, "h"]] : [[hours, "h"], [minutes % 60, "m"]];
  return parts.filter(([n]) => n > 0).map(([n, unit]) => `${n}${unit}`).join(" ");
}

/** 12,345 */
export const amount = (n) => Math.floor(n).toLocaleString("en-US");

export const activityName = (id) => ACTIVITIES[id]?.name ?? id;

/** What all of it is for. The welcome on the page and the first DM both start with this. */
export const GOAL = "You start as a student with a white belt. Train your way to the black one, then choose your path: "
  + "Sensei or Ronin.";

/** "The yellow belt comes at level 4." Empty once it's black. */
export const nextBeltText = ({ nextBelt }) => (nextBelt ? `The ${nextBelt.id} belt comes at level ${nextBelt.level}.` : "");

/** What using another flask of oil costs, to finish a sentence with. */
export const flaskCost = (flasksLeft) =>
  (flasksLeft === 1 ? "uses your last one for today" : `uses one of the ${flasksLeft} you have left today`);

/** One dojo log entry as a sentence. @param clean escapes names for wherever they'll be shown */
export function logSentence(entry, clean = (text) => text) {
  const actor = clean(entry.actor.name);
  switch (entry.kind) {
    case "joined":
      return `${actor} joined the dojo.`;
    case "ranked_up":
      return `${actor} became a ${RANKS.find((rank) => rank.id === entry.rankId)?.name ?? entry.rankId}.`;
    case "blew_out":
      return `${actor} blew out ${clean(entry.target.name)}'s lamp with ${duration(entry.forfeitedMs)} of oil left.`;
    default:
      return `${actor} did something new.`; // written by a newer version than this page
  }
}
