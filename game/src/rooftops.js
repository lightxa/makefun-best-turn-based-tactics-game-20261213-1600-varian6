// rooftops.js — the three roofs, the duelist classes, and the wind table.
// Tile legend: . roof  C chimney(blocks, cover, shelter)  R ridge(high)
//              V vent updraft  L laundry line(cover)  # gap between roofs

export const COLS = 10;
export const ROWS = 8;

export const CLASSES = {
  runner: {
    label: 'Kite Runner', glyph: '◆', hp: 16, move: 5, spd: 9, color: '#ffd166', dark: '#b3543f',
    blurb: 'Fastest string on the roof. Cuts rivals loose and shoves them toward the gaps.',
    abilities: [
      { id: 'cut', name: 'String Cut', key: '1', range: [1, 1], dmg: 6, hit: 92, push: 1,
        desc: 'Melee 6 dmg, then shove the foe 1 tile away. Into a chimney or gap: +2 crash.' },
      { id: 'dash', name: 'Tailwind Dash', key: '2', cd: 2,
        desc: 'Gain +4 move this turn. Ride the gust before it rides you.' },
      { id: 'anchor', name: 'Anchor Kite', key: '3',
        desc: 'Brace: the round-end gust cannot move you, and shots at you lose 10% hit.' },
    ],
  },
  archer: {
    label: 'Lantern Archer', glyph: '▲', hp: 13, move: 4, spd: 7, color: '#ffb36b', dark: '#8a3b2e',
    blurb: 'Shoots lit paper lanterns in a high arc. Deadly from a ridge, blind up close.',
    abilities: [
      { id: 'shot', name: 'Lantern Shot', key: '1', range: [2, 4], dmg: 5, hit: 82,
        desc: 'Arcing shot, range 2–4, 5 dmg. Ridge tiles extend it to range 5.' },
      { id: 'volley', name: 'Festival Volley', key: '2', range: [2, 4], dmg: 4, hit: 78, cd: 3, splash: true,
        desc: 'Range 2–4: 4 dmg to the target tile and every tile beside it.' },
      { id: 'anchor', name: 'Anchor Kite', key: '3',
        desc: 'Brace: the round-end gust cannot move you, and shots at you lose 10% hit.' },
    ],
  },
  tosser: {
    label: 'Tile Tosser', glyph: '●', hp: 19, move: 4, spd: 5, color: '#7fd4c1', dark: '#2e6b62',
    blurb: 'A roofer with a sack of spare tiles. Every throw breaks over a whole corner.',
    abilities: [
      { id: 'lob', name: 'Tile Lob', key: '1', range: [2, 3], dmg: 4, hit: 80, splash: true,
        desc: 'Range 2–3: 4 dmg splashing to the target and all tiles beside it.' },
      { id: 'scatter', name: 'Scatter Tiles', key: '2', range: [1, 1], dmg: 4, hit: 88, cd: 2, around: true,
        desc: '4 dmg to every foe standing next to you. Mind your friends: it spares them.' },
      { id: 'anchor', name: 'Anchor Kite', key: '3',
        desc: 'Brace: the round-end gust cannot move you, and shots at you lose 10% hit.' },
    ],
  },
  caller: {
    label: 'Windcaller', glyph: '✦', hp: 14, move: 4, spd: 8, color: '#aee7ff', dark: '#35608a',
    blurb: 'Reads the forecast like sheet music and plays the gust a round early.',
    abilities: [
      { id: 'gust', name: 'Summon Gust', key: '1', range: [1, 3], dmg: 2, hit: 90, gustPush: 2,
        desc: 'Range 1–3: 2 dmg and blow the foe 2 tiles along this round’s wind.' },
      { id: 'mend', name: 'Mend Lantern', key: '2', range: [0, 3], heal: 6, cd: 2, ally: true,
        desc: 'Range 0–3: restore 6 HP to an ally and relight their kite.' },
      { id: 'anchor', name: 'Anchor Kite', key: '3',
        desc: 'Brace: the round-end gust cannot move you, and shots at you lose 10% hit.' },
    ],
  },
  soot: {
    label: 'Soot Kite', glyph: '◆', hp: 12, move: 5, spd: 8, color: '#5a4a6b', dark: '#2c2138',
    blurb: 'A raider on a tar-black kite. Cuts strings and shoves like your Runner.',
    abilities: [
      { id: 'cut', name: 'String Cut', range: [1, 1], dmg: 5, hit: 90, push: 1, desc: 'Melee shove.' },
    ],
  },
  wasp: {
    label: 'Paper Wasp', glyph: '▲', hp: 10, move: 4, spd: 7, color: '#8a6b4a', dark: '#4a3520',
    blurb: 'Folds itself into a dart and spits ember pins from two roofs away.',
    abilities: [
      { id: 'shot', name: 'Ember Pin', range: [2, 4], dmg: 4, hit: 80, desc: 'Ranged sting.' },
    ],
  },
  brute: {
    label: 'Chimney Brute', glyph: '●', hp: 24, move: 3, spd: 4, color: '#7a4a52', dark: '#3d2129',
    blurb: 'Shoulders like a brick stack. Its shove sends duelists two tiles.',
    abilities: [
      { id: 'shove', name: 'Brick Shove', range: [1, 1], dmg: 5, hit: 88, push: 2, desc: 'Melee, shove 2.' },
    ],
  },
  rival: {
    label: 'Rival Archer', glyph: '▲', hp: 13, move: 4, spd: 6, color: '#6b4a7a', dark: '#37234a',
    blurb: 'A festival champion turned raider. Loves a ridge and a long shot.',
    abilities: [
      { id: 'shot', name: 'Soot Arrow', range: [2, 4], dmg: 5, hit: 82, desc: 'Ranged shot.' },
    ],
  },
  grand: {
    label: 'The Grand Kite', glyph: '✦', hp: 34, move: 3, spd: 6, color: '#402b52', dark: '#1d1229',
    blurb: 'A war-kite the size of a sail, flown by the raiders’ captain. It blows duelists downwind.',
    abilities: [
      { id: 'gust', name: 'Sail Gust', range: [1, 3], dmg: 3, hit: 90, gustPush: 2, desc: 'Blows foes downwind.' },
      { id: 'cut', name: 'Razor String', range: [1, 1], dmg: 7, hit: 90, push: 1, desc: 'Melee shove.' },
    ],
  },
};

