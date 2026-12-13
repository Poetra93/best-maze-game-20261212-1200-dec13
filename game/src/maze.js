// Maze generation and route finding. A wing is a grid of cells joined by
// carved passages; some walls are then braided open so loops exist and a
// wrong turn is a detour, not always a dead stop.

import { makeRandom, shuffle } from './random.js';

export const DIRS = [
  { dx: 0, dy: -1, wall: 'north', opposite: 'south' },
  { dx: 1, dy: 0, wall: 'east', opposite: 'west' },
  { dx: 0, dy: 1, wall: 'south', opposite: 'north' },
  { dx: -1, dy: 0, wall: 'west', opposite: 'east' },
];

export function cellIndex(cols, x, y) {
  return y * cols + x;
}

function blankCells(cols, rows) {
  const cells = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      cells.push({
        x, y, visited: false,
        walls: { north: true, east: true, south: true, west: true },
      });
    }
  }
  return cells;
}

function carvePassages(random, cols, rows, cells) {
  const stack = [cells[0]];
  cells[0].visited = true;
  while (stack.length > 0) {
    const here = stack[stack.length - 1];
    const options = [];
    for (const dir of DIRS) {
      const nx = here.x + dir.dx;
      const ny = here.y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const there = cells[cellIndex(cols, nx, ny)];
      if (!there.visited) options.push({ dir, there });
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const { dir, there } = options[Math.floor(random() * options.length)];
    here.walls[dir.wall] = false;
    there.walls[dir.opposite] = false;
    there.visited = true;
    stack.push(there);
  }
}

function braidLoops(random, cols, rows, cells, fraction) {
  let opened = 0;
  for (const cell of cells) {
    if (random() > fraction) continue;
    const closed = DIRS.filter((dir) => {
      const nx = cell.x + dir.dx;
      const ny = cell.y + dir.dy;
      return cell.walls[dir.wall] && nx >= 0 && ny >= 0 && nx < cols && ny < rows;
    });
    if (closed.length === 0) continue;
    const dir = closed[Math.floor(random() * closed.length)];
    const there = cells[cellIndex(cols, cell.x + dir.dx, cell.y + dir.dy)];
    cell.walls[dir.wall] = false;
    there.walls[dir.opposite] = false;
    opened += 1;
  }
  return opened;
}

/** Neighbours reachable through open passages (gear gates count as open). */
export function openNeighbours(maze, x, y) {
  const cell = maze.cells[cellIndex(maze.cols, x, y)];
  const out = [];
  for (const dir of DIRS) {
    if (cell.walls[dir.wall]) continue;
    out.push({ x: x + dir.dx, y: y + dir.dy, dir });
  }
  return out;
}

export function degreeOf(maze, x, y) {
  return openNeighbours(maze, x, y).length;
}

/** Breadth-first distances and parents from one cell. */
export function floodFrom(maze, startX, startY) {
  const dist = new Array(maze.cols * maze.rows).fill(-1);
  const parent = new Array(maze.cols * maze.rows).fill(-1);
  const queue = [{ x: startX, y: startY }];
  dist[cellIndex(maze.cols, startX, startY)] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const here = queue[head];
    const hereIndex = cellIndex(maze.cols, here.x, here.y);
    for (const next of openNeighbours(maze, here.x, here.y)) {
      const nextIndex = cellIndex(maze.cols, next.x, next.y);
      if (dist[nextIndex] !== -1) continue;
      dist[nextIndex] = dist[hereIndex] + 1;
      parent[nextIndex] = hereIndex;
      queue.push(next);
    }
  }
  return { dist, parent };
}

/** Shortest cell path from a to b, inclusive, or null when unreachable. */
export function findPath(maze, ax, ay, bx, by) {
  const { dist, parent } = floodFrom(maze, ax, ay);
  const target = cellIndex(maze.cols, bx, by);
  if (dist[target] === -1) return null;
  const path = [];
  let cursor = target;
  while (cursor !== -1) {
    path.push({ x: cursor % maze.cols, y: Math.floor(cursor / maze.cols) });
    cursor = parent[cursor];
  }
  path.reverse();
  return path;
}

function farthestCell(maze, dist, taken) {
  let best = null;
  let bestDist = -1;
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const index = cellIndex(maze.cols, x, y);
      if (taken.has(index)) continue;
      if (dist[index] > bestDist) {
        bestDist = dist[index];
        best = { x, y, dist: dist[index] };
      }
    }
  }
  return best;
}

/**
 * Build one wing: passages, a start in the south-west, the glass door at the
 * far end of the longest route, sunseeds tucked into distant dead ends,
 * tools, thorn beds, gear gates on real passages, and moth spawn cells.
 */
