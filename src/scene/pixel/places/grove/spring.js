// src/scene/pixel/places/grove/spring.js: the hot spring in the middle, the monkeys in it, and whoever gets in with them.
import { isInSpring } from "../../../../../shared/rules.js";
import { FRAME, ON_HEADS, layer } from "../../outside/people.js";
import { inSteps } from "./grow.js";
import { PIECES } from "./pieces.js";

// Where everybody is: [x, y] from the middle of the pool, y is the line of the water. The second one is where they move to
// when somebody gets in.
const MONKEYS = [
  { look: "old", at: [-7, -6], makes: [-13, -7], wakes: 0.5 },
  { look: "towel", at: [17, -5], makes: [13, -7], wakes: 0.15 },
  { look: "plain", at: [-29, 3], makes: [-33, 2], wakes: 0.3, scratches: 16 },
  { look: "mother", at: [30, 9], makes: [34, 6], wakes: 0.4 },
  { look: "dark", at: [-3, 12], makes: [-20, 13], wakes: 0, dips: 21 },
];
const PEELER = [33, -15]; // on the rim at the back, its foot line
const SEATS = [[8, 12], [-4, 2], [22, 17]]; // his, and two for friends
const RIM = [0, -14]; // where the cat sits
const MOVES = 11; // cells a second
const SHARP = 3.2; // seconds they look at somebody who comes
const WAITS = 1.1; // seconds until they have made room
const IN = 1.5; // seconds to get in
const OUT = 0.7;
const SIT = 9; // the frame with the eyes shut
const CHIN = { student: 31, duelist: 29, robot: 31, mechanic: 31, cook: 30, ninja: 29, cat: 44, knitter: 32 }; // the first row that's under water
const FOAM = "#c9f2e4";
const LIGHT = "#8fdccb";
const SHADE = "#3d9a94";

const wrap = (value, size) => ((value % size) + size) % size;
const mix = (a, b, part) => a + (b - a) * part;
const ease = (t) => t * t * (3 - 2 * t);

const puffs = new Map();
/** One puff of steam, thicker in its middle. strength 0 to 6. */
function puffOf(reach, strength) {
  if (!strength) return null;
  const key = `${reach} ${strength}`;
  if (!puffs.has(key)) {
    const flat = Math.round(reach * 0.72);
    const image = layer(reach * 2 + 1, flat * 2 + 1);
    const c = image.getContext("2d");
    const pixels = c.createImageData(image.width, image.height);
    for (let y = 0; y < image.height; y += 1) {
      for (let x = 0; x < image.width; x += 1) {
        const far = Math.hypot((x - reach) / reach, (y - flat) / flat);
        pixels.data.set([222, 238, 240, strength * 19 * inSteps((1 - far) * 1.5, x, y, 3)], (y * image.width + x) * 4);
      }
    }
    c.putImageData(pixels, 0, 0);
    puffs.set(key, image);
  }
  return puffs.get(key);
}

