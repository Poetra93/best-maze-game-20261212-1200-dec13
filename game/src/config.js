// Shared layout and tuning for The Brass Conservatory.
// The canvas is a fixed logical stage; CSS scales it to the window, so the
// game reads the same at any size and screenshots are always 1280x720.

export const STAGE = { width: 1280, height: 720 };

// The maze board on the left, the instrument panel on the right.
export const BOARD = { x: 28, y: 104, width: 884, height: 588 };
export const PANEL = { x: 936, y: 104, width: 316, height: 588 };
export const HEADER = { x: 28, y: 20, width: 1224, height: 68 };

export const PALETTE = {
  ink: '#0b1d22',
  deep: '#0e2a30',
  panel: '#12343b',
  panelEdge: '#2b5a5e',
  brass: '#d9a441',
  brassBright: '#ffd97a',
  hedge: '#1d5c4d',
  hedgeDark: '#123f36',
  hedgeLit: '#2e7d63',
  floorDim: '#17333d',
  floorDimAlt: '#1a3944',
  floorLit: '#f2d492',
  floorLitAlt: '#eac987',
  trail: '#fff3c4',
  seed: '#ffb02e',
  exit: '#57e6a9',
  exitLocked: '#8a6d3b',
  thorn: '#c94f6d',
  moth: '#b388ff',
  mothDark: '#6d4bb0',
  cream: '#fff6dd',
  muted: '#a8c8c2',
  danger: '#ff7a6b',
  tool: '#6fd3e7',
};

export const PLAYER = {
  speed: 4.6, // cells per second
  dashSpeed: 7.4,
  radius: 0.3, // in cells
  hurtCooldown: 1.1, // seconds of grace after a moth or thorn hit
};

export const TOOLS = {
  lanternSeconds: 12, // wider explored-map reveal while it burns
  chalkSeconds: 6, // route line to the nearest seed / open exit
  bootsSeconds: 10, // faster feet
  bootsBonus: 1.45,
};

export const SCORE = {
  seed: 150,
  tool: 40,
  wingClear: 500,
  secondLeft: 6,
  stepCost: 1, // every 10 steps costs this many points, shown live
};

export const GATE_PERIOD = 4.8; // seconds for a gear gate open->shut->open
