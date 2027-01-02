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

const boxOf = (set) => {
  let [left, top, right, bottom] = [WIDTH, HEIGHT, 0, 0];
  for (let i = 0; i < set.length; i += 1) {
    if (!set[i]) continue;
    const [x, y] = [i % WIDTH, Math.floor(i / WIDTH)];
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x + 1);
    bottom = Math.max(bottom, y + 1);
  }
  return { left, top, width: right - left, height: bottom - top };
};

/** What the judge needs to know about a word. */
export const asWord = (text, mask) => ({ text, mask, far: distances(mask), box: boxOf(mask) });
const asInk = (cells) => ({ cells, far: distances(cells) });

/** The ink, moved and stretched until it fills the same box as the word. Null when that would take too much stretching. */
function fitted({ cells }, { box: to }) {
  const from = boxOf(cells);
  const [wide, tall] = [from.width / to.width, from.height / to.height];
  if (!(Math.min(wide, tall) > 0.5 && Math.max(wide, tall) < 1.5 && Math.max(wide / tall, tall / wide) < 1.5)) return null;
  const moved = new Uint8Array(cells.length);
  for (let y = 0; y < to.height; y += 1) {
    const row = (from.top + Math.floor((y + 0.5) * tall)) * WIDTH + from.left;
    for (let x = 0; x < to.width; x += 1) moved[(to.top + y) * WIDTH + to.left + x] = cells[row + Math.floor((x + 0.5) * wide)] ? 1 : 0;
  }
  return asInk(moved);
}

/** How much of the word has ink on it, and how much of the ink is beside the word. Both forgive a few cells. */
function compare(ink, { mask, far }, near = 2.5, off = 3.5) {
  let [word, covered, all, beside] = [0, 0, 0, 0];
  for (let i = 0; i < mask.length; i += 1) {
    if (mask[i]) {
      word += 1;
      if (ink.far[i] <= near) covered += 1;
    }
    if (ink.cells[i]) {
      all += 1;
      if (far[i] > off) beside += 1;
    }
  }
  return { covered: word ? covered / word : 0, beside: all ? beside / all : 0 };
}

/** The same as one number, and strict: 1 is cell for cell. A scribble fits every word a little and none of them well. */
function fits(ink, word) {
  if (!ink) return -1;
  const { covered, beside } = compare(ink, word, 1.5, 1.5);
  return covered - beside;
}

/**
 * How close did somebody come to this word? `others` are the words it could be taken for.
 * @returns {{mark: "flower" | "double" | "circle" | null, covered: number, beside: number, reads: string | null}}
 *   both shares go from 0 to 1, and `reads` is the word it says, if it says one
 */
export function judge(cells, word, others = []) {
  const ink = asInk(cells);
  const shares = compare(ink, word);
  const isClose = ({ covered, beside }, least, most) => covered >= least && beside <= most;
  const rivals = others.filter(({ text }) => text !== word.text)
    .map((other) => ({ text: other.text, asIs: fits(ink, other), moved: fits(fitted(ink, other), other) }));
  const best = (how) => Math.max(-1, ...rivals.map((rival) => rival[how]));

  // Generous on purpose: nobody gets a bad mark, and a kid with a thumb gets a flower. It only has to be this word.
  const marks = [["flower", 0.86, 0.12], ["double", 0.74, 0.22], ["circle", 0.58, 0.3]];
  const [mark] = marks.find(([, least, most]) => isClose(shares, least, most)) ?? [];
  if (mark && fits(ink, word) >= best("asIs") + 0.05) return { mark, ...shares, reads: word.text };
  // Written beside the grey word, or smaller, and still that word: that's fine, too.
  const moved = fitted(ink, word);
  if (moved && isClose(compare(moved, word), 0.66, 0.25) && fits(moved, word) >= best("moved") + 0.1) {
    return { mark: "circle", ...shares, reads: word.text };
  }
  // Another word, then? Only if it says so clearly.
  const [first, second] = rivals.map((rival) => [Math.max(rival.asIs, rival.moved), rival.text]).sort((a, b) => b[0] - a[0]);
  const isClear = first && first[0] >= 0.5 && first[0] >= (second?.[0] ?? 0) + 0.15;
  return { mark: null, ...shares, reads: isClear ? first[1] : null };
}
