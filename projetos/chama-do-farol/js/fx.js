'use strict';

// =====================================================================
// Efeitos visuais: partículas, efeitos desenhados (cortes, raios, anéis,
// projéteis), iluminação da caverna, tremor de tela, fade e avisos.
// Tudo em coordenadas do mundo (pixels do mapa).
// =====================================================================
const FX = {
  parts: [],
  effects: [],
  shake: 0,
  fade: 0,
  fadeTarget: 0,
  fadeSpeed: 4,
  banner: null,
};

const now = () => performance.now();

function emit(x, y, o = {}) {
  const n = o.n || 1;
  for (let i = 0; i < n; i++) {
    const a = o.angle !== undefined ? o.angle + randf(-(o.spread ?? 0.5), o.spread ?? 0.5) : Math.random() * Math.PI * 2;
    const sp = randf(o.speedMin ?? 0, o.speed ?? 40);
    const life = o.life || 0.6;
    FX.parts.push({
      x: x + randf(-(o.jx || 0), o.jx || 0),
      y: y + randf(-(o.jy || 0), o.jy || 0),
      vx: Math.cos(a) * sp + (o.vx || 0),
      vy: Math.sin(a) * sp + (o.vy || 0),
      g: o.gravity || 0,
      drag: o.drag ?? 1.5,
      life: 0,
      max: randf(life * 0.6, life),
      size: o.size || 2,
      size1: o.size1 ?? (o.size || 2) * 0.2,
      color: Array.isArray(o.color) ? pick(o.color) : o.color || '#fff',
      glow: !!o.glow,
      shape: o.shape || 'circle',
      rot: Math.random() * 6.28,
      vr: randf(-5, 5),
      alpha: o.alpha ?? 1,
    });
  }
}

function addEffect(e) {
  e.t0 = now();
  FX.effects.push(e);
  return e;
}

function shake(n) { FX.shake = Math.max(FX.shake, n); }

function banner(text, color = '#ffcf5a', dur = 1300) {
  FX.banner = { text, color, t0: now(), dur };
}

function fadeTo(target, ms) {
  FX.fadeTarget = target;
  FX.fadeSpeed = 1000 / ms;
  return sleep(ms + 20);
}

// ---------------------------------------------------------------------
// Atualização
// ---------------------------------------------------------------------
function updateFX(dt) {
  for (const p of FX.parts) {
    p.life += dt;
    p.vy += p.g * dt;
    const d = Math.max(0, 1 - p.drag * dt);
    p.vx *= d;
    p.vy *= d;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
  }
  FX.parts = FX.parts.filter((p) => p.life < p.max);
  if (FX.parts.length > 1200) FX.parts.splice(0, FX.parts.length - 1200);

  const t = now();
  for (const e of FX.effects) {
    if (e.type !== 'proj') continue;
    const k = clamp((t - e.t0) / e.dur, 0, 1);
    const x = e.x0 + (e.x1 - e.x0) * k;
    const y = e.y0 + (e.y1 - e.y0) * k - Math.sin(k * Math.PI) * (e.arc || 0);
    const trail = PROJ_TRAIL[e.kind];
    if (trail) emit(x, y, trail);
  }
  FX.effects = FX.effects.filter((e) => t - e.t0 < e.dur);

  FX.shake = Math.max(0, FX.shake - dt * 30);
  if (FX.fade !== FX.fadeTarget) {
    const s = FX.fadeSpeed * dt;
    FX.fade = FX.fade < FX.fadeTarget ? Math.min(FX.fadeTarget, FX.fade + s) : Math.max(FX.fadeTarget, FX.fade - s);
  }
}

// ---------------------------------------------------------------------
// Projéteis
// ---------------------------------------------------------------------
const PROJ_TRAIL = {
  fire: { n: 2, color: ['#ffb347', '#ff6a2b', '#ffd36b'], glow: true, size: 4, life: 0.4, speed: 20, gravity: -40 },
  arcane: { n: 2, color: ['#9ad0ff', '#c9b3ff', '#ffffff'], glow: true, size: 3, life: 0.35, speed: 15 },
  dark: { n: 2, color: ['#7a3fc0', '#3a1a5c', '#c58bff'], glow: true, size: 5, life: 0.5, speed: 12 },
  drain: { n: 2, color: ['#ffe9a8', '#c58bff'], glow: true, size: 3, life: 0.4, speed: 10 },
  ice: { n: 1, color: ['#e6f6ff', '#9ad0ff'], glow: true, size: 3, life: 0.4, speed: 15 },
  thorn: { n: 1, color: ['#7fd05a', '#3f8a3f'], size: 2.5, life: 0.35, speed: 15 },
  holy: { n: 2, color: ['#fff3b0', '#ffd23f'], glow: true, size: 3, life: 0.4, speed: 15 },
  frost: { n: 1, color: ['#e6f6ff', '#bfe3ff'], glow: true, size: 3, life: 0.4, speed: 15 },
  poison: { n: 1, color: ['#9be15d', '#5fa83a'], glow: true, size: 3, life: 0.4, speed: 10 },
};

