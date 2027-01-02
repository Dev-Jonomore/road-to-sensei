// src/brush/words.js: the words to practice, and how close somebody came to one.
import { HEIGHT, WIDTH } from "./ink.js";

/** In the order they come: what one writes, how it's read, what it means. */
export const WORDS = [
  ["月", "tsuki", "moon"],
  ["道", "michi", "the road"],
  ["灯", "akari", "a light"],
  ["猫", "neko", "cat"],
  ["茶", "cha", "tea"],
  ["油", "abura", "oil"],
  ["雨", "ame", "rain"],
  ["魚", "sakana", "fish"],
  ["刀", "katana", "sword"],
  ["侍", "samurai", "one who serves"],
  ["浪人", "ronin", "a samurai on the road"],
  ["先生", "sensei", "teacher"],
];
const FONT = '"Yuji Boku", "Hiragino Mincho ProN", "Yu Mincho", serif';
const LARGE = 360; // a letter is drawn this large first, then every cell is ink or paper
const FINE = 4;

const pen = (width, height) => Object.assign(document.createElement("canvas"), { width, height })
  .getContext("2d", { willReadFrequently: true });

/** Which cells of the sheet a word covers, 1 or 0 each. One letter fills the sheet, two stand below each other. */
export async function maskOf(word) {
  const letters = [...word].slice(0, 3);
  await import("../lettering.js").catch(() => {});
  await document.fonts.load(`${LARGE}px ${FONT}`, word).catch(() => {});
  const size = [88, 63, 42][letters.length - 1];
  const gap = 4;
  const top = (HEIGHT - letters.length * (size + gap) + gap) / 2 - (letters.length === 1 ? 7 : 0);
  const fine = pen(WIDTH * FINE, HEIGHT * FINE);
  letters.forEach((letter, n) => {
    const side = LARGE * 1.5;
    const large = pen(side, side);
    large.font = `${LARGE}px ${FONT}`;
    large.textAlign = "center";
    large.textBaseline = "middle";
    large.fillText(letter, side / 2, side / 2);
    const { data } = large.getImageData(0, 0, side, side);
    let [left, right, high, low] = [side, 0, side, 0];
    for (let y = 0; y < side; y += 1) {
      for (let x = 0; x < side; x += 1) {
        if (data[(y * side + x) * 4 + 3] < 128) continue;
        left = Math.min(left, x);
        right = Math.max(right, x + 1);
        high = Math.min(high, y);
        low = Math.max(low, y + 1);
      }
    }
    if (right <= left) return;
    const grow = (size * FINE) / Math.max(right - left, low - high);
    const [w, h] = [(right - left) * grow, (low - high) * grow];
    const middle = (top + n * (size + gap) + size / 2) * FINE;
    fine.drawImage(large.canvas, left, high, right - left, low - high, (WIDTH * FINE - w) / 2, middle - h / 2, w, h);
  });
  const { data } = fine.getImageData(0, 0, WIDTH * FINE, HEIGHT * FINE);
  const mask = new Uint8Array(WIDTH * HEIGHT);
  for (let i = 0; i < mask.length; i += 1) {
    let sum = 0;
    const from = Math.floor(i / WIDTH) * FINE * WIDTH * FINE + (i % WIDTH) * FINE;
    for (let v = 0; v < FINE; v += 1) for (let h = 0; h < FINE; h += 1) sum += data[(from + v * WIDTH * FINE + h) * 4 + 3];
    mask[i] = sum > 255 * FINE * FINE * 0.42 ? 1 : 0;
  }
  return mask;
}

/** How far every cell is from the nearest one that is set. */
function distances(set) {
  const far = Float32Array.from(set, (value) => (value ? 0 : 999));
  const pull = (i, from, price) => { if (far[from] + price < far[i]) far[i] = far[from] + price; };
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      const i = y * WIDTH + x;
      if (x > 0) pull(i, i - 1, 1);
      if (y > 0) pull(i, i - WIDTH, 1);
      if (x > 0 && y > 0) pull(i, i - WIDTH - 1, 1.4);
      if (x < WIDTH - 1 && y > 0) pull(i, i - WIDTH + 1, 1.4);
    }
  }
  for (let y = HEIGHT - 1; y >= 0; y -= 1) {
    for (let x = WIDTH - 1; x >= 0; x -= 1) {
      const i = y * WIDTH + x;
      if (x < WIDTH - 1) pull(i, i + 1, 1);
      if (y < HEIGHT - 1) pull(i, i + WIDTH, 1);
      if (x < WIDTH - 1 && y < HEIGHT - 1) pull(i, i + WIDTH + 1, 1.4);
      if (x > 0 && y < HEIGHT - 1) pull(i, i + WIDTH - 1, 1.4);
    }
  }
  return far;
}

/** @returns {{mark: "flower" | "double" | "circle" | null, covered: number, beside: number}} both shares go from 0 to 1 */
export function judge(ink, mask) {
  const [toInk, toWord] = [distances(ink), distances(mask)];
  let [word, covered, all, beside] = [0, 0, 0, 0];
  for (let i = 0; i < mask.length; i += 1) {
    if (mask[i]) {
      word += 1;
      if (toInk[i] <= 2.5) covered += 1;
    }
    if (ink[i]) {
      all += 1;
      if (toWord[i] > 3.5) beside += 1;
    }
  }
  const shares = { covered: word ? covered / word : 0, beside: all ? beside / all : 0 };
  // Generous on purpose: nobody gets a bad mark, and a kid with a thumb gets a flower.
  const reached = (least, most) => shares.covered >= least && shares.beside <= most;
  const mark = reached(0.86, 0.12) ? "flower" : reached(0.74, 0.22) ? "double" : reached(0.58, 0.3) ? "circle" : null;
  return { mark, ...shares };
}
