// src/scene/pixel/belts.js: belt colors, and who wears which. Light, middle and dark shade each.
export const BELTS = Object.freeze({
  white: ["#f7f2e6", "#d2c8b5", "#948a78"],
  yellow: ["#ffdb4d", "#e2ac2b", "#a06f1a"],
  orange: ["#ff9c33", "#ee7b1e", "#ad4d10"],
  green: ["#74d46f", "#41a550", "#23653a"],
  blue: ["#66b8ff", "#3182e2", "#1c4c9c"],
  purple: ["#bf94ff", "#8a59e4", "#56329c"],
  brown: ["#bf7f4e", "#8f5433", "#57301c"],
  black: ["#5b5670", "#35314a", "#171422"],
});

// Level in the current style from which each belt is worn. The last one comes with mastering it.
const FROM_LEVEL = [["black", 50], ["brown", 40], ["purple", 30], ["blue", 22], ["green", 15], ["orange", 9], ["yellow", 4], ["white", 1]];

/** Only for the picture so far. Once a style is mastered the black belt stays. */
export function beltFor(level, stylesMastered = 0) {
  return stylesMastered > 0 ? "black" : FROM_LEVEL.find(([, from]) => level >= from)?.[0] ?? "white";
}
