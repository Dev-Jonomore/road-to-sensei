// src/scene/pixel/places/street/places.js: where everything on the street is. One unit is one pixel of ground.png.
// Every spot has a name, so a button can send somebody there. `at` is where he stands, `tap` the box that hears
// the finger, `out` where he goes when he comes back from there.
export const PLACES = {
  size: [480, 520],
  things: {
    sign_tea: { cut: [0, 0, 25, 17], at: [156, 180], foot: 0 },
    sign_ramen: { cut: [26, 0, 40, 17], at: [285, 179], foot: 0 },
    sign_music: { cut: [67, 0, 17, 25], at: [370, 204], foot: 0 },
    sign_bath: { cut: [85, 0, 17, 17], at: [293, 356], foot: 0 },
    rail_left: { cut: [103, 0, 7, 50], at: [186, 280], foot: 329 },
    rail_right: { cut: [111, 0, 9, 50], at: [240, 280], foot: 329 },
    lamp_bridge: { cut: [121, 0, 18, 50], at: [251, 289], foot: 338 },
    lamp_fork: { cut: [140, 0, 17, 51], at: [256, 396], foot: 446 },
    lamp_dark: { cut: [158, 0, 14, 46], at: [132, 355], foot: 400 },
    fence: { cut: [0, 52, 70, 19], at: [126, 424], foot: 441 },
    lamp_left: { cut: [71, 52, 9, 44], at: [157, 61], foot: 102 },
    light_left: { cut: [81, 52, 9, 20], at: [166, 61], foot: 102 },
    lamp_right: { cut: [91, 52, 11, 44], at: [337, 61], foot: 102 },
    light_right: { cut: [103, 52, 8, 20], at: [329, 61], foot: 102 },
    curtain: { cut: [112, 52, 33, 19], at: [151, 194], foot: 239 },
    sitter: { cut: [146, 52, 23, 35], at: [0, 0], foot: 0 },
    step_cat: { cut: [170, 52, 13, 17], at: [0, 0], foot: 0 },
    wall_cat: { cut: [0, 97, 20, 12], at: [0, 0], foot: 0 },
    umbrella: { cut: [21, 97, 29, 12], at: [0, 0], foot: 0 },
    // The friend's curtain is drawn in code cyan (0, 255 / 190 / 130), like a jacket: dye it in the colour of the friend.
    curtain_2: { cut: [51, 97, 32, 18], at: [36, 195], foot: 239 },
    lantern_pole: { cut: [84, 97, 13, 107], at: [386, 184], foot: 290 },
    lanterns: { cut: [98, 97, 83, 27], at: [395, 182], foot: 292 },
    signpost: { cut: [0, 205, 42, 40], at: [424, 251], foot: 290 },
    drinks_machine: { cut: [0, 246, 30, 54], at: [82, 190], foot: 243 },
  },
  spots: {
    tea_house: {
      zone: [155, 223, 180, 231],
      at: [166, 230],
      out: [166, 258],
      what: "the door of the tea room, leads to /tools/tea/",
      tap: [155, 194, 180, 242],
    },
    neighbour_door: {
      zone: [40, 223, 65, 231],
      at: [52, 230],
      out: [52, 258],
      what: "the door of the tea house next to ours, a friend's shop",
      tap: [38, 194, 66, 242],
    },
    ramen_stand: { at: [290, 251], what: "the open stand, he looks at the pots", face: "back", tap: [277, 178, 338, 244] },
    drinks_machine: { at: [97, 250], what: "the drinks machine between the two tea houses, nobody knows what is in the cans", face: "back", tap: [83, 191, 111, 245] },
    bridge: { at: [216, 308], what: "the middle of the bridge over the canal", face: "front", tap: [194, 294, 238, 326] },
    dojo_steps: {
      zone: [244, 92, 266, 100],
      at: [255, 97],
      out: [255, 126],
      what: "up the stone steps, the front of the dojo begins there",
      tap: [198, 0, 312, 112],
    },
    market_road: {
      zone: [475, 240, 480, 292],
      at: [477, 265],
      out: [448, 265],
      what: "the street on to the market, the next screen begins there",
      tap: [466, 240, 480, 292],
    },
    field_path: {
      zone: [214, 515, 274, 520],
      at: [244, 517],
      out: [240, 486],
      what: "the path on to the fields, the next screen begins there",
      tap: [220, 504, 270, 520],
    },
    dark_lamp: { at: [150, 412], what: "the lamp nobody has lit yet, he shrugs", face: "front", tap: [128, 354, 148, 402] },
    dark_path: { zone: [0, 408, 5, 446], at: [3, 429], out: [34, 427], what: "the path into the dark, for later", tap: [0, 410, 16, 444] },
  },
  // `box` is the hole in the wall, `opening` where feet are in the door, `line` where its halves stand on the ground.
  // With `shadow` somebody passes behind the paper now and then.
  // `curtain` hangs in front of the whole door when the shop is closed. Of the thing only the first `rod` rows are drawn, the rod.
  // `loops` are cells in it that still have the color of the cloth. `tones` are light, middle and dark, or where they are in the thing.
  doors: {
    tea_house: { box: [155, 199, 24, 35], line: 234, opening: [150, 229, 182, 239], shadow: true, curtain: { thing: "curtain", rod: 4, loops: [8, 24], tones: ["#cf2f5c", "#ab1446", "#7d0f3a"] } },
    neighbour_door: { box: [41, 199, 22, 35], line: 234, opening: [36, 229, 68, 239], curtain: { thing: "curtain_2", rod: 3, tones: [[7, 8], [5, 8], [3, 8]] } },
  },
  bridge: [201, 282, 231, 330],
  water: [0, 299, 480, 315],
  gap: [186, 249],
  steam: [[289, 210], [305, 210], [320, 208]],
  flames: [[261, 305], [266, 411], [170, 74], [334, 74], [328, 203], [406, 200], [422, 201], [437, 200], [453, 197], [468, 194]],
  dark: [138, 400],
  stool: [307, 243],
  step_cat: [177, 238],
  wall_cat: [356, 290],
};
