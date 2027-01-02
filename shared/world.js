// shared/world.js: the world outside in words. Which places there are, what's in them, and where their ways out lead. The
// page draws them (src/scene/pixel/outside/), and in DMs each place is a card. No rules live here.

const EMPTY = "Ten holes. It all grows back overnight, and nobody asks how.";

/**
 * name: what a place is called. rest: where somebody sits down who comes here from Discord, in cells of its picture.
 * spots: by the same names as in src/scene/pixel/places/, each with
 *   name: on the small sign next to it. says: what you think when you look at it, or { rain, snow, clear }, see saysAt() in weather.js.
 *   card: what it opens, one of "friends", "training", "shop", "lamp". So nothing out here can do more than the menu.
 *   closeUp: what one sees from up close there, only "machine" so far. In DMs it just has something to say.
 *   pulls: true for a bed, where something comes out of the ground. `empty` is what one thinks when nothing is left.
 *   gives: true for somebody one can bring something. What they say to it comes from src/game/farmer.js.
 *   hidden: not on the card in DMs, because you have to get there yourself.
 *   to: [place, spot] where the way leads. inside: "dojo" or "tea_house", a door with work behind it.
 */
export const PLACES = {
  dojo: {
    name: "In front of the dojo",
    rest: [406, 344],
    spots: {
      dojo_door: { name: "Into the dojo", inside: "dojo" },
      name_board: { name: "The name board", card: "friends" },
      sword_rack: { name: "The wooden swords", card: "training" },
      yard: { name: "The training ground", says: "Swept twice a day. Nobody has ever seen by whom." },
      dummy_1: { name: "The left dummy", says: "It has lost every fight so far, and it doesn't seem to mind." },
      dummy_2: { name: "The middle dummy", says: "Somebody drew a face on the back. It looks like your friend." },
      dummy_3: { name: "The right dummy", says: "They say this one once hit back." },
      well: { name: "The well", says: "Deep. You drop a pebble and never hear it land." },
      quiet_rock: { name: "The quiet rock", says: "There's nothing to do here. That's what it's for." },
      bench: { name: "The bench", says: {
        rain: "Wet. You sit down anyway, in your head.", snow: "The snow has the better seat. You let it sit.", clear: "Dry, for once. So that's what it's for.",
      } },
      lookout: { name: "The railing", says: "The whole city is down there, and the last train. It's never really the last one." },
      dark_lamp: { name: "A dark lamp", says: "Nobody has lit this one yet." },
      steps_down: { name: "Down to the street", to: ["street", "dojo_steps"] },
      grove_path: { name: "Into the bamboo", to: ["grove", "way_out"] },
    },
  },
  street: {
    name: "The street",
    rest: [334, 283],
    spots: {
      tea_house: { name: "Into your tea house", inside: "tea_house" },
      neighbour_door: { name: "The tea house next door", card: "friends" },
      ramen_stand: { name: "The ramen stand", says: "It smells like the pot has been on since yesterday. All the seats are taken." },
      drinks_machine: { name: "A drinks machine", closeUp: "machine", says: "Every can has a question mark on it. It hums as if it knew." },
      dojo_steps: { name: "Up to the dojo", to: ["dojo", "steps_down"] },
      market_road: { name: "To the market", to: ["market", "street_road"] },
      field_path: { name: "To the fields", to: ["fields", "street_path"] },
      dark_lamp: { name: "A dark lamp", says: "Nobody has lit this one yet." },
      dark_path: { name: "The dark path", says: "There's nothing but dark in there. And frogs." },
    },
  },
  market: {
    name: "The market",
    rest: [316, 420],
    spots: {
      street_road: { name: "Back to the street", to: ["street", "market_road"] },
      tea_leaves: { name: "The tea merchant", card: "shop" },
      pottery: { name: "Cups and bowls", card: "shop" },
      station_steps: { name: "The station", says: "The platform is closed. The last train doesn't stop here tonight." },
      dark_lamp: { name: "A dark lamp", says: "Nobody has lit this one yet." },
      this_and_that: { name: "This and that", says: "One of everything. She's still putting price tags on it, so come back another day." },
      we_buy: { name: "We buy", says: "They buy whatever you find. You haven't found anything yet." },
      exchange: { name: "The exchange", says: "The fuse isn't burning, so nobody is trading. It opens soon." },
      quest_board: { name: "The quest board", says: "Every note asks for a belt, and none of them is for tonight." },
      signpost: { name: "The signpost", says: "You turn it around. Now it's right. Or it was before." },
      arcade_door: { name: "The arcade", says: "Closed. Something in there is still beeping." },
      square: { name: "The square", says: "Empty, until there's something to celebrate." },
      dumplings: { name: "The dumpling cart", says: "Three on a stick. He says they need a little longer, and he has said so all night." },
      vegetables: { name: "Vegetables", says: "The radish at the back is bigger than your cat." },
      umbrellas: { name: "Umbrellas", says: {
        rain: "You're already wet, so it isn't urgent.", snow: "White on top, all of them. Nobody has told them it isn't rain.", clear: "Not a cloud. They hang there and hope.",
      } },
      wagon: { name: "The hand cart", says: "For people who can't decide what to leave at home." },
      water_bench: { name: "The bench by the water", says: "The whole city, upside down." },
      oil_boat: { name: "Lamp oil and sardines", card: "lamp" },
    },
  },
  fields: {
    name: "The fields",
    rest: [116, 280],
    spots: {
      street_path: { name: "Back to the street", to: ["street", "field_path"] },
      moon_fields: { name: "The flooded fields", says: "One moon up there, and six down here. You count again. Still six." },
      bed_1: { name: "The first bed", pulls: true, empty: EMPTY, says: "Ten rows of green. Carrots, mostly." },
      bed_2: { name: "The second bed", pulls: true, empty: EMPTY, says: "Something down there is holding on to something." },
      bed_3: { name: "The third bed", pulls: true, empty: EMPTY, says: "One of these has broader leaves. It hopes you won't notice." },
      scarecrow: { name: "The scarecrow", says: "Nice jacket." },
      stall: { name: "The stall", says: "Nobody's here, only a tin box. Everybody pays. Nobody knows why." },
      persimmon_tree: { name: "The persimmon tree", says: "The ones at the top are for the crows. That was agreed on long ago." },
      hut: { name: "The farmer's hut", says: "The light is on, so somebody's home. She's outside, asleep." },
      farmer: { name: "The farmer", gives: true, says: "Asleep. Ten carrots would wake her up." },
      stove: { name: "The kettle", says: "It's almost boiling. It has been almost boiling for a while." },
      wheelbarrow: { name: "The wheelbarrow", says: "It squeaks. That's how she knows where it is." },
      dog: { name: "The dog", says: "It guards the house. From in here, with its eyes shut." },
      tea: { name: "The tea", says: "Combed every morning. Better than you." },
      press_path: { name: "To the oil press", says: "Too dark to go on. It smells of sesame up there." },
    },
  },
  // Another maze every week, see src/scene/pixel/places/grove/. Not every one of these is in there every week.
  grove: {
    name: "The bamboo",
    rest: [448, 350],
    spots: {
      way_out: { name: "Back to the yard", to: ["dojo", "grove_path"] },
      way_home: { name: "A gap in the bamboo", hidden: true, to: ["dojo", "grove_path"] },
      hot_spring: { name: "The hot spring", hidden: true, says: "They make room for you. Nobody says a word." },
      flat_rock: { name: "The flat rock", hidden: true, says: "Whoever makes it here leaves something for the next one." },
      towels: { name: "The towels", hidden: true, says: "Folded. You'd like to know who does that. So would the monkeys." },
      drinks_machine: { name: "A drinks machine", closeUp: "machine", says: "In the middle of the bamboo. It's plugged in, and you don't want to know where." },
      signpost: { name: "A signpost", says: "It points straight into the bamboo. It's very sure about that." },
      sleeping_cat: { name: "A cat", says: "Asleep. It isn't lost, it lives in the moment." },
      frog: { name: "A frog", says: "It was here first. Now it isn't." },
      one_sandal: { name: "One sandal", says: "Somebody hopped home." },
      other_sandal: { name: "Another sandal", says: "It's not the same size." },
      radish: { name: "A radish", says: "It grows in the middle of the path. It isn't in your way, you're in its." },
      dead_lantern: { name: "A paper lantern", says: "It has gone out. Somebody was in a hurry." },
      mushrooms: { name: "Mushrooms", says: "You leave them alone. They look like they'd say the same." },
      lost_umbrella: { name: "An umbrella", says: "In here it hardly rains, so here it was forgotten." },
      kite: { name: "A kite", says: "There's no sky anywhere near." },
      ball: { name: "A red ball", says: "It rolled in here by itself. It says." },
    },
  },
};

