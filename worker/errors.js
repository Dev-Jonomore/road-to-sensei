// worker/errors.js: refusals a player should see. The API sends them as JSON and Discord shows
// the message, so both say the same thing.
import { CARDS } from "../shared/cards.js";
import * as rules from "../shared/rules.js";
import { wordsAt } from "../shared/weather.js";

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
  LAMP_FULL: "Your lamp is full.",
  THEIR_LAMP_FULL: "Their lamp is full.",
  THEIR_LAMP_EMPTY: "There's no oil left in their lamp.",
  NO_OIL_LEFT: "You've poured all of today's oil.",
  CHEST_FULL: "Your tea chest is full.",
  UNKNOWN_UPGRADE: "There's nothing by that name to buy.",
  ALREADY_BOUGHT: "You already have that.",
  NOT_ENOUGH_COINS: "You don't have enough coins for that yet.",
  NO_ROOM_FOR_CUPS: "There's no room for another cup. You need another table first.",
  CAT_IS_FULL: "Your cat has had three lamps today, and it's full.",
  THEY_ARE_INSIDE: "They've gone inside.",
  ALREADY_SOMEBODY: "You've already said who you are. You can be somebody else once you're the sensei.",
  IN_HOT_WATER: "They're in the hot spring. They couldn't be any wetter, or any happier.",
  ALREADY_DRY: ({ taken }) => taken,
  UMBRELLA_IS_OUT: ({ gift }) => `You only have one ${gift}, and it's out until tomorrow.`,
  ALREADY_ON_HEAD: "You've already put something up there. It's up to somebody else now.",
  NOT_OFFERED: "You can't choose that one now.",
  ROUND_IS_OVER: "That round is over. Start another one.",
  NOT_A_ROUND: "That wasn't what you were shown. Start another one.",
  MIND_FULL: "That's all that fits on your mind for now. Let go of something first.",
  NO_THOUGHT: "There's nothing there yet. Write something first.",
  THOUGHT_TOO_LONG: "That's too long for one thought. Cut it in two.",
  NOT_A_VERSE: "To learn something by heart it takes at least four words, and 48 at most.",
  NO_VERSE: "That isn't on your mind any more.",
  NO_DECK: "That deck isn't there any more, or nobody shares it with you.",
  NO_DECK_NAME: `A deck needs a name, with ${CARDS.NAME} characters at most.`,
  TOO_FEW_CARDS: "Three dummies need three different answers. Write one card on every line, the question first, then a tab, a comma or a dash, then the answer.",
  DECKS_FULL: "That's all the decks that fit on your shelf. With every belt there's room for one more.",
  UNKNOWN_MOVE: "You don't know one of those moves.",
  KATA_TOO_LONG: "That's more than fits into your kata. With every belt there's room for one more cut.",
  NO_KATA: "They don't know any moves yet, so there's nothing to get past.",
  HEAD_IS_FULL: "One more thing, and all of it falls down.",
  UNKNOWN_CAN: "There's no can there.",
  NOT_THERE: "You're not standing at that machine.",
  NOT_OUT_THERE: "For that you'd have to be out there.",
  NOBODY_ASKED: "Nobody is asking you for that right now.",
  ALREADY_ON_IT: "One thing after the other. Somebody is waiting for you already.",
  UNKNOWN_BED: "There's no such bed.",
  CAN_GONE: "That one's gone. There's a fresh lot tomorrow.",
  NO_MORE_CANS: "That's enough cans from this machine for one day. It'll still be here tomorrow.",
  NOTHING_OWED: "The machine doesn't owe you anything.",
};

/** Turns a refusal code from shared/rules.js into an error the player can read. */
export function refusal(code, now) {
  const retryAt = ["NO_OIL_LEFT", "CAT_IS_FULL", "UMBRELLA_IS_OUT", "CAN_GONE", "NO_MORE_CANS"].includes(code) ? rules.nextDayAt(now) : null;
  const says = REFUSALS[code] ?? "You can't do that right now.";
  return new GameError(409, code, typeof says === "function" ? says(wordsAt(now)) : says, retryAt ? { retryAt } : {});
}
