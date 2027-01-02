// src/scene/pixel/places/grove/fireflies.js: they come to whoever sits down and waits, and show the way to the middle.
//
// Nobody explains it. Three seconds nothing, then one, then a few that drift about, and slowly they become a loose chain
// along the shortest way. The longer somebody waits, the more of the way there is.
// Whoever never sits down and is still running around after two and a half minutes gets one of them, out of pity.
const NOTHING = 3; // seconds
const FIRST = [0, 1.3, 2.3]; // when the first ones come after that, still round him
const CHAIN = 6; // from then on they line up
const EVERY = 2.2; // seconds until the chain grows
const GROWS = 3; // by so many
const MOST = 33;
const APART = 26; // cells from one to the next
const STAY = 10; // seconds after he got up
const OUT = 0.35; // seconds from one that goes out to the next
const OVER = 13; // how far over the ground they fly
const FAST = 44; // cells a second, at most
const PITY = 150; // seconds
const AHEAD = 40; // cells that one flies in front of him
const ASTRAY = 34; // so far from the way he may be before it looks for another one

/** @param routeTo gives the way from a point to the middle, as walk.js does */
export function createFireflies({ routeTo }) {
  let flies = [];
  let since = null; // when he sat down
  let left = null; // when he got up
  let way = null; // { points, lengths, long }
  let time = 0;
  let runs = 0; // how long he has been in the dark
  let guide = null; // the one out of pity

  function measure(from) {
    const points = [from, ...routeTo(from)];
    const lengths = [0];
    for (let i = 1; i < points.length; i += 1) lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    return { points, lengths, long: lengths.at(-1) };
  }

  /** The point after so many cells of the way. */
  function pointAt({ points, lengths, long }, far) {
    const at = Math.min(far, long);
    const i = Math.max(1, lengths.findIndex((length) => length >= at));
    if (points.length < 2) return points[0];
    const part = (at - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    return [0, 1].map((k) => points[i - 1][k] + (points[i][k] - points[i - 1][k]) * part);
  }

  const howMany = (waited) => {
    const first = FIRST.filter((after) => waited > NOTHING + after).length;
    const more = waited > CHAIN ? Math.floor((waited - CHAIN) / EVERY) * GROWS : 0;
    return Math.min(MOST, first + more, Math.max(3, Math.ceil((way.long - 20) / APART)));
  };

  /** Where on the way he is, roughly. */
  function nearestOn(on, x, y) {
    let best = { far: 0, away: Infinity };
    for (let far = 0; far <= on.long; far += 8) {
      const [toX, toY] = pointAt(on, far);
      const away = Math.hypot(toX - x, toY - y);
      if (away < best.away) best = { far, away };
    }
    return best;
  }

  /** isBright: whoever comes alone begins with a light, the others anywhere in their rhythm. */
  function hatch(at, isBright) {
    const blinks = 1 + Math.random() * 0.9; // each in its own rhythm, never all of them
    const turn = isBright ? 1 - time * blinks : Math.random() * Math.PI * 2;
    return {
      x: at[0], y: at[1], dx: 0, dy: 0, glow: 0, turn,
      blinks,
      drifts: [0.5 + Math.random() * 0.5, 0.4 + Math.random() * 0.5],
    };
  }

  /** Towards a point on the ground, never straight and never in a hurry. */
  function fly(one, [x, y], step) {
    const toX = x + Math.sin(time * one.drifts[0] * 2 + one.turn) * 6;
    const toY = y + Math.sin(time * one.drifts[1] * 2.3 + one.turn * 3) * 5 - OVER;
    const [farX, farY] = [toX - one.x, toY - one.y];
    const far = Math.hypot(farX, farY) || 1;
    const speed = Math.min(FAST, far * 1.1);
    const ease = 1 - Math.exp(-step * 2.2);
    one.dx += ((farX / far) * speed - one.dx) * ease;
    one.dy += ((farY / far) * speed - one.dy) * ease;
    one.x += one.dx * step;
    one.y += one.dy * step;
  }

  /** Always a bit in front of him, round the next corner. */
  function showPity(step, { x, y }, isThere) {
    if (!isThere) runs += step;
    if (!guide && !isThere && runs > PITY && !flies.length) guide = { ...hatch([x, y - 50], true), way: measure([x, y]) };
    if (!guide) return;
    let at = nearestOn(guide.way, x, y);
    if (at.away > ASTRAY && !isThere) {
      guide.way = measure([x, y]);
      at = { far: 0 };
    }
    guide.glow = Math.max(0, Math.min(1, guide.glow + (isThere ? -step : step) / 1.8));
    fly(guide, pointAt(guide.way, at.far + AHEAD), step);
    if (isThere && !guide.glow) guide = null;
  }

  /** @param sits true while he sits in the dark. isThere: he has found the middle */
  function tick(step, { x, y }, sits, isThere = false) {
    time += step;
    if (sits && guide) {
      flies.push(guide); // now the others come, too
      guide = null;
    } else if (!sits) showPity(step, { x, y }, isThere);
    if (sits && since === null) {
      [since, left, way] = [time, null, null];
      flies = flies.filter(({ glow }) => glow > 0.02);
    }
    if (!sits && since !== null) [since, left] = [null, time];
    const waited = since === null ? 0 : time - since;
    if (sits && waited > NOTHING && !way) {
      way = measure([x, y]); // whoever is still there from the last time flies on ahead
    }
    if (sits && way) {
      while (flies.length < howMany(waited)) {
        const last = flies.at(-GROWS) ?? flies.at(-1);
        const turn = Math.random() * Math.PI * 2;
        flies.push(hatch(flies.length >= FIRST.length && last ? [last.x, last.y] : [x + Math.cos(turn) * 46, y - OVER + Math.sin(turn) * 38], !flies.length));
      }
    }
    flies.forEach((one, i) => {
      const isOut = left !== null && time > left + STAY + i * OUT;
      one.glow = Math.max(0, Math.min(1, one.glow + (isOut ? -step / 1.6 : step / 1.8)));
      let to = [one.x, one.y + OVER];
      if (way) {
        const isRound = waited > 0 && waited < CHAIN + i * 0.8 && i < FIRST.length;
        to = isRound ? [x + Math.cos(one.turn + time * 0.35) * 25, y + Math.sin(one.turn + time * 0.35) * 15] : pointAt(way, 22 + i * APART);
      }
      fly(one, to, step);
    });
    if (left !== null) {
      const isGone = ({ glow }, i) => glow <= 0 && time > left + STAY + i * OUT;
      if (flies.length && flies.every(isGone)) flies = [];
    }
  }

  return {
    tick,
    /** How bright each is right now, 0 to 1. None is ever quite out while it's there. */
    all: () => (guide ? [...flies, guide] : flies).map(({ x, y, glow, blinks, turn }) => ({ x, y, light: glow * (0.3 + 0.7 * Math.max(0, Math.sin(time * blinks + turn)) ** 1.5) })),
    get count() { return flies.length; },
  };
}
