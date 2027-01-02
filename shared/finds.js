// shared/finds.js: what comes out of a drinks machine, in words. The pictures are in src/scene/pixel/machine/. Which of them
// comes how often, and what a coin buys, isn't in here.

/**
 * kind: "trade" are things for the exchange, "useful" one keeps, "joke" nobody needs. rare: 1 to 4, how much light there is around it
 * when it's held up. It only changes the picture.
 */
export const FINDS = {
  coal: { kind: "trade", rare: 1, name: "Coal", says: "Three lumps. One of them is still angry about something." },
  nails: { kind: "trade", rare: 1, name: "Iron nails", says: "Six of them. You don't ask what they used to hold together." },
  paper: { kind: "trade", rare: 1, name: "A roll of paper", says: "Nothing on it yet. It won't get any better than that." },
  ink: { kind: "trade", rare: 1, name: "Ink", says: "Every poem is already in there. You only have to get them out in order." },
  clay: { kind: "trade", rare: 1, name: "Clay", says: "There's a thumb print in it. It isn't yours." },
  lamp_oil: { kind: "trade", rare: 1, name: "A can of lamp oil", says: "Small. The cat has already seen it." },
  tea_leaves: { kind: "useful", rare: 2, name: "A tin of tea leaves", says: "Out of a machine, in the middle of the night. It's better than yours." },
  small_umbrella: { kind: "useful", rare: 2, name: "A small umbrella", says: "One of the cats would fit under it." },
  corn_soup: { kind: "useful", rare: 2, name: "Hot corn soup", says: "The last three kernels stay in the can. They always do." },
  silence: { kind: "joke", rare: 3, name: "A can of silence", says: "You open it. Nothing. It works." },
  fog: { kind: "joke", rare: 3, name: "Canned fog", says: "Best before sunrise." },
  one_sandal: { kind: "joke", rare: 3, name: "One sandal", says: "Just the one. The other one is somewhere in the bamboo." },
  rubber_duck: { kind: "joke", rare: 3, name: "A rubber duck", says: "It has heard about the hot spring." },
  staring_fish: { kind: "joke", rare: 3, name: "A fish", says: "It looks at you. It did that in there, too." },
  golden_radish: { kind: "joke", rare: 4, name: "The golden radish", says: "It's still a radish." },
  bigger_coin: { kind: "joke", rare: 4, name: "A bigger coin", says: "More than you put in. The machine would like to keep this between the two of you." },
};
