// src/scene/pixel/places/fields/paddies.js: the flooded rice fields. In every one of them swims a moon of its own.
//
// Water is what has one of the `water_colors` in places.js. First comes what shines in it, then everything of the
// picture that isn't water over that, so nothing has to be cut to the shape of a field.
import { layer } from "../../outside/people.js";

const MOON = 9; // half its width
const ROWS = MOON * 2 - 1;
const FOLLOWS = [84, 120]; // cells he has to walk until a moon is nearly at the other end of its field, across and up
const BREAKS = 0.17; // seconds until a moon is in pieces
const SHAKES = 1.9; // seconds until the water is calm again
const RINGS = { every: 0.26, count: 4, speed: 21, lasts: 1.9 };
const STARS = [[-31, -17], [-22, 9], [-13, -24], [14, -19], [20, 12], [29, -8], [-6, 21], [37, 20], [-40, 3]];
const LIGHT = "#fff8dc";
const PALE = "#dfe2f2";
const GREY = "#b4bfe4";
const DIM = "#4f6bb8";
const DEEP = "#25438f";
const WARM = ["#ffd877", "#e88a4a", "#8a4a78"];
const SPOTS = [[-3, -4, 3, 2], [1, -1, 4, 3], [-5, 1, 3, 2], [-1, 4, 3, 1], [4, -5, 2, 1]]; // the rabbit in the moon, more or less

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const noise = (n) => { const s = Math.sin(n * 127.1) * 43758.5; return s - Math.floor(s); };

/** For each row of the moon how wide it is, and its picture. */
function paintMoon() {
  const image = layer(MOON * 2 + 1, ROWS);
  const c = image.getContext("2d");
  const fill = (x, y, width, height, color) => { c.fillStyle = color; c.fillRect(x, y, width, height); };
  for (let row = 0; row < ROWS; row += 1) {
    const half = Math.round(Math.sqrt(MOON ** 2 - (row - MOON + 1) ** 2) - 0.4);
    fill(MOON - half, row, half * 2 + 1, 1, PALE);
    fill(MOON - half + 1, row, half * 2 - 2, 1, LIGHT);
  }
  for (const [x, y, wide, tall] of SPOTS) fill(MOON + x, MOON - 1 + y, wide, tall, PALE);
  return image;
}