/** What grows in the beds, and its picture on his head. */
export const GROWS = { carrot: "carrot", radish: "big_radish" };

const PULLED = {
  carrot: [
    "Orange. It had other plans.", "It let go first. You're the one sitting.", "Up on your head with it. Better not nod.",
    "Crooked. The row it grew in was straight.", "It held on longer than most.", "You said sorry. It didn't say anything.",
  ],
  radish: ["That's no carrot. It's just as surprised.", "White, heavy, and on your head now."],
  mole: ["Somebody had the other end. It was his first.", "He looked at you. You let him have it."],
  nothing: ["It didn't feel like it. Ask again later."],
};
/** What he thinks of it. what: "carrot", "radish", "mole" or null. left: how many are left in there, so it isn't the same line every time */
export const saysPulled = (what, left) => {
  const lines = PULLED[what] ?? PULLED.nothing;
  return lines[left % lines.length];
};

/** What friends put on the head of whoever sits out there, by the names of their pictures in src/scene/pixel/outside/people.js. */
export const ON_HEADS = {
  radish: "a radish", bowl: "a soup bowl", towel: "a towel", tangerine: "a tangerine", leaf: "a leaf", sardine: "a sardine", cat: "the cat",
};

export const FIRST_PLACE = "dojo"; // where he comes out

