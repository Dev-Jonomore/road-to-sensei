// src/scene/pixel/kata/yard.js: the three straw dummies in front of the dojo from close up, for a round of flashcards. They stand right
// above the three answers. Everything in it is painted: the yard and the dummies are those of ../places/dojo/, and you are me_*.png.
import { BELTS } from "../belts.js";
import { layer, load } from "../outside/people.js";
import { PLACES as DOJO } from "../places/dojo/places.js";
import { FRAME, FRAMES, loadMe } from "./figures.js";

const WIDE = 159, TALL = 118;    // cells: three times as far as it is from one dummy to the next
const CORNER = { x: 98, y: 214 }; // what you see of ground.png
const NAMES = ["dummy_1", "dummy_2", "dummy_3"];
const COLUMN = 53;
const middleOf = (n) => COLUMN * n + 26;
const YOU = 114, NEAR = 104;     // where your feet are, and where they are when you cut
const BOARD = { x: 10, y: 21 };  // the number on a dummy's board, from the dummy's corner
const DIGITS = [
  ["..##..", ".###..", "..##..", "..##..", "..##..", "..##..", ".####."],
  [".####.", "##..##", "....##", "...##.", "..##..", ".##...", "######"],
  [".####.", "##..##", "....##", "..###.", "....##", "##..##", ".####."],
];
// Seconds since you've chosen: you're there, the sword comes down, you see what it did. And how long the next ones take to stand there.
const STEPS = { there: 0.13, cut: 0.24, over: 0.75, stands: 0.28 };
const TRAIL = { from: [11, -37], to: [-10, -12], lasts: 0.2 }; // over the dummy, from the middle of its foot
const STRAW = ["#f2b04a", "#d9822b", "#ffdd86"], INK = "#4a2413", GOLD = "#ffe08a";
const SPLASH = "#8fa6e8", FLAKE = "#ffffff";

const clamp = (share) => Math.min(1, Math.max(0, share));
const ease = (share) => 0.5 - Math.cos(Math.PI * clamp(share)) / 2;
const chance = (n) => Math.abs(Math.sin(n * 127.1 + 311.7) * 43758.5453) % 1;

/**
 * @param still   nobody runs and nothing flies, for whoever asked their device for less motion
 * @param weather "rain", "snow" or "clear", see shared/weather.js
 */
