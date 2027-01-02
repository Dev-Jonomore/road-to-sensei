// src/brush/places.js: the table and the wall, drawn in code so they fit any window, and the scroll.
import { HEIGHT, WIDTH } from "./ink.js";

export const layer = (width, height) => Object.assign(document.createElement("canvas"), { width, height });
const box = (c, color, x, y, width, height) => {
  c.fillStyle = color;
  c.fillRect(x, y, width, height);
};
function chance(x, y, z) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// From lamplight into the dark, each with a joint, a dark grain, the wood and a light grain.
const WOOD = [
  ["#6e2a1c", "#a84a28", "#c05c2c", "#d06c30"],
  ["#561f1e", "#883825", "#a04629", "#b0532c"],
  ["#421820", "#6c2a25", "#803427", "#8c3d29"],
  ["#33121f", "#532026", "#652828", "#70302a"],
  ["#260e1e", "#3e1725", "#4c1d28", "#56232a"],
  ["#1a0a19", "#2b1120", "#351625", "#3d1a28"],
];
const PLANK = 27;

/** The table from above. `edge` is the row where it begins, `sheet` is where the paper lies. */
export function drawTable(width, height, edge, sheet) {
  const picture = layer(width, height);
  const c = picture.getContext("2d");
  box(c, "#150c1c", 0, 0, width, height);
  for (let x = ((sheet.x + 19) % 54) - 54; x < width; x += 54) box(c, "#0e0814", x, 0, 2, edge);
  for (let y = edge - 5; y > 0; y -= 4) for (let x = y % 8; x < width; x += 9) box(c, "#1b1122", x, y, 5, 1);
  const [lampX, lampY] = [sheet.x - 8, sheet.y - 2];
  for (let y = edge; y < height; y += 1) {
    const plank = Math.floor((y - edge) / PLANK);
    const row = (y - edge) % PLANK;
    let x = -Math.floor(chance(y, 1, 1) * 12);
    while (x < width) {
      const run = 3 + Math.floor(chance(x, y, 2) ** 2 * 26);
      const luck = chance(x, y, 3) + (chance(plank, 4, 4) - 0.5) * 0.12;
      const tone = row === PLANK - 1 ? 0 : luck < 0.2 ? 1 : luck > 0.88 ? 3 : 2;
      // The light ends in steps, a little ragged along the grain.
      const end = Math.min(width, x + run);
      for (let from = Math.max(0, x); from < end;) {
        const light = lightAt(from, y, lampX, lampY, run);
        let to = from + 1;
        while (to < end && lightAt(to, y, lampX, lampY, run) === light) to += 1;
        box(c, WOOD[light][tone], from, y, to - from, 1);
        from = to;
      }
      x = end;
    }
  }
  box(c, "#0d0713", 0, edge - 2, width, 2);
  for (let x = 0; x < width; x += 1) box(c, WOOD[Math.max(0, lightAt(x, edge, lampX, lampY, 0) - 1)][3], x, edge, 1, 1);

  // The felt under the paper.
  const felt = { x: sheet.x - 5, y: sheet.y - 7, width: WIDTH + 10, height: HEIGHT + 14 };
  box(c, "rgb(12 5 16 / 0.55)", felt.x + 2, felt.y + 3, felt.width, felt.height);
  box(c, "#0c0618", felt.x, felt.y + 1, felt.width, felt.height - 2);
  box(c, "#0c0618", felt.x + 1, felt.y, felt.width - 2, felt.height);
  box(c, "#1f1440", felt.x + 1, felt.y + 1, felt.width - 2, felt.height - 2);
  for (let n = 0; n < 420; n += 1) {
    box(c, n % 3 ? "#1a1038" : "#251a4a", felt.x + 2 + Math.floor(chance(n, 1, 6) * (felt.width - 5)), felt.y + 2 + Math.floor(chance(n, 2, 6) * (felt.height - 4)), 2, 1);
  }
  for (let x = felt.x + 3; x < felt.x + felt.width - 4; x += 5) for (const y of [felt.y + 2, felt.y + felt.height - 3]) box(c, "#5b3f78", x, y, 3, 1);
  for (let y = felt.y + 4; y < felt.y + felt.height - 5; y += 5) for (const x of [felt.x + 2, felt.x + felt.width - 3]) box(c, "#5b3f78", x, y, 1, 3);
  return picture;
}
function lightAt(x, y, lampX, lampY, ragged) {
  const far = Math.hypot((x - lampX) * 0.9, (y - lampY) * 1.05) + (ragged % 7) * 2.5;
  return far < 34 ? 0 : far < 78 ? 1 : far < 128 ? 2 : far < 186 ? 3 : far < 250 ? 4 : 5;
}

