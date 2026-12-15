'use strict';

// =====================================================================
// Cenário detalhado: vila e caverna.
// - paint*  : desenhado UMA vez na imagem do mapa (map.layer)
// - draw*   : desenhado a cada quadro (água, fumaça, flores, tochas...)
// =====================================================================
const rnd = (x, y, k = 0) => hash1(x * 374.13 + y * 91.71 + k * 13.37);

// Pedrinha com volume (luz em cima à esquerda)
function pebble(g, x, y, r, base) {
  ellipse(g, x + r * 0.25, y + r * 0.35, r * 1.05, r * 0.7, 'rgba(0,0,0,.25)');
  ellipse(g, x, y, r, r * 0.72, base);
  ellipse(g, x - r * 0.3, y - r * 0.25, r * 0.45, r * 0.28, 'rgba(255,255,255,.35)');
}

// Tufo de grama (vários fios curvos)
function grassTuft(g, x, y, s, cols, lean = 0) {
  g.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.35 + lean;
    const h = s * (0.7 + ((i * 37) % 10) / 25);
    g.strokeStyle = cols[i % cols.length];
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x + (i - 2) * 0.8, y);
    g.quadraticCurveTo(x + (i - 2) * 0.8 + Math.sin(a) * h * 0.4, y - h * 0.6, x + (i - 2) * 0.8 + Math.sin(a) * h, y - h);
    g.stroke();
  }
}

// =====================================================================
// VILA
// =====================================================================
const GRASS_BLADES = ['#4b8f3d', '#6fb455', '#3f7f35', '#86c766', '#5aa04a'];

