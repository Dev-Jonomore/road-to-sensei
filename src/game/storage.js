// src/game/storage.js: what this device remembers. Only the key and the last save; never a secret
// of the server's.
const KEY = "sensei.key";
const SAVE = "sensei.save";
const MUSIC = "sensei.music";
const PICKS = "sensei.songs";
const HEARD = "sensei.heard";
const INTRO = "sensei.intro";
const KATA = "sensei.kata";
const BOUT = "sensei.bout";
const MIND = "sensei.mind";
const SERVE = "sensei.serve";
const CARDS = "sensei.cards";
const BEDS = "sensei.beds";
const FARMER = "sensei.farmer";

export const readKey = () => read(KEY);

export const storeKey = (key) => write(KEY, key);

/** Whether the music was left on. It starts out off. */
export const readMusic = () => read(MUSIC) === "on";

export const storeMusic = (on) => write(MUSIC, on ? "on" : "off");

/** Which song plays for each activity, { [activity id]: song id }. What isn't in there is shuffled. */
export const readPicks = () => readJson(PICKS, {});

export const storePicks = (picks) => write(PICKS, JSON.stringify(picks));

/** The ids of the songs that have played here, so a new one can say that it's new. */
export const readHeard = () => readJson(HEARD, []);

export const storeHeard = (ids) => write(HEARD, JSON.stringify(ids));

/** What came out of the carrot beds, { day, out: { bed_1: ["carrot", ...] } }. See beds.js */
export const readBeds = () => readJson(BEDS, {});

export const storeBeds = (beds) => write(BEDS, JSON.stringify(beds));

/** The day the farmer got her carrots, { day }. See farmer.js */
export const readFarmer = () => readJson(FARMER, {});

export const storeFarmer = (farmer) => write(FARMER, JSON.stringify(farmer));

/** Whether the intro was watched or skipped here. */
export const readIntro = () => read(INTRO) === "seen";

export const storeIntro = () => write(INTRO, "seen");

/** Whether somebody has been shown here how a kata goes, or has skipped it. */
export const readFirstSteps = () => read(KATA) === "seen";

export const storeFirstSteps = () => write(KATA, "seen");

/** The same for sparring. */
export const readFirstBout = () => read(BOUT) === "seen";

export const storeFirstBout = () => write(BOUT, "seen");

/** The same for meditating. */
export const readFirstBreath = () => read(MIND) === "seen";

export const storeFirstBreath = () => write(MIND, "seen");

/** The same for serving tea. */
export const readFirstTable = () => read(SERVE) === "seen";

export const storeFirstTable = () => write(SERVE, "seen");

/** And for the flashcards. */
export const readFirstCards = () => read(CARDS) === "seen";

export const storeFirstCards = () => write(CARDS, "seen");

/** Everybody has begun again, so this browser is new here, too: the story, the lessons, and which songs it knows. */
export const forgetFirstTimes = () => [INTRO, KATA, BOUT, MIND, SERVE, CARDS, HEARD, PICKS].forEach((name) => write(name, ""));

// Saves are marked with the end of their key. Two players can share a browser, even in two tabs at
// once, and neither should see the other's save.
const markOf = (key) => key.slice(-8);

/** @returns the save made with this key, or null */
export function readSave(key) {
  const save = JSON.parse(read(SAVE) ?? "null");
  return save?.mark === markOf(key) ? save : null;
}

export const writeSave = (key, save) => write(SAVE, JSON.stringify({ ...save, mark: markOf(key) }));

/**
 * Takes the key out of the address bar (#key=...), so it isn't left on screen or in a screenshot.
 * The part after # is never sent to the server by the browser.
 */
export function takeKeyFromUrl() {
  const key = keyFrom(window.location.hash);
  if (!key) return;
  storeKey(key);
  window.history.replaceState(null, "", window.location.pathname);
}

/** Finds a key in a pasted link, or in the key pasted on its own. */
export function keyFrom(text) {
  return /(?:^|[#&]key=)([A-Za-z0-9_-]{43})\s*$/.exec(text.trim())?.[1] ?? null;
}

// Storage can be blocked or full. The game still works then, it just can't remember.
const memory = new Map();

/** Something saved as JSON, or the fallback if it isn't there or somebody has edited it into something else. */
function readJson(name, fallback) {
  try {
    const value = JSON.parse(read(name));
    return value !== null && typeof value === "object" && Array.isArray(value) === Array.isArray(fallback) ? value : fallback;
  } catch {
    return fallback;
  }
}

function read(name) {
  try {
    return window.localStorage.getItem(name);
  } catch {
    return memory.get(name) ?? null;
  }
}

function write(name, value) {
  memory.set(name, value);
  try {
    window.localStorage.setItem(name, value);
  } catch {
    // Kept in memory instead.
  }
}
