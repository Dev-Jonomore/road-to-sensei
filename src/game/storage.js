// src/game/storage.js: what this device remembers. Only the key and the last save; never a secret
// of the server's.
const KEY = "sensei.key";
const SAVE = "sensei.save";
const MUSIC = "sensei.music";
const INTRO = "sensei.intro";

export const readKey = () => read(KEY);

export const storeKey = (key) => write(KEY, key);

/** Whether the music was left on. It starts out off. */
export const readMusic = () => read(MUSIC) === "on";

export const storeMusic = (on) => write(MUSIC, on ? "on" : "off");

/** Whether the intro was watched or skipped here. */
export const readIntro = () => read(INTRO) === "seen";

export const storeIntro = () => write(INTRO, "seen");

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
