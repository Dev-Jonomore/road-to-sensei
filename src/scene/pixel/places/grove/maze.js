// src/scene/pixel/places/grove/maze.js: the plan of the bamboo, another one every week. Only numbers, nothing is drawn in here.
//
// The same week is the same maze for everybody, so friends can tell each other the way. The way in, the clearing in the
// middle and everything in it stay where they are, the ways between them change.
import { FOUND } from "./found.js";

export const SIZE = [480, 520];
export const CELL = [52, 54]; // from one wall to the next
const [WIDE, TALL] = CELL;
const [LEFT, TOP] = [6, 51];
const [COLUMNS, ROWS] = [9, 8];
const DOOR = [8, 5]; // the cell one comes in through, at the right edge
export const MIDDLE = { columns: [3, 5], rows: [3, 4] };
// Where the clearing may open: [cell in it, direction]. Not where its bench and its tunnel are.
const OPENINGS = [[[3, 4], 2], [[4, 4], 2], [[5, 4], 2], [[5, 4], 1]];
const SIDES = [[-1, 0], [1, 0], [0, 1], [0, -1]]; // left, right, down, up
const BACK = [1, 0, 3, 2];
const ON = SIDES.map(([x, y]) => y * COLUMNS + x); // the same from one id to the next
const ENDS = [8, 12]; // how many dead ends there may be
const ROOM = { side: 11, below: 4, above: 7 }; // what the middle between the feet keeps from the walls
const WEEK = 7 * 24 * 60 * 60 * 1000;
const MONDAY = Date.UTC(2026, 11, 28);

/** What lies in the dead ends. The first seven are there every week, the others when there is room. half, deep: how much ground it takes. */
export const FINDS = {
  drinks_machine: { what: "a drinks machine, it glows through the bamboo and can be seen from two ways off", half: 15, foot: 14, deep: 10 },
  signpost: { what: "a signpost, it points straight into the thicket", half: 4, foot: 19, deep: 3 },
  sleeping_cat: { what: "a cat, curled up and fast asleep", half: 13, foot: 21, deep: 4 },
  frog: { what: "a frog, it hops away when somebody comes", half: 0, foot: 20, deep: 0 },
  one_sandal: { what: "one single sandal", half: 7, foot: 20, deep: 3 },
  radish: { what: "a radish, it grows in the middle of the path", half: 7, foot: 20, deep: 3 },
  dead_lantern: { what: "a paper lantern that has gone out", half: 8, foot: 20, deep: 3 },
  other_sandal: { what: "another single sandal", half: 7, foot: 20, deep: 3 },
  mushrooms: { what: "a few pale mushrooms", half: 9, foot: 20, deep: 3 },
  lost_umbrella: { what: "a closed umbrella, in the rain", half: 15, foot: 20, deep: 3 },
  kite: { what: "a paper kite, far away from any sky", half: 12, foot: 20, deep: 3 },
  ball: { what: "a red ball", half: 6, foot: 20, deep: 3 },
};
const NAMES = Object.keys(FINDS);

/** Everything in the clearing, the same every week. */
const [MX, MY] = [LEFT + MIDDLE.columns[0] * WIDE, TOP + MIDDLE.rows[0] * TALL];
export const CLEARING = {
  box: [MX, MY, MX + 3 * WIDE, MY + 2 * TALL],
  pool: [MX + 30, MY + 18, 100, 54], // left, top, width, height, with its rocks
  bench: [MX + 32, MY + 14],
  lantern: [MX + 14, MY + 46],
  rock: [MX + 27, MY + 72],
  bucket: [MX + 136, MY + 76],
  tunnel: [MX + 132, MY],
};

/** The number of this week, for as long as nobody says another one. */
export const weekOf = (date = new Date()) => Math.floor((date.getTime() - MONDAY) / WEEK) + 1;