const PROJ_STYLE = {
  arrow: { speed: 900, arc: 8 },
  knife: { speed: 700, arc: 6 },
  stone: { speed: 600, arc: 18 },
  fire: { speed: 480, color: '#ff8a3d' },
  arcane: { speed: 560, color: '#9ad0ff' },
  dark: { speed: 420, color: '#9b5de5' },
  drain: { speed: 380, color: '#ffe9a8' },
  thorn: { speed: 560, color: '#7fd05a' },
  holy: { speed: 560, color: '#ffe066' },
  frost: { speed: 500, color: '#cfeeff' },
  poison: { speed: 500, color: '#9be15d' },
};

// Lança um projétil de `from` até `to` (pixels) e espera ele chegar.
function fxProjectile(kind, from, to) {
  const st = PROJ_STYLE[kind] || PROJ_STYLE.arcane;
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const dur = clamp((dist / st.speed) * 1000, 120, 650);
  addEffect({ type: 'proj', kind, x0: from.x, y0: from.y, x1: to.x, y1: to.y, dur, arc: st.arc || 0, color: st.color });
  return sleep(dur);
}

// ---------------------------------------------------------------------
// Efeitos prontos
// ---------------------------------------------------------------------
function fxSlash(x, y, angle, color = '#ffffff', big = false) {
  addEffect({ type: 'slash', x, y, angle, color, dur: 220, r: big ? 26 : 19, w: big ? 6 : 4 });
}

function fxHit(x, y, color = '#ffffff', crit = false) {
  emit(x, y, { n: crit ? 18 : 9, color: [color, '#ffffff'], shape: 'spark', speed: crit ? 200 : 140, speedMin: 50, life: 0.35, size: 2, drag: 4, glow: true });
  addEffect({ type: 'ring', x, y, r0: 4, r1: crit ? 34 : 22, color, w: 3, dur: 260 });
  if (crit) shake(7);
}

function fxDeath(x, y, color) {
  emit(x, y - 12, { n: 26, color: [color, '#ffffff', 'rgba(0,0,0,.6)'], speed: 90, speedMin: 20, life: 0.8, size: 4, gravity: -20, drag: 2.5 });
  emit(x, y - 8, { n: 10, color: 'rgba(60,50,70,.6)', speed: 25, life: 1.1, size: 7, size1: 14, gravity: -30, drag: 1 });
  addEffect({ type: 'ring', x, y: y - 8, r0: 6, r1: 30, color, w: 2, dur: 400 });
}

function fxHeal(x, y) {
  emit(x, y - 10, { n: 22, color: ['#7dff9b', '#d4ffd9', '#ffffff'], glow: true, speed: 20, life: 1, size: 3, gravity: -60, jx: 12, jy: 6, shape: 'plus' });
  addEffect({ type: 'ring', x, y: y - 2, r0: 6, r1: 24, color: '#7dff9b', w: 2, dur: 500, flat: true });
}

function fxBuff(x, y, color) {
  emit(x, y - 10, { n: 18, color: [color, '#ffffff'], glow: true, speed: 15, life: 0.9, size: 2.5, gravity: -70, jx: 12, jy: 4 });
  addEffect({ type: 'ring', x, y: y - 2, r0: 20, r1: 6, color, w: 2, dur: 450, flat: true });
}

function fxDust(x, y, color) {
  emit(x, y - 1, { n: 2, color, speed: 18, life: 0.45, size: 3, size1: 6, gravity: -8, drag: 3, alpha: 0.5, angle: -Math.PI / 2, spread: 1.4 });
}

