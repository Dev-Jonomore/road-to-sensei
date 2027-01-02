// src/scene/pixel/kata/standIns.js: figures and a room for the dojo, drawn by code, until there are painted ones. See README.md:
// every picture that's painted takes the place of its stand-in by itself, and once all are there this file can go.
import { FRAME as SMALL, layer, loadPeople } from "../outside/people.js";
import { FRAME, FRAMES, RISING } from "./figures.js";

const INK = "#150d1f";
const WOOD = ["#e2ad68", "#b97f3f"];

/** Where the sword is in each frame: the hands, and the tip, counted from the middle between the feet. Seen from behind. */
const SWORDS = {
  ready: [[6, -19], [15, -41]],
  L: [[-7, -19], [-29, -22]],
  U: [[3, -27], [5, -51]],
  R: [[7, -19], [29, -22]],
  D: [[8, -14], [20, 1]],
  stumble: [[12, -5], [31, -1]],
  bow: [[9, -13], [16, -2]],
};

/** A line of whole cells, `width` of them thick. */
function rod(c, [x0, y0], [x1, y1], width, color) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  c.fillStyle = color;
  for (let i = 0; i <= steps; i += 1) {
    const at = [x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps];
    c.fillRect(Math.round(at[0] - (width - 1) / 2), Math.round(at[1] - (width - 1) / 2), width, width);
  }
}

function drawSword(c, frame, flip = 1) {
  const [hands, tip] = SWORDS[frame].map(([x, y]) => [x * flip, y]);
  rod(c, hands, tip, 4, INK);
  rod(c, hands, tip, 2, WOOD[0]);
  const grip = [hands[0] + (tip[0] - hands[0]) * 0.25, hands[1] + (tip[1] - hands[1]) * 0.25];
  rod(c, hands, grip, 2, WOOD[1]);
}

/** One of the eight from behind, as he walks around outside, with a wooden sword. The same frames as a painted sheet. */
export async function paintMe(skin, belt) {
  const { right: small } = (await loadPeople()).person({ look: skin, belt });
  const sheet = layer(FRAME.width * FRAMES.length, FRAME.height);
  const c = sheet.getContext("2d");
  const WAIST = 29; // the row of the small one where he bends
  FRAMES.forEach((frame, i) => {
    c.setTransform(1, 0, 0, 1, i * FRAME.width + FRAME.middle, FRAME.foot);
    const isBehindHim = frame === "U" || frame === "ready";
    if (isBehindHim) drawSword(c, frame);
    const look = { L: 5, R: 4, stumble: 4 }[frame] ?? 3;
    const [lean, sinks] = { L: [-3, 1], R: [3, 1], D: [0, 2], stumble: [4, 3], bow: [0, 6] }[frame] ?? [0, 0];
    const part = (from, to, dx, dy) => c.drawImage(
      small, look * SMALL.width, from, SMALL.width, to - from, dx - SMALL.middle, from - SMALL.foot + dy, SMALL.width, to - from,
    );
    part(WAIST, SMALL.height, 0, 0);
    part(0, WAIST, lean, sinks);
    if (!isBehindHim) drawSword(c, frame);
  });
  return sheet;
}

// The teacher: a training uniform with nobody in it. The left half, the right one is the same.
const UNIFORM = [
  "........oooo", ".......owwnn", ".....oowwwnn", "....owwwwwwn", "...owwwwwwww", "..owwwwwwwww", "..owwwswwwww", ".owwwwswwwww",
  ".owwwsoswwww", ".owwwsoswwww", "owwwso.oswww", "owwwso.oswww", "owwsso.okbbb", "oddso..obbbb", ".ooo...oswbb", ".......owwwb",
  "......owwwsb", "......owwwsw", "......oswwss", ".......ooooo", "........owws", ".......owwws", ".......owwso", ".......owwso",
  "......owwwso", "......owwso.", "......oddso.", ".......ooo..",
];
const CLOTH = { o: INK, w: "#f2ecdf", s: "#c3b6b8", d: "#8d7f97", n: "#2c1b3a", b: "#2a2640", k: "#4d4870" };
const LAPEL = [[13, 2], [12, 3], [12, 4], [11, 5], [11, 6], [10, 7], [10, 8], [10, 9], [9, 10], [9, 11]]; // crossed over, so one side is on top