/** @param tools { g, place, art, view, life, dot, now, still } */
export function createPaddies({ g, place, art, view, life, dot, now, still, weather }) {
  const moon = paintMoon();
  const isWater = (() => {
    const colors = new Set(place.water_colors.map((hex) => parseInt(hex.slice(1), 16)));
    return (r, green, b) => colors.has((r << 16) | (green << 8) | b);
  })();

  const fields = place.paddies.map(([x0, y0, x1, y1], i) => {
    const [width, height] = [x1 - x0, y1 - y0];
    const cover = layer(width, height); // everything in this box that is not water
    const c = cover.getContext("2d", { willReadFrequently: true });
    c.drawImage(art.ground, x0, y0, width, height, 0, 0, width, height);
    const pixels = c.getImageData(0, 0, width, height);
    const wet = new Uint8Array(width * height);
    let [sumX, sumY, count] = [0, 0, 0];
    for (let at = 0; at < wet.length; at += 1) {
      const [r, green, b] = pixels.data.subarray(at * 4, at * 4 + 3);
      if (!isWater(r, green, b)) continue;
      wet[at] = 1;
      pixels.data[at * 4 + 3] = 0;
      sumX += at % width;
      sumY += Math.floor(at / width);
      count += 1;
    }
    c.putImageData(pixels, 0, 0);
    const shore = layer(width, height); // the same without any snow, to cut the next one
    shore.getContext("2d").drawImage(cover, 0, 0);
    const middle = [x0 + Math.round(sumX / count), y0 + Math.round(sumY / count)];
    return { i, box: [x0, y0, x1, y1], width, height, cover, shore, wet, middle, reach: [Math.max(6, width / 2 - 19), Math.max(5, height / 2 - 20)], waves: [], at: middle };
  });

  /** There's more snow on the banks now, or less. */
  let lies = weather.steps;
  function freshen() {
    if (lies === weather.steps) return;
    lies = weather.steps;
    for (const { box: [x0, y0], width, height, cover, shore } of fields) {
      const c = cover.getContext("2d");
      c.globalCompositeOperation = "copy";
      c.drawImage(shore, 0, 0);
      c.globalCompositeOperation = "source-in";
      c.drawImage(art.ground, x0, y0, width, height, 0, 0, width, height);
    }
  }

  const isIn = ({ box: [x0, y0, x1, y1], width, wet }, x, y) => x >= x0 && x < x1 && y >= y0 && y < y1 && wet[(Math.round(y) - y0) * width + Math.round(x) - x0] === 1;

  /** How much the water shakes, 1 to 0. */
  function shakeOf(field) {
    return Math.max(0, ...field.waves.map(({ since, strong }) => { const t = (life.time - since) / SHAKES; return t < 0 || t > 1 ? 0 : Math.min(1, (life.time - since) / BREAKS) * (1 - t) ** 1.4 * strong; }));
  }

  /** It wanders along with whoever walks by: no matter how far he goes, it stays beside him, until its field ends. */
  function follow(field, me) {
    field.at = field.middle.map((middle, k) => middle + field.reach[k] * Math.tanh(((k ? me.y - 12 : me.x) - middle) / FOLLOWS[k]));
  }

  /** Calm it's whole. When something fell in, every row goes its own way, and some are gone for a moment. */
  function drawMoon(field, shake) {
    const [x, y] = field.at.map(Math.round);
    const t = now();
    for (let row = 0; row < ROWS; row += 1) {
      const low = row / ROWS; // further down the water moves a bit more
      const calm = Math.sin(t * 1.1 + row * 0.9 + field.i) * (0.25 + low * 0.5);
      const wild = Math.sin(t * 11 + row * 1.9) * 8 * shake + (noise(row + Math.floor(t * 9) * 7 + field.i) - 0.5) * 7 * shake;
      if (shake > 0.25 && noise(row * 3.3 + Math.floor(t * 8)) < shake * 0.55) continue;
      g.drawImage(moon, 0, row, moon.width, 1, x - MOON + Math.round(calm + wild), y - MOON + row, moon.width, 1);
    }
    // Its light on the water below.
    for (let k = 0; k < 6; k += 1) {
      const long = [9, 11, 7, 8, 4, 3][k] + Math.round(Math.sin(t * 1.6 + k * 2.1 + field.i) * 2);
      const off = Math.round(Math.sin(t * 0.9 + k * 1.7 + field.i * 2) * (1.5 + k * 0.4) + Math.sin(t * 10 + k * 2) * 6 * shake);
      if (long > 1) dot(x - (long >> 1) + off, y + MOON + 1 + k * 3, long, 1, k < 2 ? GREY : k < 4 ? DIM : DEEP);
    }
  }

  function drawStars(field) {
    const [x, y] = field.at;
    STARS.forEach(([dx, dy], k) => {
      if ((k + field.i) % 3 === 0) return;
      const shines = Math.sin(now() * (0.7 + noise(k) * 0.9) + k * 2 + field.i);
      dot(x + dx + field.i * 3 - 6, y + dy, 1, 1, shines > 0.2 ? GREY : DIM);
    });
  }

  function drawRings(field) {
    for (const { x, y, since, strong } of field.waves) {
      for (let k = 0; k < RINGS.count; k += 1) {
        const t = life.time - since - k * RINGS.every;
        if (t < 0 || t > RINGS.lasts * strong) continue;
        const wide = 2 + t * RINGS.speed;
        const part = t / (RINGS.lasts * strong);
        const color = part < 0.25 ? PALE : part < 0.5 ? GREY : part < 0.78 ? DIM : DEEP;
        const cells = Math.ceil(wide * 5);
        for (let at = 0; at < cells; at += 1) {
          const turn = (at / cells) * Math.PI * 2;
          const [px, py] = [Math.round(x + Math.cos(turn) * wide), Math.round(y + Math.sin(turn) * wide * 0.5)];
          // The near and the far side of a ring are long lines, its ends are hardly there.
          if (Math.abs(Math.sin(turn)) > 0.3 && isIn(field, px, py)) dot(px, py, 1, 1, color);
        }
      }
    }
  }

  /** @param windows [[x, width]] of the train that goes by up there, as they are right now */
  function drawWindows(field, windows, shake) {
    const [x0, y0, x1] = field.box;
    const top = y0 + 9;
    for (const [x, wide] of windows) {
      if (x + wide < x0 - 8 || x > x1 + 8) continue;
      for (let row = 0; row < 26; row += 1) {
        if ((row * 5 + field.i) % 7 < (row > 13 ? 3 : 1)) continue; // broken, as every light on water
        const off = Math.round(Math.sin(now() * 3 + row * 1.3) * (0.6 + row * 0.05 + shake * 5));
        const narrow = 2 + Math.round(row * 0.13 + Math.sin(now() * 5 + row * 2.1 + x * 0.05) * 1.2);
        if (wide - narrow * 2 > 0) dot(x + off + narrow, top + row, wide - narrow * 2, 1, WARM[row < 8 ? 0 : row < 17 ? 1 : 2]);
      }
    }
  }

  return {
    fields,
    /** Something falls into the water there. */
    splash(x, y, strong = 1) {
      const field = fields.find((one) => isIn(one, x, y));
      if (field) field.waves.push({ x, y, since: life.time, strong });
      return Boolean(field);
    },
    draw(windows) {
      freshen();
      const me = life.me();
      for (const field of fields) {
        const [x0, y0, x1, y1] = field.box;
        field.waves = field.waves.filter(({ since }) => life.time - since < SHAKES + RINGS.count * RINGS.every);
        follow(field, me);
        if (x1 < view.left || x0 > view.left + view.width || y1 < view.top || y0 > view.top + view.height) continue;
        const shake = still ? 0 : shakeOf(field);
        g.save();
        g.beginPath();
        g.rect(x0, y0, field.width, field.height);
        g.clip();
        drawStars(field);
        drawWindows(field, windows, shake);
        drawMoon(field, shake);
        drawRings(field);
        g.drawImage(field.cover, x0, y0);
        g.restore();
      }
    },
    /** Where the dark has to let something through: the middle of every moon. */
    moons: () => fields.map(({ at }) => at),
    clampTo: (i, x, y) => [clamp(x, fields[i].box[0], fields[i].box[2]), clamp(y, fields[i].box[1], fields[i].box[3])],
  };
}
