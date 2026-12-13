// All drawing: the glasshouse board, the gardener and wardens, the filling
// map, the instrument panel and the title / clear / dawn screens.
// Nothing here changes game state; it only reads it.

import { BOARD, HEADER, PALETTE, PANEL, STAGE } from './config.js';
import { TOOL_INFO } from './levels.js';
import { cellIndex } from './maze.js';
import { SCREEN, chalkRoute, exploredPercent, formatTime, gateOpenness, playerCell } from './world.js';

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = '"Segoe UI", system-ui, -apple-system, sans-serif';

/** Pixel geometry of the maze board for this wing (also used by mouse input). */
export function boardGeometry(game) {
  const { cols, rows } = game.wing.maze;
  const cell = Math.min(BOARD.width / cols, BOARD.height / rows);
  const width = cell * cols;
  const height = cell * rows;
  return {
    cell,
    x: BOARD.x + (BOARD.width - width) / 2,
    y: BOARD.y + (BOARD.height - height) / 2,
    width,
    height,
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panelBox(ctx, x, y, w, h, fill = PALETTE.panel) {
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function text(ctx, value, x, y, { size = 16, colour = PALETTE.cream, weight = 700, font = SANS, align = 'left', spacing = 0 } = {}) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(value, x, y);
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

function drawBackdrop(ctx, game) {
  const grad = ctx.createLinearGradient(0, 0, 0, STAGE.height);
  grad.addColorStop(0, '#0d2b33');
  grad.addColorStop(0.55, '#0a2129');
  grad.addColorStop(1, '#07181f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  // Glasshouse arches behind everything.
  ctx.strokeStyle = 'rgba(111, 211, 231, 0.10)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i += 1) {
    const cx = 140 + i * 250;
    ctx.beginPath();
    ctx.arc(cx, 760, 300, Math.PI, 2 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, 760, 238, Math.PI, 2 * Math.PI);
    ctx.stroke();
  }
  // Drifting pollen motes.
  ctx.fillStyle = 'rgba(255, 217, 122, 0.5)';
  for (let i = 0; i < 46; i += 1) {
    const x = (i * 173 + Math.sin(game.clock * 0.4 + i) * 14) % STAGE.width;
    const y = (i * 97 + game.clock * (4 + (i % 5))) % STAGE.height;
    ctx.globalAlpha = 0.16 + 0.14 * Math.sin(game.clock + i * 2.1);
    ctx.beginPath();
    ctx.arc(x, y, 1.6 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHeader(ctx, game) {
  panelBox(ctx, HEADER.x, HEADER.y, HEADER.width, HEADER.height, 'rgba(18, 52, 59, 0.92)');
  text(ctx, 'THE BRASS CONSERVATORY', HEADER.x + 22, HEADER.y + 24, { size: 21, font: SERIF, colour: PALETTE.brassBright, spacing: 1 });
  text(ctx, `Wing ${game.wingIndex + 1}/6 · ${game.spec.name}`, HEADER.x + 22, HEADER.y + 50, { size: 15, colour: PALETTE.muted, weight: 600 });

  const low = game.timeLeft <= 15 && game.screen === SCREEN.PLAY;
  const pulse = low ? 1 + 0.06 * Math.sin(game.clock * 10) : 1;
  ctx.save();
  ctx.translate(560, HEADER.y + 34);
  ctx.scale(pulse, pulse);
  text(ctx, formatTime(game.timeLeft), 0, 0, { size: 40, align: 'center', colour: low ? PALETTE.danger : PALETTE.cream });
  ctx.restore();
  text(ctx, 'UNTIL DAWN', 560, HEADER.y + 60, { size: 11, align: 'center', colour: PALETTE.muted, spacing: 2 });

  // Sunseed pips.
  text(ctx, 'SUNSEEDS', 700, HEADER.y + 18, { size: 11, colour: PALETTE.muted, spacing: 2 });
  for (let i = 0; i < game.seedsTotal; i += 1) {
    const x = 706 + i * 34;
    const y = HEADER.y + 44;
    drawSunseed(ctx, x, y, 11, i < game.seedsHeld, game.clock);
  }
  text(ctx, game.exitOpen ? 'EXIT OPEN' : 'EXIT LOCKED', 700 + game.seedsTotal * 34 + 14, HEADER.y + 44, {
    size: 16, colour: game.exitOpen ? PALETTE.exit : PALETTE.brass,
  });

  const stats = [
    ['STEPS', String(game.steps)],
    ['MAP', `${exploredPercent(game)}%`],
    ['SCORE', String(game.score)],
  ];
  stats.forEach(([label, value], i) => {
    const x = 1010 + i * 82;
    text(ctx, label, x, HEADER.y + 18, { size: 11, colour: PALETTE.muted, spacing: 2, align: 'center' });
    text(ctx, value, x, HEADER.y + 45, { size: 25, align: 'center' });
  });
}

function drawSunseed(ctx, x, y, r, lit, clock) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(clock * 0.7);
  ctx.strokeStyle = lit ? PALETTE.seed : 'rgba(255, 176, 46, 0.35)';
  ctx.lineWidth = Math.max(2, r * 0.22);
  ctx.lineCap = 'round';
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95);
    ctx.lineTo(Math.cos(a) * r * 1.45, Math.sin(a) * r * 1.45);
    ctx.stroke();
  }
  ctx.restore();
  const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  grad.addColorStop(0, lit ? '#ffe9a8' : '#7a5c22');
  grad.addColorStop(1, lit ? PALETTE.seed : '#4d3a14');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.82, 0, Math.PI * 2);
  ctx.fill();
}

function drawFloors(ctx, game, geo) {
  const { maze } = game.wing;
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const index = cellIndex(maze.cols, x, y);
      const seen = game.explored.has(index);
      const trodden = game.trodden.has(index);
      const px = geo.x + x * geo.cell;
      const py = geo.y + y * geo.cell;
      if (trodden) ctx.fillStyle = (x + y) % 2 ? PALETTE.floorLit : PALETTE.floorLitAlt;
      else if (seen) ctx.fillStyle = (x + y) % 2 ? '#2b5a57' : '#2f625e';
      else ctx.fillStyle = (x + y) % 2 ? PALETTE.floorDim : PALETTE.floorDimAlt;
      ctx.fillRect(px, py, geo.cell + 0.5, geo.cell + 0.5);
      if (trodden) {
        ctx.fillStyle = 'rgba(255, 243, 196, 0.85)';
        ctx.beginPath();
        ctx.arc(px + geo.cell / 2, py + geo.cell / 2, Math.max(2, geo.cell * 0.07), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // The ribbon of where you just walked.
  if (game.trail.length > 1) {
    ctx.strokeStyle = 'rgba(255, 217, 122, 0.55)';
    ctx.lineWidth = Math.max(2, geo.cell * 0.14);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    game.trail.forEach((point, i) => {
      const px = geo.x + point.x * geo.cell;
      const py = geo.y + point.y * geo.cell;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }
}

function drawWalls(ctx, game, geo) {
  const { maze } = game.wing;
  const thick = Math.max(5, geo.cell * 0.24);
  ctx.lineCap = 'round';
  const segments = [];
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const cell = maze.cells[cellIndex(maze.cols, x, y)];
      if (cell.walls.north) segments.push([x, y, x + 1, y]);
      if (cell.walls.west) segments.push([x, y, x, y + 1]);
      if (y === maze.rows - 1 && cell.walls.south) segments.push([x, y + 1, x + 1, y + 1]);
      if (x === maze.cols - 1 && cell.walls.east) segments.push([x + 1, y, x + 1, y + 1]);
    }
  }
  const strokeAll = (style, width, offset = 0) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of segments) {
      ctx.moveTo(geo.x + x1 * geo.cell, geo.y + y1 * geo.cell + offset);
      ctx.lineTo(geo.x + x2 * geo.cell, geo.y + y2 * geo.cell + offset);
    }
    ctx.stroke();
  };
  strokeAll(PALETTE.hedgeDark, thick + 3, 2);
  strokeAll(PALETTE.hedge, thick);
  strokeAll(PALETTE.hedgeLit, Math.max(2, thick * 0.38), -thick * 0.16);
  // Brass rivets where hedges meet.
  ctx.fillStyle = PALETTE.brass;
  for (let y = 0; y <= maze.rows; y += 1) {
    for (let x = 0; x <= maze.cols; x += 1) {
      ctx.beginPath();
      ctx.arc(geo.x + x * geo.cell, geo.y + y * geo.cell, Math.max(1.6, geo.cell * 0.055), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawThorns(ctx, game, geo) {
  for (const thorn of game.wing.thorns) {
    const cx = geo.x + (thorn.x + 0.5) * geo.cell;
    const cy = geo.y + (thorn.y + 0.5) * geo.cell;
    const r = geo.cell * 0.36;
    ctx.save();
    ctx.globalAlpha = thorn.armed ? 1 : 0.3;
    ctx.strokeStyle = PALETTE.thorn;
    ctx.lineWidth = Math.max(2, geo.cell * 0.07);
    ctx.lineCap = 'round';
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(a) * r, cy - Math.sin(a) * r * 0.7);
      ctx.quadraticCurveTo(cx, cy - r * 0.5, cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.7);
      ctx.stroke();
      ctx.fillStyle = '#ff8fab';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.7, Math.max(1.8, geo.cell * 0.05), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawGear(ctx, cx, cy, r, angle, colour) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = colour;
  for (let i = 0; i < 8; i += 1) {
    ctx.save();
    ctx.rotate((i / 8) * Math.PI * 2);
    ctx.fillRect(-r * 0.16, -r * 1.18, r * 0.32, r * 0.42);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGates(ctx, game, geo) {
  for (const gate of game.wing.gates) {
    const open = gateOpenness(game, gate);
    const midX = geo.x + ((gate.ax + gate.bx) / 2 + 0.5) * geo.cell;
    const midY = geo.y + ((gate.ay + gate.by) / 2 + 0.5) * geo.cell;
    const span = geo.cell * (1 - open * 0.92);
    ctx.strokeStyle = open > 0.55 ? 'rgba(217, 164, 65, 0.45)' : PALETTE.brass;
    ctx.lineWidth = Math.max(4, geo.cell * 0.17);
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (gate.vertical) {
      ctx.moveTo(midX, midY - span / 2);
      ctx.lineTo(midX, midY + span / 2);
    } else {
      ctx.moveTo(midX - span / 2, midY);
      ctx.lineTo(midX + span / 2, midY);
    }
    ctx.stroke();
    drawGear(ctx, midX, midY, geo.cell * 0.24, game.clock * (open > 0.55 ? 1.6 : 0.5), PALETTE.brass);
  }
}

function drawExit(ctx, game, geo) {
  const exit = game.wing.exit;
  const cx = geo.x + (exit.x + 0.5) * geo.cell;
  const cy = geo.y + (exit.y + 0.5) * geo.cell;
  const w = geo.cell * 0.86;
  const h = geo.cell * 1.02;
  const glow = game.exitOpen ? 0.55 + 0.25 * Math.sin(game.clock * 4) : 0.12;
  const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, geo.cell * 1.5);
  halo.addColorStop(0, `rgba(87, 230, 169, ${glow})`);
  halo.addColorStop(1, 'rgba(87, 230, 169, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(cx - geo.cell * 1.5, cy - geo.cell * 1.5, geo.cell * 3, geo.cell * 3);
  // Arched glass door.
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy - h * 0.08);
  ctx.arc(cx, cy - h * 0.08, w / 2, Math.PI, 0);
  ctx.lineTo(cx + w / 2, cy + h / 2);
  ctx.closePath();
  ctx.fillStyle = game.exitOpen ? '#b8ffe0' : '#31565a';
  ctx.fill();
  ctx.strokeStyle = PALETTE.brassBright;
  ctx.lineWidth = Math.max(3, geo.cell * 0.1);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(11, 29, 34, 0.55)';
  ctx.lineWidth = Math.max(1.5, geo.cell * 0.045);
  ctx.beginPath();
  ctx.moveTo(cx, cy - h * 0.5);
  ctx.lineTo(cx, cy + h / 2);
  ctx.moveTo(cx - w / 2, cy + h * 0.08);
  ctx.lineTo(cx + w / 2, cy + h * 0.08);
  ctx.stroke();
  if (!game.exitOpen) {
    // A brass padlock with the seeds still owed.
    ctx.fillStyle = PALETTE.brass;
    roundRect(ctx, cx - geo.cell * 0.17, cy - geo.cell * 0.05, geo.cell * 0.34, geo.cell * 0.3, 4);
    ctx.fill();
    ctx.strokeStyle = PALETTE.brassBright;
    ctx.lineWidth = Math.max(2.5, geo.cell * 0.07);
    ctx.beginPath();
    ctx.arc(cx, cy - geo.cell * 0.05, geo.cell * 0.13, Math.PI, 0);
    ctx.stroke();
    text(ctx, String(game.seedsTotal - game.seedsHeld), cx, cy + geo.cell * 0.1, {
      size: Math.max(13, geo.cell * 0.3), align: 'center', colour: PALETTE.ink,
    });
  }
  // EXIT sign on a brass plaque: above the door, or below it on the top row,
  // always clamped inside the board so it never hides under the header.
  const signW = Math.max(52, geo.cell * 1.35);
  const signH = Math.max(20, geo.cell * 0.44);
  const signX = Math.max(geo.x + 2, Math.min(geo.x + geo.width - signW - 2, cx - signW / 2));
  let signY = cy - h / 2 - signH - 4;
  if (signY < geo.y + 2) signY = cy + h / 2 + 4;
  roundRect(ctx, signX, signY, signW, signH, 6);
  ctx.fillStyle = game.exitOpen ? PALETTE.exit : PALETTE.brass;
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'EXIT', signX + signW / 2, signY + signH / 2 + 1, {
    size: Math.max(14, geo.cell * 0.34), align: 'center', colour: PALETTE.ink, spacing: 2,
  });
}

function drawPickups(ctx, game, geo) {
  for (const seed of game.wing.seeds) {
    if (seed.taken) continue;
    const cx = geo.x + (seed.x + 0.5) * geo.cell;
    const cy = geo.y + (seed.y + 0.5) * geo.cell + Math.sin(game.clock * 3 + seed.x) * geo.cell * 0.05;
    const halo = ctx.createRadialGradient(cx, cy, 1, cx, cy, geo.cell * 0.8);
    halo.addColorStop(0, 'rgba(255, 176, 46, 0.5)');
    halo.addColorStop(1, 'rgba(255, 176, 46, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(cx - geo.cell * 0.8, cy - geo.cell * 0.8, geo.cell * 1.6, geo.cell * 1.6);
    drawSunseed(ctx, cx, cy, geo.cell * 0.26, true, game.clock);
  }
  for (const tool of game.wing.tools) {
    if (tool.taken) continue;
    const cx = geo.x + (tool.x + 0.5) * geo.cell;
    const cy = geo.y + (tool.y + 0.5) * geo.cell;
    ctx.fillStyle = 'rgba(11, 29, 34, 0.78)';
    ctx.beginPath();
    ctx.arc(cx, cy, geo.cell * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.tool;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    const glyph = { lantern: '✦', chalk: '➤', boots: '»', heart: '♥' }[tool.kind];
    text(ctx, glyph, cx, cy + 1, { size: geo.cell * 0.42, align: 'center', colour: PALETTE.tool });
  }
}

function drawChalkAndWaypoint(ctx, game, geo) {
  const route = chalkRoute(game);
  if (route && route.length > 1) {
    ctx.strokeStyle = 'rgba(111, 211, 231, 0.9)';
    ctx.lineWidth = Math.max(3, geo.cell * 0.11);
    ctx.setLineDash([geo.cell * 0.28, geo.cell * 0.2]);
    ctx.lineDashOffset = -game.clock * geo.cell * 1.4;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    route.forEach((cell, i) => {
      const px = geo.x + (cell.x + 0.5) * geo.cell;
      const py = geo.y + (cell.y + 0.5) * geo.cell;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (game.waypoint && game.waypoint.path.length > 0) {
    const target = game.waypoint.path[game.waypoint.path.length - 1];
    const cx = geo.x + (target.x + 0.5) * geo.cell;
    const cy = geo.y + (target.y + 0.5) * geo.cell;
    ctx.strokeStyle = PALETTE.cream;
    ctx.lineWidth = 2.5;
    const r = geo.cell * (0.3 + 0.07 * Math.sin(game.clock * 6));
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.cream;
    ctx.fill();
  }
}

function drawMoth(ctx, game, geo, moth) {
  const cx = geo.x + moth.x * geo.cell;
  const cy = geo.y + moth.y * geo.cell;
  const flap = Math.sin(moth.wingPhase) * 0.55;
  const r = geo.cell * 0.34;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.85, r * 0.8, r * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.rotate(-0.5 - flap * 0.5);
    const wingGrad = ctx.createRadialGradient(0, 0, 1, r, 0, r * 1.5);
    wingGrad.addColorStop(0, '#d9c2ff');
    wingGrad.addColorStop(1, PALETTE.mothDark);
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.ellipse(r * 0.72, -r * 0.28, r * 0.85, r * 0.44, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(r * 0.6, r * 0.34, r * 0.62, r * 0.34, 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.brassBright;
    ctx.beginPath();
    ctx.arc(r * 0.95, -r * 0.45, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#3d2a63';
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.34, r * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = moth.chasing ? PALETTE.danger : PALETTE.cream;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * r * 0.16, -r * 0.42, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }
  if (moth.chasing) {
    text(ctx, '!', 0, -r * 1.35, { size: Math.max(15, geo.cell * 0.42), align: 'center', colour: PALETTE.danger });
  }
  ctx.restore();
}

function drawGardener(ctx, game, geo) {
  const p = game.player;
  const cx = geo.x + p.x * geo.cell;
  const cy = geo.y + p.y * geo.cell;
  const r = geo.cell * 0.36;
  const bob = p.moving ? Math.abs(Math.sin(game.clock * (p.dashing ? 17 : 12))) * r * 0.16 : Math.sin(game.clock * 2.4) * r * 0.05;
  const blink = game.hurtCooldown > 0 && Math.floor(game.clock * 14) % 2 === 0;
  // Lantern light.
  const lightR = geo.cell * (game.clock < game.lanternUntil ? 3.4 : 2.3);
  const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, lightR);
  halo.addColorStop(0, 'rgba(255, 217, 122, 0.34)');
  halo.addColorStop(1, 'rgba(255, 217, 122, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(cx - lightR, cy - lightR, lightR * 2, lightR * 2);

  ctx.save();
  ctx.translate(cx, cy - bob);
  ctx.globalAlpha = blink ? 0.45 : 1;
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(0, r * 1.05 + bob, r * 0.78, r * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  const cloak = ctx.createLinearGradient(0, -r, 0, r * 1.1);
  cloak.addColorStop(0, '#2e8b74');
  cloak.addColorStop(1, '#14532d');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(-r * 0.72, r * 1.02);
  ctx.quadraticCurveTo(-r * 0.85, -r * 0.25, 0, -r * 0.72);
  ctx.quadraticCurveTo(r * 0.85, -r * 0.25, r * 0.72, r * 1.02);
  ctx.quadraticCurveTo(0, r * 0.78, -r * 0.72, r * 1.02);
  ctx.fill();
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = Math.max(2, r * 0.1);
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.6);
  ctx.lineTo(0, r * 0.85);
  ctx.stroke();
  // Face and brass-rimmed hat.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(0, -r * 0.52, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5b3a1e';
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.78, r * 0.78, r * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a4d24';
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.94, r * 0.46, r * 0.34, 0, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = PALETTE.brassBright;
  ctx.lineWidth = Math.max(2, r * 0.09);
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.8, r * 0.5, r * 0.16, 0, 0, Math.PI);
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * r * 0.16 + p.facing * r * 0.05, -r * 0.5, r * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }
  // Lantern in the leading hand.
  const lx = p.facing * r * 0.95;
  const ly = r * 0.28 + Math.sin(game.clock * 5) * r * 0.06;
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = Math.max(2, r * 0.09);
  ctx.beginPath();
  ctx.moveTo(p.facing * r * 0.5, r * 0.05);
  ctx.lineTo(lx, ly - r * 0.34);
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  roundRect(ctx, lx - r * 0.2, ly - r * 0.3, r * 0.4, r * 0.52, 3);
  ctx.fill();
  ctx.strokeStyle = PALETTE.brass;
  ctx.stroke();
  ctx.restore();
}

function drawFloaters(ctx, game, geo) {
  for (const floater of game.floaters) {
    const x = Math.max(geo.x + 70, Math.min(geo.x + geo.width - 70, geo.x + floater.x * geo.cell));
    const y = Math.max(geo.y + 18, geo.y + floater.y * geo.cell - floater.age * 42);
    ctx.globalAlpha = Math.max(0, 1 - floater.age / 1.6);
    text(ctx, floater.text, x, y, { size: 19, align: 'center', colour: floater.colour });
    ctx.globalAlpha = 1;
  }
}

function drawBoard(ctx, game) {
  panelBox(ctx, BOARD.x - 8, BOARD.y - 8, BOARD.width + 16, BOARD.height + 16, 'rgba(10, 33, 41, 0.9)');
  const geo = boardGeometry(game);
  ctx.save();
  if (game.shake > 0) {
    const mag = game.shake * 14;
    ctx.translate(Math.sin(game.clock * 70) * mag, Math.cos(game.clock * 63) * mag * 0.6);
  }
  drawFloors(ctx, game, geo);
  drawThorns(ctx, game, geo);
  drawChalkAndWaypoint(ctx, game, geo);
  drawPickups(ctx, game, geo);
  drawWalls(ctx, game, geo);
  drawExit(ctx, game, geo);
  drawGates(ctx, game, geo);
  for (const moth of game.moths) drawMoth(ctx, game, geo, moth);
  drawGardener(ctx, game, geo);
  drawFloaters(ctx, game, geo);
  ctx.restore();
  // Message ribbon along the board's foot.
  if (game.messageAge < 6 && game.screen === SCREEN.PLAY) {
    const alpha = game.messageAge > 5 ? 6 - game.messageAge : 1;
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    roundRect(ctx, BOARD.x + 90, BOARD.y + BOARD.height - 44, BOARD.width - 180, 36, 18);
    ctx.fillStyle = 'rgba(7, 24, 31, 0.88)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    text(ctx, game.message, BOARD.x + BOARD.width / 2, BOARD.y + BOARD.height - 26, {
      size: 16, align: 'center', weight: 600,
    });
    ctx.globalAlpha = 1;
  }
}

function drawMinimap(ctx, game, x, y, w) {
  const { maze } = game.wing;
  const cellW = w / maze.cols;
  const cellH = cellW;
  const h = cellH * maze.rows;
  text(ctx, 'MAP FILLS AS YOU GO', x, y - 14, { size: 13, colour: PALETTE.muted, spacing: 2 });
  text(ctx, `${exploredPercent(game)}%`, x + w, y - 14, { size: 17, align: 'right', colour: PALETTE.brassBright });
  roundRect(ctx, x - 5, y - 5, w + 10, h + 10, 10);
  ctx.fillStyle = '#0a2129';
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  for (let cy = 0; cy < maze.rows; cy += 1) {
    for (let cx = 0; cx < maze.cols; cx += 1) {
      const index = cellIndex(maze.cols, cx, cy);
      const px = x + cx * cellW;
      const py = y + cy * cellH;
      if (game.trodden.has(index)) ctx.fillStyle = PALETTE.floorLit;
      else if (game.explored.has(index)) ctx.fillStyle = '#2e7d63';
      else ctx.fillStyle = '#16303a';
      ctx.fillRect(px + 0.5, py + 0.5, cellW - 1, cellH - 1);
      if (game.explored.has(index)) {
        const cell = maze.cells[index];
        ctx.strokeStyle = 'rgba(7, 24, 31, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        if (cell.walls.north) { ctx.moveTo(px, py); ctx.lineTo(px + cellW, py); }
        if (cell.walls.south) { ctx.moveTo(px, py + cellH); ctx.lineTo(px + cellW, py + cellH); }
        if (cell.walls.west) { ctx.moveTo(px, py); ctx.lineTo(px, py + cellH); }
        if (cell.walls.east) { ctx.moveTo(px + cellW, py); ctx.lineTo(px + cellW, py + cellH); }
        ctx.stroke();
      }
    }
  }
  const exit = game.wing.exit;
  if (game.explored.has(cellIndex(maze.cols, exit.x, exit.y)) || game.exitOpen) {
    ctx.fillStyle = PALETTE.exit;
    ctx.fillRect(x + exit.x * cellW + 1, y + exit.y * cellH + 1, cellW - 2, cellH - 2);
    ctx.strokeStyle = PALETTE.cream;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x + exit.x * cellW + 1, y + exit.y * cellH + 1, cellW - 2, cellH - 2);
    if (cellW >= 17) {
      text(ctx, 'EXIT', x + (exit.x + 0.5) * cellW, y + (exit.y + 0.5) * cellH, {
        size: cellW * 0.58, align: 'center', colour: PALETTE.ink,
      });
    }
  }
  for (const seed of game.wing.seeds) {
    if (seed.taken || !game.explored.has(cellIndex(maze.cols, seed.x, seed.y))) continue;
    ctx.fillStyle = PALETTE.seed;
    ctx.beginPath();
    ctx.arc(x + (seed.x + 0.5) * cellW, y + (seed.y + 0.5) * cellH, Math.max(2.4, cellW * 0.3), 0, Math.PI * 2);
    ctx.fill();
  }
  const here = playerCell(game);
  ctx.fillStyle = PALETTE.cream;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x + (game.player.x) * cellW, y + (game.player.y) * cellH, Math.max(3.4, cellW * 0.42), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  void here;
  return h;
}

function drawPanel(ctx, game) {
  panelBox(ctx, PANEL.x, PANEL.y - 8, PANEL.width, PANEL.height + 16, 'rgba(18, 52, 59, 0.92)');
  const x = PANEL.x + 20;
  const w = PANEL.width - 40;
  let y = PANEL.y + 32;
  y += drawMinimap(ctx, game, x, y, w) + 22;

  text(ctx, 'OBJECTIVE', x, y, { size: 13, colour: PALETTE.muted, spacing: 2 });
  y += 22;
  const objective = game.exitOpen
    ? 'Door open — run for EXIT!'
    : `Find ${game.seedsTotal - game.seedsHeld} more sunseed(s) → EXIT`;
  text(ctx, objective, x, y, { size: 16, weight: 700, colour: game.exitOpen ? PALETTE.exit : PALETTE.cream });
  y += 20;
  text(ctx, `Route to door: ${game.wing.solutionLength} cells · wing ${game.wingIndex + 1} of 6`, x, y, {
    size: 13.5, colour: PALETTE.muted, weight: 600,
  });
  y += 30;

  text(ctx, 'TOOLS BURNING', x, y, { size: 13, colour: PALETTE.muted, spacing: 2 });
  y += 22;
  const active = [
    ['lantern', game.lanternUntil],
    ['chalk', game.chalkUntil],
    ['boots', game.bootsUntil],
  ].filter(([, until]) => game.clock < until);
  if (active.length === 0) {
    text(ctx, 'none — grab a glowing tool', x, y, { size: 14.5, colour: PALETTE.muted, weight: 600 });
    y += 24;
  } else {
    for (const [kind, until] of active) {
      text(ctx, `${TOOL_INFO[kind].short} · ${TOOL_INFO[kind].blurb}`, x, y, { size: 14.5, colour: PALETTE.tool, weight: 600 });
      text(ctx, `${Math.ceil(until - game.clock)}s`, x + w, y, { size: 14.5, align: 'right', colour: PALETTE.tool });
      y += 23;
    }
  }
  y += 12;
  text(ctx, 'WARDENS', x, y, { size: 13, colour: PALETTE.muted, spacing: 2 });
  y += 21;
  const hunting = game.moths.filter((m) => m.chasing).length;
  text(ctx, hunting > 0 ? `${hunting} moth warden(s) hunting you!` : `${game.moths.length} moth warden(s) patrolling`, x, y, {
    size: 15, colour: hunting > 0 ? PALETTE.danger : PALETTE.muted, weight: 700,
  });
  y += 30;
  const legend = [
    [PALETTE.seed, 'sunseed — unlocks the door'],
    [PALETTE.exit, 'EXIT — the glass door'],
    [PALETTE.thorn, 'thorn bed — burns 6s'],
    [PALETTE.moth, 'moth warden — steals 8s'],
    [PALETTE.tool, 'tool — lantern / chalk / boots'],
  ];
  for (const [colour, label] of legend) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x + 7, y, 6, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, label, x + 22, y, { size: 13.5, weight: 600 });
    y += 20;
  }
  y += 8;
  text(ctx, 'Arrows / WASD · Shift dash · click to walk', x, y, { size: 13, colour: PALETTE.muted, weight: 600 });
  y += 19;
  text(ctx, 'P pause · H help · M mute · R restart', x, y, { size: 13, colour: PALETTE.muted, weight: 600 });
}

function overlayCard(ctx, title, lines, prompt, accent = PALETTE.brassBright) {
  ctx.fillStyle = 'rgba(5, 17, 22, 0.66)';
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  const w = 760;
  const h = 150 + lines.length * 34;
  const x = (STAGE.width - w) / 2;
  const y = (STAGE.height - h) / 2;
  panelBox(ctx, x, y, w, h, 'rgba(13, 43, 51, 0.97)');
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  text(ctx, title, STAGE.width / 2, y + 52, { size: 44, font: SERIF, align: 'center', colour: accent });
  lines.forEach((line, i) => {
    text(ctx, line, STAGE.width / 2, y + 108 + i * 34, { size: 19, align: 'center', weight: 600 });
  });
  const blink = 0.65 + 0.35 * Math.sin(performance.now() / 280);
  ctx.globalAlpha = blink;
  text(ctx, prompt, STAGE.width / 2, y + h - 34, { size: 19, align: 'center', colour: PALETTE.exit });
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, game) {
  // The live first wing glows behind the title card.
  ctx.fillStyle = 'rgba(5, 17, 22, 0.45)';
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  const w = 860;
  const h = 470;
  const x = (STAGE.width - w) / 2;
  const y = (STAGE.height - h) / 2;
  panelBox(ctx, x, y, w, h, 'rgba(13, 43, 51, 0.96)');
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 16);
  ctx.stroke();
  drawSunseed(ctx, STAGE.width / 2, y + 66, 26, true, game.clock);
  text(ctx, 'THE BRASS CONSERVATORY', STAGE.width / 2, y + 128, { size: 46, font: SERIF, align: 'center', colour: PALETTE.brassBright });
  text(ctx, 'A clockwork greenhouse maze, six wings deep, one night to cross it.', STAGE.width / 2, y + 168, {
    size: 19, align: 'center', colour: PALETTE.muted, weight: 600,
  });
  const rules = [
    '☀  Gather every SUNSEED to unlock the glass EXIT door',
    '🗺  Your MAP fills gold as you explore — dead ends hide the best seeds',
    '🦋  Moth wardens steal 8 seconds · thorn beds burn 6 · gear gates swing shut',
    '⏱  Every wing is timed and step-counted — a wrong turn costs dawn',
  ];
  rules.forEach((line, i) => {
    text(ctx, line, STAGE.width / 2, y + 222 + i * 36, { size: 18.5, align: 'center', weight: 600 });
  });
  text(ctx, 'Arrows / WASD or click a cell · Shift to dash · P pause · H help', STAGE.width / 2, y + 382, {
    size: 16, align: 'center', colour: PALETTE.muted, weight: 600,
  });
  const blink = 0.65 + 0.35 * Math.sin(game.clock * 3.4);
  ctx.globalAlpha = blink;
  text(ctx, 'Press ENTER or click to begin Wing 1', STAGE.width / 2, y + 428, { size: 22, align: 'center', colour: PALETTE.exit });
  ctx.globalAlpha = 1;
}

function drawHelp(ctx) {
  overlayCard(ctx, 'How to cross the conservatory', [
    'Move: Arrow keys / WASD · Dash: Shift · Click any cell to walk there',
    'Touch: drag on the maze to steer · Pause: P · Mute: M · Restart wing: R',
    'Sunseeds unlock EXIT. Tools: lantern widens the map, chalk draws',
    'the route, spring boots speed you up, a dawn heart adds 20 seconds.',
    'Moth wardens chase within 7 cells and steal 8s. Thorns burn 6s.',
    'Gear gates shut on a rhythm — watch the brass bar, then slip through.',
    'Score: seeds 150 · tools 40 · wing 500 + 6 per second left − steps.',
  ], 'Press H or Esc to return', PALETTE.tool);
}

export function drawGame(ctx, game) {
  drawBackdrop(ctx, game);
  drawHeader(ctx, game);
  drawBoard(ctx, game);
  drawPanel(ctx, game);
  if (game.screen === SCREEN.TITLE) drawTitle(ctx, game);
  else if (game.screen === SCREEN.CLEAR) {
    overlayCard(ctx, `${game.spec.name} crossed!`, [
      `Wing bonus +${game.wingScore} · ${formatTime(game.timeLeft)} of dawn to spare`,
      `${game.steps} steps · map ${exploredPercent(game)}% filled · score ${game.score}`,
      `Next: Wing ${game.wingIndex + 2} — ${'a harder hedge awaits'}`,
    ], 'Press ENTER for the next wing', PALETTE.exit);
  } else if (game.screen === SCREEN.OVER) {
    overlayCard(ctx, 'Dawn caught you', [
      `The conservatory locks its glass doors at sunrise.`,
      `Reached Wing ${game.wingIndex + 1} · ${game.seedsHeld}/${game.seedsTotal} sunseeds · score ${game.score}`,
      `Best score this visit: ${game.bestScore}`,
    ], 'Press ENTER to try the night again', PALETTE.danger);
  } else if (game.screen === SCREEN.DAWN) {
    overlayCard(ctx, '☀  You crossed before dawn  ☀', [
      'All six wings, every sunseed, the whole map gold.',
      `Final score ${game.score} · ${game.totalSteps} steps · ${formatTime(game.totalElapsed)} in the hedges`,
      `Best score this visit: ${game.bestScore}`,
    ], 'Press ENTER to run the night again', PALETTE.exit);
  }
  if (game.paused && game.screen === SCREEN.PLAY) {
    overlayCard(ctx, 'Paused', ['The gears hold their breath.'], 'Press P to resume');
  }
  if (game.help) drawHelp(ctx);
}