// Base inteira de uma vez: sem emendas entre as casas do mapa
function paintVillageBase(g, map) {
  const W = map.w * TILE;
  const H = map.h * TILE;
  const base = g.createLinearGradient(0, 0, W, H);
  base.addColorStop(0, '#62ab50');
  base.addColorStop(1, '#559c46');
  g.fillStyle = base;
  g.fillRect(0, 0, W, H);
  // manchas grandes e suaves (variação natural do gramado)
  const n = map.w * map.h * 0.5;
  for (let i = 0; i < n; i++) {
    const x = rnd(i, 1) * W;
    const y = rnd(i, 2) * H;
    const r = 18 + rnd(i, 3) * 55;
    const light = rnd(i, 4) > 0.5;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, light ? 'rgba(150,205,95,.16)' : 'rgba(30,85,35,.14)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // fios de grama
  g.lineCap = 'round';
  for (let y = 0; y < map.h; y++) {
    for (let x = 0; x < map.w; x++) {
      for (let k = 0; k < 22; k++) {
        const bx = x * TILE + rnd(x, y, k) * TILE;
        const by = y * TILE + rnd(x, y, k + 40) * TILE;
        const h = 2 + rnd(x, y, k + 80) * 3;
        const lean = (rnd(x, y, k + 120) - 0.5) * 2.4;
        g.strokeStyle = GRASS_BLADES[(k + x + y) % GRASS_BLADES.length];
        g.lineWidth = 0.9;
        g.beginPath();
        g.moveTo(bx, by);
        g.quadraticCurveTo(bx + lean * 0.4, by - h * 0.6, bx + lean, by - h);
        g.stroke();
      }
      // trevos e florzinhas soltas
      const r = rnd(x, y, 7);
      if (r < 0.08) {
        const cx = x * TILE + 6 + rnd(x, y, 8) * 20;
        const cy = y * TILE + 6 + rnd(x, y, 9) * 20;
        for (let p = 0; p < 3; p++) circle(g, cx + Math.cos(p * 2.1) * 1.4, cy + Math.sin(p * 2.1) * 1.4, 1.3, '#3f8a3a');
      } else if (r < 0.13) {
        const cx = x * TILE + 6 + rnd(x, y, 8) * 20;
        const cy = y * TILE + 6 + rnd(x, y, 9) * 20;
        for (let p = 0; p < 5; p++) circle(g, cx + Math.cos(p * 1.26) * 1.1, cy + Math.sin(p * 1.26) * 1.1, 0.8, '#ffffff');
        circle(g, cx, cy, 0.7, '#ffd23f');
      }
    }
  }
  paintWaterRegion(g, map);
  map.chimneys = [];
  map.flowerTiles = [];
  map.caves = [];
}

// ---------------------------------------------------------------------
// Lago: forma única com margem de areia molhada, raso e fundo
// ---------------------------------------------------------------------
function waterShapes(map, ins) {
  const fill = new Path2D();
  const shore = new Path2D();
  const r = 11;
  const isW = (x, y) => vt(map, x, y) === '~';
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  for (let y = 0; y < map.h; y++) {
    for (let x = 0; x < map.w; x++) {
      if (!isW(x, y)) continue;
      const sx = x * TILE;
      const sy = y * TILE;
      minX = Math.min(minX, sx); minY = Math.min(minY, sy); maxX = Math.max(maxX, sx + TILE); maxY = Math.max(maxY, sy + TILE);
      const up = isW(x, y - 1), dn = isW(x, y + 1), lf = isW(x - 1, y), rt = isW(x + 1, y);
      const x0 = sx + (lf ? 0 : ins);
      const y0 = sy + (up ? 0 : ins);
      const x1 = sx + TILE - (rt ? 0 : ins);
      const y1 = sy + TILE - (dn ? 0 : ins);
      fill.roundRect(x0, y0, x1 - x0, y1 - y0, [!up && !lf ? r : 0, !up && !rt ? r : 0, !dn && !rt ? r : 0, !dn && !lf ? r : 0]);
      // contorno só nas bordas com terra
      const rr = r - ins * 0.3;
      if (!up) { shore.moveTo(sx + (lf ? 0 : r), y0); shore.lineTo(sx + TILE - (rt ? 0 : r), y0); }
      if (!dn) { shore.moveTo(sx + (lf ? 0 : r), y1); shore.lineTo(sx + TILE - (rt ? 0 : r), y1); }
      if (!lf) { shore.moveTo(x0, sy + (up ? 0 : r)); shore.lineTo(x0, sy + TILE - (dn ? 0 : r)); }
      if (!rt) { shore.moveTo(x1, sy + (up ? 0 : r)); shore.lineTo(x1, sy + TILE - (dn ? 0 : r)); }
      if (!up && !lf) { shore.moveTo(x0, sy + r); shore.arc(x0 + rr, sy + r, rr, Math.PI, Math.PI * 1.5); }
      if (!up && !rt) { shore.moveTo(x1 - rr, y0); shore.arc(x1 - rr, sy + r, rr, Math.PI * 1.5, TAU); }
      if (!dn && !rt) { shore.moveTo(x1, sy + TILE - r); shore.arc(x1 - rr, sy + TILE - r, rr, 0, Math.PI / 2); }
      if (!dn && !lf) { shore.moveTo(x0 + rr, y1); shore.arc(x0 + rr, sy + TILE - r, rr, Math.PI / 2, Math.PI); }
    }
  }
  return { fill, shore, box: [minX, minY, maxX, maxY] };
}

function paintWaterRegion(g, map) {
  const sand = waterShapes(map, 0);
  if (sand.box[0] > sand.box[2]) return;
  const water = waterShapes(map, 4);
  const [x0, y0, x1, y1] = sand.box;
  // areia
  g.fillStyle = '#d8c48e';
  g.fill(sand.fill);
  g.save();
  g.clip(sand.fill);
  for (let i = 0; i < 160; i++) {
    const x = x0 + rnd(i, 3, 1) * (x1 - x0);
    const y = y0 + rnd(i, 4, 1) * (y1 - y0);
    circle(g, x, y, 0.6 + rnd(i, 5, 1), rnd(i, 6, 1) > 0.5 ? 'rgba(150,120,70,.35)' : 'rgba(255,250,220,.4)');
  }
  // areia molhada perto da água
  g.strokeStyle = 'rgba(120,95,55,.35)';
  g.lineWidth = 7;
  g.stroke(water.shore);
  g.restore();
  // água: fundo escuro no centro, mais clara na beira
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const deep = g.createRadialGradient(cx, cy, 4, cx, cy, Math.max(x1 - x0, y1 - y0) * 0.6);
  deep.addColorStop(0, '#1f4f95');
  deep.addColorStop(1, '#3a86cf');
  g.fillStyle = deep;
  g.fill(water.fill);
  g.save();
  g.clip(water.fill);
  g.strokeStyle = 'rgba(110,210,220,.35)';
  g.lineWidth = 12;
  g.stroke(water.shore);
  g.strokeStyle = 'rgba(0,20,60,.25)';
  g.lineWidth = 3;
  g.translate(0, 2);
  g.stroke(water.shore); // sombra da margem
  g.restore();
  // pedrinhas na margem e vitórias-régias
  for (let y = 0; y < map.h; y++) {
    for (let x = 0; x < map.w; x++) {
      if (vt(map, x, y) !== '~') continue;
      const all = ['~'].includes(vt(map, x - 1, y)) && vt(map, x + 1, y) === '~' && vt(map, x, y - 1) === '~' && vt(map, x, y + 1) === '~';
      if (!all && rnd(x, y, 3) < 0.6) pebble(g, x * TILE + 4 + rnd(x, y, 4) * 24, y * TILE + (vt(map, x, y - 1) === '~' ? 28 : 3), 1.6, '#9a96a4');
      if (all && rnd(x, y, 5) < 0.5) {
        const lx = x * TILE + 8 + rnd(x, y, 6) * 16;
        const ly = y * TILE + 8 + rnd(x, y, 7) * 16;
        ellipse(g, lx + 1, ly + 1.5, 5.5, 3.8, 'rgba(0,30,60,.3)');
        g.fillStyle = '#4f9a45';
        g.beginPath();
        g.moveTo(lx, ly);
        g.ellipse(lx, ly, 5.5, 3.8, 0, 0.3, TAU - 0.1);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(30,80,30,.6)';
        g.lineWidth = 0.4;
        g.beginPath();
        for (let k = 0; k < 4; k++) { g.moveTo(lx, ly); g.lineTo(lx + Math.cos(1 + k * 1.4) * 4.5, ly + Math.sin(1 + k * 1.4) * 3); }
        g.stroke();
        if (rnd(x, y, 8) < 0.5) {
          for (let p = 0; p < 6; p++) circle(g, lx - 1 + Math.cos(p) * 1.4, ly - 1.5 + Math.sin(p) * 1, 1.2, p % 2 ? '#ffb3d1' : '#ffd6e6');
          circle(g, lx - 1, ly - 1.6, 0.7, '#ffe066');
        }
      }
    }
  }
  map.water = water;
}

function roofColor(x, y) {
  if (y < 10) return x < 15 ? ['#b4442f', '#7f2a18', '#e07a5a'] : ['#3f6fb0', '#26487a', '#6f9de0'];
  return ['#6d8f3a', '#4a6626', '#9cc060'];
}

const isHouse = (c) => c === '#' || c === 'D';

function paintVillageTile(g, map, x, y) {
  const ch = vt(map, x, y);
  const sx = x * TILE;
  const sy = y * TILE;
  const h = hash(x, y);

  if (ch === '=') paintPath(g, map, x, y);
  else if (ch === '#' || ch === 'D') paintHouseWall(g, map, x, y, ch === 'D');
  else if (ch === 'R') paintRoof(g, map, x, y);
  else if (ch === ',') map.flowerTiles.push({ x, y });
  else if (ch === 'b') paintBush(g, sx, sy, h);
  else if (ch === 'o') paintRock(g, sx, sy, h);
  else if (ch === 'f') paintFence(g, map, x, y);
  else if (ch === 'c') paintCrates(g, sx, sy);
  else if (ch === 's') paintSign(g, sx, sy);
  else if (ch === '>') paintCaveMouth(g, map, sx, sy);
  else if (ch === 'T' || ch === 'l' || ch === 'w') {
    g.save();
    g.translate(sx + 16, sy + 28);
    groundShadow(g, ch === 'T' ? 17 : 12, 5, 0.38);
    g.restore();
  }
}

// ---------------------------------------------------------------------
// Caminho de terra
// ---------------------------------------------------------------------
function paintPath(g, map, x, y) {
  const sx = x * TILE;
  const sy = y * TILE;
  const e = roundedTile(g, map, x, y, (c) => c === '=' || c === '>', '#c9a36a');
  g.save();
  g.beginPath();
  g.rect(sx, sy, TILE, TILE);
  g.clip();
  // terra com variação
  for (let k = 0; k < 30; k++) {
    const px = sx + rnd(x, y, k) * TILE;
    const py = sy + rnd(x, y, k + 50) * TILE;
    const r = 0.5 + rnd(x, y, k + 100) * 1.3;
    circle(g, px, py, r, rnd(x, y, k + 150) > 0.5 ? 'rgba(140,100,55,.4)' : 'rgba(240,215,165,.45)');
  }
  // sulcos de rodas na direção do caminho
  const horiz = e.lf || e.rt;
  g.strokeStyle = 'rgba(130,95,55,.28)';
  g.lineWidth = 2;
  g.beginPath();
  if (horiz) { g.moveTo(sx, sy + 11); g.lineTo(sx + TILE, sy + 11); g.moveTo(sx, sy + 21); g.lineTo(sx + TILE, sy + 21); }
  else { g.moveTo(sx + 11, sy); g.lineTo(sx + 11, sy + TILE); g.moveTo(sx + 21, sy); g.lineTo(sx + 21, sy + TILE); }
  g.stroke();
  // pedrinhas
  for (let k = 0; k < 4; k++) {
    if (rnd(x, y, k + 200) < 0.45) pebble(g, sx + 4 + rnd(x, y, k + 210) * 24, sy + 4 + rnd(x, y, k + 220) * 24, 1 + rnd(x, y, k + 230) * 1.2, k % 2 ? '#a89a88' : '#8e8478');
  }
  g.restore();
  // borda escurecida e grama invadindo
  if (!e.up) {
    const gr = g.createLinearGradient(0, sy, 0, sy + 4);
    gr.addColorStop(0, 'rgba(100,70,35,.45)');
    gr.addColorStop(1, 'rgba(100,70,35,0)');
    g.fillStyle = gr;
    g.fillRect(sx + (e.lf ? 0 : 8), sy, TILE - (e.lf ? 0 : 8) - (e.rt ? 0 : 8), 4);
  }
  if (!e.dn) { g.fillStyle = 'rgba(100,70,35,.35)'; g.fillRect(sx + (e.lf ? 0 : 8), sy + TILE - 3, TILE - (e.lf ? 0 : 8) - (e.rt ? 0 : 8), 3); }
  if (!e.lf) { g.fillStyle = 'rgba(100,70,35,.25)'; g.fillRect(sx, sy + (e.up ? 0 : 8), 2.5, TILE - (e.up ? 0 : 8) - (e.dn ? 0 : 8)); }
  if (!e.rt) { g.fillStyle = 'rgba(100,70,35,.25)'; g.fillRect(sx + TILE - 2.5, sy + (e.up ? 0 : 8), 2.5, TILE - (e.up ? 0 : 8) - (e.dn ? 0 : 8)); }
  const tufts = GRASS_BLADES;
  if (!e.up) for (let k = 0; k < 3; k++) grassTuft(g, sx + 6 + rnd(x, y, k + 300) * 20, sy + 2.5, 3.5, tufts);
  if (!e.dn) for (let k = 0; k < 3; k++) grassTuft(g, sx + 6 + rnd(x, y, k + 310) * 20, sy + TILE + 1, 3.5, tufts);
  if (!e.lf) for (let k = 0; k < 3; k++) grassTuft(g, sx + 1.5, sy + 8 + rnd(x, y, k + 320) * 20, 3, tufts, 0.6);
  if (!e.rt) for (let k = 0; k < 3; k++) grassTuft(g, sx + TILE - 1.5, sy + 8 + rnd(x, y, k + 330) * 20, 3, tufts, -0.6);
}

// ---------------------------------------------------------------------
// Casas em enxaimel
// ---------------------------------------------------------------------
function houseBounds(map, x, y) {
  let x0 = x;
  let x1 = x;
  while (isHouse(vt(map, x0 - 1, y))) x0--;
  while (isHouse(vt(map, x1 + 1, y))) x1++;
  let y1 = y;
  while (isHouse(vt(map, x, y1 + 1))) y1++;
  let y0 = y;
  while (isHouse(vt(map, x, y0 - 1))) y0--;
  return { x0, x1, y0, y1 };
}

function paintHouseWall(g, map, x, y, door) {
  const sx = x * TILE;
  const sy = y * TILE;
  const B = houseBounds(map, x, y);
  const [, dark] = roofColor(x, y);
  const bottom = y === B.y1;
  // reboco
  const pl = g.createLinearGradient(0, sy, 0, sy + TILE);
  pl.addColorStop(0, '#efe1bf');
  pl.addColorStop(1, '#ddc9a0');
  g.fillStyle = pl;
  g.fillRect(sx, sy, TILE, TILE);
  for (let k = 0; k < 14; k++) circle(g, sx + rnd(x, y, k) * TILE, sy + rnd(x, y, k + 20) * TILE, 0.5 + rnd(x, y, k + 40) * 1.2, 'rgba(160,130,90,.18)');
  // vigas de madeira
  const beam = '#5a3a20';
  const beamL = '#7a5232';
  g.fillStyle = beam;
  if (y === B.y0) g.fillRect(sx, sy, TILE, 3);
  g.fillRect(sx, sy + TILE - 3, TILE, 3);
  if (x === B.x0) g.fillRect(sx, sy, 4, TILE);
  if (x === B.x1) g.fillRect(sx + TILE - 4, sy, 4, TILE);
  if ((x - B.x0) % 2 === 0 && x !== B.x0) g.fillRect(sx - 1.5, sy, 3, TILE);
  g.fillStyle = beamL;
  g.fillRect(sx, sy + TILE - 3, TILE, 0.8);
  // mão-francesa diagonal nas casas sem janela
  if (!door && hash(x, y) % 2 === 1 && !bottom) {
    g.strokeStyle = beam;
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(sx + 2, sy + TILE - 3);
    g.lineTo(sx + TILE - 2, sy + 3);
    g.stroke();
  }
  // base de pedra
  if (bottom) {
    g.fillStyle = '#8a8478';
    g.fillRect(sx, sy + TILE - 7, TILE, 7);
    for (let i = 0; i < 4; i++) {
      const bx = sx + i * 8 + (y % 2) * 4 - 4;
      rrect(g, bx + 0.5, sy + TILE - 6.5, 7, 6, 1.2, i % 2 ? '#a39d90' : '#958f83');
      g.fillStyle = 'rgba(255,255,255,.25)';
      g.fillRect(bx + 1.2, sy + TILE - 6, 5.5, 0.8);
    }
  }
  // sombra do beiral
  if (vt(map, x, y - 1) === 'R') {
    const sh = g.createLinearGradient(0, sy, 0, sy + 10);
    sh.addColorStop(0, 'rgba(40,20,10,.45)');
    sh.addColorStop(1, 'rgba(40,20,10,0)');
    g.fillStyle = sh;
    g.fillRect(sx, sy, TILE, 10);
  }

  if (door) {
    // degrau, porta em arco de tábuas, dobradiças
    rrect(g, sx + 3, sy + TILE - 3, 26, 4, 1, '#9a948a');
    rrect(g, sx + 5.5, sy + 3, 21, 27, [10, 10, 0, 0], '#3a2412');
    const dg = g.createLinearGradient(sx + 7, 0, sx + 25, 0);
    dg.addColorStop(0, '#8a5a30');
    dg.addColorStop(1, '#5e3a1c');
    g.fillStyle = dg;
    g.beginPath();
    g.roundRect(sx + 7, sy + 5, 18, 25, [9, 9, 0, 0]);
    g.fill();
    g.strokeStyle = 'rgba(40,20,8,.6)';
    g.lineWidth = 0.7;
    g.beginPath();
    for (const bx of [11.5, 16, 20.5]) { g.moveTo(sx + bx, sy + 6); g.lineTo(sx + bx, sy + 30); }
    g.stroke();
    g.fillStyle = '#2e2a2a';
    for (const by of [10, 23]) {
      g.fillRect(sx + 7, sy + by, 9, 1.6);
      circle(g, sx + 15.5, sy + by + 0.8, 1.1, '#2e2a2a');
    }
    circle(g, sx + 21.5, sy + 18, 1.5, '#e0b03a');
    circle(g, sx + 21.1, sy + 17.6, 0.5, '#fff3b0');
    // janelinha redonda na porta
    circle(g, sx + 16, sy + 11, 2.6, '#3a2412');
    circle(g, sx + 16, sy + 11, 2, '#f7d488');
  } else if (hash(x, y) % 2 === 0) {
    // janela com venezianas e floreira
    const wx = sx + 8;
    const wy = sy + 6;
    rrect(g, wx - 5, wy - 1, 4.5, 15, 0.8, dark);
    rrect(g, wx + 16.5, wy - 1, 4.5, 15, 0.8, dark);
    g.fillStyle = 'rgba(0,0,0,.25)';
    for (const ox of [wx - 5, wx + 16.5]) for (let i = 0; i < 4; i++) g.fillRect(ox + 0.5, wy + 1 + i * 3.4, 3.5, 0.7);
    rrect(g, wx - 1, wy - 1.5, 18, 16, 1.5, '#4a2e18');
    const gl = g.createLinearGradient(0, wy, 0, wy + 13);
    gl.addColorStop(0, '#ffeeb8');
    gl.addColorStop(1, '#f0a850');
    g.fillStyle = gl;
    g.fillRect(wx, wy, 16, 13);
    // cortininhas
    g.fillStyle = 'rgba(220,90,80,.55)';
    g.beginPath();
    g.moveTo(wx, wy);
    g.quadraticCurveTo(wx + 4, wy + 5, wx + 1.5, wy + 13);
    g.lineTo(wx, wy + 13);
    g.moveTo(wx + 16, wy);
    g.quadraticCurveTo(wx + 12, wy + 5, wx + 14.5, wy + 13);
    g.lineTo(wx + 16, wy + 13);
    g.fill();
    g.fillStyle = '#4a2e18';
    g.fillRect(wx + 7.3, wy, 1.4, 13);
    g.fillRect(wx, wy + 6, 16, 1.4);
    g.fillStyle = 'rgba(255,255,255,.45)';
    g.beginPath();
    g.moveTo(wx + 2, wy + 5);
    g.lineTo(wx + 5, wy + 1);
    g.lineTo(wx + 6.5, wy + 1);
    g.lineTo(wx + 3.5, wy + 5);
    g.fill();
    // floreira
    rrect(g, wx - 2, wy + 14, 20, 4, 1, '#7a4a26');
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.fillRect(wx - 2, wy + 17, 20, 1);
    for (let i = 0; i < 6; i++) {
      const fx = wx + 0.5 + i * 3;
      circle(g, fx, wy + 13.5, 1.8, '#3f8a3a');
      circle(g, fx + 0.3, wy + 12.6, 1.2, ['#e05a6a', '#ffd23f', '#ffffff', '#b38bff'][(i + x) % 4]);
    }
  }
}

function paintRoof(g, map, x, y) {
  const sx = x * TILE;
  const sy = y * TILE;
  const [base, dark, light] = roofColor(x, y);
  const left = vt(map, x - 1, y) !== 'R';
  const right = vt(map, x + 1, y) !== 'R';
  const gr = g.createLinearGradient(0, sy, 0, sy + TILE);
  gr.addColorStop(0, light);
  gr.addColorStop(0.3, base);
  gr.addColorStop(1, dark);
  g.fillStyle = gr;
  g.fillRect(sx, sy - 6, TILE, TILE + 10);
  // telhas em escama, fileira por fileira
  for (let row = 0; row < 5; row++) {
    const yy = sy - 6 + row * 8;
    const off = (row % 2) * 4;
    for (let i = -1; i < 5; i++) {
      const tx = sx + off + i * 8;
      const tg = g.createLinearGradient(0, yy, 0, yy + 8);
      tg.addColorStop(0, shadeColor(base, 1.12 - row * 0.05));
      tg.addColorStop(1, shadeColor(base, 0.75 - row * 0.03));
      g.fillStyle = tg;
      g.beginPath();
      g.moveTo(tx, yy);
      g.lineTo(tx + 8, yy);
      g.lineTo(tx + 8, yy + 5);
      g.arc(tx + 4, yy + 5, 4, 0, Math.PI);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(0,0,0,.25)';
      g.lineWidth = 0.6;
      g.beginPath();
      g.arc(tx + 4, yy + 5, 4, 0.1, Math.PI - 0.1);
      g.stroke();
      if (rnd(x * 7 + i, y * 5 + row) < 0.08) {
        g.fillStyle = 'rgba(90,140,60,.45)'; // musgo
        g.beginPath();
        g.arc(tx + 4, yy + 5, 3, 0, Math.PI);
        g.fill();
      }
    }
  }
  // cumeeira
  rrect(g, sx - 0.5, sy - 8, TILE + 1, 4, 2, shadeColor(light, 0.95));
  g.fillStyle = 'rgba(255,255,255,.3)';
  g.fillRect(sx, sy - 7.5, TILE, 1);
  // beiral projetando sombra
  g.fillStyle = shadeColor(dark, 0.7);
  g.fillRect(sx, sy + TILE - 2, TILE, 3);
  if (left) {
    const s = g.createLinearGradient(sx, 0, sx + 6, 0);
    s.addColorStop(0, 'rgba(0,0,0,.3)');
    s.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = s;
    g.fillRect(sx, sy - 8, 6, TILE + 10);
  }
  if (right) {
    const s = g.createLinearGradient(sx + TILE - 6, 0, sx + TILE, 0);
    s.addColorStop(0, 'rgba(0,0,0,0)');
    s.addColorStop(1, 'rgba(0,0,0,.4)');
    g.fillStyle = s;
    g.fillRect(sx + TILE - 6, sy - 8, 6, TILE + 10);
  }
  // chaminé na segunda telha de cada telhado
  if (vt(map, x - 1, y) === 'R' && vt(map, x - 2, y) !== 'R') {
    const cx = sx + 10;
    const top = sy - 14;
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.fillRect(cx + 9, top + 6, 4, 14);
    g.fillStyle = '#8a5040';
    g.fillRect(cx, top, 10, 20);
    for (let r = 0; r < 5; r++) {
      g.fillStyle = 'rgba(0,0,0,.25)';
      g.fillRect(cx, top + r * 4 + 3.5, 10, 0.6);
      g.fillRect(cx + ((r % 2) ? 3 : 6.5), top + r * 4, 0.6, 3.5);
    }
    g.fillStyle = 'rgba(255,255,255,.15)';
    g.fillRect(cx, top, 2, 20);
    rrect(g, cx - 1.5, top - 2.5, 13, 3.5, 1, '#5a3028');
    ellipse(g, cx + 5, top - 1.5, 4, 1, '#1a1010');
    map.chimneys.push({ x: cx + 5, y: top - 2 });
  }
}

// ---------------------------------------------------------------------
// Arbustos, pedras, cerca, caixotes, placa e caverna
// ---------------------------------------------------------------------
function leafClump(g, x, y, r, c1, c2) {
  const gr = g.createRadialGradient(x - r * 0.4, y - r * 0.5, r * 0.1, x, y, r);
  gr.addColorStop(0, c2);
  gr.addColorStop(1, c1);
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
}

function paintBush(g, sx, sy, h) {
  ellipse(g, sx + 16, sy + 28, 14, 4, 'rgba(0,0,0,.28)');
  const clumps = [[9, 20, 8], [23, 20, 8], [16, 22, 8], [12, 13, 8], [21, 13, 7.5], [16, 9, 7]];
  for (const [x, y, r] of clumps) leafClump(g, sx + x, sy + y, r, '#24592a', '#4f9c45');
  // folhinhas
  for (let k = 0; k < 18; k++) {
    const a = rnd(sx, sy, k) * TAU;
    const d = rnd(sx, sy, k + 30) * 11;
    ellipse(g, sx + 16 + Math.cos(a) * d, sy + 16 + Math.sin(a) * d * 0.8, 1.6, 1, k % 3 ? 'rgba(120,190,90,.6)' : 'rgba(20,60,25,.5)');
  }
  for (let k = 0; k < 6; k++) {
    const bx = sx + 7 + ((h >>> (k * 3)) % 18);
    const by = sy + 10 + ((h >>> (k * 3 + 7)) % 13);
    circle(g, bx, by, 1.7, '#c0283b');
    circle(g, bx - 0.5, by - 0.5, 0.6, '#ffb0b8');
  }
}

function paintRock(g, sx, sy, h) {
  ellipse(g, sx + 16, sy + 27, 14, 4.5, 'rgba(0,0,0,.3)');
  const facets = [
    [[4, 27], [6, 15], [14, 8], [16, 18], [12, 27]],
    [[14, 8], [24, 10], [29, 20], [16, 18]],
    [[12, 27], [16, 18], [29, 20], [28, 27]],
  ];
  const cols = ['#7c7988', '#a9a6b3', '#646170'];
  facets.forEach((f, i) => {
    g.fillStyle = cols[i];
    g.beginPath();
    f.forEach(([x, y], j) => (j ? g.lineTo(sx + x, sy + y) : g.moveTo(sx + x, sy + y)));
    g.closePath();
    g.fill();
  });
  g.strokeStyle = 'rgba(30,28,40,.5)';
  g.lineWidth = 0.7;
  g.beginPath();
  g.moveTo(sx + 18, sy + 13); g.lineTo(sx + 20, sy + 17); g.lineTo(sx + 19, sy + 22);
  g.stroke();
  // musgo no topo
  for (let k = 0; k < 5; k++) circle(g, sx + 10 + k * 3, sy + 10 + Math.abs(k - 2) * 1.5, 2, k % 2 ? '#5b8f45' : '#6faa52');
  for (let k = 0; k < 3; k++) pebble(g, sx + 3 + k * 11 + (h % 4), sy + 29, 1.3, '#8e8a98');
  grassTuft(g, sx + 4, sy + 28, 4, GRASS_BLADES);
  grassTuft(g, sx + 28, sy + 28, 4, GRASS_BLADES);
}

function paintFence(g, map, x, y) {
  const sx = x * TILE;
  const sy = y * TILE;
  ellipse(g, sx + 16, sy + 27, 16, 3, 'rgba(0,0,0,.2)');
  const rail = (yy) => {
    const gr = g.createLinearGradient(0, sy + yy, 0, sy + yy + 3.5);
    gr.addColorStop(0, '#b07a42');
    gr.addColorStop(1, '#6b4423');
    g.fillStyle = gr;
    g.fillRect(sx - 1, sy + yy, TILE + 2, 3.5);
    g.strokeStyle = 'rgba(60,35,15,.4)';
    g.lineWidth = 0.4;
    g.beginPath();
    g.moveTo(sx + 2, sy + yy + 1.5);
    g.lineTo(sx + 12, sy + yy + 1.8);
    g.moveTo(sx + 18, sy + yy + 2);
    g.lineTo(sx + 29, sy + yy + 1.6);
    g.stroke();
  };
  rail(12);
  rail(19);
  for (const px of [4, 20]) {
    const pg = g.createLinearGradient(sx + px, 0, sx + px + 4.5, 0);
    pg.addColorStop(0, '#9a6636');
    pg.addColorStop(1, '#5a381c');
    g.fillStyle = pg;
    g.beginPath();
    g.moveTo(sx + px, sy + 27);
    g.lineTo(sx + px, sy + 9);
    g.lineTo(sx + px + 2.25, sy + 6);
    g.lineTo(sx + px + 4.5, sy + 9);
    g.lineTo(sx + px + 4.5, sy + 27);
    g.closePath();
    g.fill();
    circle(g, sx + px + 2.2, sy + 13.7, 0.6, '#3a3a3a');
    circle(g, sx + px + 2.2, sy + 20.7, 0.6, '#3a3a3a');
  }
  grassTuft(g, sx + 6, sy + 28, 5, GRASS_BLADES);
  grassTuft(g, sx + 22, sy + 28, 4, GRASS_BLADES);
}

function paintCrates(g, sx, sy) {
  ellipse(g, sx + 16, sy + 28, 15, 3.5, 'rgba(0,0,0,.28)');
  for (const [bx, by, s] of [[3, 14, 14], [16, 16, 12], [8, 2, 12]]) {
    const gr = g.createLinearGradient(0, sy + by, 0, sy + by + s);
    gr.addColorStop(0, '#c08a4a');
    gr.addColorStop(1, '#8a5a2b');
    g.fillStyle = gr;
    g.fillRect(sx + bx, sy + by, s, s);
    g.strokeStyle = 'rgba(70,40,15,.45)';
    g.lineWidth = 0.5;
    g.beginPath();
    for (let i = 1; i < 3; i++) { g.moveTo(sx + bx, sy + by + (s * i) / 3); g.lineTo(sx + bx + s, sy + by + (s * i) / 3); }
    g.stroke();
    g.strokeStyle = '#5a3a1c';
    g.lineWidth = 1.6;
    g.strokeRect(sx + bx + 0.8, sy + by + 0.8, s - 1.6, s - 1.6);
    g.beginPath();
    g.moveTo(sx + bx + 1.5, sy + by + 1.5);
    g.lineTo(sx + bx + s - 1.5, sy + by + s - 1.5);
    g.stroke();
    for (const [cx, cy] of [[1.5, 1.5], [s - 1.5, 1.5], [1.5, s - 1.5], [s - 1.5, s - 1.5]]) circle(g, sx + bx + cx, sy + by + cy, 0.7, '#c8c8c8');
  }
  // saco de grãos ao lado
  ellipse(g, sx + 28, sy + 25, 3.5, 4.5, '#d8c49a');
  g.fillStyle = '#a89068';
  g.fillRect(sx + 26.5, sy + 20, 3, 1.5);
}

function paintSign(g, sx, sy) {
  ellipse(g, sx + 16, sy + 28, 8, 2.5, 'rgba(0,0,0,.25)');
  g.fillStyle = '#5a381c';
  g.fillRect(sx + 14, sy + 12, 4, 16);
  g.fillStyle = 'rgba(255,255,255,.15)';
  g.fillRect(sx + 14, sy + 12, 1, 16);
  // placa em forma de seta
  const pg = g.createLinearGradient(0, sy + 3, 0, sy + 16);
  pg.addColorStop(0, '#c8955a');
  pg.addColorStop(1, '#8a5a2b');
  g.fillStyle = pg;
  g.beginPath();
  g.moveTo(sx + 2, sy + 4);
  g.lineTo(sx + 24, sy + 4);
  g.lineTo(sx + 30, sy + 10);
  g.lineTo(sx + 24, sy + 16);
  g.lineTo(sx + 2, sy + 16);
  g.closePath();
  g.fill();
  g.strokeStyle = '#4a2e18';
  g.lineWidth = 0.8;
  g.stroke();
  g.fillStyle = '#3a2210';
  g.font = '9px VT323, monospace';
  g.textAlign = 'center';
  g.fillText('CAVERNA', sx + 14.5, sy + 13);
  circle(g, sx + 4.5, sy + 10, 0.7, '#2e2a2a');
}

function paintCaveMouth(g, map, sx, sy) {
  ellipse(g, sx + 16, sy + 31, 20, 5, 'rgba(0,0,0,.35)');
  // pedras do arco
  const rocks = [[0, 28, 7], [2, 18, 7], [6, 9, 7.5], [14, 4, 7.5], [22, 7, 7.5], [28, 15, 7], [31, 26, 7], [9, 2, 5], [20, 1, 5]];
  for (const [x, y, r] of rocks) {
    const gr = g.createRadialGradient(sx + x - r * 0.3, sy + y - r * 0.4, 1, sx + x, sy + y, r);
    gr.addColorStop(0, '#a6a2b0');
    gr.addColorStop(1, '#55525e');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(sx + x, sy + y, r, 0, TAU);
    g.fill();
  }
  // boca escura com profundidade
  const hole = g.createRadialGradient(sx + 16, sy + 30, 2, sx + 16, sy + 24, 16);
  hole.addColorStop(0, '#000000');
  hole.addColorStop(0.7, '#0c0814');
  hole.addColorStop(1, '#2a2434');
  g.fillStyle = hole;
  g.beginPath();
  g.moveTo(sx + 5, sy + 32);
  g.quadraticCurveTo(sx + 5, sy + 12, sx + 16, sy + 10);
  g.quadraticCurveTo(sx + 27, sy + 12, sx + 27, sy + 32);
  g.closePath();
  g.fill();
  // cipós pendurados
  g.strokeStyle = '#3f7a35';
  g.lineWidth = 1;
  for (const [x, len] of [[8, 9], [13, 6], [22, 10], [25, 5]]) {
    g.beginPath();
    g.moveTo(sx + x, sy + 10);
    g.quadraticCurveTo(sx + x + 1.5, sy + 10 + len / 2, sx + x - 0.5, sy + 10 + len);
    g.stroke();
    for (let i = 2; i < len; i += 3) ellipse(g, sx + x + (i % 2 ? 1 : -1), sy + 10 + i, 1.4, 0.8, '#5aa04a');
  }
  map.caves.push({ x: sx + 16, y: sy + 26 });
}

// ---------------------------------------------------------------------
// Árvores, postes e poço (desenhados junto com os personagens)
// ---------------------------------------------------------------------
function drawTree(ctx, p, cx, by, t) {
  const ph = p.x * 0.7 + p.y * 1.3;
  const sway = Math.sin(t * 1.2 + ph) * 1.4 + Math.sin(t * 2.7 + ph) * 0.4;
  // tronco com raízes e casca
  const tg = ctx.createLinearGradient(cx - 4, 0, cx + 4, 0);
  tg.addColorStop(0, '#7a4e2a');
  tg.addColorStop(1, '#3e2614');
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(cx - 6, by - 1);
  ctx.quadraticCurveTo(cx - 3, by - 4, cx - 3, by - 10);
  ctx.lineTo(cx - 2.5 + sway * 0.2, by - 20);
  ctx.lineTo(cx + 2.5 + sway * 0.2, by - 20);
  ctx.lineTo(cx + 3, by - 10);
  ctx.quadraticCurveTo(cx + 3, by - 4, cx + 7, by - 1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,15,5,.5)';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(cx - 1, by - 3); ctx.lineTo(cx - 0.5, by - 12);
  ctx.moveTo(cx + 1.5, by - 6); ctx.lineTo(cx + 1.2, by - 16);
  ctx.stroke();

  if (p.pine) {
    for (let i = 0; i < 4; i++) {
      const w = 17 - i * 3.6;
      const y = by - 10 - i * 8.5;
      const s = sway * (0.3 + i * 0.25);
      const gr = ctx.createLinearGradient(cx - w, 0, cx + w, 0);
      gr.addColorStop(0, i % 2 ? '#2f7048' : '#28623e');
      gr.addColorStop(1, '#143a24');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(cx - w + s, y);
      // borda serrilhada de agulhas
      for (let k = 0; k <= 8; k++) ctx.lineTo(cx - w + s + (k * w * 2) / 8, y + (k % 2 ? 2.5 : 0));
      ctx.lineTo(cx + s * 1.3, y - 15);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,200,140,.25)';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(cx + s * 1.3, y - 14);
      ctx.lineTo(cx - w * 0.6 + s, y - 1);
      ctx.stroke();
    }
    return;
  }
  // copa: tufos do fundo (escuros) para a frente (claros), cada um balança um pouco diferente
  const top = by - 30;
  const layers = [
    [[-10, 6, 10], [10, 6, 10], [0, 8, 10], [-14, -1, 7], [14, 0, 7]],
    [[-7, -2, 10], [7, -1, 10], [0, -6, 11], [-11, 3, 7]],
    [[-4, -9, 8], [5, -10, 7], [-1, 1, 8], [8, 4, 6]],
    [[-5, -13, 4.5], [2, -14, 4], [-8, -5, 4]],
  ];
  const cols = [['#1f4d22', '#2e6a2e'], ['#2a6a2c', '#3f8a3a'], ['#3a8436', '#5aa84a'], ['#55a248', '#86c866']];
  layers.forEach((L, li) => {
    for (const [dx, dy, r] of L) {
      const s = sway * (0.6 + li * 0.25) + Math.sin(t * 3 + dx + ph) * 0.25 * li;
      leafClump(ctx, cx + dx + s, top + dy, r, cols[li][0], cols[li][1]);
    }
  });
  // textura de folhas
  ctx.fillStyle = 'rgba(160,220,120,.35)';
  for (let k = 0; k < 10; k++) {
    const a = rnd(p.x, p.y, k) * TAU;
    const d = rnd(p.x, p.y, k + 9) * 12;
    ctx.beginPath();
    ctx.ellipse(cx + Math.cos(a) * d + sway * 1.1, top - 3 + Math.sin(a) * d * 0.8, 1.6, 0.9, a, 0, TAU);
    ctx.fill();
  }
  if ((p.x + p.y) % 5 === 0) {
    for (const [dx, dy] of [[5, -1], [-4, 5], [9, 6]]) {
      circle(ctx, cx + dx + sway, top + dy, 2.1, '#d42a3e');
      circle(ctx, cx + dx + sway - 0.6, top + dy - 0.6, 0.7, '#ffb0b8');
    }
  }
}

