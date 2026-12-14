// main.js — Galebound Kites: initiative turns, lantern volleys, and the round-end gust.
// Three rooftops, four hero classes, six raider kinds, one forecast you must plan around.
import { COLS, ROWS, CLASSES, HEROES, ROOFTOPS } from './rooftops.js';
import { windFor, nextWindFor, gustOutcome, pushUnit } from './wind.js';
import { reachable, targetsInRange, previewAttack, planEnemyTurn, tileAt, unitAt, dist } from './tactics.js';
import { drawBoard, TILE } from './render.js';
import { sfx, toggleMute } from './audio.js';

const $ = (id) => document.getElementById(id);
const canvas = $('board'), ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

// Seeded RNG so a shared ?seed= link replays the same duel.
let seed = (parseInt(params.get('seed') || '7', 10) >>> 0) || 7;
const rng = () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const S = {
  roofIdx: 0, roof: null, grid: [], units: [], queue: [], active: null,
  round: 1, wind: null, phase: 'cover', armed: null, moveTiles: null,
  targetTiles: null, cursor: { x: 1, y: 6 }, hover: null, aimFrom: null,
  effects: [], log: [], time: 0, heroHp: null, busy: false,
};

function makeUnit(cls, name, side, x, y, id) {
  const c = CLASSES[cls];
  return {
    id, cls, name, side, x, y, hp: c.hp, maxHp: c.hp, move: c.move, spd: c.spd,
    color: c.color, dark: c.dark, abilities: c.abilities, cooldowns: {},
    alive: true, done: false, anchored: false, moveLeft: c.move, actionUsed: false,
  };
}

function setupRoof(idx, keepHp) {
  S.roofIdx = idx;
  S.roof = ROOFTOPS[idx];
  S.grid = S.roof.grid.map((r) => r.split(''));
  S.units = [];
  let id = 0;
  HEROES.forEach((h, i) => {
    const u = makeUnit(h.cls, h.name, 'hero', S.roof.heroes[i][0], S.roof.heroes[i][1], id++);
    if (keepHp && S.heroHp) u.hp = Math.min(u.maxHp, Math.max(4, S.heroHp[i] + 6)); // a breather between roofs
    S.units.push(u);
  });
  for (const f of S.roof.foes) S.units.push(makeUnit(f.cls, f.name, 'foe', f.at[0], f.at[1], id++));
  S.round = 1;
  S.effects = [];
  startRound(true);
  $('mapName').textContent = S.roof.name;
  $('objective').textContent = S.roof.objective;
  log(`— ${S.roof.name} —`);
}

function startRound(first = false) {
  if (!first) S.round++;
  S.wind = windFor(S.roof, S.round);
  for (const u of S.units) { u.done = false; }
  S.queue = S.units.filter((u) => u.alive)
    .sort((a, b) => b.spd - a.spd || (a.side === b.side ? a.id - b.id : a.side === 'hero' ? -1 : 1));
  updateWindBox();
  log(`Round ${S.round}: ${S.wind.name} ${S.wind.arrow} at round's end.`);
  nextActivation();
}

function updateWindBox() {
  $('windArrow').textContent = S.wind.arrow;
  $('windName').textContent = S.wind.name;
  const n = nextWindFor(S.roof, S.round);
  $('windNext').textContent = `next round: ${n.name} ${n.arrow}`;
}

function nextActivation() {
  if (checkEnd()) return;
  S.active = null; S.moveTiles = null; S.targetTiles = null; S.armed = null; S.aimFrom = null;
  while (S.queue.length && !S.queue[0].alive) S.queue.shift();
  if (!S.queue.length) { windPhase(); return; }
  const u = S.queue.shift();
  S.active = u;
  u.anchored = false;
  u.actionUsed = false;
  u.moveLeft = u.move + (tileAt(S.grid, u.x, u.y) === 'V' ? 2 : 0);
  for (const k of Object.keys(u.cooldowns)) if (u.cooldowns[k] > 0) u.cooldowns[k]--;
  S.cursor = { x: u.x, y: u.y };
  refreshOverlays();
  updateHud();
  if (u.side === 'foe' && S.phase === 'play') {
    S.busy = true;
    banner(`${u.name} · ${CLASSES[u.cls].label}`);
    setTimeout(() => enemyAct(u), 620);
  } else if (u.side === 'hero') {
    sfx.turn();
    banner(`${u.name} — your move`);
    setTimeout(() => { if (S.phase === 'play') hideBanner(); }, 900);
  }
}

