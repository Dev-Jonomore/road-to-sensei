// src/scene/pixel/outside/falls.js: what friends throw on somebody's head, and how it all comes down when he gets up.
//
// Something new flies in, lands, and the whole pile sways once. When he gets up it tips over, and everything falls in its own
// way. It lies there for a moment and melts away. Nobody stumbles over it, it's only a picture.
import { CAT_WALKS, FRAME, ON_HEADS, besideOf, headOf, pileOf } from "./people.js";

const FLIES = 0.35; // seconds through the air,
const LEAPS = 0.48; // or a bit longer for the cat, who jumps up from the ground
const NEXT = 0.16; // between two things that come at once
const SQUEEZED = 0.1;
const SWAYS = 0.6;
const LATER = 0.05; // each thing sways that much later than the one below
const TIPS = 0.34; // seconds until the lowest thing slides off. The ones above go first
const LEAN = 0.55; // how far the pile leans by then
const PULL = 260; // how fast things fall faster, in cells a second, a second
const STANDS_UP = 0.1;
const LIES = 4; // seconds after he got up the first thing melts away,
const MELTS = 0.6; // for this long,
const AFTER = 0.22; // and then the next
const STARE = 1.1; // seconds the cat looks at him
const PACE = 25; // and how fast she leaves then
const DEEP = [3, -3, 6, 0, -5, 4, 1, -1]; // how far in front of him each lands
const OWN = { tangerine: 8, cat: -3 }; // it rolls past in front of her
const SAILS = { towel: [44, 5, 3.4], leaf: [27, 8, 2.6] }; // cells a second, how far to and fro, and how fast
const DUST = "rgba(226, 214, 240, 0.6)";

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const part = (t, seconds) => clamp(t / seconds, 0, 1);

