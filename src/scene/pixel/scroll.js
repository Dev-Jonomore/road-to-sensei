// src/scene/pixel/scroll.js: brushes a word onto the hanging scroll, in pixels. It works for any word
// of one to three characters, so a new activity gets its scroll from its kanji in shared/rules.js.

export const PAPER = { x: 13, y: 29, width: 17, height: 48 }; // the blank paper in room.png
const INK = "#1c121e";
const FONT = '"Yuji Boku", "Hiragino Mincho ProN", "Yu Mincho", serif';
const DETAIL = 16; // each character is drawn this much larger first, then every pixel is ink or paper
const COVERED = 0.4; // share of a pixel the brush has to cover

/** @returns a canvas the size of PAPER, clear where there is no ink */
export async function brush(word) {
  const letters = [...word].slice(0, 3);
  const size = letters.length > 2 ? 14 : 15;
  const gap = letters.length > 2 ? 2 : 3;
  const font = `${size * DETAIL}px ${FONT}`;
  // The brush font arrives a moment after the page. Painting before it's here would leave the word in
  // whatever font the device has, or in empty boxes. If it never comes, that still beats a blank scroll.
  await import("../../lettering.js").catch(() => {});
  await document.fonts.load(font, word).catch(() => {});

  const scroll = Object.assign(document.createElement("canvas"), { width: PAPER.width, height: PAPER.height });
  const g = scroll.getContext("2d");
  g.fillStyle = INK;
  const top = Math.floor((PAPER.height - letters.length * (size + gap) + gap) / 2);
  letters.forEach((letter, i) => {
    for (const [x, y] of inked(letter, font, size)) {
      g.fillRect((PAPER.width - size) / 2 + x, top + i * (size + gap) + y, 1, 1);
    }
  });
  return scroll;
}

/** Which pixels of a size x size square one character covers, as [x, y] pairs. */
function inked(letter, font, size) {
  const side = size * DETAIL * 2;
  const c = Object.assign(document.createElement("canvas"), { width: side, height: side }).getContext("2d", { willReadFrequently: true });
  c.font = font;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(letter, side / 2, side / 2);
  const { data } = c.getImageData(0, 0, side, side);
  const isInk = (x, y) => x >= 0 && y >= 0 && x < side && y < side && data[(y * side + x) * 4 + 3] > 127;

  let [left, right, top, bottom] = [side, -1, side, -1];
  for (let y = 0; y < side; y += 1) {
    for (let x = 0; x < side; x += 1) {
      if (!isInk(x, y)) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < 0) return [];

  // The character fills the square, whatever room the font leaves around it.
  const step = (Math.max(right - left, bottom - top) + 1) / size;
  const x0 = (left + right + 1 - step * size) / 2;
  const y0 = (top + bottom + 1 - step * size) / 2;
  const pixels = [];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let count = 0;
      for (let v = 0; v < 12; v += 1) {
        for (let h = 0; h < 12; h += 1) {
          count += isInk(Math.floor(x0 + (x + (h + 0.5) / 12) * step), Math.floor(y0 + (y + (v + 0.5) / 12) * step));
        }
      }
      if (count / 144 > COVERED) pixels.push([x, y]);
    }
  }
  return pixels;
}