function refreshOverlays() {
  const u = S.active;
  if (!u || u.side !== 'hero' || S.phase !== 'play') { S.moveTiles = null; S.targetTiles = null; return; }
  S.moveTiles = u.moveLeft > 0 ? reachable(S.grid, S.units, u, u.moveLeft) : new Map();
  if (!S.armed || u.actionUsed) { S.targetTiles = null; S.aimFrom = null; return; }
  S.targetTiles = targetsInRange(S.grid, S.units, u, S.armed).map((t) => [t.x, t.y]);
  S.aimFrom = u;
}

function endActivation() {
  if (!S.active) return;
  S.active.done = true;
  S.busy = false;
  hideBanner();
  nextActivation();
}

function windPhase() {
  S.phase = 'wind';
  S.active = null; S.moveTiles = null; S.targetTiles = null;
  banner(`💨 ${S.wind.name} ${S.wind.arrow} — the gust takes the roof!`);
  sfx.gust();
  // Downwind units slide first so chains of duelists shuffle instead of stacking.
  const order = S.units.filter((u) => u.alive).sort((a, b) =>
    (b.x * S.wind.dx + b.y * S.wind.dy) - (a.x * S.wind.dx + a.y * S.wind.dy));
  let delay = 350;
  for (const u of order) {
    const out = gustOutcome(S.grid, S.units, u, S.wind);
    setTimeout(() => {
      if (out.kind === 'slide') {
        u.x = out.x; u.y = out.y;
        fxText(u, 'SHOVED ' + S.wind.arrow, '#aee7ff');
        log(`${u.name} is shoved ${S.wind.arrow} by the gust.`);
      } else if (out.kind === 'crash') {
        hurt(u, 2, 'gust crash');
        fxText(u, 'CRASH −2', '#ff9d7a');
        sfx.crash();
        log(`${u.name} ${out.why}: 2 crash damage.`);
      } else if (out.why !== 'braced by a neighbor') {
        fxText(u, out.why === 'anchored' ? '⚓ HELD' : 'SHELTERED', '#c6f27e');
      }
      updateHud();
    }, delay);
    delay += 300;
  }
  setTimeout(() => {
    hideBanner();
    if (checkEnd()) return;
    S.phase = 'play';
    startRound();
    updateHud();
  }, delay + 500);
}

function fxText(u, text, color) {
  S.effects.push({ kind: 'text', text, color, x: u.x * TILE + 40, y: u.y * TILE + 8, born: S.time });
}
function fxRing(u, color) {
  S.effects.push({ kind: 'ring', color, x: u.x * TILE + 40, y: u.y * TILE + 58, born: S.time });
}
function fxProj(from, to, color, r) {
  S.effects.push({
    kind: 'proj', color, r, born: S.time, dur: 340,
    x0: from.x * TILE + 40, y0: from.y * TILE + 30,
    x1: to.x * TILE + 40, y1: to.y * TILE + 34,
  });
}

function hurt(u, dmg, why) {
  if (!u.alive) return;
  u.hp -= dmg;
  if (u.hp <= 0) {
    u.hp = 0; u.alive = false; u.anchored = false;
    fxText(u, 'KITE DOWN', '#ffd166');
    fxRing(u, '#ffd166');
    sfx.down();
    log(`${u.name}'s kite spirals into the street. (${why})`);
  }
}