export const SIZE = [480, 520]; // of every place, in cells

/** True for { place, x, y }, somewhere outside. */
export const isOutside = (at) => Object.hasOwn(PLACES, at?.place ?? "")
  && [at.x, at.y].every((n, i) => Number.isInteger(n) && n >= 0 && n < SIZE[i]);

/** The number of a week, from Monday to Monday in UTC. The bamboo is another one every week. */
export const weekOf = (now) => Math.floor((now - Date.UTC(2026, 11, 28)) / 604_800_000) + 1;

/** Where somebody sits who came here without walking. */
export const restIn = (place) => ({ place, x: PLACES[place].rest[0], y: PLACES[place].rest[1] });

/**
 * The song that plays out there. Everybody hears the same one, but at first it's only a flute, and every belt brings
 * somebody who plays along. The recordings are in src/music/, a whole one for every line-up.
 */
export const THEME = {
  id: "leave-the-light-on",
  name: "Leave the Light On",
  band: [
    { belt: "white", who: "a flute, all by itself" },
    { belt: "yellow", who: "a koto" },
    { belt: "orange", who: "a bass" },
    { belt: "green", who: "drums" },
    { belt: "blue", who: "a shamisen" },
    { belt: "purple", who: "a synth as warm as lit windows" },
    { belt: "brown", who: "the big drums up the hill" },
    { belt: "black", who: "glass bells, and the city itself" },
    { belt: "sensei", who: "a second flute. Now it's everybody" },
  ],
};

/** Who's in the band by now, as the last one that joined. @param summary from rules.describe() */
export const bandOf = ({ belt, rank, maxed }) => (maxed || rank.id === "sensei" ? "sensei" : belt);