// Efeito de área por tipo (centro em pixels, raio em casas).
function fxArea(kind, cx, cy, r, targets) {
  const R = (r + 0.5) * TILE;
  if (kind === 'fire' || kind === 'bomb') {
    emit(cx, cy - 10, { n: 50, color: ['#ffb347', '#ff6a2b', '#ffd36b', '#ffffff'], glow: true, speed: R * 3, speedMin: 40, life: 0.6, size: 5, drag: 4 });
    emit(cx, cy - 10, { n: 16, color: 'rgba(50,40,40,.6)', speed: 50, life: 1.2, size: 8, size1: 18, gravity: -25 });
    addEffect({ type: 'ring', x: cx, y: cy - 6, r0: 8, r1: R, color: '#ff8a3d', w: 6, dur: 400 });
    addEffect({ type: 'flash', x: cx, y: cy, r: R * 1.4, color: '255,150,60', dur: 300 });
    shake(8);
  } else if (kind === 'ice') {
    for (let i = 0; i < 26; i++) {
      addEffect({ type: 'shard', x: cx + randf(-R, R), y: cy + randf(-R, R), h: randf(10, 22), dur: randf(450, 800) });
    }
    emit(cx, cy, { n: 50, color: ['#e6f6ff', '#9ad0ff', '#ffffff'], glow: true, speed: 60, life: 1.2, size: 2.5, jx: R, jy: R, gravity: 30 });
    addEffect({ type: 'flash', x: cx, y: cy, r: R * 1.3, color: '150,210,255', dur: 400 });
    shake(4);
  } else if (kind === 'lightning') {
    const pts = (targets && targets.length ? targets : [{ px: cx, py: cy }]).slice(0, 8);
    for (const t of pts) addEffect({ type: 'bolt', x: t.px, y: t.py - 12, dur: 320 });
    for (let i = 0; i < 3; i++) addEffect({ type: 'bolt', x: cx + randf(-R, R), y: cy + randf(-R, R), dur: 260 });
    addEffect({ type: 'flash', x: cx, y: cy, r: R * 2, color: '200,220,255', dur: 200 });
    shake(6);
  } else if (kind === 'thorns') {
    for (let i = 0; i < 22; i++) addEffect({ type: 'spike', x: cx + randf(-R, R), y: cy + randf(-R * 0.8, R * 0.8), h: randf(8, 18), dur: randf(500, 800) });
    emit(cx, cy, { n: 24, color: ['#7fd05a', '#3f8a3f', '#a5d86b'], speed: 70, life: 0.7, size: 3, jx: R * 0.6, jy: R * 0.6, gravity: 80 });
  } else if (kind === 'holy') {
    addEffect({ type: 'pillar', x: cx, y: cy, w: R * 1.2, dur: 650 });
    emit(cx, cy - 20, { n: 40, color: ['#fff3b0', '#ffd23f', '#ffffff'], glow: true, speed: 50, life: 1, size: 3, jx: R * 0.7, jy: R * 0.5, gravity: -60 });
    shake(4);
  } else if (kind === 'arrows') {
    for (let i = 0; i < 14; i++) {
      const tx = cx + randf(-R, R);
      const ty = cy + randf(-R, R);
      addEffect({ type: 'fallarrow', x: tx, y: ty, dur: 380, delay: randf(0, 200) });
    }
    emit(cx, cy, { n: 20, color: ['#c9b48a', '#8a6a3a'], speed: 50, life: 0.6, size: 2, jx: R, jy: R, gravity: 60 });
  } else {
    addEffect({ type: 'flash', x: cx, y: cy, r: R * 1.3, color: '150,200,255', dur: 400 });
  }
}

