// src/scene/pixel/machine/finds.js: where each thing out of a drinks machine is in the two pictures, by its name in shared/finds.js.
import { FINDS as WORDS } from "../../../../shared/finds.js";

export const FINDS_URL = new URL("./finds.png", import.meta.url).href;

const SMALL = 20;
const LARGE = [32, 32];

/**
 * cut: in finds.png, 20 x 20, for a list, a shelf or the exchange. held: in held.png, 32 x 32, what the hand holds up. Everything stands on the
 * lowest row of its box, in the middle. name, says, kind and rare are the ones in shared/finds.js.
 */
export const FINDS = Object.fromEntries(Object.entries(WORDS).map(([id, words], i) => {
  const [column, row] = [i % 8, Math.floor(i / 8)];
  return [id, { ...words, cut: [column * SMALL, row * SMALL, SMALL, SMALL], held: [column * LARGE[0], row * LARGE[1], ...LARGE] }];
}));