function resolveAttack(unit, ab, target) {
  unit.actionUsed = true;
  if (ab.cd) unit.cooldowns[ab.id] = ab.cd + 1;
  if (ab.id === 'cut' || ab.id === 'shove') sfx.cut();
  else if (ab.id === 'gust') sfx.gust();
  else if (ab.id === 'lob' || ab.id === 'scatter' || ab.id === 'volley') sfx.lob();
  else sfx.shot();
  fxProj(unit, target, unit.side === 'hero' ? '#ffd166' : '#c9a7ff', ab.splash ? 10 : 7);

  const victims = [target];
  if (ab.splash) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const v = unitAt(S.units, target.x + dx, target.y + dy);
      if (v && v !== unit) victims.push(v);
    }
  }
  if (ab.around) {
    victims.length = 0;
    for (const v of S.units) if (v.alive && v.side !== unit.side && dist(unit, v) === 1) victims.push(v);
  }

  for (const v of victims) {
    const p = previewAttack(S.grid, S.units, unit, ab, v, S.wind);
    const roll = Math.floor(rng() * 100) + 1;
    if (roll <= p.hit) {
      hurt(v, p.dmg, ab.name);
      fxText(v, `−${p.dmg}`, v.side === 'hero' ? '#ff9d7a' : '#ffe27a');
      sfx.hit();
      log(`${unit.name} · ${ab.name} hits ${v.name} for ${p.dmg} (rolled ${roll} vs ${p.hit}%).`);
      if (v.alive && (ab.push || ab.gustPush)) {
        const dx = ab.gustPush ? S.wind.dx : Math.sign(v.x - unit.x);
        const dy = ab.gustPush ? S.wind.dy : Math.sign(v.y - unit.y);
        const steps = ab.gustPush || ab.push;
        for (const ev of pushUnit(S.grid, S.units, v, dx, dy, steps)) {
          if (ev.kind === 'crash') { hurt(v, ev.dmg, 'crash'); fxText(v, 'CRASH −2', '#ff9d7a'); sfx.crash(); log(`${v.name} crashes: +2.`); }
          else fxText(v, 'SHOVED', '#aee7ff');
        }
      }
    } else {
      fxText(v, 'MISS', '#d8f4ff');
      sfx.miss();
      const why = p.reasons.length ? ` — ${p.reasons.join(', ')}` : '';
      log(`${unit.name} · ${ab.name} misses ${v.name} (rolled ${roll} vs ${p.hit}%${why}).`);
    }
  }
  refreshOverlays();
  updateHud();
  if (!checkEnd() && unit.side === 'hero') {
    // A hero who has acted and cannot move is done; otherwise let them reposition.
    if (unit.moveLeft <= 0) setTimeout(endActivation, 650);
  }
}

function enemyAct(u) {
  if (!u.alive || S.phase !== 'play') { endActivation(); return; }
  const plan = planEnemyTurn(S.grid, S.units, u, S.wind);
  if (plan && (plan.moveTo.x !== u.x || plan.moveTo.y !== u.y)) {
    const tiles = reachable(S.grid, S.units, u, u.moveLeft);
    const cost = tiles.get(plan.moveTo.x + ',' + plan.moveTo.y) ?? 0;
    u.x = plan.moveTo.x; u.y = plan.moveTo.y; u.moveLeft -= cost;
    sfx.move();
    log(`${u.name} crosses the tiles to ${'ABCDEFGHIJ'[u.x]}${u.y + 1}.`);
    updateHud();
  }
  setTimeout(() => {
    if (plan && plan.ability && plan.target && plan.target.alive) {
      resolveAttack(u, plan.ability, plan.target);
    } else if (u.hp <= 6 && rng() < 0.6) {
      u.anchored = true; u.actionUsed = true;
      fxText(u, '⚓ ANCHORED', '#c6f27e');
      log(`${u.name} anchors against the coming gust.`);
    }
    updateHud();
    setTimeout(() => { if (S.phase === 'play') endActivation(); }, 720);
  }, 480);
}

function checkEnd() {
  const heroes = S.units.filter((u) => u.side === 'hero' && u.alive);
  const foes = S.units.filter((u) => u.side === 'foe' && u.alive);
  if (heroes.length && foes.length) return false;
  if (!foes.length) {
    S.heroHp = S.units.filter((u) => u.side === 'hero').map((u) => u.hp);
    S.phase = 'over';
    sfx.win();
    if (S.roofIdx < ROOFTOPS.length - 1) {
      showOverlay('ROOF TAKEN!',
        `${S.roof.name.split('·')[1].trim()} is yours, lanterns relit. The raiders retreat one roof up — ` +
        `your duelists catch their breath (+6 HP) and climb after them.`,
        'Climb to the next roof', () => { hideOverlay(); S.phase = 'play'; setupRoof(S.roofIdx + 1, true); updateHud(); });
    } else {
      showOverlay('FESTIVAL SAVED! 🏮',
        `The Grand Kite folds over the ridge and the whole street below cheers. ` +
        `Pip, Sora, Bram and Wren hold all three rooftops in ${S.round} rounds of the final duel. ` +
        `The lanterns rise on the evening wind — nobody anchors tonight.`,
        'Fly it again', () => { hideOverlay(); S.heroHp = null; S.phase = 'play'; setupRoof(0, false); updateHud(); });
    }
  } else {
    S.phase = 'over';
    sfx.lose();
    showOverlay('KITES DOWN',
      'The last lantern gutters out and the raiders keep the roof. Anchor before the gust, ' +
      'shelter behind chimneys, and shove them toward the gaps instead.',
      'Retry this roof', () => { hideOverlay(); S.phase = 'play'; setupRoof(S.roofIdx, true); updateHud(); });
  }
  updateHud();
  return true;
}

