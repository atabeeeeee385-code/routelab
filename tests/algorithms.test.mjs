import test from 'node:test';
import assert from 'node:assert/strict';
import { createGrid, generateMaze, search, mulberry32, neighbors } from '../js/algorithms.js';

function emptyGrid(cols, rows) {
  return createGrid(cols, rows);
}

test('BFS finds the shortest unweighted path on an open grid', () => {
  const grid = emptyGrid(5, 5);
  const res = search(grid, 0, 24, 'bfs');
  assert.equal(res.steps, 8);
  assert.equal(res.path.length, 9);
  assert.equal(res.path[0], 0);
  assert.equal(res.path[res.path.length - 1], 24);
});

test('every path is contiguous and avoids walls', () => {
  const grid = emptyGrid(9, 9);
  grid.walls[3 * 9 + 3] = 1;
  for (const algo of ['bfs', 'dijkstra', 'astar', 'greedy']) {
    const res = search(grid, 0, 80, algo);
    assert.ok(res.path.length > 0, algo + ' found a path');
    for (let k = 1; k < res.path.length; k++) {
      assert.ok(neighbors(grid, res.path[k - 1]).includes(res.path[k]), algo + ' step is adjacent');
    }
    for (const cell of res.path) assert.equal(grid.walls[cell], 0, algo + ' path avoids walls');
  }
});

test('Dijkstra walks around expensive terrain where BFS cuts through', () => {
  const grid = createGrid(5, 3);
  const start = 1 * 5 + 0; // left middle
  const goal = 1 * 5 + 4; // right middle
  for (const c of [1, 2, 3]) grid.weights[1 * 5 + c] = 5;

  const bfs = search(grid, start, goal, 'bfs');
  assert.equal(bfs.steps, 4, 'BFS ignores weights and goes straight');
  assert.equal(bfs.cost, 3 + 1 + 12, 'straight route pays for three mud cells');

  const dijkstra = search(grid, start, goal, 'dijkstra');
  assert.equal(dijkstra.cost, 6, 'detour costs 6 cheap steps');
  assert.equal(dijkstra.steps, 6);

  const astar = search(grid, start, goal, 'astar');
  assert.equal(astar.cost, dijkstra.cost, 'A* matches Dijkstra cost');
});

test('A* expands no more nodes than Dijkstra', () => {
  const grid = generateMaze(31, 21, mulberry32(7));
  const start = 1 * 31 + 1;
  const goal = 19 * 31 + 29;
  const dijkstra = search(grid, start, goal, 'dijkstra');
  const astar = search(grid, start, goal, 'astar');
  assert.ok(astar.path.length > 0);
  assert.equal(astar.cost, dijkstra.cost);
  assert.ok(astar.expanded <= dijkstra.expanded, `A* ${astar.expanded} vs Dijkstra ${dijkstra.expanded}`);
});

test('a sealed-off goal returns no path', () => {
  const grid = createGrid(5, 5);
  for (let r = 0; r < 5; r++) grid.walls[r * 5 + 2] = 1;
  for (const algo of ['bfs', 'dijkstra', 'astar', 'greedy']) {
    const res = search(grid, 0, 4, algo);
    assert.deepEqual(res.path, [], algo + ' returns no path');
  }
});

test('generated mazes stay connected from start to goal', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const grid = generateMaze(41, 25, mulberry32(seed));
    const start = 1 * 41 + 1;
    const goal = 23 * 41 + 39;
    assert.equal(grid.walls[start], 0);
    assert.equal(grid.walls[goal], 0);
    const res = search(grid, start, goal, 'bfs');
    assert.ok(res.path.length > 0, 'maze ' + seed + ' is connected');
    assert.ok(res.visited.length > 50, 'maze ' + seed + ' needs real search');
  }
});
