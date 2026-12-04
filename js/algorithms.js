// RouteLab - pathfinding core. Pure functions, no DOM, so they can be unit tested in Node.

export function createGrid(cols, rows) {
  return {
    cols,
    rows,
    walls: new Uint8Array(cols * rows),
    weights: new Float32Array(cols * rows).fill(1),
  };
}

export function neighbors(grid, i) {
  const { cols, rows } = grid;
  const c = i % cols;
  const r = (i - c) / cols;
  const out = [];
  if (r > 0) out.push(i - cols);
  if (r < rows - 1) out.push(i + cols);
  if (c > 0) out.push(i - 1);
  if (c < cols - 1) out.push(i + 1);
  return out;
}

class MinHeap {
  constructor() {
    this.items = [];
  }
  get size() {
    return this.items.length;
  }
  push(node) {
    const a = this.items;
    a.push(node);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].f <= a[i].f) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.items;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l].f < a[m].f) m = l;
        if (r < a.length && a[r].f < a[m].f) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

export const ALGORITHMS = {
  bfs: { label: 'BFS', weighted: false },
  dijkstra: { label: 'Dijkstra', weighted: true },
  astar: { label: 'A*', weighted: true },
  greedy: { label: 'Greedy best-first', weighted: false },
};

function manhattan(grid, a, b) {
  const ca = a % grid.cols;
  const ra = (a - ca) / grid.cols;
  const cb = b % grid.cols;
  const rb = (b - cb) / grid.cols;
  return Math.abs(ca - cb) + Math.abs(ra - rb);
}

function reconstruct(prev, start, goal) {
  if (goal !== start && prev[goal] === -1) return [];
  const path = [];
  let cur = goal;
  while (cur !== -1) {
    path.push(cur);
    if (cur === start) break;
    cur = prev[cur];
  }
  return path.reverse();
}

function pathCost(grid, path) {
  let cost = 0;
  for (let k = 1; k < path.length; k++) cost += grid.weights[path[k]];
  return cost;
}

export function search(grid, start, goal, algo) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const n = grid.cols * grid.rows;
  const prev = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const visited = [];

  if (grid.walls[start] || grid.walls[goal]) {
    return finish(algo, visited, [], grid, t0, 0);
  }

  if (algo === 'bfs') {
    const dist = new Float64Array(n).fill(Infinity);
    const queue = [start];
    dist[start] = 0;
    closed[start] = 1;
    visited.push(start);
    for (let qi = 0; qi < queue.length; qi++) {
      const cur = queue[qi];
      if (cur === goal) break;
      for (const nb of neighbors(grid, cur)) {
        if (grid.walls[nb] || closed[nb]) continue;
        closed[nb] = 1;
        prev[nb] = cur;
        dist[nb] = dist[cur] + 1;
        visited.push(nb);
        queue.push(nb);
      }
    }
    const path = reconstruct(prev, start, goal);
    return finish(algo, visited, path, grid, t0, path.length ? path.length - 1 : 0);
  }

  const g = new Float64Array(n).fill(Infinity);
  const heap = new MinHeap();
  g[start] = 0;
  const priority = (cell, cost) => {
    if (algo === 'dijkstra') return cost;
    if (algo === 'astar') return cost + manhattan(grid, cell, goal);
    return manhattan(grid, cell, goal); // greedy
  };
  heap.push({ f: priority(start, 0), i: start });
  while (heap.size) {
    const { i } = heap.pop();
    if (closed[i]) continue;
    closed[i] = 1;
    visited.push(i);
    if (i === goal) break;
    for (const nb of neighbors(grid, i)) {
      if (grid.walls[nb] || closed[nb]) continue;
      const next = g[i] + grid.weights[nb];
      if (next < g[nb]) {
        g[nb] = next;
        prev[nb] = i;
        heap.push({ f: priority(nb, next), i: nb });
      }
    }
  }
  const path = reconstruct(prev, start, goal);
  return finish(algo, visited, path, grid, t0, path.length ? path.length - 1 : 0);
}

function finish(algo, visited, path, grid, t0, steps) {
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    algo,
    visited,
    path,
    steps,
    cost: pathCost(grid, path),
    expanded: visited.length,
    ms: t1 - t0,
  };
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Depth-first carve on odd coordinates gives a perfect maze, then we knock out
// some walls for loops so the algorithms have real choices to make.
export function generateMaze(cols, rows, rng = Math.random) {
  const grid = createGrid(cols, rows);
  grid.walls.fill(1);
  const inside = (c, r) => c > 0 && r > 0 && c < cols - 1 && r < rows - 1;
  const startCell = 1 * cols + 1;
  grid.walls[startCell] = 0;
  const stack = [[1, 1]];
  const seen = new Set([startCell]);

  while (stack.length) {
    const [c, r] = stack[stack.length - 1];
    const options = [];
    for (const [dc, dr] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
      const nc = c + dc;
      const nr = r + dr;
      if (inside(nc, nr) && !seen.has(nr * cols + nc)) {
        options.push([nc, nr, c + dc / 2, r + dr / 2]);
      }
    }
    if (!options.length) {
      stack.pop();
      continue;
    }
    const [nc, nr, mc, mr] = options[Math.floor(rng() * options.length)];
    grid.walls[mr * cols + mc] = 0;
    grid.walls[nr * cols + nc] = 0;
    seen.add(nr * cols + nc);
    stack.push([nc, nr]);
  }

  for (let i = 0; i < grid.walls.length; i++) {
    const c = i % cols;
    const r = (i - c) / cols;
    if (inside(c, r) && grid.walls[i] && rng() < 0.09) grid.walls[i] = 0;
  }
  for (let i = 0; i < grid.walls.length; i++) {
    if (!grid.walls[i] && rng() < 0.12) grid.weights[i] = 5;
  }
  return grid;
}