// ---------- HUD ----------
function log(msg) {
  S.log.unshift(msg);
  S.log = S.log.slice(0, 7);
  $('log').innerHTML = S.log.map((m) => `<div>${m}</div>`).join('');
}
function banner(text) { const b = $('banner'); b.textContent = text; b.style.display = 'block'; }
function hideBanner() { $('banner').style.display = 'none'; }
function showOverlay(title, text, btn, onClick) {
  $('ovTitle').textContent = title;
  $('ovText').textContent = text;
  const b = $('ovBtn');
  b.textContent = btn;
  b.onclick = () => { sfx.select(); onClick(); };
  $('overlay').style.display = 'flex';
}
function hideOverlay() { $('overlay').style.display = 'none'; }

function unitCard(u) {
  const c = CLASSES[u.cls];
  return `<div class="name">${c.glyph} ${u.name}</div><div class="cls">${c.label}${u.side === 'foe' ? ' · raider' : ''}</div>
    <div class="bar ${u.side === 'foe' ? 'foe' : ''}"><i style="width:${Math.max(0, u.hp / u.maxHp * 100)}%"></i></div>
    <div class="stats">HP ${u.hp}/${u.maxHp} · Move ${u.side === 'hero' && S.active === u ? u.moveLeft + '/' : ''}${u.move} · Speed ${u.spd}` +
    `${u.anchored ? ' · ⚓ anchored' : ''}<br>${c.blurb}</div>`;
}

function updateHud() {
  // Initiative chips: queue order with the active duelist lit.
  const order = [...S.units].filter((u) => u.alive || u === S.active)
    .sort((a, b) => b.spd - a.spd || (a.side === b.side ? a.id - b.id : a.side === 'hero' ? -1 : 1));
  $('initiative').innerHTML = '<span class="lbl">TURN ORDER</span>' + order.map((u) =>
    `<span class="chip ${u.side === 'foe' ? 'foe' : ''} ${S.active === u ? 'active' : ''} ${u.done ? 'done' : ''}">
       <b>${CLASSES[u.cls].glyph} ${u.name}</b><span>${u.hp} HP · spd ${u.spd}</span></span>`).join('') +
    `<span class="chip"><b>Round ${S.round}</b><span>wind ${S.wind ? S.wind.arrow : ''}</span></span>`;

  const shown = (S.hover && unitAt(S.units, S.hover.x, S.hover.y)) || S.active;
  $('unitCard').innerHTML = shown ? unitCard(shown) : '<p>No duelist selected.</p>';

  const box = $('abilities');
  const u = S.active;
  if (!u || u.side !== 'hero' || S.phase !== 'play') {
    box.innerHTML = u && u.side === 'foe' ? '<p style="margin-top:8px">The raiders move… watch the forecast.</p>' : '';
    $('preview').style.display = 'none';
    return;
  }
  box.innerHTML = '';
  for (const ab of u.abilities) {
    const cd = u.cooldowns[ab.id] || 0;
    const btn = document.createElement('button');
    btn.className = 'abtn' + (S.armed === ab ? ' armed' : '');
    btn.disabled = u.actionUsed || cd > 0;
    btn.innerHTML = `${ab.key} · ${ab.name}${cd > 0 ? ` (ready in ${cd})` : ''}<small>${ab.desc}</small>`;
    btn.onclick = () => useAbilityButton(ab);
    box.appendChild(btn);
  }
  const end = document.createElement('button');
  end.className = 'abtn';
  end.innerHTML = `Space · End ${u.name}'s turn<small>${u.anchored ? 'Anchored: the gust will pass you by.' : 'Unanchored: the gust will shove you ' + S.wind.arrow + ' unless sheltered.'}</small>`;
  end.onclick = () => { sfx.select(); endActivation(); };
  box.appendChild(end);
  updatePreview();
}

