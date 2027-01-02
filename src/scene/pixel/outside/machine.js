// src/scene/pixel/outside/machine.js: a drinks machine that stands around in a place, its light, and what a kick does to it.
//
// A place has one when `drinks_machine` is among its things. From close up it's drawn by ../machine/machine.js.
const WINDOW = [4, 8, 22, 30];
const STRIP = [1, 6, 28, 1];
const CANS = [[6, 12], [11, 12], [16, 12], [21, 12], [6, 21], [11, 21], [16, 21], [21, 21], [6, 30], [11, 30], [16, 30], [21, 30]];
const LIGHT = [[0.35, 0.26], [0.6, 0.16], [0.82, 0.08], [1, 0.04]];
const SHAKES = 0.5; // seconds
const HITS = 0.14; // after he has lifted his foot
const chance = (n) => Math.abs(Math.sin(n * 127.1 + 11.7) * 43758.5) % 1;
const at = (image, x, y) => [image, x - (image.width >> 1), y - (image.height >> 1)];

/**
 * @param tools { g, dot, thing(name, x, y), glow(reach, steps, colour), now(), place }
 * @returns { draw, drawOnGround, drawGlow, tick, kick, light }, light is 0 to 1
 */
export function createSmallMachine({ g, dot, thing, glow, now, place }, isSold) {
  const { at: [left, top], cut: [, , wide], foot } = place.things.drinks_machine;
  const middle = left + (wide >> 1);
  let light = isSold() ? 0 : 1;
  let kicked = null; // seconds since his foot went up
  return {
    get light() { return 0.14 + light * 0.86; },
    tick(step) {
      light += Math.max(-step * 2, Math.min(step * 2, Number(!isSold()) - light));
      if (kicked !== null) kicked = kicked > 1 ? null : kicked + step;
    },
    kick() { kicked = 0; },
    draw() {
      const since = kicked === null ? -1 : kicked - HITS;
      const x = left + (since > 0 && since < SHAKES ? Math.round(Math.cos(since * 40) * (1 - since / SHAKES)) : 0);
      thing("drinks_machine", x, top);
      if (light === 1) return;
      const off = Math.round((1 - light) * 8) / 8;
      for (const [dx, dy, w, h] of [WINDOW, STRIP]) dot(x + dx, top + dy, w, h, `rgba(14, 10, 48, ${(off * 0.76).toFixed(2)})`);
      for (const [dx, dy] of CANS) dot(x + dx, top + dy, 3, 5, `rgba(200, 40, 62, ${(off * 0.8).toFixed(2)})`); // sold out, in red
    },
    /** On wet stones. In the bamboo the ground is earth, and the dark has its own hole for it. */
    drawOnGround() {
      if (place.brings) return;
      for (let row = 0; row < 38; row += 1) {
        if (chance(row) < 0.2) continue;
        const long = Math.round(5 + chance(row + 50) * 13 * (1 - row / 60));
        const x = middle - (long >> 1) + Math.round((chance(row + 90) - 0.5) * 7 + Math.sin(now() * 1.5 + row * 1.1));
        dot(x, foot + 2 + row, long, 1, `rgba(${row % 5 ? "255, 226, 150" : "110, 220, 226"}, ${((0.12 + light * 0.88) * 0.46 * (1 - row / 42)).toFixed(3)})`);
      }
    },
    /** While everything is drawn with "lighter". */
    drawGlow() {
      if (place.brings) return;
      g.globalAlpha = 0.12 + light * 0.88;
      g.drawImage(...at(glow(40, LIGHT, [214, 190, 120]), middle, top + 24));
      g.globalAlpha = 1;
    },
  };
}
