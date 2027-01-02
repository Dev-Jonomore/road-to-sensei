// tools/cards/png.js: turns the same picture in all eight belts into one PNG. Its last colors are the belt, and what they are
// with each of the eight is written behind them, for scripts/cards.js.
import { Buffer } from "node:buffer";
import { crc32, deflateSync } from "node:zlib";

const WIDTH = 1200; // pixels
export const BELTS_CHUNK = "blTS"; // a chunk of our own. Everything that reads PNGs skips what it doesn't know

const partsOf = (color) => [color >> 16, (color >> 8) & 255, color & 255];
const far = (a, b) => 3 * (a[0] - b[0]) ** 2 + 4 * (a[1] - b[1]) ** 2 + 2 * (a[2] - b[2]) ** 2; // green is what an eye sees best

/**
 * At most `most` colors for all of these. Half of them go to whatever is furthest off, so that nothing is lost, and the others to
 * what most cells are off by. Then each moves into the middle of those it stands for.
 * @param counts Map from each color to how many cells have it
 * @returns a Map from each color to the one it becomes
 */
function fewer(counts, most) {
  const list = [...counts].map(([color, count]) => ({ color, count, parts: partsOf(color), off: Infinity, group: 0 }));
  if (list.length <= most) return new Map(list.map(({ color }) => [color, color]));
  const groups = [];
  const join = (group) => {
    for (const one of list) {
      const off = far(one.parts, groups[group]);
      if (off < one.off) Object.assign(one, { off, group });
    }
  };
  while (groups.length < most) {
    const weight = groups.length < most / 2 ? () => 1 : ({ count }) => count;
    let next = list[0];
    for (const one of list) if (one.off * weight(one) > next.off * weight(next)) next = one;
    groups.push(next.parts);
    join(groups.length - 1);
  }
  for (let round = 0; round < 4; round += 1) {
    const sums = groups.map(() => [0, 0, 0, 0]);
    for (const { parts, count, group } of list) {
      parts.forEach((part, i) => { sums[group][i] += part * count; });
      sums[group][3] += count;
    }
    sums.forEach(([red, green, blue, count], i) => { if (count) groups[i] = [red, green, blue].map((sum) => Math.round(sum / count)); });
    for (const one of list) one.off = Infinity;
    groups.forEach((_, i) => join(i));
  }
  return new Map(list.map(({ color, group }) => [color, groups[group][0] * 65536 + groups[group][1] * 256 + groups[group][2]]));
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const [length, check] = [Buffer.alloc(4), Buffer.alloc(4)];
  length.writeUInt32BE(data.length);
  check.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, check]);
}

const bytesOf = (colors) => Buffer.from(colors.flatMap(partsOf));

/**
 * @param cells the pictures one after the other, in the order of the belts, four bytes per cell
 * @returns { png, belt: how many colors the belt has, colors: how many there were beside it }
 */
export function pack(cells, width, height) {
  const size = width * height;
  const belts = cells.length / size / 4;
  const colorAt = (belt, at) => cells.readUInt32BE((belt * size + at) * 4) >>> 8;
  const same = new Map(); // colors of what looks the same with every belt, and how many cells have them
  const worn = new Map(); // "a color per belt" → its number
  const keys = Array.from({ length: size }, (_, at) => {
    const colors = Array.from({ length: belts }, (_, belt) => colorAt(belt, at));
    if (colors.every((color) => color === colors[0])) {
      same.set(colors[0], (same.get(colors[0]) ?? 0) + 1);
      return colors[0];
    }
    const key = colors.join();
    if (!worn.has(key)) worn.set(key, worn.size);
    return key;
  });
  if (worn.size > 128) throw new Error(`${worn.size} colors in the belt are too many.`);
  const becomes = fewer(same, 256 - worn.size);
  const palette = [...new Set(becomes.values())];
  const places = new Map(palette.map((color, i) => [color, i]));
  const indexes = keys.map((key) => (typeof key === "string" ? palette.length + worn.get(key) : places.get(becomes.get(key))));

  const scale = WIDTH / width;
  const row = WIDTH + 1;
  const lines = Buffer.alloc(row * height * scale);
  for (let y = 0; y < height; y += 1) {
    const top = y * scale * row;
    for (let x = 0; x < WIDTH; x += 1) lines[top + 1 + x] = indexes[y * width + Math.floor(x / scale)];
    for (let more = 1; more < scale; more += 1) lines[top + more * row] = 2; // "as the line above", so the rest stays 0
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(WIDTH, 0);
  header.writeUInt32BE(height * scale, 4);
  header.set([8, 3], 8); // a byte per pixel, out of a palette
  const dyes = Array.from({ length: belts }, (_, belt) => [...worn.keys()].map((key) => Number(key.split(",")[belt])));
  const png = Buffer.concat([
    Buffer.from("\x89PNG\r\n\x1a\n", "latin1"),
    chunk("IHDR", header),
    chunk("PLTE", bytesOf([...palette, ...dyes[0]])),
    chunk(BELTS_CHUNK, bytesOf(dyes.flat())),
    chunk("IDAT", deflateSync(lines, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  return { png, belt: worn.size, colors: same.size, off: Math.max(...[...becomes].flatMap(([from, to]) => partsOf(from).map((part, i) => Math.abs(part - partsOf(to)[i])))) };
}