function paintUniform() {
  const canvas = layer(24, UNIFORM.length);
  const c = canvas.getContext("2d");
  UNIFORM.forEach((half, y) => [...half, ...[...half].reverse()].forEach((cell, x) => {
    if (cell === ".") return;
    c.fillStyle = CLOTH[cell];
    c.fillRect(x, y, 1, 1);
  }));
  c.fillStyle = CLOTH.s;
  LAPEL.forEach(([x, y]) => c.fillRect(x, y, 1, 1));
  return canvas;
}

/** Where it lies when nobody trains: folded, and the belt around it. */
function drawFolded(c) {
  const box = (x, y, width, height, color) => { c.fillStyle = color; c.fillRect(x, y, width, height); };
  box(-10, -9, 20, 9, INK);
  box(-9, -8, 18, 7, CLOTH.w);
  box(-9, -5, 18, 1, CLOTH.s);
  box(-9, -2, 18, 1, CLOTH.d);
  box(-3, -8, 6, 7, CLOTH.b);
  box(-2, -7, 3, 1, CLOTH.k);
}

export function paintTeacher() {
  const cloth = paintUniform();
  const names = [...FRAMES, ...RISING];
  const sheet = layer(FRAME.width * names.length, FRAME.height);
  const c = sheet.getContext("2d");
  names.forEach((frame, i) => {
    c.setTransform(1, 0, 0, 1, i * FRAME.width + FRAME.middle, FRAME.foot);
    if (frame === "folded") drawFolded(c);
    else if (frame === "stirs") {
      drawFolded(c);
      c.drawImage(cloth, 0, 0, 24, 8, -12, -15, 24, 8);
    } else if (frame === "rises") {
      c.drawImage(cloth, 0, 0, 24, 19, -12, -19, 24, 19);
    } else {
      const [lean, sinks] = { L: [-3, 0], R: [3, 0], D: [0, 2], stumble: [-3, 2], bow: [0, 5] }[frame] ?? [0, 0];
      c.drawImage(cloth, 0, 19, 24, 9, -12, -11, 24, 9);
      c.drawImage(cloth, 0, 0, 24, 20, -12 + lean, -30 + sinks, 24, 20);
      if (frame === "ready") drawSword(c, frame, -1); // it faces you, so it's the other way around. The cuts are where you see them
      else drawSword(c, frame);
    }
  });
  return sheet;
}

// ---- the room ------------------------------------------------------------------

const LIGHT = { wall: ["#5b3a4a", "#4a2e40", "#372236"], floor: ["#8a5a3c", "#6f4632", "#4d3029"], mat: ["#6f8a6a", "#587058", "#3f5148"] };
const pattern = (x, y) => [0.125, 0.625, 0.875, 0.375][(((y % 2) + 2) % 2) * 2 + (((x % 2) + 2) % 2)];

/** A broom of twigs that leans to the right, 16 x 36. */
export function paintBroom() {
  const canvas = layer(16, 36);
  const c = canvas.getContext("2d");
  const dot = (x, y, wide, color) => { c.fillStyle = color; c.fillRect(Math.round(x), y, wide, 1); };
  for (let y = 0; y < 22; y += 1) {
    dot(12 - y * 0.25, y, 4, "#150d1f");
    dot(13 - y * 0.25, y, 2, y % 7 === 6 ? "#8a5a34" : "#c08a52");
  }
  for (let y = 22; y < 36; y += 1) {
    const half = 2 + (y - 22) * 0.34, middle = 8 - (y - 22) * 0.12;
    dot(middle - half - 1, y, Math.round(half * 2) + 2, "#150d1f");
    dot(middle - half, y, Math.round(half * 2), y < 25 ? "#a8432f" : "#b98a4a");
    for (let n = -half; y > 25 && n < half; n += 2) dot(middle + n, y, 1, "#7f5a30");
  }
  return canvas;
}