/** @param still  nothing flies or falls: it's there or it isn't */
export function createFalls({ g, dot, steam, still }) {
  const seen = new Map(); // by id: what lies on whoever sits there, and when it landed
  let falling = [];
  let time = 0;
  let life = null;
  let people = null;
  let width = 0;

  // ---- up ---------------------------------------------------------------------------------

  /** Where it comes from: whoever stands next to him, or from the side, a bit lower than it lands. [x, height] from his feet. */
  function throwerOf(p, name) {
    const near = life.people.filter((o) => o !== p && !o.gone && Math.abs(o.x - p.x) < 46 && Math.abs(o.y - p.y) < 26)
      .sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
    const side = near ? Math.sign(near.x - p.x) || 1 : -life.tipsTo(p);
    if (name === "cat") return [side * 30, 0];
    return near ? [near.x - p.x, 24] : [side * 42, null];
  }

  function look(p) {
    const head = headOf(p);
    const before = seen.get(p.id);
    const isKnown = before?.sits && !still && time > 0.2;
    const same = (before?.things ?? []).filter(({ name }, i) => head[i] === name && before.things.slice(0, i).every((other, k) => other.name === head[k]));
    let next = 0;
    const things = head.map((name, i) => {
      if (same[i]) return same[i];
      const lands = isKnown ? time + next * NEXT + (name === "cat" ? LEAPS : FLIES) : -9;
      next += 1;
      return { name, lands, from: isKnown ? throwerOf(p, name) : null };
    });
    return { who: p, x: Math.round(p.x), y: Math.round(p.y - p.lift), foot: p.y, sits: true, things };
  }

  // ---- down -------------------------------------------------------------------------------

  /** Somebody got up, or is gone: everything he had on his head starts to fall. Where it ends is clear from the beginning. */
  function drop({ x, y, foot, things, base, rises, tips }) {
    const side = tips ?? life.tipsTo({ x, y: foot });
    const isFree = (far, deep) => life.ground.isFree(x + far, foot + deep);
    let up = 0;
    things.forEach(({ name, lands }, i) => {
      const { cut: [, , wide, tall], rests } = ON_HEADS[name];
      if (time < lands - FLIES / 2) return; // it never got there
      const leaves = TIPS + (things.length - 1 - i) * -0.03;
      const start = { x: side * (up * Math.sin(LEAN) + 3), high: base + rises + up * Math.cos(LEAN) };
      let far = side * (15 + i * 6 + ((i * 7) % 5) - 2);
      let deep = OWN[name] ?? DEEP[i % DEEP.length];
      if (!isFree(far, deep)) deep = 0;
      while (Math.abs(far) > 12 && !isFree(far, deep)) far -= side * 2;
      const high = Math.max(6, start.high + deep); // over the line where it lands
      const sails = SAILS[name];
      const toss = 14;
      const falls = sails ? Math.min(2.6, high / sails[0]) : (toss + Math.sqrt(toss ** 2 + 2 * PULL * high)) / PULL;
      let rolls = 0;
      if (name === "tangerine") while (rolls < 30 && isFree(far + side * (rolls + 2), deep)) rolls += 2;
      falling.push({
        name, i, side, since: time, leaves, falls, start, far, deep, high, toss, rolls, up, x, y, base, rises, wide, tall,
        foot: foot + deep, melts: Math.max(LIES, leaves + falls + 1) + i * AFTER,
      });
      up += rests;
    });
  }

  // ---- drawing ------------------------------------------------------------------------------

  const cutOf = (name) => ON_HEADS[name].cut;
  const put = (name, x, y) => {
    const [x0, y0, wide, tall] = cutOf(name);
    g.drawImage(people.heads, x0, y0, wide, tall, Math.round(x), Math.round(y), wide, tall);
  };
  /** One cell flatter, with its foot where it was. */
  function squeeze(name, x, y) {
    const [x0, y0, wide, tall] = cutOf(name);
    const half = tall >> 1;
    g.drawImage(people.heads, x0, y0 + half, wide, tall - half, Math.round(x), Math.round(y) + half, wide, tall - half);
    g.drawImage(people.heads, x0, y0, wide, half, Math.round(x), Math.round(y) + 1, wide, half);
  }
  /** Turned by quarters, and upside down. x is its middle, y its lowest row. */
  function turn(name, x, y, quarters) {
    const [x0, y0, wide, tall] = cutOf(name);
    const k = ((quarters % 4) + 4) % 4;
    const [w, h] = k % 2 ? [tall, wide] : [wide, tall];
    g.save();
    g.translate(Math.round(x) - (w >> 1) + w / 2, Math.round(y) - h + 1 + h / 2);
    g.rotate((k * Math.PI) / 2);
    g.drawImage(people.heads, x0, y0, wide, tall, -wide / 2, -tall / 2, wide, tall);
    g.restore();
  }
  /** It rocks from one edge to the other, faster and faster, until it lies still. */
  function rock(name, x, y, t, seconds) {
    const beat = t < seconds ? Math.floor(9 * t + 13 * t * t) % 4 : 0;
    const [x0, y0, wide, tall] = cutOf(name);
    const half = wide >> 1;
    const left = Math.round(x) - half;
    const top = Math.round(y) - tall + 1;
    g.drawImage(people.heads, x0, y0, half, tall, left, top - (beat === 1 ? 1 : 0), half, tall);
    g.drawImage(people.heads, x0 + half, y0, wide - half, tall, left + half, top - (beat === 3 ? 1 : 0), wide - half, tall);
  }
  function drawCat(picture, x, y, isLeft) {
    const { width: wide, height: tall } = CAT_WALKS;
    g.save();
    g.translate(Math.round(x) + (isLeft ? 8 : -8), Math.round(y) - tall + 1);
    if (isLeft) g.scale(-1, 1);
    g.drawImage(people.cat, picture * (wide + 1), 0, wide, tall, 0, 0, wide, tall);
    g.restore();
  }

  /** The cat: on her feet, one long look, and off she goes. */
  function drawInsulted(f, x, t) {
    if (t < STARE) {
      drawCat(CAT_WALKS.looks, x, f.y + f.deep + (t < 0.08 ? 1 : 0), f.side > 0);
      return;
    }
    const walked = (t - STARE) * PACE;
    drawCat(CAT_WALKS.steps[Math.floor(walked / 4) % CAT_WALKS.steps.length], x + f.side * walked, f.y + f.deep, f.side < 0);
  }

  function drawFalling(f) {
    const { name, side, i, x, y, wide, tall } = f;
    const t = time - f.since;
    if (t < f.leaves) {
      // Still on the head: the pile leans over, slowly at first.
      const leans = LEAN * (t / f.leaves) ** 2;
      const high = f.base + f.rises * part(t, STANDS_UP) + f.up * Math.cos(leans);
      put(name, x + side * (f.up * Math.sin(leans) + 3 * (t / f.leaves) ** 2) - (wide >> 1), y - high - tall + 1);
      return;
    }
    const fades = part(t - f.melts, MELTS);
    if (fades && name !== "cat") g.globalAlpha = Math.ceil((1 - fades) * 6) / 6;
    const air = t - f.leaves;
    const ground = y + f.deep;
    const u = part(air, f.falls);
    let across = x + f.start.x + (f.far - f.start.x) * u;
    if (air < f.falls) {
      const sails = SAILS[name];
      if (sails) {
        const slow = u * u * (1 - u) + u * u; // it starts from rest
        across += Math.sin(air * sails[2] * 2) * sails[1] * Math.sin(u * Math.PI);
        put(name, across - (wide >> 1), ground - f.high * (1 - clamp(slow, 0, 1)) - tall + 1);
      } else {
        const low = ground - (f.high + f.toss * air - (PULL / 2) * air * air);
        if (name === "tangerine") turn(name, across, low, side * Math.floor(air / 0.11));
        else if (name === "sardine") turn(name, across, low, Math.floor(air / 0.13) * 2);
        else if (name === "cat" && f.falls - air < 0.18) drawCat(CAT_WALKS.steps[0], across, low, side > 0);
        else put(name, across - (wide >> 1), low - tall + 1);
      }
    } else {
      const lies = air - f.falls;
      across = x + f.far;
      const left = across - (wide >> 1);
      const top = ground - tall + 1;
      if (name !== "cat") dot(left + 1, ground + 1, wide - 2, 1, "rgba(16, 8, 40, 0.35)");
      if (name === "cat") drawInsulted(f, across, lies);
      else if (name === "tangerine") drawRolling(f, across - side * 9, ground, lies);
      else if (name === "sardine" && lies > 0.1 && lies < 0.44) turn(name, across, ground - Math.sin(((lies - 0.1) / 0.34) * Math.PI) * 8, lies < 0.27 ? 2 : 0);
      else if (lies < SQUEEZED) squeeze(name, left, top);
      else if (name === "bowl" || name === "noodle" || name.startsWith("soup")) {
        const hop = lies < 0.28 ? Math.sin(((lies - SQUEEZED) / 0.18) * Math.PI) * 4 : 0;
        rock(name, across, ground - hop, lies - SQUEEZED, 0.95 + (i % 3) * 0.1);
      } else put(name, left, top);
      if (name === "radish" && lies < 0.3) {
        for (const way of [-1, 1]) dot(across + way * (8 + lies * 20) - 1, ground - lies * 9, 2, lies < 0.15 ? 2 : 1, DUST);
      }
    }
    g.globalAlpha = 1;
  }

  /** Twice up in the air, and then it rolls until it has enough. */
  function drawRolling(f, from, ground, t) {
    const hops = [[0.3, 11], [0.2, 5]];
    let start = 0;
    for (const [long, high] of hops) {
      if (t < start + long) {
        const u = (t - start) / long;
        turn(f.name, from + f.side * ((start + u * long) / 0.5) * 9, ground - Math.sin(u * Math.PI) * high, f.side * Math.floor(t / 0.1));
        return;
      }
      start += long;
    }
    const rolled = f.rolls * (1 - (1 - part(t - start, 1.3)) ** 2);
    turn(f.name, from + f.side * (9 + rolled), ground, f.side * Math.round(rolled / 6));
  }

  return {
    /** Once for every picture, before the umbrellas. */
    update(nowLife, nowPeople, sheetOf, wide) {
      if (nowLife !== life) {
        seen.clear();
        falling = [];
      }
      [life, people, time, width] = [nowLife, nowPeople, nowLife.time, wide];
      for (const p of life.people) {
        if (p.fell !== undefined && String(p.head ?? []) !== p.fell) p.fell = undefined; // something new
        const before = seen.get(p.id);
        if (p.sits) {
          const sheet = sheetOf(p);
          const now = look(p);
          // The row on which the lowest thing lies, and how much higher his head is once he stands.
          now.base = (p.carries ?? []).reduce((sum, name) => sum + ON_HEADS[name].rests, FRAME.foot - sheet.sit.top);
          now.rises = Math.max(0, sheet.tall - sheet.sit.tall);
          seen.set(p.id, now);
          continue;
        }
        if (before?.sits) {
          p.fell = String(p.head ?? []);
          if (!still && before.things.length) {
            drop({ ...before, tips: p.tips });
            const tips = p.tips ?? life.tipsTo(before);
            if (!p.mine) Object.assign(p, { face: "side", flip: tips < 0 });
          }
        } else if (!before && p.head?.length) p.fell = String(p.head);
        seen.set(p.id, { sits: false });
      }
      for (const [id, one] of seen) {
        if (life.people.some((p) => p.id === id)) continue;
        if (one.sits && !still) drop(one);
        seen.delete(id);
      }
      falling = falling.filter((f) => {
        const t = time - f.since;
        if (f.name !== "cat") return t < f.melts + MELTS;
        const at = f.x + f.far + f.side * Math.max(0, t - f.leaves - f.falls - STARE) * PACE;
        return at > -12 && at < width + 12;
      });
    },

    /** The pile on somebody who sits: what he came with, what friends put on it, and what is still in the air. */
    drawOn(p, { left, top, crown, middle, sinks, breath, ears, powder }) {
      const things = seen.get(p.id)?.things ?? [];
      const carried = (p.carries ?? []).length;
      const pile = pileOf(p);
      const sways = Math.max(-9, ...things.filter(({ lands }) => lands <= time).map(({ lands }) => lands));
      const side = Math.sign(-(things.find(({ lands }) => lands === sways)?.from?.[0] ?? 1)) || 1;
      let y = top + crown + sinks + 1;
      pile.forEach((name, i) => {
        const { cut: [x0, y0, wide, tall], rests, waist: hips, steam: hot } = ON_HEADS[name];
        const { lands = -9, from } = things[i - carried] ?? {};
        const turns = (time - sways - i * LATER) / SWAYS;
        const sway = !still && turns > 0 && turns < 1 ? Math.round(side * Math.sin(turns * Math.PI * 2) * (1 - turns * 0.4) * Math.min(3, 0.8 + i * 0.5)) : 0;
        const x = left + middle - Math.floor(wide / 2) + sway + besideOf(name, i);
        if (time < lands && from) {
          const long = name === "cat" ? LEAPS : FLIES;
          const u = (time - lands + long) / long;
          if (u < 0) return;
          const high = (1 - u) * (from[1] === null ? -8 : from[1] - (p.y - p.lift - y)) + Math.sin(u * Math.PI) * (name === "cat" ? 16 : 11);
          const across = (1 - u) * from[0];
          if (name === "cat") drawCat(CAT_WALKS.steps[u < 0.25 ? 2 : 0], x + 6 + across, y - 1 - high, from[0] > 0);
          else put(name, x + across, y - tall - high);
          return;
        }
        if (time - lands < SQUEEZED) squeeze(name, x, y - tall);
        else {
          g.drawImage(people.heads, x0, y0, wide, tall, x, y - tall, wide, tall);
          if (hips && breath(3.1)) g.drawImage(people.heads, x0, y0, wide, hips, x, y - tall + 1, wide, hips);
          powder?.(name, x, y - tall, i === pile.length - 1);
        }
        if (hot && i === pile.length - 1) steam([x + hot[0], y - tall + hot[1]], 3);
        y -= rests;
        if (i === 0 && ears) ears();
      });
    },

    /** What is on its way down or lies there, with its line on the ground, as outside.js sorts it. */
    parts: (above = Infinity) => falling.filter((f) => f.foot - FRAME.foot < above).map((f) => [f.foot, () => drawFalling(f)]),
  };
}
