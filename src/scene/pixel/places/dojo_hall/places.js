// src/scene/pixel/places/dojo_hall/places.js: where everything in the training hall is. One unit is one pixel of ground.png.
// Every spot has a name, so a button can send somebody there. `at` is where he stands, `tap` the box that hears
// the finger, `out` where he goes when he comes back from there.
// Things with `foot: 0` hang on the wall (`paper_...`) or have no place of their own (`shadow_...`, `lattice_...`, `window_snow`).
export const PLACES = {
  size: [480, 520],
  things: {
    sword_rack: { cut: [192, 97, 58, 45], at: [106, 160], foot: 204 },
    drum: { cut: [0, 97, 45, 50], at: [321, 155], foot: 204 },
    lamp_left: { cut: [19, 148, 16, 30], at: [170, 173], foot: 202 },
    lamp_right: { cut: [36, 148, 16, 30], at: [294, 173], foot: 202 },
    dummy_1: { cut: [46, 97, 27, 47], at: [37, 256], foot: 302 },
    dummy_2: { cut: [74, 97, 27, 47], at: [37, 338], foot: 384 },
    dummy_3: { cut: [102, 97, 27, 47], at: [417, 256], foot: 302 },
    bench: { cut: [53, 148, 65, 29], at: [392, 356], foot: 384 },
    broom: { cut: [0, 148, 18, 45], at: [16, 408], foot: 452 },
    paper_pink: { cut: [0, 0, 60, 96], at: [102, 64], foot: 0 },
    paper_cyan: { cut: [122, 0, 58, 96], at: [320, 64], foot: 0 },
    shadow_umbrella: { cut: [130, 97, 30, 46], at: [0, 0], foot: 0 },
    shadow_umbrella_2: { cut: [161, 97, 30, 46], at: [0, 0], foot: 0 },
    shadow_cat: { cut: [119, 148, 22, 14], at: [0, 0], foot: 0 },
    shadow_cat_2: { cut: [142, 148, 22, 14], at: [0, 0], foot: 0 },
    lattice_pink: { cut: [61, 0, 60, 96], at: [0, 0], foot: 0 },
    lattice_cyan: { cut: [181, 0, 58, 96], at: [0, 0], foot: 0 },
    shoes_student: { cut: [179, 148, 9, 6], at: [194, 489], foot: 494 },
    shoes_duelist: { cut: [189, 148, 9, 6], at: [205, 489], foot: 494 },
    shoes_robot: { cut: [199, 148, 9, 6], at: [194, 498], foot: 503 },
    shoes_mechanic: { cut: [209, 148, 9, 6], at: [205, 498], foot: 503 },
    shoes_cook: { cut: [219, 148, 9, 6], at: [267, 489], foot: 494 },
    shoes_ninja: { cut: [229, 148, 9, 6], at: [278, 489], foot: 494 },
    shoes_cat: { cut: [239, 148, 9, 6], at: [267, 498], foot: 503 },
    shoes_knitter: { cut: [0, 194, 9, 6], at: [278, 498], foot: 503 },
    old_sandals: { cut: [165, 148, 13, 10], at: [275, 508], foot: 517 },
    window_snow: { cut: [0, 201, 108, 57], at: [0, 0], foot: 0 },
  },
  spots: {
    way_out: { zone: [222, 514, 258, 520], at: [240, 517], out: [240, 452], what: "the open door to the yard, the next screen begins there", tap: [214, 505, 262, 519] },
    fight: { at: [240, 252], what: "the near end of the worn place, whoever trains stands here", face: "back", tap: [214, 228, 266, 262] },
    teacher: { at: [240, 214], what: "the far end of the worn place, the teacher stands here", face: "front", tap: [214, 178, 266, 224] },
    watch_1: { at: [118, 228], what: "at the edge on the left, near the rack, one watches from here", face: "front", tap: [104, 188, 132, 230] },
    watch_2: { at: [146, 262], what: "at the edge on the left, closer to us, one watches from here", face: "front", tap: [132, 222, 160, 264] },
    watch_3: { at: [362, 228], what: "at the edge on the right, near the drum, one watches from here", face: "front", tap: [348, 188, 376, 230] },
    watch_4: { at: [334, 262], what: "at the edge on the right, closer to us, one watches from here", face: "front", tap: [320, 222, 348, 264] },
    sword_rack: { at: [135, 217], what: "the rack with six wooden swords, an empty place and a radish", face: "back", tap: [106, 160, 163, 204] },
    drum: { at: [343, 217], what: "the big drum, two sticks lie on it", face: "back", tap: [321, 155, 365, 204] },
    rain_window: { at: [214, 199], what: "under the open window, one looks up into the rain and down on the wet roofs", face: "back", tap: [170, 50, 310, 121] },
    dummy_1: { at: [50, 321], what: "in front of the straw dummy at the back on the left", face: "back", tap: [37, 256, 63, 302] },
    dummy_2: { at: [50, 403], what: "in front of the straw dummy with the plaster on its chest", face: "back", tap: [37, 338, 63, 384] },
    dummy_3: { at: [430, 321], what: "in front of the straw dummy on the right", face: "back", tap: [417, 256, 443, 302] },
    bench: { at: [424, 399], what: "the long low bench with towels, a kettle and two cups", face: "back", tap: [392, 356, 456, 384] },
    shoes: { at: [240, 480], what: "the step at the door, he looks at the shoes: that is how one sees who is in", face: "front", tap: [191, 486, 289, 504] },
  },
  // the middle of both paper lamps
  flames: [[178, 188], [302, 188]],
  steam: [],
  // no water in here, and nobody gets wet
  waters: [],
  brings: () => ({ isDry: true }),
  // the open window: the rain falls only inside this box, right after the ground
  window: [186, 61, 293, 117],
  // `window_snow` is the same box when it snows: draw it there before the flakes. Whatever has no snow on it is the same as in ground.png
  // draw these with the signs: the neon of the street behind the paper, without them it is dim
  papers: ["paper_pink", "paper_cyan"],
  // who goes by outside: a shadow slides through `box` from one side to the other and is drawn only inside it, after the paper, and
  // then `bars` with its left top at the box: the lattice is in front of them. `feet` is the lowest row of each shadow. Both look to the right,
  // `_2` is the other half of a step
  behind_paper: [
    { box: [102, 64, 162, 160], bars: "lattice_pink", feet: { shadow_umbrella: 159, shadow_cat: 139 } },
    { box: [320, 64, 378, 160], bars: "lattice_cyan", feet: { shadow_umbrella: 159, shadow_cat: 139 } },
  ],
  // draw `shoes_...` only for those who are in. `old_sandals` always stand there
  shoes: { student: "shoes_student", duelist: "shoes_duelist", robot: "shoes_robot", mechanic: "shoes_mechanic", cook: "shoes_cook", ninja: "shoes_ninja", cat: "shoes_cat", knitter: "shoes_knitter" },
  // stays empty for those who train
  floor: [150, 205, 330, 440],
  // on the wall, where the board, the lanterns and the plates of a round hang: nothing of the room is in there
  board: [170, 122, 310, 161],
};