/** The wall of the dojo. `at` is the left upper corner of the scroll. */
export function drawWall(width, height, at) {
  const picture = layer(width, height);
  const c = picture.getContext("2d");
  const wood = ["#1f1122", "#3b1f27", "#5a2f29", "#87462a", "#b45f2d"];
  const joint = ["#110912", "#271319", "#3f1f1d", "#62301f", "#8a4522"];
  const grain = ["#2a1729", "#47262b", "#68382c", "#96502d", "#c46e33"];
  const low = at.y + SCROLL.height - 8;
  const [x0, y0] = [at.x - 34, Math.max(low, height + 4)]; // the lamp stands on the floor, below the picture
  const level = (x, y) => {
    const far = Math.hypot(x - x0, y - y0) - (y0 - low) * 0.7;
    return far < 34 ? 4 : far < 62 ? 3 : far < 94 ? 2 : far < 132 ? 1 : 0;
  };
  const first = ((at.x + 9) % 23) - 23;
  for (let y = 0; y < height; y += 1) {
    for (let from = 0; from < width;) {
      const light = level(from, y);
      let to = from + 1;
      while (to < width && level(to, y) === light) to += 1;
      box(c, wood[light], from, y, to - from, 1);
      from = to;
    }
  }
  for (let x = first; x < width; x += 23) {
    for (let y = 0; y < height; y += 1) box(c, joint[level(x, y)], x, y, 1, 1);
    for (let n = 0; n < height / 22; n += 1) {
      const [h, v] = [x + 3 + Math.floor(chance(x, n, 7) * 18), Math.floor(chance(x, n, 8) * height)];
      for (let y = v; y < v + 5 + chance(x, n, 9) * 9; y += 1) box(c, grain[level(h, y)], h, y, 1, 1);
    }
  }
  const beam = Math.max(0, at.y - 9);
  box(c, "#3c1620", 0, 0, width, beam);
  box(c, "#7a3422", 0, Math.max(0, beam - 5), width, 3);
  box(c, "#5a2420", 0, Math.max(0, beam - 2), width, 2);
  box(c, "#0d0710", 0, beam, width, 2);
  return picture;
}

/** The scroll with its cloth. `paper` is where the sheet goes. */
export const SCROLL = { width: 128, height: 207, paper: { x: 12, y: 36 } };
export function drawScroll(sheet) {
  const picture = layer(SCROLL.width, SCROLL.height);
  const c = picture.getContext("2d");
  const { x, y } = SCROLL.paper;
  for (let n = 0; n <= 34; n += 1) { // the cord
    const row = 2 + Math.floor((n * 11) / 34);
    for (const side of [64 - n, 63 + n]) box(c, n % 3 ? "#c39a45" : "#8d6a30", side, row, 1, 1);
  }
  box(c, "#dcb95c", 62, 0, 4, 3);
  box(c, "#67384f", x - 8, 14, WIDTH + 16, 184);
  for (let v = 16; v < 198; v += 2) for (let h = x - 8 + (v % 4); h < x + WIDTH + 8; h += 4) box(c, "#5f3349", h, v, 2, 1); // plain weave
  box(c, "#4a2539", x - 8, 17, WIDTH + 16, 2);
  box(c, "#4f2a40", x - 8, 17, 1, 181);
  box(c, "#4f2a40", x + WIDTH + 7, 17, 1, 181);
  for (const v of [y - 5, y + HEIGHT]) {
    box(c, "#c39a45", x, v, WIDTH, 5);
    for (let h = x + (v % 2); h < x + WIDTH; h += 3) box(c, "#ad8539", h, v + 1, 1, 3);
  }
  box(c, "#b05a36", 2, 13, 124, 1);
  box(c, "#8a3f28", 2, 14, 124, 2);
  box(c, "#54221f", 2, 16, 124, 1);
  box(c, "#b9633a", 3, 197, 122, 2);
  box(c, "#8a3f28", 3, 199, 122, 4);
  box(c, "#54221f", 3, 203, 122, 2);
  for (const h of [0, 123]) {
    box(c, "#0f0a16", h, 197, 5, 8);
    box(c, "#3c2f4c", h + 1, 198, 3, 2);
  }
  c.drawImage(sheet, x, y);
  return picture;
}

const SEAL = [ // the road, as it's cut into the stone: 1 stays paper
  "..#....#.#..",
  "...#...##...",
  ".....######.",
  "###....#....",
  "..#..#####..",
  "..#..#...#..",
  "..#..#####..",
  "..#..#...#..",
  "..#..#####..",
  ".#.#........",
  "#...########",
];
export const SEAL_SIZE = 16;
/** The red seal on the paper. */
export function drawSeal() {
  const picture = layer(SEAL_SIZE, SEAL_SIZE);
  const c = picture.getContext("2d");
  for (let y = 0; y < SEAL_SIZE; y += 1) {
    for (let x = 0; x < SEAL_SIZE; x += 1) {
      const corner = (x === 0 || x === SEAL_SIZE - 1) && (y === 0 || y === SEAL_SIZE - 1);
      if (corner || SEAL[y - 2]?.[x - 2] === "#" || (x % 15 === 0 && chance(y, x, 12) > 0.75)) continue;
      box(c, chance(x >> 1, y, 13) > 0.8 ? "#c8382f" : "#b3222a", x, y, 1, 1);
    }
  }
  return picture;
}
