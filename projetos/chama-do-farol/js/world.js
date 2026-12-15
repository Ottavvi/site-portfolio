'use strict';

// =====================================================================
// Mapas
// =====================================================================
const SOLID_VILLAGE = new Set(['T', '~', '#', 'R', 'D', 'b', 'o', 'f', 'l', 'w', 'c', 's']);

function buildVillage() {
  const W = 30;
  const H = VILLAGE_MAP.length;
  const tiles = VILLAGE_MAP.map((r) => r.padEnd(W, '.').slice(0, W).split(''));
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) tiles[y][x] = 'T';
    }
  }
  const entities = VILLAGE_NPCS.map((n) => ({ ...n, type: 'npc', seed: n.x * 1.7 }));
  for (const n of entities) if (SOLID_VILLAGE.has(tiles[n.y][n.x])) tiles[n.y][n.x] = '.';

  // Objetos altos são desenhados junto com os personagens (profundidade correta)
  const props = [];
  const lights = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const c = tiles[y][x];
      if (c === 'T') props.push({ type: 'tree', x, y, pine: hash(x, y) % 4 === 0 });
      else if (c === 'l') {
        props.push({ type: 'lamp', x, y });
        lights.push({ x: (x + 0.5) * TILE, y: y * TILE - 2, r: 40, color: '255,200,110', tx: x, ty: y });
      } else if (c === 'w') props.push({ type: 'well', x, y });
    }
  }
  return { type: 'village', w: W, h: H, tiles, entities, props, lights, name: 'Vila de Lumenvale' };
}

function isWalkable(map, x, y) {
  if (x < 0 || y < 0 || x >= map.w || y >= map.h) return false;
  const t = map.tiles[y][x];
  if (map.type === 'village') return !SOLID_VILLAGE.has(t);
  return !BLOCK_DUNGEON.has(t);
}

// =====================================================================
// Física: corpos com caixa de colisão nos pés (px, py = centro dos pés)
// =====================================================================
const PLAYER_HW = 7;
const PLAYER_H = 10;

function entFeet(e) {
  return e.px !== undefined ? { x: e.px, y: e.py } : { x: (e.x + 0.5) * TILE, y: (e.y + 1) * TILE - 4 };
}

function solidBoxes(map) {
  return map.entities
    .filter((e) => e.type !== 'enemy' && e.type !== 'unit')
    .map((e) => {
      const f = entFeet(e);
      return { x0: f.x - 11, x1: f.x + 11, y0: f.y - 10, y1: f.y + 1 };
    });
}

function boxFree(map, x, y, hw, h, solids) {
  const x0 = Math.floor((x - hw) / TILE);
  const x1 = Math.floor((x + hw - 0.01) / TILE);
  const y0 = Math.floor((y - h) / TILE);
  const y1 = Math.floor((y - 0.01) / TILE);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) if (!isWalkable(map, tx, ty)) return false;
  }
  if (solids) {
    for (const s of solids) if (x + hw > s.x0 && x - hw < s.x1 && y > s.y0 && y - h < s.y1) return false;
  }
  return true;
}

// Quando bate de frente num canto, desliza um pouco para o lado livre
// (facilita entrar em corredores e passar entre árvores).
function nudge(map, b, dx, dy, hw, h, solids, step) {
  for (let k = 1; k <= 12; k++) {
    for (const s of [-1, 1]) {
      const ox = dy ? s * k : 0;
      const oy = dx ? s * k : 0;
      if (!boxFree(map, b.px + ox + dx, b.py + oy + dy, hw, h, solids)) continue;
      const mx = Math.sign(ox) * Math.min(k, step);
      const my = Math.sign(oy) * Math.min(k, step);
      if (boxFree(map, b.px + mx, b.py + my, hw, h, solids)) return [mx, my];
    }
  }
  return [0, 0];
}

function moveBody(map, b, dx, dy, hw, h, solids) {
  let blocked = false;
  if (dx) {
    if (boxFree(map, b.px + dx, b.py, hw, h, solids)) b.px += dx;
    else {
      blocked = true;
      if (!dy) { const [mx, my] = nudge(map, b, dx, 0, hw, h, solids, Math.abs(dx)); b.px += mx; b.py += my; }
    }
  }
  if (dy) {
    if (boxFree(map, b.px, b.py + dy, hw, h, solids)) b.py += dy;
    else {
      blocked = true;
      if (!dx) { const [mx, my] = nudge(map, b, 0, dy, hw, h, solids, Math.abs(dy)); b.px += mx; b.py += my; }
    }
  }
  return blocked;
}

