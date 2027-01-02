// src/scene/pixel/outside/wants.js: the picture over somebody's head: what they would like from you.
//
// Nobody explains anything. A line of gold along the edge of the paper is the time that's left, it burns down like a fuse.
// At the end there's a heart in it for a second, or a black scribble when it was too late, and it's gone.
import { WANTS } from "./people.js";

const INK = "#1c1124";
const PAPER = "#fff4df";
const BURNT = "#e6cfae";
const GOLD = "#f5a81c";
const WIDTH = 19;
const HEIGHT = 17;
const TAIL = 3;
const SIZES = [[5, 5], [13, 11], [WIDTH, HEIGHT]]; // it pops up in three steps
const STEP = 0.05; // seconds for each
const SETTLES = 0.1; // and then it is one cell too high for this long
const ANSWER = 1; // seconds one sees the heart or the scribble
const LAST = 0.1; // the part of the time in which it trembles
const isAnswer = (wants) => wants === "heart" || wants === "angry";

/** The cells of the fuse, clockwise from the top. The corners of the paper are round. */
const FUSE = (() => {
  const [right, bottom, middle] = [WIDTH - 2, HEIGHT - 2, WIDTH >> 1];
  const cells = [];
  for (let x = middle; x < right; x += 1) cells.push([x, 1]);
  for (let y = 2; y < bottom; y += 1) cells.push([right, y]);
  for (let x = right - 1; x > 1; x -= 1) cells.push([x, bottom]);
  for (let y = bottom - 1; y > 1; y -= 1) cells.push([1, y]);
  for (let x = 2; x < middle; x += 1) cells.push([x, 1]);
  return cells;
})();

/**
 * @param g      the pen of the small canvas
 * @param dot    (x, y, width, height, color)
 * @param still  nothing moves: it is simply there
 */
export function createWants({ g, dot, still }) {
  const all = new Map(); // by the id of whoever wants something: { kind, left, since, ends }
  let asked = {};
  let time = 0;

  const isShown = ({ id }) => all.has(id);

  /** Once for every picture. */
  function update(life) {
    if (life.time < time) all.clear(); // another place
    time = life.time;
    for (const p of life.people) {
      const { wants, left = 1 } = asked[p.id] ?? {};
      const kind = wants && left <= 0 && !isAnswer(wants) ? "angry" : wants;
      let b = all.get(p.id);
      if (kind && WANTS[kind] && !b?.isOver && b?.kind !== kind) {
        b = { kind, asked: wants, since: b ? time - STEP * SIZES.length : time, ends: isAnswer(kind) ? time + ANSWER : Infinity };
        all.set(p.id, b);
      }
      if (!b) continue;
      b.left = left;
      if ((!kind || b.asked !== wants) && !isAnswer(b.kind)) b.ends = Math.min(b.ends, time);
      if (time < b.ends + STEP * SIZES.length) continue;
      // Once it has melted it stays away until they want something else.
      if (kind && b.asked === wants) b.isOver = true;
      else all.delete(p.id);
    }
    for (const id of all.keys()) if (!life.people.some((p) => p.id === id && !p.gone)) all.delete(id);
  }

  /** 0 to 3: how much of it is there. */
  function sizeOf(b) {
    if (b.isOver) return 0;
    if (still) return time < b.ends ? 3 : 0;
    const grows = Math.floor((time - b.since) / STEP) + 1;
    const melts = time < b.ends ? SIZES.length : SIZES.length - 1 - Math.floor((time - b.ends) / STEP);
    return Math.max(0, Math.min(SIZES.length, grows, melts));
  }

  function paper(x, y, width, height) {
    dot(x + 1, y, width - 2, height, INK);
    dot(x, y + 1, width, height - 2, INK);
    dot(x + 1, y + 1, width - 2, height - 2, PAPER);
  }

  function draw(p, foot, crown, [x0, y0, x1], picture) {
    const b = all.get(p.id);
    const size = b ? sizeOf(b) : 0;
    if (!size) return;
    const [width, height] = SIZES[size - 1];
    const age = time - b.since - STEP * SIZES.length;
    const isNew = !still && age < SETTLES;
    const isLate = !still && !isAnswer(b.kind) && b.left < LAST;
    const shakes = isLate ? [0, 1, 0, -1][Math.floor(time * 14) % 4] : 0;
    const middle = Math.round(p.x);
    const end = Math.max(y0 + HEIGHT + TAIL, foot - crown - 1 - (size === SIZES.length && isNew ? 1 : 0)); // the tip of the tail
    const x = Math.max(x0 + 1, Math.min(x1 - width - 1, middle - (width >> 1))) + shakes;
    const y = end - TAIL - height + 1;
    paper(x, y, width, height);
    const tail = Math.max(x + 3, Math.min(x + width - 4, middle + shakes));
    if (size > 1) {
      dot(tail - 2, y + height - 1, 5, 1, INK);
      dot(tail - 2, y + height, 4, 1, INK);
      dot(tail - 1, y + height + 1, 2, 1, INK);
      dot(tail - 1, y + height - 1, 3, 1, PAPER);
      dot(tail - 1, y + height, 1, 1, PAPER);
    }
    if (size < SIZES.length) return;
    const [left, top, wide, tall] = WANTS[b.kind].cut;
    g.drawImage(picture, left, top, wide, tall, x + 3, y + 3, wide, tall);
    if (isAnswer(b.kind)) return;
    const burnt = Math.round((1 - Math.max(0, Math.min(1, b.left))) * FUSE.length);
    FUSE.forEach(([dx, dy], i) => dot(x + dx, y + dy, 1, 1, i < burnt ? BURNT : GOLD));
    if (!burnt || burnt >= FUSE.length || still) return;
    const [dx, dy] = FUSE[burnt];
    const beat = Math.floor(time * 12) % 3;
    dot(x + dx, y + dy, 1, 1, "#ffffff");
    for (const [fx, fy] of [[[1, 0], [0, -1]], [[-1, 0], [0, 1]], [[0, -1], [-1, 0]]][beat]) dot(x + dx + fx, y + dy + fy, 1, 1, beat === 1 ? "#ff7a2c" : "#ffe27a");
  }

  return {
    update,
    draw,
    /** { id: { wants, left } } */
    ask(next) { asked = next; },
    has: isShown,
    /** How many cells it adds above somebody, for the name. */
    heightOf(p) {
      const size = all.has(p.id) ? sizeOf(all.get(p.id)) : 0;
      return size ? SIZES[size - 1][1] + TAIL + 1 : 0;
    },
  };
}