export const HEROES = [
  { cls: 'runner', name: 'Pip' },
  { cls: 'archer', name: 'Sora' },
  { cls: 'tosser', name: 'Bram' },
  { cls: 'caller', name: 'Wren' },
];

// Wind blows toward [dx, dy]; the forecast cycles deterministically per roof.
export const WINDS = {
  E: { dx: 1, dy: 0, arrow: '➜', name: 'East gust' },
  W: { dx: -1, dy: 0, arrow: '⬅', name: 'West gust' },
  S: { dx: 0, dy: 1, arrow: '⬇', name: 'South gust' },
  N: { dx: 0, dy: -1, arrow: '⬆', name: 'North gust' },
};

export const ROOFTOPS = [
  {
    name: 'ROOFTOP I · DAWN TILES',
    objective: 'Drive the soot-kite raiders off the dawn tiles. Mind the east gust: it shoves everyone toward the gap at round’s end.',
    windCycle: ['E', 'E', 'S', 'W', 'N'],
    grid: [
      '....C.....',
      '.R....L...',
      '....##....',
      '..V.##.C..',
      '....##....',
      '.L....R...',
      '....C..V..',
      '..........',
    ],
    heroes: [[1, 6], [0, 4], [2, 7], [1, 2]],
    foes: [
      { cls: 'soot', name: 'Soot-1', at: [8, 1] },
      { cls: 'wasp', name: 'Wasp-1', at: [9, 3] },
      { cls: 'soot', name: 'Soot-2', at: [8, 6] },
      { cls: 'brute', name: 'Brute', at: [7, 4] },
    ],
  },
  {
    name: 'ROOFTOP II · LAUNDRY COURT',
    objective: 'Sheets and shirts make fine cover. The wind turns every round here — anchor, shelter behind chimneys, or surf it.',
    windCycle: ['S', 'W', 'N', 'E', 'S', 'E'],
    grid: [
      '..L....L..',
      '.C..RR..C.',
      '....##....',
      'L.V.##.V.L',
      '....##....',
      '.C..LL..C.',
      '..R....R..',
      '....VV....',
    ],
    heroes: [[1, 7], [0, 5], [3, 7], [0, 2]],
    foes: [
      { cls: 'soot', name: 'Soot-1', at: [8, 0] },
      { cls: 'rival', name: 'Rival', at: [6, 1] },
      { cls: 'wasp', name: 'Wasp-1', at: [9, 4] },
      { cls: 'brute', name: 'Brute', at: [7, 5] },
      { cls: 'soot', name: 'Soot-2', at: [9, 7] },
    ],
  },
  {
    name: 'ROOFTOP III · FESTIVAL RIDGE',
    objective: 'The Grand Kite itself holds the festival ridge. Blow its escort into the gaps, anchor against its sail gust, and cut it down.',
    windCycle: ['W', 'S', 'E', 'N', 'W', 'E'],
    grid: [
      '.R..C...R.',
      '....##....',
      '..L.##.L..',
      '.V..RR..V.',
      '....##....',
      '..C....C..',
      '.L..VV..L.',
      '..........',
    ],
    heroes: [[1, 7], [0, 5], [3, 7], [1, 3]],
    foes: [
      { cls: 'grand', name: 'Grand Kite', at: [6, 3] },
      { cls: 'rival', name: 'Rival', at: [8, 0] },
      { cls: 'soot', name: 'Soot-1', at: [8, 5] },
      { cls: 'wasp', name: 'Wasp-1', at: [9, 3] },
      { cls: 'brute', name: 'Brute', at: [7, 6] },
      { cls: 'soot', name: 'Soot-2', at: [9, 7] },
    ],
  },
];
