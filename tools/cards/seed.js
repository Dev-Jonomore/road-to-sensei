// tools/cards/seed.js: chance that comes out the same every time. It has to be imported before anything that draws.
let n = 1;

/** From here on Math.random() gives the numbers that belong to this seed. */
export function seed(next) {
  n = next;
  Math.random = () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
}
/** For drawing the same moment again: chance adds nothing to it, no drop and no splash. */
export const noChance = () => { Math.random = () => 0.999; };

seed(1);