export function createYard(canvas, { still, skin, belt, weather }) {
  canvas.width = WIDE;
  canvas.height = TALL;
  const g = canvas.getContext("2d");
  let art = null; // { behind, things, me }
  let isNumbered = false;
  let shown = -9;  // when these three were put up
  let last = null; // { n, isRight, right, at } what you've cut down, or tried to
  let bowed = -9;
  let straw = [];  // { x, y, dx, dy, at, color }
  let frame = 0;
  const now = () => performance.now() / 1000;
  const dot = (x, y, wide, tall, color) => {
    g.fillStyle = color;
    g.fillRect(Math.round(x), Math.round(y), wide, tall);
  };

  function drawNumber(n, left, top, color) {
    DIGITS[n].forEach((row, y) => [...row].forEach((cell, x) => { if (cell === "#") dot(left + x, top + y, 1, 1, color); }));
  }

  function drawDummy(n, time) {
    const { cut: [x, y, wide, tall], at: [left, top], foot } = DOJO.things[NAMES[n]];
    const since = last ? time - last.at : -1;
    const isHit = last?.n === n && since >= (still ? 0 : STEPS.cut);
    const [atX, atY] = [left - CORNER.x, top - CORNER.y];
    if (isHit && last.isRight) {
      const [cx, cy, cwide, ctall] = DOJO.things.dummy_cut.cut;
      const [dx, dy] = DOJO.dummy_cut.offset;
      const middle = middleOf(n);
      g.save();
      if (n === 2) { // its upper half falls to the other side, or it would lie outside of the picture
        g.translate(middle * 2 + 1, 0);
        g.scale(-1, 1);
      }
      g.drawImage(art.things, cx, cy, cwide, ctall, middle + dx, foot - CORNER.y + dy, cwide, ctall);
      g.restore();
      return;
    }
    const rises = still ? 1 : ease((time - shown - n * 0.05) / STEPS.stands); // out of the ground, as if somebody had pushed it up
    const up = Math.round(tall * rises);
    const sways = isHit && !still && since < STEPS.over ? Math.round(Math.sin(since * 46) * 2 * (1 - since / STEPS.over)) : 0;
    g.drawImage(art.things, x, y, wide, up, atX + sways, atY + tall - up, wide, up);
    if (!isNumbered || rises < 1) return;
    const isIt = last && !last.isRight && last.right === n && since >= (still ? 0 : STEPS.cut);
    if (isIt) { // this one it would have been
      dot(atX + 3, atY + 20, 20, 9, GOLD);
      if (still || Math.floor(time * 4) % 2) [[1, 18, 24, 1], [1, 30, 24, 1], [0, 19, 1, 11], [25, 19, 1, 11]].forEach(([bx, by, bw, bh]) => dot(atX + bx, atY + by, bw, bh, GOLD));
    }
    drawNumber(n, atX + BOARD.x + sways, atY + BOARD.y, INK);
  }

  function drawYou(time) {
    const since = last ? time - last.at : Infinity;
    const isBusy = since < STEPS.over;
    const share = still ? Number(isBusy) : isBusy ? ease(since / STEPS.there) : 1 - ease((since - STEPS.over) / 0.25);
    const x = last ? middleOf(1) + (middleOf(last.n) - middleOf(1)) * share : middleOf(1);
    const y = last ? YOU + (NEAR - YOU) * share : YOU;
    const name = time - bowed < 1.1 ? "bow" : !isBusy || (!still && since < STEPS.there) ? "ready" : !still && since < STEPS.cut ? "U" : last.isRight ? "D" : "stumble";
    g.drawImage(art.me, FRAMES.indexOf(name) * FRAME.width, 0, FRAME.width, FRAME.height, Math.round(x) - FRAME.middle, Math.round(y) - FRAME.foot, FRAME.width, FRAME.height);
  }

  function drawTrail(time) {
    const since = last ? time - last.at - STEPS.cut + 0.05 : -1;
    if (still || since < 0 || since > TRAIL.lasts) return;
    const [head, tail] = [clamp(since / 0.07), clamp((since - 0.06) / 0.14)];
    const foot = DOJO.things[NAMES[last.n]].foot - CORNER.y;
    const [light, , dark] = BELTS[belt] ?? BELTS.white;
    for (let n = 0; n <= 24; n += 1) {
      const at = n / 24;
      if (at < tail || at > head) continue;
      const x = middleOf(last.n) + TRAIL.from[0] + (TRAIL.to[0] - TRAIL.from[0]) * at, y = foot + TRAIL.from[1] + (TRAIL.to[1] - TRAIL.from[1]) * at;
      dot(x, y, 3, 2, n % 3 ? light : dark);
    }
  }

  function drawStraw(time) {
    straw = straw.filter(({ at }) => time - at < 0.6);
    for (const { x, y, dx, dy, at, color } of straw) {
      const t = time - at;
      if (t >= 0) dot(x + dx * t, y + dy * t + 130 * t * t, 2, 1, color);
    }
  }

  function drawWeather(time) {
    if (still || weather === "clear") return;
    for (let n = 0; n < 34; n += 1) {
      const speed = weather === "snow" ? 13 + chance(n) * 9 : 150 + chance(n) * 50;
      const way = TALL + 20;
      const fallen = (time * speed + chance(n + 40) * way) % way;
      const turn = Math.floor((time * speed + chance(n + 40) * way) / way);
      const x = chance(n * 3 + turn * 17) * WIDE;
      if (weather === "snow") {
        g.globalAlpha = 0.85;
        dot(x + Math.sin(time + n) * 3, fallen - 10, n % 4 ? 1 : 2, n % 4 ? 1 : 2, FLAKE);
      } else {
        g.globalAlpha = 0.4;
        dot(x, fallen - 10, 1, 5, SPLASH);
      }
    }
    g.globalAlpha = 1;
  }

  function draw() {
    frame = requestAnimationFrame(draw);
    const time = now();
    g.drawImage(art.behind, 0, 0);
    NAMES.forEach((_, n) => drawDummy(n, time));
    drawTrail(time);
    drawYou(time);
    drawStraw(time);
    drawWeather(time);
  }

  const picture = (name) => load(new URL(`../places/dojo/${name}.png`, import.meta.url).href);
  let isOver = false;
  Promise.all([picture("ground"), picture("things"), loadMe(skin, belt), weather === "snow" ? picture("snow") : null]).then(([ground, things, me, snow]) => {
    if (isOver) return;
    const behind = layer(WIDE, TALL);
    for (const image of [ground, snow]) if (image) behind.getContext("2d").drawImage(image, -CORNER.x, -CORNER.y);
    art = { behind, things, me };
    shown = now();
    draw();
  }).catch((error) => console.warn("The yard didn't load", error.message)); // what's asked is on the page, so it works without

  return {
    stop() {
      isOver = true;
      cancelAnimationFrame(frame);
    },
    /** Three new ones. @param numbered whether their boards say 1, 2 and 3 */
    put(numbered) {
      const wasCut = last?.isRight && !still;
      [isNumbered, last] = [numbered, null];
      if (wasCut) shown = now();
    },
    /** You run up to one of them and cut. @param right which one it was */
    cut(n, right) {
      const at = now();
      last = { n, right, isRight: n === right, at };
      if (still) return;
      const foot = DOJO.things[NAMES[n]].foot - CORNER.y;
      for (let i = 0; i < (n === right ? 18 : 6); i += 1) {
        straw.push({ x: middleOf(n) - 9 + chance(at + i) * 18, y: foot - 34 + chance(at + i * 3) * 18, dx: (chance(at + i * 7) - 0.5) * 70, dy: -20 - chance(at + i * 5) * 46, at: at + STEPS.cut, color: STRAW[i % 3] });
      }
    },
    bow() { bowed = now(); },
  };
}