/** Small and always the same: the numbers of one week. */
export function dice(seed) {
  let a = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const idOf = (column, row) => row * COLUMNS + column;
const START = idOf(...DOOR);
const isMiddle = (column, row) => column >= MIDDLE.columns[0] && column <= MIDDLE.columns[1] && row >= MIDDLE.rows[0] && row <= MIDDLE.rows[1];
// Where one can dig on from each cell: [side, id].
const NEXT = Array.from({ length: COLUMNS * ROWS }, (_, id) => SIDES.map(([dx, dy], side) => [side, (id % COLUMNS) + dx, Math.floor(id / COLUMNS) + dy])
  .filter(([, x, y]) => x >= 0 && y >= 0 && x < COLUMNS && y < ROWS && !isMiddle(x, y)).map(([side, x, y]) => [side, idOf(x, y)]));

/** Ways through all the cells, at first so that there is exactly one from each to each. `open[cell]` says which of its four sides are. */
function dig(random) {
  const open = Array.from({ length: COLUMNS * ROWS }, () => [false, false, false, false]);
  const seen = new Uint8Array(open.length);
  seen[START] = 1;
  const trail = [START];
  while (trail.length) {
    // Mostly on from where it just was: that makes long ways. Now and then from somewhere before: that makes dead ends.
    const at = random() < 0.86 ? trail.length - 1 : Math.floor(random() * trail.length);
    const here = trail[at];
    const free = NEXT[here].filter(([, next]) => !seen[next]);
    if (!free.length) {
      trail.splice(at, 1);
      continue;
    }
    const [side, next] = free[Math.floor(random() * free.length)];
    open[here][side] = open[next][BACK[side]] = true;
    seen[next] = 1;
    trail.push(next);
  }
  return open;
}

/** How many cells one walks through from the door to each. */
function measure(open) {
  const steps = new Array(open.length).fill(Infinity);
  steps[START] = 1;
  const line = [START];
  for (const here of line) {
    for (let side = 0; side < 4; side += 1) {
      const next = here + ON[side];
      if (!open[here][side] || steps[next] < Infinity) continue;
      steps[next] = steps[here] + 1;
      line.push(next);
    }
  }
  return steps;
}

const TURNS = [[3, 0, 2, 1], [2, 1, 3, 0], [0, 2, 1, 3], [1, 3, 0, 2]]; // walking left, right, down, up: right hand first, back last

/** The cells where it doesn't go on. */
const endsIn = (open, last) => open.flatMap((ways, here) => (ways[0] + ways[1] + ways[2] + ways[3] === 1 && here !== START && here !== last ? [here] : []));

/** With a hand on the wall: does one ever get to `last`, in front of the clearing? After so many cells one goes round and round. */
function isFoundByHand(open, last, isLeft) {
  let here = START;
  let side = 0;
  for (let steps = 0; steps < 2 * COLUMNS * ROWS; steps += 1) {
    const [first, on, other, back] = TURNS[side];
    const [near, far] = isLeft ? [other, first] : [first, other];
    side = open[here][near] ? near : open[here][on] ? on : open[here][far] ? far : back;
    here += ON[side];
    if (here === last) return true;
  }
  return false;
}

/**
 * One more hole in a wall, so that the thicket round the middle is an island: a hand on the wall leads round and round.
 * Of all such holes the one that leaves the longest way, or false when it would be too short with each of them.
 */
function makeIsland(open, last, least) {
  let best = null;
  const cut = ([here, side, there], isOpen) => { open[here][side] = open[there][BACK[side]] = isOpen; };
  for (let here = 0; here < open.length; here += 1) {
    if (isMiddle(here % COLUMNS, Math.floor(here / COLUMNS))) continue;
    for (const [side, there] of NEXT[here]) {
      if (there < here || open[here][side]) continue;
      const hole = [here, side, there];
      cut(hole, true);
      if (!isFoundByHand(open, last, false) && !isFoundByHand(open, last, true)) {
        const length = measure(open)[last];
        const ends = endsIn(open, last).length;
        if (length >= (best?.length ?? least) && ends >= ENDS[0] && ends <= ENDS[1]) best = { hole, length };
      }
      cut(hole, false);
    }
  }
  if (best) cut(best.hole, true);
  return Boolean(best);
}

/**
 * @returns { open, ends, length, finds, spots, ground, walls, lines }
 *   ground: 1 for each cell of the picture where feet can stand. length: cells from the way in to the clearing. ends: the cells of the dead ends
 *   walls: { across: [line, from, to] in cells, down: [column line, row] }
 */
export function planGrove(week) {
  const least = Math.ceil((COLUMNS * ROWS - 6) * 0.52);
  // A good one takes a few thousand tries, a second on a phone. For the weeks in found.js somebody has looked already.
  for (let turn = parseInt(FOUND[week - 1] || "0", 36); ; turn += 1) {
    const random = dice(Math.imul(week, 7919) + turn * 104729);
    const open = dig(random);
    if (endsIn(open).length < ENDS[0]) continue;
    const before = measure(open);
    // Where the clearing opens: wherever it's far enough, so that not every week begins anew a thousand times.
    const fits = OPENINGS.map(([[column, row], side]) => ({ cell: idOf(column, row), side, last: idOf(column, row) + ON[side] }))
      .filter(({ last }) => before[last] >= least);
    const from = Math.floor(random() * fits.length);
    const chosen = [...fits.slice(from), ...fits.slice(0, from)].find(({ last }) => makeIsland(open, last, least));
    if (!chosen) continue;
    const { cell, side, last } = chosen;
    open[cell][side] = open[last][BACK[side]] = true;
    const length = measure(open)[last];
    const ends = endsIn(open, last).filter((here) => here !== cell).map((here) => [here % COLUMNS, Math.floor(here / COLUMNS)]);
    // A drinks machine needs a thicket behind it.
    const backs = ends.filter(([column, row]) => !open[idOf(column, row)][3]);
    if (!backs.length) continue;
    return lay({ week, turn, open, ends, backs, length, random });
  }
}

/** What nobody can get to, a corner behind the lantern, is no ground either. */
function onlyFrom(ground, x, y) {
  const line = [y * SIZE[0] + x];
  ground[line[0]] = 2;
  for (const at of line) {
    for (const next of [at + 1, at - 1, at + SIZE[0], at - SIZE[0]]) {
      if (ground[next] !== 1) continue;
      ground[next] = 2;
      line.push(next);
    }
  }
  ground.forEach((value, at) => { ground[at] = value === 2 ? 1 : 0; });
}

function lay({ week, turn, open, ends, backs, length, random }) {
  const machine = backs[Math.floor(random() * backs.length)];
  const rest = ends.filter((end) => end !== machine);
  for (let i = rest.length - 1; i > 0; i -= 1) {
    const other = Math.floor(random() * (i + 1));
    [rest[i], rest[other]] = [rest[other], rest[i]];
  }
  const finds = [machine, ...rest].map(([column, row], i) => {
    const { half, foot, deep, what } = FINDS[NAMES[i]];
    const [left, , , up] = open[idOf(column, row)];
    // Away from where one comes in, and never so that it closes the way. flip: the signpost points into the wall.
    const aside = i === 0 ? 0 : half > 8 ? (up ? 11 : 0) : (left ? 6 : -6) * (i === 1 ? -0.5 : 1);
    const x = LEFT + column * WIDE + WIDE / 2 + aside;
    const y = TOP + row * TALL + foot + (up ? 4 : 0);
    return { name: NAMES[i], what, at: [x, y], flip: !left, half, deep };
  });

  const boxes = []; // ground, as [left, top, right, bottom], the last ones not included
  const holes = []; // no ground in it
  for (let row = 0; row < ROWS; row += 1) {
    for (let column = 0; column < COLUMNS; column += 1) {
      const [x, y] = [LEFT + column * WIDE, TOP + row * TALL];
      const [, right, down] = open[idOf(column, row)];
      boxes.push([x + ROOM.side, y + ROOM.below, x + WIDE - ROOM.side, y + TALL - ROOM.above]);
      const inMiddle = isMiddle(column, row);
      if (right || (inMiddle && isMiddle(column + 1, row))) boxes.push([x + ROOM.side, y + ROOM.below, x + 2 * WIDE - ROOM.side, y + TALL - ROOM.above]);
      if (down || (inMiddle && isMiddle(column, row + 1))) boxes.push([x + ROOM.side, y + ROOM.below, x + WIDE - ROOM.side, y + 2 * TALL - ROOM.above]);
    }
  }
  const [x0, y0, x1, y1] = CLEARING.box;
  boxes.push([x0 + ROOM.side, y0 + ROOM.below, x1 - ROOM.side, y1 - ROOM.above]);
  const doorTop = TOP + DOOR[1] * TALL;
  boxes.push([LEFT + DOOR[0] * WIDE + ROOM.side, doorTop + ROOM.below, SIZE[0], doorTop + TALL - ROOM.above]);
  const [tunnelX, tunnelY] = CLEARING.tunnel;
  boxes.push([tunnelX - 6, tunnelY - 4, tunnelX + 7, tunnelY + 12]);
  for (const { at: [x, y], half, deep } of finds) if (half) holes.push([x - half - 3, y - deep, x + half + 4, y + 4]);
  const block = ([x, y], half, deep) => holes.push([x - half, y - deep, x + half + 1, y + 4]);
  block(CLEARING.bench, 24, 14);
  block(CLEARING.lantern, 8, 8);
  block(CLEARING.rock, 18, 18);
  block(CLEARING.bucket, 8, 5);
  const [poolX, poolY, poolWide, poolTall] = CLEARING.pool;
  const inPool = (x, y) => ((x - poolX - poolWide / 2) / (poolWide / 2 + 2)) ** 2 + ((y - poolY - poolTall / 2 - 1) / (poolTall / 2 + 2)) ** 2 < 1;
  const ground = new Uint8Array(SIZE[0] * SIZE[1]);
  const fill = ([left, top, right, bottom], value) => {
    for (let y = top; y < bottom; y += 1) ground.fill(value, y * SIZE[0] + left, y * SIZE[0] + right);
  };
  boxes.forEach((box) => fill(box, 1));
  holes.forEach((box) => fill(box, 0));
  for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) if (inPool(x, y)) ground[y * SIZE[0] + x] = 0;
  onlyFrom(ground, LEFT + DOOR[0] * WIDE + WIDE / 2, doorTop + TALL / 2);

  const walls = { across: [], down: [] };
  const shut = (column, row, side) => !open[idOf(column, row)][side] && !(isMiddle(column, row) && isMiddle(column + SIDES[side][0], row + SIDES[side][1]));
  for (let line = 0; line <= ROWS; line += 1) {
    for (let column = 0; column < COLUMNS; column += 1) {
      if (line === ROWS || line === 0 || shut(column, line, 3)) walls.across.push([line, column]);
    }
  }
  for (let row = 0; row < ROWS; row += 1) {
    for (let line = 0; line <= COLUMNS; line += 1) {
      if (line === COLUMNS ? row !== DOOR[1] : line === 0 || shut(line, row, 0)) walls.down.push([line, row]);
    }
  }

  const spots = {
    way_out: {
      zone: [474, doorTop + 2, 480, doorTop + 50], at: [477, doorTop + 27], out: [444, doorTop + 27],
      what: "out of the bamboo, back to the yard of the dojo, the next screen begins there", tap: [448, doorTop + 2, 480, doorTop + 50],
    },
    hot_spring: {
      at: [poolX + 50, poolY + poolTall + 5], face: "back",
      what: "the hot spring, he gets in and the monkeys make room", tap: [poolX + 4, poolY + 4, poolX + poolWide - 4, poolY + poolTall],
    },
    flat_rock: {
      at: [CLEARING.rock[0] + 2, CLEARING.rock[1] + 8], face: "back",
      what: "the flat rock, here lies what the last one left for the next one", tap: [CLEARING.rock[0] - 20, CLEARING.rock[1] - 20, CLEARING.rock[0] + 16, CLEARING.rock[1]],
    },
    towels: {
      at: [CLEARING.bench[0] + 13, CLEARING.bench[1] + 7], face: "back",
      what: "the bench with the pile of folded towels", tap: [CLEARING.bench[0] - 24, CLEARING.bench[1] - 26, CLEARING.bench[0] + 26, CLEARING.bench[1]],
    },
    way_home: {
      quiet: true, // no arrow shows it from the other side
      zone: [tunnelX - 7, tunnelY - 8, tunnelX + 7, tunnelY], at: [tunnelX, tunnelY - 2], out: [tunnelX, tunnelY + 12],
      what: "a small gap behind the spring, only open from this side, it leads back to the yard of the dojo", tap: [tunnelX - 12, tunnelY - 26, tunnelX + 12, tunnelY + 4],
    },
  };
  for (const { name, what, at: [x, y] } of finds) {
    spots[name] = { at: [x, y + 9], what, face: "back", tap: [x - 14, y - (name === "drinks_machine" ? 48 : 18), x + 14, y + 3] };
  }
  return { week, turn, open, ends, length, finds, walls, spots, ground, lines: { across: (line) => TOP + line * TALL, down: (line) => LEFT + line * WIDE } };
}
