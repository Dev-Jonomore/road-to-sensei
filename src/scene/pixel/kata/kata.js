// src/scene/pixel/kata/kata.js: the dojo during a round of kata. The teacher at the back, you in front of it, and a board on the
// wall where the row lights up. No React, and no rules: whoever plays says what happens, and this draws it.
//
// Like the other scenes it draws on a small canvas where one unit is one pixel of the art, and the browser enlarges it by a whole
// number. Positions count from the middle of the edge where the wall meets the floor: x to the right, y down.
import { BELTS } from "../belts.js";
import { loadAlive } from "./alive.js";
import { FRAME, FRAMES, RISING, loadBroom, loadMe, loadRoom, loadTeacher } from "./figures.js";
import { TIPS } from "./tips.js";

const SEEN = { width: 140, top: -92, bottom: 84 };  // what every screen has to show
const PLACES = { me: [0, 62], teacher: [0, 24] };   // where the feet are
const BOARD = { y: -67, height: 17, cell: 13 };     // the row of arrows
const LANTERNS = { x: [-62, -51, -40], y: -45 };    // one for every mistake you may make. They go out
const PLATES = { x: [41, 51, 61], y: -44 };         // one for every row of a round. They turn around when it's done
const BROOM = { x: -53, y: -29 };                   // leans against the wall beside the lamp, and its picture is 16 x 36

// Seconds.
const SWING = 0.13;   // until the sword is where it's going
const HOLDS = 0.26;   // and how long it stays there
const FADES = 0.24;   // the trail
const STEPS = { stumble: 0.7, bow: 0.9, rises: 0.16 };
const BEAT_GLOW = 0.16;

// The paths of a cut: from where to where the tip goes, counted from the middle of the chest, and how far it swings out on the way.
// Everybody's own end is in tips.js, `to` is for whoever isn't in there.
const PATHS = {
  L: { from: [31, 3], to: [-31, 3], out: [0, -9] },
  R: { from: [-31, 3], to: [31, 3], out: [0, -9] },
  U: { from: [4, 22], to: [4, -32], out: [12, 0] },
  D: { from: [4, -32], to: [6, 22], out: [12, 0] },
};
const CHEST = -24;

// Sparring: a cut that flies at you. From the teacher, around a bend, and then at you from the side it comes from. Positions in the room.
const FLIES = {
  L: { from: [-6, 2], bend: [-70, 2], to: [-25, 38], away: [-1, 0] },
  R: { from: [6, 2], bend: [70, 2], to: [25, 38], away: [1, 0] },
  U: { from: [0, -6], bend: [0, -46], to: [0, 8], away: [0, -1] },
  D: { from: [10, 24], bend: [50, 62], to: [0, 59], away: [0, 1] }, // at his feet, not below them: on a monitor the buttons are there
};
const LANDS_SOON = 0.3; // seconds. From then on the corners around the place light up

/** An arrow up, for the board. The others are this one, turned. */
const ARROW = ["....#....", "...###...", "..#####..", ".#######.", "...###...", "...###...", "...###...", "...###...", "........."];
const COLORS = {
  off: "#3b2b46", next: "#8a6f9c", lit: "#8fe9ff", mine: "#ffce6a", gold: "#fff1b0", wrong: "#ff6b7d",
  board: "#1c1226", edge: "#54384f", edgeOnBeat: "#a8714a",
  flame: ["#fff0b8", "#ffb347", "#c8612c"], paperOff: ["#6a5660", "#51414f", "#3a2f40"],
};
const GOLD = ["#fffbe0", "#ffdf7a", "#e0963a"];
const CHALK = ["#ffffff", "#cfd8ee", "#8f97c0"];

const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const soft = (t) => 1 - (1 - t) * (1 - t);
/** Always the same number between 0 and 1 for the same n. */
const chance = (n) => Math.abs(Math.sin(n * 127.1 + 11.7) * 43758.5) % 1;
/** Which cell of it, [column, row], is at x, y when it points that way. */
const turned = (cut, x, y) => ({ U: [x, y], D: [x, 8 - y], L: [y, x], R: [y, 8 - x] })[cut];

