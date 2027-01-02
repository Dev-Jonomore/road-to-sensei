// src/scene/pixel/outside/crowd.js: who else is out there, and where they like to stand.
//
// A stop is [x, y, where he looks]. Keep stops away from doors and from the spots in places.js, or somebody stands
// where you want to go. `speed` is in cells a second (yours is 64), `waits` in seconds.
// The ones with `friend` are real people: a friend of yours takes the place of each. Without one it stays free. Friends
// who sit somewhere outside aren't in here, they sit where they left off.
const STREET = {
  planter: [128, 264, "front"], drinks: [118, 252, "back"], canal_left: [132, 284, "front"], music: [396, 258, "back"], ramen: [326, 253, "back"], canal: [334, 283, "front"],
  greens: [424, 256, "back"], between: [206, 262, "front"], fork: [226, 378, "front"], field: [243, 462, "back"],
};
const MARKET = {
  tea: [56, 252, "back"], between: [134, 262, "front"], stairs: [204, 268, "back"], lamp: [256, 266, "front"], prices: [326, 276, "back"],
  cat: [402, 262, "back"], dumplings: [272, 348, "side"], middle: [330, 308, "front"], greens: [444, 342, "side"], umbrellas: [444, 406, "back"],
  water: [268, 436, "front"], boat: [352, 440, "front"], quests: [264, 404, "side"],
};
const DOJO = {
  veranda: [300, 224, "front"], board: [166, 224, "back"], left: [126, 336, "back"], middle: [180, 340, "back"], right: [234, 336, "back"],
  edge: [306, 318, "side"], back: [150, 366, "front"], city: [350, 381, "front"],
};
const FIELDS = {
  bench: [364, 186, "front"], yard: [448, 192, "front"], beds: [276, 262, "side"], water: [150, 274, "back"], tea: [392, 372, "front"],
};

export const CROWD = {
  street: [
    { id: "grandma", look: "grandma", speed: 20, waits: [2, 5], stops: ["planter", "drinks", "canal_left", "between", "canal"] },
    { id: "kid", look: "kid", speed: 82, waits: [0.4, 2], stops: ["planter", "drinks", "fork", "field", "canal", "greens"] },
    { id: "shopper", look: "teal", speed: 34, waits: [4, 8], stops: ["ramen", "music", "greens", "canal"], leavesBy: "market_road" },
    { id: "uncle", look: "beard", speed: 26, waits: [5, 12], stops: ["ramen", "canal_left", "fork", "between"] },
  ],
  market: [
    { id: "uncle", look: "beard", speed: 28, waits: [4, 9], stops: ["tea", "between", "prices", "dumplings", "water"] },
    { id: "kid", look: "kid", speed: 82, waits: [0.4, 2], stops: ["cat", "middle", "quests", "stairs", "boat"] },
    { id: "shopper", look: "teal", speed: 34, waits: [4, 8], stops: ["greens", "umbrellas", "lamp", "middle"], leavesBy: "street_road" },
    { id: "grandma", look: "grandma", speed: 18, waits: [4, 10], stops: ["tea", "umbrellas", "greens", "lamp"] },
  ],
  // Friends out here are the ones who train martial arts, so they stand in front of the straw dummies.
  dojo: [
    { id: "uncle", look: "beard", speed: 24, waits: [3, 8], stops: ["veranda", "board", "city", "edge"] },
    { id: "friend-1", friend: true, speed: 40, waits: [6, 14], stops: ["left", "back"] },
    { id: "friend-2", friend: true, speed: 40, waits: [6, 14], stops: ["middle", "edge"] },
    { id: "friend-3", friend: true, speed: 40, waits: [6, 14], stops: ["right", "back"] },
  ],
  // She sits on her bench and nods off, places/fields/around.js draws her.
  fields: [
    { id: "farmer", look: "grandma", speed: 1, waits: [60, 90], stops: ["bench"] },
    { id: "friend-1", friend: true, speed: 34, waits: [7, 15], stops: ["yard", "beds"] },
    { id: "friend-2", friend: true, speed: 34, waits: [7, 15], stops: ["water", "tea"] },
  ],
  grove: [], // in there everybody is alone
};
/** In a clear night a few more sit around: who, and where. One of them looks up. */
export const STARGAZERS = {
  street: [
    { id: "gazer-1", look: "knitter", at: [118, 282], looksUp: true }, { id: "gazer-2", look: "mechanic", at: [286, 283] }, { id: "gazer-3", look: "cook", at: [70, 270] },
  ],
  market: [
    { id: "gazer-1", look: "duelist", at: [284, 436], looksUp: true }, { id: "gazer-2", look: "cook", at: [180, 380] }, { id: "gazer-3", look: "knitter", at: [352, 436] },
  ],
  dojo: [{ id: "gazer-1", look: "ninja", at: [212, 389], looksUp: true }, { id: "gazer-2", look: "duelist", at: [140, 388] }],
};
/** They come from there and go back there when the weather turns. */
export const HOME = { street: "market_road", market: "street_road", dojo: "steps_down" };
export const STOPS = { street: STREET, market: MARKET, dojo: DOJO, fields: FIELDS, grove: {} };
