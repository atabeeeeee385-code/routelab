import { ALGORITHMS, generateMaze, mulberry32, search } from './algorithms.js';

const COLS = 41;
const ROWS = 25;
const ORDER = ['bfs', 'dijkstra', 'astar', 'greedy'];

const canvas = document.getElementById('grid');
const ctx = canvas.getContext('2d');
const stage = document.querySelector('.stage');
const algoSelect = document.getElementById('algo');
const paintSelect = document.getElementById('paint');
const speedInput = document.getElementById('speed');
const runBtn = document.getElementById('run');
const compareBtn = document.getElementById('compare');
const mazeBtn = document.getElementById('maze');
const clearBtn = document.getElementById('clear');
const statsBody = document.querySelector('#stats tbody');
const statusEl = document.getElementById('status');

let grid = generateMaze(COLS, ROWS, mulberry32(42));
let start = 1 * COLS + 1;
let goal = (ROWS - 2) * COLS + (COLS - 2);
let cell = 20;
let view = { visited: [], shown: 0, path: [] };
let running = false;
let drag = null;

function resize() {
  const w = Math.max(320, stage.clientWidth - 44);
  const h = Math.max(240, stage.clientHeight - 90);
  cell = Math.max(6, Math.floor(Math.min(w / COLS, h / ROWS)));
  const cssW = cell * COLS;
  const cssH = cell * ROWS;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  canvas.style.width = cssW + 'px';
  canvas.style.height = cssH + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw();
}

