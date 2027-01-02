// src/scene/pixel/outside/walk.js: where feet can stand in a place, and the way from here to there.
//
// walk.png says it, one pixel for one cell: everything that is not clear is ground. It is drawn for the middle
// between the feet, so there is already room for the shoulders along every wall and along the water.
const STEP = 3; // distance between two points of the grid
const NEIGHBORS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]];
const ROOM = [13, 6]; // how far one stays away from somebody who stands around

export const isClose = ([ax, ay], [bx, by], [wide, tall] = ROOM) => ((ax - bx) / wide) ** 2 + ((ay - by) / tall) ** 2 < 1;

/** @param mask { width, height, data } as getImageData gives it */
export function createGround({ width, height, data }) {
  const columns = Math.floor(width / STEP);
  const rows = Math.floor(height / STEP);
  const isFree = (x, y) => {
    const [column, row] = [Math.round(x), Math.round(y)];
    return column >= 0 && row >= 0 && column < width && row < height && data[(row * width + column) * 4 + 3] > 127;
  };
  const xOf = (node) => (node % columns) * STEP + 1;
  const yOf = (node) => Math.floor(node / columns) * STEP + 1;

  // 0 is no ground, otherwise what a step onto it costs: close to an edge it costs more.
  const costs = new Float32Array(columns * rows);
  for (let node = 0; node < costs.length; node += 1) {
    const [x, y] = [xOf(node), yOf(node)];
    if (!isFree(x, y)) continue;
    costs[node] = 1 + 0.3 * [[6, 0], [-6, 0], [0, 4], [0, -4]].filter(([dx, dy]) => !isFree(x + dx, y + dy)).length;
  }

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

  function closest(x, y) {
    if (isFree(x, y)) return [x, y];
    const node = nearestNode(x, y);
    return [xOf(node), yOf(node)];
  }

  const far = ([ax, ay], [bx, by]) => Math.hypot(ax - bx, ay - by);
  /** Straight from a to b. Out of somebody he stands next to already is fine, into somebody is not. */
  function isClear(a, b, others) {
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2);
    for (let i = 1; i <= steps; i += 1) {
      const at = [a[0] + ((b[0] - a[0]) * i) / steps, a[1] + ((b[1] - a[1]) * i) / steps];
      if (!isFree(...at) || others.some((other) => isClose(at, other) && far(at, other) < far(a, other))) return false;
    }
    return true;
  }

  const spent = new Float32Array(costs.length);
  const cameFrom = new Int32Array(costs.length);

  function push(heap, entry) {
    let i = heap.length;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (heap[parent][0] <= entry[0]) break;
      heap[i] = heap[parent];
      i = parent;
    }
    heap[i] = entry;
  }

  function shift(heap) {
    const [first] = heap;
    const last = heap.pop();
    if (!heap.length) return first;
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
    return first;
  }

  /** The points to walk through, without the start. `others` are people who stand around: one goes around them. */
  function route(from, to, others = []) {
    const goal = closest(...to);
    const around = others.filter((other) => !isClose(goal, other));
    const start = nearestNode(...from);
    const end = nearestNode(...goal);
    spent.fill(Infinity);
    spent[start] = 0;
    cameFrom[start] = -1;
    const heap = [[0, start]];
    const guess = (node) => Math.hypot(xOf(node) - xOf(end), yOf(node) - yOf(end)) / STEP;
    while (heap.length) {
      const [, node] = shift(heap);
      if (node === end) break;
      const column = node % columns;
      for (const [dx, dy, length] of NEIGHBORS) {
        if (column + dx < 0 || column + dx >= columns) continue;
        const next = node + dx + dy * columns;
        if (!costs[next] || (dx && dy && (!costs[node + dx] || !costs[node + dy * columns]))) continue;
        const crowd = around.some((other) => isClose([xOf(next), yOf(next)], other)) ? 12 : 0;
        const total = spent[node] + length * (costs[next] + crowd);
        // `spent` is rounded: without the second half the same sum counts as less, again and again, and a long way takes seconds.
        if (total >= spent[next] || (cameFrom[next] === node && Math.fround(total) === spent[next])) continue;
        spent[next] = total;
        cameFrom[next] = node;
        push(heap, [total + guess(next), next]);
      }
    }
    if (spent[end] === Infinity) return [];
    const nodes = [];
    for (let node = end; node !== -1; node = cameFrom[node]) nodes.unshift(node);
    const points = [from, ...nodes.map((node) => [xOf(node), yOf(node)]), goal];
    // Pull the string tight: from each point straight to the farthest one that can be seen from it.
    const way = [];
    for (let at = 0; at < points.length - 1;) {
      let next = at + 1;
      for (let i = at + 2; i < points.length; i += 1) if (isClear(points[at], points[i], around)) next = i;
      way.push(points[next]);
      at = next;
    }
    return way;
  }

  return { isFree, closest, route };
}
