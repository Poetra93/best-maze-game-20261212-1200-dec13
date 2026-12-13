// The living state of a run: the gardener, the moth wardens, gear gates,
// sunseeds, tools, the clock and the score. Rendering only reads this;
// input only writes intentions into it.

import { GATE_PERIOD, PLAYER, SCORE, TOOLS } from './config.js';
import { WINGS } from './levels.js';
import { buildWing, cellIndex, findPath, floodFrom } from './maze.js';
import { makeRandom, pick } from './random.js';

export const SCREEN = {
  TITLE: 'title',
  PLAY: 'play',
  CLEAR: 'clear',
  OVER: 'over',
  DAWN: 'dawn',
};

export function createGame() {
  return {
    screen: SCREEN.TITLE,
    paused: false,
    help: false,
    runSeed: 20261213,
    wingIndex: 0,
    wing: null, // buildWing result
    spec: WINGS[0],
    player: { x: 0.5, y: 0.5, vx: 0, vy: 0, facing: 1, moving: false, dashing: false },
    moths: [],
    explored: new Set(), // cells the map has filled in
    trodden: new Set(), // cells actually walked (the gold trail)
    trail: [], // recent positions for the ribbon behind the gardener
    timeLeft: 0,
    elapsed: 0,
    totalElapsed: 0,
    steps: 0,
    totalSteps: 0,
    score: 0,
    seedsHeld: 0,
    seedsTotal: 0,
    exitOpen: false,
    hurtCooldown: 0,
    lanternUntil: 0,
    chalkUntil: 0,
    bootsUntil: 0,
    waypoint: null, // { path, cursor } from a mouse click
    floaters: [], // rising labels: { x, y, text, colour, age }
    events: [], // sound cues for main.js to play: { name, arg }
    message: '',
    messageAge: 99,
    shake: 0,
    wingScore: 0,
    bestScore: loadBestScore(),
    clock: 0, // animation clock, always advances
    lastWholeSecond: -1,
    random: makeRandom(7),
  };
}

function loadBestScore() {
  try {
    if (typeof localStorage === 'undefined') return 0;
    return Number(localStorage.getItem('brass-conservatory-best')) || 0;
  } catch {
    return 0;
  }
}

function saveBestScore(game) {
  game.bestScore = Math.max(game.bestScore, game.score);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('brass-conservatory-best', String(game.bestScore));
    }
  } catch {
    // Private mode: the best score simply lives for this visit.
  }
}

export function startRun(game, seed) {
  game.runSeed = seed >>> 0;
  game.score = 0;
  game.totalElapsed = 0;
  game.totalSteps = 0;
  game.random = makeRandom(game.runSeed ^ 0x9e3779b9);
  startWing(game, 0);
}

export function startWing(game, wingIndex) {
  game.wingIndex = wingIndex;
  game.spec = WINGS[wingIndex];
  game.wing = buildWing(game.spec, game.runSeed + wingIndex * 7919);
  const { start, seeds } = game.wing;
  game.player.x = start.x + 0.5;
  game.player.y = start.y + 0.5;
  game.player.vx = 0;
  game.player.vy = 0;
  game.player.facing = 1;
  game.moths = game.wing.mothSpots.map((spot, i) => ({
    x: spot.x + 0.5,
    y: spot.y + 0.5,
    home: { ...spot },
    path: [],
    cursor: 0,
    repath: i * 0.37,
    chasing: false,
    wingPhase: i * 1.7,
    speed: 2.05 + wingIndex * 0.22,
  }));
  game.explored = new Set();
  game.trodden = new Set();
  game.trail = [];
  game.timeLeft = game.spec.seconds;
  game.elapsed = 0;
  game.steps = 0;
  game.seedsHeld = 0;
  game.seedsTotal = seeds.length;
  game.exitOpen = false;
  game.hurtCooldown = 0;
  game.lanternUntil = 0;
  game.chalkUntil = 0;
  game.bootsUntil = 0;
  game.waypoint = null;
  game.floaters = [];
  game.events = [];
  game.paused = false;
  game.lastWholeSecond = -1;
  game.screen = SCREEN.PLAY;
  revealAround(game);
  say(game, `${game.spec.name} — ${game.spec.lesson}`);
}

export function say(game, text) {
  game.message = text;
  game.messageAge = 0;
}

function emit(game, name, arg) {
  game.events.push({ name, arg });
}

function float(game, x, y, text, colour) {
  game.floaters.push({ x, y, text, colour, age: 0 });
}

export function playerCell(game) {
  return {
    x: Math.min(game.wing.maze.cols - 1, Math.max(0, Math.floor(game.player.x))),
    y: Math.min(game.wing.maze.rows - 1, Math.max(0, Math.floor(game.player.y))),
  };
}