// =====================================================================
// Cavernas em andares empilhados
// Cada andar fica exatamente embaixo do outro: as ligações entre o andar
// n e o n+1 estão nas MESMAS coordenadas nos dois mapas.
//   escadaria : '>' (desce)         <-> '<' (sobe)
//   alçapão   : 'A' (desce)         <-> 'E' escada de mão (sobe)
//   buraco    : 'H' (cai, só desce) <-> 'U' ponto de corda (sobe com corda)
// Outras casas: '~' água, 'L' lava, 'P' coluna de pedra (não dá para passar).
// O mapa sai de uma semente: volta igual quando você retorna.
// =====================================================================
const CAVE_W = 50;
const CAVE_H = 38;
const LINK_DOWN = { stairs: '>', ladder: 'A', hole: 'H' };
const LINK_UP = { stairs: '<', ladder: 'E', hole: 'U' };
const BLOCK_DUNGEON = new Set(['#', '~', 'L', 'P']);

function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function caveSeed() {
  if (!G.cave) G.cave = { seed: Math.floor(Math.random() * 1e9), maps: {} };
  return G.cave.seed;
}

// Ligações entre o andar n e o n+1 (n = 0: a entrada que vem da vila)
const linkCache = {};
function caveLinks(n) {
  const key = `${caveSeed()}:${n}`;
  if (linkCache[key]) return linkCache[key];
  const r = mulberry32(caveSeed() * 31 + n * 977 + 13);
  const out = [];
  if (n >= LAST_FLOOR || n < 0) return (linkCache[key] = out);
  const kinds = n === 0 ? ['stairs'] : ['stairs', 'ladder', 'hole', r() < 0.55 ? 'hole' : 'ladder'];
  const avoid = n > 0 ? caveLinks(n - 1) : [];
  for (const kind of kinds) {
    for (let tries = 0; tries < 400; tries++) {
      const x = n === 0 ? 5 + Math.floor(r() * 6) : 5 + Math.floor(r() * (CAVE_W - 10));
      const y = n === 0 ? 5 + Math.floor(r() * 6) : 5 + Math.floor(r() * (CAVE_H - 10));
      const far = (o, d) => Math.abs(o.x - x) + Math.abs(o.y - y) >= d;
      if (out.every((o) => far(o, 16)) && avoid.every((o) => far(o, 8))) {
        out.push({ kind, x, y });
        break;
      }
    }
  }
  return (linkCache[key] = out);
}