function drawLamp(ctx, cx, by, t) {
  // base e poste de ferro
  rrect(ctx, cx - 5, by - 4, 10, 4, 1, '#2a2530');
  const pg = ctx.createLinearGradient(cx - 2, 0, cx + 2, 0);
  pg.addColorStop(0, '#4a4452');
  pg.addColorStop(1, '#1f1b24');
  ctx.fillStyle = pg;
  ctx.fillRect(cx - 1.6, by - 32, 3.2, 29);
  rrect(ctx, cx - 2.6, by - 20, 5.2, 2, 0.6, '#3a3442');
  // braço com volta
  ctx.strokeStyle = '#2a2530';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx + 3, by - 30, 2.5, Math.PI, Math.PI * 2.4);
  ctx.stroke();
  // lanterna
  const f = 0.85 + Math.sin(t * 9 + cx) * 0.08 + Math.sin(t * 23 + cx) * 0.04;
  glow(ctx, cx, by - 38, 18, '#ffc870', 0.35 * f);
  rrect(ctx, cx - 6, by - 45, 12, 2.5, 1, '#2a2530');
  ctx.fillStyle = `rgba(255,${Math.round(205 * f)},120,1)`;
  ctx.beginPath();
  ctx.moveTo(cx - 5, by - 43);
  ctx.lineTo(cx + 5, by - 43);
  ctx.lineTo(cx + 4, by - 33);
  ctx.lineTo(cx - 4, by - 33);
  ctx.closePath();
  ctx.fill();
  ellipse(ctx, cx, by - 37 + Math.sin(t * 11) * 0.3, 1.6, 2.6, '#fff6d0');
  ctx.strokeStyle = '#2a2530';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(cx, by - 43); ctx.lineTo(cx, by - 33);
  ctx.moveTo(cx - 5, by - 43); ctx.lineTo(cx - 4, by - 33);
  ctx.moveTo(cx + 5, by - 43); ctx.lineTo(cx + 4, by - 33);
  ctx.stroke();
  rrect(ctx, cx - 5, by - 34, 10, 2, 0.6, '#2a2530');
  tri(ctx, cx - 7, by - 45, cx + 7, by - 45, cx, by - 51, '#2a2530');
  circle(ctx, cx, by - 51.5, 1.1, '#3a3442');
  // mariposas
  for (let i = 0; i < 2; i++) {
    const a = t * (2.4 + i) + i * 3 + cx;
    const mx = cx + Math.cos(a) * (7 + i * 2);
    const my = by - 38 + Math.sin(a * 1.7) * 5;
    const w = Math.abs(Math.sin(t * 30 + i)) * 1.4;
    ellipse(ctx, mx - w * 0.6, my, w, 0.9, 'rgba(240,230,200,.8)');
    ellipse(ctx, mx + w * 0.6, my, w, 0.9, 'rgba(240,230,200,.8)');
  }
}