function updatePreview() {
  const box = $('preview');
  const u = S.active;
  const target = S.hover && unitAt(S.units, S.hover.x, S.hover.y);
  if (!u || u.side !== 'hero' || !S.armed || !target || target.side === 'hero' || u.actionUsed) {
    box.style.display = 'none'; return;
  }
  const inRange = targetsInRange(S.grid, S.units, u, S.armed).includes(target);
  if (!inRange) { box.style.display = 'none'; return; }
  const p = previewAttack(S.grid, S.units, u, S.armed, target, S.wind);
  box.innerHTML = `<b>${S.armed.name} → ${target.name}</b><br>${p.dmg} dmg · ${p.hit}% to hit` +
    (p.reasons.length ? `<br>${p.reasons.join('<br>')}` : '') +
    (p.note ? `<br>${p.note}` : '') + (p.lethal ? '<br><b>That fells the kite.</b>' : '');
  box.style.display = 'block';
}

function useAbilityButton(ab) {
  const u = S.active;
  if (!u || u.actionUsed) return;
  if (ab.id === 'anchor') {
    u.anchored = true; u.actionUsed = true;
    fxText(u, '⚓ ANCHORED', '#c6f27e'); sfx.anchor();
    log(`${u.name} anchors their kite against the ${S.wind.name.toLowerCase()}.`);
    S.armed = null; refreshOverlays(); updateHud();
    if (u.moveLeft <= 0) setTimeout(endActivation, 500);
    return;
  }
  if (ab.id === 'dash') {
    u.actionUsed = true; u.moveLeft += 4;
    if (ab.cd) u.cooldowns[ab.id] = ab.cd + 1;
    fxRing(u, '#aee7ff'); sfx.gust();
    log(`${u.name} rides the tailwind: +4 move.`);
    S.armed = null; refreshOverlays(); updateHud();
    return;
  }
  if (ab.around) {
    const foes = S.units.filter((v) => v.alive && v.side !== u.side && dist(u, v) === 1);
    if (!foes.length) { log('No foe beside Bram to scatter tiles at.'); return; }
    resolveAttack(u, ab, foes[0]);
    return;
  }
  S.armed = S.armed === ab ? null : ab;
  sfx.select();
  refreshOverlays(); updateHud();
}

// ---------- input ----------
function tileFromEvent(e) {
  const r = canvas.getBoundingClientRect();
  const x = Math.floor((e.clientX - r.left) / r.width * COLS);
  const y = Math.floor((e.clientY - r.top) / r.height * ROWS);
  return { x: Math.max(0, Math.min(COLS - 1, x)), y: Math.max(0, Math.min(ROWS - 1, y)) };
}

function clickTile(t) {
  const u = S.active;
  if (!u || u.side !== 'hero' || S.phase !== 'play' || S.busy) return;
  S.cursor = t;
  const clicked = unitAt(S.units, t.x, t.y);
  if (S.armed && clicked && !u.actionUsed) {
    if (S.armed.heal) {
      if (clicked.side === 'hero' && targetsInRange(S.grid, S.units, u, S.armed).includes(clicked)) {
        u.actionUsed = true;
        if (S.armed.cd) u.cooldowns[S.armed.id] = S.armed.cd + 1;
        const healed = Math.min(S.armed.heal, clicked.maxHp - clicked.hp);
        clicked.hp += healed;
        fxText(clicked, `+${healed} HP`, '#7ee08a'); fxRing(clicked, '#7ee08a'); sfx.heal();
        log(`${u.name} mends ${clicked.name}'s lantern: +${healed} HP.`);
        S.armed = null; refreshOverlays(); updateHud();
        if (u.moveLeft <= 0) setTimeout(endActivation, 550);
        return;
      }
    } else if (clicked.side === 'foe' && targetsInRange(S.grid, S.units, u, S.armed).includes(clicked)) {
      const ab = S.armed;
      S.armed = null;
      resolveAttack(u, ab, clicked);
      return;
    }
  }
  if (S.moveTiles && S.moveTiles.has(t.x + ',' + t.y)) {
    const cost = S.moveTiles.get(t.x + ',' + t.y);
    u.x = t.x; u.y = t.y; u.moveLeft -= cost;
    if (tileAt(S.grid, t.x, t.y) === 'V') { u.moveLeft += 2; fxText(u, 'UPDRAFT +2', '#aef2e2'); }
    if (tileAt(S.grid, t.x, t.y) === 'R') fxText(u, 'RIDGE +RANGE', '#ffd166');
    sfx.move();
    refreshOverlays(); updateHud();
    return;
  }
  if (clicked && clicked.side === 'hero' && clicked !== u) {
    log(`It is ${u.name}'s turn (speed ${u.spd}); ${clicked.name} acts later in the order.`);
  }
  updateHud();
}