function draw() {
  const w = cell * COLS;
  const h = cell * ROWS;
  ctx.clearRect(0, 0, w, h);

  for (let i = 0; i < grid.walls.length; i++) {
    const c = i % COLS;
    const r = (i - c) / COLS;
    if (grid.walls[i]) ctx.fillStyle = '#243141';
    else if (grid.weights[i] > 1) ctx.fillStyle = '#3b2c1a';
    else ctx.fillStyle = '#0d141d';
    ctx.fillRect(c * cell, r * cell, cell, cell);
  }

  const shown = Math.min(view.shown, view.visited.length);
  for (let k = 0; k < shown; k++) {
    const i = view.visited[k];
    if (grid.walls[i] || i === start || i === goal) continue;
    const c = i % COLS;
    const r = (i - c) / COLS;
    const t = shown > 1 ? k / (shown - 1) : 0;
    const hue = 172 + 92 * t;
    const light = 58 - 14 * t;
    ctx.fillStyle = `hsla(${hue}, 82%, ${light}%, 0.78)`;
    ctx.fillRect(c * cell + 0.5, r * cell + 0.5, cell - 1, cell - 1);
  }

  if (view.path.length) {
    ctx.fillStyle = '#ffd166';
    for (const i of view.path) {
      if (i === start || i === goal) continue;
      const c = i % COLS;
      const r = (i - c) / COLS;
      const inset = Math.max(1, cell * 0.16);
      ctx.fillRect(c * cell + inset, r * cell + inset, cell - inset * 2, cell - inset * 2);
    }
  }

  const marker = (i, color, label) => {
    const c = i % COLS;
    const r = (i - c) / COLS;
    const x = c * cell + cell / 2;
    const y = r * cell + cell / 2;
    ctx.beginPath();
    ctx.fillStyle = color;
    ctx.arc(x, y, Math.max(3, cell * 0.36), 0, Math.PI * 2);
    ctx.fill();
    if (cell >= 16) {
      ctx.fillStyle = '#06110c';
      ctx.font = `600 ${Math.round(cell * 0.42)}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x, y + 0.5);
    }
  };
  marker(start, '#22c55e', 'S');
  marker(goal, '#f43f5e', 'G');
}

function cellAt(evt) {
  const rect = canvas.getBoundingClientRect();
  const c = Math.floor(((evt.clientX - rect.left) / rect.width) * COLS);
  const r = Math.floor(((evt.clientY - rect.top) / rect.height) * ROWS);
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return null;
  return r * COLS + c;
}

function paintCell(i) {
  const mode = paintSelect.value;
  if (i === start || i === goal) return;
  if (mode === 'wall') {
    grid.walls[i] = grid.walls[i] ? 0 : 1;
    grid.weights[i] = 1;
  } else if (mode === 'mud') {
    grid.walls[i] = 0;
    grid.weights[i] = grid.weights[i] > 1 ? 1 : 5;
  } else {
    grid.walls[i] = 0;
    grid.weights[i] = 1;
  }
  view = { visited: [], shown: 0, path: [] };
  draw();
}

function moveMarker(i, which) {
  if (grid.walls[i]) return;
  if (which === 'start' && i !== goal) {
    start = i;
    grid.weights[i] = 1;
  } else if (which === 'goal' && i !== start) {
    goal = i;
    grid.weights[i] = 1;
  }
  view = { visited: [], shown: 0, path: [] };
  draw();
}

canvas.addEventListener('pointerdown', (evt) => {
  if (running) return;
  const i = cellAt(evt);
  if (i === null) return;
  if (i === start) drag = 'start';
  else if (i === goal) drag = 'goal';
  else {
    drag = 'paint';
    paintCell(i);
  }
  canvas.setPointerCapture(evt.pointerId);
});

canvas.addEventListener('pointermove', (evt) => {
  if (running || !drag) return;
  const i = cellAt(evt);
  if (i === null) return;
  if (drag === 'start' || drag === 'goal') moveMarker(i, drag);
  else paintCell(i);
});

canvas.addEventListener('pointerup', () => { drag = null; });
canvas.addEventListener('pointercancel', () => { drag = null; });

function setBusy(busy) {
  running = busy;
  for (const btn of [runBtn, compareBtn, mazeBtn, clearBtn]) btn.disabled = busy;
}

function fmt(ms) {
  return ms >= 10 ? `${ms.toFixed(1)} ms` : `${ms.toFixed(2)} ms`;
}

function fillTable(results) {
  statsBody.innerHTML = '';
  if (!results.length) {
    const tr = document.createElement('tr');
    tr.className = 'empty';
    tr.innerHTML = '<td colspan="5">Run an algorithm to see stats</td>';
    statsBody.appendChild(tr);
    return;
  }
  const bestCost = Math.min(...results.map((r) => (r.path.length ? r.cost : Infinity)));
  for (const res of results) {
    const tr = document.createElement('tr');
    if (res.path.length && res.cost === bestCost) tr.className = 'best';
    const cells = [
      ALGORITHMS[res.algo].label,
      res.expanded.toLocaleString('en-US'),
      res.path.length ? String(res.steps) : '—',
      res.path.length ? String(res.cost) : '—',
      fmt(res.ms),
    ];
    for (const value of cells) {
      const td = document.createElement('td');
      td.textContent = value;
      tr.appendChild(td);
    }
    statsBody.appendChild(tr);
  }
}

function record(results) {
  fillTable(results);
  const top = results.find((r) => r.algo === 'astar') || results[0];
  if (top && top.path.length) {
    statusEl.textContent = `${top.path.length - 1} steps · cost ${top.cost} · ${top.expanded} explored`;
  } else {
    statusEl.textContent = 'no route between start and goal';
  }
}

async function animate(res) {
  view = { visited: res.visited, shown: 0, path: [] };
  const perFrame = Math.max(1, Math.round(Number(speedInput.value) / 2));
  await new Promise((resolve) => {
    const step = () => {
      view.shown = Math.min(res.visited.length, view.shown + perFrame);
      draw();
      if (view.shown < res.visited.length) {
        requestAnimationFrame(step);
      } else {
        view.path = res.path;
        draw();
        resolve();
      }
    };
    requestAnimationFrame(step);
  });
}

async function run() {
  if (running) return;
  setBusy(true);
  const res = search(grid, start, goal, algoSelect.value);
  record([res]);
  await animate(res);
  setBusy(false);
}

async function compare() {
  if (running) return;
  setBusy(true);
  const results = ORDER.map((algo) => search(grid, start, goal, algo));
  record(results);
  const star = results.find((r) => r.algo === 'astar');
  view = { visited: star.visited, shown: star.visited.length, path: star.path };
  algoSelect.value = 'astar';
  draw();
  setBusy(false);
}

runBtn.addEventListener('click', run);
compareBtn.addEventListener('click', compare);

mazeBtn.addEventListener('click', () => {
  if (running) return;
  grid = generateMaze(COLS, ROWS);
  start = 1 * COLS + 1;
  goal = (ROWS - 2) * COLS + (COLS - 2);
  view = { visited: [], shown: 0, path: [] };
  fillTable([]);
  statusEl.textContent = 'drag start or goal to move them';
  draw();
});

clearBtn.addEventListener('click', () => {
  if (running) return;
  grid.walls.fill(0);
  grid.weights.fill(1);
  view = { visited: [], shown: 0, path: [] };
  fillTable([]);
  statusEl.textContent = 'drag start or goal to move them';
  draw();
});

window.addEventListener('resize', resize);

// ?demo=1 renders a reproducible maze with all four algorithms already run,
// which is how the README screenshot is captured.
const params = new URLSearchParams(location.search);
if (params.get('demo') === '1') {
  grid = generateMaze(COLS, ROWS, mulberry32(Number(params.get('seed') || 42)));
  start = 1 * COLS + 1;
  goal = (ROWS - 2) * COLS + (COLS - 2);
  resize();
  compare();
} else {
  resize();
  fillTable([]);
}

window.__routelab = {
  run: () => compare(),
  state: () => ({ cols: COLS, rows: ROWS, start, goal, walls: grid.walls.length }),
};
