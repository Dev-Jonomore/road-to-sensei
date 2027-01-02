// src/scene/pixel/outside/blanket.js: when it snows, the umbrella a friend leaves is a blanket.
//
// It comes from the side where the friend stands, sinks around the shoulders and is tucked in at the knees. The cat is under it
// before he is. Whoever gets up wears it as a cape and carries it over the arm through a door. Everything about it is in
// here: the cloth, the cat, and the umbrella that lies folded beside somebody in a clear night.
import { jacketOf, JACKETS } from "../jackets.js";
import { CARRY, CAT_WALKS, CHIN, FRAME, SIT, UMBRELLA, layer } from "./people.js";

const LAID = 1.15; // seconds until it lies on him
const COLUMN = 0.5; // each column of it sinks for that long
const TAKEN = 0.6; // seconds until it's gone again
const LUMP = [0.35, 2.1]; // the cat moves under it,
const OUT = 0.45; // comes out in so many seconds,
const LOOKS = 3.6; // looks around for so long, and sleeps
const WAKES = 13; // and now and then she looks whether everybody is still there
const HALF = [7, 9, 11, 13, 14, 15, 15, 16]; // half the width of each row from the neck on, the last one goes on to the ground
const INK = "#14081c";
const THREAD = "#f6e3c0";
const TO_ARM = [0.35, 0.75]; // parts of the way to a door: the cape gets short, then it's over the arm
const LEAP = 0.42; // seconds: out from under it,
const STARE = 0.7; // one look back,
const PACE = 25; // and off she goes
const COLUMNS = 33;
const MIDDLE = COLUMNS >> 1;
const LONG_AGO = 30;

const HEAD = [
  "oo.......oo",
  "opoo...oopo",
  "okkkoookkko",
  "okkkkkkkkko",
  "okeekkkeeko",
  "okeekkkeeko",
  "okkkknkkkko",
  ".okkkkkkko.",
];
const BLACK = { o: INK, k: "#37304a", p: "#8a5a6c", n: "#c8788a", lid: INK, e: "#ffcf4a" };
const PALE = { o: INK, k: "#ece7f6", p: "#f0a8b8", n: "#e8849a", lid: "#6a6084", e: "#58b8d8" };

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const towards = (from, to, most) => from + clamp(to - from, -most, most);
/** The jacket of that friend, a bit lighter: it's wool, and it has to be seen in the dark. */
const lighter = (color) => `#${[1, 3, 5].map((at) => Math.min(255, Math.round(parseInt(color.slice(at, at + 2), 16) * 1.2 + 14)).toString(16).padStart(2, "0")).join("")}`;
const WOOL = Object.fromEntries(Object.entries(JACKETS).map(([name, tones]) => [name, tones.map(lighter)]));
/** Under it, where no light comes. */
const shadeOf = (color) => `#${[1, 3, 5].map((at) => Math.round(parseInt(color.slice(at, at + 2), 16) * 0.62).toString(16).padStart(2, "0")).join("")}`;
const jacketFor = (from) => WOOL[from === true ? "red" : jacketOf(String(from))];

const made = new Map();
function once(key, width, height, paint) {
  if (!made.has(key)) {
    const image = layer(width, height);
    const c = image.getContext("2d");
    paint((x, y, wide, tall, color) => {
      c.fillStyle = color;
      c.fillRect(x, y, wide, tall);
    }, c);
    made.set(key, image);
  }
  return made.get(key);
}

/** Diamonds with a stitch in the middle of each. */
function quilt(x, y, [light, middle]) {
  const [a, b] = [(x + y) & 7, (x - y) & 7];
  if (a === 0 || b === 0) return middle;
  return a === 4 && b === 4 ? THREAD : light;
}
const seam = (x, [, middle]) => (Math.abs(x) % 4 === 3 ? middle : THREAD);

/** Around somebody who sits: `rows` from the neck to the ground. */
const wrapOf = (jacket, rows) => once(`wrap ${jacket} ${rows}`, COLUMNS, rows, (put) => {
  const [light, middle, dark] = jacket;
  for (let y = 0; y < rows; y += 1) {
    const half = HALF[Math.min(y, HALF.length - 1)] - (y === rows - 1 ? 1 : 0);
    const fold = Math.round(1 + y * 0.35); // where one side lies over the other
    for (let x = -half; x <= half; x += 1) {
      let color = quilt(x + 40, y + 2, jacket);
      if (Math.abs(x) === half || y === rows - 1) color = INK;
      else if (y === rows - 2) color = seam(x, jacket);
      else if (y < 2) color = y ? middle : light; // a thick edge round the neck
      else if (x === fold || x === half - 1) color = dark;
      else if (x > half - 4 && color === light) color = middle;
      put(MIDDLE + x, y, 1, 1, color);
    }
  }
});

