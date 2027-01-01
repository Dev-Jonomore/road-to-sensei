// worker/errors.js: refusals a player should see. The API sends them as JSON and Discord shows
// the message, so both say the same thing.
import * as rules from "../shared/rules.js";

export class GameError extends Error {
  /** @param details extra JSON fields, such as { retryAt } when waiting would help */
  constructor(status, code, message, details = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (message) => new GameError(400, "BAD_REQUEST", message);

const REFUSALS = {
  UNKNOWN_ACTIVITY: "There's no activity by that name.",
  LIST_EMPTY: "Leave at least one thing on your list.",
  LIST_REPEATS: "Each thing can be on your list once.",
  LIST_TOO_LONG: "Your belt doesn't fit that many things yet.",
  UNKNOWN_OIL: "There's no oil by that name.",
  OIL_LOCKED: "You haven't unlocked that oil yet.",
  ALREADY_BURNING: "Your lamp is still burning.",
  LAMP_CHANGED: "Your lamp has changed since then. Here's where things stand now.",
  NO_OIL_LEFT: "You've used all of today's oil.",
  NO_USES_LEFT: "You've already blown out someone's lamp today.",
  LAMP_NOT_LIT: "Their lamp is already out.",
  LAMP_TOO_FULL: "Their lamp is still burning too strong to blow out.",
  TARGET_ALREADY_HIT: "Someone already blew out their lamp today.",
};

/**
 * Turns a refusal code from shared/rules.js into an error the player can read.
 * @param lamp the lamp the refusal is about, if it's lit
 */
export function refusal(code, now, lamp = null) {
  const retryAt = {
    ALREADY_BURNING: lamp?.burnsUntil,
    LAMP_TOO_FULL: lamp && rules.safeUntil(lamp),
    NO_OIL_LEFT: rules.nextDayAt(now),
    NO_USES_LEFT: rules.nextDayAt(now),
    TARGET_ALREADY_HIT: rules.nextDayAt(now),
  }[code];
  return new GameError(409, code, REFUSALS[code] ?? "You can't do that right now.", retryAt ? { retryAt } : {});
}
