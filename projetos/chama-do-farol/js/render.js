'use strict';

// =====================================================================
// Cenário. O chão de cada mapa é desenhado uma vez numa imagem
// (map.layer); a cada quadro só desenhamos o que se mexe por cima.
// =====================================================================

const vt = (map, x, y) => (x < 0 || y < 0 || x >= map.w || y >= map.h ? 'T' : map.tiles[y][x]);

function ensureLayer(map) {
  if (map.layer) return map.layer;
  const c = document.createElement('canvas');
  c.width = map.w * TILE * RES;
  c.height = map.h * TILE * RES;
  const g = c.getContext('2d');
  g.scale(RES, RES);
  if (map.type === 'village') paintVillageBase(g, map);
  for (let y = 0; y < map.h; y++) {
    for (let x = 0; x < map.w; x++) {
      if (map.type === 'village') paintVillageTile(g, map, x, y);
      else paintDungeonTile(g, map, x, y);
    }
  }
  if (map.type === 'dungeon') for (const d of map.decor) paintDecor(g, d, map.floor);
  map.layer = c;
  return c;
}

// Retângulo com cantos arredondados só onde a vizinhança é diferente
function roundedTile(g, map, x, y, same, fill) {
  const s = (dx, dy) => same(vt(map, x + dx, y + dy));
  const up = s(0, -1);
  const dn = s(0, 1);
  const lf = s(-1, 0);
  const rt = s(1, 0);
  const r = 11;
  const radii = [!up && !lf ? r : 0, !up && !rt ? r : 0, !dn && !rt ? r : 0, !dn && !lf ? r : 0];
  g.fillStyle = fill;
  g.beginPath();
  if (g.roundRect) g.roundRect(x * TILE, y * TILE, TILE, TILE, radii);
  else g.rect(x * TILE, y * TILE, TILE, TILE);
  g.fill();
  return { up, dn, lf, rt };
}

// Vila e caverna (pintura, objetos e partes animadas): veja js/scenery.js

function drawEntity(ctx, e, cx, by, t) {
  if (e.type === 'npc') drawPerson(ctx, cx, by, e, t, e.dir || { x: 0, y: 1 }, false);
  else if (e.type === 'enemy') {
    const et = t * (e.alert ? 1.8 : 1) + e.idSeed;
    drawMonster(ctx, e.shape, cx, by, 26, e.color, et, monsterAnim(e, t, et - t, e.alert ? G.px : null));
    if (e.alert) {
      ctx.font = 'bold 20px VT323, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff6b6b';
      ctx.fillText('!', cx, by - 30 + Math.sin(t * 10) * 1.5);
    }
    if (e.group.length > 1) {
      ctx.font = '16px VT323, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffcf5a';
      ctx.fillText(`x${e.group.length}`, cx + 13, by - 22);
    }
  } else if (e.type === 'unit') drawUnit(ctx, e, cx, by, t);
  else if (e.type === 'boss') drawMonster(ctx, 'boss', cx, by, 34, e.color, t, monsterAnim(e, t, 0, G.px));
  else if (e.type === 'bau') drawChest(ctx, cx, by, t);
  else if (e.type === 'gato') drawCat(ctx, cx, by, t);
}

// =====================================================================
// Névoa da caverna, suave
// Cada casa guarda uma escuridão (0 = visível, FOG_SEEN = já vista,
// 1 = nunca vista) que muda aos poucos. A névoa é desenhada numa imagem
// de 1 pixel por casa e ampliada com suavização: as bordas viram degradê.
// =====================================================================
const FOG_SEEN = 0.55;
const FOG_SPEED = 9; // quanto maior, mais rápido a névoa acompanha
let fogCanvas = null;
let fogImage = null;

function drawFog(ctx, map, camX, camY) {
  const n = map.w * map.h;
  const nowT = performance.now();
  if (!map.fogA) {
    // Primeira vez no andar: já começa no estado certo, sem fade
    map.fogA = new Float32Array(n);
    for (let i = 0; i < n; i++) map.fogA[i] = map.vis[i] ? 0 : map.seen[i] ? FOG_SEEN : 1;
    map.fogT = nowT;
  }
  const dt = Math.min(0.1, (nowT - map.fogT) / 1000);
  map.fogT = nowT;
  const k = Math.min(1, dt * FOG_SPEED);

  if (!fogCanvas || fogCanvas.width !== map.w || fogCanvas.height !== map.h) {
    fogCanvas = document.createElement('canvas');
    fogCanvas.width = map.w;
    fogCanvas.height = map.h;
    fogImage = fogCanvas.getContext('2d').createImageData(map.w, map.h);
  }
  const px = fogImage.data;
  for (let i = 0; i < n; i++) {
    const target = map.vis[i] ? 0 : map.seen[i] ? FOG_SEEN : 1;
    const a = map.fogA[i] + (target - map.fogA[i]) * k;
    map.fogA[i] = a;
    const o = i * 4;
    px[o] = 4;
    px[o + 1] = 2;
    px[o + 2] = 10;
    px[o + 3] = Math.round(a * 255);
  }
  fogCanvas.getContext('2d').putImageData(fogImage, 0, 0);

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(fogCanvas, 0, 0, map.w, map.h, -camX, -camY, map.w * TILE, map.h * TILE);
  ctx.imageSmoothingQuality = 'low';
  ctx.restore();
}

