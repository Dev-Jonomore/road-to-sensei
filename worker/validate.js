// worker/validate.js: checks on everything a client sends. Anything odd is refused, not repaired.
import * as rules from "../shared/rules.js";
import { badRequest } from "./errors.js";

const MAX_AGO_S = 366 * 86_400; // anything older is a broken clock, and would be skipped anyway

/** Activity switches made offline. @returns {{ activityId, agoMs }[]} */
export function parseSwitches(value = []) {
  if (!Array.isArray(value) || value.length > rules.SYNC.MAX_SWITCHES) {
    throw badRequest(`switches must be a list of at most ${rules.SYNC.MAX_SWITCHES}.`);
  }
  return value.map((item) => {
    if (!rules.isActivity(item?.activityId)) throw badRequest("A switch names an unknown activity.");
    if (!Number.isFinite(item.secondsAgo) || item.secondsAgo < 0 || item.secondsAgo > MAX_AGO_S) {
      throw badRequest("A switch needs secondsAgo, a number of seconds from 0 up.");
    }
    return { activityId: item.activityId, agoMs: Math.round(item.secondsAgo * 1000) };
  });
}

/** What the page believes it has earned. Only ever compared with the server's own numbers. */
export function parseReportedProgress(value) {
  if (value === undefined) return null;
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw badRequest("progress must be an object of activity id to number.");
  }
  const entries = Object.entries(value).filter(([id]) => rules.isActivity(id));
  if (entries.some(([, n]) => !Number.isFinite(n))) throw badRequest("progress values must be numbers.");
  return Object.fromEntries(entries);
}

export function parseBoolean(value, name) {
  if (value === undefined) return false;
  if (typeof value !== "boolean") throw badRequest(`${name} must be true or false.`);
  return value;
}

export function parsePlayerId(value) {
  if (typeof value !== "string" || !/^\d{15,22}$/.test(value)) throw badRequest("That isn't a player ID.");
  return value;
}

/** litAt of the lit lamp the player means to refill, or null. */
export function parseLampId(value) {
  if (value === undefined || value === null) return null;
  if (!Number.isSafeInteger(value)) throw badRequest("refill must be the litAt of your lamp as it is now.");
  return value;
}

/** A one-line note left with a blown-out lamp. */
export function parseMessage(value) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") throw badRequest("message must be text.");
  // Line breaks, control characters and text-direction overrides could garble someone's screen.
  const text = value.replace(/[\s\p{Cc}\u202a-\u202e\u2066-\u2069]+/gu, " ").trim();
  if ([...text].length > rules.BLOW_OUT.MESSAGE_MAX_LENGTH) {
    throw badRequest(`Keep the message to ${rules.BLOW_OUT.MESSAGE_MAX_LENGTH} characters.`);
  }
  return text;
}
