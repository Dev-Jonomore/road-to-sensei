// src/scene/pixel/tea/walk.js: where one can stand in the tea room, and the way from here to there.
const STEP = 3; // distance between two points of the grid
const LEFT = -63;
const TOP = 78;
const COLUMNS = 139;
const ROWS = 57;
const STREET = { left: -60, right: 350, top: 224, bottom: 244 };
const NEIGHBORS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]];

function insidePolygon(points, x, y) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [ax, ay] = points[i];
    const [bx, by] = points[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

/** @returns { furnish, isBlocked, isFree, ... }. Call furnish() with the boxes of what can come and go, the tables */
export function createGround({ floor, gap, blocked: walls }) {
  let blocked = walls;
  const gapLeft = Math.min(...gap.map(([x]) => x));
  const gapRight = Math.max(...gap.map(([x]) => x));
  const gapTop = Math.min(...gap.map(([, y]) => y)) - 2;

  const isBlocked = (x, y) => blocked.some(([x0, y0, x1, y1]) => x > x0 && x < x1 && y > y0 && y < y1);
  // One cell of air around the furniture, so that rounding never puts a foot into it.
  const isNear = (x, y) => blocked.some(([x0, y0, x1, y1]) => x > x0 - 1 && x < x1 + 1 && y > y0 - 1 && y < y1 + 1);
  const isFree = (x, y) => !isNear(x, y) && (
    insidePolygon(floor, x, y)
    || (x >= gapLeft && x <= gapRight && y >= gapTop && y <= STREET.bottom)
    || (x >= STREET.left && x <= STREET.right && y >= STREET.top && y <= STREET.bottom)
  );

  // 0 is furniture or wall, otherwise what a step onto it costs. Close to furniture costs more, so
  // nobody brushes along the tables when there is space.
  const costs = new Float32Array(COLUMNS * ROWS);
  const xOf = (node) => LEFT + (node % COLUMNS) * STEP;
  const yOf = (node) => TOP + Math.floor(node / COLUMNS) * STEP;
  function furnish(boxes) {
    blocked = [...walls, ...boxes];
    for (let node = 0; node < costs.length; node += 1) {
      const x = xOf(node);
      const y = yOf(node);
      const tight = [[6, 0], [-6, 0], [0, 4], [0, -4]].filter(([dx, dy]) => !isFree(x + dx, y + dy)).length;
      costs[node] = isFree(x, y) ? 1 + tight * 0.8 : 0;
    }
  }
  furnish([]);

  function nearestNode(x, y) {
    let best = -1;
    let bestFar = Infinity;
    for (let node = 0; node < costs.length; node += 1) {
      if (!costs[node]) continue;
      const far = (xOf(node) - x) ** 2 + (yOf(node) - y) ** 2;
      if (far < bestFar) [best, bestFar] = [node, far];
    }
    return best;
  }

  const costAt = (x, y) => {
    const column = Math.round((x - LEFT) / STEP);
    const row = Math.round((y - TOP) / STEP);
    return column < 0 || row < 0 || column >= COLUMNS || row >= ROWS ? 0 : costs[row * COLUMNS + column];
  };

  function isClear([ax, ay], [bx, by], limit) {
    const steps = Math.ceil(Math.hypot(bx - ax, by - ay));
    for (let i = 1; i < steps; i += 1) {
      const x = ax + ((bx - ax) * i) / steps;
      const y = ay + ((by - ay) * i) / steps;
      if (!isFree(x, y) || costAt(x, y) > limit) return false;
    }
    return true;
  }

  const spent = new Float32Array(costs.length);
  const cameFrom = new Int32Array(costs.length);

  /** The points to walk through, without the start. `others` are people who stand around: one goes around them. */
  function route(from, to, others = []) {
    const goal = isFree(...to) ? to : closest(...to);
    const start = nearestNode(...from);
    const end = nearestNode(...goal);
    spent.fill(Infinity);
    spent[start] = 0;
    cameFrom[start] = -1;
    const heap = [[0, start]];
    const guess = (node) => Math.hypot(xOf(node) - xOf(end), yOf(node) - yOf(end)) / STEP;
    while (heap.length) {
      const [, node] = heap[0];
      const last = heap.pop();
      if (heap.length) {
        let i = 0;
        for (;;) {
          let child = i * 2 + 1;
          if (child >= heap.length) break;
          if (child + 1 < heap.length && heap[child + 1][0] < heap[child][0]) child += 1;
          if (heap[child][0] >= last[0]) break;
          heap[i] = heap[child];
          i = child;
        }
        heap[i] = last;
      }
      if (node === end) break;
      const column = node % COLUMNS;
      for (const [dx, dy, length] of NEIGHBORS) {
        if (column + dx < 0 || column + dx >= COLUMNS) continue;
        const next = node + dx + dy * COLUMNS;
        if (!costs[next] || (dx && dy && (!costs[node + dx] || !costs[node + dy * COLUMNS]))) continue;
        const crowd = others.some(([x, y]) => Math.abs(xOf(next) - x) < 12 && Math.abs(yOf(next) - y) < 6) ? 3 : 0;
        const total = spent[node] + length * (costs[next] + crowd);
        if (total >= spent[next]) continue;
        spent[next] = total;
        cameFrom[next] = node;
        let i = heap.length;
        const entry = [total + guess(next), next];
        while (i > 0) {
          const parent = (i - 1) >> 1;
          if (heap[parent][0] <= entry[0]) break;
          heap[i] = heap[parent];
          i = parent;
        }
        heap[i] = entry;
      }
    }
    if (spent[end] === Infinity) return [goal];
    const nodes = [];
    for (let node = end; node !== -1; node = cameFrom[node]) nodes.unshift(node);
    const points = [from, ...nodes.map((node) => [xOf(node), yOf(node)]), goal];
    // Pull the string tight: from each point straight to the farthest one that can be seen from it.
    const way = [];
    for (let at = 0; at < points.length - 1;) {
      let next = at + 1;
      let limit = 1;
      for (let i = at + 1; i < points.length; i += 1) {
        limit = Math.max(limit, costAt(...points[i]));
        if (isClear(points[at], points[i], limit)) next = i;
      }
      way.push(points[next]);
      at = next;
    }
    return way;
  }

  function closest(x, y) {
    const node = nearestNode(x, y);
    return [xOf(node), yOf(node)];
  }

  return { furnish, isFree, isBlocked, closest, route };
}