// =====================================================================
// Mapa completo
// =====================================================================
function drawMap(ctx, t) {
  const map = G.map;
  const W = VW;
  const H = VH;
  ctx.setTransform(RES, 0, 0, RES, 0, 0);
  const camX = Math.round(clamp(G.cam.x - W / 2, 0, map.w * TILE - W));
  const camY = Math.round(clamp(G.cam.y - H / 2, 0, map.h * TILE - H));
  G.lastCam = { x: camX, y: camY };

  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  if (FX.shake > 0.3) ctx.translate(Math.round(randf(-FX.shake, FX.shake)), Math.round(randf(-FX.shake, FX.shake)));

  ctx.drawImage(ensureLayer(map), camX * RES, camY * RES, W * RES, H * RES, 0, 0, W, H);

  const x0 = Math.floor(camX / TILE);
  const y0 = Math.floor(camY / TILE);
  const x1 = x0 + VIEW_W;
  const y1 = y0 + VIEW_H;
  drawAnimatedTiles(ctx, map, camX, camY, t, x0, y0, x1, y1);

  if (map.type === 'dungeon') drawFog(ctx, map, camX, camY);

  // Tudo que tem altura, ordenado pelos pés (quem está mais abaixo fica na frente)
  const showPlayer = G.player && G.scene !== 'title';
  const list = [];
  for (const e of map.entities) {
    let alpha = 1;
    if (map.type === 'dungeon' && e.type !== 'unit') {
      // Some/aparece junto com a névoa, em vez de piscar
      alpha = 1 - clamp(map.fogA[e.y * map.w + e.x] / FOG_SEEN, 0, 1);
      if (alpha < 0.02) continue;
    }
    const f = entFeet(e);
    list.push({ e, x: f.x, y: f.y, alpha });
  }
  if (map.props) {
    for (const p of map.props) {
      if (p.x < x0 - 1 || p.x > x1 + 1 || p.y < y0 - 1 || p.y > y1 + 2) continue;
      let alpha = 1;
      if (map.type === 'dungeon') {
        alpha = map.fogA ? 1 - clamp(map.fogA[p.y * map.w + p.x] / FOG_SEEN, 0, 1) : 0;
        if (alpha < 0.02) continue;
      }
      list.push({ p, x: (p.x + 0.5) * TILE, y: (p.y + 1) * TILE - 3, alpha });
    }
  }
  if (showPlayer) list.push({ player: true, x: G.px, y: G.py });
  list.sort((a, b) => a.y - b.y);

  for (const it of list) {
    const sx = Math.round(it.x - camX);
    const sy = Math.round(it.y - camY);
    if (it.player) {
      if (G.linkAnim) drawPlayerLink(ctx, sx, sy, t);
      else drawPerson(ctx, sx, sy, playerLook(), t, G.facing, G.moving, { attackT: G.attackT });
    } else if (it.p) {
      ctx.globalAlpha = it.alpha === undefined ? 1 : it.alpha;
      drawProp(ctx, it.p, sx, sy, t);
      ctx.globalAlpha = 1;
    }
    else {
      ctx.globalAlpha = it.alpha;
      drawEntity(ctx, it.e, sx, sy, t);
      ctx.globalAlpha = 1;
    }
  }

  drawParticles(ctx, camX, camY, false);
  if (map.type === 'dungeon') drawLighting(ctx, camX, camY, t);
  else {
    drawVillageLife(ctx, camX, camY, t);
    drawVillageAmbience(ctx, camX, camY, t);
  }
  drawParticles(ctx, camX, camY, true);
  drawEffects(ctx, camX, camY);

  if (G.combat) {
    drawCombatUnder(ctx, camX, camY);
    drawCombatOver(ctx, camX, camY);
  }

  // Balão de interação
  if (showPlayer && G.near && G.scene === 'explore' && !UI.active) {
    const f = entFeet(G.near);
    const bx = Math.round(f.x - camX);
    const by = Math.round(f.y - camY) - 50 + Math.sin(t * 5) * 2;
    rrect(ctx, bx - 14, by - 12, 28, 18, 5, 'rgba(18,15,32,.92)');
    tri(ctx, bx - 4, by + 6, bx + 4, by + 6, bx, by + 11, 'rgba(18,15,32,.92)');
    ctx.font = '18px VT323, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffcf5a';
    ctx.fillText(G.near.type === 'npc' ? '...' : '!', bx, by + 2);
  }
  ctx.restore();
  drawScreenFX(ctx);
}
