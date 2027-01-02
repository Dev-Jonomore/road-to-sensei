// src/scene/pixel/outside/snowed.js: what the snow does with people. Whoever sits gets white, whoever walks leaves footprints,
// and everybody breathes little clouds.
//
// snowed goes from 0 to 1: first hat and shoulders, then everything but the face, and above 0.95 a snowman looks out of it with two eyes,
// with the tower still on his head. Whoever gets up shakes, and it all comes off.
import { CARRY, CHIN, EYES, FRAME, ON_HEADS, SIT, layer } from "./people.js";
import { PATTERN, chance } from "./weather.js";

const SNOWMAN = 240; // seconds of sitting there until he is one
const LEVELS = 48;
const ROUND = 0.95; // from here on it closes over him, and he's a snowman with two black eyes
const CLOSES = 1.1; // seconds
const STEPS = 32;
const MELTS = 4; // seconds, when it stops snowing
const SLIDES = 1; // seconds, when he gets a blanket
const SHAKES = 0.55;
const PULL = 190; // how fast clumps fall faster, in cells a second, a second
const DUST = 0.45; // seconds
const FILLS = 30; // seconds until a footprint is white again
const PACE = 8.5; // cells from one to the next
const WHITE = ["#6a70b4", "#929ad2", "#b8c0ea", "#d8def8", "#f3f5ff"];
const COAL = "#1c1124";

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const numberOf = (id) => [...String(id)].reduce((sum, letter) => (sum * 3 + letter.charCodeAt(0)) % 997, 7);
/** Somebody who was there before we came: always the same for the same friend. */
const guess = (id) => 0.15 + 0.8 * chance(numberOf(id));

