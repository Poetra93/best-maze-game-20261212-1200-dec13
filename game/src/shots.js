// Deterministic screenshot scenes behind ?shot=cover|play|deep|dawn.
// Each scene plays the real rules forward with an autopilot that walks the
// true shortest routes (seed to seed, then to the door), so every frame is
// a moment a player could really reach, and the same seed gives the same
// frame every time.

import { findPath } from './maze.js';
import { SCREEN, playerCell, startRun, startWing, updateGame } from './world.js';

const STEP = 1 / 60;

function steerToward(game, cell) {
  const dx = cell.x + 0.5 - game.player.x;
  const dy = cell.y + 0.5 - game.player.y;
  const norm = Math.hypot(dx, dy);
  if (norm < 0.05) return { x: 0, y: 0, dash: false };
  return { x: dx / norm, y: dy / norm, dash: norm > 2.2 };
}

/** Walk the autopilot to a cell through the maze; returns steps used. */
function walkTo(game, target, budget) {
  let steps = 0;
  while (steps < budget && game.screen === SCREEN.PLAY) {
    const here = playerCell(game);
    const path = findPath(game.wing.maze, here.x, here.y, target.x, target.y);
    if (!path || path.length < 2) break;
    const next = path[1];
    // Aim at the next cell centre, but once centred on our own cell, aim
    // straight down the corridor so corners are taken cleanly.
    const centreDist = Math.hypot(here.x + 0.5 - game.player.x, here.y + 0.5 - game.player.y);
    const aim = centreDist > 0.18 && (next.x !== here.x && next.y !== here.y)
      ? here
      : next;
    updateGame(game, steerToward(game, aim), STEP);
    steps += 1;
    if (Math.hypot(target.x + 0.5 - game.player.x, target.y + 0.5 - game.player.y) < 0.3) break;
  }
  return steps;
}

function collectSeeds(game, count, budget) {
  let steps = 0;
  for (let i = 0; i < count; i += 1) {
    const here = playerCell(game);
    let best = null;
    let bestLength = Infinity;
    for (const seed of game.wing.seeds) {
      if (seed.taken) continue;
      const path = findPath(game.wing.maze, here.x, here.y, seed.x, seed.y);
      if (path && path.length < bestLength) {
        bestLength = path.length;
        best = seed;
      }
    }
    if (!best) break;
    steps += walkTo(game, best, budget - steps);
  }
  return steps;
}

function settle(game, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    updateGame(game, { x: 0, y: 0, dash: false }, STEP);
  }
}

/**
 * Build the named scene into `game`. Returns true when a scene was staged
 * (the caller then freezes the clock so the frame holds still).
 */
export function stageShot(game, name, seed) {
  if (name === 'cover') {
    // Mid-Wing-1: one seed banked, map part-gold, door still locked.
    startRun(game, seed);
    collectSeeds(game, 1, 60 * 45);
    const tool = game.wing.tools.find((t) => !t.taken);
    if (tool) walkTo(game, tool, 60 * 20);
    settle(game, 0.4);
    return true;
  }
  if (name === 'play') {
    // The title card over the living first wing.
    startRun(game, seed);
    collectSeeds(game, 1, 60 * 30);
    settle(game, 0.4);
    game.screen = SCREEN.TITLE;
    return true;
  }
  if (name === 'deep') {
    // Wing 4 (Thorn Vault): gates, thorns, two wardens, chalk burning.
    startRun(game, seed);
    game.score = 1240;
    startWing(game, 3);
    collectSeeds(game, 2, 60 * 60);
    game.chalkUntil = game.clock + 30;
    game.lanternUntil = game.clock + 30;
    settle(game, 0.4);
    return true;
  }
  if (name === 'dawn') {
    // Wing 6 with every seed gathered and the door open, close to home.
    startRun(game, seed);
    game.score = 3980;
    startWing(game, 5);
    collectSeeds(game, 5, 60 * 120);
    if (game.exitOpen) {
      const exit = game.wing.exit;
      const here = playerCell(game);
      const path = findPath(game.wing.maze, here.x, here.y, exit.x, exit.y);
      if (path && path.length > 4) walkTo(game, path[path.length - 4], 60 * 60);
    }
    settle(game, 0.4);
    return true;
  }
  return false;
}