function drawWell(ctx, cx, by, t) {
  // anel de pedras
  ellipse(ctx, cx, by - 4, 15, 7, '#6b6874');
  const sg = ctx.createLinearGradient(cx - 15, 0, cx + 15, 0);
  sg.addColorStop(0, '#9a97a6');
  sg.addColorStop(0.5, '#b4b1be');
  sg.addColorStop(1, '#6f6c7a');
  ctx.fillStyle = sg;
  ctx.fillRect(cx - 15, by - 11, 30, 7);
  ellipse(ctx, cx, by - 11, 15, 6, '#c2bfcb');
  ctx.strokeStyle = 'rgba(40,38,50,.45)';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  for (let i = -12; i <= 12; i += 6) { ctx.moveTo(cx + i, by - 10.5); ctx.lineTo(cx + i + (i % 12 ? 0 : 1), by - 4.5); }
  ctx.moveTo(cx - 15, by - 7.5); ctx.lineTo(cx + 15, by - 7.5);
  ctx.stroke();
  // água lá dentro
  ellipse(ctx, cx, by - 11, 11.5, 4.2, '#1b2d4a');
  ellipse(ctx, cx, by - 10.5, 9, 3, '#2f5d99');
  ctx.fillStyle = `rgba(200,230,255,${0.3 + Math.sin(t * 2) * 0.15})`;
  ctx.fillRect(cx - 4 + Math.sin(t * 1.3) * 2, by - 11, 4, 0.7);
  // postes e roldana
  for (const x of [-13, 10]) {
    const pg = ctx.createLinearGradient(cx + x, 0, cx + x + 3, 0);
    pg.addColorStop(0, '#8a5a30');
    pg.addColorStop(1, '#4a2e18');
    ctx.fillStyle = pg;
    ctx.fillRect(cx + x, by - 32, 3, 24);
  }
  ctx.fillStyle = '#5a381c';
  ctx.fillRect(cx - 11, by - 26, 22, 2.4);
  circle(ctx, cx - 12, by - 25, 1.4, '#6b4423');
  // manivela girando de leve
  const ca = t * 0.8;
  ctx.strokeStyle = '#3a3a3a';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(cx + 13, by - 25);
  ctx.lineTo(cx + 13 + Math.cos(ca) * 3, by - 25 + Math.sin(ca) * 3);
  ctx.stroke();
  // corda e balde balançando
  const sw = Math.sin(t * 1.5) * 1.5;
  ctx.strokeStyle = '#c8b08a';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(cx, by - 24);
  ctx.lineTo(cx + sw, by - 17);
  ctx.stroke();
  ctx.fillStyle = '#7a4e2a';
  ctx.beginPath();
  ctx.moveTo(cx + sw - 2.6, by - 17);
  ctx.lineTo(cx + sw + 2.6, by - 17);
  ctx.lineTo(cx + sw + 2, by - 13);
  ctx.lineTo(cx + sw - 2, by - 13);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4a4a4a';
  ctx.fillRect(cx + sw - 2.6, by - 16, 5.2, 0.6);
  // telhadinho
  const rg = ctx.createLinearGradient(0, by - 42, 0, by - 29);
  rg.addColorStop(0, '#d0644a');
  rg.addColorStop(1, '#7f2a18');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.moveTo(cx - 17, by - 29);
  ctx.lineTo(cx + 17, by - 29);
  ctx.lineTo(cx, by - 42);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,20,10,.45)';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  for (let i = 1; i < 4; i++) {
    const k = i / 4;
    ctx.moveTo(cx - 17 * (1 - k), by - 29 - 13 * k);
    ctx.lineTo(cx + 17 * (1 - k), by - 29 - 13 * k);
  }
  ctx.stroke();
  ctx.fillStyle = '#5a1e10';
  ctx.fillRect(cx - 17, by - 30, 34, 1.6);
}

function drawProp(ctx, p, cx, by, t) {
  if (p.type === 'pillar') drawPillar(ctx, p, cx, by, t);
  else if (p.type === 'tree') drawTree(ctx, p, cx, by, t);
  else if (p.type === 'lamp') drawLamp(ctx, cx, by, t);
  else if (p.type === 'well') drawWell(ctx, cx, by, t);
}

