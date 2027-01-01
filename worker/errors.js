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
  UNKNOWN_TIER: "There's no incense by that name.",
  TIER_LOCKED: "You haven't unlocked that incense yet.",
  ALREADY_BURNING: "Your incense is still burning.",
  STICK_CHANGED: "That stick is already gone. Here's where things stand now.",
  NO_STICKS_LEFT: "You've lit all of today's incense.",
  NO_USES_LEFT: "You've already blown out someone's stick today.",
  NOTHING_BURNING: "Their incense isn't lit, so there's nothing to blow out.",
  STICK_TOO_FRESH: "That stick is still too fresh to blow out.",
  TARGET_ALREADY_HIT: "Someone already blew out their incense today.",
};

/**
 * Turns a refusal code from shared/rules.js into an error the player can read.
 * @param stick the stick the refusal is about, if any
 */
export function refusal(code, now, stick = null) {
  const retryAt = {
    ALREADY_BURNING: stick?.burnsUntil,
    STICK_TOO_FRESH: stick && rules.safeUntil(stick),
    NO_STICKS_LEFT: rules.nextDayAt(now),
    NO_USES_LEFT: rules.nextDayAt(now),
    TARGET_ALREADY_HIT: rules.nextDayAt(now),
  }[code];
  return new GameError(409, code, REFUSALS[code] ?? "You can't do that right now.", retryAt ? { retryAt } : {});
}
