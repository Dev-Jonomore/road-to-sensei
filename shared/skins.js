// shared/skins.js: the eight you can be, in words. You pick one at the start and stay that one. What they look like
// is in src/scene/pixel/heroes.js and src/scene/pixel/outside/people.js, under the same ids.
import { RANKS } from "./rules.js";

/** `names` go with RANKS: one per belt, and the last one is for coming home as a sensei. */
export const SKINS = Object.freeze({
  student: {
    name: "The student",
    about: "He saw the only light in town and knocked.",
    names: RANKS.map(({ name }) => name),
  },
  duelist: {
    name: "The duelist",
    about: "Already the best. Just ask her.",
    names: ["rookie", "scrapper", "challenger", "fencer", "duelist", "blade", "champion", "undefeated", "sensei"],
  },
  robot: {
    name: "The robot",
    about: "Half of him still works. It's the nice half.",
    names: ["spare parts", "flicker", "night light", "desk lamp", "street lamp", "searchlight", "beacon", "lighthouse", "sunrise"],
  },
  mechanic: {
    name: "The cyber samurai",
    about: "Mostly human. Some updates pending.",
    names: ["glitch", "beta", "patch 1.1", "stable build", "overclocked", "neon blade", "admin", "root", "sensei.exe"],
  },
  cook: {
    name: "The cook",
    about: "Came to eat, stayed for the dishes.",
    names: ["dishwasher", "onion cutter", "rice watcher", "tea server", "cook", "head chef", "tea master", "soup legend", "everybody's mom"],
  },
  ninja: {
    name: "The ninja",
    about: "Nobody has ever seen him. Except everybody.",
    names: ["tripwire", "clumsy shadow", "loud shadow", "shadow", "quiet shadow", "rumor", "myth", "who?", ""], // the last one is blank on purpose
  },
  cat: {
    name: "The cat",
    about: "The dojo was his before it was yours.",
    names: ["stray", "alley cat", "porch cat", "house cat", "lap cat", "sofa owner", "landlord", "mayor", "the sensei's boss"],
  },
  knitter: {
    name: "Grandma",
    about: "She's only here to keep an eye on you.",
    names: [...Array(8).fill("grandma"), "great-grandma"],
  },
});

/** What nobody has to choose: whoever hasn't said yet who they are looks like the student. */
export const FIRST_SKIN = "student";
export const isSkin = (id) => typeof id === "string" && Object.hasOwn(SKINS, id);
export const skinOf = ({ skin }) => (isSkin(skin) ? skin : FIRST_SKIN);

/**
 * What people call somebody: { name, means }. Only the student's names need to be explained, and the ninja's last one is blank.
 * @param who { skin, rank }, with a rank from RANKS
 */
export function titleOf({ skin, rank }) {
  const id = skinOf({ skin });
  return id === FIRST_SKIN ? rank : { name: SKINS[id].names[RANKS.findIndex((one) => one.id === rank.id)] ?? rank.name };
}