/** @param tools what outside.js gives, see alive.js */
export function createSpring({ g, place, art, life, people, sheetOf, dot, now, hear }) {
  const [left, top, wide, tall] = place.pool;
  const [middleX, middleY] = [left + wide / 2, top + tall / 2 + 1];
  const front = top + tall - 4; // the line of everybody in the water, behind the rocks in front
  const cutOf = (name) => { const [x, y, w, h] = PIECES[name]; return [x, y + place.below, w, h]; };
  const monkeys = MONKEYS.map((monkey, i) => ({ ...monkey, seed: i * 2.7 + 1, x: middleX + monkey.at[0], y: middleY + monkey.at[1] }));
  const baths = new Map(); // who is in, or on the way: { part, waits, seat, skin }
  const [x0, y0, x1, y1] = place.clearing;
  const isHere = ({ x, y }) => x > x0 && x < x1 && y > y0 && y < y1;
  let cameAt = null; // when he came into the clearing
  let looksUntil = 0;

  /** He gets in when he has walked up to it. And everybody who sits in front of it is in. */
  const wants = (p) => Boolean(p.bathes || (p.sits && isInSpring({ place: place.name, x: p.x, y: p.y })));

  function tick(step) {
    const me = life.me();
    if (me.bathes && Math.hypot(me.x - me.bathes[0], me.y - me.bathes[1]) > 3) me.bathes = null; // he walks away
    if (!isHere(me)) cameAt = null;
    else if (cameAt === null) {
      cameAt = life.time;
      looksUntil = life.time + SHARP;
    }
    for (const p of life.people) {
      const isIn = wants(p);
      p.soaks = isIn;
      let bath = baths.get(p.id);
      if (isIn && !bath) {
        const taken = [...baths.values()].map(({ seat }) => seat);
        const seat = SEATS.findIndex((_, i) => !taken.includes(i) && (p.mine ? i === 0 : i > 0));
        if (seat < 0) continue;
        bath = { part: p.mine && life.time > 0.5 ? 0 : 1, waits: 0, seat };
        baths.set(p.id, bath);
        if (p.mine) looksUntil = life.time + WAITS + IN;
      }
      if (!bath) continue;
      const before = bath.part;
      if (!isIn) bath.part -= step / OUT;
      else if ((bath.waits += step) > WAITS) bath.part = Math.min(1, bath.part + step / IN);
      if (bath.part <= 0 && !isIn) baths.delete(p.id);
      if (before < 1 && bath.part === 1) hear({ type: "bathes", who: p.id, where: "hot_spring", at: [Math.round(p.x), Math.round(p.y)] });
    }
    for (const id of baths.keys()) if (!life.people.some((p) => p.id === id)) baths.delete(id);
    for (const monkey of monkeys) {
      const [toX, toY] = baths.size ? monkey.makes : monkey.at;
      const [farX, farY] = [middleX + toX - monkey.x, middleY + toY - monkey.y];
      const far = Math.hypot(farX, farY);
      monkey.moves = far > 0.3;
      if (!monkey.moves) continue;
      const part = Math.min(1, (Math.min(MOVES, 2 + far * 2) * step) / far);
      monkey.x += farX * part;
      monkey.y += farY * part;
    }
  }

  const isAwake = ({ wakes }) => cameAt !== null && life.time > cameAt + wakes && life.time < looksUntil + wakes * 2;

  const isCat = (p) => sheetOf(p).look === "cat";
  /** What decides who covers whom. The cat comes from the front and lands behind the monkeys. */
  function depthOf(p) {
    const { part, seat } = baths.get(p.id);
    if (isCat(p)) return part > 0.72 ? RIM[1] : 40;
    return SEATS[seat][1];
  }

  /** Around a neck: a line that gets wider and narrower. */
  function ripple(x, y, half, seed) {
    const more = Math.round(1 + Math.sin(now() * 1.3 + seed) * 1.2);
    dot(x - half - more, y, (half + more) * 2 + 1, 1, LIGHT);
    dot(x - half + 2, y + 1, half * 2 - 3, 1, SHADE);
    dot(x - half - more - 3, y, 2, 1, FOAM);
    dot(x + half + more + 2, y, 2, 1, FOAM);
  }

  function bubbles(x, y, seed, many = 3) {
    for (let i = 0; i < many; i += 1) {
      const t = wrap(now() * 0.8 + i / many + seed, 1);
      const [dx, dy] = [Math.round(Math.sin(seed * 9 + i * 2.4) * 5), Math.round(Math.cos(i * 1.7 + seed) * 2)];
      if (t > 0.75) dot(x + dx - 1, y + dy, 3, 1, FOAM);
      else dot(x + dx, y + dy - (t > 0.3 ? 1 : 0), t > 0.3 ? 2 : 1, t > 0.3 ? 2 : 1, FOAM);
    }
  }

  /** A monkey in the water: everything below the line is gone. */
  function drawMonkey(monkey) {
    const { look, seed } = monkey;
    const [x, y] = [Math.round(monkey.x), Math.round(monkey.y)];
    const awake = isAwake(monkey);
    const me = life.me();
    const away = (baths.get("me")?.part ? middleX + SEATS[0][0] : me.x) - x;
    let name = `${awake ? "awake" : "monkey"}_${look}`;
    if (look === "mother") name = awake ? "mother_awake" : "mother";
    if (look === "plain" && awake && Math.abs(away) > 24) name = away < 0 ? "awake_left" : "awake_right";
    const itch = monkey.scratches && !awake ? wrap(now() + 9, monkey.scratches) : 99;
    if (itch < 2.4) name = wrap(itch, 0.4) < 0.2 ? "scratch_1" : "scratch_2";
    const dip = monkey.dips && !awake && !baths.size ? wrap(now() + 8, monkey.dips) : 99;
    const sunk = dip < 0.9 ? ease(dip / 0.9) : dip < 3 ? 1 : dip < 3.9 ? 1 - ease((dip - 3) / 0.9) : 0;
    const [cutX, cutY, w, h] = cutOf(name);
    const shows = look === "mother" || name.startsWith("scratch") ? 20 : Math.min(18, h);
    const breath = wrap(now() + seed, 4.6) > 2.7 ? 1 : 0;
    const rows = Math.max(0, shows - breath - Math.round(sunk * (shows + 2)));
    const line = y + 1;
    if (rows) g.drawImage(art.things, cutX, cutY, w, rows, x - (w >> 1), line - rows, w, rows);
    if (sunk < 1) ripple(x, line, 9, seed);
    else bubbles(x, line, seed);
  }

  function drawPeeler() {
    const awake = isAwake({ wakes: 0.6 });
    const [x, y, w, h] = cutOf(awake ? "peeler_awake" : "peeler");
    const [toX, toY] = [Math.round(middleX + PEELER[0] - w / 2), Math.round(middleY + PEELER[1] - h)];
    dot(toX + 2, toY + h - 1, w - 4, 2, "rgba(16, 8, 40, 0.5)");
    g.drawImage(art.things, x, y, w, h, toX, toY, w, h);
    // It peels: a bit of the skin moves, and now and then a piece falls.
    if (!awake && wrap(now(), 1.3) < 0.5) dot(toX + 15, toY + 19, 2, 2, "#ffcf6a");
  }

  /** His own head, out of the frame in which he sits with his eyes shut, and a towel on it. */
  function drawBather(p, bath) {
    const sheet = sheetOf(p);
    const { look } = sheet;
    const seat = SEATS[bath.seat];
    const [toX, toY] = [Math.round(middleX + seat[0]), Math.round(middleY + seat[1])];
    const t = ease(Math.max(0, Math.min(1, bath.part)));
    if (isCat(p)) {
      drawCat(p, sheet, t);
      return;
    }
    if (t < 0.62) {
      // Over the rocks, and down.
      const way = t / 0.62;
      const [x, y] = [Math.round(mix(p.x, toX, way)), Math.round(mix(p.y, toY + 8, way) - Math.sin(way * Math.PI) * 7)];
      const line = way > 0.45 ? Math.min(FRAME.height, Math.round(mix(FRAME.height, 30, (way - 0.45) / 0.55))) : FRAME.height;
      const frame = p.walks || bath.part < 0 ? 0 : 3;
      g.drawImage(sheet.right, frame * FRAME.width, 0, FRAME.width, line, x - FRAME.middle, y - FRAME.foot, FRAME.width, line);
      if (line < FRAME.height) ripple(x, y - FRAME.foot + line, 8, 1);
      return;
    }
    const chin = CHIN[look] ?? CHIN.student;
    const breath = wrap(now() + p.x, 5.4) > 3 ? 1 : 0;
    const down = Math.round((1 - t) * 9) + breath;
    if (look === "ninja" && bath.part >= 0.8) {
      const deep = Math.round(Math.min(1, (bath.part - 0.8) * 8) * 20);
      if (deep < 14) headOf(sheet, chin, toX, toY, deep);
      // A piece of bamboo to breathe through, and that's all there is of him.
      if (deep > 6) {
        const high = Math.min(9, deep - 6);
        dot(toX - 1, toY - high, 4, high + 1, "#14202c");
        dot(toX, toY - high + 1, 2, high, "#5f9a5a");
        dot(toX, toY - high + 1, 1, high, "#a5cf7e");
        dot(toX, toY - high + 4, 2, 1, "#2f5f48");
        dot(toX, toY - high, 2, 1, "#0c1420");
        ripple(toX, toY + 1, 3, 2);
      }
      if (deep >= 14) bubbles(toX + 5, toY - 1, 0.4, 2);
      return;
    }
    headOf(sheet, chin, toX, toY, down);
    const { top: crown, middle } = sheet.sit;
    const { cut: [x, y, w, h] } = ON_HEADS.towel;
    const towelY = toY - chin + crown + 1 + down - h + 1 - Math.round((1 - Math.min(1, (bath.part - 0.6) / 0.3)) * 9);
    if (bath.part > 0.7) g.drawImage(people.heads, x, y, w, h, toX - FRAME.middle + middle - (w >> 1), towelY, w, h);
    ripple(toX, toY + 1, 8, 3);
    if (look === "robot") bubbles(toX - 9, toY - 1, 0.7, 4);
    if (look === "robot") bubbles(toX + 10, toY - 2, 0.3, 4);
  }

  function headOf(sheet, chin, x, y, down) {
    const rows = chin - down;
    g.drawImage(sheet.right, SIT * FRAME.width, 0, FRAME.width, rows, x - FRAME.middle, y + 1 - rows, FRAME.width, rows);
  }

  /** The cat won't. One jump over all of it, and it sits on the rim between two monkeys and dips one paw in. */
  function drawCat(p, sheet, t) {
    const [x, y] = [Math.round(mix(p.x, middleX + RIM[0], t)), Math.round(mix(p.y, middleY + RIM[1], t) - Math.sin(t * Math.PI) * 34)];
    const frame = t < 1 ? 3 : SIT;
    g.drawImage(sheet.right, frame * FRAME.width, 0, FRAME.width, FRAME.height, x - FRAME.middle, y - FRAME.foot, FRAME.width, FRAME.height);
    if (t < 1) return;
    const dip = wrap(now(), 3.6);
    const deep = dip < 1.6 ? 3 : dip < 2 ? 1 : 0;
    dot(x - 2, y - 5, 5, 8 + deep, "#14081c");
    dot(x - 1, y - 5, 3, 7 + deep, "#4a4454");
    dot(x - 1, y + 1 + deep, 3, 1, "#6a6274");
    if (deep === 3) ripple(x, y + 6, 3, 1);
  }

  /** A lot of it, and slow: wide soft puffs that rise, spread and thin out. */
  function drawSteam() {
    for (let i = 0; i < 22; i += 1) {
      const t = wrap(now() / 9 + i * 0.377, 1);
      const puff = puffOf(5 + Math.round(t * 9), Math.round(Math.sin(t ** 0.7 * Math.PI) * 6));
      if (!puff) continue;
      const x = middleX + Math.sin(i * 2.9) * 38 + Math.sin(t * 3 + i) * 7;
      const y = middleY + Math.cos(i * 1.7) * 13 - 2 - t * 50;
      g.drawImage(puff, Math.round(x - puff.width / 2), Math.round(y - puff.height / 2));
    }
  }

  function drawGlints() {
    for (let i = 0; i < 7; i += 1) {
      const t = wrap(now() / 7 + i / 7, 1);
      const long = Math.round(Math.sin(t * Math.PI) * 9);
      if (long > 1) dot(middleX + Math.sin(i * 4.1) * 30 - long / 2 + t * 6, middleY + Math.cos(i * 2.3) * 13, long, 1, i % 2 ? LIGHT : FOAM);
    }
  }

  return {
    tick,
    isHere,
    /** Whoever is drawn in here and not with the others. */
    hides: (p) => (baths.get(p.id)?.part ?? 0) > 0,
    /** Where the name of somebody in the water goes, right over his towel. */
    nameAt(p) {
      const bath = baths.get(p.id);
      if (!(bath?.part > 0.5)) return null;
      const sheet = sheetOf(p);
      const [x, y] = isCat(p) ? RIM : SEATS[bath.seat];
      const high = isCat(p) ? FRAME.foot - sheet.sit.top : CHIN[sheet.look] - sheet.sit.top + ON_HEADS.towel.cut[3];
      return [middleX + x, middleY + y - high];
    },
    /** Where somebody is right now, for his lamp. */
    placeOf(p) {
      const part = ease(Math.max(0, Math.min(1, baths.get(p.id)?.part ?? 0)));
      const [x, y] = SEATS[baths.get(p.id)?.seat ?? 0];
      return [mix(p.x, middleX + x, part), mix(p.y, middleY + y + 12, part)];
    },
    things() {
      const inWater = [
        ...monkeys.map((monkey) => [monkey.y, () => drawMonkey(monkey)]),
        ...life.people.filter((p) => (baths.get(p.id)?.part ?? 0) > 0).map((p) => [middleY + depthOf(p), () => drawBather(p, baths.get(p.id))]),
      ].sort(([a], [b]) => a - b);
      return [
        [front - 30, drawGlints],
        ...inWater.map(([y, paint], i) => [front - 20 + i * 0.1 + y * 0.001, paint]),
        [middleY + PEELER[1], drawPeeler],
        [front + 2, drawSteam],
      ];
    },
  };
}
