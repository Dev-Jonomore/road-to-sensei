// src/scene/pixel/door.js: the sliding door of the tea shop, the same one seen from outside and from the room.
//
// Two halves that part to both sides, with a curtain in front of them. createSlide() is how far they are open and
// how the curtain swings, without drawing anything. createDoor() draws a door of any size in whole cells.
const OPENS = 0.3; // seconds
const SHUTS = 0.35;
const LINGERS = 0.06; // seconds without anybody in it before it shuts
const FADES = 0.7; // seconds until the paper is lit or dark
const BOUNCE = 0.1; // of the way: with eleven cells that is one
const PUSH = { pull: 480, brake: 40 }; // the curtain, while somebody parts it
const SWING = { pull: 160, brake: 9 }; // and when it swings back
const WALK = { every: 15, speed: 7 }; // the shadow behind the paper: seconds from one to the next, cells a second

/** So far that somebody fits through. */
export const WIDE = 0.8;

// All of them are out of ground.png.
const EDGE = "#070315";
const WOOD = { light: "#bf4b3c", middle: "#902f41", dark: "#62222f", deep: "#421131" };
const PAPER = { lit: ["#de8449", "#c67042", "#a05238"], dark: ["#482d4c", "#3b2c4e", "#341a4d"], bars: ["#7c2c39", "#2b1834"] };
const INSIDE = {
  wall: ["#a05238", "#7a3a32", "#58282c", "#3e1a28"], floor: ["#c67042", "#a05238", "#7a3a32", "#58282c"], seam: "#371427",
  plank: "#c86144", under: "#2b1221", cup: "#f0cda0", shade: "#b69c86", flame: "#fdef8a", lantern: "#fdc655", rib: "#de8449",
};
const LIGHT = "255, 138, 42";

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const soft = (t) => t * t * (3 - 2 * t);
const towards = (value, goal, step) => value + clamp(goal - value, -step, step);
/** Always the same number between 0 and 1 for the same n. */
const chance = (n) => Math.abs(Math.sin(n * 127.1 + 11.7) * 43758.5) % 1;

/** @returns { open, curtain, lit, hangs, tick, openAtOnce }. open: 0 to 1, for a moment a bit more. curtain: 1 is parted */
export function createSlide({ lit = 1, hangs = 1 } = {}) {
  let move = { from: 0, to: 0, at: 1, long: 1 };
  let unused = 0;
  let speed = 0;
  const slide = {
    open: 0, curtain: 0, lit, hangs,
    /**
     * @param now { wants: somebody is on his way, passes: somebody is in the curtain, isLit, isHung }
     * @returns true when it begins to open, false when it begins to shut, otherwise null
     */
    tick(step, { wants, passes, isLit = true, isHung = true }) {
      slide.lit = towards(slide.lit, Number(isLit), step / FADES);
      slide.hangs = towards(slide.hangs, Number(isHung), step / FADES);
      const { pull, brake } = passes ? PUSH : SWING;
      speed += ((Number(passes) - slide.curtain) * pull - speed * brake) * step;
      slide.curtain += speed * step;

      unused = wants ? 0 : unused + step;
      const to = wants || (move.to && unused < LINGERS) ? 1 : 0;
      const turns = to !== move.to;
      if (turns) move = { from: slide.open, to, at: 0, long: (to ? OPENS : SHUTS) * Math.sqrt(Math.abs(to - slide.open)) };
      move.at = Math.min(1, move.at + step / move.long);
      const past = to ? BOUNCE * (1 - move.from) : 0;
      const way = !past ? soft(move.at) : move.at < 0.8 ? soft(move.at / 0.8) * (1 + past) : 1 + past * (1 - (move.at - 0.8) / 0.2);
      slide.open = move.from + (to - move.from) * way;
      return turns ? Boolean(to) : null;
    },
    /** Somebody is already in it when the picture begins. */
    openAtOnce() {
      move = { from: 1, to: 1, at: 1, long: 1 };
      [slide.open, slide.curtain] = [1, 1];
    },
  };
  return slide;
}

const sheet = (width, height) => {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const c = canvas.getContext("2d");
  const dot = (x, y, wide, tall, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, wide, tall);
  };
  return { canvas, c, dot };
};

/**
 * @param shape { box: [x, y, width, height], curtain, stays, lattice: [cells from bar to bar, and down], inside, spill, shadow }
 *   curtain: { image, at: [x, y], halves: [[left, width], [left, width]], rows: [row of the image, ...] }
 *   stays: how many cells of each half one still sees when it is open
 *   inside: also paints what is behind it. spill: how far its light falls, in cells. shadow: somebody passes behind the paper
 * @returns { back(g, slide), light(g, slide), halves(g, slide, time), cloth(g, slide), within(g, paint) }
 */
