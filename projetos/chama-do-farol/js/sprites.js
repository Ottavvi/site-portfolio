'use strict';

// =====================================================================
// Sprites: personagens (rosto, cabelo e barba editáveis) e monstros,
// todos animados com código (sem imagens).
// =====================================================================

function shadeColor(hex, k) {
  if (!hex || hex[0] !== '#') return hex;
  const full = hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex;
  const n = parseInt(full.slice(1), 16);
  const f = (v) => clamp(Math.round(v * k), 0, 255);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
function mixColor(a, b, k) {
  const p = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const [x, y] = [p(a), p(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',')})`;
}
const easeOut = (k) => 1 - (1 - k) * (1 - k);
const easeInOut = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

// =====================================================================
// PERSONAGEM
// Proporção de ~3,3 cabeças. Pés em (0,0), quadril em y=-14,
// ombros em y=-26.5 e centro da cabeça em y=-33.4.
// De frente: mão da arma do lado esquerdo da tela (x<0), escudo à direita.
// De lado: olhando para +x (espelhado para a esquerda).
// =====================================================================
const BODY = { hip: -14, sh: -26.4, hy: -33.4 };
const SKIN_OL = 'rgba(40,22,26,.45)';

// Completa os campos que faltam (NPCs antigos usam long/beard/helmet/staff)
function normLook(o) {
  if (o._norm) return o._norm;
  const n = { ...o };
  n.hairStyle = o.hairStyle || (o.long ? 'longo' : 'curto');
  n.beardStyle = o.beardStyle || (o.beard ? 'longa' : 'none');
  n.hair = o.hair || '#3b2416';
  n.eyes = o.eyes || '#3b2a1a';
  n.body = o.body || '#7a6a5a';
  n.pants = o.pants || '#3a2f3f';
  n.boots = o.boots || { color: '#2e2228' };
  n.armor = o.armor || { a: o.robe ? 'robe' : 'cloth' };
  if (!n.head && o.helmet) n.head = { h: 'helmet', color: o.helmet === true ? '#9aa3ab' : o.helmet };
  if (!n.weapon && o.staff) n.weapon = { w: 'staff' };
  n.attackWith = o.attackWith || (n.weapon ? n.weapon.w : 'fist');
  if (!o.armor && !o.attackWith && typeof o === 'object' && o.type === 'npc') o._norm = n;
  return n;
}

// ---------------------------------------------------------------------
// Armas (empunhadura na origem, apontando para +y)
// ---------------------------------------------------------------------
function bladeGrad(ctx, steel) {
  const g = ctx.createLinearGradient(-1.3, 0, 1.3, 0);
  g.addColorStop(0, '#f6f8fb');
  g.addColorStop(0.5, steel || '#c3cad3');
  g.addColorStop(1, '#7c8590');
  return g;
}
function woodGrad(ctx, w) {
  const g = ctx.createLinearGradient(-w, 0, w, 0);
  g.addColorStop(0, '#8a5a30');
  g.addColorStop(1, '#4a2c14');
  return g;
}

function drawWeaponShape(ctx, v, t = 0) {
  const w = v.w;
  if (w === 'sword' || w === 'dagger') {
    const L = w === 'dagger' ? 6.5 : 14 * (v.len || 1);
    rrect(ctx, -0.7, -2.4, 1.4, 3.8, 0.5, '#4a2a14');
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    for (let i = 0; i < 3; i++) ctx.fillRect(-0.7, -2 + i * 1.2, 1.4, 0.35);
    circle(ctx, 0, -2.7, 1, '#c9a13a');
    const gw = w === 'dagger' ? 2.2 : 3.5;
    rrect(ctx, -gw, 1.1, gw * 2, 1.3, 0.6, '#c9a13a');
    ctx.fillStyle = bladeGrad(ctx);
    ctx.beginPath();
    ctx.moveTo(-1.15, 2.4);
    ctx.lineTo(1.15, 2.4);
    ctx.lineTo(0.95, 2.4 + L);
    ctx.lineTo(0, 4.4 + L);
    ctx.lineTo(-0.95, 2.4 + L);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(50,60,70,.55)';
    ctx.lineWidth = 0.3;
    ctx.stroke();
    ctx.fillStyle = 'rgba(80,90,105,.4)';
    ctx.fillRect(-0.18, 3, 0.36, L - 1.5);
    if (v.rune) {
      ctx.save();
      ctx.globalAlpha = 0.65 + Math.sin(t * 4) * 0.3;
      ctx.shadowColor = v.rune;
      ctx.shadowBlur = 4;
      ctx.fillStyle = v.rune;
      for (let i = 0; i < 4; i++) ctx.fillRect(-0.35, 4 + i * (L / 4.5), 0.7, 1.1);
      ctx.restore();
    }
  } else if (w === 'axe' || w === 'greataxe') {
    const big = w === 'greataxe';
    const L = big ? 24 : 13;
    ctx.fillStyle = woodGrad(ctx, 0.8);
    ctx.fillRect(-0.8, -2.5, 1.6, L + 2.5);
    ctx.fillStyle = '#2a1a10';
    ctx.fillRect(-0.9, -1, 1.8, 0.6);
    ctx.fillRect(-0.9, 1, 1.8, 0.6);
    const hy = L - (big ? 3 : 2);
    ctx.fillStyle = bladeGrad(ctx, v.steel);
    for (const s of big ? [1, -1] : [1]) {
      ctx.beginPath();
      ctx.moveTo(s * 0.8, hy - (big ? 4 : 2.6));
      ctx.quadraticCurveTo(s * (big ? 8 : 5.6), hy - (big ? 6.5 : 4.5), s * (big ? 8.6 : 6), hy + (big ? 1 : 0.6));
      ctx.quadraticCurveTo(s * (big ? 6 : 4.4), hy + (big ? 2.4 : 1.6), s * 0.8, hy + (big ? 2.2 : 1.4));
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(50,60,70,.6)';
      ctx.lineWidth = 0.3;
      ctx.stroke();
    }
    rrect(ctx, -1.2, hy - 2.4, 2.4, 3.6, 0.5, '#6b737d');
  } else if (w === 'mace' || w === 'hammer') {
    ctx.fillStyle = woodGrad(ctx, 0.75);
    ctx.fillRect(-0.75, -2.5, 1.5, 13);
    rrect(ctx, -0.95, -2.6, 1.9, 2.6, 0.5, '#4a2a14');
    if (w === 'mace') {
      if (v.spikes) for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        tri(ctx, Math.cos(a) * 2.2 - 0.6, 12.6 + Math.sin(a) * 2.2, Math.cos(a) * 2.2 + 0.6, 12.6 + Math.sin(a) * 2.2, Math.cos(a) * 4, 12.6 + Math.sin(a) * 4, '#7c8590');
      }
      const g = ctx.createRadialGradient(-0.8, 11.8, 0.3, 0, 12.6, 3);
      g.addColorStop(0, '#f2f5f8');
      g.addColorStop(1, '#6b737d');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 12.6, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5a626b';
      for (const x of [-2.6, 2.6]) ctx.fillRect(x - 0.5, 10.6, 1, 4);
    } else {
      ctx.fillStyle = bladeGrad(ctx);
      ctx.fillRect(-3.8, 10, 7.6, 3.6);
      ctx.fillStyle = '#e0c25a';
      ctx.fillRect(-3.8, 10, 0.8, 3.6);
      ctx.fillRect(3, 10, 0.8, 3.6);
      ctx.strokeStyle = 'rgba(50,60,70,.6)';
      ctx.lineWidth = 0.3;
      ctx.strokeRect(-3.8, 10, 7.6, 3.6);
    }
  } else if (w === 'staff') {
    ctx.fillStyle = woodGrad(ctx, 0.85);
    ctx.beginPath();
    ctx.moveTo(-0.9, -17);
    ctx.lineTo(0.9, -17);
    ctx.lineTo(0.7, 13);
    ctx.lineTo(-0.7, 13);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a2210';
    for (const y of [-12, -6]) ctx.fillRect(-1, y, 2, 0.7);
    // ponta: galhos segurando uma pedra
    ctx.strokeStyle = '#5a3418';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-0.6, -16.6);
    ctx.quadraticCurveTo(-2.8, -18.5, -1.2, -21);
    ctx.moveTo(0.6, -16.6);
    ctx.quadraticCurveTo(2.8, -18.5, 1.2, -21);
    ctx.stroke();
    const gem = v.gem || '#9ad0ff';
    const pulse = 0.75 + Math.sin(t * 3) * 0.2;
    const g = ctx.createRadialGradient(0, -19, 0, 0, -19, 4.5);
    g.addColorStop(0, 'rgba(255,255,255,' + pulse + ')');
    g.addColorStop(0.35, gem);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-4.5, -23.5, 9, 9);
    circle(ctx, 0, -19, 1.5, gem);
    circle(ctx, -0.5, -19.5, 0.5, '#ffffff');
  } else if (w === 'bow') {
    drawBowShape(ctx, v, 0);
  }
}

// Arco na vertical (corda em x=0, madeira curvada para +x)
function drawBowShape(ctx, v, pull) {
  const L = v.long ? 15 : 12;
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-pull, -L);
  ctx.quadraticCurveTo(5.5, -L * 0.55, 4, 0);
  ctx.quadraticCurveTo(5.5, L * 0.55, -pull, L);
  ctx.stroke();
  ctx.strokeStyle = '#3a2210';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(4.1, -1.6);
  ctx.lineTo(4.1, 1.6);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(240,235,220,.85)';
  ctx.lineWidth = 0.35;
  ctx.beginPath();
  ctx.moveTo(-pull, -L);
  ctx.lineTo(-pull - (pull ? 2.5 : 0), 0);
  ctx.lineTo(-pull, L);
  ctx.stroke();
}

function drawShield(ctx, v, scale = 1) {
  ctx.save();
  ctx.scale(scale, 1);
  const g = ctx.createLinearGradient(-5, -6, 5, 6);
  g.addColorStop(0, shadeColor(v.color, 1.25));
  g.addColorStop(1, shadeColor(v.color, 0.7));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-5, -6.5);
  ctx.quadraticCurveTo(0, -7.6, 5, -6.5);
  ctx.lineTo(5, 0);
  ctx.quadraticCurveTo(4.4, 5, 0, 7.6);
  ctx.quadraticCurveTo(-4.4, 5, -5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = v.rim;
  ctx.lineWidth = 0.9;
  ctx.stroke();
  if (!v.steel) {
    ctx.strokeStyle = 'rgba(0,0,0,.18)';
    ctx.lineWidth = 0.35;
    ctx.beginPath();
    for (const x of [-2.5, 0, 2.5]) { ctx.moveTo(x, -6.8); ctx.lineTo(x, 6); }
    ctx.stroke();
  }
  if (v.cross) {
    ctx.fillStyle = v.rim;
    ctx.fillRect(-0.6, -5.5, 1.2, 10.5);
    ctx.fillRect(-3.4, -2.4, 6.8, 1.2);
  } else {
    circle(ctx, 0, -0.5, 1.5, v.rim);
    circle(ctx, -0.4, -0.9, 0.5, 'rgba(255,255,255,.6)');
  }
  ctx.fillStyle = 'rgba(255,255,255,.2)';
  ctx.beginPath();
  ctx.ellipse(-2.4, -3.8, 1.4, 2.4, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLuteShape(ctx) {
  ellipse(ctx, 0, 4, 4.4, 5.6, '#a0632e');
  ellipse(ctx, 0, 5, 3.6, 4.4, '#8a5224');
  circle(ctx, 0, 3.2, 1.3, '#2a1a10');
  ctx.fillStyle = '#5a3418';
  ctx.fillRect(-0.9, -10, 1.8, 10);
  rrect(ctx, -1.3, -12.6, 2.6, 2.8, 0.5, '#3a2210');
  ctx.strokeStyle = 'rgba(255,240,200,.6)';
  ctx.lineWidth = 0.2;
  ctx.beginPath();
  for (const x of [-0.4, 0.4]) { ctx.moveTo(x, -10); ctx.lineTo(x, 7); }
  ctx.stroke();
}

function drawTomeShape(ctx) {
  rrect(ctx, -2.6, -3.2, 5.2, 6.4, 0.6, '#3a1f4a');
  ctx.fillStyle = '#e8dcc0';
  ctx.fillRect(2.2, -2.8, 0.6, 5.6);
  ctx.fillStyle = '#c9a13a';
  ctx.fillRect(-2.6, -3.2, 0.8, 6.4);
  circle(ctx, 0.4, 0, 1.1, '#9b5de5');
  circle(ctx, 0.1, -0.3, 0.35, '#e8d5ff');
}

function drawQuiver(ctx) {
  ctx.fillStyle = '#e8e2d0';
  for (let i = 0; i < 4; i++) {
    const x = -1.5 + i;
    tri(ctx, x - 0.7, -5 - (i % 2), x + 0.7, -5 - (i % 2), x, -8.2 - (i % 2), i % 2 ? '#c0392b' : '#e8e2d0');
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(x - 0.15, -5.5 - (i % 2), 0.3, 2);
  }
  rrect(ctx, -2.4, -5, 4.8, 13, [1, 1, 2, 2], '#6b3a1e');
  ctx.fillStyle = '#4a2612';
  ctx.fillRect(-2.4, -5, 4.8, 1.2);
  ctx.fillRect(-2.4, 4, 4.8, 0.8);
}

// Bainha com a arma guardada (só o cabo aparece)
function drawSheathed(ctx, v, drawn) {
  const L = v.w === 'dagger' ? 6.5 : 14 * (v.len || 1);
  rrect(ctx, -1.35, 2.2, 2.7, L + 2.4, [0.4, 0.4, 1.4, 1.4], '#3a2416');
  ctx.fillStyle = '#c9a13a';
  ctx.fillRect(-1.35, 2.2, 2.7, 0.8);
  ctx.fillRect(-1.35, L + 2.6, 2.7, 0.9);
  if (drawn) return;
  rrect(ctx, -0.7, -2.4, 1.4, 3.8, 0.5, '#4a2a14');
  circle(ctx, 0, -2.7, 1, '#c9a13a');
  const gw = v.w === 'dagger' ? 2.2 : 3.5;
  rrect(ctx, -gw, 1.1, gw * 2, 1.3, 0.6, '#c9a13a');
}

// ---------------------------------------------------------------------
// Braços e pernas
// ---------------------------------------------------------------------
// Mangas conforme a armadura
function sleeveOf(o) {
  const a = o.armor.a;
  const shirt = o.body;
  if (a === 'robe') return { upper: shirt, fore: shirt, wide: true };
  if (a === 'plate') return { upper: '#aab3bd', fore: '#9aa3ab', metal: true, pad: '#c3cad3' };
  if (a === 'chain') return { upper: '#8d96a0', fore: shirt, mail: true };
  if (a === 'leather') return { upper: o.armor.color || '#7a4a26', fore: shirt, bracer: '#5a3418', pad: o.armor.color || '#7a4a26' };
  if (a === 'hide') return { upper: o.skin, fore: o.skin, bracer: '#5a3418', fur: true };
  return { upper: shirt, fore: o.skin };
}

// Braço que gira no ombro. Mão em (0, 11.6).
function drawArm(ctx, x, y, angle, o, item, far) {
  const sl = sleeveOf(o);
  const dim = (c) => (far ? shadeColor(c, 0.72) : c);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (sl.wide) {
    ctx.fillStyle = dim(sl.upper);
    ctx.beginPath();
    ctx.moveTo(-1.9, -0.6);
    ctx.lineTo(1.9, -0.6);
    ctx.lineTo(2.9, 9.8);
    ctx.quadraticCurveTo(0, 10.8, -2.9, 9.8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    ctx.fillRect(0.6, 0, 1.2, 9.5);
  } else {
    rrect(ctx, -1.65, 5, 3.3, 6.2, 1.5, dim(sl.fore));
    rrect(ctx, -1.85, -0.6, 3.7, 6.6, 1.8, dim(sl.upper));
    ctx.fillStyle = 'rgba(0,0,0,.14)';
    ctx.fillRect(0.5, 0, 1.2, 10.4);
    if (sl.mail) {
      ctx.strokeStyle = 'rgba(40,46,54,.45)';
      ctx.lineWidth = 0.3;
      ctx.beginPath();
      for (let yy = 0.5; yy < 5.6; yy += 1.1) { ctx.moveTo(-1.7, yy); ctx.lineTo(1.7, yy); }
      ctx.stroke();
    }
    if (sl.metal) {
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.fillRect(-1.2, 0.3, 0.7, 9.6);
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      ctx.fillRect(-1.85, 5.2, 3.7, 0.5);
    }
    if (sl.bracer) rrect(ctx, -1.8, 8.2, 3.6, 2.6, 0.6, dim(sl.bracer));
    if (sl.pad) ellipse(ctx, 0, 0.6, 2.6, 2.4, dim(sl.pad));
    if (sl.fur) {
      for (let i = 0; i < 4; i++) circle(ctx, -1.8 + i * 1.2, -0.2 + (i % 2) * 0.7, 1.3, dim(i % 2 ? '#c9b08a' : '#b89a70'));
    }
  }
  if (item) drawHeldItem(ctx, item, o);
  // mão (luva se tiver)
  const hand = o.gloves ? o.gloves.color : o.skin;
  circle(ctx, 0, 11.6, 1.75, dim(hand));
  if (o.gloves) {
    ctx.fillStyle = dim(shadeColor(hand, 0.75));
    ctx.fillRect(-1.9, 9.6, 3.8, 1.1);
    if (o.gloves.metal) { ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(-1, 10.8, 0.6, 1.6); }
  } else {
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    ctx.beginPath();
    ctx.arc(-0.6, 11.1, 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Item na mão (no sistema do braço: mão em y=11.6)
function drawHeldItem(ctx, it, o) {
  ctx.save();
  ctx.translate(0, 11.6);
  if (it.kind === 'bow') {
    ctx.rotate(-Math.PI / 2);
    drawBowShape(ctx, it.v, it.pull || 0);
    if (it.pull) {
      ctx.strokeStyle = '#6b4423';
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(-it.pull - 2.5, 0);
      ctx.lineTo(9, 0);
      ctx.stroke();
      tri(ctx, 9, -0.9, 9, 0.9, 10.8, 0, '#c3cad3');
    }
  } else if (it.kind === 'shield') {
    ctx.translate(0, -3);
    drawShield(ctx, it.v);
  } else if (it.kind === 'cast') {
    const g = ctx.createRadialGradient(0, 1.5, 0, 0, 1.5, 5);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.4, it.color || '#9ad0ff');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-5, -3.5, 10, 10);
  } else if (it.kind === 'lute') {
    ctx.rotate(-0.6);
    ctx.translate(2, -2);
    drawLuteShape(ctx);
  } else if (it.kind === 'tome') {
    ctx.translate(0, 2);
    drawTomeShape(ctx);
  } else {
    drawWeaponShape(ctx, it.v, it.t || 0);
  }
  ctx.restore();
}

// Perna que gira no quadril; botas no fim
function drawLeg(ctx, x, angle, lift, o, far, side) {
  const dim = (c) => (far ? shadeColor(c, 0.72) : c);
  const boot = (o.boots && o.boots.color) || '#2e2228';
  const tall = o.boots && o.boots.tall;
  const plate = o.armor.a === 'plate';
  ctx.save();
  ctx.translate(x, BODY.hip - lift);
  ctx.rotate(angle);
  // coxa e canela afinando
  ctx.fillStyle = dim(o.pants);
  ctx.beginPath();
  ctx.moveTo(-2.5, 0);
  ctx.lineTo(2.5, 0);
  ctx.lineTo(2.0, 13);
  ctx.lineTo(-1.9, 13);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.16)';
  ctx.fillRect(0.9, 0, 1.4, 12.5);
  if (plate) {
    rrect(ctx, -2.3, 4, 4.6, 7.5, 1.2, dim('#aab3bd'));
    circle(ctx, 0, 6.2, 1.5, dim('#c3cad3'));
    ctx.fillStyle = 'rgba(255,255,255,.3)';
    ctx.fillRect(-1.5, 7.6, 0.6, 3.6);
  }
  // bota
  const bh = tall ? 6.5 : 3.8;
  const by = 14 - bh;
  rrect(ctx, -2.2, by, 4.4, bh, [0.8, 0.8, 0.4, 0.4], dim(boot));
  if (side) rrect(ctx, -2.2, 12.2, 5.8, 1.9, [0.6, 1.6, 0.5, 0.5], dim(boot));
  else ellipse(ctx, 0, 13.4, 2.5, 1, dim(boot));
  ctx.fillStyle = 'rgba(255,255,255,.14)';
  ctx.fillRect(-1.7, by + 0.4, 1.2, bh - 1);
  if (tall) {
    ctx.fillStyle = dim(shadeColor(boot, 0.7));
    ctx.fillRect(-2.3, by, 4.6, 0.9);
  }
  if (o.boots && o.boots.glow) {
    ctx.fillStyle = o.boots.glow;
    ctx.globalAlpha = 0.7;
    ctx.fillRect(-2.2, 13.4, side ? 5.8 : 4.4, 0.5);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// ---------------------------------------------------------------------
// Tronco e roupas
// ---------------------------------------------------------------------
function torsoPath(ctx, view, b) {
  ctx.beginPath();
  if (view === 'side') {
    ctx.moveTo(-3.4, -27.2 - b);
    ctx.lineTo(1.6, -27.6 - b);
    ctx.quadraticCurveTo(4.3, -26.6 - b, 4.1, -21.5);
    ctx.quadraticCurveTo(3.7, -17, 3.5, -13);
    ctx.lineTo(-3.5, -13);
    ctx.quadraticCurveTo(-3.1, -17, -4.1, -21);
    ctx.quadraticCurveTo(-4.6, -25.8, -3.4, -27.2 - b);
  } else {
    ctx.moveTo(-7.1, -25.4 - b);
    ctx.quadraticCurveTo(-7.4, -27.2 - b, -5, -27.6 - b);
    ctx.lineTo(5, -27.6 - b);
    ctx.quadraticCurveTo(7.4, -27.2 - b, 7.1, -25.4 - b);
    ctx.lineTo(5.7, -17.5);
    ctx.quadraticCurveTo(5.1, -15.2, 5.8, -13);
    ctx.lineTo(-5.8, -13);
    ctx.quadraticCurveTo(-5.1, -15.2, -5.7, -17.5);
  }
  ctx.closePath();
}

function fillTorso(ctx, view, b, color, back) {
  const g = ctx.createLinearGradient(view === 'side' ? -4 : -7, -27, view === 'side' ? 4 : 7, -13);
  g.addColorStop(0, shadeColor(color, back ? 0.95 : 1.18));
  g.addColorStop(0.55, color);
  g.addColorStop(1, shadeColor(color, 0.7));
  ctx.fillStyle = g;
  torsoPath(ctx, view, b);
  ctx.fill();
}

function drawTorso(ctx, o, view, b, t, sw) {
  const a = o.armor.a;
  const back = view === 'back';
  const side = view === 'side';
  // quadril / calça
  rrect(ctx, side ? -3.6 : -5.9, -14.5, side ? 7.2 : 11.8, 3.6, 1.4, o.pants);

  if (a === 'robe') {
    // saia longa da túnica
    const g = ctx.createLinearGradient(-8, 0, 8, 0);
    g.addColorStop(0, shadeColor(o.body, 1.1));
    g.addColorStop(1, shadeColor(o.body, 0.68));
    ctx.fillStyle = g;
    ctx.beginPath();
    if (side) {
      ctx.moveTo(-3.6, -14);
      ctx.lineTo(3.6, -14);
      ctx.lineTo(5.4 + sw * 1.5, -2.2);
      ctx.quadraticCurveTo(0, -1.2, -5.2 + sw, -2.2);
    } else {
      ctx.moveTo(-5.8, -14);
      ctx.lineTo(5.8, -14);
      ctx.lineTo(7.4 - sw * 0.5, -2.2);
      ctx.quadraticCurveTo(0, -1, -7.4 - sw * 0.5, -2.2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.18)';
    ctx.lineWidth = 0.4;
    ctx.beginPath();
    for (const x of side ? [-1, 1.5] : [-3, 0, 3]) { ctx.moveTo(x * 0.8, -12); ctx.lineTo(x * 1.15, -2.6); }
    ctx.stroke();
    if (o.armor.trim) {
      ctx.fillStyle = o.armor.trim;
      ctx.fillRect(side ? -5 : -7.3, -3.2, side ? 10.4 : 14.6, 0.8);
      if (!side && !back) ctx.fillRect(-0.45, -13, 0.9, 10.4);
    }
  }

  fillTorso(ctx, view, b, a === 'plate' ? '#aab3bd' : a === 'chain' ? '#8d96a0' : a === 'hide' ? '#7a5532' : o.body, back);

  if (a === 'cloth' || a === 'robe') {
    if (!back) {
      // gola em V e costuras
      tri(ctx, side ? 1 : -2.2, -27.4 - b, side ? 3.4 : 2.2, -27.4 - b, side ? 2.6 : 0, -23.6, shadeColor(o.skin, 0.9));
      ctx.strokeStyle = shadeColor(o.body, 0.6);
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      if (!side) {
        ctx.moveTo(-2.2, -27.4 - b);
        ctx.lineTo(0, -23.6);
        ctx.lineTo(2.2, -27.4 - b);
      }
      ctx.stroke();
    }
    if (a === 'robe' && o.armor.trim && !back) {
      ctx.fillStyle = o.armor.trim;
      if (!side) { ctx.fillRect(-2.6, -27.4 - b, 0.7, 4); ctx.fillRect(1.9, -27.4 - b, 0.7, 4); }
    }
  } else if (a === 'leather') {
    const c = o.armor.color || '#7a4a26';
    if (side) rrect(ctx, -3.8, -26.6 - b, 7.6, 12.8, 1.8, c);
    else {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(-6.4, -26.4 - b);
      ctx.lineTo(-2.6, -27 - b);
      ctx.lineTo(back ? 0 : 0, back ? -27 - b : -22.6);
      ctx.lineTo(2.6, -27 - b);
      ctx.lineTo(6.4, -26.4 - b);
      ctx.lineTo(5.6, -14);
      ctx.lineTo(-5.6, -14);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,230,190,.35)';
    ctx.lineWidth = 0.3;
    ctx.setLineDash([0.7, 0.6]);
    ctx.beginPath();
    if (side) { ctx.moveTo(-3, -25.5); ctx.lineTo(-3, -15); ctx.moveTo(3, -25.5); ctx.lineTo(3, -15); }
    else { ctx.moveTo(-5.4, -25.6); ctx.lineTo(-4.8, -15); ctx.moveTo(5.4, -25.6); ctx.lineTo(4.8, -15); if (!back) { ctx.moveTo(-1.6, -21); ctx.lineTo(1.6, -21); ctx.moveTo(-1.8, -18); ctx.lineTo(1.8, -18); } }
    ctx.stroke();
    ctx.setLineDash([]);
    if (o.armor.studs) {
      for (let r = 0; r < 4; r++) for (const x of side ? [-2, 0, 2] : [-4, -2.4, 2.4, 4]) circle(ctx, x, -25 + r * 2.8, 0.4, '#d8dee6');
    }
  } else if (a === 'hide') {
    ctx.strokeStyle = 'rgba(40,20,10,.35)';
    ctx.lineWidth = 0.35;
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const x = (side ? -3 : -5) + (i % 3) * (side ? 3 : 4.5) + (i % 2);
      const y = -24 + Math.floor(i / 3) * 3.6;
      ctx.moveTo(x, y);
      ctx.lineTo(x + 0.8, y + 1.6);
    }
    ctx.stroke();
    // gola de pelo
    for (let i = 0; i < 7; i++) {
      const x = side ? -3.2 + i * 1.1 : -6 + i * 2;
      circle(ctx, x, -27 - b + (i % 2) * 0.8, 1.7, i % 2 ? '#c9b08a' : '#b89a70');
    }
  } else if (a === 'chain') {
    // cota até o meio da coxa
    ctx.fillStyle = '#8d96a0';
    if (side) rrect(ctx, -3.8, -15, 7.6, 6, [0, 0, 1.5, 1.5], '#848d97');
    else rrect(ctx, -6.2, -15, 12.4, 6, [0, 0, 1.5, 1.5], '#848d97');
    ctx.strokeStyle = 'rgba(40,46,54,.5)';
    ctx.lineWidth = 0.3;
    ctx.beginPath();
    const x0 = side ? -3.8 : -6.6;
    const x1 = side ? 3.8 : 6.6;
    for (let yy = -26.5; yy < -9.4; yy += 1.1) {
      for (let xx = x0 + ((yy * 10) % 2 ? 0 : 0.55); xx < x1; xx += 1.1) {
        ctx.moveTo(xx + 0.45, yy);
        ctx.arc(xx, yy, 0.45, 0, Math.PI);
      }
    }
    ctx.stroke();
    // tabardo na cor da roupa
    if (!side) {
      rrect(ctx, -2.6, -26 - b, 5.2, 16.5, [0.6, 0.6, 1.4, 1.4], o.body);
      ctx.fillStyle = 'rgba(0,0,0,.15)';
      ctx.fillRect(1.2, -26, 1.4, 16);
      if (!back) { circle(ctx, 0, -21, 1.4, shadeColor(o.body, 1.4)); }
    }
  } else if (a === 'plate') {
    // peitoral com aresta central, gola e faldas
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    if (!side) ctx.fillRect(-0.4, -26.5, 0.8, 10.5);
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    ctx.fillRect(side ? -3.6 : -5.6, -17, side ? 7.2 : 11.2, 0.6);
    for (let i = 0; i < 3; i++) {
      rrect(ctx, side ? -3.9 : -6.1 - i * 0.2, -15 + i * 2, side ? 7.8 : 12.2 + i * 0.4, 2.2, 0.8, i % 2 ? '#9aa3ab' : '#b3bcc6');
    }
    rrect(ctx, side ? -2 : -3.4, -28.4 - b, side ? 4.4 : 6.8, 2.2, 1, '#c3cad3');
  }

  // cinto
  if (a !== 'robe' || true) {
    const bc = a === 'robe' ? (o.armor.trim ? shadeColor(o.armor.trim, 0.75) : '#5a3418') : '#3a2416';
    rrect(ctx, side ? -3.7 : -5.9, -14.6, side ? 7.4 : 11.8, 1.7, 0.4, bc);
    if (!back) {
      rrect(ctx, side ? 2.2 : -1.2, -14.9, 2.4, 2.3, 0.4, '#d9b44a');
      ctx.fillStyle = bc;
      ctx.fillRect(side ? 2.8 : -0.6, -14.3, 1.2, 1.1);
    }
  }
  // contorno suave
  ctx.strokeStyle = 'rgba(28,18,34,.45)';
  ctx.lineWidth = 0.6;
  torsoPath(ctx, view, b);
  ctx.stroke();
  // ombreiras de placas
  if (a === 'plate' && !side) {
    for (const s of [-1, 1]) {
      const g = ctx.createRadialGradient(s * 6.6 - 1, -26.6, 0.4, s * 6.6, -25.8, 3.6);
      g.addColorStop(0, '#eef1f4');
      g.addColorStop(1, '#7c8590');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(s * 6.8, -25.8 - b, 3.4, 2.6, s * 0.25, Math.PI, 0);
      ctx.lineTo(s * 6.8 + 3.4, -25 - b);
      ctx.lineTo(s * 6.8 - 3.4, -25 - b);
      ctx.fill();
    }
  }
}

// ---------------------------------------------------------------------
// Mochila, algibeira, bainhas e itens nas costas
// ---------------------------------------------------------------------
const PACK_SIZE = [{ w: 9.5, h: 10 }, { w: 11, h: 12 }, { w: 12, h: 13 }];

function drawBackpack(ctx, v, view) {
  const S = PACK_SIZE[v.size || 0];
  const c = v.color;
  const dark = shadeColor(c, 0.7);
  if (view === 'side') {
    const d = 3.6 + (v.size || 0) * 1.2;
    rrect(ctx, -3.6 - d, -27.4, d + 1, S.h, [2, 1, 1, 2], c);
    ctx.fillStyle = 'rgba(0,0,0,.2)';
    ctx.fillRect(-3.6 - d, -27.4 + S.h * 0.55, d + 1, S.h * 0.45);
    rrect(ctx, -3.8 - d, -27.6, d + 1.4, S.h * 0.38, [2, 1, 1, 1], dark);
    circle(ctx, -3.6 - d * 0.5, -27.6 + S.h * 0.38, 0.6, '#d9b44a');
    if (v.size >= 1) rrect(ctx, -4.6 - d, -21.5, 2, 5, 0.8, dark);
    if (v.roll) {
      ellipse(ctx, -3.6 - d * 0.5, -28.6, d * 0.5 + 0.9, 1.9, v.roll);
      ctx.strokeStyle = 'rgba(0,0,0,.3)';
      ctx.lineWidth = 0.4;
      ctx.beginPath();
      ctx.ellipse(-3.6 - d * 0.5, -28.6, d * 0.5 + 0.9, 1.9, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    return;
  }
  const top = view === 'back' ? -27.6 : -29.6;
  const x = -S.w / 2;
  if (v.roll) {
    rrect(ctx, -7.4, top - 2.6, 14.8, 3.6, 1.8, v.roll);
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    for (const sx of [-4, 4]) ctx.fillRect(sx - 0.5, top - 2.6, 1, 3.6);
  }
  rrect(ctx, x, top, S.w, S.h, [2.4, 2.4, 1.6, 1.6], c);
  if (view !== 'back') return;
  ctx.fillStyle = 'rgba(0,0,0,.18)';
  ctx.fillRect(x, top + S.h * 0.75, S.w, S.h * 0.25);
  // tampa, fivelas e bolsos laterais
  rrect(ctx, x - 0.3, top - 0.3, S.w + 0.6, S.h * 0.42, [2.4, 2.4, 1.2, 1.2], dark);
  ctx.fillStyle = '#3a2416';
  for (const sx of [-S.w * 0.25, S.w * 0.25]) ctx.fillRect(sx - 0.5, top + S.h * 0.3, 1, S.h * 0.45);
  for (const sx of [-S.w * 0.25, S.w * 0.25]) rrect(ctx, sx - 0.9, top + S.h * 0.38, 1.8, 1.3, 0.3, '#d9b44a');
  if ((v.size || 0) >= 1) {
    for (const s of [-1, 1]) rrect(ctx, s > 0 ? S.w / 2 - 0.6 : -S.w / 2 - 1.6, top + S.h * 0.45, 2.2, S.h * 0.4, 0.8, dark);
  }
  ctx.strokeStyle = 'rgba(255,230,190,.25)';
  ctx.lineWidth = 0.3;
  ctx.setLineDash([0.6, 0.5]);
  ctx.strokeRect(x + 0.8, top + S.h * 0.5, S.w - 1.6, S.h * 0.38);
  ctx.setLineDash([]);
}

// Alças da mochila por cima do peito
function drawPackStraps(ctx, view, b) {
  ctx.fillStyle = '#3a2416';
  if (view === 'side') {
    ctx.save();
    ctx.translate(0.2, -27 - b);
    ctx.rotate(-0.18);
    ctx.fillRect(-0.7, 0, 1.4, 11);
    ctx.restore();
    return;
  }
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 3.4, -27.6 - b);
    ctx.lineTo(s * 4.8, -27.6 - b);
    ctx.lineTo(s * 5.0, -18.5);
    ctx.lineTo(s * 3.8, -18.5);
    ctx.closePath();
    ctx.fill();
    rrect(ctx, s * 4.4 - 0.7, -22.6, 1.4, 1, 0.2, '#d9b44a');
  }
}

function drawPouch(ctx, v, x, y) {
  const c = v.color;
  const one = (px) => {
    rrect(ctx, px - 1.6, y, 3.2, 3.4, [0.5, 0.5, 1.4, 1.4], c);
    rrect(ctx, px - 1.8, y - 0.3, 3.6, 1.6, [0.6, 0.6, 1, 1], shadeColor(c, 0.72));
    circle(ctx, px, y + 1.1, 0.45, '#d9b44a');
    ctx.fillStyle = 'rgba(0,0,0,.2)';
    ctx.fillRect(px + 0.6, y + 1.4, 1, 1.8);
  };
  one(x);
  if (v.double) one(x + (x < 0 ? -3.4 : 3.4));
}

// O que vai pendurado nas costas: arma grande, arco, aljava, alaúde
function backGear(o) {
  const list = [];
  if (o.weapon && o.weapon.w === 'greataxe') list.push('greataxe');
  if (o.ranged) list.push('bow', 'quiver');
  if (o.offhand && o.offhand.w === 'lute') list.push('lute');
  return list;
}

function drawBackGear(ctx, o, view, attacking, t) {
  const usingBow = attacking && o.attackWith === 'bow';
  const usingAxe = attacking && o.attackWith === 'greataxe';
  const usingLute = attacking && o.attackWith === 'lute';
  for (const g of backGear(o)) {
    ctx.save();
    if (g === 'greataxe' && !usingAxe) {
      if (view === 'side') { ctx.translate(-4.6, -10.5); ctx.rotate(Math.PI - 0.22); }
      else if (view === 'back') { ctx.translate(5.4, -11); ctx.rotate(Math.PI - 0.5); }
      else { ctx.translate(-5.2, -11); ctx.rotate(Math.PI + 0.5); }
      drawWeaponShape(ctx, o.weapon, t);
    } else if (g === 'bow' && !usingBow) {
      if (view === 'side') { ctx.translate(-5.4, -20); ctx.rotate(0.12); }
      else if (view === 'back') { ctx.translate(0, -20.5); ctx.rotate(-0.62); }
      else { ctx.translate(0, -21); ctx.rotate(0.62); }
      drawBowShape(ctx, o.ranged, 0);
    } else if (g === 'quiver') {
      if (view === 'side') { ctx.translate(-5.8, -22.5); ctx.rotate(-0.3); }
      else if (view === 'back') { ctx.translate(-4.2, -22.5); ctx.rotate(-0.35); }
      else { ctx.translate(4.6, -23.5); ctx.rotate(0.35); }
      drawQuiver(ctx);
    } else if (g === 'lute' && !usingLute) {
      if (view === 'side') { ctx.translate(-6, -19); ctx.rotate(0.5); }
      else if (view === 'back') { ctx.translate(-1, -19); ctx.rotate(0.55); }
      else { ctx.translate(1, -20); ctx.rotate(-0.55); }
      drawLuteShape(ctx);
    }
    ctx.restore();
  }
}

// Itens no cinto: bainha, arma pendurada, tomo e algibeira
function drawBeltGear(ctx, o, view, attacking, t) {
  const drawnMain = attacking && o.weapon && o.attackWith === o.weapon.w;
  const hip = (main, x) => {
    const v = main ? o.weapon : o.offhand;
    if (!v) return;
    const drawn = main && drawnMain;
    ctx.save();
    if (view === 'side') {
      ctx.translate(main ? -1.2 : -2.2, -13.6);
      ctx.rotate(main ? 0.42 : 0.3);
    } else {
      ctx.translate(x, -13.6);
      ctx.rotate(x > 0 ? -0.1 : 0.1);
    }
    if (v.w === 'sword' || v.w === 'dagger') drawSheathed(ctx, v, drawn);
    else if ((v.w === 'axe' || v.w === 'mace' || v.w === 'hammer') && !drawn) {
      ctx.scale(0.85, 0.85);
      drawWeaponShape(ctx, v, t);
    }
    ctx.restore();
  };
  const back = view === 'back';
  if (o.weapon && o.weapon.w !== 'staff' && o.weapon.w !== 'greataxe') hip(true, back ? -6.2 : 6.2);
  if (o.offhand && ['sword', 'dagger', 'axe', 'mace'].includes(o.offhand.w)) hip(false, back ? 6.2 : -6.2);
  if (o.offhand && o.offhand.w === 'tome' && !(attacking && o.attackWith === 'tome')) {
    ctx.save();
    if (view === 'side') ctx.translate(-2.2, -10);
    else ctx.translate(back ? 6.2 : -6.4, -10.2);
    ctx.scale(0.75, 0.75);
    ctx.fillStyle = '#c9a13a';
    ctx.fillRect(-0.3, -6, 0.6, 3);
    drawTomeShape(ctx);
    ctx.restore();
  }
  if (o.pouch) {
    if (view === 'side') drawPouch(ctx, o.pouch, 1.6, -13.6);
    else drawPouch(ctx, o.pouch, back ? 3.2 : -3.2, -13.6);
  }
}

function drawCape(ctx, color, view, t, move, sw, bob, front) {
  const flow = move ? 2.6 + Math.abs(sw) * 1.6 : Math.sin(t * 1.5) * 0.5;
  const dark = shadeColor(color, 0.68);
  if (view === 'side') {
    if (front) return;
    const g = ctx.createLinearGradient(-10, 0, 0, 0);
    g.addColorStop(0, dark);
    g.addColorStop(1, shadeColor(color, 0.85));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-1.6, -27.6);
    ctx.quadraticCurveTo(-6 - flow, -18, -7.6 - flow * 1.6, -3);
    ctx.lineTo(-3 - flow * 0.6, -2.4);
    ctx.quadraticCurveTo(-2.5, -14, 1.4, -26.4);
    ctx.closePath();
    ctx.fill();
    return;
  }
  if (view === 'back') {
    if (!front) return;
    const g = ctx.createLinearGradient(-8, 0, 8, 0);
    g.addColorStop(0, shadeColor(color, 1.1));
    g.addColorStop(1, dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-6.8, -27.8);
    ctx.lineTo(6.8, -27.8);
    ctx.quadraticCurveTo(8.2, -16, 8.4 + sw * 0.6, -2.6);
    for (let i = 1; i <= 4; i++) ctx.lineTo(8.4 + sw * 0.6 - i * 4.2, -2.6 + (i % 2) * 0.8 + Math.sin(t * 3 + i) * 0.3);
    ctx.quadraticCurveTo(-8.2, -16, -6.8, -27.8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.18)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (const x of [-3.5, 0, 3.5]) { ctx.moveTo(x * 0.7, -26); ctx.quadraticCurveTo(x, -14, x * 1.15, -3.4); }
    ctx.stroke();
    return;
  }
  // de frente: só as laterais e a barra aparecem atrás do corpo
  if (!front) {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(-7, -27);
    ctx.lineTo(7, -27);
    ctx.lineTo(8.6 + flow * 0.2, -3.2);
    ctx.lineTo(-8.6 - flow * 0.2, -3.2);
    ctx.closePath();
    ctx.fill();
  } else {
    // caimento sobre os ombros e o broche
    ctx.fillStyle = color;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 2.4, -27.8 - bob * 0);
      ctx.quadraticCurveTo(s * 6.6, -28.4, s * 7.8, -24.6);
      ctx.lineTo(s * 6.4, -24.8);
      ctx.quadraticCurveTo(s * 5, -26.6, s * 2.4, -26.6);
      ctx.closePath();
      ctx.fill();
    }
    circle(ctx, -3, -26.4, 0.9, '#d9b44a');
    circle(ctx, 3, -26.4, 0.9, '#d9b44a');
  }
}

function drawAmulet(ctx, v, view) {
  if (view === 'back') return;
  const cx = view === 'side' ? 2.4 : 0;
  ctx.strokeStyle = '#d9b44a';
  ctx.lineWidth = 0.35;
  ctx.beginPath();
  if (view === 'side') { ctx.moveTo(0.6, -27.4); ctx.quadraticCurveTo(2.6, -25, cx, -24); }
  else ctx.ellipse(0, -27, 2.7, 3, 0, 0.15, Math.PI - 0.15);
  ctx.stroke();
  if (v.holy) {
    circle(ctx, cx, -23.6, 1.1, '#e0c25a');
    ctx.strokeStyle = '#e0c25a';
    ctx.lineWidth = 0.35;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.moveTo(cx + Math.cos(a) * 1.2, -23.6 + Math.sin(a) * 1.2);
      ctx.lineTo(cx + Math.cos(a) * 1.9, -23.6 + Math.sin(a) * 1.9);
    }
    ctx.stroke();
  } else {
    circle(ctx, cx, -23.8, 0.95, v.gem);
    circle(ctx, cx - 0.3, -24.1, 0.3, 'rgba(255,255,255,.8)');
  }
}

// ---------------------------------------------------------------------
// Cabeça e rosto
// ---------------------------------------------------------------------
function headPath(ctx, hy, view) {
  ctx.beginPath();
  if (view === 'side') {
    ctx.moveTo(-4.9, hy + 2.6);
    ctx.bezierCurveTo(-7.4, hy - 6.2, 2.8, hy - 9.8, 5.1, hy - 2.8);
    ctx.lineTo(5.5, hy - 1.3);
    ctx.quadraticCurveTo(5, hy + 0.1, 5.3, hy + 0.6);
    ctx.lineTo(6.6, hy + 2.7);
    ctx.lineTo(5.4, hy + 3.2);
    ctx.quadraticCurveTo(5.75, hy + 3.9, 5.45, hy + 4.4);
    ctx.quadraticCurveTo(5.35, hy + 4.95, 4.95, hy + 5.35);
    ctx.quadraticCurveTo(5.05, hy + 6.4, 3.5, hy + 6.6);
    ctx.quadraticCurveTo(0.6, hy + 6.3, -1.2, hy + 4.6);
    ctx.quadraticCurveTo(-3.6, hy + 4.7, -4.9, hy + 2.6);
  } else {
    ctx.moveTo(-5.6, hy - 0.4);
    ctx.bezierCurveTo(-5.9, hy - 8.7, 5.9, hy - 8.7, 5.6, hy - 0.4);
    ctx.bezierCurveTo(5.5, hy + 3.3, 3.5, hy + 6.3, 0, hy + 6.7);
    ctx.bezierCurveTo(-3.5, hy + 6.3, -5.5, hy + 3.3, -5.6, hy - 0.4);
  }
  ctx.closePath();
}

function drawEarNew(ctx, x, y, kind, skin, mirror) {
  const sd = shadeColor(skin, 0.78);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(mirror, 1);
  if (kind === 'humana') {
    ellipse(ctx, 0.5, 0.2, 1.25, 2, skin);
    ellipse(ctx, 0.6, 0.3, 0.6, 1.2, sd);
  } else {
    const L = kind === 'pontudaLonga' ? 5.5 : 3;
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(-0.2, -1.3);
    ctx.quadraticCurveTo(L * 0.6, -L * 0.55, L, -L * 0.9);
    ctx.quadraticCurveTo(L * 0.55, 0.4, 0.3, 2.1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = sd;
    ctx.beginPath();
    ctx.moveTo(0.4, -0.5);
    ctx.quadraticCurveTo(L * 0.5, -L * 0.45, L * 0.75, -L * 0.7);
    ctx.quadraticCurveTo(L * 0.4, 0.3, 0.5, 1.2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function earKind(o) {
  return o.ears === true ? 'pontudaLonga' : o.ears === 'small' ? 'pontuda' : 'humana';
}

// Olho realista: amêndoa pequena, íris, pupila, pálpebra superior marcada
function drawEyeNew(ctx, x, y, color, open, look, dir) {
  const w = 1.3;
  const h = 0.78 * open;
  if (open < 0.3) {
    ctx.strokeStyle = '#2a1a1e';
    ctx.lineWidth = 0.4;
    ctx.beginPath();
    ctx.moveTo(x - w, y + 0.1);
    ctx.quadraticCurveTo(x, y + 0.5, x + w, y + 0.1);
    ctx.stroke();
    return;
  }
  ctx.save();
  ctx.beginPath();
  if (dir) {
    // perfil: só a metade da frente
    ctx.moveTo(x - 0.6, y - h);
    ctx.quadraticCurveTo(x + 0.6, y - h, x + 1, y);
    ctx.quadraticCurveTo(x + 0.4, y + h * 0.9, x - 0.6, y + h * 0.8);
    ctx.closePath();
  } else {
    ctx.moveTo(x - w, y);
    ctx.quadraticCurveTo(x - 0.2, y - h * 1.5, x + w, y - 0.05);
    ctx.quadraticCurveTo(x + 0.1, y + h * 1.25, x - w, y);
  }
  ctx.fillStyle = '#f4efe8';
  ctx.fill();
  ctx.clip();
  const ix = x + look * 0.35 + (dir ? 0.35 : 0);
  circle(ctx, ix, y, 0.68, color);
  circle(ctx, ix, y, 0.68 * 0.6, shadeColor(color, 0.55));
  circle(ctx, ix, y, 0.3, '#0e0a10');
  circle(ctx, ix - 0.25, y - 0.28, 0.2, 'rgba(255,255,255,.95)');
  // sombra da pálpebra
  ctx.fillStyle = 'rgba(60,30,30,.25)';
  ctx.fillRect(x - 2, y - h * 1.5, 4, h * 0.55);
  ctx.restore();
  ctx.strokeStyle = '#24161a';
  ctx.lineWidth = 0.42;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (dir) {
    ctx.moveTo(x - 0.6, y - h);
    ctx.quadraticCurveTo(x + 0.6, y - h, x + 1.1, y + 0.1);
  } else {
    ctx.moveTo(x - w - 0.1, y + 0.05);
    ctx.quadraticCurveTo(x - 0.2, y - h * 1.5, x + w + 0.15, y - 0.1);
  }
  ctx.stroke();
}

function drawFace(ctx, o, hy, view, t, state) {
  const skin = o.skin;
  const sd = shadeColor(skin, 0.8);
  const side = view === 'side';
  const blink = (t + (o.seed || 0) * 3) % 4.3 < 0.12 ? 0 : 1;
  const open = blink * (state.hurt ? 0.3 : 1);
  const look = side ? 0 : Math.sin(Math.floor((t + (o.seed || 0)) / 2.7) * 12.9) * 0.8;
  const browC = shadeColor(o.hairStyle === 'careca' ? '#3a2a20' : o.hair, 0.7);
  const angry = state.angry;
  // órbitas suaves
  ctx.fillStyle = 'rgba(80,40,40,.12)';
  for (const x of side ? [3.9] : [-2.3, 2.3]) {
    ctx.beginPath();
    ctx.ellipse(x, hy - 0.2, 1.9, 1.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (side) drawEyeNew(ctx, 3.9, hy + 0.4, o.eyes, open, 0, 1);
  else {
    drawEyeNew(ctx, -2.3, hy + 0.4, o.eyes, open, look, 0);
    drawEyeNew(ctx, 2.3, hy + 0.4, o.eyes, open, look, 0);
  }
  // sobrancelhas
  ctx.strokeStyle = browC;
  ctx.lineWidth = 0.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const tilt = angry ? 0.7 : 0;
  if (side) {
    ctx.moveTo(3, hy - 1.3);
    ctx.quadraticCurveTo(4.2, hy - 2.1 + tilt * 0.4, 5.2, hy - 1.3 + tilt * 0.8);
  } else {
    for (const s of [-1, 1]) {
      ctx.moveTo(s * 1, hy - 1.1 + tilt);
      ctx.quadraticCurveTo(s * 2.4, hy - 2.1, s * 3.6, hy - 1.2);
    }
  }
  ctx.stroke();
  // nariz: sombra lateral e narinas
  if (!side) {
    ctx.strokeStyle = sd;
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(0.5, hy + 0.6);
    ctx.quadraticCurveTo(0.9, hy + 2.2, 0.8, hy + 2.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-1, hy + 2.85);
    ctx.quadraticCurveTo(0, hy + 3.45, 1, hy + 2.85);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    ctx.fillRect(-0.35, hy + 0.8, 0.5, 1.6);
  } else {
    ctx.fillStyle = sd;
    ctx.beginPath();
    ctx.ellipse(5.5, hy + 2.75, 0.45, 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // boca
  const full = ['cheia', 'longa'].includes(o.beardStyle);
  const lip = mixColor(skin.startsWith('#') ? skin : '#c99a6e', '#9a3a44', 0.45);
  if (state.hurt || angry) {
    ctx.fillStyle = '#4a1820';
    ctx.beginPath();
    if (side) ctx.ellipse(5.1, hy + 4.4, 0.5, angry ? 0.4 : 0.7, 0, 0, Math.PI * 2);
    else ctx.ellipse(0, hy + 4.4, angry ? 1.3 : 0.9, angry ? 0.45 : 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    if (angry && !side) { ctx.fillStyle = '#f4efe8'; ctx.fillRect(-1, hy + 4.05, 2, 0.35); }
  } else if (!full) {
    ctx.strokeStyle = shadeColor(lip, 0.65);
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    if (side) {
      ctx.moveTo(4.6, hy + 4.3);
      ctx.lineTo(5.45, hy + 4.2);
    } else {
      ctx.moveTo(-1.2, hy + 4.25);
      ctx.quadraticCurveTo(0, hy + 4.6, 1.2, hy + 4.25);
    }
    ctx.stroke();
    if (!side) {
      ctx.fillStyle = lip;
      ctx.beginPath();
      ctx.ellipse(0, hy + 4.85, 0.85, 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // queixo e bochechas
  if (!side) {
    ctx.fillStyle = 'rgba(80,30,30,.1)';
    ctx.beginPath();
    ctx.ellipse(0, hy + 5.9, 1.4, 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(200,90,90,.1)';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(s * 3.6, hy + 2.6, 1.3, 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  drawFaceMarkNew(ctx, o.face, hy, side);
}

function drawFaceMarkNew(ctx, mark, hy, side) {
  if (!mark || mark === 'none') return;
  if (mark === 'sardas') {
    ctx.fillStyle = 'rgba(120,60,30,.45)';
    const pts = side ? [[3.2, 2.2], [4.2, 2.8], [3.6, 3.3]] : [[-3.8, 2.2], [-2.9, 2.8], [-4.2, 3], [2.9, 2.8], [3.8, 2.2], [4.2, 3], [-0.6, 1.8], [0.5, 1.9]];
    for (const [x, y] of pts) ctx.fillRect(x, hy + y, 0.4, 0.4);
  } else if (mark === 'cicatriz') {
    ctx.strokeStyle = 'rgba(150,60,70,.8)';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    if (side) { ctx.moveTo(3, hy - 2.4); ctx.lineTo(4.6, hy + 2.6); }
    else { ctx.moveTo(-3.4, hy - 2.4); ctx.lineTo(-1.6, hy + 2.6); }
    ctx.stroke();
  } else if (mark === 'pintura') {
    ctx.fillStyle = 'rgba(192,57,43,.85)';
    for (const x of side ? [3] : [-4.2, 2.4]) {
      ctx.fillRect(x, hy + 1.8, 1.8, 0.5);
      ctx.fillRect(x, hy + 2.8, 1.8, 0.5);
    }
  } else if (mark === 'tatuagem') {
    ctx.strokeStyle = 'rgba(47,79,168,.8)';
    ctx.lineWidth = 0.4;
    ctx.beginPath();
    const x = side ? 2.6 : -4.4;
    ctx.moveTo(x, hy - 1.6);
    ctx.quadraticCurveTo(x + 1.2, hy + 0.8, x, hy + 3);
    ctx.stroke();
  }
}

// ---------------------------------------------------------------------
// Cabelo: camada de trás (atrás da cabeça) e da frente (por cima)
// ---------------------------------------------------------------------
function hairFill(ctx, c, hy) {
  const g = ctx.createLinearGradient(0, hy - 8, 0, hy + 12);
  g.addColorStop(0, shadeColor(c, 1.18));
  g.addColorStop(0.45, c);
  g.addColorStop(1, shadeColor(c, 0.72));
  return g;
}

// Calota que cobre o crânio (com a linha do cabelo na testa)
function capPath(ctx, hy, view, style) {
  ctx.beginPath();
  if (view === 'side') {
    const fx = style === 'franja' ? 5.4 : 4.5;
    const fy = style === 'franja' ? -1.9 : -3.3;
    ctx.moveTo(fx, hy + fy);
    ctx.bezierCurveTo(3.4, hy - 10.4, -7.8, hy - 8.8, -6.7, hy + 0.6);
    ctx.quadraticCurveTo(-6.4, hy + 3.4, -4.6, hy + 4.3);
    ctx.lineTo(-2.3, hy + 3.3);
    ctx.quadraticCurveTo(-1.5, hy + 0.4, 0.4, hy - 0.8);
    ctx.lineTo(0.9, hy + 2.3);
    ctx.lineTo(1.9, hy + 2.1);
    ctx.lineTo(2.3, hy - 1.9);
    ctx.quadraticCurveTo(3.4, hy - 2.6, fx, hy + fy);
  } else if (view === 'back') {
    ctx.moveTo(-6.2, hy + 1);
    ctx.bezierCurveTo(-6.8, hy - 10.2, 6.8, hy - 10.2, 6.2, hy + 1);
    ctx.quadraticCurveTo(5.8, hy + 4.2, 3.6, hy + 5);
    ctx.quadraticCurveTo(0, hy + 5.8, -3.6, hy + 5);
    ctx.quadraticCurveTo(-5.8, hy + 4.2, -6.2, hy + 1);
  } else {
    ctx.moveTo(-6.15, hy + 1.3);
    ctx.bezierCurveTo(-6.7, hy - 10.3, 6.7, hy - 10.3, 6.15, hy + 1.3);
    ctx.lineTo(5.35, hy + 1.3);
    ctx.lineTo(5.05, hy - 2.1);
    if (style === 'franja') {
      // franja em mechas até perto das sobrancelhas
      const pts = [[3.6, -1.8], [2.6, -2.9], [1.6, -1.7], [0.4, -2.8], [-0.8, -1.6], [-2, -2.8], [-3.2, -1.7], [-4.2, -2.6]];
      for (const [x, y] of pts) ctx.lineTo(x, hy + y);
    } else if (style === 'rabo' || style === 'coque' || style === 'tranca') {
      ctx.bezierCurveTo(3.5, hy - 4.4, -3.5, hy - 4.4, -5.05, hy - 2.1);
    } else {
      // risca levemente de lado
      ctx.bezierCurveTo(4, hy - 3.4, 1.6, hy - 4.2, 0.9, hy - 3.6);
      ctx.bezierCurveTo(-1.4, hy - 4.3, -3.8, hy - 3.6, -5.05, hy - 2.1);
    }
    ctx.lineTo(-5.35, hy + 1.3);
  }
  ctx.closePath();
}

function hairStrands(ctx, c, hy, view) {
  ctx.strokeStyle = shadeColor(c, 0.7);
  ctx.lineWidth = 0.3;
  ctx.beginPath();
  if (view === 'side') {
    for (let i = 0; i < 5; i++) {
      ctx.moveTo(3.4 - i * 2.1, hy - 6.4 + i * 0.5);
      ctx.quadraticCurveTo(1.6 - i * 2.2, hy - 3.6, -0.6 - i * 1.6, hy + 0.6 + i * 0.6);
    }
  } else if (view === 'back') {
    for (let i = -2; i <= 2; i++) {
      ctx.moveTo(i * 1.2, hy - 6.6);
      ctx.quadraticCurveTo(i * 2.6, hy - 1, i * 2.4, hy + 4.4);
    }
  } else {
    for (let i = -2; i <= 2; i++) {
      if (i === 0) continue;
      ctx.moveTo(0.9 + i * 0.4, hy - 6.6);
      ctx.quadraticCurveTo(i * 2.6, hy - 6, i * 2.7 + (i > 0 ? 1 : -1) * 0.6, hy - 3.2);
    }
  }
  ctx.stroke();
  // brilho
  ctx.strokeStyle = 'rgba(255,255,255,.22)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  if (view === 'side') ctx.arc(-1, hy - 2, 5.6, Math.PI * 1.2, Math.PI * 1.5);
  else ctx.arc(-0.6, hy - 1.4, 5.4, Math.PI * 1.2, Math.PI * 1.42);
  ctx.stroke();
}

function drawHairBackNew(ctx, o, hy, view, sway) {
  const st = o.hairStyle;
  const c = o.hair;
  const dark = shadeColor(c, 0.62);
  ctx.fillStyle = view === 'back' ? hairFill(ctx, c, hy) : dark;
  if (st === 'longo' || st === 'ondulado') {
    const len = st === 'ondulado' ? 13 : 12;
    const wav = (i) => (st === 'ondulado' ? Math.sin(i * 1.7 + sway * 2) * 0.9 : 0);
    ctx.beginPath();
    if (view === 'side') {
      ctx.moveTo(-1, hy - 3);
      ctx.quadraticCurveTo(-7.4, hy - 3, -7.2 - sway, hy + len - 3);
      for (let i = 0; i <= 4; i++) ctx.lineTo(-7.2 - sway + i * 1.6 + wav(i), hy + len - 1.6 + (i % 2) * 0.9);
      ctx.quadraticCurveTo(-1.8, hy + 4, -1, hy - 3);
    } else {
      ctx.moveTo(-6, hy - 2);
      ctx.quadraticCurveTo(-7.4, hy + len * 0.5, -6.8 - sway * 0.4, hy + len);
      for (let i = 0; i <= 6; i++) ctx.lineTo(-6.8 + i * 2.27 + wav(i), hy + len + (i % 2 ? 0.9 : -0.2));
      ctx.quadraticCurveTo(7.4, hy + len * 0.5, 6, hy - 2);
    }
    ctx.closePath();
    ctx.fill();
  } else if (st === 'cacheado') {
    const pts = view === 'side'
      ? [[-6.6, hy - 2], [-6.8, hy + 1.6], [-5.6, hy + 4.4], [-3.4, hy + 5.2], [-1.6, hy - 6.2], [-5, hy - 5.2]]
      : [[-6.4, hy - 1], [6.4, hy - 1], [-6.6, hy + 2.6], [6.6, hy + 2.6], [-5.4, hy + 5.4], [5.4, hy + 5.4], [-3, hy + 6.4], [3, hy + 6.4], [0, hy + 6.6]];
    for (const [x, y] of pts) { ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill(); }
  } else if (st === 'coque') {
    const [x, y] = view === 'side' ? [-4.6, hy - 6] : view === 'back' ? [0, hy - 3.6] : [0, hy - 7.6];
    if (view !== 'back') { ctx.fillStyle = hairFill(ctx, c, hy); ctx.beginPath(); ctx.arc(x, y, 2.8, 0, Math.PI * 2); ctx.fill(); }
  }
}

// Detalhes que ficam por cima da cabeça/calota
function drawHairOver(ctx, o, hy, view, sway, t) {
  const st = o.hairStyle;
  const c = o.hair;
  const fill = hairFill(ctx, c, hy);
  if (st === 'rabo') {
    if (view === 'side' || view === 'back') {
      ctx.save();
      ctx.translate(view === 'side' ? -5.6 : 0, hy - 1.2);
      ctx.rotate(view === 'side' ? 0.14 + sway * 0.12 : sway * 0.08);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(-1.5, 0);
      ctx.quadraticCurveTo(-2.8, 5, -1.2, 11.5);
      ctx.quadraticCurveTo(0, 12.8, 1.2, 11.5);
      ctx.quadraticCurveTo(2.8, 5, 1.5, 0);
      ctx.closePath();
      ctx.fill();
      rrect(ctx, -1.6, -0.4, 3.2, 1.3, 0.5, '#3a2416');
      ctx.restore();
    }
  } else if (st === 'tranca') {
    if (view === 'side' || view === 'back') {
      ctx.save();
      ctx.translate(view === 'side' ? -5.2 : 0, hy + 1.6);
      ctx.rotate(view === 'side' ? 0.1 + sway * 0.1 : sway * 0.06);
      for (let i = 0; i < 6; i++) ellipse(ctx, i % 2 ? 0.55 : -0.55, i * 2, 1.55 - i * 0.08, 1.4, i % 2 ? c : shadeColor(c, 0.8));
      ellipse(ctx, 0, 12.4, 1, 1.6, c);
      rrect(ctx, -1, 11, 2, 0.8, 0.3, '#c9a13a');
      ctx.restore();
    }
  } else if (st === 'coque' && view === 'back') {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(0, hy - 4.6, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (st === 'moicano') {
    ctx.fillStyle = fill;
    ctx.beginPath();
    if (view === 'side') {
      ctx.moveTo(4.2, hy - 4);
      for (let i = 0; i <= 5; i++) {
        const a = -0.2 - i * 0.5;
        const r1 = 6.4;
        const r2 = 9.4 - Math.abs(i - 2) * 0.5;
        ctx.lineTo(-0.6 + Math.cos(a) * r2 - sway * 0.4, hy - 0.6 + Math.sin(a) * r2);
        ctx.lineTo(-0.6 + Math.cos(a - 0.25) * r1, hy - 0.6 + Math.sin(a - 0.25) * r1);
      }
      ctx.lineTo(-6.5, hy + 1);
    } else {
      ctx.moveTo(-1.5, hy - 4.6);
      ctx.lineTo(-1.6, hy - 9);
      ctx.lineTo(-0.5 - sway * 0.3, hy - 11.2);
      ctx.lineTo(0.5 - sway * 0.3, hy - 10);
      ctx.lineTo(1.6, hy - 9);
      ctx.lineTo(1.5, hy - 4.6);
      if (view === 'back') { ctx.lineTo(1.4, hy + 4.4); ctx.lineTo(-1.4, hy + 4.4); }
    }
    ctx.closePath();
    ctx.fill();
  } else if ((st === 'longo' || st === 'ondulado') && view !== 'back') {
    // mechas na frente dos ombros / por cima da orelha
    ctx.fillStyle = fill;
    if (view === 'side') {
      ctx.beginPath();
      ctx.moveTo(1.2, hy - 2);
      ctx.quadraticCurveTo(-0.6, hy + 3, -1.6 - sway * 0.5, hy + 9);
      ctx.lineTo(-4.2, hy + 8);
      ctx.quadraticCurveTo(-3.6, hy + 2, -2.2, hy - 1);
      ctx.closePath();
      ctx.fill();
    } else {
      const len = st === 'ondulado' ? 11 : 10;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * 4.9, hy - 3);
        ctx.quadraticCurveTo(s * 6.9, hy + 1, s * 6.3 + (st === 'ondulado' ? Math.sin(t * 2 + s) * 0.4 : 0), hy + len);
        ctx.lineTo(s * 4.7, hy + len - 1.2);
        ctx.quadraticCurveTo(s * 5.5, hy + 3, s * 5.1, hy + 0.4);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (st === 'cacheado' && view !== 'side') {
    ctx.fillStyle = fill;
    const pts = view === 'back'
      ? [[-4, hy - 5.6], [0, hy - 6.6], [4, hy - 5.6], [-5.6, hy - 2], [5.6, hy - 2]]
      : [[-4.6, hy - 4.6], [-2.2, hy - 5.6], [0.4, hy - 5.8], [2.8, hy - 5.4], [4.8, hy - 4.2], [-5.6, hy - 2], [5.6, hy - 2]];
    for (const [x, y] of pts) { ctx.beginPath(); ctx.arc(x, y, 1.9, 0, Math.PI * 2); ctx.fill(); }
  } else if (st === 'cacheado' && view === 'side') {
    ctx.fillStyle = fill;
    for (const [x, y] of [[2.8, hy - 5.4], [0.2, hy - 6.6], [-2.6, hy - 6.4], [-5, hy - 4.4], [-6.2, hy - 1.2]]) {
      ctx.beginPath(); ctx.arc(x, y, 1.9, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawHairNew(ctx, o, hy, view, sway, t) {
  const st = o.hairStyle;
  if (st === 'careca') {
    ctx.fillStyle = 'rgba(255,255,255,.2)';
    ctx.beginPath();
    ctx.ellipse(-1.6, hy - 4.6, 2, 0.9, -0.3, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const shaved = st === 'raspado' || st === 'moicano';
  ctx.save();
  if (shaved) ctx.globalAlpha = st === 'moicano' ? 0.35 : 0.6;
  ctx.fillStyle = hairFill(ctx, o.hair, hy);
  capPath(ctx, hy, view, st);
  ctx.fill();
  ctx.restore();
  if (!shaved) hairStrands(ctx, o.hair, hy, view);
}

// Barba que acompanha o maxilar
function drawBeardNew(ctx, o, hy, view) {
  const st = o.beardStyle;
  if (!st || st === 'none') return;
  const c = o.hair;
  const side = view === 'side';
  const L = { porFazer: 0, curta: 0.8, cheia: 2.2, longa: 6.5, cavanhaque: 0, bigode: 0 }[st] || 0;
  ctx.save();
  if (st === 'porFazer') ctx.globalAlpha = 0.3;
  const g = ctx.createLinearGradient(0, hy, 0, hy + 7 + L);
  g.addColorStop(0, c);
  g.addColorStop(1, shadeColor(c, 0.72));
  ctx.fillStyle = g;
  const mustache = () => {
    ctx.beginPath();
    if (side) {
      ctx.moveTo(4.4, hy + 3.4);
      ctx.quadraticCurveTo(5.4, hy + 3.1, 5.8, hy + 3.5);
      ctx.quadraticCurveTo(5.4, hy + 4.4, 4.2, hy + 4.4);
    } else {
      ctx.moveTo(0, hy + 3.3);
      ctx.quadraticCurveTo(-1.6, hy + 3, -2.4, hy + 4.7);
      ctx.quadraticCurveTo(-1.2, hy + 4.1, 0, hy + 4.15);
      ctx.quadraticCurveTo(1.2, hy + 4.1, 2.4, hy + 4.7);
      ctx.quadraticCurveTo(1.6, hy + 3, 0, hy + 3.3);
    }
    ctx.closePath();
    ctx.fill();
  };
  if (st === 'bigode') { mustache(); ctx.restore(); return; }
  if (st === 'cavanhaque') {
    mustache();
    ctx.beginPath();
    if (side) {
      ctx.moveTo(4.6, hy + 5);
      ctx.quadraticCurveTo(5.4, hy + 5.4, 5.2, hy + 6.2);
      ctx.quadraticCurveTo(4.6, hy + 7.6, 3.6, hy + 6.8);
      ctx.closePath();
    } else {
      ctx.moveTo(-1.5, hy + 5.1);
      ctx.quadraticCurveTo(0, hy + 5.6, 1.5, hy + 5.1);
      ctx.quadraticCurveTo(1.4, hy + 7.6, 0, hy + 8);
      ctx.quadraticCurveTo(-1.4, hy + 7.6, -1.5, hy + 5.1);
      ctx.closePath();
    }
    ctx.fill();
    ctx.restore();
    return;
  }
  // curta, cheia, longa e por fazer: cobrem maxilar e queixo
  ctx.beginPath();
  if (side) {
    ctx.moveTo(0.7, hy + 0.2);
    ctx.lineTo(2, hy + 0.6);
    ctx.quadraticCurveTo(3.8, hy + 2.4, 5.5, hy + 3.1);
    ctx.lineTo(5.9, hy + 3.6);
    ctx.quadraticCurveTo(5.9 + L * 0.15, hy + 6 + L * 0.6, 4.4 - L * 0.1, hy + 6.8 + L);
    ctx.quadraticCurveTo(1.2, hy + 6.6 + L * 0.5, -1.1, hy + 4.4);
    ctx.lineTo(-0.3, hy + 1.4);
  } else {
    ctx.moveTo(-5.55, hy + 0.6);
    ctx.bezierCurveTo(-5.6, hy + 4.4 + L * 0.3, -3.6, hy + 6.9 + L, 0, hy + 7.1 + L);
    ctx.bezierCurveTo(3.6, hy + 6.9 + L, 5.6, hy + 4.4 + L * 0.3, 5.55, hy + 0.6);
    ctx.lineTo(4.7, hy + 0.9);
    ctx.quadraticCurveTo(4.3, hy + 2.9, 1.5, hy + 3.1);
    ctx.quadraticCurveTo(0, hy + 2.9, -1.5, hy + 3.1);
    ctx.quadraticCurveTo(-4.3, hy + 2.9, -4.7, hy + 0.9);
  }
  ctx.closePath();
  ctx.fill();
  if (st !== 'porFazer') {
    // fios
    ctx.strokeStyle = shadeColor(c, 0.62);
    ctx.lineWidth = 0.28;
    ctx.beginPath();
    if (side) {
      for (let i = 0; i < 4; i++) { ctx.moveTo(1 + i * 1.1, hy + 3); ctx.lineTo(0.8 + i * 1.2, hy + 5.6 + L * 0.8); }
    } else {
      for (let i = -3; i <= 3; i++) { ctx.moveTo(i * 1.3, hy + 4.6); ctx.lineTo(i * 1.15, hy + 6.2 + L * 0.85); }
    }
    ctx.stroke();
    // boca aparecendo no meio da barba
    ctx.strokeStyle = '#3a1a1e';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    if (side) { ctx.moveTo(4.9, hy + 4.4); ctx.lineTo(5.5, hy + 4.35); }
    else { ctx.moveTo(-0.9, hy + 4.5); ctx.quadraticCurveTo(0, hy + 4.8, 0.9, hy + 4.5); }
    ctx.stroke();
  }
  ctx.restore();
  if (st !== 'porFazer' && st !== 'curta') {
    ctx.fillStyle = shadeColor(c, 1.08);
    mustache();
  }
}

// ---------------------------------------------------------------------
// Chapéus, capuzes e elmos
// ---------------------------------------------------------------------
function drawHeadGear(ctx, h, hy, view, t, sway, phase) {
  const side = view === 'side';
  const back = view === 'back';
  if (h.h === 'helmet') {
    const c = h.color;
    if (phase === 'back') return;
    const g = ctx.createLinearGradient(-6, hy - 8, 6, hy);
    g.addColorStop(0, shadeColor(c, 1.3));
    g.addColorStop(0.5, c);
    g.addColorStop(1, shadeColor(c, 0.65));
    ctx.fillStyle = g;
    ctx.beginPath();
    if (side) {
      ctx.moveTo(5.6, hy - 1);
      ctx.bezierCurveTo(4.6, hy - 10.4, -8.2, hy - 9.4, -6.9, hy + 1.4);
      ctx.lineTo(-6.4, hy + 3.4);
      ctx.lineTo(-3.4, hy + 2.6);
      ctx.lineTo(-2.6, hy - 0.6);
      ctx.lineTo(5.6, hy - 1);
    } else {
      ctx.moveTo(-6.4, hy + (back ? 3.4 : 0.6));
      ctx.bezierCurveTo(-6.9, hy - 10.4, 6.9, hy - 10.4, 6.4, hy + (back ? 3.4 : 0.6));
      if (!back) {
        ctx.lineTo(5.2, hy + 3.4);
        ctx.lineTo(4.4, hy - 0.6);
        ctx.lineTo(-4.4, hy - 0.6);
        ctx.lineTo(-5.2, hy + 3.4);
      }
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,30,40,.5)';
    ctx.lineWidth = 0.4;
    ctx.stroke();
    // aba, nasal e rebites
    ctx.fillStyle = shadeColor(c, 0.8);
    if (side) ctx.fillRect(-2.6, hy - 1.6, 8.4, 1.2);
    else ctx.fillRect(-6.3, hy - 1.6, 12.6, 1.2);
    if (!side && !back) rrect(ctx, -0.6, hy - 1.6, 1.2, 4.4, 0.4, shadeColor(c, 0.85));
    for (const x of side ? [-1.5, 1.5, 4] : [-4.5, -2, 2, 4.5]) circle(ctx, x, hy - 1, 0.32, '#f4efe1');
    ctx.fillStyle = 'rgba(255,255,255,.4)';
    ctx.beginPath();
    ctx.ellipse(side ? 0 : -2.6, hy - 6, 1.6, 0.8, -0.4, 0, Math.PI * 2);
    ctx.fill();
    if (h.plume) {
      ctx.fillStyle = h.plume;
      ctx.beginPath();
      if (side) {
        ctx.moveTo(-1, hy - 7.4);
        ctx.quadraticCurveTo(-6 - sway, hy - 11, -9 - sway * 2, hy - 4);
        ctx.quadraticCurveTo(-5, hy - 7.6, -1, hy - 6.4);
      } else {
        ctx.ellipse(-sway * 0.4, hy - 9, 1.4, 3, -sway * 0.1, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  } else if (h.h === 'hood') {
    const c = h.color;
    const dark = shadeColor(c, 0.7);
    if (phase === 'back') {
      // parte de trás e caimento nos ombros
      ctx.fillStyle = dark;
      ctx.beginPath();
      if (side) {
        ctx.moveTo(4.4, hy - 5);
        ctx.bezierCurveTo(2, hy - 11, -9, hy - 8, -7.6, hy + 2.6);
        ctx.quadraticCurveTo(-6.6, hy + 6.4, -3.6, hy + 7.6);
        ctx.lineTo(2, hy + 7.4);
      } else {
        ctx.moveTo(-7.2, hy + 8);
        ctx.quadraticCurveTo(-7.8, hy - 9.6, 0, hy - 9.4);
        ctx.quadraticCurveTo(7.8, hy - 9.6, 7.2, hy + 8);
      }
      ctx.closePath();
      ctx.fill();
      return;
    }
    const g = ctx.createLinearGradient(-7, hy - 9, 7, hy + 6);
    g.addColorStop(0, shadeColor(c, 1.2));
    g.addColorStop(1, dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    if (side) {
      ctx.moveTo(5.4, hy - 3.2);
      ctx.bezierCurveTo(4, hy - 11.4, -9.6, hy - 9.4, -8, hy + 2.4);
      ctx.lineTo(-10.4 - sway, hy + 4.4);
      ctx.quadraticCurveTo(-6.6, hy + 6.6, -3, hy + 7.8);
      ctx.lineTo(1.4, hy + 7.2);
      ctx.quadraticCurveTo(-0.6, hy + 2, 1.6, hy - 2.2);
      ctx.quadraticCurveTo(3.4, hy - 3.4, 5.4, hy - 3.2);
    } else if (back) {
      ctx.moveTo(-7.2, hy + 8);
      ctx.quadraticCurveTo(-8, hy - 10, 0, hy - 9.8);
      ctx.quadraticCurveTo(8, hy - 10, 7.2, hy + 8);
      ctx.quadraticCurveTo(0, hy + 9.6, -7.2, hy + 8);
    } else {
      // abertura do rosto
      ctx.moveTo(-7.4, hy + 8);
      ctx.quadraticCurveTo(-8.2, hy - 9.8, 0, hy - 9.6);
      ctx.quadraticCurveTo(8.2, hy - 9.8, 7.4, hy + 8);
      ctx.lineTo(4.6, hy + 7);
      ctx.quadraticCurveTo(6.4, hy - 0.4, 4.8, hy - 3.4);
      ctx.quadraticCurveTo(0, hy - 6.6, -4.8, hy - 3.4);
      ctx.quadraticCurveTo(-6.4, hy - 0.4, -4.6, hy + 7);
    }
    ctx.closePath();
    ctx.fill();
    // sombra dentro do capuz
    if (!back) {
      ctx.fillStyle = 'rgba(0,0,0,.22)';
      ctx.beginPath();
      if (side) ctx.ellipse(3.4, hy - 2.4, 2.2, 0.9, 0.3, 0, Math.PI * 2);
      else ctx.ellipse(0, hy - 3.6, 4.6, 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (h.h === 'hat') {
    if (phase === 'back') return;
    const c = h.color;
    ellipse(ctx, side ? -0.4 : 0, hy - 5.2, side ? 9.6 : 10.6, 2.6, shadeColor(c, 0.75));
    const g = ctx.createLinearGradient(-6, 0, 6, 0);
    g.addColorStop(0, shadeColor(c, 1.25));
    g.addColorStop(1, shadeColor(c, 0.75));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-5.8, hy - 5.4);
    ctx.lineTo(5.8, hy - 5.4);
    ctx.quadraticCurveTo(4, hy - 12, 1.6 + Math.sin(t * 2) * 0.8 - sway * 1.5, hy - 19);
    ctx.quadraticCurveTo(-1.6, hy - 13, -5.8, hy - 5.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c9a13a';
    ctx.fillRect(-5.6, hy - 7.6, 11.2, 1.6);
    if (!back) {
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      const sx = side ? 1.6 : -1;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 ? 0.55 : 1.3;
        ctx.lineTo(sx + Math.cos(a) * r, hy - 11 + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
    }
  } else if (h.h === 'leaves') {
    if (phase === 'back') return;
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + (i / 6) * Math.PI;
      ctx.save();
      ctx.translate(Math.cos(a) * 6 * (side ? 0.9 : 1), hy - 2 + Math.sin(a) * 5.6);
      ctx.rotate(a + Math.PI / 2 + Math.sin(t * 2 + i) * 0.08);
      ellipse(ctx, 0, 0, 1.3, 2.8, i % 2 ? '#5fa83a' : '#7fd05a');
      ctx.restore();
    }
    if (!back) circle(ctx, side ? 1 : 3.4, hy - 6.6, 1.1, '#ff8fb1');
  } else if (h.h === 'band') {
    if (phase === 'back') return;
    ctx.fillStyle = h.color;
    if (side) ctx.fillRect(-6.4, hy - 3.6, 11.6, 1.6);
    else ctx.fillRect(-6, hy - 3.4, 12, 1.6);
    if (side || back) {
      const s = Math.sin(t * 4) * 1.2 + sway * 2;
      ctx.save();
      ctx.translate(side ? -6.2 : 0, hy - 2.8);
      ctx.rotate(side ? 0.5 + s * 0.05 : 1.4);
      ctx.fillRect(0, -0.6, 5, 1.2);
      ctx.rotate(0.3);
      ctx.fillRect(0, 0.2, 4.4, 1.1);
      ctx.restore();
    }
  }
}

// ---------- Cauda, chifres, auréola ----------
function drawTail(ctx, o, view, t, sway) {
  ctx.strokeStyle = shadeColor(o.skin, 0.8);
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  const s = Math.sin(t * 2.5) * 2 + sway * 3;
  ctx.beginPath();
  let tx;
  let ty;
  if (view === 'side') {
    ctx.moveTo(-3.4, -13);
    ctx.bezierCurveTo(-9, -12, -10, -5 + s, -12.5, -7 + s * 1.4);
    tx = -12.5; ty = -7 + s * 1.4;
  } else {
    ctx.moveTo(view === 'back' ? 0 : 2.4, -13);
    ctx.bezierCurveTo(8, -12, 9 + s, -4, 10.5 + s * 1.3, -7);
    tx = 10.5 + s * 1.3; ty = -7;
  }
  ctx.stroke();
  if (o.horns) tri(ctx, tx - 1.4, ty, tx + 1.4, ty, tx, ty - 2.8, shadeColor(o.skin, 0.65));
}

function drawRaceHeadNew(ctx, o, hy, view, t) {
  const side = view === 'side';
  if (o.horns) {
    for (const s of side ? [1] : [-1, 1]) {
      const bx = side ? 0.6 : s * 2.8;
      const g = ctx.createLinearGradient(bx, hy - 5, bx + s * 3, hy - 12);
      g.addColorStop(0, '#3a2a2a');
      g.addColorStop(1, '#8a7466');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(bx - s * 1.1, hy - 5);
      ctx.quadraticCurveTo(bx + s * 4.4, hy - 7.4, bx + s * 2.8, hy - 12.4);
      ctx.quadraticCurveTo(bx + s * 2.4, hy - 7.8, bx + s * 1.2, hy - 5.4);
      ctx.closePath();
      ctx.fill();
    }
  }
  if (o.crest) {
    const c = shadeColor(o.skin, 0.68);
    for (const s of side ? [-1] : [-1, 1]) tri(ctx, s * 2.4, hy - 5, s * 7.6, hy - 8, s * 4.4, hy - 2.2, c);
    tri(ctx, -1.2, hy - 6.2, 1.2, hy - 6.2, 0, hy - 9.4, c);
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    for (let i = 0; i < 4; i++) ctx.fillRect(-3 + i * 1.8, hy - 2.6 + (i % 2), 1, 0.6);
  }
  if (o.halo) {
    ctx.save();
    ctx.globalAlpha = 0.85 + Math.sin(t * 3) * 0.1;
    ctx.shadowColor = '#ffe9a8';
    ctx.shadowBlur = 5;
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, hy - 11 + Math.sin(t * 2) * 0.6, 5, 1.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// ---------------------------------------------------------------------
// O personagem completo
// extra: { phase (passada), attackT, hurtT }
// ---------------------------------------------------------------------
function drawPerson(ctx, cx, by, look, t, dir, walking, extra = {}) {
  const o = normLook(look);
  dir = dir || { x: 0, y: 1 };
  const view = dir.x !== 0 ? 'side' : dir.y < 0 ? 'back' : 'front';
  const side = view === 'side';
  const back = view === 'back';
  const seed = o.seed || 0;
  const k = o.small ? 0.78 : 1;

  const move = walking ? 1 : 0;
  const ph = extra.phase !== undefined ? extra.phase : t * 10;
  const sw = Math.sin(ph) * move;
  const cw = Math.cos(ph) * move;
  const breathe = Math.sin(t * 2.4 + seed);
  const bob = move ? Math.abs(cw) * 1.4 : breathe * 0.35;

  // Ataque em 3 fases: preparar → golpear → voltar
  const at = extra.attackT !== undefined ? t - extra.attackT : 99;
  const swing = swingAt(at);
  const attacking = at >= 0 && at < 0.45;
  const ht = extra.hurtT !== undefined ? t - extra.hurtT : 99;
  const hurt = ht < 0.35 ? 1 - ht / 0.35 : 0;
  const hairSway = move ? 0.6 + cw * 0.5 : Math.sin(t * 1.6 + seed) * 0.25;
  const showHead = o.head && o.headgear !== false;

  ctx.save();
  ctx.translate(cx, by);
  ctx.scale(k * (o.sx || 1), k * (o.sy || 1));
  ellipse(ctx, 0, 0, 8.5 - bob * 0.4, 2.6, 'rgba(0,0,0,.28)');
  if (side && dir.x < 0) ctx.scale(-1, 1);
  if (move && !extra.noDust) drawStepDust(ctx, ph, side, o);
  if (hurt) {
    ctx.translate(-hurt * 2.2, 0);
    ctx.rotate(-hurt * 0.08);
  }

  // ---------- atrás do corpo ----------
  ctx.save();
  ctx.translate(0, -bob);
  if (o.cape && !back) drawCape(ctx, o.cape, view, t, move, sw, bob, false);
  if (!back) {
    if (o.backpack) drawBackpack(ctx, o.backpack, view);
    drawBackGear(ctx, o, view, attacking, t);
  }
  if (o.tail && !back) drawTail(ctx, o, view, t, hairSway);
  ctx.restore();

  // ---------- pernas ----------
  if (side) {
    drawLeg(ctx, -0.4, -sw * 0.5, Math.max(0, cw) * 1, o, true, true);
  }
  // ataque: qual braço e qual item
  const W = o.attackWith;
  let held = null;
  let heldAngle = 0;
  if (attacking) {
    if (W === 'bow') held = { kind: 'bow', v: o.ranged || { w: 'bow' }, pull: at < 0.22 ? easeOut(Math.min(1, at / 0.18)) * 3 : 0 };
    else if (W === 'cast' || W === 'orb') held = { kind: 'cast', color: W === 'orb' ? '#ff9a5a' : '#9ad0ff' };
    else if (W === 'lute') held = { kind: 'lute' };
    else if (W === 'tome') held = { kind: 'tome' };
    else if (W !== 'fist' && o.weapon) held = { kind: 'weapon', v: o.weapon, t };
  }
  if (!attacking && o.weapon && o.weapon.w === 'staff') held = { kind: 'weapon', v: o.weapon, t };

  if (side) {
    // braço de trás
    drawArm(ctx, -0.6, -26.2 - bob, -(move ? sw * 0.6 : breathe * 0.03), o, null, true);
    drawLeg(ctx, 0.4, sw * 0.5, Math.max(0, -cw) * 1, o, false, true);
  } else {
    drawLeg(ctx, -2.6, sw * 0.06, Math.max(0, sw) * 2, o, false, false);
    drawLeg(ctx, 2.6, -sw * 0.06, Math.max(0, -sw) * 2, o, false, false);
  }

  ctx.translate(0, -bob);
  const breath = move ? 0 : breathe * 0.3;

  // ---------- tronco ----------
  drawTorso(ctx, o, view, breath, t, sw);
  if (!back) {
    if (o.backpack) drawPackStraps(ctx, view, breath);
    if (o.amulet) drawAmulet(ctx, o.amulet, view);
  }
  drawBeltGear(ctx, o, view, attacking, t);

  // ---------- braços ----------
  const armSw = move ? sw * 0.55 : breathe * 0.03;
  const shield = o.offhand && o.offhand.w === 'shield' ? { kind: 'shield', v: o.offhand } : null;
  const orb = o.offhand && o.offhand.w === 'orb';
  if (side) {
    let ang = armSw;
    if (attacking) {
      if (W === 'bow') ang = -1.45;
      else if (held && (held.kind === 'cast' || held.kind === 'tome')) ang = -1.2 * Math.min(1, at / 0.12);
      else ang = -swing;
    } else if (held) ang = -0.15;
    drawArm(ctx, 0.6, -26.2 - breath, ang, o, held || (shield ? shield : null));
  } else if (!back) {
    // mão da arma (esquerda da tela) e mão secundária (direita)
    let ang = -armSw + (hurt ? 0.4 : 0);
    if (attacking) {
      if (W === 'bow') ang = 0.35;
      else if (held && held.kind === 'cast') ang = 1.6 * Math.min(1, at / 0.1);
      else ang = swing * 0.55;
    } else if (held) ang = 0.12;
    drawArm(ctx, -7.4, -26 - breath, ang, o, held);
    drawArm(ctx, 7.4, -26 - breath, armSw - (hurt ? 0.4 : 0), o, shield);
  } else {
    drawArm(ctx, -7.4, -26 - breath, armSw, o, shield, false);
    drawArm(ctx, 7.4, -26 - breath, attacking ? -swing * 0.3 : -armSw, o, held, false);
  }
  if (orb && !back) {
    const y = -28 + Math.sin(t * 3) * 1.4;
    const x = side ? 7 : 10;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 4.5);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.4, '#ff9a5a');
    g.addColorStop(1, 'rgba(255,120,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 4.5, y - 4.5, 9, 9);
  }

  if (attacking && held && (held.kind === 'weapon' || held.kind === 'cast')) drawSwingTrail(ctx, o, view, at, held, breath);

  if (o.cape && view === "front") drawCape(ctx, o.cape, view, t, move, sw, bob, true);

  // ---------- cabeça ----------
  const headBob = move ? Math.sin(ph * 2 + 0.7) * 0.3 : breathe * 0.15;
  const hy = BODY.hy + headBob - breath * 0.5;
  const skin = o.skin;
  // pescoço com sombra do queixo
  ctx.fillStyle = shadeColor(skin, 0.86);
  if (side) ctx.fillRect(-1.6, hy + 3.6, 3.6, 4);
  else ctx.fillRect(-1.75, hy + 4.6, 3.5, 3.4);
  ctx.fillStyle = 'rgba(60,20,20,.22)';
  ctx.fillRect(side ? -1.6 : -1.75, hy + 5.4, side ? 3.6 : 3.5, 1.2);

  const hood = showHead && o.head.h === 'hood';
  const helmet = showHead && o.head.h === 'helmet';
  if (hood) drawHeadGear(ctx, o.head, hy, view, t, hairSway, 'back');
  if (!hood) drawHairBackNew(ctx, o, hy, view, hairSway);

  const ek = earKind(o);
  const earsFirst = ek === 'humana';
  const drawEars = () => {
    if (hood) return;
    if (side) drawEarNew(ctx, -0.6, hy + 0.9, ek, skin, -1);
    else {
      drawEarNew(ctx, -5.5, hy + 0.7, ek, skin, -1);
      drawEarNew(ctx, 5.5, hy + 0.7, ek, skin, 1);
    }
  };
  if (!side && earsFirst) drawEars();

  // cabeça com luz vindo do alto à esquerda
  const hg = ctx.createRadialGradient(side ? 1.6 : -1.8, hy - 2.4, 0.6, 0, hy + 0.5, 8.4);
  hg.addColorStop(0, shadeColor(skin, 1.12));
  hg.addColorStop(0.6, skin);
  hg.addColorStop(1, shadeColor(skin, 0.8));
  ctx.fillStyle = hg;
  headPath(ctx, hy, side ? 'side' : 'front');
  ctx.fill();
  ctx.strokeStyle = SKIN_OL;
  ctx.lineWidth = 0.45;
  ctx.stroke();

  if (!back) drawFace(ctx, o, hy, view, t, { hurt, angry: attacking && at > 0.05 });
  if (!back) drawBeardNew(ctx, o, hy, view);
  if (!hood && !helmet) drawHairNew(ctx, o, hy, view, hairSway, t);
  else if (helmet && back) drawHairNew(ctx, o, hy, view, hairSway, t);
  if (side || !earsFirst) drawEars();
  if (!hood && !(helmet && ['moicano', 'coque', 'cacheado'].includes(o.hairStyle))) drawHairOver(ctx, o, hy, view, hairSway, t);
  if (o.tusks && !back) {
    for (const x of side ? [4.7] : [-1.8, 1.8]) tri(ctx, x - 0.6, hy + 5, x + 0.6, hy + 5, x, hy + 3.3, '#f4efe1');
  }
  drawRaceHeadNew(ctx, o, hy, view, t);
  if (showHead) drawHeadGear(ctx, o.head, hy, view, t, hairSway, 'front');

  // ---------- por cima, nas costas ----------
  if (back) {
    if (o.cape) drawCape(ctx, o.cape, view, t, move, sw, bob, true);
    if (o.tail) drawTail(ctx, o, view, t, hairSway);
    if (o.backpack) drawBackpack(ctx, o.backpack, view);
    drawBackGear(ctx, o, view, attacking, t);
  }
  drawPersonFX(ctx, o, view, hy, t, move, seed);
  ctx.restore();
}

// Curva do golpe: preparar (negativo) → golpear → voltar
function swingAt(at) {
  if (at < 0 || at >= 0.45) return 0;
  if (at < 0.12) return -0.9 * easeOut(at / 0.12);
  if (at < 0.22) return -0.9 + 3.1 * easeOut((at - 0.12) / 0.1);
  return 2.2 * (1 - easeInOut((at - 0.22) / 0.23));
}

// Poeira quando cada pé toca o chão
function drawStepDust(ctx, ph, side, o) {
  const half = ph / Math.PI;
  const k = half - Math.floor(half);
  if (k > 0.45) return;
  const foot = Math.floor(half) % 2 ? 1 : -1;
  const fx = side ? -2 - k * 4 : foot * 2.6;
  const p = k / 0.45;
  const col = o.boots && o.boots.glow ? o.boots.glow : '#c8b89a';
  for (let i = 0; i < 3; i++) {
    const r = 0.8 + p * (1.6 + i * 0.4);
    const x = fx + (i - 1) * (1.2 + p * 2.4) - (side ? p * 3 : 0);
    circle(ctx, x, -0.6 - p * (1.2 + i * 0.5), r, rgba(col, 0.32 * (1 - p)));
  }
  // Botas do Vento: riscos de vento atrás dos pés
  if (o.boots && o.boots.glow) {
    ctx.strokeStyle = rgba(o.boots.glow, 0.55 * (1 - p));
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const y = -1.5 - i * 1.6;
      ctx.moveTo(fx - 2 - p * 4, y);
      ctx.lineTo(fx - 6 - p * 8 - i, y);
    }
    ctx.stroke();
  }
}

// Rastro da arma acompanhando o golpe de verdade
function drawSwingTrail(ctx, o, view, at, held, breath) {
  if (at < 0.13 || at > 0.32) return;
  const side = view === 'side';
  const back = view === 'back';
  const sx = side ? 0.6 : back ? 7.4 : -7.4;
  const sy = -26 - breath;
  const angOf = (a) => {
    const sv = swingAt(a);
    if (side) return -sv;
    if (back) return -sv * 0.3;
    return held.kind === 'cast' ? 1.6 * Math.min(1, a / 0.1) : sv * 0.55;
  };
  const isCast = held.kind === 'cast';
  const col = isCast ? held.color : (held.v && (held.v.rune || held.v.gem)) || '#ffffff';
  const fade = at < 0.22 ? 1 : 1 - (at - 0.22) / 0.14;
  if (isCast) {
    // círculo mágico na mão
    const a = angOf(at);
    const hx = sx - Math.sin(a) * 11;
    const hy = sy + Math.cos(a) * 11;
    glow(ctx, hx, hy, 9, col, 0.7 * fade);
    ctx.strokeStyle = rgba(col, 0.8 * fade);
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.arc(hx, hy, 4 + (1 - fade) * 3, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const ang = at * 12 + (i * TAU) / 6;
      circle(ctx, hx + Math.cos(ang) * 5, hy + Math.sin(ang) * 5, 0.5, rgba('#ffffff', fade));
    }
    return;
  }
  const n = 8;
  const R0 = 17;
  const R1 = 29;
  const win = 0.065; // só o trecho do golpe (não a preparação)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const a0 = Math.min(at, 0.22) - win + (win * i) / n;
    const a1 = Math.min(at, 0.22) - win + (win * (i + 1)) / n;
    if (a0 < 0.12) continue;
    const p0 = Math.PI / 2 + angOf(a0);
    const p1 = Math.PI / 2 + angOf(a1);
    const alpha = ((i + 1) / n) * 0.55 * fade;
    ctx.fillStyle = rgba(col, alpha);
    ctx.beginPath();
    ctx.arc(sx, sy, R1, p0, p1, p1 < p0);
    ctx.arc(sx, sy, R0 + (1 - i / n) * 7, p1, p0, p1 >= p0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// Efeitos de raça e de equipamento mágico
function drawPersonFX(ctx, o, view, hy, t, move, seed) {
  const back = view === 'back';
  const side = view === 'side';
  // Sangue-Celeste: brilho da auréola e faíscas caindo
  if (o.halo) {
    glow(ctx, 0, hy - 9, 9, '#ffe9a0', 0.35 + Math.sin(t * 2 + seed) * 0.1);
    motes(ctx, t * 0.5, 3, seed + 5, (k, i, h) => {
      const x = (h - 0.5) * 12;
      const y = hy - 8 + k * 22;
      const a = Math.sin(k * Math.PI) * 0.9;
      ctx.fillStyle = `rgba(255,240,180,${a})`;
      ctx.fillRect(x - 0.2, y - 0.9, 0.4, 1.8);
      ctx.fillRect(x - 0.9, y - 0.2, 1.8, 0.4);
    });
  }
  // Sangue-Infernal: brasas subindo dos chifres
  if (o.horns) {
    motes(ctx, t * 0.45, 3, seed + 9, (k, i, h) => {
      const x = (i % 2 ? 4 : -4) + Math.sin(t * 3 + i) * 1.2 * k + (side ? 2 : 0);
      const y = hy - 6 - k * 12;
      circle(ctx, x, y, 0.5 * (1 - k) + 0.2, `rgba(255,${120 + Math.round(h * 80)},40,${0.85 * (1 - k)})`);
    });
  }
  // Draconiano: fumacinha das narinas de vez em quando
  if (o.crest && !back) {
    const k = ((t + seed) * 0.35) % 1;
    if (k < 0.3) {
      const p = k / 0.3;
      const nx = side ? 6 : 0;
      for (let i = 0; i < 3; i++) circle(ctx, nx + (side ? p * 6 + i : (i - 1) * 1.5), hy + 2 - p * 4 - i * 0.6, 0.6 + p * 1.8, `rgba(200,200,205,${0.35 * (1 - p)})`);
    }
  }
  // Lâmina rúnica e cajado: brilho pulsando
  if (o.weapon && (o.weapon.rune || (o.weapon.w === 'staff' && o.weapon.gem))) {
    const c = o.weapon.rune || o.weapon.gem;
    motes(ctx, t * 0.6, 3, seed + 13, (k, i, h) => {
      const x = (side ? 8 : -9) + (h - 0.5) * 6;
      const y = -20 - k * 16 - (o.weapon.w === 'staff' ? 12 : 0);
      circle(ctx, x, y, 0.45, rgba(c, Math.sin(k * Math.PI) * 0.9));
    });
  }
  // Capa das Sombras: fiapos escuros
  if (o.cape === '#1f1a2e' && !back) {
    motes(ctx, t * 0.5, 4, seed + 17, (k, i, h) => {
      circle(ctx, (h - 0.5) * 12 - (side ? 4 : 0), -6 - k * 10, 1 + k * 2, `rgba(20,12,36,${0.4 * (1 - k)})`);
    });
  }
  // Amuleto Lunar: pulso suave
  if (o.amulet && o.amulet.gem === '#9ad0ff' && !back) {
    glow(ctx, side ? 3 : 0, -21.5, 5, '#9ad0ff', 0.3 + Math.sin(t * 2.5) * 0.2);
  }
  // Orbe flamejante: chamas pequenas soltando
  if (o.offhand && o.offhand.w === 'orb' && !back) {
    const x = side ? 7 : 10;
    motes(ctx, t * 0.9, 3, seed + 21, (k, i, h) => {
      circle(ctx, x + (h - 0.5) * 3, -29 - k * 7, 0.7 * (1 - k) + 0.2, `rgba(255,${150 + Math.round(h * 80)},60,${0.9 * (1 - k)})`);
    });
  }
}

// Monstros, baú e gato: veja js/monsters.js