// ---------------------------------------------------------------------
// Desenho
// ---------------------------------------------------------------------
function drawParticles(ctx, camX, camY, glow) {
  ctx.save();
  if (glow) ctx.globalCompositeOperation = 'lighter';
  for (const p of FX.parts) {
    if (p.glow !== glow) continue;
    const k = p.life / p.max;
    const s = p.size + (p.size1 - p.size) * k;
    if (s <= 0.1) continue;
    ctx.globalAlpha = p.alpha * (1 - k * k);
    const x = p.x - camX;
    const y = p.y - camY;
    ctx.fillStyle = p.color;
    ctx.strokeStyle = p.color;
    if (p.shape === 'spark') {
      ctx.lineWidth = s;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - p.vx * 0.05, y - p.vy * 0.05);
      ctx.stroke();
    } else if (p.shape === 'square') {
      ctx.fillRect(x - s / 2, y - s / 2, s, s);
    } else if (p.shape === 'plus') {
      ctx.fillRect(x - s, y - s / 3, s * 2, (s * 2) / 3);
      ctx.fillRect(x - s / 3, y - s, (s * 2) / 3, s * 2);
    } else if (p.shape === 'leaf') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, s, s * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(x, y, s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function jagged(ctx, x0, y0, x1, y1, segs, amp) {
  ctx.moveTo(x0, y0);
  for (let i = 1; i < segs; i++) {
    const k = i / segs;
    ctx.lineTo(x0 + (x1 - x0) * k + randf(-amp, amp), y0 + (y1 - y0) * k + randf(-amp * 0.3, amp * 0.3));
  }
  ctx.lineTo(x1, y1);
}

function drawEffects(ctx, camX, camY) {
  const t = now();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const e of FX.effects) {
    const age = t - e.t0 - (e.delay || 0);
    if (age < 0) continue;
    const k = clamp(age / (e.dur - (e.delay || 0)), 0, 1);
    const x = e.x - camX;
    const y = e.y - camY;
    switch (e.type) {
      case 'slash': {
        ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = e.color;
        ctx.lineWidth = e.w * (1 - k * 0.6);
        ctx.beginPath();
        const a0 = e.angle - 1.3;
        ctx.arc(x, y, e.r, a0, a0 + 2.6 * Math.min(1, k * 2.2));
        ctx.stroke();
        break;
      }
      case 'ring': {
        ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = e.color;
        ctx.lineWidth = e.w;
        ctx.beginPath();
        const r = e.r0 + (e.r1 - e.r0) * (1 - (1 - k) * (1 - k));
        if (e.flat) ctx.ellipse(x, y, r, r * 0.4, 0, 0, Math.PI * 2);
        else ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case 'flash': {
        const g = ctx.createRadialGradient(x, y, 0, x, y, e.r);
        g.addColorStop(0, `rgba(${e.color},${0.55 * (1 - k)})`);
        g.addColorStop(1, `rgba(${e.color},0)`);
        ctx.globalAlpha = 1;
        ctx.fillStyle = g;
        ctx.fillRect(x - e.r, y - e.r, e.r * 2, e.r * 2);
        break;
      }
      case 'bolt': {
        ctx.globalAlpha = 1 - k;
        for (const [w, c] of [[6, 'rgba(140,170,255,.5)'], [2.5, '#ffffff']]) {
          ctx.strokeStyle = c;
          ctx.lineWidth = w;
          ctx.beginPath();
          jagged(ctx, x + randf(-20, 20), y - 260, x, y, 9, 14);
          ctx.stroke();
        }
        break;
      }
      case 'shard': {
        const h = e.h * Math.min(1, k * 4);
        ctx.globalAlpha = 1 - Math.max(0, k - 0.6) / 0.4;
        ctx.fillStyle = 'rgba(200,235,255,.85)';
        ctx.beginPath();
        ctx.moveTo(x - 3, y);
        ctx.lineTo(x, y - h);
        ctx.lineTo(x + 3, y);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'spike': {
        const h = e.h * Math.min(1, k * 5);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1 - Math.max(0, k - 0.65) / 0.35;
        ctx.fillStyle = '#4f8a2f';
        ctx.beginPath();
        ctx.moveTo(x - 3.5, y);
        ctx.lineTo(x + 1, y - h);
        ctx.lineTo(x + 3.5, y);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#a5d86b';
        ctx.fillRect(x, y - h * 0.8, 1, h * 0.6);
        ctx.globalCompositeOperation = 'lighter';
        break;
      }
      case 'pillar': {
        const g = ctx.createLinearGradient(x - e.w / 2, 0, x + e.w / 2, 0);
        const a = Math.sin(k * Math.PI) * 0.6;
        g.addColorStop(0, 'rgba(255,230,120,0)');
        g.addColorStop(0.5, `rgba(255,240,170,${a})`);
        g.addColorStop(1, 'rgba(255,230,120,0)');
        ctx.globalAlpha = 1;
        ctx.fillStyle = g;
        ctx.fillRect(x - e.w / 2, y - 300, e.w, 310);
        break;
      }
      case 'fallarrow': {
        if (k >= 1) break;
        const yy = y - 160 * (1 - k);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#d9c79a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, yy - 12);
        ctx.lineTo(x, yy);
        ctx.stroke();
        ctx.globalCompositeOperation = 'lighter';
        break;
      }
      case 'proj':
        drawProjectile(ctx, e, k, camX, camY);
        break;
    }
  }
  ctx.restore();
}

function drawProjectile(ctx, e, k, camX, camY) {
  const x = e.x0 + (e.x1 - e.x0) * k - camX;
  const y = e.y0 + (e.y1 - e.y0) * k - Math.sin(k * Math.PI) * (e.arc || 0) - camY;
  const ang = Math.atan2(e.y1 - e.y0, e.x1 - e.x0);
  ctx.globalAlpha = 1;
  if (e.kind === 'arrow' || e.kind === 'knife' || e.kind === 'stone') {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.translate(x, y);
    if (e.kind === 'stone') {
      circle(ctx, 0, 0, 3, '#9a8f80');
    } else if (e.kind === 'knife') {
      ctx.rotate(k * 25);
      ctx.fillStyle = '#dfe6ee';
      ctx.fillRect(-6, -1.5, 9, 3);
      ctx.fillStyle = '#6b4423';
      ctx.fillRect(3, -2, 4, 4);
    } else {
      ctx.rotate(ang);
      ctx.strokeStyle = '#e8dcc0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(4, 0);
      ctx.stroke();
      tri(ctx, 4, -3, 4, 3, 9, 0, '#cfd6dd');
      tri(ctx, -12, 0, -16, -3, -14, 0, '#c0392b');
      tri(ctx, -12, 0, -16, 3, -14, 0, '#c0392b');
    }
    ctx.restore();
    return;
  }
  const g = ctx.createRadialGradient(x, y, 0, x, y, 14);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.35, e.color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - 14, y - 14, 28, 28);
}

// Iluminação da caverna: escuridão com "furos" de luz.
let lightCanvas = null;
function drawLighting(ctx, camX, camY, t) {
  const W = VW;
  const H = VH;
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    // a luz é só degradê suave: pode ficar em 1x e ser ampliada
    lightCanvas.width = W;
    lightCanvas.height = H;
  }
  const l = lightCanvas.getContext('2d');
  const map = G.map;
  l.globalCompositeOperation = 'source-over';
  l.clearRect(0, 0, W, H);
  l.fillStyle = 'rgba(6,4,14,0.9)';
  l.fillRect(0, 0, W, H);
  l.globalCompositeOperation = 'destination-out';

  const hole = (x, y, r, i) => {
    if (x < -r || y < -r || x > W + r || y > H + r) return;
    const g = l.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${i})`);
    g.addColorStop(0.55, `rgba(0,0,0,${i * 0.7})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    l.fillStyle = g;
    l.fillRect(x - r, y - r, r * 2, r * 2);
  };

  const flick = Math.sin(t * 9) * 3 + Math.sin(t * 23) * 2;
  hole(G.px - camX, G.py - 14 - camY, 205 + flick, 1);
  const visible = [];
  for (const L of map.lights) {
    if (!map.seen[L.ty * map.w + L.tx]) continue;
    const x = L.x - camX;
    const y = L.y - camY;
    if (x < -150 || y < -150 || x > W + 150 || y > H + 150) continue;
    const f = L.flicker ? Math.sin(t * 8 + L.x) * 6 + Math.sin(t * 19 + L.y) * 3 : Math.sin(t * 2 + L.x) * 3;
    hole(x, y, L.r + f, 0.9);
    visible.push({ L, x, y, f });
  }
  for (const e of FX.effects) {
    if (e.type === 'proj' && PROJ_TRAIL[e.kind]) {
      const k = clamp((now() - e.t0) / e.dur, 0, 1);
      hole(e.x0 + (e.x1 - e.x0) * k - camX, e.y0 + (e.y1 - e.y0) * k - camY, 80, 0.8);
    } else if (e.type === 'flash' || e.type === 'pillar' || e.type === 'bolt') {
      hole(e.x - camX, e.y - camY, 160, 0.8);
    }
  }
  ctx.imageSmoothingQuality = 'low';
  ctx.drawImage(lightCanvas, 0, 0, W, H);

  // Brilho colorido das fontes de luz
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const { L, x, y, f } of visible) {
    const r = L.r * 0.55 + f;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${L.color},0.28)`);
    g.addColorStop(1, `rgba(${L.color},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.restore();
}

