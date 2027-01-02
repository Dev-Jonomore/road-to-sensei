// src/scene/pixel/places/grove/fireflies.js: they come to whoever sits down and waits, and show the way to the middle.
//
// Nobody explains it. Three seconds nothing, then one, then a few that drift about, and slowly they become a loose chain
// along the shortest way. The longer somebody waits, the more of the way there is.
const NOTHING = 3; // seconds
const FIRST = [0, 1.7, 3]; // when the first ones come after that, still round him
const CHAIN = 7.2; // from then on they line up
const EVERY = 2.2; // seconds until the chain grows
const GROWS = 2; // by so many
const MOST = 30;
const APART = 26; // cells from one to the next
const STAY = 10; // seconds after he got up
const OUT = 0.35; // seconds from one that goes out to the next
const OVER = 13; // how far over the ground they fly
const FAST = 30; // cells a second, at most

/** @param routeTo gives the way from a point to the middle, as walk.js does */
export function createFireflies({ routeTo }) {
  let flies = [];
  let since = null; // when he sat down
  let left = null; // when he got up
  let way = null; // { points, lengths, long }
  let time = 0;

  function measure(from) {
    const points = [from, ...routeTo(from)];
    const lengths = [0];
    for (let i = 1; i < points.length; i += 1) lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    return { points, lengths, long: lengths.at(-1) };
  }

  /** The point after so many cells of the way. */
  function pointAt(far) {
    const { points, lengths, long } = way;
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

  function add(at) {
    const turn = Math.random() * Math.PI * 2;
    flies.push({
      x: at[0], y: at[1], dx: 0, dy: 0, glow: 0, turn,
      blinks: 1 + Math.random() * 0.9, // each in its own rhythm, never all of them
      drifts: [0.5 + Math.random() * 0.5, 0.4 + Math.random() * 0.5],
    });
  }

  /** @param sits true while he sits in the dark */
  function tick(step, { x, y }, sits) {
    time += step;
    if (sits && since === null) {
      [since, left, way] = [time, null, null];
      flies = flies.filter(({ glow }) => glow > 0.02);
    }
    if (!sits && since !== null) [since, left] = [null, time];
    const waited = since === null ? 0 : time - since;
    if (sits && waited > NOTHING && !way) {
      way = measure([x, y]);
      // Whoever is still there from the last time flies on ahead.
    }
    if (sits && way) {
      while (flies.length < howMany(waited)) {
        const last = flies.at(-GROWS) ?? flies.at(-1);
        const turn = Math.random() * Math.PI * 2;
        add(flies.length >= FIRST.length && last ? [last.x, last.y] : [x + Math.cos(turn) * 46, y - OVER + Math.sin(turn) * 38]);
      }
    }
    flies.forEach((fly, i) => {
      const isOut = left !== null && time > left + STAY + i * OUT;
      fly.glow = Math.max(0, Math.min(1, fly.glow + (isOut ? -step / 1.6 : step / 1.8)));
      let [toX, toY] = [fly.x, fly.y + OVER];
      if (way) {
        const isRound = waited > 0 && waited < CHAIN + i * 0.8 && i < FIRST.length;
        [toX, toY] = isRound ? [x + Math.cos(fly.turn + time * 0.35) * 25, y + Math.sin(fly.turn + time * 0.35) * 15] : pointAt(22 + i * APART);
      }
      toX += Math.sin(time * fly.drifts[0] * 2 + fly.turn) * 6;
      toY += Math.sin(time * fly.drifts[1] * 2.3 + fly.turn * 3) * 5 - OVER;
      const [farX, farY] = [toX - fly.x, toY - fly.y];
      const far = Math.hypot(farX, farY) || 1;
      const speed = Math.min(FAST, far * 1.1);
      const ease = 1 - Math.exp(-step * 2.2);
      fly.dx += ((farX / far) * speed - fly.dx) * ease;
      fly.dy += ((farY / far) * speed - fly.dy) * ease;
      fly.x += fly.dx * step;
      fly.y += fly.dy * step;
    });
    if (left !== null) {
      const isGone = (fly, i) => fly.glow <= 0 && time > left + STAY + i * OUT;
      if (flies.length && flies.every(isGone)) flies = [];
    }
  }

  return {
    tick,
    /** How bright each is right now, 0 to 1. None is ever quite out while it's there. */
    all: () => flies.map(({ x, y, glow, blinks, turn }) => ({ x, y, light: glow * (0.3 + 0.7 * Math.max(0, Math.sin(time * blinks + turn)) ** 1.5) })),
    get count() { return flies.length; },
  };
}