export function createDoor({ box: [left, top, width, height], curtain, stays = 1, lattice, inside = false, spill = 0, shadow = false }) {
  const half = width / 2;
  const board = Math.round(height / 4);
  const paper = height - board - 2; // rows, below the rail
  const stile = Math.max(2, Math.round(half / 9)); // where the two meet, the grip is in there
  const [across, down] = lattice ?? [Math.floor((half - stile) / 2), 5];
  const mask = sheet(width, height);

  function paint(shades, bars) {
    const { canvas, dot } = sheet(width, height);
    dot(0, 0, width, height, EDGE);
    for (const from of [0, half]) {
      dot(from, 0, half, height - 1, WOOD.middle);
      dot(from, 0, half, 1, WOOD.light);
      for (let y = 1; y <= paper; y += 1) {
        for (let i = 1; i < half - stile; i += 1) { // from the outside to the middle
          const x = from ? width - 1 - i : i;
          // The light is behind the middle of the door. In steps, as everything here.
          const far = Math.hypot((x + 0.5 - half) / (half * 1.15), (y - paper * 0.62) / (paper * 0.85));
          const bar = i % across === 0 || y % down === 0;
          dot(x, y, 1, 1, bar ? bars : shades[far < 0.55 ? 0 : far < 0.95 ? 1 : 2]);
          if (!bar) mask.dot(x, y, 1, 1, "#000");
        }
      }
      const low = paper + 1;
      dot(from + 1, low, half - 2, 1, WOOD.light);
      dot(from + 1, low + 1, half - 2, board - 1, WOOD.dark);
      for (let x = from + 3; x < from + half - 2; x += 4) dot(x, low + 2, 1, board - 3, WOOD.deep);
      const at = from ? from : half - stile;
      dot(at, 1, stile, height - 2, WOOD.middle);
      dot(from ? from : half - 1, 1, 1, height - 2, from ? WOOD.middle : WOOD.deep); // one of them a bit in front of the other
      // The grip: a dark hollow with a light rim below.
      const grip = Math.round(height * 0.6);
      dot(from ? from + 1 : at, grip, stile - 1, 4, EDGE);
      dot(from ? from + 1 : at, grip + 4, stile - 1, 1, WOOD.light);
      dot(from ? width - 1 : 0, 0, 1, height, EDGE);
    }
    return canvas;
  }
  const lit = paint(PAPER.lit, PAPER.bars[0]);
  const dark = paint(PAPER.dark, PAPER.bars[1]);

  /** A bit of the shop: a lantern on the left, a shelf with cups on the right, the floor. */
  function paintInside() {
    const { canvas, dot } = sheet(width, height);
    const ground = height - 9;
    const lamp = [5, 16];
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const far = Math.hypot(x - lamp[0], (y - lamp[1]) * (y < ground ? 1 : 0.7)) / 17;
        const step = far < 0.35 ? 0 : far < 0.62 ? 1 : far < 0.95 ? 2 : 3;
        dot(x, y, 1, 1, y < ground ? INSIDE.wall[step] : INSIDE.floor[step]);
      }
    }
    dot(0, ground - 1, width, 1, INSIDE.under);
    for (const y of [ground + 1, ground + 4]) dot(0, y, width, 1, INSIDE.seam);
    [[4, 1, 1], [13, 1, 1], [8, 2, 2], [18, 2, 2], [3, 5, 4], [14, 5, 4]].forEach(([x, y, tall]) => dot(x, ground + y, 1, tall, INSIDE.seam));
    for (const y of [17, 23]) {
      dot(11, y, width - 12, 1, INSIDE.plank);
      dot(11, y + 1, width - 12, 1, INSIDE.under);
    }
    for (const [x, y] of [[12, 17], [16, 17], [13, 23], [17, 23]]) {
      dot(x, y - 2, 3, 2, INSIDE.cup);
      dot(x + 2, y - 2, 1, 2, INSIDE.shade);
    }
    dot(lamp[0], 0, 1, lamp[1] - 3, INSIDE.under);
    dot(lamp[0] - 2, lamp[1] - 3, 5, 7, INSIDE.lantern);
    dot(lamp[0] - 1, lamp[1] - 2, 3, 5, INSIDE.flame);
    for (const y of [-3, 0, 3]) dot(lamp[0] - 2, lamp[1] + y, 5, 1, INSIDE.rib);
    return canvas;
  }
  const room = inside ? paintInside() : null;

  // Somebody with a teapot, looking right: [x, y, width, height] from the middle of the head.
  const WHO = [[-3, 0, 6, 1], [-4, 1, 8, 4], [-3, 5, 6, 1], [-5, 6, 9, 2], [-6, 8, 10, 20], [4, 9, 4, 2], [8, 7, 5, 4], [9, 6, 3, 1], [13, 7, 2, 1], [12, 8, 2, 2]];
  const shade = sheet(width, height);
  function drawShadow(g, slide, time, paint) {
    const n = Math.floor(time / WALK.every);
    const since = time - (n + chance(n) * 0.33) * WALK.every;
    const back = n % 2; // once to the right, once to the left
    const x = Math.round(since * WALK.speed) - 15;
    const strength = slide.lit * (1 - Math.min(1, slide.open * 2));
    if (since < 0 || x > width + 8 || strength <= 0) return;
    const y = Math.round(height * 0.37) + (x % 6 > 2 ? 1 : 0);
    shade.c.globalCompositeOperation = "source-over";
    shade.c.clearRect(0, 0, width, height);
    for (const [dx, dy, wide, tall] of WHO) shade.dot(back ? width - x - dx - wide : x + dx, y + dy, wide, tall, "#2b0d28");
    shade.c.globalCompositeOperation = "destination-in";
    shade.c.drawImage(mask.canvas, 0, 0);
    g.globalAlpha = 0.55 * strength;
    paint(shade.canvas);
    g.globalAlpha = 1;
  }

  /** The cloth by itself: what is nearly black around it is not part of it. */
  function cut({ image, rows }) {
    const { canvas, c } = sheet(image.width, rows.length);
    rows.forEach((row, y) => c.drawImage(image, 0, row, image.width, 1, 0, y, image.width, 1));
    const pixels = c.getImageData(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < pixels.data.length; i += 4) if (Math.max(...pixels.data.subarray(i, i + 3)) < 72) pixels.data[i + 3] = 0;
    c.putImageData(pixels, 0, 0);
    return canvas;
  }
  const cloth = curtain && cut(curtain);

  const within = (g, draw) => {
    g.save();
    g.beginPath();
    g.rect(left, top, width, height);
    g.clip();
    draw();
    g.restore();
  };

  const gapOf = ({ open }) => Math.round(open * (half - stays)); // cells each half has moved

  return {
    within,

    /** What one sees through it. */
    back(g, slide) {
      if (!room || !gapOf(slide)) return;
      g.drawImage(room, left, top);
      g.fillStyle = `rgba(8, 1, 29, ${0.72 * (1 - slide.lit)})`;
      g.fillRect(left, top, width, height);
    },

    /** Its light on the ground: first on the step, then on the stones, and both get wider with the gap. */
    light(g, slide) {
      const gap = gapOf(slide);
      const power = Math.min(1, slide.open) * (0.3 + 0.7 * slide.lit);
      if (!gap || !spill) return;
      const middle = left + half;
      g.globalCompositeOperation = "lighter";
      for (let row = 0; row < spill; row += 1) {
        const comes = clamp(power * 2.2 - (row / spill) * 1.2, 0, 1); // the far rows come last
        const alpha = comes * (1 - row / spill) * 0.42;
        if (alpha <= 0.01) continue;
        const wide = gap * (0.9 + (row / spill) * 0.5) + (chance(row) - 0.5) * 5 * (row / spill);
        g.fillStyle = `rgba(${LIGHT}, ${(alpha / 3).toFixed(3)})`;
        for (const part of [1.1, 0.85, 0.55]) {
          const reach = Math.round(wide * part);
          if (reach > 0) g.fillRect(middle - reach, top + height + row, reach * 2, 1);
        }
      }
      g.globalCompositeOperation = "source-over";
    },

    halves(g, slide, time = 0) {
      const gap = gapOf(slide);
      const both = (image) => {
        g.drawImage(image, 0, 0, half, height, left - gap, top, half, height);
        g.drawImage(image, half, 0, half, height, left + half + gap, top, half, height);
      };
      within(g, () => {
        if (slide.lit < 1) both(dark);
        g.globalAlpha = slide.lit;
        if (slide.lit > 0) both(lit);
        g.globalAlpha = 1;
        if (shadow) drawShadow(g, slide, time, both);
      });
    },

    /** Each half of the cloth is pushed to its side, at the hem more than at the rod. */
    cloth(g, slide) {
      if (!cloth) return;
      const tall = Math.round(cloth.height * slide.hangs);
      const [x, y] = curtain.at;
      if (Math.abs(slide.curtain) < 0.03) { // it hangs still
        if (tall) g.drawImage(cloth, 0, 0, cloth.width, tall, x, y, cloth.width, tall);
        return;
      }
      const folds = `rgba(20, 2, 24, ${(clamp(slide.curtain, 0, 1) * 0.4).toFixed(2)})`;
      for (let row = 0; row < tall; row += 1) {
        const pushed = slide.curtain * (0.3 + 0.7 * ((row + 1) / cloth.height));
        curtain.halves.forEach(([from, wide], i) => {
          const narrow = clamp(wide - Math.round(pushed * wide * 0.6), 2, wide + 2);
          const at = x + from + (i ? wide - narrow : 0);
          g.drawImage(cloth, from, row, wide, 1, at, y + row, narrow, 1);
          // It lies in folds then.
          g.fillStyle = folds;
          for (let fold = 2; fold < narrow - 1; fold += 3) g.fillRect(at + fold, y + row, 1, 1);
        });
      }
    },
  };
}
