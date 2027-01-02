// scripts/cards.js: puts the pictures on the Discord cards into public/art/cards/, one per belt. In cards/ each person is in every
// scene once, with the belt as the last colors of the palette, and behind them in a chunk of its own what those are with each of
// the eight. So only the palette changes here, not a pixel. Taken by tools/cards/take.js. Runs before every build.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32 } from "node:zlib";
import { BELTS } from "../src/scene/pixel/belts.js";

const CARDS = fileURLToPath(new URL("../cards/", import.meta.url));
const OUT = fileURLToPath(new URL("../public/art/cards/", import.meta.url));
const SIGNATURE = 8; // bytes at the start of a PNG
const AROUND = 12; // bytes of a chunk beside what's in it: its length, its type and its checksum

/** { type: [start, end] } of the chunks in a PNG. Each of them is in there once. */
function chunksIn(png) {
  const chunks = {};
  for (let at = SIGNATURE; at < png.length;) {
    const end = at + AROUND + png.readUInt32BE(at);
    chunks[png.toString("latin1", at + 4, at + 8)] = [at, end];
    at = end;
  }
  return chunks;
}

/** @returns the picture with each belt, in the order of BELTS */
function dyed(png, file) {
  const { PLTE, blTS } = chunksIn(png);
  const count = Object.keys(BELTS).length;
  const dyes = blTS && png.subarray(blTS[0] + 8, blTS[1] - 4);
  if (!dyes || dyes.length % (count * 3)) throw new Error(`cards/${file} isn't made for these belts. Run node tools/cards/take.js.`);
  const size = dyes.length / count;
  return Array.from({ length: count }, (_, belt) => {
    const palette = Buffer.from(png.subarray(...PLTE));
    dyes.copy(palette, palette.length - 4 - size, belt * size, (belt + 1) * size);
    palette.writeUInt32BE(crc32(palette.subarray(4, -4)), palette.length - 4);
    return Buffer.concat([png.subarray(0, PLTE[0]), palette, png.subarray(PLTE[1], blTS[0]), png.subarray(blTS[1])]);
  });
}

const wanted = new Map();
for (const file of readdirSync(CARDS).filter((name) => name.endsWith(".png"))) {
  const pictures = dyed(readFileSync(join(CARDS, file)), file);
  Object.keys(BELTS).forEach((belt, i) => wanted.set(`${file.slice(0, -".png".length)}-${belt}.png`, pictures[i]));
}

// Only what changed is written, for the same reason as in arcade.js.
mkdirSync(OUT, { recursive: true });
const there = new Set(readdirSync(OUT));
for (const name of there) if (!wanted.has(name)) rmSync(join(OUT, name));
for (const [name, picture] of wanted) {
  if (!there.has(name) || !readFileSync(join(OUT, name)).equals(picture)) writeFileSync(join(OUT, name), picture);
}
console.log(`The cards: ${wanted.size} pictures.`);