canvas.addEventListener('mousemove', (e) => {
  S.hover = tileFromEvent(e);
  updatePreview();
  const shown = unitAt(S.units, S.hover.x, S.hover.y);
  if (shown) $('unitCard').innerHTML = unitCard(shown);
});
canvas.addEventListener('click', (e) => clickTile(tileFromEvent(e)));

document.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'm') { log(toggleMute() ? 'Sound off.' : 'Sound on.'); return; }
  if (S.phase === 'cover' || S.phase === 'over') {
    if (k === 'enter' || k === ' ') { e.preventDefault(); $('ovBtn').click(); }
    return;
  }
  const moves = { arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0], arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1] };
  if (moves[k]) {
    e.preventDefault();
    S.cursor = {
      x: Math.max(0, Math.min(COLS - 1, S.cursor.x + moves[k][0])),
      y: Math.max(0, Math.min(ROWS - 1, S.cursor.y + moves[k][1])),
    };
    S.hover = S.cursor;
    updatePreview();
  } else if (k === 'enter') { e.preventDefault(); clickTile({ ...S.cursor }); }
  else if (k === ' ') { e.preventDefault(); if (S.active && S.active.side === 'hero' && !S.busy) endActivation(); }
  else if (k === 'escape') { S.armed = null; refreshOverlays(); updateHud(); }
  else if (['1', '2', '3'].includes(k) && S.active && S.active.side === 'hero') {
    const ab = S.active.abilities.find((a) => a.key === k);
    if (ab && !(S.active.cooldowns[ab.id] > 0) && !S.active.actionUsed) useAbilityButton(ab);
  }
});

