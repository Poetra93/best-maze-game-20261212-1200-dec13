// Entry point: wires the world, renderer, input and sound together and
// runs the fixed-step loop. ?shot=cover|play|deep|dawn stages a frozen
// deterministic scene for screenshots; ?seed=N picks the night's mazes.

import { ensureAudio, isMuted, sfx, toggleMute } from './audio.js';
import { createInput } from './input.js';
import { drawGame } from './render.js';
import { stageShot } from './shots.js';
import { SCREEN, createGame, startRun, startWing, updateGame } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 20261213;
const shot = params.get('shot');

const game = createGame();
startRun(game, seed);
game.screen = SCREEN.TITLE;
let frozen = false;
if (shot && stageShot(game, shot, seed)) {
  frozen = true;
  game.events = [];
}

function announce() {
  status.textContent = game.screen === SCREEN.PLAY
    ? `Wing ${game.wingIndex + 1}, ${game.spec.name}. ${game.seedsHeld} of ${game.seedsTotal} sunseeds. ${game.message}`
    : `The Brass Conservatory. ${game.screen}. Score ${game.score}.`;
}

function advance() {
  ensureAudio();
  if (game.screen === SCREEN.TITLE) {
    startRun(game, seed);
  } else if (game.screen === SCREEN.CLEAR) {
    startWing(game, game.wingIndex + 1);
  } else if (game.screen === SCREEN.OVER || game.screen === SCREEN.DAWN) {
    startRun(game, seed + Math.floor(Math.random() * 100000));
  }
  announce();
}

const input = createInput(canvas, game, {
  onKey(code) {
    ensureAudio();
    if (code === 'Enter' || code === 'Space') {
      if (game.screen !== SCREEN.PLAY) advance();
    } else if (code === 'KeyP' || code === 'Escape') {
      if (game.help) game.help = false;
      else if (game.screen === SCREEN.PLAY) game.paused = !game.paused;
    } else if (code === 'KeyH') {
      game.help = !game.help;
    } else if (code === 'KeyM') {
      const muted = toggleMute();
      status.textContent = muted ? 'Sound muted.' : 'Sound on.';
    } else if (code === 'KeyR') {
      if (game.screen === SCREEN.PLAY) startWing(game, game.wingIndex);
    }
    announce();
  },
  onPointer() {
    ensureAudio();
    if (game.screen !== SCREEN.PLAY) advance();
  },
});

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 60;
let lastMessage = '';

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!frozen) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      updateGame(game, input, STEP);
      accumulator -= STEP;
    }
    for (const event of game.events) {
      const play = sfx[event.name];
      if (play) play(event.arg);
    }
    game.events = [];
    if (game.message !== lastMessage) {
      lastMessage = game.message;
      announce();
    }
  }
  drawGame(ctx, game);
}

announce();
requestAnimationFrame(frame);

// A tiny handle for play-testing in the console; harmless in the wild.
window.brassConservatory = { game, startRun, startWing, isMuted };