export function createSnowed({ g, dot, still }) {
  const all = new Map(); // by id: { value, closed, told, goal, sat, shook, step, slides }
  const made = new Map(); // pictures of the white alone
  let clumps = [];
  let prints = [];
  let time = 0;
  let life = null;

  // ---- how white ------------------------------------------------------------------------

  function startOf(who) {
    if (who.snowed !== undefined) return who.snowed;
    if (who.mine) return 0;
    return who.since ? clamp((Date.now() - who.since) / 1000 / SNOWMAN, 0, 1) : guess(who.id);
  }

  /** It comes off the whole figure, to both sides. When he shakes it flies. */
  function shed(who, value, flies) {
    const many = Math.round((flies ? 10 : 6) + value * 16);
    for (let i = 0; i < many; i += 1) {
      const side = i % 2 ? 1 : -1;
      const high = 6 + chance(i + who.x) * 24;
      clumps.push({
        x: who.x + side * (5 + (1 - high / 32) * 9),
        y: who.y - who.lift - high,
        goes: side * (flies ? 12 + chance(i * 3) * 26 : 3 + chance(i * 3) * 8),
        up: flies ? 14 + chance(i * 5) * 26 : 0,
        ground: Math.round(who.y + chance(i * 7) * 6 - 2),
        since: time + chance(i * 11) * (flies ? SHAKES * 0.7 : SLIDES * 0.8),
        size: 1 + Math.floor(chance(i * 13) * 2.4),
      });
    }
  }

  function getWhite(who, one, passed, { snows, isCovered }) {
    if (isCovered(who)) {
      if (one.value > 0.04 && !one.slides && !still) shed(who, one.value, false);
      Object.assign(one, { slides: true, goal: undefined, value: still ? 0 : Math.max(0, one.value - passed / SLIDES) });
      return;
    }
    one.slides = false;
    if (one.goal === undefined) {
      one.value = clamp(one.value + (snows ? passed / SNOWMAN : -passed / MELTS), 0, 1);
      return;
    }
    // Told something new it gets there quickly, but not at once.
    one.value += clamp(one.goal - one.value, -passed / 2, passed / 2);
    if (Math.abs(one.goal - one.value) < 0.001) one.goal = undefined;
  }

  /**
   * Once for every picture.
   * @param tools { snows: is it snowing, white: how much lies there, isCovered(person): has he got a blanket round him }
   */
  function update(nowLife, tools) {
    if (nowLife !== life) {
      all.clear();
      [clumps, prints, time, life] = [[], [], 0, nowLife];
    }
    const passed = Math.max(0, life.time - time);
    time = life.time;
    for (const who of life.people) {
      if (!all.has(who.id)) {
        const value = who.sits && tools.snows && !tools.isCovered(who) ? startOf(who) : 0;
        all.set(who.id, { value, closed: value > ROUND ? 1 : 0, told: who.snowed, sat: who.sits, shook: -9, step: null });
      }
      const one = all.get(who.id);
      if (who.snowed !== one.told) {
        one.told = who.snowed;
        if (who.sits && tools.snows) one.goal = who.snowed;
      }
      if (who.sits) getWhite(who, one, passed, tools);
      else {
        if (one.sat && one.value > 0.03 && !still) {
          shed(who, one.value, true);
          one.shook = time;
        }
        Object.assign(one, { value: 0, closed: 0, goal: undefined, slides: false });
      }
      const wanted = one.value > ROUND ? 1 : 0;
      one.closed = still ? wanted : one.closed + clamp(wanted - one.closed, -passed / CLOSES, passed / CLOSES);
      one.sat = who.sits;
      walk(who, one, tools.white);
    }
    for (const id of all.keys()) if (!life.people.some((who) => who.id === id)) all.delete(id);
    clumps = clumps.filter(({ lands }) => lands === undefined || time - lands < DUST);
    prints = prints.filter(({ since }) => time - since < FILLS);
  }

  // ---- footprints -----------------------------------------------------------------------

  function walk(who, one, white) {
    const step = Math.floor(who.walked / PACE);
    const isNew = one.step !== null && step !== one.step && who.walks && !who.gone;
    one.step = step;
    if (!isNew || white < 0.5 || still || who.lift > 0.5) return;
    const side = step % 2 ? 1 : -1;
    if (who.face === "side") press(who.x, who.y + side, "side");
    else press(who.x + side * 3 - 1, who.y, "up");
  }

  /** @param kind "up", "side", or "paw" for a cat */
  function press(x, y, kind) {
    prints.push({ x: Math.round(x), y: Math.round(y), kind, since: time });
    if (prints.length > 500) prints.shift();
  }

  function drawPrints(white) {
    for (const { x, y, kind, since } of prints) {
      const left = Math.min(1, (1 - (time - since) / FILLS) * 1.15) * white;
      const alpha = Math.ceil(left * 10) / 10;
      const [dark, light] = [`rgba(52, 50, 112, ${(alpha * 0.9).toFixed(2)})`, `rgba(238, 242, 255, ${(alpha * 0.85).toFixed(2)})`];
      const [dx, dy, wide, tall] = { paw: [0, 0, 2, 1], side: [-2, 0, 5, 2], up: [0, -1, 3, 3] }[kind];
      dot(x + dx, y + dy, wide, tall, dark);
      dot(x + dx, y + dy + tall, wide, 1, light);
    }
  }

  // ---- on somebody who sits ----------------------------------------------------------------

  /** The white alone, in the frame of whoever sits: what has fallen on him, or the two balls that close over him. */
  function whiteOn(sheet, frame, paint, step) {
    const key = `${sheet.look} ${frame} ${paint.name} ${step}`;
    if (!made.has(key)) made.set(key, paint(sheet, frame, step));
    return made.get(key);
  }

  const bodyOf = (sheet, frame) => {
    const { data } = sheet.right.getContext("2d").getImageData(frame * FRAME.width, 0, FRAME.width, FRAME.height);
    return (x, y) => data[(y * FRAME.width + x) * 4 + 3] > 0;
  };

  /** From the hat and the shoulders down. The face stays free. */
  function fallen(sheet, frame, level) {
    const part = level / LEVELS;
    const { width, height, foot } = FRAME;
    const image = layer(width, height);
    const c = image.getContext("2d");
    const isBody = bodyOf(sheet, frame);
    const { middle } = SIT[sheet.look];
    const chin = CHIN[sheet.look];
    const row = EYES[sheet.look][2];
    const cells = new Set();
    for (let x = 0; x < width; x += 1) {
      let deep = 0;
      for (let y = 0; y <= foot; y += 1) {
        deep = isBody(x, y) ? deep + 1 : 0;
        const isFace = Math.abs(x - middle) < 6 && y > row - 2 && y < chin;
        if (deep && !isFace && part >= Math.min(ROUND - 0.02, 0.02 + Math.min(deep - 1, 12) * 0.055 + chance(x * 7.3 + y * 31.7) * 0.2)) cells.add(y * width + x);
      }
    }
    const has = (x, y) => cells.has(y * width + x);
    for (const cell of cells) {
      const [x, y] = [cell % width, Math.floor(cell / width)];
      c.fillStyle = WHITE[(!has(x + 1, y) && has(x - 1, y)) || !has(x, y + 1) ? 2 : has(x, y - 1) ? 3 : 4];
      c.fillRect(x, y, 1, 1);
    }
    return image;
  }

  /** It comes from the ground up and from the hat down, meets at the face, and then there are two eyes. Backwards it opens at the face. */
  function closing(sheet, frame, step) {
    const part = step / STEPS;
    const { width, height, foot } = FRAME;
    const image = layer(width, height);
    const c = image.getContext("2d");
    const isBody = bodyOf(sheet, frame);
    const { middle, top } = SIT[sheet.look];
    const chin = CHIN[sheet.look];
    const [left, right, row] = EYES[sheet.look];
    const head = { x: middle, y: chin - 8, wide: 10.4, tall: 9.6 };
    const belly = { x: middle, y: foot - 3, wide: 17.2, tall: 11.5 };
    const far = (ball, x, y) => ((x - ball.x) / ball.wide) ** 2 + ((y - ball.y) / ball.tall) ** 2;
    const isWhite = (x, y) => y <= foot && (isBody(x, y) || Math.min(far(head, x, y), far(belly, x, y)) <= 1);
    for (let y = 0; y <= foot; y += 1) {
      const way = y > row ? (foot - y) / (foot - row) : clamp((y - top + 4) / (row - top + 4), 0, 1);
      for (let x = 0; x < width; x += 1) {
        if (!isWhite(x, y) || part < 0.04 + way * 0.7 + (PATTERN[y & 3][x & 3] / 16) * 0.2) continue;
        // Lit from the left above.
        const ball = far(head, x, y) < 1 && y < chin ? head : belly;
        const light = -((x - ball.x) / ball.wide) * 0.6 - ((y - ball.y) / ball.tall) * 0.8 + chance(x * 3 + y * 17) * 0.16;
        let tone = [-0.58, -0.22, 0.32].filter((edge) => light > edge).length + 1;
        if (ball === belly && y === chin && Math.abs(x - middle) < 8) tone = 1;
        if (!isWhite(x + 1, y) || !isWhite(x, y + 1)) tone = Math.min(tone, y > foot - 3 ? 0 : 1);
        c.fillStyle = WHITE[tone];
        c.fillRect(x, y, 1, 1);
      }
    }
    if (step === STEPS) {
      c.fillStyle = COAL;
      for (const x of [left, right]) c.fillRect(x, row, 2, 2);
    }
    return image;
  }

  const closedOf = ({ id }) => Math.round((all.get(id)?.closed ?? 0) * STEPS);
  const isSnowman = (who) => closedOf(who) > STEPS / 2;

  /** While he breathes out, his outline looks out above him by one cell. That one is white, too, or it lights up with every breath. */
  function drawBehind(who, sheet, frame, [left, top]) {
    const level = Math.round((all.get(who.id)?.value ?? 0) * LEVELS);
    const { waist } = sheet.sit;
    if (level) g.drawImage(whiteOn(sheet, frame, fallen, level), 0, 0, FRAME.width, waist, left, top, FRAME.width, waist);
  }

  /** Over him, and under what lies on his head. @param rows only so many from the top, when a blanket hides the rest */
  function drawOn(who, sheet, frame, [left, top], sinks, rows = FRAME.height) {
    g.save();
    g.beginPath();
    g.rect(left, top, FRAME.width, rows);
    g.clip();
    drawAll(who, sheet, frame, [left, top], sinks);
    g.restore();
  }

  function drawAll(who, sheet, frame, [left, top], sinks) {
    const level = Math.round((all.get(who.id)?.value ?? 0) * LEVELS);
    const closed = closedOf(who);
    if (level && closed < STEPS) {
      const image = whiteOn(sheet, frame, fallen, level);
      const { waist } = sheet.sit;
      if (sinks) {
        g.drawImage(image, 0, waist, FRAME.width, FRAME.height - waist, left, top + waist, FRAME.width, FRAME.height - waist);
        g.drawImage(image, 0, 0, FRAME.width, waist, left, top + 1, FRAME.width, waist);
      } else g.drawImage(image, left, top);
    }
    if (!closed) return;
    g.drawImage(whiteOn(sheet, frame, closing, closed), left, top);
    const [one, other, row] = EYES[sheet.look];
    if (closed === STEPS && !still && (time + who.x) % 4.7 < 0.14) for (const x of [one, other]) dot(left + x, top + row, 2, 1, WHITE[3]);
  }

  /** The same once more over ears that are in front of everything. */
  function drawOnEars(who, sheet, frame, [left, top], rows) {
    const closed = closedOf(who);
    if (closed) g.drawImage(whiteOn(sheet, frame, closing, closed), 0, 0, FRAME.width, rows, left, top, FRAME.width, rows);
  }

  /** And on top of each thing. Whatever lies highest gets the most. */
  function powder(who, heads, name, x, y, isLast) {
    const deep = Math.round((all.get(who.id)?.value ?? 0) * (isLast ? 3.4 : 1.7));
    if (!deep) return;
    const key = `${name} ${deep}`;
    if (!made.has(key)) made.set(key, paintPowder(heads, ON_HEADS[name].cut, deep));
    g.drawImage(made.get(key), x, y);
  }

  function paintPowder(heads, [x0, y0, wide, tall], deep) {
    const image = layer(wide, tall);
    const c = image.getContext("2d");
    c.drawImage(heads, x0, y0, wide, tall, 0, 0, wide, tall);
    const { data } = c.getImageData(0, 0, wide, tall);
    c.clearRect(0, 0, wide, tall);
    for (let x = 0; x < wide; x += 1) {
      const first = Array.from({ length: tall }, (_, y) => y).find((y) => data[(y * wide + x) * 4 + 3] > 0) ?? tall;
      const end = first + Math.max(1, deep - (chance(x * 5.1) > 0.6 ? 1 : 0));
      for (let y = first; y < Math.min(tall, end); y += 1) {
        c.fillStyle = WHITE[y === first ? 4 : y === end - 1 ? 2 : 3];
        c.fillRect(x, y, 1, 1);
      }
    }
    return image;
  }

  /** On hat and shoulders of somebody who walks: only a little. */
  function drawDust(who, image, frame, [left, top], white) {
    const step = Math.ceil(white * 4);
    const key = `dust ${who.look} ${who.flip && who.face === "side"} ${frame} ${step}`;
    if (!made.has(key)) made.set(key, paintDust(image, frame, step / 4));
    g.drawImage(made.get(key), left, top);
  }

  function paintDust(from, frame, part) {
    const { width, height, foot } = FRAME;
    const image = layer(width, height);
    const c = image.getContext("2d");
    const { data } = from.getContext("2d").getImageData(frame * width, 0, width, height);
    const tops = Array.from({ length: width }, (_, x) => { for (let y = 0; y < height; y += 1) if (data[(y * width + x) * 4 + 3]) return y; return height; });
    const crown = Math.min(...tops);
    tops.forEach((y, x) => {
      if (y > foot - 15 || chance(x * 3.7) > part) return;
      const deep = y < crown + 3 || chance(x * 9.1) > 0.5 ? 2 : 1;
      c.fillStyle = WHITE[4];
      c.fillRect(x, y, 1, 1);
      c.fillStyle = WHITE[3];
      if (deep > 1) c.fillRect(x, y + 1, 1, 1);
    });
    return image;
  }

  // ---- in the air -----------------------------------------------------------------------------

  function drawClumps() {
    for (const clump of clumps) {
      const t = time - clump.since;
      if (t < 0) continue;
      const y = clump.y - clump.up * t + (PULL / 2) * t * t;
      if (clump.lands === undefined && y < clump.ground) {
        dot(clump.x + clump.goes * t, y, clump.size, clump.size, WHITE[4]);
        continue;
      }
      if (clump.lands === undefined) Object.assign(clump, { lands: time, x: clump.x + clump.goes * t });
      const u = (time - clump.lands) / DUST;
      const wide = clump.size + Math.round(u * 3);
      dot(clump.x - (wide >> 1), clump.ground - Math.round(u * 2), wide, 1, `rgba(238, 242, 255, ${(Math.ceil((1 - u) * 5) / 6).toFixed(2)})`);
    }
  }

  /** A little cloud in front of the mouth, everybody in their own time. */
  function drawBreath(who, sheet, look) {
    if (still || who.gone || who.face === "back" || isSnowman(who)) return;
    const seed = numberOf(who.id);
    const u = ((time + seed * 0.37) % (4.4 + chance(seed) * 3)) / 1.1;
    if (u > 1) return;
    const standing = SIT[look] && CARRY[look][0][0] + CHIN[look] - SIT[look].top;
    const chin = who.sits ? CHIN[look] : standing ?? FRAME.foot - sheet.tall + 13;
    const isSide = who.face === "side";
    const x = Math.round(who.x + (isSide && who.flip ? -1 : 1) * ((isSide ? 7 : 3) + u * 5));
    const y = Math.round(who.y - who.lift - FRAME.foot + chin - 3 - u * 4);
    const color = `rgba(232, 236, 255, ${(Math.ceil(Math.sin(Math.min(1, u + 0.12) * Math.PI) * 5) * 0.11).toFixed(2)})`;
    const wide = 2 + Math.round(u * 3);
    dot(x - (wide >> 1), y, wide, 1, color);
    if (u > 0.3) dot(x - (wide >> 1) + 1, y - 1, wide - 1, 1, color);
    if (u > 0.6) dot(x - (wide >> 1), y + 1, wide - 2, 1, color);
  }

  return {
    update, press, drawPrints, drawOn, drawBehind, drawOnEars, drawDust, powder, drawClumps, drawBreath, isSnowman,
    /** How far he is to the side while he shakes. */
    shakes({ id }) {
      const t = time - (all.get(id)?.shook ?? -9);
      return t < SHAKES ? Math.round(Math.sin(t * 42) * 1.4 * (1 - t / SHAKES)) : 0;
    },
  };
}
