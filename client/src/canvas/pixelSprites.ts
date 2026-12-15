/**
 * Hand-crafted 16-bit pixel-art sprites baked to offscreen canvases at startup.
 * Every sprite uses strict uniform row widths and is drawn at integer pixel scale
 * on the virtual framebuffer so there is zero mixel distortion or flipping drift.
 */

export interface BakedSprite {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}

function bakeSprite(rows: string[], palette: Record<string, string>): BakedSprite {
  const height = rows.length;
  const width = rows.reduce((max, r) => Math.max(max, r.length), 1);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    for (let y = 0; y < height; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        const color = palette[ch];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  return { canvas, width, height };
}

// ==================== HERO STUDENT (20x28) ====================
// Classic 16-bit SNES/GBA RPG academy apprentice facing right:
// wizard beret with gold emblem, expressive 2px eyes, flowing crimson scarf,
// blue academy tunic with gold clasp, leather belt, trousers & boots, and magic wand.
const HERO_PALETTE_BLUE: Record<string, string> = {
  o: '#141226', // deep outline
  h: '#1e3a8a', // hat dark
  H: '#2563eb', // hat mid
  l: '#60a5fa', // hat highlight
  g: '#d97706', // gold dark
  G: '#fde047', // gold bright
  s: '#f6c79c', // skin mid
  S: '#fde4c8', // skin highlight
  d: '#d49a6a', // skin shadow
  p: '#f4a09c', // subtle cheek blush
  e: '#18182e', // eye dark
  w: '#ffffff', // eye shine / magic core
  a: '#4a2c1d', // hair dark
  A: '#7c4a2d', // hair mid
  r: '#b91c1c', // scarf/cape shadow
  R: '#ef4444', // scarf/cape bright
  t: '#1e3a8a', // tunic shadow
  T: '#2563eb', // tunic mid
  c: '#60a5fa', // tunic highlight
  n: '#1e293b', // trousers dark
  N: '#334155', // trousers mid
  b: '#5c3317', // boots/belt/staff dark
  B: '#92400e', // boots/belt/staff mid
  m: '#38bdf8', // magic glow
  M: '#bae6fd', // magic bright
  k: '#7dd3fc', // shield energy
};

const HERO_PALETTE_EMERALD: Record<string, string> = {
  ...HERO_PALETTE_BLUE,
  h: '#065f46',
  H: '#10b981',
  l: '#6ee7b7',
  t: '#065f46',
  T: '#059669',
  c: '#34d399',
  r: '#b45309',
  R: '#fbbf24',
  m: '#34d399',
  M: '#a7f3d0',
};

const HERO_PALETTE_CRIMSON: Record<string, string> = {
  ...HERO_PALETTE_BLUE,
  h: '#881337',
  H: '#e11d48',
  l: '#fda4af',
  t: '#9f1239',
  T: '#e11d48',
  c: '#fb7185',
  r: '#0369a1',
  R: '#38bdf8',
  m: '#fb7185',
  M: '#fecdd3',
};

const HERO_PALETTE_VIOLET: Record<string, string> = {
  ...HERO_PALETTE_BLUE,
  h: '#4c1d95',
  H: '#7c3aed',
  l: '#c4b5fd',
  t: '#5b21b6',
  T: '#7c3aed',
  c: '#a78bfa',
  r: '#0f766e',
  R: '#2dd4bf',
  m: '#c084fc',
  M: '#e9d5ff',
};

const HERO_IDLE_0 = [
  '......oooooo........', // 0
  '....ooHllllHoo......', // 1
  '...oHHlHHHHhHho.....', // 2
  '..oHHHGgHHHHhhho....', // 3
  '.oohhhhhhhhhhhhoo...', // 4
  '..ooAAaaaaaaAAoo....', // 5
  '...oAAASSSSaaAo.....', // 6
  '...oAASSSSSSSAo.....', // 7
  '...oASwSsswSSAo.....', // 8
  '...oASeSsseSSAo.....', // 9
  '...oASpsssspSAo.....', // 10
  '....oAssddssAo......', // 11
  '....ooRRRRRRoo..o...', // 12
  '...orRRRRRRRRo.oMo..', // 13
  '..orrTTcGGcTTo.oMw..', // 14
  '..orTTccTTccTo.oMo..', // 15
  '..orTTtTTTTtTso.b...', // 16
  '..orTTtTTTTtTo.ob...', // 17
  '...ooBBBBBBBBoo.b...', // 18
  '...ootttGGttto.ob...', // 19
  '...ootttttttto..b...', // 20
  '....ooNN..NNoo......', // 21
  '....ooNN..NNoo......', // 22
  '....oBBo..oBBo......', // 23
  '...oBBbo..oBBbo.....', // 24
  '...ooooo..ooooo.....', // 25
  '....................', // 26
  '....................', // 27
];

const HERO_IDLE_1 = [
  '....................', // 0
  '......oooooo........', // 1
  '....ooHllllHoo......', // 2
  '...oHHlHHHHhHho.....', // 3
  '..oHHHGgHHHHhhho....', // 4
  '.oohhhhhhhhhhhhoo...', // 5
  '..ooAAaaaaaaAAoo....', // 6
  '...oAAASSSSaaAo.....', // 7
  '...oAASSSSSSSAo.....', // 8
  '...oASwSsswSSAo.....', // 9
  '...oASeSsseSSAo.....', // 10
  '...oASpsssspSAo..m..', // 11
  '....oAssddssAo..oMo.', // 12
  '...oorRRRRRRoo..oMw.', // 13
  '..orrRRRRRRRRo..oMo.', // 14
  '..orTTTcGGcTTo...b..', // 15
  '..orTTccTTccTso.ob..', // 16
  '..orTTtTTTTtTo..b...', // 17
  '...ooBBBBBBBBooob...', // 18
  '...ootttGGttto..b...', // 19
  '...ootttttttto......', // 20
  '....ooNN..NNoo......', // 21
  '....ooNN..NNoo......', // 22
  '....oBBo..oBBo......', // 23
  '...oBBbo..oBBbo.....', // 24
  '...ooooo..ooooo.....', // 25
  '....................', // 26
  '....................', // 27
];

// Walk 0: Right foot forward, left foot back
const HERO_WALK_0 = [
  '......oooooo........', // 0
  '....ooHllllHoo......', // 1
  '...oHHlHHHHhHho.....', // 2
  '..oHHHGgHHHHhhho....', // 3
  '.oohhhhhhhhhhhhoo...', // 4
  '..ooAAaaaaaaAAoo....', // 5
  '...oAAASSSSaaAo.....', // 6
  '...oAASSSSSSSAo.....', // 7
  '...oASwSsswSSAo.....', // 8
  '...oASeSsseSSAo.....', // 9
  '...oASpsssspSAo.....', // 10
  '....oAssddssAo......', // 11
  '...oorRRRRRRoo..o...', // 12
  '..orrRRRRRRRRo.oMo..', // 13
  '.oorTTTcGGcTTo.oMw..', // 14
  '..orTTccTTccTo.oMo..', // 15
  '..orTTtTTTTtTso.b...', // 16
  '...oTTtTTTTtTo.ob...', // 17
  '...ooBBBBBBBBoo.b...', // 18
  '...ootttGGttto.ob...', // 19
  '...oottt..ttto..b...', // 20
  '...ooNN....NNoo.....', // 21
  '..ooNN......NNoo....', // 22
  '..oBBo......oBBo....', // 23
  '.oBBbo......oBBbo...', // 24
  '.ooooo......ooooo...', // 25
  '....................', // 26
  '....................', // 27
];

// Walk 1: Passing stride (neutral feet, gentle 1px body bob)
const HERO_WALK_1 = [
  '....................', // 0
  '......oooooo........', // 1
  '....ooHllllHoo......', // 2
  '...oHHlHHHHhHho.....', // 3
  '..oHHHGgHHHHhhho....', // 4
  '.oohhhhhhhhhhhhoo...', // 5
  '..ooAAaaaaaaAAoo....', // 6
  '...oAAASSSSaaAo.....', // 7
  '...oAASSSSSSSAo.....', // 8
  '...oASwSsswSSAo.....', // 9
  '...oASeSsseSSAo.....', // 10
  '...oASpsssspSAo.....', // 11
  '....oAssddssAo..o...', // 12
  '....ooRRRRRRoo.oMo..', // 13
  '...orRRRRRRRRo.oMw..', // 14
  '..orrTTcGGcTTo.oMo..', // 15
  '..orTTccTTccTso.b...', // 16
  '..orTTtTTTTtTo.ob...', // 17
  '...ooBBBBBBBBoo.b...', // 18
  '...ootttGGttto.ob...', // 19
  '....oottttttoo..b...', // 20
  '....ooNN..NNoo......', // 21
  '....ooNN..NNoo......', // 22
  '....oBBo..oBBo......', // 23
  '....oBBbo.oBBbo.....', // 24
  '....ooooo.ooooo.....', // 25
  '....................', // 26
  '....................', // 27
];

// Walk 2: Left foot forward, right foot back (subtle opposite arm/cape)
const HERO_WALK_2 = [
  '......oooooo........', // 0
  '....ooHllllHoo......', // 1
  '...oHHlHHHHhHho.....', // 2
  '..oHHHGgHHHHhhho....', // 3
  '.oohhhhhhhhhhhhoo...', // 4
  '..ooAAaaaaaaAAoo....', // 5
  '...oAAASSSSaaAo.....', // 6
  '...oAASSSSSSSAo.....', // 7
  '...oASwSsswSSAo.....', // 8
  '...oASeSsseSSAo.....', // 9
  '...oASpsssspSAo.....', // 10
  '....oAssddssAo......', // 11
  '....ooRRRRRRoo..o...', // 12
  '...orRRRRRRRRo.oMo..', // 13
  '..orrTTcGGcTTo.oMw..', // 14
  '..orTTccTTccTo.oMo..', // 15
  '...oTTtTTTTtTso.b...', // 16
  '...oTTtTTTTtTo.ob...', // 17
  '...ooBBBBBBBBoo.b...', // 18
  '...ootttGGttto.ob...', // 19
  '....oottttto....b...', // 20
  '....ooNNoNNNo.......', // 21
  '...ooNN..ooNN.......', // 22
  '...oBBo...oBBo......', // 23
  '..oBBbo...oBBbo.....', // 24
  '..ooooo...ooooo.....', // 25
  '....................', // 26
  '....................', // 27
];

// Attack pose: Leaning forward, wand thrust forward with glowing magic burst!
const HERO_ATTACK = [
  '.......oooooo.......', // 0
  '.....ooHllllHoo.....', // 1
  '....oHHlHHHHhHho....', // 2
  '...oHHHGgHHHHhhho...', // 3
  '..oohhhhhhhhhhhhoo..', // 4
  '...ooAAaaaaaaAAoo...', // 5
  '....oAAASSSSaaAo....', // 6
  '....oAASSSSSSSAo..m.', // 7
  '....oASwSsswSSAo.mMm', // 8
  '....oASeSsseSSAo.Mww', // 9
  '....oASpsssspSAo.mMm', // 10
  '.....oAssddssAo...m.', // 11
  '...oorRRRRRRRooooob.', // 12
  '..orrRRRRRRRRssbbb..', // 13
  '.oorTTTcGGcTTTboo...', // 14
  '..orTTccTTccTToo....', // 15
  '..orTTtTTTTtTo......', // 16
  '...ooBBBBBBBBoo.....', // 17
  '...ootttGGttto......', // 18
  '...oottt..ttto......', // 19
  '..ooNN.....NNoo.....', // 20
  '..ooNN......NNoo....', // 21
  '.oBBo.......oBBo....', // 22
  '.oBBbo......oBBbo...', // 23
  '.ooooo......ooooo...', // 24
  '....................', // 25
  '....................', // 26
  '....................', // 27
];

// Guard pose: Holding luminous magic barrier shield in front!
const HERO_GUARD = [
  '......oooooo........', // 0
  '....ooHllllHoo......', // 1
  '...oHHlHHHHhHho.....', // 2
  '..oHHHGgHHHHhhho....', // 3
  '.oohhhhhhhhhhhhoo...', // 4
  '..ooAAaaaaaaAAoo....', // 5
  '...oAAASSSSaaAo.mm..', // 6
  '...oAASSSSSSSAo.mMk.', // 7
  '...oASwSsswSSAo.Mwk.', // 8
  '...oASeSsseSSAo.Mwk.', // 9
  '...oASpsssspSAo.Mwk.', // 10
  '....oAssddssAo..Mwk.', // 11
  '...oorRRRRRRoo..Mwk.', // 12
  '..orrRRRRRRRRos.Mwk.', // 13
  '..orTTTcGGcTTTs.Mwk.', // 14
  '..orTTccTTccTTo.Mwk.', // 15
  '..orTTtTTTTtTo..Mwk.', // 16
  '...ooBBBBBBBBoo.mMk.', // 17
  '...ootttGGttto..mMk.', // 18
  '...ootttttttto..mm..', // 19
  '....ooNN..NNoo......', // 20
  '....ooNN..NNoo......', // 21
  '....oBBo..oBBo......', // 22
  '...oBBbo..oBBbo.....', // 23
  '...ooooo..ooooo.....', // 24
  '....................', // 25
  '....................', // 26
  '....................', // 27
];

// ==================== COMPANION SLIME (16x14) ====================
const SLIME_PALETTE_MINT: Record<string, string> = {
  o: '#0c2340', // deep outline
  d: '#0284c7', // body shadow
  m: '#38bdf8', // body mid
  l: '#7dd3fc', // body highlight
  w: '#ffffff', // specular shine / eye glint
  e: '#0f172a', // eyes
  p: '#fda4af', // rosy cheeks
  g: '#d97706', // crown shadow
  G: '#fde047', // crown bright
};

const SLIME_PALETTE_ENEMY: Record<string, string> = {
  o: '#2e1065',
  d: '#9333ea',
  m: '#c084fc',
  l: '#e9d5ff',
  w: '#ffffff',
  e: '#fef08a',
  p: '#f43f5e',
  g: '#be123c',
  G: '#fb7185',
};

const SLIME_IDLE = [
  '.....oGoGo......', // 0
  '.....oGgGo......', // 1
  '....ooooooo.....', // 2
  '...olllmmmmo....', // 3
  '..ollwwmmmmmo...', // 4
  '..ollwmmmmmdo...', // 5
  '.ollmmmmmmmmdo..', // 6
  '.ommwmmmmwmmdo..', // 7
  '.ommemmmmemmdo..', // 8
  '.ompmmmmmpmmdo..', // 9
  '.omdmmmmmmdddo..', // 10
  '..odddddddddo...', // 11
  '...ooooooooo....', // 12
  '................', // 13
];

const SLIME_SQUISH = [
  '................', // 0
  '................', // 1
  '.....oGoGo......', // 2
  '.....oGgGo......', // 3
  '...ooooooooo....', // 4
  '..ollwwmmmmmo...', // 5
  '.ollwmmmmmmmdo..', // 6
  'ollmwmmmmwmmmdo.', // 7
  'ommemmmmmmemmdo.', // 8
  'ompmmmmmmmpmmdo.', // 9
  'omddddddddddmdo.', // 10
  '.odddddddddddo..', // 11
  '..ooooooooooo...', // 12
  '................', // 13
];

const SLIME_JUMP = [
  '.....oGoGo......', // 0
  '.....oGgGo......', // 1
  '....ooooooo.....', // 2
  '...olllmmmmo....', // 3
  '...ollwmmmmo....', // 4
  '..ollwwmmmmdo...', // 5
  '..ommwmmwmmdo...', // 6
  '..ommemmemmdo...', // 7
  '..ompmmmpmmdo...', // 8
  '..ommmmmmmmdo...', // 9
  '...ommmmmddo....', // 10
  '...oddddddo.....', // 11
  '....oooooo......', // 12
  '................', // 13
];

// ==================== TRAINING DUMMY (20x26) ====================
const DUMMY_PALETTE: Record<string, string> = {
  o: '#1c120c',
  w: '#78350f',
  W: '#b45309',
  l: '#d97706',
  s: '#ca8a04',
  S: '#eab308',
  y: '#fef08a',
  r: '#dc2626',
  R: '#ef4444',
  c: '#f8fafc',
  k: '#451a03',
};

const DUMMY_IDLE = [
  '.......y.y.y........',
  '......ooooooo.......',
  '.....oSSyyySSo......',
  '....oSSySSSySSo.....',
  '....oRRRRRRRRRo.....',
  '....orrrrrrrrro.....',
  '....oSoSssSoSSo.....',
  '....oSSssssSSSo.....',
  '.....oSssssSSo......',
  '......ooWWwoo.......',
  '..oooooWWWWooooo....',
  '.oWlWWkkWWkkWWlWo...',
  '.oWWWWkWWWWkWWWWo...',
  '..oooooWWWWooooo....',
  '.....oSSyySSo.......',
  '....oSSccccSSo......',
  '....oScRRRRcSo......',
  '....oScRccRcSo......',
  '....oScRRRRcSo......',
  '....oSSccccSSo......',
  '.....okkkkkko.......',
  '.......oWWo.........',
  '.......oWWo.........',
  '.....ooWWWWoo.......',
  '....oWlWWWWlWo......',
  '....oooooooooo......',
];

const DUMMY_HIT = [
  '.....y...y...y......',
  '.......ooooooo......',
  '......oSSyyySSo.....',
  '.....oSSySSSySSo....',
  '.....oRRRRRRRRRo....',
  '.....orrrrrrrrro....',
  '.....oSoSssSoSSo....',
  '.....oSSssssSSSo....',
  '......oSssssSSo.....',
  '.......ooWWwoo......',
  '...oooooWWWWooooo...',
  '..oWlWWkkWWkkWWlWo..',
  '..oWWWWkWWWWkWWWWo..',
  '...oooooWWWWooooo...',
  '......oSSyySSo......',
  '.....oSSccccSSo.....',
  '.....oScRRRRcSo.....',
  '.....oScRccRcSo.....',
  '.....oScRRRRcSo.....',
  '.....oSSccccSSo.....',
  '......okkkkkko......',
  '.......oWWo.........',
  '.......oWWo.........',
  '.....ooWWWWoo.......',
  '....oWlWWWWlWo......',
  '....oooooooooo......',
];

// ==================== BATTLE MONSTERS (Facing Left) ====================
const GOBLIN_PALETTE: Record<string, string> = {
  o: '#111827',
  g: '#15803d',
  G: '#22c55e',
  l: '#86efac',
  y: '#fde047',
  r: '#ef4444',
  w: '#ffffff',
  b: '#5c3317',
  B: '#92400e',
  t: '#b45309',
  s: '#64748b',
};

const GOBLIN_IDLE = [
  '......oooooo........',
  '....ooGGllGGoo......',
  '.oooGGGllllGGGooo...',
  'oGlGGGGGGGGGGGGGlGo.',
  '.oooGyyGGGGyyGooo...',
  '....GyrGGGGyrG......',
  '....oGGGGGGGGoo.....',
  '....oGowwwwoGGoo....',
  '.....ooGGGGGGoo.....',
  '...oooBBBBBBBBoo....',
  '..oBBtBBBBBBBBtBo...',
  '.oBBtBBbBBBBbBBtBo..',
  '.oBo.oBBBBBBBBoo.o..',
  '.oBo.oBBttttBBo.....',
  '.ooo..oBBBBBBoo.....',
  '......oGGooGGo......',
  '......oGG..GGo......',
  '.....oBBo..oBBo.....',
  '....oBBbo..oBBbo....',
  '....ooooo..ooooo....',
];

const GOLEM_PALETTE: Record<string, string> = {
  o: '#0f172a',
  s: '#334155',
  S: '#64748b',
  l: '#94a3b8',
  i: '#0284c7',
  I: '#38bdf8',
  c: '#bae6fd',
  w: '#ffffff',
};

const GOLEM_IDLE = [
  '.......oooooooo.........',
  '.....ooSSllllSSoo.......',
  '....oSSllccccclSSo......',
  '....oSSccIIIIccSSo......',
  '....oSSIIwSSwIISSo......',
  '....oSSSSccccSSSSo......',
  '..oooSSSSSSSSSSSSooo....',
  '.oSSllSSIIccIISSllSSo...',
  'oSSllSSIIcwwcIISSllSSo..',
  'oSSSSSSIIccccIISSSSSSo..',
  'oSSssSSIIIIIISSSssSSSo..',
  'oSSssSSoSSSSSSoSssSSSo..',
  'oSSssSo.oSSSSo.oSssSSo..',
  '.oSSso..oSIIso..oSSso...',
  '.oooo..oSSllSSo..oooo...',
  '.......oSSssSSo.........',
  '......oSSo..oSSo........',
  '......oSSo..oSSo........',
  '.....oSSso..oSSso.......',
  '.....ooooo..ooooo.......',
];

const DRAGON_PALETTE: Record<string, string> = {
  o: '#1c0a0a',
  r: '#991b1b',
  R: '#dc2626',
  l: '#f87171',
  y: '#f59e0b',
  Y: '#fde047',
  w: '#ffffff',
  d: '#450a0a',
  k: '#7f1d1d',
};

const DRAGON_IDLE = [
  '....oo........oooo......',
  '...oYo......ooRRlloo....',
  '...oYoo...ooRRllllRRo...',
  '..ooRRo..oRRllRRRRRRo...',
  '.oRRlRRooRRlRRRRkRRo....',
  'oRRYwRRRRRRRRRRkkRRo....',
  'oRRyyRRRRRRRRRRkRRoo....',
  '.oRRRRRRRowwRoRRRRo.....',
  '..ooRRRRRRRRRRRRRRo.....',
  '....ooRYYYYYYRRRRRRo....',
  '.....oRYYYYYYRRRRRRo....',
  '....oRRYYYYYYRRRRRRRo...',
  '...oRRRYYYYYYRRRRkRRo...',
  '...oRRRRYYYYYRRRRkRRo...',
  '....oRRRRRRRRRRRkkRRo...',
  '....oRRRRo..oRRRRRRoo...',
  '...oRRRRo....oRRRRoo....',
  '...oYYYo......oYYYo.....',
  '...ooooo......ooooo.....',
];

// ==================== SHADOW BAT (16x10) ====================
const BAT_PALETTE: Record<string, string> = {
  o: '#0f172a',
  p: '#581c87',
  P: '#9333ea',
  r: '#ef4444',
  w: '#ffffff',
};

const BAT_0 = [
  'oo............oo',
  'oPo..o....o..oPo',
  'oPPooPoooopooPPo',
  '.oPPPPPPPPPPPPo.',
  '..ooPPrPPrPPoo..',
  '....oPPwwPPo....',
  '.....ooPPoo.....',
  '.......oo.......',
];

const BAT_1 = [
  '................',
  '.....o....o.....',
  '....oPoooopo....',
  '..ooPPPPPPPPoo..',
  '.oPPPPrPPrPPPPo.',
  'oPPooPPwwPPooPPo',
  'oPo..ooPPoo..oPo',
  'oo.....oo.....oo',
];

// ==================== AMBIENT BIRDS ====================
const BIRD_PALETTE: Record<string, string> = {
  o: '#1e293b',
  w: '#f8fafc',
  s: '#cbd5e1',
  y: '#fde047',
};

const BIRD_0 = [
  'o......o',
  'ow....wo',
  '.owwwwo.',
  '..osso..',
];

const BIRD_1 = [
  '........',
  '..oooo..',
  'owwwwwwo',
  'o.osso.o',
];

export interface PixelSpriteAtlas {
  heroIdle: BakedSprite[];
  heroWalk: BakedSprite[];
  heroAttack: BakedSprite;
  heroGuard: BakedSprite;
  rivalsWalk: BakedSprite[][]; // index 0 = player blue, 1 = emerald, 2 = crimson, 3 = violet
  slimeIdle: BakedSprite;
  slimeSquish: BakedSprite;
  slimeJump: BakedSprite;
  enemySlimeIdle: BakedSprite;
  enemySlimeJump: BakedSprite;
  dummyIdle: BakedSprite;
  dummyHit: BakedSprite;
  monsters: Record<'goblin' | 'golem' | 'dragon', BakedSprite>;
  batFrames: BakedSprite[];
  birdFrames: BakedSprite[];
}

let cachedAtlas: PixelSpriteAtlas | null = null;

function bakeHeroWalkSet(palette: Record<string, string>): BakedSprite[] {
  return [
    bakeSprite(HERO_WALK_0, palette),
    bakeSprite(HERO_WALK_1, palette),
    bakeSprite(HERO_WALK_2, palette),
    bakeSprite(HERO_WALK_1, palette),
  ];
}

export function getPixelSpriteAtlas(): PixelSpriteAtlas {
  if (cachedAtlas) return cachedAtlas;
  const blueWalk = bakeHeroWalkSet(HERO_PALETTE_BLUE);
  cachedAtlas = {
    heroIdle: [
      bakeSprite(HERO_IDLE_0, HERO_PALETTE_BLUE),
      bakeSprite(HERO_IDLE_1, HERO_PALETTE_BLUE),
    ],
    heroWalk: blueWalk,
    heroAttack: bakeSprite(HERO_ATTACK, HERO_PALETTE_BLUE),
    heroGuard: bakeSprite(HERO_GUARD, HERO_PALETTE_BLUE),
    rivalsWalk: [
      blueWalk,
      bakeHeroWalkSet(HERO_PALETTE_EMERALD),
      bakeHeroWalkSet(HERO_PALETTE_CRIMSON),
      bakeHeroWalkSet(HERO_PALETTE_VIOLET),
    ],
    slimeIdle: bakeSprite(SLIME_IDLE, SLIME_PALETTE_MINT),
    slimeSquish: bakeSprite(SLIME_SQUISH, SLIME_PALETTE_MINT),
    slimeJump: bakeSprite(SLIME_JUMP, SLIME_PALETTE_MINT),
    enemySlimeIdle: bakeSprite(SLIME_IDLE, SLIME_PALETTE_ENEMY),
    enemySlimeJump: bakeSprite(SLIME_JUMP, SLIME_PALETTE_ENEMY),
    dummyIdle: bakeSprite(DUMMY_IDLE, DUMMY_PALETTE),
    dummyHit: bakeSprite(DUMMY_HIT, DUMMY_PALETTE),
    monsters: {
      goblin: bakeSprite(GOBLIN_IDLE, GOBLIN_PALETTE),
      golem: bakeSprite(GOLEM_IDLE, GOLEM_PALETTE),
      dragon: bakeSprite(DRAGON_IDLE, DRAGON_PALETTE),
    },
    batFrames: [bakeSprite(BAT_0, BAT_PALETTE), bakeSprite(BAT_1, BAT_PALETTE)],
    birdFrames: [bakeSprite(BIRD_0, BIRD_PALETTE), bakeSprite(BIRD_1, BIRD_PALETTE)],
  };
  return cachedAtlas;
}