// ---------- screenshot states (real game states, posed for the camera) ----------
function poseShot(kind) {
  S.phase = 'play';
  if (kind === 'cover') {
    setupRoof(0, false);
    S.phase = 'cover'; hideBanner(); S.moveTiles = null;
    showOverlay('GALEBOUND KITES',
      'Paper-lantern archers duel soot-kite raiders across three windy rooftops. ' +
      'Every round ends with a forecast gust that shoves the unanchored — anchor, shelter ' +
      'behind chimneys, or blow your rivals into the gaps. Initiative order, damage previews, ' +
      'four hero classes, six raider kinds, one Grand Kite.',
      'Take the roof', startGame);
    updateHud();
    return;
  }
  if (kind === 'play') {
    setupRoof(0, false);
    S.round = 2; S.wind = windFor(S.roof, 2); updateWindBox();
    const byName = (n) => S.units.find((u) => u.name === n);
    Object.assign(byName('Pip'), { x: 5, y: 3, hp: 13, done: true });
    Object.assign(byName('Bram'), { x: 2, y: 6, hp: 17 });
    Object.assign(byName('Wren'), { x: 2, y: 2, hp: 14 });
    Object.assign(byName('Soot-1'), { x: 7, y: 2, hp: 7 });
    Object.assign(byName('Brute'), { x: 6, y: 5, hp: 19 });
    const sora = byName('Sora');
    Object.assign(sora, { x: 3, y: 5, hp: 13, moveLeft: 4, actionUsed: false });
    S.active = sora;
    S.armed = sora.abilities[1]; // Festival Volley, Brute is 3 tiles east
    S.hover = { x: 6, y: 5 };
    S.cursor = { x: 6, y: 5 };
    S.log = [];
    log('Round 2: east gust ➜ at round’s end.');
    log('Pip · String Cut hits Soot-1 for 6 (rolled 41 vs 92%).');
    log('Sora arms Festival Volley: splash catches the tiles beside the Brute.');
    refreshOverlays();
    fxText(byName('Soot-1'), '−6', '#ffe27a');
    updateHud(); updatePreview();
    return;
  }
  if (kind === 'wind') {
    setupRoof(1, false);
    S.round = 3; S.wind = windFor(S.roof, 3); updateWindBox();
    const byName = (n) => S.units.find((u) => u.name === n);
    Object.assign(byName('Pip'), { x: 5, y: 6, hp: 11, anchored: true });
    Object.assign(byName('Sora'), { x: 2, y: 5, hp: 10 });
    Object.assign(byName('Bram'), { x: 4, y: 7, hp: 15 });
    Object.assign(byName('Wren'), { x: 1, y: 3, hp: 12 });
    Object.assign(byName('Brute'), { x: 6, y: 5, hp: 14 });
    Object.assign(byName('Rival'), { x: 6, y: 2, hp: 8 });
    S.active = byName('Wren');
    S.phase = 'wind'; S.moveTiles = null; S.targetTiles = null;
    banner(`💨 ${S.wind.name} ${S.wind.arrow} — the gust takes the roof!`);
    fxText(byName('Brute'), 'CRASH −2', '#ff9d7a');
    fxText(byName('Pip'), '⚓ HELD', '#c6f27e');
    fxText(byName('Sora'), 'SHELTERED', '#c6f27e');
    fxText(byName('Rival'), 'SHOVED ' + S.wind.arrow, '#aee7ff');
    S.log = [];
    log('Brute slammed into a chimney: 2 crash damage.');
    log('Pip anchored and held. Sora sheltered in a chimney lee.');
    log(`Round 3: ${S.wind.name} ${S.wind.arrow} at round's end.`);
    updateHud();
    return;
  }
  if (kind === 'victory') {
    setupRoof(2, false);
    S.round = 6; S.wind = windFor(S.roof, 6); updateWindBox();
    for (const u of S.units) if (u.side === 'foe') { u.alive = false; u.hp = 0; }
    const byName = (n) => S.units.find((u) => u.name === n);
    Object.assign(byName('Pip'), { x: 5, y: 3, hp: 9 });
    Object.assign(byName('Sora'), { x: 4, y: 3, hp: 11 });
    Object.assign(byName('Bram'), { x: 5, y: 5, hp: 14 });
    Object.assign(byName('Wren'), { x: 3, y: 5, hp: 12 });
    Object.assign(byName('Grand Kite'), { x: 6, y: 3 });
    S.active = byName('Pip');
    S.phase = 'over'; hideBanner(); S.moveTiles = null;
    fxText(byName('Grand Kite'), 'KITE DOWN', '#ffd166');
    showOverlay('FESTIVAL SAVED! 🏮',
      'The Grand Kite folds over the ridge and the whole street below cheers. ' +
      'Pip, Sora, Bram and Wren hold all three rooftops. The lanterns rise on the ' +
      'evening wind — nobody anchors tonight.',
      'Fly it again', startGame);
    S.log = [];
    log("Grand Kite's kite spirals into the street. (Festival Volley)");
    log('Wren · Summon Gust blows Soot-2 over the gap: crash +2.');
    updateHud();
  }
}

function startGame() {
  hideOverlay();
  S.heroHp = null;
  S.phase = 'play';
  setupRoof(0, false);
  updateHud();
}

// ---------- boot ----------
const shot = params.get('shot');
if (shot) poseShot(shot);
else {
  setupRoof(0, false);
  S.phase = 'cover'; hideBanner(); S.moveTiles = null;
  showOverlay('GALEBOUND KITES',
    'Paper-lantern archers duel soot-kite raiders across three windy rooftops. ' +
    'Every round ends with a forecast gust that shoves the unanchored — anchor, shelter ' +
    'behind chimneys, or blow your rivals into the gaps. Initiative order, damage previews, ' +
    'four hero classes, six raider kinds, one Grand Kite.',
    'Take the roof', startGame);
  updateHud();
}

function frame(now) {
  S.time = now;
  S.effects = S.effects.filter((e) => now - e.born < 1500);
  drawBoard(ctx, S);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