// ---------------------------------------------------------------------
// Vila: partes animadas (abaixo dos personagens)
// ---------------------------------------------------------------------
function drawVillageAnimated(ctx, map, camX, camY, t, x0, y0, x1, y1) {
  const W = VW;
  const H = VH;
  // Água
  if (map.water) {
    ctx.save();
    ctx.translate(-camX, -camY);
    ctx.clip(map.water.fill);
    const [bx0, by0, bx1, by1] = map.water.box;
    // reflexo de nuvens passando
    for (let i = 0; i < 3; i++) {
      const x = bx0 + (((t * 6 + i * 70) % (bx1 - bx0 + 80)) - 40);
      const y = by0 + 14 + i * 26;
      ellipse(ctx, x, y, 22, 5, 'rgba(255,255,255,.07)');
    }
    // brilhos ondulantes
    ctx.lineCap = 'round';
    for (let y = Math.floor(by0 / 8); y < by1 / 8; y++) {
      for (let k = 0; k < 4; k++) {
        const seed = y * 13 + k * 7;
        const x = bx0 + rnd(seed, 1) * (bx1 - bx0);
        const ph = t * 1.6 + rnd(seed, 2) * TAU;
        const a = (Math.sin(ph) + 1) / 2;
        if (a < 0.3) continue;
        ctx.strokeStyle = `rgba(255,255,255,${(a - 0.3) * 0.55})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        const ox = Math.sin(t * 0.8 + seed) * 3;
        ctx.moveTo(x - 3 + ox, y * 8);
        ctx.quadraticCurveTo(x + ox, y * 8 - 1.2, x + 3 + ox, y * 8);
        ctx.stroke();
      }
    }
    // espuma na margem, correndo devagar
    ctx.setLineDash([3, 5, 1.5, 6]);
    ctx.lineDashOffset = -t * 6;
    ctx.strokeStyle = 'rgba(255,255,255,.45)';
    ctx.lineWidth = 1.4;
    ctx.stroke(map.water.shore);
    ctx.setLineDash([]);
    // círculos de gotas / peixes
    for (let i = 0; i < 3; i++) {
      const slot = Math.floor(t / 2.3 + i * 0.37);
      const k = (t / 2.3 + i * 0.37) % 1;
      const rx = bx0 + 12 + rnd(slot, i, 1) * (bx1 - bx0 - 24);
      const ry = by0 + 12 + rnd(slot, i, 2) * (by1 - by0 - 24);
      ctx.strokeStyle = `rgba(220,240,255,${0.5 * (1 - k)})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.ellipse(rx, ry, 2 + k * 9, (2 + k * 9) * 0.45, 0, 0, TAU);
      ctx.stroke();
      if (i === 0 && k < 0.35) {
        // peixinho pulando
        const jk = k / 0.35;
        const fx = rx - 6 + jk * 12;
        const fy = ry - Math.sin(jk * Math.PI) * 7;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(-Math.cos(jk * Math.PI) * 0.9);
        ellipse(ctx, 0, 0, 2.6, 1.1, '#f0a050');
        tri(ctx, -2.2, 0, -4, -1.3, -4, 1.3, '#e08a3a');
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // Flores balançando
  for (const f of map.flowerTiles) {
    if (f.x < x0 - 1 || f.x > x1 + 1 || f.y < y0 - 1 || f.y > y1 + 1) continue;
    const cols = ['#ff8fb1', '#ffe066', '#ffffff', '#b38bff', '#ff9f5a', '#ff6b6b'];
    for (let k = 0; k < 6; k++) {
      const fx = f.x * TILE + 4 + rnd(f.x, f.y, k) * 24 - camX;
      const fy = f.y * TILE + 10 + rnd(f.x, f.y, k + 9) * 20 - camY;
      const s = Math.sin(t * 2 + fx * 0.3) * 1.4;
      const hgt = 5 + rnd(f.x, f.y, k + 20) * 3;
      ctx.strokeStyle = '#3e7a34';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.quadraticCurveTo(fx + s * 0.3, fy - hgt * 0.5, fx + s, fy - hgt);
      ctx.stroke();
      ellipse(ctx, fx + 1.4, fy - hgt * 0.4, 1.6, 0.7, '#4f9a45');
      const c = cols[(k + f.x) % cols.length];
      const px = fx + s;
      const py = fy - hgt;
      for (let p = 0; p < 5; p++) circle(ctx, px + Math.cos(p * 1.26 + t * 0.2) * 1.7, py + Math.sin(p * 1.26 + t * 0.2) * 1.5, 1.3, c);
      circle(ctx, px, py, 0.9, '#ffd23f');
    }
  }

  // Névoa fria saindo da caverna
  for (const c of map.caves) {
    const x = c.x - camX;
    const y = c.y - camY;
    if (x < -60 || y < -60 || x > W + 60 || y > H + 60) continue;
    for (let i = 0; i < 6; i++) {
      const k = (t * 0.25 + i / 6) % 1;
      circle(ctx, x + Math.sin(i * 2.3 + t * 0.5) * 6 + k * 10, y + 3 - k * 6, 3 + k * 9, `rgba(200,210,235,${0.16 * Math.sin(k * Math.PI)})`);
    }
  }
}

// Acima de tudo: fumaça das chaminés, borboletas e pássaros
function drawVillageLife(ctx, camX, camY, t) {
  const map = G.map;
  const W = VW;
  const H = VH;
  for (const c of map.chimneys || []) {
    const x = c.x - camX;
    const y = c.y - camY;
    if (x < -80 || y < -120 || x > W + 80 || y > H + 40) continue;
    for (let i = 0; i < 8; i++) {
      const k = (t * 0.22 + i / 8) % 1;
      const r = 2.5 + k * 9;
      const px = x + k * 26 + Math.sin(t * 1.3 + i) * 2 * k;
      const py = y - k * 38;
      const a = 0.35 * Math.sin(Math.min(1, k * 3) * Math.PI * 0.5) * (1 - k);
      circle(ctx, px, py, r, `rgba(225,225,230,${a})`);
      circle(ctx, px - r * 0.3, py - r * 0.3, r * 0.6, `rgba(255,255,255,${a * 0.6})`);
    }
  }
  // borboletas perto das flores
  (map.flowerTiles || []).forEach((f, i) => {
    if (i % 2) return;
    const bx = (f.x + 0.5) * TILE - camX + Math.sin(t * 0.7 + i) * 18 + Math.sin(t * 1.9 + i * 2) * 6;
    const byy = (f.y + 0.3) * TILE - camY + Math.cos(t * 0.9 + i) * 10 + Math.sin(t * 2.3 + i) * 4 - 8;
    if (bx < -20 || byy < -20 || bx > W + 20 || byy > H + 20) return;
    const flap = Math.abs(Math.sin(t * 16 + i));
    const col = ['#ffd23f', '#ff8fb1', '#9ad0ff', '#ffffff'][i % 4];
    ellipse(ctx, bx, (f.y + 0.9) * TILE - camY, 2, 0.7, 'rgba(0,0,0,.15)');
    for (const m of [-1, 1]) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(bx + m * 1.8 * flap, byy - 0.6, 1.9 * flap + 0.3, 2.2, m * 0.4, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(bx + m * 1.2 * flap, byy + 1.4, 1.2 * flap + 0.2, 1.3, -m * 0.4, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#2a1a10';
    ctx.fillRect(bx - 0.35, byy - 1.5, 0.7, 3.5);
  });
  // bando de pássaros passando de vez em quando
  const cyc = 22;
  const k = (t % cyc) / cyc;
  if (k < 0.45) {
    const p = k / 0.45;
    const fy = 60 + (Math.floor(t / cyc) % 3) * 90;
    for (let i = 0; i < 5; i++) {
      const bx = -40 + p * (W + 80) - Math.abs(i - 2) * 12;
      const byy = fy + (i - 2) * 9 + Math.sin(t * 2 + i) * 2;
      const wing = Math.sin(t * 12 + i) * 3;
      // sombra no chão
      ellipse(ctx, bx + 30, byy + 90, 3, 1, 'rgba(0,0,0,.12)');
      ctx.strokeStyle = '#2a2a36';
      ctx.lineWidth = 1.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx - 4, byy - wing);
      ctx.quadraticCurveTo(bx - 1.5, byy - 1, bx, byy);
      ctx.quadraticCurveTo(bx + 1.5, byy - 1, bx + 4, byy - wing);
      ctx.stroke();
    }
  }
}

// =====================================================================
// CAVERNA
// =====================================================================
const DUNGEON_PAL = [
  null,
  { floor: '#3a3546', floor2: '#2f2b3a', wall: '#575070', top: '#736a92', dark: '#15121d', moss: 0, grout: '#1c1926', tint: '#9a90c0' },
  { floor: '#34403a', floor2: '#2b3530', wall: '#465a50', top: '#62796e', dark: '#121815', moss: 0.45, grout: '#161d19', tint: '#8ac0a0' },
  { floor: '#423536', floor2: '#372c2d', wall: '#664848', top: '#835e5e', dark: '#1a1212', moss: 0.12, grout: '#1e1414', tint: '#d09080' },
  { floor: '#2f3648', floor2: '#272d3d', wall: '#44527a', top: '#5e6c9a', dark: '#10131c', moss: 0.22, grout: '#141824', tint: '#90a8e0' },
  { floor: '#362a42', floor2: '#2d2238', wall: '#5a3c70', top: '#7a5296', dark: '#140e1a', moss: 0, grout: '#170f20', tint: '#c090e0', runes: true },
];

function paintDungeonTile(g, map, x, y) {
  const P = DUNGEON_PAL[clamp(map.floor, 1, 5)];
  const ch = map.tiles[y][x];
  const sx = x * TILE;
  const sy = y * TILE;
  const h = hash(x, y);
  const wall = (dx, dy) => vt(map, x + dx, y + dy) === '#';

  if (ch === '#') {
    if (!wall(0, 1)) paintWallFace(g, P, x, y, sx, sy, h);
    else {
      // rocha maciça vista de cima
      g.fillStyle = P.dark;
      g.fillRect(sx, sy, TILE, TILE);
      for (let k = 0; k < 5; k++) {
        const rx = sx + rnd(x, y, k) * TILE;
        const ry = sy + rnd(x, y, k + 9) * TILE;
        const r = 3 + rnd(x, y, k + 18) * 6;
        const gr = g.createRadialGradient(rx - r * 0.3, ry - r * 0.3, 0, rx, ry, r);
        gr.addColorStop(0, 'rgba(255,255,255,.05)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(rx - r, ry - r, r * 2, r * 2);
      }
      g.fillStyle = P.top;
      if (!wall(-1, 0)) g.fillRect(sx, sy, 2, TILE);
      if (!wall(1, 0)) g.fillRect(sx + TILE - 2, sy, 2, TILE);
      if (!wall(0, -1)) g.fillRect(sx, sy, TILE, 2);
    }
    return;
  }

  // Piso de lajes irregulares
  g.fillStyle = P.grout;
  g.fillRect(sx, sy, TILE, TILE);
  const cut = 12 + rnd(x, y, 1) * 8; // corte vertical
  const cutY = 12 + rnd(x, y, 2) * 8;
  const slabs = [
    [sx, sy, cut, cutY], [sx + cut, sy, TILE - cut, cutY + (rnd(x, y, 3) - 0.5) * 6],
  ];
  const cut2 = 10 + rnd(x, y, 4) * 12;
  slabs.push([sx, sy + cutY, cut2, TILE - cutY], [sx + cut2, sy + slabs[1][3], TILE - cut2, TILE - slabs[1][3]]);
  slabs.forEach(([bx, by, bw, bh], i) => {
    const v = rnd(x, y, i + 10);
    const base = v < 0.33 ? P.floor : v < 0.66 ? P.floor2 : mixColor(P.floor, P.floor2, 0.5);
    rrect(g, bx + 0.7, by + 0.7, bw - 1.4, bh - 1.4, 2, base);
    // bisel: luz em cima/esquerda, sombra embaixo/direita
    g.fillStyle = 'rgba(255,255,255,.07)';
    g.fillRect(bx + 1.5, by + 1, bw - 3, 1);
    g.fillRect(bx + 1, by + 1.5, 1, bh - 3);
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.fillRect(bx + 1.5, by + bh - 2, bw - 3, 1.2);
    g.fillRect(bx + bw - 2, by + 1.5, 1.2, bh - 3);
    // desgaste
    for (let k = 0; k < 3; k++) circle(g, bx + 2 + rnd(x, y, i * 7 + k + 30) * (bw - 4), by + 2 + rnd(x, y, i * 7 + k + 60) * (bh - 4), 0.6 + rnd(x, y, k + i) * 0.8, 'rgba(0,0,0,.18)');
  });
  if (h % 7 === 0) {
    g.strokeStyle = 'rgba(0,0,0,.45)';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(sx + 4 + (h % 10), sy + 6);
    g.lineTo(sx + 10 + (h % 8), sy + 13);
    g.lineTo(sx + 8 + (h % 12), sy + 20);
    g.lineTo(sx + 13 + (h % 6), sy + 27);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.06)';
    g.beginPath();
    g.moveTo(sx + 5 + (h % 10), sy + 6);
    g.lineTo(sx + 11 + (h % 8), sy + 13);
    g.stroke();
  }
  if (P.moss) {
    // musgo nas juntas
    g.fillStyle = `rgba(80,150,70,${P.moss})`;
    for (let k = 0; k < 4; k++) if (rnd(x, y, k + 90) < P.moss) circle(g, sx + cut + (rnd(x, y, k + 95) - 0.5) * 3, sy + rnd(x, y, k + 99) * TILE, 1.2 + rnd(x, y, k) * 1.4, g.fillStyle);
    if (h % 5 === 1) {
      ellipse(g, sx + 8 + (h % 16), sy + 8 + ((h >>> 4) % 16), 5, 3, `rgba(70,130,55,${P.moss})`);
      ellipse(g, sx + 7 + (h % 16), sy + 7 + ((h >>> 4) % 16), 2.5, 1.2, `rgba(140,200,110,${P.moss * 0.6})`);
    }
  }
  if (P.runes && h % 13 === 0) {
    g.strokeStyle = 'rgba(190,120,255,.25)';
    g.lineWidth = 0.8;
    g.beginPath();
    g.arc(sx + 16, sy + 16, 6, 0, TAU);
    g.moveTo(sx + 16, sy + 10); g.lineTo(sx + 16, sy + 22);
    g.moveTo(sx + 11, sy + 13); g.lineTo(sx + 21, sy + 19);
    g.stroke();
  }
  // Sombra das paredes (oclusão)
  if (wall(0, -1)) {
    const sh = g.createLinearGradient(0, sy, 0, sy + 14);
    sh.addColorStop(0, 'rgba(0,0,0,.6)');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sh;
    g.fillRect(sx, sy, TILE, 14);
  }
  if (wall(-1, 0)) {
    const sh = g.createLinearGradient(sx, 0, sx + 7, 0);
    sh.addColorStop(0, 'rgba(0,0,0,.35)');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sh;
    g.fillRect(sx, sy, 7, TILE);
  }
  if (wall(1, 0)) {
    const sh = g.createLinearGradient(sx + TILE - 7, 0, sx + TILE, 0);
    sh.addColorStop(0, 'rgba(0,0,0,0)');
    sh.addColorStop(1, 'rgba(0,0,0,.35)');
    g.fillStyle = sh;
    g.fillRect(sx + TILE - 7, sy, 7, TILE);
  }

  if (ch === '~' || ch === 'L') paintLiquidTile(g, map, x, y, ch);
  else if (ch === 'H') paintHole(g, x, y, sx, sy, P);
  else if (ch === 'U') paintRopeSpot(g, x, y, sx, sy);
  else if (ch === 'A') paintHatch(g, sx, sy);
  else if (ch === 'E') paintLadder(g, sx, sy);

  if (ch === '<') {
    // escada subindo, com luz de cima
    for (let i = 0; i < 4; i++) {
      const yy = sy + 3 + i * 7;
      rrect(g, sx + 4, yy, 24, 6, 1, mixColor('#e8dcc0', P.floor, 0.35 + i * 0.15));
      g.fillStyle = 'rgba(255,255,255,.25)';
      g.fillRect(sx + 5, yy + 0.5, 22, 1);
      g.fillStyle = 'rgba(0,0,0,.35)';
      g.fillRect(sx + 4, yy + 5, 24, 1.5);
    }
    const lg = g.createLinearGradient(0, sy, 0, sy + TILE);
    lg.addColorStop(0, 'rgba(255,240,200,.3)');
    lg.addColorStop(1, 'rgba(255,240,200,0)');
    g.fillStyle = lg;
    g.fillRect(sx + 3, sy, 26, TILE);
  } else if (ch === '>') {
    // poço com degraus descendo para o escuro
    rrect(g, sx + 2, sy + 2, 28, 28, 3, '#0a0710');
    for (let i = 0; i < 5; i++) {
      const k = i / 5;
      rrect(g, sx + 4 + i * 2, sy + 4 + i * 5, 24 - i * 4, 4, 1, `rgba(${170 - i * 25},${160 - i * 25},${200 - i * 25},${0.7 - k * 0.5})`);
    }
    g.strokeStyle = 'rgba(255,255,255,.15)';
    g.lineWidth = 1;
    g.strokeRect(sx + 2.5, sy + 2.5, 27, 27);
    for (const [cx, cy] of [[2, 2], [30, 2], [2, 30], [30, 30]]) pebble(g, sx + cx, sy + cy, 2, '#5b5668');
  }
}

function paintWallFace(g, P, x, y, sx, sy, h) {
  const gr = g.createLinearGradient(0, sy, 0, sy + TILE);
  gr.addColorStop(0, P.wall);
  gr.addColorStop(1, P.dark);
  g.fillStyle = gr;
  g.fillRect(sx, sy, TILE, TILE);
  // blocos irregulares
  for (let row = 0; row < 3; row++) {
    const yy = sy + 6 + row * 9;
    let bx = -((x * 7 + row * 5) % 9);
    let i = 0;
    while (bx < TILE) {
      const bw = 9 + rnd(x, y, row * 10 + i) * 9;
      const shade = 0.82 + rnd(x, y, row * 10 + i + 50) * 0.3 - row * 0.08;
      const x0 = Math.max(0, bx);
      const x1 = Math.min(TILE, bx + bw);
      if (x1 - x0 > 1) {
        rrect(g, sx + x0 + 0.5, yy + 0.5, x1 - x0 - 1, 8, 1.5, shadeColor(P.wall, shade));
        g.fillStyle = 'rgba(255,255,255,.12)';
        g.fillRect(sx + x0 + 1, yy + 0.8, x1 - x0 - 2, 0.9);
        g.fillStyle = 'rgba(0,0,0,.3)';
        g.fillRect(sx + x0 + 1, yy + 7.2, x1 - x0 - 2, 1.2);
        if (rnd(x, y, row * 10 + i + 80) < 0.18) {
          g.strokeStyle = 'rgba(0,0,0,.4)';
          g.lineWidth = 0.6;
          g.beginPath();
          const cx = sx + x0 + (x1 - x0) / 2;
          g.moveTo(cx, yy + 1);
          g.lineTo(cx + 1.5, yy + 4);
          g.lineTo(cx - 0.5, yy + 7.5);
          g.stroke();
        }
      }
      bx += bw;
      i++;
    }
  }
  // escurece em baixo e sombra no chão
  const bot = g.createLinearGradient(0, sy + 18, 0, sy + TILE);
  bot.addColorStop(0, 'rgba(0,0,0,0)');
  bot.addColorStop(1, 'rgba(0,0,0,.45)');
  g.fillStyle = bot;
  g.fillRect(sx, sy + 18, TILE, TILE - 18);
  // borda de cima irregular
  g.fillStyle = P.top;
  g.beginPath();
  g.moveTo(sx, sy);
  g.lineTo(sx + TILE, sy);
  g.lineTo(sx + TILE, sy + 5);
  for (let k = 8; k >= 0; k--) g.lineTo(sx + (k * TILE) / 8, sy + 5 + rnd(x, y, k + 200) * 2.2);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.12)';
  g.fillRect(sx, sy, TILE, 1);
  // musgo escorrendo
  if (P.moss && h % 3 === 0) {
    for (let k = 0; k < 4; k++) {
      const mx = sx + rnd(x, y, k + 300) * 30;
      const len = 3 + rnd(x, y, k + 310) * 10;
      g.fillStyle = `rgba(90,160,70,${P.moss + 0.1})`;
      g.beginPath();
      g.moveTo(mx - 1.6, sy + 5);
      g.quadraticCurveTo(mx - 1, sy + 5 + len * 0.7, mx, sy + 5 + len);
      g.quadraticCurveTo(mx + 1, sy + 5 + len * 0.7, mx + 1.6, sy + 5);
      g.fill();
    }
  }
  // detalhes: argola com corrente, raízes, runas
  const d = h % 17;
  if (d === 0) {
    g.strokeStyle = '#6b6874';
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(sx + 16, sy + 14, 3.5, 0, TAU);
    g.stroke();
    circle(g, sx + 16, sy + 10, 1.5, '#4a4752');
    g.lineWidth = 0.8;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.ellipse(sx + 16, sy + 19.5 + i * 3, 1, 1.6, 0, 0, TAU);
      g.stroke();
    }
  } else if (d === 1 && P.moss > 0.3) {
    g.strokeStyle = '#4a3220';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(sx + 6, sy + 4);
    g.bezierCurveTo(sx + 10, sy + 12, sx + 3, sy + 16, sx + 8, sy + 26);
    g.moveTo(sx + 8, sy + 12);
    g.quadraticCurveTo(sx + 14, sy + 14, sx + 15, sy + 20);
    g.stroke();
  } else if (d === 2 && P.runes) {
    g.strokeStyle = 'rgba(200,140,255,.55)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(sx + 12, sy + 10); g.lineTo(sx + 16, sy + 22); g.lineTo(sx + 20, sy + 10);
    g.moveTo(sx + 13, sy + 15); g.lineTo(sx + 19, sy + 15);
    g.stroke();
  }
}

function paintDecor(g, d, floor) {
  const sx = d.x * TILE;
  const sy = d.y * TILE;
  const h = hash(d.x, d.y);
  if (d.type === 'torch') {
    // suporte de ferro e tocha (a chama é animada)
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fillRect(sx + 15, sy + 16, 6, 3);
    g.fillStyle = '#2f2a36';
    g.fillRect(sx + 12, sy + 15, 8, 2.4);
    g.fillRect(sx + 14.5, sy + 15, 3, 6);
    circle(g, sx + 16, sy + 21, 1.4, '#2f2a36');
    const tg = g.createLinearGradient(sx + 14, 0, sx + 18, 0);
    tg.addColorStop(0, '#8a5a30');
    tg.addColorStop(1, '#4a2e18');
    g.fillStyle = tg;
    g.beginPath();
    g.moveTo(sx + 13.8, sy + 7);
    g.lineTo(sx + 18.2, sy + 7);
    g.lineTo(sx + 17.2, sy + 16);
    g.lineTo(sx + 14.8, sy + 16);
    g.closePath();
    g.fill();
    g.fillStyle = '#3a2210';
    g.fillRect(sx + 13.6, sy + 7, 4.8, 2);
    g.fillRect(sx + 14, sy + 11, 4, 0.8);
  } else if (d.type === 'bones') {
    g.save();
    g.translate(sx + 16, sy + 19);
    g.rotate((h % 6) * 0.5);
    ellipse(g, 1, 1.5, 9, 2.5, 'rgba(0,0,0,.25)');
    const bc = '#ddd6c4';
    g.fillStyle = bc;
    g.fillRect(-7, -1, 14, 2);
    for (const [x, y] of [[-7, -1.4], [-7, 1.4], [7, -1.4], [7, 1.4]]) circle(g, x, y, 1.8, bc);
    g.fillStyle = 'rgba(0,0,0,.15)';
    g.fillRect(-6, 0.4, 12, 0.6);
    g.rotate(1.2);
    g.fillStyle = bc;
    g.fillRect(-4, -0.7, 8, 1.4);
    circle(g, -4, 0, 1.3, bc);
    circle(g, 4, 0, 1.3, bc);
    g.restore();
    if (h % 2) {
      const kx = sx + 9;
      const ky = sy + 10;
      ellipse(g, kx + 1, ky + 4, 5, 1.6, 'rgba(0,0,0,.25)');
      circle(g, kx, ky, 4.3, '#e2dccb');
      rrect(g, kx - 2.5, ky + 2, 5, 3, 1, '#d2ccba');
      ellipse(g, kx - 1.6, ky - 0.3, 1.3, 1.5, '#1a1420');
      ellipse(g, kx + 1.6, ky - 0.3, 1.3, 1.5, '#1a1420');
      tri(g, kx - 0.5, ky + 2, kx + 0.5, ky + 2, kx, ky + 0.8, '#1a1420');
      g.fillStyle = '#1a1420';
      for (let i = 0; i < 3; i++) g.fillRect(kx - 1.6 + i * 1.2, ky + 3.4, 0.5, 1.4);
      circle(g, kx - 1.5, ky - 2, 1.2, 'rgba(255,255,255,.35)');
    }
  } else if (d.type === 'puddle') {
    ellipse(g, sx + 16, sy + 19, 12, 5.5, 'rgba(10,20,40,.5)');
    const pg = g.createLinearGradient(0, sy + 14, 0, sy + 24);
    pg.addColorStop(0, 'rgba(110,150,200,.65)');
    pg.addColorStop(1, 'rgba(40,70,120,.65)');
    g.fillStyle = pg;
    g.beginPath();
    g.ellipse(sx + 16, sy + 18, 11, 5, 0, 0, TAU);
    g.fill();
    ellipse(g, sx + 12, sy + 16.5, 4.5, 1.3, 'rgba(220,240,255,.4)');
  } else if (d.type === 'pebbles') {
    for (let k = 0; k < 5; k++) pebble(g, sx + 6 + ((h >>> (k * 4)) % 20), sy + 8 + ((h >>> (k * 4 + 2)) % 18), 1.3 + (k % 3) * 0.5, k % 2 ? '#5b5668' : '#6e687c');
  } else if (d.type === 'web') {
    const ox = d.side < 0 ? sx : sx + TILE;
    const dir = d.side < 0 ? 1 : -1;
    g.strokeStyle = 'rgba(225,225,240,.38)';
    g.lineWidth = 0.6;
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 4) * (Math.PI / 2);
      g.moveTo(ox, sy);
      g.lineTo(ox + Math.cos(a) * 22 * dir, sy + Math.sin(a) * 22);
    }
    for (const r of [5, 9, 13.5, 18]) {
      g.moveTo(ox + r * dir, sy);
      for (let i = 1; i <= 4; i++) {
        const a = (i / 4) * (Math.PI / 2);
        const pa = ((i - 0.5) / 4) * (Math.PI / 2);
        g.quadraticCurveTo(ox + Math.cos(pa) * r * 0.85 * dir, sy + Math.sin(pa) * r * 0.85, ox + Math.cos(a) * r * dir, sy + Math.sin(a) * r);
      }
    }
    g.stroke();
    for (let k = 0; k < 4; k++) {
      const a = rnd(d.x, d.y, k) * (Math.PI / 2);
      const r = 5 + rnd(d.x, d.y, k + 5) * 13;
      circle(g, ox + Math.cos(a) * r * dir, sy + Math.sin(a) * r, 0.6, 'rgba(220,240,255,.7)');
    }
  } else if (d.type === 'mush') {
    for (const [mx, my, s] of [[10, 24, 1], [19, 26, 0.8], [23, 20, 0.6], [6, 18, 0.5]]) {
      ellipse(g, sx + mx + 1, sy + my + 0.5, 4 * s, 1.2 * s, 'rgba(0,0,0,.3)');
      const st = g.createLinearGradient(sx + mx - 1.5, 0, sx + mx + 1.5, 0);
      st.addColorStop(0, '#f0f8fb');
      st.addColorStop(1, '#a8c0c8');
      g.fillStyle = st;
      g.beginPath();
      g.moveTo(sx + mx - 1.2 * s, sy + my);
      g.quadraticCurveTo(sx + mx - 0.6 * s, sy + my - 3 * s, sx + mx - 1 * s, sy + my - 5.5 * s);
      g.lineTo(sx + mx + 1 * s, sy + my - 5.5 * s);
      g.quadraticCurveTo(sx + mx + 1.6 * s, sy + my - 3 * s, sx + mx + 1.4 * s, sy + my);
      g.fill();
      const cg = g.createRadialGradient(sx + mx - 1.5 * s, sy + my - 8 * s, 0.5, sx + mx, sy + my - 6 * s, 5.5 * s);
      cg.addColorStop(0, '#c8f6ff');
      cg.addColorStop(0.5, '#4fd8ff');
      cg.addColorStop(1, '#1a6a9a');
      g.fillStyle = cg;
      g.beginPath();
      g.moveTo(sx + mx - 5.4 * s, sy + my - 5 * s);
      g.quadraticCurveTo(sx + mx, sy + my - 11.5 * s, sx + mx + 5.4 * s, sy + my - 5 * s);
      g.quadraticCurveTo(sx + mx, sy + my - 6.4 * s, sx + mx - 5.4 * s, sy + my - 5 * s);
      g.fill();
      for (const [ox, oy] of [[-2.5, -7], [1.2, -8.6], [3, -6.2]]) circle(g, sx + mx + ox * s, sy + my + oy * s, 0.7 * s, '#e6fbff');
      g.strokeStyle = 'rgba(20,80,110,.5)';
      g.lineWidth = 0.4;
      g.beginPath();
      for (let i = -2; i <= 2; i++) { g.moveTo(sx + mx, sy + my - 5.4 * s); g.lineTo(sx + mx + i * 1.8 * s, sy + my - 5 * s); }
      g.stroke();
    }
  } else if (d.type === 'crystal') {
    ellipse(g, sx + 17, sy + 28, 12, 3, 'rgba(0,0,0,.35)');
    for (const [cx, hgt, w, lean] of [[9, 13, 3.5, -0.3], [17, 22, 4.5, 0.05], [24, 12, 3.5, 0.35], [13, 9, 2.6, -0.1], [21, 8, 2.4, 0.2]]) {
      g.save();
      g.translate(sx + cx, sy + 28);
      g.rotate(lean);
      // faces do cristal
      g.fillStyle = '#5a2a9a';
      g.beginPath();
      g.moveTo(-w, 0);
      g.lineTo(-w, -hgt * 0.7);
      g.lineTo(0, -hgt);
      g.lineTo(0, 0);
      g.closePath();
      g.fill();
      g.fillStyle = '#9b5de5';
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -hgt);
      g.lineTo(w, -hgt * 0.7);
      g.lineTo(w, 0);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(255,255,255,.45)';
      g.beginPath();
      g.moveTo(w * 0.15, -2);
      g.lineTo(w * 0.15, -hgt * 0.9);
      g.lineTo(w * 0.55, -hgt * 0.75);
      g.lineTo(w * 0.55, -2);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(230,200,255,.6)';
      g.lineWidth = 0.4;
      g.beginPath();
      g.moveTo(-w, -hgt * 0.7);
      g.lineTo(0, -hgt);
      g.lineTo(w, -hgt * 0.7);
      g.stroke();
      g.restore();
    }
  }
}

