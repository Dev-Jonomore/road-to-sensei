// src/scene/pixel/places/fields/places.js: where everything in the fields is. One unit is one pixel of ground.png.
// Every spot has a name, so a button can send somebody there. `at` is where he stands, `tap` the box that hears
// the finger, `out` where he goes when he comes back from there.
// Things with `foot: 0` have no place of their own: they move, see alive.js.
import { createAlive } from "./alive.js";

export const PLACES = {
  size: [480, 520],
  things: {
    persimmon: { cut: [0, 0, 85, 74], at: [18, 87], foot: 160 },
    stall: { cut: [86, 0, 72, 66], at: [133, 80], foot: 145 },
    bridge: { cut: [159, 0, 91, 51], at: [197, 0], foot: 90 },
    train: { cut: [0, 75, 186, 44], at: [0, 0], foot: 0 },
    scarecrow: { cut: [187, 75, 45, 41], at: [0, 0], foot: 0 },
    stove_1: { cut: [233, 75, 23, 39], at: [318, 142], foot: 180 },
    stove_2: { cut: [0, 120, 23, 39], at: [0, 0], foot: 0 },
    wheelbarrow: { cut: [24, 120, 58, 36], at: [292, 136], foot: 171 },
    crates: { cut: [83, 120, 33, 36], at: [450, 141], foot: 176 },
    straw: { cut: [117, 120, 19, 36], at: [276, 125], foot: 160 },
    farmer_wakes: { cut: [137, 120, 16, 30], at: [0, 0], foot: 0 },
    farmer_sleeps: { cut: [154, 120, 17, 30], at: [0, 0], foot: 0 },
    farmer_nods: { cut: [172, 120, 17, 30], at: [0, 0], foot: 0 },
    farmer_deep: { cut: [190, 120, 17, 28], at: [0, 0], foot: 0 },
    radish_up: { cut: [208, 120, 11, 24], at: [0, 0], foot: 0 },
    bench: { cut: [0, 160, 44, 21], at: [342, 157], foot: 177 },
    reeds: { cut: [45, 160, 63, 21], at: [8, 498], foot: 518 },
    head_left: { cut: [109, 160, 28, 21], at: [0, 0], foot: 0 },
    head_front: { cut: [138, 160, 28, 21], at: [0, 0], foot: 0 },
    head_right: { cut: [167, 160, 28, 21], at: [0, 0], foot: 0 },
    leaves_radish: { cut: [196, 160, 19, 17], at: [0, 0], foot: 0 },
    dog_wakes: { cut: [216, 160, 26, 17], at: [0, 0], foot: 0 },
    dog_wags: { cut: [0, 182, 27, 17], at: [0, 0], foot: 0 },
    leaves_1: { cut: [28, 182, 13, 16], at: [0, 0], foot: 0 },
    leaves_2: { cut: [42, 182, 14, 16], at: [0, 0], foot: 0 },
    carrot_up: { cut: [57, 182, 7, 15], at: [0, 0], foot: 0 },
    crow_lands: { cut: [65, 182, 28, 14], at: [0, 0], foot: 0 },
    frog_leaps: { cut: [94, 182, 19, 14], at: [0, 0], foot: 0 },
    dog_sleeps: { cut: [114, 182, 28, 14], at: [0, 0], foot: 0 },
    crow_left: { cut: [143, 182, 17, 13], at: [0, 0], foot: 0 },
    crow_right: { cut: [161, 182, 17, 13], at: [0, 0], foot: 0 },
    mole_side: { cut: [179, 182, 18, 13], at: [0, 0], foot: 0 },
    mole_back: { cut: [198, 182, 17, 13], at: [0, 0], foot: 0 },
    frog: { cut: [216, 182, 14, 11], at: [0, 0], foot: 0 },
    crow_sleeps: { cut: [231, 182, 17, 10], at: [0, 0], foot: 0 },
  },
  spots: {
    street_path: {
      zone: [214, 40, 275, 58],
      at: [244, 56],
      out: [244, 104],
      what: "under the railway and back to the street with the tea houses, the last screen ends there",
      tap: [200, 30, 290, 88],
    },
    stall: { at: [168, 153], what: "the stall with nobody at it, vegetables and a tin box for the coins", face: "back", tap: [133, 80, 205, 146] },
    persimmon_tree: { at: [76, 171], what: "a bare tree full of persimmons", face: "back", tap: [18, 87, 102, 160] },
    moon_fields: { at: [116, 280], what: "between the flooded fields, in each of them swims a moon", face: "front", tap: [106, 192, 194, 250] },
    scarecrow: { at: [258, 232], what: "the scarecrow, it wears his jacket", face: "side", tap: [262, 170, 307, 227] },
    bed_1: { at: [343, 252], row: [[276, 252], [410, 252]], what: "ten carrots, one of them is a radish", face: "back", tap: [290, 229, 397, 248] },
    bed_2: { at: [343, 302], row: [[276, 302], [410, 302]], what: "ten carrots, one of them is a radish", face: "back", tap: [290, 276, 397, 298] },
    bed_3: { at: [343, 354], row: [[276, 354], [410, 354]], what: "ten carrots, one of them is a radish", face: "back", tap: [290, 326, 397, 349] },
    wheelbarrow: { at: [303, 178], what: "a wheelbarrow with straw and radishes", face: "back", tap: [292, 136, 350, 172] },
    stove: { at: [330, 188], what: "the kettle on the stove in front of the hut", face: "back", tap: [318, 142, 341, 180] },
    hut: { at: [402, 170], what: "the door of the farmer's hut, she sits beside it", face: "back", tap: [350, 68, 466, 142] },
    farmer: { at: [388, 189], what: "the old farmer on her bench", face: "side", tap: [353, 146, 376, 182] },
    dog: { at: [389, 199], what: "a dog, asleep until somebody comes", face: "side", tap: [401, 180, 431, 198] },
    tea: { at: [330, 383], what: "long round hedges of tea, up the slope", face: "front", tap: [290, 404, 470, 500] },
    press_path: {
      zone: [475, 262, 480, 312],
      at: [477, 290],
      out: [446, 318],
      what: "the way up through the tea, for the oil press, for later",
      tap: [462, 268, 480, 312],
    },
  },
  // the middle of every lit lantern: there is none out here. `lamps` are the window and the fire, [x, y, how far]
  flames: [],
  lamps: [[432, 134, 46], [330, 170, 26]],
  steam: [[331, 146]],
  // `paddies`: the box of every flooded field. What has one of `water_colors` in there is water
  waters: [],
  paddies: [[0, 196, 64, 270], [98, 182, 200, 259], [0, 300, 98, 379], [133, 287, 210, 362], [109, 388, 214, 470], [0, 413, 83, 485]],
  water_colors: ["#0d2668", "#081c50", "#05133c"],
  // the middle of the moon, and the row the train's wheels stand on
  moon: [255, 11],
  rails: 37,
  // `beds`: where the first of ten carrots grows, how far it is to the next, and the line he stands on
  beds: {
    bed_1: { from: [298, 242], step: 10, stand: 252 },
    bed_2: { from: [298, 292], step: 10, stand: 302 },
    bed_3: { from: [298, 343], step: 10, stand: 354 },
  },
  // feet: the scarecrow's, the dog's, and the farmer's on her bench. Her third number brings what she wants closer to her head
  scarecrow: [284, 229],
  dog: [416, 197],
  farmer: [364, 180, -12],
  // `from` where each sits, `to` where it jumps in
  frogs: [
    { from: [94, 218], to: [124, 224] },
    { from: [127, 320], to: [160, 326] },
    { from: [101, 342], to: [66, 346] },
    { from: [107, 442], to: [146, 438] },
  ],
  brings: createAlive,
};