function revealAround(game) {
  const cell = playerCell(game);
  // A tight diamond of lamplight, so the map genuinely fills as you go;
  // lantern oil widens it for a while.
  const radius = game.clock < game.lanternUntil ? 3 : 1;
  const { cols, rows } = game.wing.maze;
  for (let y = cell.y - radius; y <= cell.y + radius; y += 1) {
    for (let x = cell.x - radius; x <= cell.x + radius; x += 1) {
      if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
      if (Math.abs(x - cell.x) + Math.abs(y - cell.y) <= radius + 1) {
        game.explored.add(cellIndex(cols, x, y));
      }
    }
  }
  game.trodden.add(cellIndex(cols, cell.x, cell.y));
}

export function exploredPercent(game) {
  const total = game.wing.maze.cols * game.wing.maze.rows;
  return Math.round((game.explored.size / total) * 100);
}

/** 0 = gate fully shut, 1 = fully open, on its brass rhythm. */
export function gateOpenness(game, gate) {
  const t = (game.elapsed / GATE_PERIOD + gate.phase) % 1;
  if (t < 0.42) return 1;
  if (t < 0.54) return 1 - (t - 0.42) / 0.12;
  if (t < 0.88) return 0;
  return (t - 0.88) / 0.12;
}

function wallSegmentsNear(game, px, py) {
  const { maze } = game.wing;
  const segments = [];
  const cx = Math.floor(px);
  const cy = Math.floor(py);
  for (let y = cy - 1; y <= cy + 1; y += 1) {
    for (let x = cx - 1; x <= cx + 1; x += 1) {
      if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) continue;
      const cell = maze.cells[cellIndex(maze.cols, x, y)];
      if (cell.walls.north) segments.push([x, y, x + 1, y]);
      if (cell.walls.south) segments.push([x, y + 1, x + 1, y + 1]);
      if (cell.walls.west) segments.push([x, y, x, y + 1]);
      if (cell.walls.east) segments.push([x + 1, y, x + 1, y + 1]);
    }
  }
  for (const gate of game.wing.gates) {
    if (gateOpenness(game, gate) > 0.55) continue;
    if (gate.vertical) {
      const gx = Math.max(gate.ax, gate.bx);
      segments.push([gx, gate.ay, gx, gate.ay + 1]);
    } else {
      const gy = Math.max(gate.ay, gate.by);
      segments.push([gate.ax, gy, gate.ax + 1, gy]);
    }
  }
  return segments;
}

function collide(game) {
  const p = game.player;
  const r = PLAYER.radius;
  for (let pass = 0; pass < 3; pass += 1) {
    for (const [x1, y1, x2, y2] of wallSegmentsNear(game, p.x, p.y)) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const lengthSq = dx * dx + dy * dy;
      let t = lengthSq === 0 ? 0 : ((p.x - x1) * dx + (p.y - y1) * dy) / lengthSq;
      t = Math.max(0, Math.min(1, t));
      const nearX = x1 + dx * t;
      const nearY = y1 + dy * t;
      let pushX = p.x - nearX;
      let pushY = p.y - nearY;
      const dist = Math.hypot(pushX, pushY);
      if (dist >= r) continue;
      if (dist < 0.0001) {
        pushX = dy;
        pushY = -dx;
        const norm = Math.hypot(pushX, pushY) || 1;
        p.x += (pushX / norm) * r;
        p.y += (pushY / norm) * r;
      } else {
        p.x = nearX + (pushX / dist) * r;
        p.y = nearY + (pushY / dist) * r;
      }
    }
  }
  p.x = Math.max(r, Math.min(game.wing.maze.cols - r, p.x));
  p.y = Math.max(r, Math.min(game.wing.maze.rows - r, p.y));
}

export function setWaypoint(game, cellX, cellY) {
  const here = playerCell(game);
  const path = findPath(game.wing.maze, here.x, here.y, cellX, cellY);
  if (!path || path.length < 2) return false;
  game.waypoint = { path, cursor: 1 };
  return true;
}

function waypointDirection(game) {
  const wp = game.waypoint;
  if (!wp) return null;
  while (wp.cursor < wp.path.length) {
    const target = wp.path[wp.cursor];
    const dx = target.x + 0.5 - game.player.x;
    const dy = target.y + 0.5 - game.player.y;
    if (Math.hypot(dx, dy) > 0.12) {
      const norm = Math.hypot(dx, dy);
      return { x: dx / norm, y: dy / norm };
    }
    wp.cursor += 1;
  }
  game.waypoint = null;
  return null;
}