/** The same for somebody who isn't one of the eight. @param halves half the width of each row, from the neck down */
export const clothOf = (color, halves) => once(`cloth ${color} ${halves}`, 33, halves.length, (put) => {
  const jacket = WOOL[color];
  halves.forEach((half, y) => {
    for (let x = -half; x <= half; x += 1) {
      const isEdge = Math.abs(x) === half || y === halves.length - 1;
      put(16 + x, y, 1, 1, isEdge ? INK : y === halves.length - 2 ? seam(x, jacket) : y < 1 ? jacket[0] : x > half - 3 ? jacket[1] : quilt(x + 40, y + 3, jacket));
    }
  });
});

/** Down the back of somebody who walks. "front" is what one sees of it behind him, its inside. `swing` moves the lower end. */
const capeOf = (jacket, face, rows, swing) => once(`cape ${jacket} ${face} ${rows} ${swing}`, COLUMNS, rows, (put) => {
  const [light, middle, dark] = jacket;
  for (let y = 0; y < rows; y += 1) {
    const low = y / (rows - 1);
    const moves = Math.round(swing * low * low);
    const wide = Math.round(Math.min(7 + y * 0.9, 9.5 + low * 2));
    const [from, to] = face === "side" ? [moves - Math.round(3 + Math.min(y, 4) + low * 3), 2 - Math.round(low * 2)] : [moves - wide, moves + wide];
    for (let x = from; x <= to; x += 1) {
      let color = quilt(x + 40, y + 2, jacket);
      if (face === "front") color = color === light ? dark : middle;
      else if (x > to - 3 && color === light) color = middle;
      if (x === from || x === to || y === rows - 1) color = INK;
      else if (y === rows - 2) color = seam(x, jacket);
      put(MIDDLE + x, y, 1, 1, color);
    }
  }
});

/** Over the shoulders of somebody one sees from the front. */
const collarOf = (jacket) => once(`collar ${jacket}`, 19, 6, (put) => {
  const [light, middle, dark] = jacket;
  const halves = [5, 7, 8, 9, 9, 9];
  const gaps = [0, 0, 1, 2, 4, 6];
  halves.forEach((half, y) => {
    for (let x = -half; x <= half; x += 1) {
      const far = Math.abs(x);
      if (far < gaps[y]) continue;
      const isEdge = far === half || y === 5 || (far === gaps[y] && y > 1);
      put(9 + x, y, 1, 1, isEdge ? INK : y && far % 4 === 1 && y % 2 ? THREAD : x > 4 ? middle : light);
    }
  });
  put(8, 1, 3, 1, dark);
  put(9, 1, 1, 1, THREAD);
});

/** Folded, over the arm. */
const bundleOf = (jacket) => once(`bundle ${jacket}`, 11, 9, (put) => {
  const [light, middle, dark] = jacket;
  put(0, 1, 11, 7, INK);
  put(1, 0, 9, 9, INK);
  [light, light, THREAD, middle, light, light, dark].forEach((color, i) => put(1, 1 + i, 9, 1, color));
  for (const x of [2, 5, 8]) put(x, 5, 1, 1, THREAD);
});

/** The other cat, for whoever is the black one himself. */
const paleCat = (cat) => once("pale cat", cat.width, cat.height, (put, c) => {
  c.drawImage(cat, 0, 0);
  const pixels = c.getImageData(0, 0, cat.width, cat.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const colors = pixels.data.slice(i, i + 3);
    const light = (colors[0] + colors[1] + colors[2]) / 3;
    const isFur = Math.max(...colors) - Math.min(...colors) < 46 && light > 26 && light < 120;
    if (isFur) pixels.data.set([206 + light * 0.36, 200 + light * 0.36, 216 + light * 0.3], i);
  }
  c.putImageData(pixels, 0, 0);
});