function generateFloor(n) {
  const W = CAVE_W;
  const H = CAVE_H;
  const r = mulberry32(caveSeed() + n * 7919);
  const rint = (a, b) => a + Math.floor(r() * (b - a + 1));
  const rpick = (arr) => arr[Math.floor(r() * arr.length)];
  const inside = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1;

  const arrivals = caveLinks(n - 1).map((l) => ({ ...l, ch: LINK_UP[l.kind] }));
  const departures = caveLinks(n).map((l) => ({ ...l, ch: LINK_DOWN[l.kind] }));
  const required = [...arrivals, ...departures];

  const flood = (tiles, sx, sy, blocked) => {
    const seen = new Uint8Array(W * H);
    const q = [sy * W + sx];
    seen[q[0]] = 1;
    for (let i = 0; i < q.length; i++) {
      const c = q[i];
      const x = c % W;
      const y = (c / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = (y + dy) * W + x + dx;
        if (!seen[k] && !blocked(tiles[y + dy][x + dx])) { seen[k] = 1; q.push(k); }
      }
    }
    return seen;
  };
  const isWall = (c) => c === '#';

  let tiles;
  for (let attempt = 0; attempt < 6; attempt++) {
    // 1) ruído + autômato celular = paredes orgânicas
    tiles = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => (inside(x, y) && r() > 0.45 ? '.' : '#')));
    for (let it = 0; it < 5; it++) {
      const next = tiles.map((row) => row.slice());
      for (let y = 1; y < H - 1; y++) {
        for (let x = 1; x < W - 1; x++) {
          let walls = 0;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && tiles[y + dy][x + dx] === '#') walls++;
          if (walls >= 5) next[y][x] = '#';
          else if (walls <= 3) next[y][x] = '.';
        }
      }
      tiles = next;
    }
    // 2) clareira em volta de cada ligação
    const carve = (x, y) => { if (inside(x, y)) tiles[y][x] = '.'; };
    for (const p of required) {
      for (let dy = -2; dy <= 2; dy++) for (let dx = -3; dx <= 3; dx++) if ((dx * dx) / 9 + (dy * dy) / 4 <= 1.1) carve(p.x + dx, p.y + dy);
    }
    // 3) liga tudo à região principal com túneis tortuosos
    const tunnel = (ax, ay, bx, by) => {
      let x = ax;
      let y = ay;
      for (let guard = 0; guard < 500 && (x !== bx || y !== by); guard++) {
        if (r() < 0.25) {
          if (r() < 0.5) x += r() < 0.5 ? 1 : -1;
          else y += r() < 0.5 ? 1 : -1;
        } else if (Math.abs(bx - x) > Math.abs(by - y) || (Math.abs(bx - x) === Math.abs(by - y) && r() < 0.5)) x += Math.sign(bx - x);
        else y += Math.sign(by - y);
        x = clamp(x, 1, W - 2);
        y = clamp(y, 1, H - 2);
        carve(x, y);
        if (r() < 0.6) carve(x + 1, y);
        if (r() < 0.6) carve(x, y + 1);
      }
    };
    const s0 = required[0];
    const comps = [];
    const mark = new Uint8Array(W * H);
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        if (tiles[y][x] === '#' || mark[y * W + x]) continue;
        const f = flood(tiles, x, y, isWall);
        let size = 0;
        for (let i = 0; i < f.length; i++) if (f[i]) { mark[i] = 1; size++; }
        if (size >= 30) comps.push({ x, y });
      }
    }
    for (const p of [...required.slice(1), ...comps]) {
      const reg = flood(tiles, s0.x, s0.y, isWall);
      if (reg[p.y * W + p.x]) continue;
      let best = 0;
      let bd = 1e9;
      for (let i = 0; i < reg.length; i++) {
        if (!reg[i]) continue;
        const d = Math.abs((i % W) - p.x) + Math.abs(((i / W) | 0) - p.y);
        if (d < bd) { bd = d; best = i; }
      }
      tunnel(p.x, p.y, best % W, (best / W) | 0);
    }
    // 4) o que não está ligado volta a ser rocha
    const region = flood(tiles, s0.x, s0.y, isWall);
    let open = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (!region[y * W + x]) tiles[y][x] = '#';
        else open++;
      }
    }
    if (open > 520) break;
  }

  const distTo = (pts, x, y) => (pts.length ? Math.min(...pts.map((p) => Math.abs(p.x - x) + Math.abs(p.y - y))) : 99);
  const isOpen = (x, y) => inside(x, y) && tiles[y][x] === '.';
  const openCells = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (tiles[y][x] === '.') openCells.push({ x, y });

  // Água ou lava em poças, sem nunca cortar caminhos
  const liquid = n === 3 || n === 5 ? 'L' : '~';
  const pools = n === 1 ? 2 : 4 + (n >= 4 ? 2 : 0);
  const blocks = (c) => BLOCK_DUNGEON.has(c);
  const count = (seen) => seen.reduce((a, b) => a + b, 0);
  let reach = count(flood(tiles, required[0].x, required[0].y, blocks));
  for (let k = 0; k < pools * 3; k++) {
    const c = rpick(openCells);
    if (distTo(required, c.x, c.y) < 5 || tiles[c.y][c.x] !== '.') continue;
    const rx = rint(1, 3);
    const ry = rint(1, 2);
    const changed = [];
    for (let dy = -ry; dy <= ry; dy++) {
      for (let dx = -rx; dx <= rx; dx++) {
        if ((dx * dx) / (rx * rx + 0.5) + (dy * dy) / (ry * ry + 0.5) > 1) continue;
        const x = c.x + dx;
        const y = c.y + dy;
        if (isOpen(x, y)) { tiles[y][x] = liquid; changed.push([x, y]); }
      }
    }
    const seen = flood(tiles, required[0].x, required[0].y, blocks);
    const now = count(seen);
    if (!required.every((p) => seen[p.y * W + p.x]) || now < reach - changed.length - 2) {
      for (const [x, y] of changed) tiles[y][x] = '.';
    } else reach = now;
  }

  // Casas que as poças isolaram viram rocha (nada nasce num lugar inalcançável)
  {
    const seen = flood(tiles, required[0].x, required[0].y, blocks);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (tiles[y][x] === '.' && !seen[y * W + x]) tiles[y][x] = '#';
    for (let i = openCells.length - 1; i >= 0; i--) if (tiles[openCells[i].y][openCells[i].x] !== '.') openCells.splice(i, 1);
  }

  // Colunas de pedra só em áreas abertas (nunca tapam passagem)
  const props = [];
  for (const c of openCells) {
    if (tiles[c.y][c.x] !== '.' || distTo(required, c.x, c.y) < 4 || r() > 0.035) continue;
    let ok = true;
    for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && tiles[c.y + dy][c.x + dx] !== '.') { ok = false; break; }
    if (!ok) continue;
    tiles[c.y][c.x] = 'P';
    props.push({ type: 'pillar', x: c.x, y: c.y, v: r() });
  }

  // As ligações em si
  for (const p of required) tiles[p.y][p.x] = p.ch;

  const entities = [];
  const free = (x, y) => tiles[y][x] === '.' && !entities.some((e) => e.x === x && e.y === y);
  const randomSpot = (minArrive, test) => {
    for (let i = 0; i < 300; i++) {
      const c = rpick(openCells);
      if (!free(c.x, c.y)) continue;
      if (distTo(arrivals, c.x, c.y) < minArrive) continue;
      if (test && !test(c)) continue;
      return { x: c.x, y: c.y };
    }
    return null;
  };

  // Chefe no ponto mais distante das entradas
  if (n >= LAST_FLOOR && !G.flags.chama) {
    let best = openCells[0];
    let bd = -1;
    for (const c of openCells) {
      const d = distTo(arrivals, c.x, c.y);
      if (tiles[c.y][c.x] === '.' && d > bd) { bd = d; best = c; }
    }
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const x = best.x + dx;
        const y = best.y + dy;
        if (inside(x, y) && BLOCK_DUNGEON.has(tiles[y][x]) && tiles[y][x] !== '#') tiles[y][x] = '.';
      }
    }
    entities.push({ type: 'boss', x: best.x, y: best.y, shape: 'boss', color: ENEMIES.vorgath.color });
  }

  // Pontos de criaturas (reaparecem depois de um tempo)
  const pool = FLOOR_POOLS[Math.min(n, LAST_FLOOR)];
  const spawns = [];
  for (let i = 0; i < 6 + n; i++) {
    const s = randomSpot(8, (c) => spawns.every((o) => Math.abs(o.x - c.x) + Math.abs(o.y - c.y) >= 6));
    if (!s) continue;
    const size = rint(1, n === 1 ? 2 : 3);
    spawns.push({ ...s, group: Array.from({ length: size }, () => rpick(pool)) });
  }
  spawns.forEach((s, i) => entities.push(makeSpawnEnemy(s, i)));

  // Baús em cantinhos
  const nook = (c) => {
    let walls = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (tiles[c.y + dy][c.x + dx] === '#') walls++;
    return walls >= 3 && walls <= 5;
  };
  for (let i = 0; i < 3 + (n >= 3 ? 1 : 0); i++) {
    const s = randomSpot(6, nook);
    if (s) entities.push({ type: 'bau', ...s });
  }
  if (n === 2 && G.flags.gato === 'aceito' && !G.flags.comGato) {
    const s = randomSpot(10, nook);
    if (s) entities.push({ type: 'gato', ...s });
  }

  // Decoração e luzes
  const decor = [];
  const lights = [];
  const isFloor = (x, y) => y >= 0 && y < H && x >= 0 && x < W && tiles[y][x] !== '#';
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const v = r();
      const ch = tiles[y][x];
      if (ch === '#') {
        if (tiles[y + 1][x] === '.' && v < 0.05 && !decor.some((d) => d.type === 'torch' && Math.abs(d.x - x) + Math.abs(d.y - y) < 7)) {
          decor.push({ type: 'torch', x, y });
          lights.push({ x: (x + 0.5) * TILE, y: (y + 0.45) * TILE, r: 130, color: '255,150,60', flicker: true, tx: x, ty: y + 1 });
        }
        continue;
      }
      if (ch === 'L' && v < 0.3) lights.push({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE, r: 85, color: '255,110,40', flicker: true, tx: x, ty: y });
      if (ch === 'U' || ch === 'E') lights.push({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE, r: 95, color: '210,225,255', tx: x, ty: y });
      if (ch === '<') lights.push({ x: (x + 0.5) * TILE, y: (y + 0.4) * TILE, r: 80, color: '230,220,190', tx: x, ty: y });
      if (ch !== '.' || entities.some((e) => e.x === x && e.y === y)) continue;
      const nearWall = !isFloor(x - 1, y) || !isFloor(x + 1, y) || !isFloor(x, y - 1);
      if (!isFloor(x, y - 1) && !isFloor(x - 1, y) && v < 0.3) decor.push({ type: 'web', x, y, side: -1 });
      else if (!isFloor(x, y - 1) && !isFloor(x + 1, y) && v < 0.3) decor.push({ type: 'web', x, y, side: 1 });
      else if (nearWall && n >= 2 && v < 0.05) {
        decor.push({ type: 'mush', x, y });
        lights.push({ x: (x + 0.5) * TILE, y: (y + 0.7) * TILE, r: 60, color: '90,220,255', tx: x, ty: y });
      } else if (nearWall && n >= 4 && v < 0.09) {
        decor.push({ type: 'crystal', x, y });
        lights.push({ x: (x + 0.5) * TILE, y: (y + 0.6) * TILE, r: 70, color: '190,110,255', tx: x, ty: y });
      } else if (v > 0.975) decor.push({ type: 'bones', x, y });
      else if (v > 0.955 && liquid === '~') decor.push({ type: 'puddle', x, y });
      else if (v > 0.91) decor.push({ type: 'pebbles', x, y });
    }
  }

  const main = arrivals.find((a) => a.kind === 'stairs') || arrivals[0];
  return {
    type: 'dungeon',
    floor: n,
    w: W,
    h: H,
    tiles,
    entities,
    spawns,
    decor,
    lights,
    props,
    start: { x: main.x, y: main.y },
    seen: new Uint8Array(W * H),
    vis: new Uint8Array(W * H),
    name: `Caverna · Andar ${n}`,
  };
}