// Sombras de nuvens, luz do sol e brilho dos postes na vila.
function drawVillageAmbience(ctx, camX, camY, t) {
  const map = G.map;
  const W = VW;
  const H = VH;
  ctx.save();
  for (let i = 0; i < 4; i++) {
    const span = map.w * TILE + 700;
    const x = ((t * 14 + i * 430) % span) - 350 - camX;
    const y = ((i * 263 + 140) % (map.h * TILE)) - camY + Math.sin(t * 0.1 + i) * 30;
    const g = ctx.createRadialGradient(x, y, 20, x, y, 190);
    g.addColorStop(0, 'rgba(10,20,40,0.13)');
    g.addColorStop(1, 'rgba(10,20,40,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 190, y - 190, 380, 380);
  }
  const sun = ctx.createLinearGradient(0, 0, W, H);
  sun.addColorStop(0, 'rgba(255,225,160,0.10)');
  sun.addColorStop(1, 'rgba(255,200,120,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, W, H);

  ctx.globalCompositeOperation = 'lighter';
  for (const L of map.lights) {
    const x = L.x - camX;
    const y = L.y - camY;
    if (x < -80 || y < -80 || x > W + 80 || y > H + 80) continue;
    const r = 36 + Math.sin(t * 6 + L.x) * 2;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${L.color},0.35)`);
    g.addColorStop(1, `rgba(${L.color},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.restore();
}

// Partículas de ambiente (pólen na vila, poeira e brasas na caverna).
function ambientParticles(dt) {
  const map = G.map;
  if (!map || G.scene === 'title') return;
  if (map.type === 'village') {
    if (Math.random() < dt * 5) {
      emit(G.cam.x + randf(-340, 340), G.cam.y + randf(-260, 260), {
        color: ['#fff6c8', '#ffe9a8', '#ffffff'], glow: true, size: 1.4, size1: 1.4, life: 4, speed: 8, vx: 10, vy: -3, drag: 0, alpha: 0.7,
      });
    }
    if (Math.random() < dt * 0.8) {
      emit(G.cam.x + randf(-340, 340), G.cam.y - 260, {
        color: ['#6fae4a', '#c9a13a', '#8bc34a'], shape: 'leaf', size: 3, size1: 3, life: 7, speed: 10, vx: 18, vy: 22, drag: 0, alpha: 0.9,
      });
    }
  } else {
    if (Math.random() < dt * 6) {
      emit(G.px + randf(-200, 200), G.py + randf(-160, 120), {
        color: ['#bfb5d9', '#ffffff'], glow: true, size: 1, size1: 1, life: 3, speed: 6, vy: -4, drag: 0, alpha: 0.45,
      });
    }
    for (const L of map.lights) {
      if (!L.flicker || Math.random() > dt * 1.5) continue;
      if (Math.abs(L.x - G.px) > 360 || Math.abs(L.y - G.py) > 280) continue;
      emit(L.x, L.y - 4, { color: ['#ffb347', '#ffd36b'], glow: true, size: 1.5, size1: 0.5, life: 1, speed: 10, vy: -30, drag: 0.5 });
    }
  }
}

// Fade, aviso no centro e tremor (coordenadas da tela).
function drawScreenFX(ctx) {
  const W = VW;
  const H = VH;
  const b = FX.banner;
  if (b) {
    const k = (now() - b.t0) / b.dur;
    if (k >= 1) FX.banner = null;
    else {
      const a = k < 0.15 ? k / 0.15 : k > 0.75 ? (1 - k) / 0.25 : 1;
      const s = 1 + (1 - Math.min(1, k * 6)) * 0.4;
      ctx.save();
      ctx.globalAlpha = a;
      const g = ctx.createLinearGradient(0, 0, W, 0);
      g.addColorStop(0, 'rgba(10,8,20,0)');
      g.addColorStop(0.5, 'rgba(10,8,20,0.75)');
      g.addColorStop(1, 'rgba(10,8,20,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, H * 0.4 - 26, W, 52);
      ctx.translate(W / 2, H * 0.4);
      ctx.scale(s, s);
      ctx.font = '40px VT323, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#000';
      ctx.strokeText(b.text, 0, 0);
      ctx.fillStyle = b.color;
      ctx.fillText(b.text, 0, 0);
      ctx.restore();
    }
  }
  if (FX.fade > 0) {
    ctx.fillStyle = `rgba(0,0,0,${FX.fade})`;
    ctx.fillRect(0, 0, W, H);
  }
}