function movePlayer(game, input, dt) {
  const p = game.player;
  let dirX = input.x;
  let dirY = input.y;
  if (dirX !== 0 || dirY !== 0) {
    game.waypoint = null; // hands on the keys override a clicked route
  } else {
    const auto = waypointDirection(game);
    if (auto) {
      dirX = auto.x;
      dirY = auto.y;
    }
  }
  const norm = Math.hypot(dirX, dirY);
  p.moving = norm > 0.01;
  p.dashing = Boolean(input.dash && p.moving);
  if (!p.moving) {
    p.vx = 0;
    p.vy = 0;
    return;
  }
  dirX /= norm;
  dirY /= norm;
  if (Math.abs(dirX) > 0.2) p.facing = dirX > 0 ? 1 : -1;
  let speed = input.dash ? PLAYER.dashSpeed : PLAYER.speed;
  if (game.clock < game.bootsUntil) speed *= TOOLS.bootsBonus;
  const beforeX = p.x;
  const beforeY = p.y;
  const beforeCell = playerCell(game);
  p.x += dirX * speed * dt;
  p.y += dirY * speed * dt;
  collide(game);
  p.vx = (p.x - beforeX) / dt;
  p.vy = (p.y - beforeY) / dt;
  const afterCell = playerCell(game);
  if (afterCell.x !== beforeCell.x || afterCell.y !== beforeCell.y) {
    game.steps += 1;
    game.totalSteps += 1;
    if (game.steps % 10 === 0) game.score = Math.max(0, game.score - SCORE.stepCost);
    emit(game, 'step');
    revealAround(game);
  }
  game.trail.push({ x: p.x, y: p.y, age: 0 });
  if (game.trail.length > 90) game.trail.shift();
}

function hurt(game, seconds, label) {
  if (game.hurtCooldown > 0) return false;
  game.hurtCooldown = PLAYER.hurtCooldown;
  game.timeLeft = Math.max(0, game.timeLeft - seconds);
  game.shake = 0.35;
  float(game, game.player.x, game.player.y - 0.5, `${label} −${seconds}s`, '#ff7a6b');
  emit(game, 'hurt');
  return true;
}

function checkPickups(game) {
  const cell = playerCell(game);
  const p = game.player;
  for (const seed of game.wing.seeds) {
    if (seed.taken) continue;
    if (Math.hypot(seed.x + 0.5 - p.x, seed.y + 0.5 - p.y) < 0.55) {
      seed.taken = true;
      game.seedsHeld += 1;
      game.score += SCORE.seed;
      float(game, seed.x + 0.5, seed.y, `SUNSEED ${game.seedsHeld}/${game.seedsTotal}`, '#ffb02e');
      emit(game, 'seed', game.seedsHeld);
      if (game.seedsHeld >= game.seedsTotal && !game.exitOpen) {
        game.exitOpen = true;
        say(game, 'Every sunseed gathered — the glass door swings open!');
        float(game, game.wing.exit.x + 0.5, game.wing.exit.y, 'EXIT OPEN', '#57e6a9');
        emit(game, 'unlock');
      } else {
        say(game, `Sunseed ${game.seedsHeld} of ${game.seedsTotal}. The door still sleeps.`);
      }
    }
  }
  for (const tool of game.wing.tools) {
    if (tool.taken) continue;
    if (Math.hypot(tool.x + 0.5 - p.x, tool.y + 0.5 - p.y) < 0.55) {
      tool.taken = true;
      game.score += SCORE.tool;
      if (tool.kind === 'lantern') game.lanternUntil = game.clock + TOOLS.lanternSeconds;
      if (tool.kind === 'chalk') game.chalkUntil = game.clock + TOOLS.chalkSeconds;
      if (tool.kind === 'boots') game.bootsUntil = game.clock + TOOLS.bootsSeconds;
      if (tool.kind === 'heart') game.timeLeft += 20;
      float(game, tool.x + 0.5, tool.y, tool.kind.toUpperCase(), '#6fd3e7');
      say(game, `${tool.kind[0].toUpperCase()}${tool.kind.slice(1)} claimed.`);
      emit(game, 'tool');
    }
  }
  for (const thorn of game.wing.thorns) {
    if (!thorn.armed) continue;
    if (thorn.x === cell.x && thorn.y === cell.y
      && Math.hypot(thorn.x + 0.5 - p.x, thorn.y + 0.5 - p.y) < 0.42) {
      if (hurt(game, 6, 'THORNS')) thorn.armed = false;
    }
  }
  const exit = game.wing.exit;
  if (Math.hypot(exit.x + 0.5 - p.x, exit.y + 0.5 - p.y) < 0.5) {
    if (game.exitOpen) {
      clearWing(game);
    } else if (game.messageAge > 2.5) {
      say(game, `The glass door is locked: ${game.seedsTotal - game.seedsHeld} sunseed(s) still sleeping.`);
      emit(game, 'bump');
    }
  }
}