// ---------------------------------------------------------------------
// Caverna: partes animadas
// ---------------------------------------------------------------------
function drawDungeonAnimated(ctx, map, camX, camY, t, x0, y0, x1, y1) {
  for (const d of map.decor) {
    if (d.x < x0 - 1 || d.x > x1 + 1 || d.y < y0 - 1 || d.y > y1 + 1) continue;
    const seenRow = d.type === 'torch' ? d.y + 1 : d.y;
    if (!map.seen[seenRow * map.w + d.x]) continue;
    const sx = d.x * TILE - camX;
    const sy = d.y * TILE - camY;
    const ph = d.x * 1.7 + d.y * 2.3;
    if (d.type === 'torch') {
      const cx = sx + 16;
      const cy = sy + 6;
      const f = Math.sin(t * 14 + ph) * 1.2 + Math.sin(t * 31 + ph) * 0.6;
      glow(ctx, cx, cy - 2, 22, '#ff9a40', 0.35);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const layers = [['#ff4a1a', 4.4, 9], ['#ff8a2a', 3.4, 7.5], ['#ffc850', 2.4, 5.5], ['#fff4c0', 1.3, 3.2]];
      layers.forEach(([c, w, hh], i) => {
        const tip = Math.sin(t * (9 + i * 3) + ph + i) * (1.6 - i * 0.3);
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.moveTo(cx - w, cy + 1);
        ctx.quadraticCurveTo(cx - w * 1.1, cy - hh * 0.45 + f * 0.3, cx + tip, cy - hh - f);
        ctx.quadraticCurveTo(cx + w * 1.1, cy - hh * 0.45, cx + w, cy + 1);
        ctx.quadraticCurveTo(cx, cy + 2.5, cx - w, cy + 1);
        ctx.fill();
      });
      ctx.restore();
      // fumaça subindo
      for (let i = 0; i < 3; i++) {
        const k = (t * 0.6 + i / 3 + ph) % 1;
        circle(ctx, cx + Math.sin(t * 2 + i + ph) * 2 * k, cy - 10 - k * 14, 1.5 + k * 3, `rgba(60,55,65,${0.25 * (1 - k)})`);
      }
    } else if (d.type === 'crystal') {
      const pulse = 0.5 + Math.sin(t * 1.8 + ph) * 0.5;
      glow(ctx, sx + 17, sy + 18, 16 + pulse * 6, '#b070ff', 0.18 + pulse * 0.22);
      // brilhos que cintilam nas pontas
      for (const [ox, oy, o] of [[17, 6, 0], [9, 15, 1.3], [24, 16, 2.4]]) {
        const s = Math.max(0, Math.sin(t * 3 + ph + o * 2));
        if (s < 0.6) continue;
        const a = (s - 0.6) / 0.4;
        ctx.fillStyle = `rgba(255,240,255,${a})`;
        ctx.fillRect(sx + ox - 0.4, sy + oy - 2.5 * a, 0.8, 5 * a);
        ctx.fillRect(sx + ox - 2.5 * a, sy + oy - 0.4, 5 * a, 0.8);
      }
      motes(ctx, t * 0.5, 3, ph, (k, i, hh) => {
        circle(ctx, sx + 8 + hh * 18, sy + 24 - k * 22, 0.7, `rgba(210,170,255,${0.8 * Math.sin(k * Math.PI)})`);
      });
    } else if (d.type === 'mush') {
      const pulse = 0.5 + Math.sin(t * 1.3 + ph) * 0.5;
      glow(ctx, sx + 14, sy + 18, 13 + pulse * 4, '#4fd8ff', 0.15 + pulse * 0.2);
      // esporos flutuando
      motes(ctx, t * 0.35, 5, ph + 3, (k, i, hh) => {
        const x = sx + 6 + hh * 20 + Math.sin(t * 1.5 + i) * 3;
        const y = sy + 18 - k * 24;
        circle(ctx, x, y, 0.6 + hh * 0.5, `rgba(160,240,255,${0.85 * Math.sin(k * Math.PI)})`);
      });
    } else if (d.type === 'puddle') {
      // gota caindo do teto e anéis na água
      const cyc = 2.6 + (ph % 1.5);
      const k = ((t + ph) % cyc) / cyc;
      const px = sx + 14 + (ph % 5);
      const py = sy + 18;
      if (k < 0.3) {
        const fall = k / 0.3;
        ellipse(ctx, px, py - 26 + fall * fall * 26, 0.8, 1.4, 'rgba(180,220,255,.8)');
      } else {
        const r = (k - 0.3) / 0.7;
        for (let i = 0; i < 2; i++) {
          const rr = r * 9 - i * 3;
          if (rr <= 0) continue;
          ctx.strokeStyle = `rgba(200,230,255,${0.6 * (1 - r)})`;
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.ellipse(px, py, rr, rr * 0.4, 0, 0, TAU);
          ctx.stroke();
        }
        if (r < 0.25) for (let i = 0; i < 3; i++) circle(ctx, px + (i - 1) * 2.5 * (r * 4), py - Math.sin(r * 4 * Math.PI) * 3, 0.5, 'rgba(200,230,255,.7)');
      }
    }
  }
  // névoa roxa subindo das escadas para baixo
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (vt(map, x, y) !== '>' || !map.seen[y * map.w + x]) continue;
      for (let i = 0; i < 5; i++) {
        const k = (t * 0.3 + i / 5) % 1;
        circle(ctx, x * TILE + 16 - camX + Math.sin(i * 2 + t) * 5, y * TILE + 20 - camY - k * 18, 3 + k * 6, `rgba(150,110,210,${0.18 * Math.sin(k * Math.PI)})`);
      }
    }
  }
}

