// src/brush/ink.js: what the brush does, and what the ink does on the paper. No drawing and no browser in here:
// strokes go in, and `shade` holds what every cell of the sheet looks like.
//
// Lengths are cells, times are seconds.
export const WIDTH = 104;
export const HEIGHT = 144;

const BRUSH = {
  thin: 1.35, // radius of a very fast stroke
  fat: 5.4, // radius of a slow one
  blob: 6.9, // radius when it is held down in one place
  turning: 165, // the speed halfway between the two
  load: 480, // how far one dip lasts
  strand: 2.1, // strands of hair side by side, this wide: each runs dry on its own
};
const DRYING = 4.3;
const DAMP = 1.3; // the last part of it, when it no longer shines
/** What a cell can look like. 1 to 3 is dry ink from pale to black, the rest is still wet. */
export const LOOK = { paper: 0, pale: 1, middle: 2, black: 3, damp: 4, wet: 5, shine: 6 };

/** The same "random" number for the same place, every time. */
function chance(x, y, z = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** The same, without jumps: for what changes slowly along a stroke or along a fibre. */
function drift(x, y, z = 0) {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [x - i, y - j];
  const [s, t] = [u * u * (3 - 2 * u), v * v * (3 - 2 * v)];
  const top = chance(i, j, z) * (1 - s) + chance(i + 1, j, z) * s;
  return top * (1 - t) + (chance(i, j + 1, z) * (1 - s) + chance(i + 1, j + 1, z) * s) * t;
}
const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const near = (length) => 1 - Math.exp(-length);

export class Ink {
  /** `scale` makes the brush smaller, `spread` 0 keeps the ink where it lands. */
  constructor({ width = WIDTH, height = HEIGHT, scale = 1, spread = 1, load = BRUSH.load } = {}) {
    Object.assign(this, { width, height, scale, spread, load });
    const cells = width * height;
    this.ink = new Float32Array(cells); // how much is on a cell, 0 to 1
    this.wet = new Float32Array(cells); // seconds until it's dry
    this.reach = new Float32Array(cells); // how far it still creeps into the paper
    this.wait = new Float32Array(cells); // until it does
    this.owner = new Int32Array(cells); // which stroke it's from. Below 0 is a paw
    this.shade = new Uint8Array(cells);
    this.live = new Int32Array(cells); // the cells that still change: only these are looked at
    this.isLive = new Uint8Array(cells);
    this.fibre = new Float32Array(cells);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        // Long thin fibres, lying a little askew.
        this.fibre[y * width + x] = drift(x / 7 + y / 40, y * 0.9 - x / 9, 7) * 0.88 + chance(x, y, 5) * 0.12;
      }
    }
    this.liveCount = 0;
    this.strokes = 0;
    this.stroke = null;
    this.changed = true; // somebody has to draw it again
  }

  clear() {
    for (const list of [this.ink, this.wet, this.reach, this.wait, this.owner, this.shade, this.isLive]) list.fill(0);
    this.liveCount = 0;
    this.strokes = 0;
    this.stroke = null;
    this.changed = true;
  }

  get empty() {
    return !this.ink.some((amount) => amount > 0);
  }

  // ---- the brush

  /** The brush touches the paper. `force` is a pen's pressure from 0 to 1, or null for a finger. */
  press(x, y, time, force = null) {
    this.strokes += 1;
    this.stroke = {
      id: this.strokes, time, force, x, y, midX: x, midY: y, speed: 0, radius: 1.5 * this.scale, left: 1, way: 0,
      tipX: x, tipY: y, dirX: 0, dirY: 0,
      // The hair lies down toward the lower right, as if a right hand held it. Later it trails behind.
      bellyX: x + 0.6 * this.scale, bellyY: y + 0.6 * this.scale,
    };
    this.stamp(1);
  }

  /** The brush moves. Between three points it takes a curve, so a fast finger leaves no corners. */
  move(x, y, time, force = null) {
    const s = this.stroke;
    if (!s) return;
    const way = Math.hypot(x - s.x, y - s.y);
    const took = clamp(time - s.time, 0.001, 0.1);
    if (way < 0.05) return;
    s.speed += (way / took - s.speed) * near(took / 0.045);
    s.force = force;
    const [toX, toY] = [(s.x + x) / 2, (s.y + y) / 2];
    this.curve(s.midX, s.midY, s.x, s.y, toX, toY, took);
    Object.assign(s, { x, y, midX: toX, midY: toY, time });
  }

  /** Called with every picture while the finger is down: the brush catches up, and a brush that rests gets fat. */
  rest(time, seconds) {
    const s = this.stroke;
    if (!s || time - s.time < 0.06) return;
    s.speed *= Math.exp(-seconds / 0.07);
    if (s.midX !== s.x || s.midY !== s.y) {
      this.curve(s.midX, s.midY, (s.midX + s.x) / 2, (s.midY + s.y) / 2, s.x, s.y, seconds);
      Object.assign(s, { midX: s.x, midY: s.y });
    } else {
      this.grow(0, seconds);
      this.stamp(1);
    }
  }

  /** The brush leaves the paper: in motion it leaves a pointed tail. */
  lift() {
    const s = this.stroke;
    if (!s) return;
    this.curve(s.midX, s.midY, (s.midX + s.x) / 2, (s.midY + s.y) / 2, s.x, s.y, 0.004);
    const tail = s.speed > 45 ? clamp(s.speed * 0.05, 3, 17) * Math.sqrt(this.scale) : 0;
    const from = s.radius;
    for (let way = 0.6; way < tail; way += 0.6) {
      s.radius = from * (1 - way / tail) ** 0.85;
      s.way += 0.6;
      this.follow(s.tipX + s.dirX * 0.6, s.tipY + s.dirY * 0.6);
      this.stamp(1 - way / tail);
    }
    this.stroke = null;
  }

  curve(x0, y0, x1, y1, x2, y2, seconds) {
    const s = this.stroke;
    const length = Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.max(1, Math.ceil(length / 0.6));
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      const x = (1 - t) * (1 - t) * x0 + 2 * t * (1 - t) * x1 + t * t * x2;
      const y = (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * y1 + t * t * y2;
      const way = Math.hypot(x - s.tipX, y - s.tipY);
      this.grow(way, seconds / steps);
      s.way += way;
      s.left = Math.max(0, s.left - (way * (0.45 + 0.55 * s.radius / (BRUSH.fat * this.scale))) / this.load);
      if (way > 0.01) {
        const turn = near(way / 2.5);
        s.dirX += ((x - s.tipX) / way - s.dirX) * turn;
        s.dirY += ((y - s.tipY) / way - s.dirY) * turn;
      }
      this.follow(x, y);
      this.stamp(1);
    }
  }

  /** The width goes where the speed wants it, but hair takes a moment to bend. */
  grow(way, seconds) {
    const s = this.stroke;
    let wanted = BRUSH.thin + (BRUSH.fat - BRUSH.thin) / (1 + (s.speed / BRUSH.turning) ** 1.6);
    let pace = way / 5 + seconds / 0.11;
    if (s.speed < 10 && way < 0.2) {
      wanted = BRUSH.blob;
      pace = seconds / 0.28;
    }
    if (s.force !== null) wanted *= 0.3 + 1.15 * s.force;
    s.radius += (wanted * this.scale - s.radius) * near(pace);
  }

  /** The belly of the brush is pulled behind the tip, as on a short string. */
  follow(x, y) {
    const s = this.stroke;
    Object.assign(s, { tipX: x, tipY: y });
    const string = s.radius * 0.75;
    const [dx, dy] = [s.bellyX - x, s.bellyY - y];
    const far = Math.hypot(dx, dy);
    if (far > string) {
      s.bellyX = x + (dx / far) * string;
      s.bellyY = y + (dy / far) * string;
    }
  }

  /** One print of the brush: a drop with its point at the tip. */
  stamp(strength) {
    const s = this.stroke;
    const radius = s.radius;
    if (s.way < 1.5) { // it has only just come down
      s.bellyX = s.tipX + radius * 0.5;
      s.bellyY = s.tipY + radius * 0.5;
    }
    const point = radius * 0.5;
    let [ax, ay] = [s.tipX - s.bellyX, s.tipY - s.bellyY];
    const length = Math.hypot(ax, ay) || 1;
    ax /= length;
    ay /= length;
    const hurry = clamp((s.speed / this.scale - 210) / 900, 0, 0.42);
    const full = Math.max(0.3, s.left - hurry) * (0.55 + 0.45 * strength);
    const lanes = Math.max(1, Math.round((2 * radius) / BRUSH.strand));
    const slow = 1 / (1 + s.speed / 130);
    const body = 0.93 - 0.36 * clamp((s.speed / this.scale - 50) / 330) - 0.3 * (1 - full);
    const [left, right] = [Math.min(s.tipX - point, s.bellyX - radius), Math.max(s.tipX + point, s.bellyX + radius)];
    const [top, bottom] = [Math.min(s.tipY - point, s.bellyY - radius), Math.max(s.tipY + point, s.bellyY + radius)];
    for (let y = Math.max(0, Math.floor(top)); y <= Math.min(this.height - 1, Math.floor(bottom)); y += 1) {
      for (let x = Math.max(0, Math.floor(left)); x <= Math.min(this.width - 1, Math.floor(right)); x += 1) {
        const [dx, dy] = [x + 0.5 - s.bellyX, y + 0.5 - s.bellyY];
        const along = clamp(dx * ax + dy * ay, 0, length);
        const across = dx * -ay + dy * ax;
        const size = radius + (point - radius) * (along / length);
        const [ox, oy] = [dx - ax * along, dy - ay * along];
        const out = Math.sqrt(ox * ox + oy * oy);
        // A hair's breadth never vanishes, even if it passes between the middles of two cells.
        if (out > Math.max(size, 0.55)) continue;
        const i = y * this.width + x;
        const lane = Math.floor((across / radius * 0.5 + 0.5) * lanes) - (lanes >> 1);
        if (full < 0.88) {
          // A thin brush is pressed together: its middle strand goes on for longer.
          const thirst = chance(lane, s.id, 3) * 0.66 + drift(lane * 5.3, s.way / 24, s.id) * 0.42 + this.fibre[i] * 0.1;
          if (thirst > full * 1.16 + (lanes < 4 && lane === 0 ? 0.35 : 0)) continue;
        }
        const amount = clamp(body + (drift(lane * 3.7, s.way / 31, s.id + 50) - 0.5) * 0.4, 0.2, 1);
        this.drop(i, amount, s.id, DRYING * (0.55 + 0.35 * slow + 0.25 * this.fibre[i]), (0.6 + 1.1 * slow) * full * this.spread);
      }
    }
  }

  /** Ink lands on one cell. Over another stroke it gets darker, within its own it doesn't. */
  drop(i, amount, id, wet, reach) {
    if (this.owner[i] === id) this.ink[i] = Math.max(this.ink[i], amount);
    else {
      this.ink[i] = this.ink[i] > 0 ? Math.min(1, Math.max(this.ink[i], amount) + 0.28) : amount;
      this.owner[i] = id;
      this.reach[i] = reach;
      this.wait[i] = 0.06 + 0.3 * chance(i, id, 2);
    }
    this.wet[i] = Math.max(this.wet[i], wet);
    this.wake(i);
  }

  wake(i) {
    if (!this.isLive[i]) {
      this.isLive[i] = 1;
      this.live[this.liveCount] = i;
      this.liveCount += 1;
    }
    this.changed = true;
  }

  // ---- the ink

  /** Time passes on the paper. With `drying` off the ink stays wet: the cat is on its way. */
  step(seconds, drying = true) {
    const { width, height } = this;
    const count = this.liveCount;
    for (let n = 0; n < count; n += 1) {
      const i = this.live[n];
      if (this.reach[i] > 0) {
        this.wait[i] -= seconds;
        if (this.wait[i] <= 0) {
          const [x, y] = [i % width, Math.floor(i / width)];
          const left = this.reach[i];
          this.reach[i] = 0;
          if (x > 0) this.creep(i, i - 1, left, 0.62);
          if (x < width - 1) this.creep(i, i + 1, left, 0.62);
          if (y > 0) this.creep(i, i - width, left, 0.85);
          if (y < height - 1) this.creep(i, i + width, left, 0.85);
        }
      }
      if (drying && this.wet[i] > 0) this.wet[i] = Math.max(0, this.wet[i] - seconds);
    }
    let kept = 0;
    for (let n = 0; n < this.liveCount; n += 1) {
      const i = this.live[n];
      const shade = this.look(i);
      if (shade !== this.shade[i]) {
        this.shade[i] = shade;
        this.changed = true;
      }
      if (this.wet[i] > 0 || this.reach[i] > 0) {
        this.live[kept] = i;
        kept += 1;
      } else this.isLive[i] = 0;
    }
    this.liveCount = kept;
  }

  creep(from, to, left, price) {
    if (this.ink[to] > 0) return;
    const rest = left - price - (1 - this.fibre[to]) * 1.1;
    if (rest < 0) return;
    // Never a single hair of ink sticking out: three of the eight cells around it have some already.
    let around = 0;
    for (const side of [-1, 1, -this.width, this.width, -this.width - 1, -this.width + 1, this.width - 1, this.width + 1]) around += this.ink[to + side] > 0;
    if (around < 3) return;
    this.ink[to] = this.ink[from] * (rest > 0.35 ? 0.95 : 0.74);
    this.owner[to] = this.owner[from];
    this.wet[to] = this.wet[from] * 0.85;
    this.reach[to] = rest;
    this.wait[to] = 0.07 + 0.12 * chance(to, 1);
    this.wake(to);
  }

  look(i) {
    const wet = this.wet[i];
    if (wet <= 0) return this.dry(i);
    if (wet < DAMP) return LOOK.damp;
    // Light from the upper left lies on the inner edge of what's wet.
    const up = i - this.width - 1;
    if (this.ink[i] > 0.6 && up >= 0 && wet > DAMP + 0.5 && this.wet[up] > DAMP && !(this.wet[up - this.width - 1] > DAMP)) {
      if (drift((i % this.width) / 3, Math.floor(i / this.width) / 3, 9) > 0.46) return LOOK.shine;
    }
    return LOOK.wet;
  }

  dry(i) {
    const amount = this.ink[i];
    return amount <= 0 ? LOOK.paper : amount < 0.46 ? LOOK.pale : amount < 0.74 ? LOOK.middle : LOOK.black;
  }

  /** Is there ink near this point that comes off on a paw? */
  isWet(x, y, radius = 2.5) {
    for (let v = Math.floor(y - radius); v <= y + radius; v += 1) {
      for (let h = Math.floor(x - radius); h <= x + radius; h += 1) {
        if (h < 0 || v < 0 || h >= this.width || v >= this.height) continue;
        const i = v * this.width + h;
        if (this.wet[i] > 0.25 && this.owner[i] > 0) return true;
      }
    }
    return false;
  }

  /** A paw print. It's drawn for a cat that walks down to the right, `toX` and `toY` (1 or -1) turn it. */
  paw(x, y, toX, toY, strength) {
    for (let v = 0; v < PAW.length; v += 1) {
      for (let h = 0; h < PAW.length; h += 1) {
        if (PAW[v][h] === ".") continue;
        const [px, py] = [Math.round(x) + (h - 3) * toX, Math.round(y) + (v - 3) * toY];
        if (px < 0 || py < 0 || px >= this.width || py >= this.height) continue;
        const i = py * this.width + px;
        if (this.ink[i] > strength) continue;
        this.ink[i] = strength;
        this.owner[i] = -1;
        this.wet[i] = DAMP + 1.1 * strength;
        this.reach[i] = 0;
        this.wake(i);
      }
    }
  }

  // ---- to keep it

  /** Everything dry at once, as it will look in a moment. */
  settle() {
    for (let i = 0; i < 600 && this.liveCount; i += 1) this.step(1 / 60);
  }

  /** The sheet in two bits a cell: four cells a byte, three bytes in four letters. */
  pack() {
    const copy = new Ink(this);
    for (const name of ["ink", "wet", "reach", "wait", "owner", "shade", "live", "isLive"]) copy[name].set(this[name]);
    copy.liveCount = this.liveCount;
    copy.settle();
    let text = "";
    for (let i = 0; i < copy.shade.length; i += 12) {
      let bits = 0;
      for (let k = 0; k < 12; k += 1) bits = bits * 4 + (copy.shade[i + k] ?? 0);
      for (let k = 18; k >= 0; k -= 6) text += LETTERS[Math.floor(bits / 2 ** k) % 64];
    }
    return text;
  }

  unpack(text) {
    this.clear();
    const values = [...text].map((letter) => LETTERS.indexOf(letter));
    if (values.length !== Math.ceil(this.shade.length / 12) * 4 || values.includes(-1)) throw new TypeError("This isn't a sheet of paper.");
    for (let i = 0; i < this.shade.length; i += 1) {
      const shade = (values[Math.floor(i / 3)] >> (4 - 2 * (i % 3))) & 3;
      this.shade[i] = shade;
      this.ink[i] = [0, 0.38, 0.6, 0.9][shade];
    }
  }
}
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const PAW = [
  ".##..##.",
  "####.##.",
  "#####...",
  "#####.##",
  ".###..##",
  "........",
  "##.##...",
  "##.##...",
];