function clearWing(game) {
  const bonus = SCORE.wingClear + Math.floor(game.timeLeft) * SCORE.secondLeft;
  game.wingScore = bonus;
  game.score += bonus;
  game.totalElapsed += game.elapsed;
  saveBestScore(game);
  if (game.wingIndex >= WINGS.length - 1) {
    game.screen = SCREEN.DAWN;
    emit(game, 'dawn');
  } else {
    game.screen = SCREEN.CLEAR;
    emit(game, 'clear');
  }
}

function moveMoths(game, dt) {
  const here = playerCell(game);
  const { dist } = floodFrom(game.wing.maze, here.x, here.y);
  const cols = game.wing.maze.cols;
  for (const moth of game.moths) {
    moth.wingPhase += dt * (moth.chasing ? 22 : 13);
    moth.repath -= dt;
    const mothCell = {
      x: Math.min(cols - 1, Math.max(0, Math.floor(moth.x))),
      y: Math.min(game.wing.maze.rows - 1, Math.max(0, Math.floor(moth.y))),
    };
    const distance = dist[cellIndex(cols, mothCell.x, mothCell.y)];
    moth.chasing = distance !== -1 && distance <= 7;
    if (moth.repath <= 0 || moth.cursor >= moth.path.length) {
      moth.repath = moth.chasing ? 0.45 : 1.4;
      let target = here;
      if (!moth.chasing) {
        // Patrol: drift to a far corridor cell, biased home.
        const options = [];
        for (let y = 0; y < game.wing.maze.rows; y += 2) {
          for (let x = 0; x < cols; x += 2) {
            const d = Math.abs(x - moth.home.x) + Math.abs(y - moth.home.y);
            if (d >= 3 && d <= 9) options.push({ x, y });
          }
        }
        target = options.length ? pick(game.random, options) : moth.home;
      }
      const path = findPath(game.wing.maze, mothCell.x, mothCell.y, target.x, target.y);
      moth.path = path || [];
      moth.cursor = moth.path.length > 1 ? 1 : 0;
    }
    if (moth.cursor < moth.path.length) {
      const target = moth.path[moth.cursor];
      const dx = target.x + 0.5 - moth.x;
      const dy = target.y + 0.5 - moth.y;
      const norm = Math.hypot(dx, dy);
      const speed = moth.speed * (moth.chasing ? 1.28 : 0.72);
      if (norm < 0.08) {
        moth.cursor += 1;
      } else {
        moth.x += (dx / norm) * speed * dt;
        moth.y += (dy / norm) * speed * dt;
      }
    }
    if (Math.hypot(moth.x - game.player.x, moth.y - game.player.y) < 0.52) {
      if (hurt(game, 8, 'WARDEN')) {
        // The warden, sated, flutters back toward its roost.
        moth.x = moth.home.x + 0.5;
        moth.y = moth.home.y + 0.5;
        moth.path = [];
        moth.cursor = 0;
        say(game, 'A moth warden stole 8 seconds of dawn!');
      }
    }
  }
}

/** Route the chalk draws: to the nearest sleeping seed, else the open door. */
export function chalkRoute(game) {
  if (game.clock >= game.chalkUntil) return null;
  const here = playerCell(game);
  let target = game.wing.exit;
  if (!game.exitOpen) {
    let best = Infinity;
    for (const seed of game.wing.seeds) {
      if (seed.taken) continue;
      const path = findPath(game.wing.maze, here.x, here.y, seed.x, seed.y);
      if (path && path.length < best) {
        best = path.length;
        target = seed;
      }
    }
  }
  return findPath(game.wing.maze, here.x, here.y, target.x, target.y);
}

export function updateGame(game, input, dt) {
  game.clock += dt;
  game.messageAge += dt;
  game.shake = Math.max(0, game.shake - dt);
  for (const floater of game.floaters) floater.age += dt;
  game.floaters = game.floaters.filter((f) => f.age < 1.6);
  for (const point of game.trail) point.age += dt;
  if (game.screen !== SCREEN.PLAY || game.paused || game.help) return;

  game.elapsed += dt;
  game.timeLeft -= dt;
  game.hurtCooldown = Math.max(0, game.hurtCooldown - dt);
  const whole = Math.ceil(game.timeLeft);
  if (whole !== game.lastWholeSecond) {
    game.lastWholeSecond = whole;
    if (whole <= 10 && whole > 0) emit(game, 'tick');
  }
  if (game.timeLeft <= 0) {
    game.timeLeft = 0;
    game.totalElapsed += game.elapsed;
    saveBestScore(game);
    game.screen = SCREEN.OVER;
    emit(game, 'over');
    return;
  }
  movePlayer(game, input, dt);
  moveMoths(game, dt);
  checkPickups(game);
  revealAround(game);
}

export function formatTime(seconds) {
  const whole = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}