/**
 * @param canvas the visible canvas; its parent decides the size
 * @param skin   which of the eight you are, and the color of your belt
 * @param still  true: nothing moves by itself, one only sees where it ends up
 * @param weather what falls outside the window, "rain", "snow" or "clear", see shared/weather.js
 * @param clock  () => milliseconds, or "hand": then only advance() moves the time
 * @returns {{ ready, set, rise, cut, come, block, hit, stumble, bow, beat, advance, look, stop }}
 *   set({ row, lanterns, plates, hasBroom }): what's on the wall. row: [{ cut: "L" or null, look: "off", "next", "lit", "mine", "gold" or "wrong" }, ...]
 *   rise(): the teacher gets up, if it's lying there. lie(): and lies down again
 *   cut(who, "L", isOnBeat), stumble(who), bow(who): who is "me" or "teacher"
 *   come("L", seconds, hasArrow): one cut flies at you and is there after so long. block(): the next one of them is gone, and hit(): all of them
 *   beat(): once for every beat, for the light around the board
 */
export function createKata(canvas, { skin = "student", belt = "white", still = false, weather = "rain", clock = () => performance.now() } = {}) {
  const g = canvas.getContext("2d");
  const byHand = clock === "hand";
  const opened = byHand ? 0 : (Date.now() / 1000) % 86_400; // what goes on outside goes on without you, and it's the same for everybody
  let art = null;     // { room, paint, me, teacher, broom }
  let view = { left: 0, top: 0, width: 1, height: 1 };
  let wall = { row: [], lanterns: 3, plates: 0, hasBroom: false };
  let now = 0;
  let last = null;
  let frame = 0;
  let stopped = false;
  let onBeatAt = -9;
  let wentOutAt = -9;
  const people = {
    me: { frame: "ready", since: -9, until: 0, cut: null },
    teacher: { frame: "folded", since: -9, until: Infinity, cut: null },
  };
  let trails = []; // { who, path, colors, at }
  let sparks = []; // { x, y, dx, dy, at, lasts, color }
  let flying = []; // { cut, at, lands, hasArrow }, the first to land in front

  // ---- what happens ------------------------------------------------------------

  function pose(who, name, seconds) {
    Object.assign(people[who], { frame: name, since: now, until: now + seconds });
  }

  function cut(who, direction, isOnBeat = false) {
    const [x, y] = PLACES[who];
    pose(who, direction, SWING + HOLDS);
    const colors = who === "teacher" ? CHALK : isOnBeat ? GOLD : BELTS[belt] ?? BELTS.white;
    const path = { ...PATHS[direction], to: TIPS[who === "me" ? skin : who]?.[direction] ?? PATHS[direction].to };
    trails = [...trails.filter((one) => now - one.at < SWING + FADES), { who, path, colors, at: now }];
    if (!isOnBeat || still) return;
    const [tx, ty] = path.to;
    for (let n = 0; n < 9; n += 1) {
      const turn = chance(now * 31 + n) * Math.PI * 2;
      const speed = 14 + chance(now * 17 + n * 3) * 26;
      sparks.push({ x: x + tx, y: y + CHEST + ty, dx: Math.cos(turn) * speed, dy: Math.sin(turn) * speed - 8, at: now + SWING, lasts: 0.35 + chance(n) * 0.25, color: GOLD[n % 2] });
    }
  }

  function rise() {
    if (people.teacher.frame !== "folded") return;
    if (still) pose("teacher", "ready", 0);
    else pose("teacher", RISING[0], STEPS.rises);
  }

  /** What comes after a pose by itself. */
  function goOn(who) {
    const person = people[who];
    if (now < person.until) return;
    const step = RISING.indexOf(person.frame);
    if (step >= 0) {
      const next = RISING[step + 1];
      pose(who, next ?? "ready", next ? STEPS.rises : 0);
    } else if (person.frame !== "ready") pose(who, "ready", 0);
  }

  // ---- drawing -----------------------------------------------------------------

  const dot = (x, y, wide, tall, color) => {
    g.fillStyle = color;
    g.fillRect(Math.round(x), Math.round(y), wide, tall);
  };

  function drawArrow(cut, x, y, color) {
    for (let row = 0; row < 9; row += 1) for (let column = 0; column < 9; column += 1) {
      const [from, line] = turned(cut, column, row);
      if (ARROW[line]?.[from] === "#") dot(x + column, y + row, 1, 1, color);
    }
  }

  function drawBoard() {
    const { row } = wall;
    const inner = Math.max(5, row.length) * BOARD.cell + 3;
    const x = -Math.ceil(inner / 2);
    const glows = !still && now - onBeatAt < BEAT_GLOW;
    dot(x - 2, BOARD.y - 1, inner + 4, BOARD.height + 2, "#150d1f");
    dot(x - 1, BOARD.y, inner + 2, BOARD.height, glows ? COLORS.edgeOnBeat : COLORS.edge);
    dot(x, BOARD.y + 1, inner, BOARD.height - 2, COLORS.board);
    const first = -Math.floor((row.length * BOARD.cell) / 2) + 2;
    row.forEach(({ cut: direction, look }, i) => {
      const at = first + i * BOARD.cell;
      if (!direction) {
        dot(at + 3, BOARD.y + 7, 3, 3, COLORS.off);
        return;
      }
      if (look !== "off" && look !== "next") {
        g.globalAlpha = 0.22;
        dot(at - 1, BOARD.y + 3, 11, 11, COLORS[look]);
        g.globalAlpha = 1;
      }
      drawArrow(direction, at, BOARD.y + 4, COLORS[look]);
    });
  }

  function drawLanterns() {
    LANTERNS.x.forEach((x, n) => {
      const burns = n < wall.lanterns;
      const [light, middle, dark] = burns ? COLORS.flame : COLORS.paperOff;
      const flickers = burns && !still && Math.floor(now * 7 + n * 3) % 9 === 0;
      if (burns) {
        g.globalAlpha = flickers ? 0.1 : 0.14;
        dot(x - 5, LANTERNS.y - 4, 19, 20, COLORS.flame[1]);
        dot(x - 3, LANTERNS.y - 6, 15, 24, COLORS.flame[1]);
        g.globalAlpha = 1;
      }
      dot(x + 4, LANTERNS.y - 4, 1, 4, "#150d1f");
      dot(x + 1, LANTERNS.y, 7, 12, "#150d1f");
      dot(x, LANTERNS.y + 2, 9, 8, "#150d1f");
      dot(x + 1, LANTERNS.y + 2, 7, 8, middle);
      dot(x + 2, LANTERNS.y + 1, 5, 10, middle);
      dot(x + 3, LANTERNS.y + 3, 3, 6, flickers ? middle : light);
      dot(x + 1, LANTERNS.y + 5, 7, 1, dark);
      dot(x + 1, LANTERNS.y + 8, 7, 1, dark);
      // A bit of smoke from the one that has just gone out.
      const t = now - wentOutAt;
      if (!still && n === wall.lanterns && t < 0.9) {
        g.globalAlpha = 0.7 * (1 - t / 0.9);
        for (let i = 0; i < 3; i += 1) dot(x + 4 + Math.sin(t * 9 + i) * 2, LANTERNS.y - 2 - t * 12 - i * 3, 1 + (i % 2), 1, "#cbbccb");
        g.globalAlpha = 1;
      }
    });
  }

  function drawPlates() {
    PLATES.x.forEach((x, n) => {
      const isDone = n < wall.plates;
      dot(x - 1, PLATES.y - 1, 9, 13, "#150d1f");
      dot(x, PLATES.y, 7, 11, isDone ? "#e2b06a" : "#6b4a3a");
      dot(x, PLATES.y, 7, 1, isDone ? "#f6d79a" : "#82604a");
      if (isDone) [[1, 6], [2, 7], [3, 6], [4, 5], [5, 4]].forEach(([dx, dy]) => dot(x + dx, PLATES.y + dy, 1, 2, "#5a3320")); // a tick
    });
  }

  function drawPerson(who) {
    const { frame: name, since } = people[who];
    const [x, y] = PLACES[who];
    const isLying = RISING.includes(name);
    const index = isLying ? FRAMES.length + RISING.indexOf(name) : FRAMES.indexOf(name);
    // The teacher hangs a little above the floor, and there's nobody to stand on it.
    const floats = who === "teacher" && !isLying ? 2 + (still ? 0 : Math.round(Math.sin(now * 2.1))) : 0;
    const t = now - since;
    const isSwinging = Object.hasOwn(PATHS, name) && t < SWING;
    const sways = name === "stumble" && !still ? Math.round(Math.sin(t * 22) * 2 * clamp(1 - t / STEPS.stumble)) : 0;
    const wide = who === "teacher" ? 16 - floats : 20;
    g.globalAlpha = 0.35;
    dot(x - wide / 2, y - 2, wide, 3, "#150d1f");
    dot(x - wide / 2 - 2, y - 1, wide + 4, 1, "#150d1f");
    g.globalAlpha = 1;
    const sheet = art[who];
    const shown = isSwinging && !still ? FRAMES.indexOf("ready") : index; // the trail is faster than the eye
    g.drawImage(sheet, shown * FRAME.width, 0, FRAME.width, FRAME.height, x - FRAME.middle + sways, y - FRAME.foot - floats, FRAME.width, FRAME.height);
  }

  /** What the sword leaves behind: wide in the middle, and it thins out from where it came from. */
  function drawTrail({ who, path: { from, to, out }, colors, at }) {
    const t = now - at;
    if (t < 0 || t > SWING + FADES) return;
    const [x, y] = PLACES[who];
    const head = still ? 1 : soft(clamp(t / SWING));
    const tail = still ? 0 : soft(clamp((t - SWING * 0.6) / FADES));
    const isFlat = out[0] === 0;
    for (let i = 0; i <= 64; i += 1) {
      const s = i / 64;
      if (s > head || s < tail) continue;
      const bend = Math.sin(s * Math.PI);
      const px = x + from[0] + (to[0] - from[0]) * s + out[0] * bend;
      const py = y + CHEST + from[1] + (to[1] - from[1]) * s + out[1] * bend;
      const age = (head - s) / Math.max(0.01, head - tail); // 0 at the sword
      const thick = Math.max(1, Math.round(bend * 5 * (1 - age * 0.6)));
      const color = colors[age < 0.3 ? 0 : age < 0.65 ? 1 : 2];
      if (isFlat) dot(px, py, 1, thick, color);
      else dot(px - thick, py, thick, 1, color);
    }
  }

  /** One that flies at you, with the corners around where it's going to be. */
  function drawFlying({ cut: side, at, lands, hasArrow }, isNext) {
    const { from, bend, to, away } = FLIES[side];
    const t = still ? 1 : clamp((now - at) / (lands - at), 0, 1.12);
    const along = (i) => (1 - t) * (1 - t) * from[i] + 2 * t * (1 - t) * bend[i] + t * t * to[i];
    const x = Math.round(along(0)), y = Math.round(along(1));
    const isFlat = away[0] === 0;
    const half = Math.round(5 + 6 * Math.min(1, t));
    if (isNext) {
      const color = lands - now < LANDS_SOON ? COLORS.mine : COLORS.lit;
      g.globalAlpha = 0.75;
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        const cx = to[0] + a * (isFlat ? 11 : 5), cy = to[1] + b * (isFlat ? 5 : 11);
        dot(cx - (a > 0 ? 2 : 0), cy, 3, 1, color);
        dot(cx, cy - (b > 0 ? 2 : 0), 1, 3, color);
      }
      g.globalAlpha = 1;
    }
    // A crescent, with its belly toward you.
    for (let i = -half; i <= half; i += 1) {
      const thick = Math.max(1, Math.round(4.4 * (1 - (i / half) ** 2)));
      const back = Math.round(((i / half) ** 2) * half * 0.55);
      const [px, py] = isFlat ? [x + i, y + away[1] * back] : [x + away[0] * back, y + i];
      for (let n = 0; n < thick; n += 1) dot(px + away[0] * n, py + away[1] * n, 1, 1, CHALK[Math.min(2, n >> 1)]);
    }
    if (hasArrow) drawArrow(side, x - 4 + away[0] * 11, y - 4 + away[1] * 10, isNext ? COLORS.mine : COLORS.lit);
  }

  function drawSparks() {
    sparks = sparks.filter(({ at, lasts }) => now < at + lasts);
    for (const { x, y, dx, dy, at, color } of sparks) {
      const t = now - at;
      if (t > 0) dot(x + dx * t, y + dy * t + 40 * t * t, 1, 1, color);
    }
  }

  function draw() {
    if (!art) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.drawImage(art.room, 0, 0);
    g.setTransform(1, 0, 0, 1, -view.left, -view.top);
    if (!still) art.alive(g, opened + now, weather);
    drawLanterns();
    drawPlates();
    drawBoard();
    if (wall.hasBroom) g.drawImage(art.broom, BROOM.x, BROOM.y);
    drawPerson("teacher");
    trails.filter(({ who }) => who === "teacher").forEach(drawTrail); // in front of it
    flying.toReversed().forEach((one, n) => drawFlying(one, n === flying.length - 1));
    trails.filter(({ who }) => who === "me").forEach(drawTrail);      // and behind you, because you're looking away from us
    drawPerson("me");
    drawSparks();
  }

  // ---- size and time -----------------------------------------------------------

  function fit() {
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.parentElement.clientWidth * ratio;
    const height = canvas.parentElement.clientHeight * ratio;
    if (!width || !height || !art) return;
    const tall = SEEN.bottom - SEEN.top;
    const zoom = Math.max(1, Math.floor(Math.min(width / SEEN.width, height / tall)));
    const columns = Math.ceil(width / zoom);
    const rows = Math.ceil(height / zoom);
    Object.assign(canvas, { width: columns, height: rows });
    Object.assign(canvas.style, { width: `${(columns * zoom) / ratio}px`, height: `${(rows * zoom) / ratio}px` });
    view = { left: -Math.floor(columns / 2), top: SEEN.top - Math.round((rows - tall) * 0.4), width: columns, height: rows };
    art.room = art.paint(view);
    draw();
  }

  function advance(seconds) {
    for (let left = Math.min(seconds, 60); left > 1e-6 && art; left -= 1 / 60) {
      now += Math.min(left, 1 / 60);
      goOn("me");
      goOn("teacher");
    }
    draw();
  }

  function loop() {
    if (stopped) return;
    const ms = clock();
    advance(Math.min(0.1, Math.max(0, (ms - (last ?? ms)) / 1000)));
    last = ms;
    frame = requestAnimationFrame(loop);
  }

  const observer = new ResizeObserver(fit);
  const ready = Promise.all([loadRoom(), loadMe(skin, belt), loadTeacher(), loadBroom(), loadAlive()]).then(([paint, me, teacher, broom, alive]) => {
    if (stopped) return;
    art = { paint, me, teacher, broom, alive, room: null };
    fit();
    observer.observe(canvas.parentElement);
    if (!byHand) loop();
  });

  return {
    ready,
    set(change) {
      if (change.lanterns < wall.lanterns) wentOutAt = now;
      wall = { ...wall, ...change };
      if (art?.room) draw();
    },
    rise,
    lie: () => pose("teacher", "folded", Infinity),
    cut,
    come(side, seconds, hasArrow) { flying = [...flying, { cut: side, at: now, lands: now + seconds, hasArrow }]; },
    block() { flying = flying.slice(1); },
    hit() { flying = []; },
    stumble: (who) => pose(who, "stumble", STEPS.stumble),
    bow: (who) => pose(who, "bow", STEPS.bow),
    beat() { onBeatAt = now; },
    advance,
    /** For tests: who's in which frame, and what's on the wall. */
    look: () => ({ me: people.me.frame, teacher: people.teacher.frame, flying: flying.map(({ cut: side }) => side).join(""), ...wall }),
    stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
    },
  };
}
