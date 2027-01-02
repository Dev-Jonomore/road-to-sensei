// src/scene/pixel/heroes.js: the eight who can sit on the cushion, and what stage.js has to know about each. Which
// jacket they wear when nobody picks one is in SKINS in outside/people.js, who they are is in shared/skins.js.
import catUrl from "./hero_cat.png";
import cookUrl from "./hero_cook.png";
import duelistUrl from "./hero_duelist.png";
import frontUrl from "./front.png";
import knitterUrl from "./hero_knitter.png";
import mechanicUrl from "./hero_mechanic.png";
import ninjaUrl from "./hero_ninja.png";
import robotUrl from "./hero_robot.png";
import studentUrl from "./hero.png";

/**
 * Every sheet has the seven frames of hero.png, see README.md. All positions are [x, y] in a frame.
 * waist   per frame the row where the body bends when it breathes, null where nothing does
 * steam   where it rises from the bowl in the first frame
 * snore   where the z's start in the fourth
 * swoosh  the angle where the trail of the cut ends, just above the weapon: bulky ones need a larger gap
 * dyed    false: the jacket in the sheet is the jacket, there is no code color in it
 * lights  colors that shine by themselves, so they stay bright when the lamp is out
 * blink   a small light that comes and goes: in which frame, its cells, and the color there when it's off
 */
export const HEROES = {
  student: { url: studentUrl, dyed: false, waist: [107, 107, 105, 101, 82, null, 97], steam: [56, 79], snore: [72, 52], swoosh: -0.34 },
  duelist: { url: duelistUrl, waist: [105, 103, 101, 104, 82, null, 86], steam: [54, 81], snore: [76, 50], swoosh: -0.41 },
  robot: {
    url: robotUrl, waist: [105, 105, 101, 102, 87, null, 92], steam: [56, 79], snore: [72, 52], swoosh: -0.42,
    lights: ["#ffb2d4", "#fc68b2", "#ffd6e6"],
    blink: { at: 3, off: "#4a588e", cells: [[51, 48], [52, 48], [50, 49], [51, 49], [52, 49], [53, 49], [50, 50], [51, 50], [52, 50], [53, 50], [51, 51], [52, 51]] },
  },
  mechanic: {
    url: mechanicUrl, waist: [105, 105, 101, 102, 83, null, 92], steam: [50, 80], snore: [72, 52], swoosh: -0.34,
    lights: ["#ff980e", "#ffce50", "#a0e2fa", "#fafeff"], // the visor and the neon tube
  },
  cook: { url: cookUrl, waist: [106, 106, 102, 101, 86, null, 88], steam: [54, 80], snore: [72, 56], swoosh: -0.52 },
  ninja: { url: ninjaUrl, waist: [103, 106, 101, null, 85, null, 92], steam: [47, 79], snore: [66, 50], swoosh: -0.48 },
  cat: {
    url: catUrl, waist: [106, 106, 106, 107, 87, null, 92], steam: [56, 79], snore: [72, 52], swoosh: -0.37,
    lights: ["#fcd414", "#ecba1a"], // the eyes
  },
  knitter: { url: knitterUrl, waist: [107, 107, 104, 100, 86, null, 88], steam: [54, 81], snore: [72, 56], swoosh: -0.48 },
};

/**
 * front.png: everybody from the front, for a screen that asks who you are. One row in the order of HEROES, each in
 * three steps next to each other: white belt, half way, at the top. Same two code colors, the student's jacket too.
 */
export const FRONT = { url: frontUrl, width: 44, height: 60, steps: 3, foot: 58 };
