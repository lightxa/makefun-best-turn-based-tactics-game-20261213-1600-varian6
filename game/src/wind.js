// wind.js — the forecast gust: who it shoves, who shelters, who crashes.
import { WINDS, COLS, ROWS } from './rooftops.js';

export function windFor(roof, round) {
  const key = roof.windCycle[(round - 1) % roof.windCycle.length];
  return { key, ...WINDS[key] };
}

export function nextWindFor(roof, round) {
  const key = roof.windCycle[round % roof.windCycle.length];
  return { key, ...WINDS[key] };
}

export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

// A chimney on the windward side shelters the tile in its lee.
export function sheltered(grid, x, y, wind) {
  const wx = x - wind.dx, wy = y - wind.dy;
  return inBounds(wx, wy) && grid[wy][wx] === 'C';
}

// What the gust would do to a unit standing at (x, y): 'stay' | 'slide' | 'crash'.
// Occupied destination tiles block the slide (units brace against each other).
export function gustOutcome(grid, units, unit, wind) {
  if (unit.anchored) return { kind: 'stay', why: 'anchored' };
  if (sheltered(grid, unit.x, unit.y, wind)) return { kind: 'stay', why: 'chimney lee' };
  const nx = unit.x + wind.dx, ny = unit.y + wind.dy;
  if (!inBounds(nx, ny)) return { kind: 'crash', why: 'blown off the roof edge', x: unit.x, y: unit.y };
  const tile = grid[ny][nx];
  if (tile === '#') return { kind: 'crash', why: 'shoved over the gap', x: unit.x, y: unit.y };
  if (tile === 'C') return { kind: 'crash', why: 'slammed into a chimney', x: unit.x, y: unit.y };
  if (units.some((u) => u.alive && u !== unit && u.x === nx && u.y === ny)) {
    return { kind: 'stay', why: 'braced by a neighbor' };
  }
  return { kind: 'slide', x: nx, y: ny };
}

// Push a unit `steps` tiles along (dx, dy). Returns events for the log/animation:
// each step is a slide, or a crash (2 dmg, stop) into chimney/gap/edge/neighbor.
export function pushUnit(grid, units, unit, dx, dy, steps) {
  const events = [];
  for (let i = 0; i < steps; i++) {
    const nx = unit.x + dx, ny = unit.y + dy;
    if (!inBounds(nx, ny) || grid[ny][nx] === '#' || grid[ny][nx] === 'C' ||
        units.some((u) => u.alive && u !== unit && u.x === nx && u.y === ny)) {
      events.push({ kind: 'crash', unit, dmg: 2 });
      break;
    }
    unit.x = nx; unit.y = ny;
    events.push({ kind: 'slide', unit, x: nx, y: ny });
  }
  return events;
}