export function createBlankets({ g, dot, still }) {
  const all = new Map(); // by the id of whoever has it
  const aside = new Map(); // the umbrella that lies beside him
  let leaving = []; // cats
  let life = null;
  let people = null;
  let time = 0;
  let lookOf = null;
  let press = null;

  /** When he is the black cat himself, or has her on his head, it's another one. */
  const isPale = (who) => lookOf(who) === "cat" || Boolean(who.head?.includes("cat"));

  function sideOf(who) {
    const [near] = life.people.filter((o) => o !== who && !o.gone && Math.abs(o.x - who.x) < 46 && Math.abs(o.y - who.y) < 26)
      .sort((a, b) => Math.abs(a.x - who.x) - Math.abs(b.x - who.x));
    return near && near.x > who.x ? 1 : -1;
  }

  /**
   * Once for every picture.
   * @param tools { kind: the weather, only in the snow it's a blanket. lookOf, doorwayOf, hides: as for the umbrellas.
   *   paws(x, y, "paw") leaves a footprint }
   */
  function update(nowLife, nowPeople, tools) {
    if (nowLife !== life) {
      all.clear();
      aside.clear();
      [leaving, time] = [[], 0];
    }
    const passed = Math.max(0, nowLife.time - time);
    const wasHere = still || nowLife.time < 0.2;
    [life, people, time, lookOf, press] = [nowLife, nowPeople, nowLife.time, tools.lookOf, tools.paws];
    const has = (who) => Boolean(who.umbrella && SIT[lookOf(who)] && !who.gone && !tools.hides(who));
    for (const who of life.people) {
      const b = all.get(who.id);
      if (b) b.who = who; // somebody who gets up or sits down can be somebody new
      else if (tools.kind !== "snow" || !has(who)) all.set(who.id, null);
      else {
        const age = b === undefined || wasHere ? LONG_AGO : 0;
        all.set(who.id, { who, from: who.umbrella, t: age, cat: age, side: sideOf(who), sat: who.sits, folds: tools.doorwayOf(who), goes: 0 });
      }
      moveAside(who, tools.kind === "clear" && has(who) && who.sits, passed, wasHere);
    }
    for (const [id, b] of all) {
      const isHere = b && life.people.includes(b.who);
      if (isHere && age(b, tools.kind === "snow" && has(b.who) && b.who.umbrella === b.from, passed, tools)) continue;
      if (b) all.set(id, null);
      else if (!life.people.some((who) => who.id === id)) all.delete(id);
    }
    for (const id of aside.keys()) if (!life.people.some((who) => who.id === id)) aside.delete(id);
    leaving = leaving.filter((cat) => life.time - cat.since < 12);
  }

  /** False when it's gone. */
  function age(b, stays, passed, { doorwayOf }) {
    const { who } = b;
    const gotUp = b.sat && !who.sits;
    if (b.cat > LUMP[0] && !b.isAlone && !still && (gotUp || (!stays && who.sits))) leap(b);
    if (!stays) b.isAlone = true;
    else if (!who.sits || !b.sat) Object.assign(b, { cat: who.sits ? 0 : b.cat, isAlone: false });
    b.t += passed;
    b.goes = stays ? Math.max(0, b.goes - passed / TAKEN) : b.goes + (still ? 1 : passed / TAKEN);
    if (who.sits) b.cat += passed;
    b.sat = who.sits;
    b.folds = towards(b.folds, who.sits ? 0 : doorwayOf(who), still ? 1 : passed / 0.16);
    return b.goes < 1;
  }

  function moveAside(who, lies, passed, wasHere) {
    const u = aside.get(who.id);
    if (!u && lies) aside.set(who.id, { who, from: who.umbrella, x: who.x, y: who.y, shows: wasHere ? 1 : -1.2 }); // first it has to shut
    if (!u) return;
    u.shows = lies ? Math.min(1, u.shows + passed / 0.6) : u.shows - passed / 0.6;
    if (u.shows <= 0 && !lies) aside.delete(who.id);
  }

  // ---- the cat ---------------------------------------------------------------------------

  function leap(b) {
    const { who } = b;
    leaving.push({ x: who.x - b.side * 2, y: who.y + 2, side: -b.side, since: time, isPale: isPale(who), step: 0 });
  }

  function drawLeaving(cat) {
    const t = time - cat.since;
    const u = clamp(t / LEAP, 0, 1);
    const walked = Math.max(0, t - LEAP - STARE) * PACE;
    const x = cat.x + cat.side * (u * 20 + walked);
    const { width: wide, height: tall, looks, steps } = CAT_WALKS;
    const looksBack = u === 1 && !walked;
    const isLeft = looksBack === (cat.side > 0);
    g.save();
    g.translate(Math.round(x) + (isLeft ? 8 : -8), Math.round(cat.y - Math.sin(u * Math.PI) * 10) - tall + 1);
    if (isLeft) g.scale(-1, 1);
    g.drawImage(cat.isPale ? paleCat(people.cat) : people.cat, (looksBack ? looks : steps[Math.floor(walked / 4) % steps.length]) * (wide + 1), 0, wide, tall, 0, 0, wide, tall);
    g.restore();
    const step = Math.floor(walked / 5);
    if (step > cat.step) press(x - cat.side * 4, cat.y + (step % 2), "paw");
    cat.step = step;
  }

  /** Between his knees. First only something that moves, then two ears and two eyes. */
  function drawCat(b, middle, foot) {
    const t = b.cat - LUMP[0];
    if (t < 0) return;
    const moves = clamp(t / (LUMP[1] - LUMP[0]), 0, 1);
    if (moves < 1) drawLump(b, middle - Math.round(b.side * 11 * (1 - moves * moves * (3 - 2 * moves))), foot, t);
    else drawHead(b, middle, foot, b.cat - LUMP[1]);
  }

  function drawLump(b, x, foot, t) {
    const jacket = jacketFor(b.from);
    const high = Math.round(6 * clamp(t / 0.3, 0, 1) + Math.sin(t * 13) * 0.8);
    for (let dx = -6; dx <= 6; dx += 1) {
      const up = Math.round(high * Math.sqrt(1 - (dx / 6.6) ** 2));
      if (up < 1) continue;
      for (let row = 1; row < up; row += 1) dot(x + dx, foot - 2 - row, 1, 1, dx > 3 ? jacket[2] : quilt(dx + 40, row, jacket));
      dot(x + dx, foot - 2 - up, 1, 1, dx > 2 ? jacket[1] : THREAD);
    }
  }

  function drawHead(b, middle, foot, t) {
    const colors = isPale(b.who) ? PALE : BLACK;
    const awake = t - OUT;
    const turns = awake < 0 || awake > 2.3 ? 0 : awake < 1.1 ? -1 : 1;
    const isAwake = awake < LOOKS ? Math.abs(awake - 1.1) > 0.08 : (awake + b.who.x * 0.1) % WAKES < 1.3;
    const rows = Math.round(HEAD.length * clamp(t / OUT, 0, 1));
    const [left, top] = [middle - 5 + turns, foot - rows];
    // The hem lifts for her.
    const jacket = jacketFor(b.from);
    [[4, 2], [6, 1], [7, 0]].forEach(([half, up]) => {
      if (rows > 2) dot(middle - half, top - up, half * 2 + 1, 1, jacket[2]);
    });
    dot(middle - 7, top, 15, rows, jacket[2]);
    dot(middle - 6, top + 1, 13, rows - 1, shadeOf(jacket[2]));
    if (rows > 2) {
      dot(middle - 4, top - 3, 9, 1, THREAD);
      for (const side of [-1, 1]) {
        dot(middle + side * 5.5 - 0.5, top - 2, 2, 1, THREAD);
        dot(middle + side * 7, top - 1, 1, 1, THREAD);
      }
    }
    for (let row = 0; row < rows; row += 1) {
      [...HEAD[row]].forEach((name, column) => {
        if (name === ".") return;
        const isPupil = turns < 0 ? column === 2 || column === 7 : column === 3 || column === 8;
        const eye = isAwake ? (isPupil ? INK : colors.e) : row === 5 ? colors.lid : colors.k;
        dot(left + column, top + row, 1, 1, name === "e" ? eye : colors[name]);
      });
    }
  }

  // ---- the cloth ------------------------------------------------------------------------------

  /** On somebody who sits. head(rows) draws him once more down to the neck, so nothing ever lies on his face. */
  function drawOn(who, { left, top, head }) {
    const b = all.get(who.id);
    if (!b) return;
    const { middle } = SIT[lookOf(who)];
    const neck = CHIN[lookOf(who)];
    const rows = FRAME.foot - neck + 2;
    const image = wrapOf(jacketFor(b.from), rows);
    const [x, y] = [left + middle - MIDDLE, top + neck];
    if (b.t >= LAID && !b.goes) g.drawImage(image, x, y);
    else {
      for (let column = 0; column < COLUMNS; column += 1) {
        const away = (b.side > 0 ? COLUMNS - 1 - column : column) / COLUMNS;
        const u = b.goes ? 1 - clamp((b.goes * TAKEN - (1 - away) * 0.3) / 0.3, 0, 1) : clamp((b.t - away * (LAID - COLUMN)) / COLUMN, 0, 1);
        if (!u) continue;
        const shown = Math.ceil(rows * Math.min(1, 0.25 + u * 0.9)); // it unfolds on the way down
        g.drawImage(image, column, 0, 1, shown, x + column, y - Math.round((1 - u) ** 2 * 15), 1, shown);
      }
    }
    if (!b.isAlone) drawCat(b, left + middle, y + rows - 2);
    head(neck);
  }

  const swingOf = ({ walks, walked }) => (still || !walks ? 0 : Math.round(Math.sin(walked * 0.28) * 1.7 - 0.4));

  /** On somebody who walks, twice: before he is drawn himself, and after. */
  function drawCape(who, frame, [left, top], isBehind, head) {
    const b = all.get(who.id);
    if (!b) return;
    const jacket = jacketFor(b.from);
    const look = lookOf(who);
    const isLeft = who.face === "side" && who.flip;
    g.globalAlpha = 1 - Math.floor(b.goes * 4) / 4;
    if (b.folds > TO_ARM[1]) {
      if (isBehind === (who.face === "back")) g.drawImage(bundleOf(jacket), left + FRAME.middle + (isLeft ? -13 : 3), top + 27);
      g.globalAlpha = 1;
      return;
    }
    const [row, column] = CARRY[look][frame];
    const neck = row + CHIN[look] - SIT[look].top;
    const rows = b.folds > TO_ARM[0] ? 10 : Math.min(FRAME.foot - 4 - neck, 20);
    const x = left + (isLeft ? FRAME.middle * 2 - column : column) - MIDDLE;
    const y = top + neck;
    if (who.face === "front") g.drawImage(isBehind ? capeOf(jacket, "front", rows, swingOf(who)) : collarOf(jacket), isBehind ? x : x + MIDDLE - 9, y);
    else if (!isBehind) {
      const image = capeOf(jacket, who.face, rows, who.face === "side" ? -Math.abs(swingOf(who)) * 2 : swingOf(who));
      g.save();
      g.translate(isLeft ? x + COLUMNS : x, y);
      if (isLeft) g.scale(-1, 1);
      g.drawImage(image, 0, 0);
      g.restore();
    }
    if (!isBehind) head(neck);
    g.globalAlpha = 1;
  }

  function drawAside({ from, shows, x, y }) {
    if (shows <= 0) return;
    const [x0, y0, wide, tall] = UMBRELLA.cuts[0];
    g.globalAlpha = Math.ceil(shows * 6) / 6;
    dot(x + 18, y + 3, tall + 4, 1, "rgba(16, 8, 40, 0.45)");
    dot(x + 16, y - 1, 6, 1, "#e0a35c");
    g.save();
    g.translate(Math.round(x) + 20, Math.round(y) + 3);
    g.rotate(-Math.PI / 2);
    g.drawImage(people.umbrella(JACKETS[from === true ? "red" : jacketOf(String(from))]).sheet, x0, y0, wide, tall, 0, 0, wide, tall);
    g.restore();
    g.globalAlpha = 1;
  }

  return {
    update, drawOn, drawCape,
    /** From here on the snow slides off him. */
    isCovered: ({ id }) => (all.get(id)?.t ?? 0) > LAID * 0.45 && !all.get(id).goes,
    /** He looks at it for a moment. */
    isNew: ({ id }) => (all.get(id)?.t ?? 9) < 2.4,
    /** With their line on the ground, as outside.js sorts them. */
    parts: () => [...leaving.map((cat) => [cat.y + 0.02, () => drawLeaving(cat)]), ...[...aside.values()].map((u) => [u.y + 0.5, () => drawAside(u)])],
  };
}
