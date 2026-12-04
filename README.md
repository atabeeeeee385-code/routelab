# RouteLab

A grid pathfinding visualizer that runs four search algorithms on the same maze and shows you what each one actually does: how much of the map it explores, what route it picks, and what that route costs.

Live page: open `index.html` in a browser. No build step, no dependencies, no backend.

![RouteLab running a 41x25 maze](docs/screenshot.png)

## What it does

- **Four algorithms, one maze.** BFS, Dijkstra, A* and greedy best-first search, each with the animation of its exploration order and the final path.
- **Weighted terrain.** Mud cells cost 5 to cross, open cells cost 1. BFS ignores weights and gives you the fewest steps; Dijkstra and A* give you the cheapest route. On a weighted map they disagree, and the stats table shows exactly where.
- **Live comparison.** "Compare all" runs all four on the current maze and puts explored cells, steps, path cost and runtime side by side, highlighting the cheapest route.
- **Editable maze.** Drag the start and goal markers, paint walls or mud, or generate a new maze. Mazes are carved with a randomized depth-first pass and then have ~9% of their walls knocked out, so there are loops and more than one candidate route.
- **Stats that matter.** Nodes expanded is the honest measure of a search algorithm: A* usually reaches the same path as Dijkstra while expanding far fewer cells.

## Running it

```bash
git clone https://github.com/atabeeeeee385-code/routelab
cd routelab
open index.html          # or: python3 -m http.server 8000
```

Any static server works. The page loads ES modules, so `file://` needs a browser that allows module loading from disk (Chrome does with `--allow-file-access-from-files`); a local server avoids the question entirely.

Demo mode renders a fixed maze with every algorithm already run: `index.html?demo=1`.

## Tests

The search code is pure functions with no DOM, so it runs under Node's built-in test runner:

```bash
npm test
```

The suite checks shortest-path length on an open grid, that every returned path is contiguous and wall-free, that Dijkstra and A* both detour around weighted terrain where BFS cuts straight through, that A* never expands more nodes than Dijkstra while matching its cost, that a sealed-off goal returns no path, and that generated mazes are always connected.

## How it works

| File | Role |
| --- | --- |
| `js/algorithms.js` | Grid model, maze generation, binary heap, BFS / Dijkstra / A* / greedy search |
| `js/app.js` | Canvas rendering, animation, painting, comparison table |
| `css/style.css` | Layout and theme |
| `tests/algorithms.test.mjs` | Node test suite for the search core |

Search returns the visit order, the path, the step count, the weighted cost, and the number of expanded nodes, which is what the panel renders.

## Notes

Built by Abdallah Badawy with AI assistance (pair-built with Instinct). MIT licensed.
