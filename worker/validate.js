// worker/validate.js: checks on everything a client sends. Anything odd is refused, not repaired.
import { KATA, MOVES, SPAR } from "../shared/kata.js";
import { CARDS } from "../shared/cards.js";
import { MIND } from "../shared/mind.js";
import { NEIGHBORS, POTS } from "../shared/serve.js";
import * as rules from "../shared/rules.js";
import { SKINS, isSkin } from "../shared/skins.js";
import { ON_HEADS, isOutside } from "../shared/world.js";
import { badRequest } from "./errors.js";

const MAX_AGO_S = 366 * 86_400; // anything older is a broken clock, and would be skipped anyway

/** A to-do list: activity ids in order. Whether it fits is up to the rules. */
export function parseList(value) {
  if (!Array.isArray(value) || value.length > Object.keys(rules.ACTIVITIES).length) {
    throw badRequest("list must be a list of activity ids, each at most once.");
  }
  if (!value.every(rules.isActivity)) throw badRequest("The list names an unknown activity.");
  return value;
}

/** Changes made to the list while offline. @returns {{ list, agoMs }[]} */
export function parseChanges(value) {
  if (value === undefined) return undefined; // then the call itself is the visit
  if (!Array.isArray(value) || value.length > rules.SYNC.MAX_CHANGES) {
    throw badRequest(`changes must be a list of at most ${rules.SYNC.MAX_CHANGES}.`);
  }
  return value.map((item) => {
    if (!Number.isFinite(item?.secondsAgo) || item.secondsAgo < 0 || item.secondsAgo > MAX_AGO_S) {
      throw badRequest("A change needs secondsAgo, a number of seconds from 0 up.");
    }
    const agoMs = Math.round(item.secondsAgo * 1000);
    if (item.list !== undefined) return { list: parseList(item.list), agoMs };
    if (item.outside !== undefined) return { outside: parseOutside(item.outside), agoMs };
    return item.activityId === undefined ? { agoMs } : { activityId: item.activityId, agoMs }; // the rules skip one they don't know
  });
}

/** A spot somewhere outside. */
export function parseOutside(value) {
  if (!isOutside(value)) throw badRequest("outside needs a place, and x and y inside of its picture.");
  return { place: value.place, x: value.x, y: value.y };
}

/** One of the eight somebody can be. */
export function parseSkin(value) {
  if (!isSkin(value)) throw badRequest(`skin must be one of ${Object.keys(SKINS).join(", ")}.`);
  return value;
}

/** A round of kata, as it was played. */
export function parseRound({ answers, misses }) {
  const isRow = (row) => typeof row === "string" && /^[LURD]{0,40}$/.test(row);
  if (!Array.isArray(answers) || answers.length > Math.max(KATA.ROWS, SPAR.MOVES) || !answers.every(isRow)) throw badRequest('answers must be rows like "LUR".');
  if (!Number.isInteger(misses) || misses < 0 || misses > 99) throw badRequest("misses must be a whole number.");
  return { answers, misses };
}

/** Something to keep on one's mind. What fits is up to the rules, this only looks at what it is. */
export function parseThought({ text, isVerse, until }) {
  if (typeof text !== "string" || text.length > MIND.LONGEST * 2 || /[^\P{Cc}\n\r\t]|\p{Cs}/u.test(text)) throw badRequest("text must be a text.");
  if (until !== undefined && until !== null && (!Number.isSafeInteger(until) || until < 0)) throw badRequest("until must be a moment in milliseconds, or null.");
  return { text, isVerse: parseBoolean(isVerse, "isVerse"), until: until ?? null };
}

/** A round of meditation, as it was played. */
export function parseVerse({ answers, misses }) {
  const isPass = (pass) => Array.isArray(pass) && pass.length <= MIND.MOST_WORDS && pass.every((choice) => Number.isInteger(choice) && choice >= 0 && choice < MIND.CHOICES);
  if (!Array.isArray(answers) || answers.length > MIND.PASSES.length || !answers.every(isPass)) throw badRequest("answers must be lists of choices, one for each time it came.");
  if (!Number.isInteger(misses) || misses < 0 || misses > 99) throw badRequest("misses must be a whole number.");
  return { answers, misses };
}

/** A deck of flashcards, as somebody has pasted it. Whether there are cards in it is up to the rules. */
export function parseDeck({ id, name, text }) {
  if (typeof name !== "string" || typeof text !== "string") throw badRequest("name and text must be texts.");
  if (text.length > CARDS.TEXT) throw badRequest(`A deck can have ${CARDS.TEXT} characters at most.`);
  return { id: id === undefined || id === null ? null : String(id), name: name.replace(/\s+/g, " ").trim(), text };
}

/** A round of flashcards, as it was played. */
export function parseChoices(value) {
  const most = CARDS.ROUND + CARDS.MISSES;
  if (!Array.isArray(value) || value.length > most || !value.every((choice) => Number.isInteger(choice) && choice >= 0 && choice < CARDS.CHOICES)) {
    throw badRequest(`choices must be a list of at most ${most} numbers from 0 to ${CARDS.CHOICES - 1}.`);
  }
  return value;
}

/** A round of serving tea, as it was played. */
export function parsePours({ pours, misses }) {
  const isTray = (tray) => Array.isArray(tray) && tray.length <= Object.keys(NEIGHBORS).length && tray.every((pot) => Number.isInteger(pot) && pot >= 0 && pot < POTS.length);
  if (!Array.isArray(pours) || pours.length > 9 || !pours.every(isTray)) throw badRequest("pours must be lists of pots, one for each tray.");
  if (!Number.isInteger(misses) || misses < 0 || misses > 99) throw badRequest("misses must be a whole number.");
  return { pours, misses };
}

/** Somebody's own kata: ids of moves, in order. Whether one knows them is up to the rules. */
export function parseMoves(value) {
  if (!Array.isArray(value) || value.length > SPAR.MOVES || !value.every((id) => typeof id === "string" && Object.hasOwn(MOVES, id))) {
    throw badRequest(`moves must be a list of at most ${SPAR.MOVES} ids of moves.`);
  }
  return value;
}

/** Something to put on a friend's head. */
export function parseHeadThing(value) {
  if (typeof value !== "string" || !Object.hasOwn(ON_HEADS, value)) throw badRequest(`what must be one of ${Object.keys(ON_HEADS).join(", ")}.`);
  return value;
}

/** Where a drinks machine stands. */
export function parseMachinePlace(value) {
  const places = Object.keys(rules.MACHINE.CHANCES);
  if (!places.includes(value)) throw badRequest(`place must be one of ${places.join(", ")}.`);
  return value;
}

/** Which can of it, row by row. */
export function parseSlot(value) {
  if (!Number.isInteger(value) || value < 0 || value >= rules.MACHINE.CANS) throw badRequest(`slot must be a whole number from 0 to ${rules.MACHINE.CANS - 1}.`);
  return value;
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

/** One entry of the log. */
export function parseNoteId(value) {
  if (!Number.isSafeInteger(value) || value < 1) throw badRequest("That isn't the id of a note.");
  return value;
}

/** A one-line note left at someone's lamp. */
export function parseMessage(value) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") throw badRequest("message must be text.");
  // Line breaks, control characters and text-direction overrides could garble someone's screen.
  const text = value.replace(/[\s\p{Cc}\u202a-\u202e\u2066-\u2069]+/gu, " ").trim();
  if ([...text].length > rules.FRIENDS.MESSAGE_MAX_LENGTH) {
    throw badRequest(`Keep the message to ${rules.FRIENDS.MESSAGE_MAX_LENGTH} characters.`);
  }
  return text;
}
