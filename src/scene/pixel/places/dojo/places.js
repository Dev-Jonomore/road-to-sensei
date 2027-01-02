// src/scene/pixel/places/dojo/places.js: where everything in front of the dojo is. One unit is one pixel of ground.png.
// Every spot has a name, so a button can send somebody there. `at` is where he stands, `tap` the box that hears
// the finger, `out` where he goes when he comes back from there.
export const PLACES = {
  size: [480, 520],
  things: {
    dummy_1: { cut: [18, 124, 26, 45], at: [112, 248], foot: 292 },
    dummy_2: { cut: [45, 124, 26, 45], at: [165, 248], foot: 292 },
    dummy_3: { cut: [72, 124, 26, 45], at: [218, 248], foot: 292 },
    sword_rack: { cut: [99, 124, 52, 44], at: [317, 163], foot: 206 },
    well: { cut: [195, 0, 57, 61], at: [352, 208], foot: 268 },
    maple: { cut: [0, 0, 89, 123], at: [391, 216], foot: 338 },
    bench: { cut: [246, 176, 47, 18], at: [299, 373], foot: 390 },
    railing: { cut: [0, 176, 188, 26], at: [292, 377], foot: 402 },
    lamp_left: { cut: [253, 0, 17, 51], at: [224, 353], foot: 403 },
    lamp_right: { cut: [271, 0, 17, 51], at: [270, 353], foot: 403 },
    lamp_dark: { cut: [0, 124, 17, 51], at: [54, 279], foot: 329 },
    pines: { cut: [90, 0, 30, 116], at: [274, 404], foot: 519 },
    bamboo_1: { cut: [121, 0, 22, 85], at: [-1, 298], foot: 382 },
    bamboo_2: { cut: [144, 0, 24, 85], at: [15, 301], foot: 385 },
    bamboo_3: { cut: [169, 0, 25, 85], at: [35, 299], foot: 383 },
    step_cat: { cut: [0, 203, 13, 17], at: [0, 0], foot: 0 },
    dummy_cut: { cut: [189, 176, 56, 26], at: [0, 0], foot: 0 },
    train: { cut: [14, 203, 55, 5], at: [0, 0], foot: 0 },
  },
  spots: {
    dojo_door: {
      zone: [246, 180, 264, 188],
      at: [255, 186],
      out: [255, 216],
      what: "the door of the dojo, it stands open and it is warm inside, the next screen begins there",
      tap: [236, 124, 274, 197],
    },
    name_board: {
      at: [203, 207],
      what: "the board with twelve empty name plates, everybody who trains here hangs there",
      face: "back",
      tap: [170, 120, 235, 147],
    },
    sword_rack: { at: [343, 218], what: "the rack with five wooden practice swords", face: "back", tap: [317, 163, 368, 206] },
    yard: { at: [255, 345], what: "the middle of the training ground, people train here", face: "front", tap: [226, 322, 284, 368] },
    dummy_1: { at: [124, 311], what: "in front of the left straw dummy, he looks at its board", face: "back", tap: [112, 248, 137, 292] },
    dummy_2: { at: [177, 311], what: "in front of the middle straw dummy, he looks at its board", face: "back", tap: [165, 248, 190, 292] },
    dummy_3: { at: [230, 311], what: "in front of the right straw dummy, he looks at its board", face: "back", tap: [218, 248, 243, 292] },
    well: { at: [380, 280], what: "the old well, he looks into it", face: "back", tap: [352, 208, 408, 268] },
    quiet_rock: {
      at: [406, 344],
      what: "the flat top of the rock under the maple, here one sits in the rain and is quiet",
      face: "front",
      tap: [375, 333, 437, 362],
    },
    bench: { at: [322, 382], what: "the bench at the railing, one sits with the back to us", face: "back", tap: [299, 373, 345, 390] },
    lookout: { at: [378, 392], what: "the railing over the city, he looks down at the lights and the last train", face: "front", tap: [352, 376, 431, 402] },
    steps_down: {
      zone: [244, 515, 265, 520],
      at: [255, 517],
      out: [255, 482],
      what: "down the long stone steps to the street, the next screen begins there",
      tap: [238, 404, 271, 519],
    },
    dark_lamp: { at: [74, 340], what: "the lamp nobody has lit yet, he shrugs", face: "front", tap: [54, 279, 70, 329] },
    grove_path: {
      zone: [0, 324, 5, 372],
      at: [2, 350],
      out: [36, 350],
      what: "the path into the bamboo, where the light ends, the next screen begins there",
      tap: [0, 328, 40, 372],
    },
  },
  // the middle of every lit lantern
  flames: [[235, 368], [275, 368]],
  steam: [],
  // the pond: rows of it may sway by one cell
  water: [447, 361, 479, 381],
  // the middle of the dark
  dark: [24, 350],
  // where the cat sits, on its cushion on the veranda
  step_cat: [300, 175],
  // a dummy cut through: draw things.dummy_cut in place of things.dummy_1 to dummy_3, its left top at the feet of that dummy (spot x, foot) plus offset, same foot line
  dummy_cut: { offset: [-10, -22], stands_for: ["dummy_1", "dummy_2", "dummy_3"] },
  // the last train: things.train rolls from x = enter to x = leave with its top at y, right after the ground and drawn only inside clip; the pines cover where it goes
  track: { y: 459, enter: 480, leave: 222, clip: [276, 452, 480, 466] },
  // the sand between the dummies and the front edge that stays empty for people who train
  yard: [112, 304, 342, 374],
};
