// render.js — canvas painting: terracotta roofs, chimneys, laundry, kites on strings.
import { COLS, ROWS } from './rooftops.js';

export const TILE = 80;
const px = (x) => x * TILE;
const py = (y) => y * TILE;

// Deterministic per-tile variation so the roof never shimmers between frames.
const hash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;

function drawTile(ctx, grid, x, y, time) {
  const t = grid[y][x], X = px(x), Y = py(y), h = hash(x, y);
  if (t === '#') {
    ctx.fillStyle = '#1d1433'; ctx.fillRect(X, Y, TILE, TILE);
    ctx.fillStyle = '#ffd166';
    for (let i = 0; i < 5; i++) {
      const lx = X + 8 + ((h >> (i * 5)) % 62), ly = Y + 10 + ((h >> (i * 3 + 2)) % 56);
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(time / 700 + i + x);
      ctx.fillRect(lx, ly, 3, 4);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#0f0a22'; ctx.strokeRect(X + 0.5, Y + 0.5, TILE - 1, TILE - 1);
    return;
  }
  // Roofing bands: each building (3-col groups) gets its own clay tint.
  const bands = ['#a85a4e', '#96505c', '#b0684a', '#8a4f5e'];
  ctx.fillStyle = bands[Math.floor(x / 3) % bands.length];
  ctx.fillRect(X, Y, TILE, TILE);
  ctx.fillStyle = (x + y) % 2 ? 'rgba(255,220,180,0.07)' : 'rgba(40,10,30,0.08)';
  ctx.fillRect(X, Y, TILE, TILE);
  // Tile rows.
  ctx.strokeStyle = 'rgba(60,20,30,0.35)'; ctx.lineWidth = 1.4;
  for (let r = 1; r < 4; r++) {
    ctx.beginPath(); ctx.moveTo(X + 3, Y + r * 20); ctx.lineTo(X + TILE - 3, Y + r * 20); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,230,200,0.16)';
  for (let c = 1; c < 4; c++) {
    ctx.beginPath(); ctx.moveTo(X + c * 20 + (y % 2 ? 8 : -2), Y + 3); ctx.lineTo(X + c * 20 + (y % 2 ? 8 : -2), Y + TILE - 3); ctx.stroke();
  }
  if (t === 'R') {
    ctx.fillStyle = '#c98a4a'; ctx.fillRect(X + 6, Y + 30, TILE - 12, 20);
    ctx.fillStyle = '#ffd166'; ctx.fillRect(X + 6, Y + 30, TILE - 12, 5);
    ctx.strokeStyle = '#7c4a24'; ctx.strokeRect(X + 6.5, Y + 30.5, TILE - 13, 19);
  }
  if (t === 'V') {
    ctx.fillStyle = '#3d7a76'; ctx.beginPath(); ctx.arc(X + 40, Y + 42, 21, 0, 7); ctx.fill();
    ctx.strokeStyle = '#aef2e2'; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const a = time / 420 + i * 2.1;
      ctx.beginPath(); ctx.arc(X + 40, Y + 42, 7 + i * 6, a, a + 2.4); ctx.stroke();
    }
    ctx.lineWidth = 1;
  }
  if (t === 'L') {
    ctx.strokeStyle = '#fff3dd'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(X + 4, Y + 16); ctx.quadraticCurveTo(X + 40, Y + 26, X + TILE - 4, Y + 14); ctx.stroke();
    const sheets = ['#f4a7c3', '#aee7ff', '#fff3dd'];
    sheets.forEach((c, i) => {
      const sx = X + 10 + i * 22, sway = Math.sin(time / 600 + x + i) * 2.5;
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(sx, Y + 17); ctx.lineTo(sx + 18, Y + 16);
      ctx.lineTo(sx + 17 + sway, Y + 44); ctx.lineTo(sx + 1 + sway, Y + 45);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(90,40,60,0.4)'; ctx.lineWidth = 1; ctx.stroke();
    });
    ctx.lineWidth = 1;
  }
  if (t === 'C') {
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(X + 18, Y + 58, 48, 12);
    ctx.fillStyle = '#8a5a63'; ctx.fillRect(X + 18, Y + 14, 44, 48);
    ctx.fillStyle = '#a06a72'; ctx.fillRect(X + 14, Y + 8, 52, 12);
    ctx.fillStyle = '#2c1a24'; ctx.fillRect(X + 26, Y + 11, 28, 7);
    ctx.strokeStyle = 'rgba(50,20,30,0.55)';
    for (let r = 0; r < 4; r++) { ctx.beginPath(); ctx.moveTo(X + 18, Y + 26 + r * 10); ctx.lineTo(X + 62, Y + 26 + r * 10); ctx.stroke(); }
    // Drifting smoke, blown downwind.
    ctx.fillStyle = 'rgba(240,235,255,0.5)';
    for (let i = 0; i < 3; i++) {
      const ph = ((time / 1600) + i / 3 + (h % 10) / 10) % 1;
      ctx.globalAlpha = 0.55 * (1 - ph);
      ctx.beginPath();
      ctx.arc(X + 40 + ph * 26, Y + 6 - ph * 30, 5 + ph * 9, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = 'rgba(43,24,48,0.5)';
  ctx.strokeRect(X + 0.5, Y + 0.5, TILE - 1, TILE - 1);
}

function drawKite(ctx, unit, cx, cy, wind, time) {
  const sway = Math.sin(time / 520 + unit.id * 1.7) * 5;
  const kx = cx + wind.dx * 17 + sway, ky = cy - 58 + Math.cos(time / 640 + unit.id) * 3.5;
  ctx.strokeStyle = 'rgba(255,243,221,0.85)'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(cx + 8, cy - 16);
  ctx.quadraticCurveTo(cx + wind.dx * 8, cy - 38, kx, ky + 13); ctx.stroke();
  // Diamond kite with cross spars and a tail of bows.
  const s = unit.cls === 'grand' ? 1.65 : 1;
  ctx.save(); ctx.translate(kx, ky); ctx.rotate(wind.dx * 0.16 + sway * 0.012); ctx.scale(s, s);
  ctx.fillStyle = unit.color;
  ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(12, 0); ctx.lineTo(0, 18); ctx.lineTo(-12, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = unit.dark;
  ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(12, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(40,18,40,0.65)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(0, 18); ctx.moveTo(-12, 0); ctx.lineTo(12, 0); ctx.stroke();
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, 7); ctx.fill();
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i % 2 ? '#ffd166' : unit.color;
    const ty = 22 + i * 8, tx = Math.sin(time / 380 + i * 1.4 + unit.id) * 3;
    ctx.beginPath(); ctx.moveTo(tx - 5, ty); ctx.lineTo(tx + 5, ty); ctx.lineTo(tx, ty + 6); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawUnit(ctx, unit, state) {
  const cx = px(unit.x) + TILE / 2, cy = py(unit.y) + TILE / 2 + 12;
  const bob = unit.alive ? Math.sin(state.time / 480 + unit.id * 2.2) * 1.6 : 0;
  ctx.fillStyle = 'rgba(20,8,24,0.4)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 20, 19, 6.5, 0, 0, 7); ctx.fill();
  if (!unit.alive) {
    ctx.save(); ctx.translate(cx, cy + 12); ctx.rotate(1.35); ctx.globalAlpha = 0.55;
    ctx.fillStyle = unit.dark; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(12, 16); ctx.lineTo(-12, 16); ctx.closePath(); ctx.fill();
    ctx.restore(); ctx.globalAlpha = 1;
    return;
  }
  if (state.active === unit) {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(cx, cy + 19, 25 + Math.sin(state.time / 220) * 2.5, 9, 0, 0, 7); ctx.stroke();
    ctx.lineWidth = 1;
  }
  drawKite(ctx, unit, cx, cy + bob, state.wind, state.time);
  // Cloak body, distinct per class by silhouette.
  ctx.fillStyle = unit.dark;
  ctx.beginPath();
  if (unit.cls === 'brute' || unit.cls === 'tosser') {
    ctx.moveTo(cx - 17, cy + 20); ctx.quadraticCurveTo(cx - 19, cy - 12, cx, cy - 15);
    ctx.quadraticCurveTo(cx + 19, cy - 12, cx + 17, cy + 20); ctx.closePath();
  } else if (unit.cls === 'caller' || unit.cls === 'grand') {
    ctx.moveTo(cx - 10, cy + 20); ctx.lineTo(cx - 4, cy - 20); ctx.lineTo(cx + 5, cy - 20); ctx.lineTo(cx + 11, cy + 20); ctx.closePath();
  } else {
    ctx.moveTo(cx - 13, cy + 20); ctx.quadraticCurveTo(cx - 8, cy - 14, cx + 2, cy - 16);
    ctx.quadraticCurveTo(cx + 14, cy - 8, cx + 13, cy + 20); ctx.closePath();
  }
  ctx.fill();
  ctx.fillStyle = unit.color;
  ctx.beginPath(); ctx.moveTo(cx - 13, cy + 20); ctx.lineTo(cx + 13, cy + 20); ctx.lineTo(cx + 9, cy + 11); ctx.lineTo(cx - 9, cy + 11); ctx.closePath(); ctx.fill();
  // Head + class prop.
  ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(cx, cy - 19 + bob * 0.4, 8.5, 0, 7); ctx.fill();
  ctx.fillStyle = unit.color;
  if (unit.cls === 'caller' || unit.cls === 'grand') { // tall pointed hat
    ctx.beginPath(); ctx.moveTo(cx - 9, cy - 24); ctx.lineTo(cx + 3, cy - 46); ctx.lineTo(cx + 9, cy - 24); ctx.closePath(); ctx.fill();
  } else if (unit.cls === 'archer' || unit.cls === 'rival' || unit.cls === 'wasp') { // hood + bow
    ctx.beginPath(); ctx.arc(cx, cy - 21, 10, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#5b3a24'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx + 15, cy - 4, 15, -1.25, 1.25); ctx.stroke(); ctx.lineWidth = 1;
    ctx.fillStyle = '#ffb36b'; ctx.beginPath(); ctx.arc(cx + 15, cy - 4, 4.5, 0, 7); ctx.fill();
  } else if (unit.cls === 'tosser' || unit.cls === 'brute') { // cap + tile sack
    ctx.fillRect(cx - 9, cy - 28, 18, 6);
    ctx.fillStyle = '#c98a4a'; ctx.fillRect(cx + 10, cy + 2, 13, 11);
    ctx.strokeStyle = '#7c4a24'; ctx.strokeRect(cx + 10.5, cy + 2.5, 12, 10);
  } else { // runner / soot: headband + string spool
    ctx.fillRect(cx - 9, cy - 26, 18, 5);
    ctx.strokeStyle = '#fff3dd'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx + 14, cy + 2, 6, 0, 7); ctx.stroke(); ctx.lineWidth = 1;
  }
  // Side ring + HP bar + name.
  ctx.strokeStyle = unit.side === 'hero' ? '#7ee08a' : '#ff7a6b'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(cx, cy + 19, 20, 7.5, 0, 0, 7); ctx.stroke(); ctx.lineWidth = 1;
  const w = 46, frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(15,8,26,0.82)'; ctx.fillRect(cx - w / 2, cy + 27, w, 7);
  ctx.fillStyle = unit.side === 'hero' ? '#7ee08a' : '#ff7a6b';
  ctx.fillRect(cx - w / 2 + 1, cy + 28, (w - 2) * frac, 5);
  ctx.font = 'bold 11px Georgia'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(20,8,24,0.75)';
  const label = unit.name + (unit.anchored ? ' ⚓' : '');
  ctx.fillText(label, cx + 1, cy + 46);
  ctx.fillStyle = '#fff3dd'; ctx.fillText(label, cx, cy + 45);
  if (unit.done && state.active !== unit) {
    ctx.fillStyle = 'rgba(30,18,54,0.34)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 4, 24, 30, 0, 0, 7); ctx.fill();
  }
}

export function drawBoard(ctx, state) {
  ctx.clearRect(0, 0, COLS * TILE, ROWS * TILE);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, state.grid, x, y, state.time);
  // Wind streaks drifting downwind across the whole roof.
  ctx.strokeStyle = 'rgba(174,231,255,0.4)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const span = COLS * TILE + 160;
    let sx = ((i * 173 + state.time * 0.14 * (state.wind.dx || 0.6)) % span + span) % span - 80;
    let sy = (i * 97) % (ROWS * TILE);
    if (state.wind.dy) { sy = ((i * 131 + state.time * 0.14 * state.wind.dy) % (ROWS * TILE + 120) + ROWS * TILE + 120) % (ROWS * TILE + 120) - 60; sx = (i * 173) % (COLS * TILE); }
    ctx.beginPath(); ctx.moveTo(sx, sy);
    ctx.lineTo(sx + state.wind.dx * 34, sy + state.wind.dy * 34); ctx.stroke();
  }
  ctx.lineCap = 'butt'; ctx.lineWidth = 1;
  // Move tiles.
  if (state.moveTiles) {
    for (const k of state.moveTiles.keys()) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillStyle = 'rgba(110,200,255,0.34)'; ctx.fillRect(px(x) + 3, py(y) + 3, TILE - 6, TILE - 6);
      ctx.fillStyle = 'rgba(220,245,255,0.9)';
      ctx.beginPath(); ctx.arc(px(x) + 40, py(y) + 40, 5, 0, 7); ctx.fill();
    }
  }
  // Ability target tiles.
  if (state.targetTiles) {
    for (const [x, y] of state.targetTiles) {
      ctx.fillStyle = 'rgba(255,90,80,0.3)'; ctx.fillRect(px(x) + 3, py(y) + 3, TILE - 6, TILE - 6);
      ctx.strokeStyle = '#ff7a6b'; ctx.lineWidth = 3;
      ctx.strokeRect(px(x) + 5, py(y) + 5, TILE - 10, TILE - 10); ctx.lineWidth = 1;
    }
  }
  // Hover aim arc.
  if (state.aimFrom && state.hover) {
    ctx.strokeStyle = 'rgba(255,209,102,0.9)'; ctx.lineWidth = 2.4; ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(px(state.aimFrom.x) + 40, py(state.aimFrom.y) + 26);
    ctx.quadraticCurveTo(
      (px(state.aimFrom.x) + px(state.hover.x)) / 2 + 40,
      Math.min(py(state.aimFrom.y), py(state.hover.y)) - 26,
      px(state.hover.x) + 40, py(state.hover.y) + 30);
    ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
  }
  // Cursor.
  if (state.cursor) {
    const X = px(state.cursor.x), Y = py(state.cursor.y);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    for (const [cx, cy, sx, sy] of [[X + 4, Y + 4, 1, 1], [X + TILE - 4, Y + 4, -1, 1], [X + 4, Y + TILE - 4, 1, -1], [X + TILE - 4, Y + TILE - 4, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(cx + sx * 15, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy * 15); ctx.stroke();
    }
    ctx.lineWidth = 1;
  }
  // Units back-to-front so kites overlap naturally.
  const sorted = [...state.units].sort((a, b) => a.y - b.y);
  for (const u of sorted) drawUnit(ctx, u, state);
  // Projectiles and floating text.
  for (const e of state.effects) {
    if (e.kind === 'proj') {
      const t = Math.min(1, (state.time - e.born) / e.dur);
      const x = e.x0 + (e.x1 - e.x0) * t, y = e.y0 + (e.y1 - e.y0) * t - Math.sin(t * Math.PI) * 46;
      ctx.fillStyle = e.color; ctx.shadowColor = e.color; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.arc(x, y, e.r || 7, 0, 7); ctx.fill();
      ctx.shadowBlur = 0;
    } else if (e.kind === 'text') {
      const t = (state.time - e.born) / 1300;
      if (t > 1) continue;
      ctx.font = 'bold 21px Georgia'; ctx.textAlign = 'center';
      ctx.globalAlpha = 1 - t * t;
      ctx.fillStyle = '#2c1430'; ctx.fillText(e.text, e.x + 1.5, e.y - t * 44 + 1.5);
      ctx.fillStyle = e.color; ctx.fillText(e.text, e.x, e.y - t * 44);
      ctx.globalAlpha = 1;
    } else if (e.kind === 'ring') {
      const t = (state.time - e.born) / 620;
      if (t > 1) continue;
      ctx.strokeStyle = e.color; ctx.globalAlpha = 1 - t; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(e.x, e.y, 12 + t * 44, 6 + t * 20, 0, 0, 7); ctx.stroke();
      ctx.globalAlpha = 1; ctx.lineWidth = 1;
    }
  }
}
