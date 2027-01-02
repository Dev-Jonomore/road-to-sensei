// src/scene/pixel/outside/carry.js: what people have on their heads while they walk: a bowl of soup, or their own glasses.
import { CARRY, FRAME, GLASSES, ON_HEADS, besideOf } from "./people.js";

const SWINGS = 0.28; // how fast the pile sways, for every cell walked
const LATER = 0.9; // and how much later each thing is than the one below it
const HIGHER = 0.16; // from the fifth on each sways a bit more
const GLINT = { every: 2.8, lasts: 0.36 };
const wrap = (value, size) => ((value % size) + size) % size;
/** In a mirrored picture column 18 stays where it is. */
const turned = (column, isLeft) => (isLeft ? FRAME.middle * 2 - column : column);

/** How many cells the pile on a head that walks reaches over the feet, 0 with nothing on it. */
export function carriedHeight(p) {
  const place = CARRY[p.look]?.[0];
  return place && p.carries?.length ? p.carries.reduce((sum, name) => sum + ON_HEADS[name].rests, FRAME.foot - place[0] + 5) : 0;
}

export function createCarry({ g, dot, steam }) {
  return {
    /** @param at [left, top] of his frame on the canvas */
    draw(p, look, frame, image, isLeft, [left, top], heads, isWalking) {
      const place = CARRY[look]?.[frame];
      if (!place || !p.carries?.length) return;
      const [row, column] = place;
      const middle = left + turned(column, isLeft);
      let y = top + row + 1;
      p.carries.forEach((name, i) => {
        const { cut: [x0, y0, wide, tall], rests, steam: from } = ON_HEADS[name];
        const sways = isWalking ? Math.round(Math.sin(p.walked * SWINGS - i * LATER) * (0.9 + Math.max(0, i - 3) * HIGHER)) : 0;
        const x = middle - Math.floor(wide / 2) + sways + besideOf(name, i);
        g.drawImage(heads, x0, y0, wide, tall, x, y - tall, wide, tall);
        // His ears stand in front of the first thing.
        if (i === 0 && look === "cat") g.drawImage(image, frame * FRAME.width, 0, FRAME.width, row, left, top, FRAME.width, row);
        if (from && i === p.carries.length - 1) steam([x + from[0], y - tall + from[1]], 3);
        y -= rests;
      });
    },
    /** @param where "hair" or "nose" */
    drawGlasses(where, frame, isLeft, [left, top], glasses, time) {
      const place = GLASSES[where]?.[frame];
      if (!place) return;
      const [[x0, y0, wide, tall], x, y] = place;
      g.save();
      g.translate(left + (isLeft ? FRAME.middle * 2 + 1 : 0), top);
      if (isLeft) g.scale(-1, 1);
      g.drawImage(glasses, x0, y0, wide, tall, x, y, wide, tall);
      g.restore();
      const t = wrap(time, GLINT.every);
      if (where !== "hair" || t > GLINT.lasts) return;
      const [sx, sy] = [left + turned(x + wide - 3, isLeft), top + y];
      const long = t > GLINT.lasts / 3 && t < (GLINT.lasts * 2) / 3 ? 2 : 1;
      dot(sx - long, sy, long * 2 + 1, 1, "#ffffff");
      dot(sx, sy - long, 1, long * 2 + 1, "#ffffff");
    },
  };
}