function makeSpawnEnemy(s, i) {
  const lead = ENEMIES[s.group[0]];
  return {
    type: 'enemy', x: s.x, y: s.y, group: s.group.slice(), shape: lead.shape, color: lead.color, stun: 0, spawnId: i,
    px: (s.x + 0.5) * TILE, py: (s.y + 1) * TILE - 4, vx: 0, vy: 0, wt: 0, idSeed: Math.random() * 10,
  };
}

// Criaturas voltam aos seus pontos se você passou um tempo longe do andar
const RESPAWN_SECONDS = 90;
function respawnFloor(map) {
  if (!map.spawns || !map.leftAt || performance.now() / 1000 - map.leftAt < RESPAWN_SECONDS) return 0;
  let n = 0;
  map.spawns.forEach((s, i) => {
    if (map.entities.some((e) => e.spawnId === i)) return;
    if (Math.abs(s.x - G.tile.x) + Math.abs(s.y - G.tile.y) < 9) return;
    map.entities.push(makeSpawnEnemy(s, i));
    n++;
  });
  return n;
}

// Campo de visão: raios do jogador até cada casa num raio R.
function computeFOV(map, px, py, R = 7 + (G.player ? Math.min(4, pm('fov')) : 0)) {
  if (map.type !== 'dungeon') return;
  map.vis.fill(0);
  for (let y = py - R; y <= py + R; y++) {
    for (let x = px - R; x <= px + R; x++) {
      if (x < 0 || y < 0 || x >= map.w || y >= map.h) continue;
      if ((x - px) ** 2 + (y - py) ** 2 > R * R + R) continue;
      if (lineClear(map, px, py, x, y)) {
        map.vis[y * map.w + x] = 1;
        map.seen[y * map.w + x] = 1;
      }
    }
  }
}

function lineClear(map, x0, y0, x1, y1) {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  while (!(x === x1 && y === y1)) {
    if (!(x === x0 && y === y0) && map.tiles[y][x] === '#') return false;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
  return true;
}

// =====================================================================
// Desenho — primitivas
// =====================================================================
function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}
function circle(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}
function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}
function rrect(ctx, x, y, w, h, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
  ctx.fill();
}
function tri(ctx, ax, ay, bx, by, cx, cy, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.lineTo(cx, cy);
  ctx.closePath();
  ctx.fill();
}