/**
 * A wall with paper windows, a wooden floor and a mat. Painted for the size of the screen, since it goes on to both sides.
 * @param left, top where the picture begins, counted from the middle of the edge where the wall meets the floor
 */
export function paintRoom({ left, top, width, height }) {
  const canvas = layer(width, height);
  const c = canvas.getContext("2d");
  c.setTransform(1, 0, 0, 1, -left, -top);
  const box = (x, y, wide, tall, color) => { c.fillStyle = color; c.fillRect(x, y, wide, tall); };
  const right = left + width;
  const bottom = top + height;
  /** Darker further away from the middle, in three steps with a pattern in between. */
  const shade = (colors, x, y, reach) => colors[Math.max(0, Math.min(2, Math.floor((Math.hypot(x, (y - 30) * 1.3) / reach) * 2 + pattern(x, y) - 0.3)))];

  for (let y = top; y < 0; y += 1) for (let x = left; x < right; x += 1) box(x, y, 1, 1, shade(LIGHT.wall, x, y, 120));
  // Plaster in the middle, where the board hangs. Further out there are paper windows between posts, and behind them it's night.
  const PANES = ["#7b5757", "#694a52", "#553c4b"];
  for (let side = -1; side <= 1; side += 2) {
    for (let bay = 0; 76 + bay * 62 < Math.max(-left, right); bay += 1) {
      const x = side < 0 ? -76 - (bay + 1) * 62 : 76 + bay * 62;
      for (let pane = 0; pane < 4; pane += 1) {
        for (let row = 0; row < 4; row += 1) {
          const n = (pane * 7 + row * 5 + bay * 3 + (side > 0 ? 4 : 0)) % 13;
          box(x + 6 + pane * 13, -82 + row * 15, 12, 14, n === 0 ? "#8a4f83" : n === 5 ? "#3f6a8c" : PANES[Math.min(2, bay)]);
          box(x + 6 + pane * 13, -82 + row * 15, 12, 1, "rgba(255, 220, 200, 0.16)");
        }
      }
    }
    for (let x = 76; x < Math.max(-left, right); x += 62) {
      box(side * x - 3, top, 6, -top, "#24131f");
      box(side * x - 3, top, 1, -top, x === 76 ? "#8a5536" : "#54313a");
    }
  }
  box(left, -90, width, 6, "#24131f");
  box(left, -90, width, 1, "#6b4036");
  box(left, -22, width, 22, "#332030");
  for (let x = Math.floor(left / 9) * 9; x < right; x += 9) box(x, -21, 1, 20, "#24131f");
  box(left, -23, width, 2, "#6b4036");
  box(left, -2, width, 2, "#1b0f1b");

  // The floor: boards that run away from you, and a mat in the middle.
  const isMat = (x, y) => y > 9 && y < 88 && Math.abs(x) < 58 + (y - 9) * 0.42;
  for (let y = 0; y < bottom; y += 1) {
    for (let x = left; x < right; x += 1) {
      const board = Math.floor(x / (11 + y * 0.12));
      const isGap = Math.floor((x + 1) / (11 + y * 0.12)) !== board;
      if (isMat(x, y)) {
        const isEdge = !isMat(x - 2, y) || !isMat(x + 2, y) || !isMat(x, y - 2) || !isMat(x, y + 2);
        box(x, y, 1, 1, isEdge ? "#2b2338" : shade(LIGHT.mat, x, y, 92));
      } else box(x, y, 1, 1, isGap ? "#3b2424" : shade(LIGHT.floor, x, y, 130));
    }
  }
  box(left, 0, width, 1, "#a8714a");
  return canvas;
}
