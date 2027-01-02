// src/game/favors.js: what the picture outside needs to know about favors. What they are and what comes of them is in shared/favors.js.
const ANGRY_MS = 2500; // for so long they show it when it was too late

/**
 * The bubbles over the heads in one place, as `locals` of the picture takes them.
 * @param favors from describeFavors() @param thanked who has just got what they wanted, or null
 * @returns { [who]: { wants, left, glasses } }
 */
export function localsIn(place, favors, thanked, now) {
  const { asking, open, missed } = favors;
  const all = {};
  for (const { who, at, wants } of asking) if (at === place) all[who] = { wants, left: 1 };
  if (open?.at === place) all[open.who] = { wants: open.wants, left: open.left };
  if (missed && now - missed.at < ANGRY_MS && missed.place === place) all[missed.who] = { wants: "angry" };
  if (thanked?.at === place) all[thanked.who] = { wants: "heart" };
  // Everybody can see them, only she can't.
  for (const [who, one] of Object.entries(all)) if (one.wants === "glasses") all[who] = { ...one, glasses: "hair" };
  return all;
}

/** How long somebody is still going to wait, "3:07". */
export function waitsFor({ until }, now) {
  const seconds = Math.max(0, Math.ceil((until - now) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