// ---------------------------------------------------------------------
// Ligações entre andares e terrenos da caverna
// ---------------------------------------------------------------------
// Água e lava: poças arredondadas que se juntam com as vizinhas
function paintLiquidTile(g, map, x, y, ch) {
  const sx = x * TILE;
  const sy = y * TILE;
  const same = (dx, dy) => vt(map, x + dx, y + dy) === ch;
  const up = same(0, -1), dn = same(0, 1), lf = same(-1, 0), rt = same(1, 0);
  const shape = (ins, r) => {
    const x0 = sx + (lf ? 0 : ins);
    const y0 = sy + (up ? 0 : ins);
    const x1 = sx + TILE - (rt ? 0 : ins);
    const y1 = sy + TILE - (dn ? 0 : ins);
    g.beginPath();
    g.roundRect(x0, y0, x1 - x0, y1 - y0, [!up && !lf ? r : 0, !up && !rt ? r : 0, !dn && !rt ? r : 0, !dn && !lf ? r : 0]);
  };
  const lava = ch === 'L';
  // borda de pedra escura
  shape(1, 11);
  g.fillStyle = lava ? '#1e0e0a' : '#14141c';
  g.fill();
  shape(3.5, 9);
  if (lava) {
    const gr = g.createRadialGradient(sx + 16, sy + 16, 2, sx + 16, sy + 16, 22);
    gr.addColorStop(0, '#ffd060');
    gr.addColorStop(0.45, '#ff7a20');
    gr.addColorStop(1, '#a02a0c');
    g.fillStyle = gr;
    g.fill();
    g.save();
    g.clip();
    // placas de crosta com rachaduras brilhando
    for (let k = 0; k < 4; k++) {
      const cx = sx + rnd(x, y, k) * TILE;
      const cy = sy + rnd(x, y, k + 9) * TILE;
      const s = 3 + rnd(x, y, k + 18) * 5;
      g.fillStyle = 'rgba(40,14,8,.75)';
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + rnd(x, y, k + i) * 0.6;
        const rr = s * (0.7 + rnd(x, y, k * 6 + i) * 0.5);
        if (i === 0) g.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
        else g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(255,200,80,.55)';
      g.lineWidth = 0.7;
      g.stroke();
    }
    g.restore();
  } else {
    const gr = g.createLinearGradient(0, sy, 0, sy + TILE);
    gr.addColorStop(0, '#1d3f6a');
    gr.addColorStop(1, '#0f2340');
    g.fillStyle = gr;
    g.fill();
    g.save();
    g.clip();
    if (!up) {
      g.fillStyle = 'rgba(0,0,0,.35)';
      g.fillRect(sx, sy, TILE, 6);
    }
    for (let k = 0; k < 3; k++) ellipse(g, sx + 6 + rnd(x, y, k) * 20, sy + 8 + rnd(x, y, k + 5) * 18, 3 + rnd(x, y, k + 7) * 3, 0.8, 'rgba(160,200,255,.12)');
    g.restore();
  }
}

// Buraco: cai para o andar de baixo
function paintHole(g, x, y, sx, sy, P) {
  const cx = sx + 16;
  const cy = sy + 17;
  const pts = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const rr = 10.5 + rnd(x, y, i) * 3;
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.72]);
  }
  // pedras da borda
  for (let i = 0; i < 12; i++) {
    const [px, py] = pts[i];
    const dx = px - cx;
    const dy = py - cy;
    pebble(g, px + dx * 0.18, py + dy * 0.22, 1.6 + rnd(x, y, i + 30) * 1.4, mixColor(P.wall, '#000000', 0.15));
  }
  const gr = g.createRadialGradient(cx, cy + 2, 1, cx, cy, 14);
  gr.addColorStop(0, '#000000');
  gr.addColorStop(0.7, '#050308');
  gr.addColorStop(1, '#1a1622');
  g.fillStyle = gr;
  g.beginPath();
  pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
  g.closePath();
  g.fill();
  // parede interna que some no escuro
  g.save();
  g.clip();
  const wall = g.createLinearGradient(0, cy - 10, 0, cy - 2);
  wall.addColorStop(0, P.wall);
  wall.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = wall;
  g.fillRect(cx - 16, cy - 12, 32, 10);
  g.restore();
  g.strokeStyle = 'rgba(0,0,0,.5)';
  g.lineWidth = 0.8;
  g.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = rnd(x, y, i + 50) * TAU;
    g.moveTo(cx + Math.cos(a) * 13, cy + Math.sin(a) * 9);
    g.lineTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 12);
  }
  g.stroke();
}

// Ponto de corda: luz que desce de um buraco no teto
function paintRopeSpot(g, x, y, sx, sy) {
  const cx = sx + 16;
  const cy = sy + 17;
  const gr = g.createRadialGradient(cx, cy, 1, cx, cy, 15);
  gr.addColorStop(0, 'rgba(235,240,255,.38)');
  gr.addColorStop(1, 'rgba(235,240,255,0)');
  g.fillStyle = gr;
  g.fillRect(sx, sy, TILE, TILE);
  // terra e pedrinhas caídas do buraco de cima
  for (let k = 0; k < 7; k++) circle(g, cx + (rnd(x, y, k) - 0.5) * 16, cy + (rnd(x, y, k + 7) - 0.5) * 10, 0.6 + rnd(x, y, k + 14) * 0.9, 'rgba(120,100,80,.6)');
  for (let k = 0; k < 3; k++) pebble(g, cx + (rnd(x, y, k + 20) - 0.5) * 18, cy + (rnd(x, y, k + 23) - 0.5) * 12, 1.4, '#7a7488');
  // marca circular no chão
  g.strokeStyle = 'rgba(220,230,255,.25)';
  g.setLineDash([2, 2]);
  g.lineWidth = 0.8;
  g.beginPath();
  g.ellipse(cx, cy, 9, 6, 0, 0, TAU);
  g.stroke();
  g.setLineDash([]);
}