export function buildWing(wing, seed) {
  const random = makeRandom(seed);
  const { cols, rows } = wing;
  const cells = blankCells(cols, rows);
  carvePassages(random, cols, rows, cells);
  const maze = { cols, rows, cells };
  braidLoops(random, cols, rows, cells, wing.braid);

  const start = { x: 0, y: rows - 1 };
  const fromStart = floodFrom(maze, start.x, start.y);
  const taken = new Set([cellIndex(cols, start.x, start.y)]);
  const exit = farthestCell(maze, fromStart.dist, taken);
  taken.add(cellIndex(cols, exit.x, exit.y));

  // Sunseeds: prefer dead ends far from the start, spread apart.
  const deadEnds = [];
  const corridors = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const index = cellIndex(cols, x, y);
      if (taken.has(index)) continue;
      const entry = { x, y, dist: fromStart.dist[index] };
      if (degreeOf(maze, x, y) === 1) deadEnds.push(entry);
      else corridors.push(entry);
    }
  }
  deadEnds.sort((a, b) => b.dist - a.dist);
  corridors.sort((a, b) => b.dist - a.dist);
  const seeds = [];
  const spread = Math.max(4, Math.floor(cols / 3));
  for (const pool of [deadEnds, corridors]) {
    for (const spot of pool) {
      if (seeds.length >= wing.seeds) break;
      if (spot.dist < 5) continue;
      if (seeds.some((s) => Math.abs(s.x - spot.x) + Math.abs(s.y - spot.y) < spread)) continue;
      seeds.push({ x: spot.x, y: spot.y, taken: false });
      taken.add(cellIndex(cols, spot.x, spot.y));
    }
  }
  // Top up without the spread rule if the wing was stingy with dead ends.
  for (const spot of [...deadEnds, ...corridors]) {
    if (seeds.length >= wing.seeds) break;
    const index = cellIndex(cols, spot.x, spot.y);
    if (taken.has(index) || spot.dist < 4) continue;
    seeds.push({ x: spot.x, y: spot.y, taken: false });
    taken.add(index);
  }

  // Tools sit mid-route: reachable, worth a detour, never on the start path's doorstep.
  const toolKinds = shuffle(random, ['lantern', 'chalk', 'boots', 'heart']);
  const toolSpots = corridors.filter((spot) => {
    const index = cellIndex(cols, spot.x, spot.y);
    return !taken.has(index) && spot.dist >= 4 && spot.dist <= Math.max(8, exit.dist - 2);
  });
  shuffle(random, toolSpots);
  const tools = [];
  for (const spot of toolSpots) {
    if (tools.length >= 3) break;
    if (tools.some((t) => Math.abs(t.x - spot.x) + Math.abs(t.y - spot.y) < 5)) continue;
    tools.push({ x: spot.x, y: spot.y, kind: toolKinds[tools.length], taken: false });
    taken.add(cellIndex(cols, spot.x, spot.y));
  }

  // Thorn beds on corridor cells away from the start.
  const thornSpots = corridors.filter((spot) => {
    const index = cellIndex(cols, spot.x, spot.y);
    return !taken.has(index) && spot.dist >= 6;
  });
  shuffle(random, thornSpots);
  const thorns = [];
  for (const spot of thornSpots) {
    if (thorns.length >= wing.thorns) break;
    if (thorns.some((t) => Math.abs(t.x - spot.x) + Math.abs(t.y - spot.y) < 3)) continue;
    thorns.push({ x: spot.x, y: spot.y, armed: true });
    taken.add(cellIndex(cols, spot.x, spot.y));
  }

  // Gear gates stand in real passages between two cells.
  const passages = [];
  for (const cell of cells) {
    for (const dir of [DIRS[1], DIRS[2]]) { // east and south, once each
      if (!cell.walls[dir.wall]) {
        passages.push({
          ax: cell.x, ay: cell.y,
          bx: cell.x + dir.dx, by: cell.y + dir.dy,
          vertical: dir.dx !== 0,
        });
      }
    }
  }
  shuffle(random, passages);
  const gates = [];
  for (const passage of passages) {
    if (gates.length >= wing.gates) break;
    const nearStart = Math.abs(passage.ax - start.x) + Math.abs(passage.ay - start.y) < 4;
    const nearExit = Math.abs(passage.bx - exit.x) + Math.abs(passage.by - exit.y) < 2;
    if (nearStart || nearExit) continue;
    if (gates.some((g) => Math.abs(g.ax - passage.ax) + Math.abs(g.ay - passage.ay) < 4)) continue;
    gates.push({ ...passage, phase: random() });
  }

  // Moths wake far from the gardener.
  const mothSpots = corridors
    .filter((spot) => spot.dist >= Math.floor(exit.dist * 0.55))
    .sort((a, b) => b.dist - a.dist);
  const moths = [];
  for (const spot of mothSpots) {
    if (moths.length >= wing.moths) break;
    if (moths.some((m) => Math.abs(m.x - spot.x) + Math.abs(m.y - spot.y) < 6)) continue;
    moths.push({ x: spot.x, y: spot.y });
  }

  const solution = findPath(maze, start.x, start.y, exit.x, exit.y);
  return {
    maze, start, exit: { x: exit.x, y: exit.y },
    seeds, tools, thorns, gates, mothSpots: moths,
    solutionLength: solution ? solution.length - 1 : 0,
    seed,
  };
}
