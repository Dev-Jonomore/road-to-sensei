// src/scene/pixel/jackets.js: the jackets people wear, indoors and outside. Three shades each: light, middle, dark.
export const JACKETS = {
  night: ["#4a4470", "#2e2a4c", "#1b1830"],
  red: ["#b4524e", "#8a3238", "#571d28"],
  teal: ["#3f9a93", "#28706f", "#174748"],
  ochre: ["#c99a45", "#966a2a", "#5e3f1a"],
  plum: ["#8a5a9a", "#633c74", "#3d2449"],
};

const FRIENDS = ["teal", "plum", "ochre", "red"];

/** Which one a friend wears: always the same, so you know them from behind. */
export const jacketOf = (id) => FRIENDS[[...id].reduce((sum, digit) => sum + digit.charCodeAt(0), 0) % FRIENDS.length];