// Alçapão aberto com a escada descendo
function paintHatch(g, sx, sy) {
  // tampa aberta, deitada para trás
  const lid = g.createLinearGradient(0, sy - 13, 0, sy + 5);
  lid.addColorStop(0, '#8a5a30');
  lid.addColorStop(1, '#5e3a1c');
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fillRect(sx + 7, sy - 11, 22, 18);
  g.fillStyle = lid;
  g.fillRect(sx + 5, sy - 13, 22, 18);
  g.strokeStyle = 'rgba(40,20,8,.6)';
  g.lineWidth = 0.6;
  g.beginPath();
  for (const bx of [10.5, 16, 21.5]) { g.moveTo(sx + bx, sy - 13); g.lineTo(sx + bx, sy + 5); }
  g.stroke();
  g.fillStyle = '#2e2a2a';
  g.fillRect(sx + 5, sy - 9, 22, 1.4);
  g.fillRect(sx + 5, sy - 1, 22, 1.4);
  g.strokeStyle = '#3a3a3a';
  g.lineWidth = 1;
  g.beginPath();
  g.arc(sx + 16, sy - 4, 2, 0, TAU);
  g.stroke();
  // moldura e abertura
  rrect(g, sx + 4, sy + 5, 24, 24, 2, '#4a2e18');
  const hole = g.createLinearGradient(0, sy + 7, 0, sy + 27);
  hole.addColorStop(0, '#0a0610');
  hole.addColorStop(1, '#000000');
  g.fillStyle = hole;
  g.fillRect(sx + 7, sy + 8, 18, 18);
  // escada de mão sumindo no escuro
  for (let i = 0; i < 4; i++) {
    const a = 0.75 - i * 0.18;
    g.fillStyle = `rgba(150,105,60,${a})`;
    g.fillRect(sx + 10, sy + 10 + i * 4.5, 12, 1.6);
  }
  g.fillStyle = 'rgba(150,105,60,.7)';
  g.fillRect(sx + 9, sy + 8, 1.6, 16);
  g.fillRect(sx + 21.4, sy + 8, 1.6, 16);
  g.fillStyle = 'rgba(255,255,255,.12)';
  g.fillRect(sx + 4, sy + 5, 24, 1);
}

// Escada de mão subindo para uma abertura no teto
function paintLadder(g, sx, sy) {
  const gl = g.createRadialGradient(sx + 16, sy + 22, 1, sx + 16, sy + 20, 17);
  gl.addColorStop(0, 'rgba(225,230,255,.3)');
  gl.addColorStop(1, 'rgba(225,230,255,0)');
  g.fillStyle = gl;
  g.fillRect(sx - 2, sy, TILE + 4, TILE);
  ellipse(g, sx + 16, sy + 29, 11, 2.6, 'rgba(0,0,0,.35)');
  // abertura no teto (vista de baixo, no alto da escada)
  ellipse(g, sx + 16, sy - 9, 9, 4, '#0a0810');
  ellipse(g, sx + 16, sy - 9.5, 7, 2.6, 'rgba(210,220,255,.35)');
  const rail = g.createLinearGradient(0, sy - 8, 0, sy + 29);
  rail.addColorStop(0, 'rgba(110,75,40,.4)');
  rail.addColorStop(1, '#8a5a30');
  g.strokeStyle = rail;
  g.lineWidth = 2.2;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(sx + 8, sy + 29);
  g.lineTo(sx + 11, sy - 8);
  g.moveTo(sx + 24, sy + 29);
  g.lineTo(sx + 21, sy - 8);
  g.stroke();
  for (let i = 0; i < 7; i++) {
    const k = i / 6;
    const yy = sy + 27 - k * 33;
    const half = 8 - k * 3;
    g.strokeStyle = `rgba(${150 - k * 50},${105 - k * 35},${60 - k * 20},${1 - k * 0.55})`;
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(sx + 16 - half, yy);
    g.lineTo(sx + 16 + half, yy);
    g.stroke();
  }
}

// Coluna de pedra (estalagmite), desenhada junto com os personagens
function drawPillar(ctx, p, cx, by, t) {
  const P = DUNGEON_PAL[clamp(G.map.floor || 1, 1, 5)];
  const h = 34 + p.v * 12;
  ctx.save();
  ctx.translate(cx, by);
  groundShadow(ctx, 15, 4.5, 0.45);
  const gr = ctx.createLinearGradient(-12, 0, 12, 0);
  gr.addColorStop(0, shadeColor(P.top, 1.1));
  gr.addColorStop(0.45, P.wall);
  gr.addColorStop(1, P.dark);
  ctx.fillStyle = gr;
  ctx.beginPath();
  ctx.moveTo(-13, 0);
  ctx.quadraticCurveTo(-11, -h * 0.35, -6, -h * 0.65);
  ctx.quadraticCurveTo(-3, -h * 0.9, -0.5 + p.v, -h);
  ctx.quadraticCurveTo(3, -h * 0.85, 5, -h * 0.6);
  ctx.quadraticCurveTo(10, -h * 0.3, 13, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.4)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  // camadas da rocha
  ctx.strokeStyle = 'rgba(0,0,0,.22)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  for (let i = 1; i < 5; i++) {
    const y = -h * (i / 5.5);
    const w = 12 * (1 - i / 5.8);
    ctx.moveTo(-w, y + 1);
    ctx.quadraticCurveTo(0, y + 2.5, w, y);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.14)';
  ctx.beginPath();
  ctx.moveTo(-9, -2);
  ctx.quadraticCurveTo(-7, -h * 0.4, -3, -h * 0.75);
  ctx.lineTo(-1.5, -h * 0.7);
  ctx.quadraticCurveTo(-5, -h * 0.4, -6, -2);
  ctx.fill();
  if (P.moss) for (let i = 0; i < 3; i++) ellipse(ctx, -6 + i * 5, -2 - (i % 2) * 2, 3, 1.6, `rgba(90,150,70,${P.moss + 0.2})`);
  for (const dx of [-12, 10, 14]) pebble(ctx, dx, -0.5, 1.4, P.wall);
  // gota pingando da ponta
  const k = ((t * 0.4 + p.v * 3) % 1);
  if (k < 0.5) {
    const f = k / 0.5;
    ellipse(ctx, -0.5 + p.v, -h + 2 + f * f * (h - 2), 0.7, 1.2, 'rgba(180,215,255,.75)');
  }
  ctx.restore();
}

// Partes animadas: feixes de luz, água, lava e corrente de ar nos buracos
function drawLinkTilesAnimated(ctx, map, camX, camY, t, x0, y0, x1, y1) {
  for (let y = Math.max(0, y0 - 1); y <= Math.min(map.h - 1, y1 + 1); y++) {
    for (let x = Math.max(0, x0 - 1); x <= Math.min(map.w - 1, x1 + 1); x++) {
      const ch = map.tiles[y][x];
      if (ch === '.' || ch === '#' || !map.seen[y * map.w + x]) continue;
      const sx = x * TILE - camX;
      const sy = y * TILE - camY;
      const cx = sx + 16;
      const ph = x * 1.3 + y * 2.1;
      if (ch === 'U' || ch === 'E') {
        // feixe de luz vindo de cima, com poeira
        const wide = ch === 'U' ? 1 : 0.7;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const bg = ctx.createLinearGradient(0, sy - 70, 0, sy + 26);
        bg.addColorStop(0, 'rgba(220,230,255,0)');
        bg.addColorStop(0.5, `rgba(220,230,255,${0.1 + Math.sin(t * 0.8 + ph) * 0.03})`);
        bg.addColorStop(1, 'rgba(220,230,255,.18)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.moveTo(cx - 5 * wide, sy - 70);
        ctx.lineTo(cx + 7 * wide, sy - 70);
        ctx.lineTo(cx + 13 * wide, sy + 24);
        ctx.lineTo(cx - 11 * wide, sy + 24);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        motes(ctx, t * 0.25, 5, ph, (k, i, h) => {
          const px = cx + (h - 0.5) * 16 * wide + Math.sin(t + i) * 2;
          const py = sy - 50 + k * 72;
          circle(ctx, px, py, 0.6, `rgba(240,245,255,${0.7 * Math.sin(k * Math.PI)})`);
        });
      } else if (ch === 'H') {
        // poeira sendo puxada para dentro do buraco
        motes(ctx, t * 0.5, 4, ph, (k, i, h) => {
          const a = h * TAU + k * 2;
          const rr = 16 * (1 - k);
          circle(ctx, cx + Math.cos(a) * rr, sy + 17 + Math.sin(a) * rr * 0.7, 0.6, `rgba(170,160,190,${0.6 * (1 - k)})`);
        });
      } else if (ch === '~') {
        const a = (Math.sin(t * 1.4 + ph) + 1) / 2;
        ctx.strokeStyle = `rgba(190,220,255,${0.08 + a * 0.22})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        const o = Math.sin(t * 0.9 + ph) * 3;
        ctx.moveTo(sx + 7 + o, sy + 12);
        ctx.quadraticCurveTo(sx + 11 + o, sy + 10.5, sx + 15 + o, sy + 12);
        ctx.moveTo(sx + 17 - o, sy + 21);
        ctx.quadraticCurveTo(sx + 21 - o, sy + 19.5, sx + 25 - o, sy + 21);
        ctx.stroke();
      } else if (ch === 'L') {
        const pulse = (Math.sin(t * 2 + ph) + 1) / 2;
        glow(ctx, cx, sy + 16, 20, '#ff6a20', 0.12 + pulse * 0.12);
        // bolhas estourando
        const k = (t * 0.6 + rnd(x, y, 1)) % 1;
        const bx = sx + 8 + rnd(x, y, Math.floor(t * 0.6 + rnd(x, y, 1))) * 16;
        const by = sy + 9 + rnd(y, x, Math.floor(t * 0.6 + rnd(x, y, 1))) * 14;
        if (k < 0.7) circle(ctx, bx, by, 0.6 + k * 2.5, `rgba(255,220,120,${0.8 - k})`);
        else {
          const p = (k - 0.7) / 0.3;
          for (let i = 0; i < 4; i++) circle(ctx, bx + Math.cos(i * 1.6) * p * 5, by - Math.sin(i * 1.6) * p * 5 - p * 3, 0.6, `rgba(255,190,80,${1 - p})`);
        }
        // brasas subindo
        motes(ctx, t * 0.4, 2, ph, (kk, i, h) => {
          circle(ctx, sx + 6 + h * 20, sy + 16 - kk * 26, 0.6, `rgba(255,${150 + Math.round(h * 80)},60,${0.9 * (1 - kk)})`);
        });
      }
    }
  }
}

// Jogador usando uma ligação: cair, descer, subir escada ou corda
function drawPlayerLink(ctx, sx, sy, t) {
  const a = G.linkAnim;
  const k = clamp((performance.now() - a.t0) / a.dur, 0, 1);
  const look = playerLook();
  const ch = G.map.tiles[G.tile.y] && G.map.tiles[G.tile.y][G.tile.x];
  ctx.save();
  if (a.type === 'fall' || a.type === 'descend') {
    // afunda e some na abertura
    ctx.beginPath();
    ctx.rect(sx - 60, sy - 120, 120, 120 - (a.type === 'fall' ? 10 : 6));
    ctx.clip();
    const d = a.type === 'fall' ? k * k * 46 : k * 40;
    if (a.type === 'fall') ctx.translate(sx, sy), ctx.rotate(Math.sin(k * 18) * 0.12 * (1 - k)), ctx.translate(-sx, -sy);
    drawPerson(ctx, sx, sy + d, look, t, a.type === 'fall' ? { x: 0, y: 1 } : { x: 0, y: -1 }, a.type === 'descend', { hurtT: a.type === 'fall' ? t - 0.05 : undefined, noDust: true });
  } else if (a.type === 'climb' || a.type === 'rope') {
    if (a.type === 'rope') {
      // a corda pendurada do buraco de cima
      ctx.strokeStyle = '#c8a066';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      const sw = Math.sin(t * 6) * 2 * (1 - k);
      ctx.moveTo(sx, sy - 140);
      ctx.quadraticCurveTo(sx + sw, sy - 60, sx + sw * 0.5, sy - 4);
      ctx.stroke();
    }
    ctx.globalAlpha = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
    drawPerson(ctx, sx, sy - k * (a.type === 'rope' ? 46 : 32), look, t * 1.4, { x: 0, y: -1 }, true, { noDust: true });
  } else {
    // escadaria: anda para dentro dela, sumindo
    const down = ch === '>';
    ctx.globalAlpha = 1 - k * 0.85;
    drawPerson(ctx, sx, sy + (down ? k * 10 : -k * 10), look, t, down ? { x: 0, y: 1 } : { x: 0, y: -1 }, true, { noDust: true });
  }
  ctx.restore();
}

function drawAnimatedTiles(ctx, map, camX, camY, t, x0, y0, x1, y1) {
  if (map.type === 'village') drawVillageAnimated(ctx, map, camX, camY, t, x0, y0, x1, y1);
  else {
    drawDungeonAnimated(ctx, map, camX, camY, t, x0, y0, x1, y1);
    drawLinkTilesAnimated(ctx, map, camX, camY, t, x0, y0, x1, y1);
  }
}
