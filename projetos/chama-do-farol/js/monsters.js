'use strict';

// =====================================================================
// Monstros, baú e gato: desenhados e animados por código.
// Pés em (0,0), olhando para +x, numa grade de 32 unidades (size/32).
// Cada monstro recebe o estado da animação:
//   moving / ph   andando e fase do passo
//   wind          0..1 preparando o golpe (braço para trás)
//   strike        0..1 golpe saindo (para a frente)
//   hurt          0..1 acabou de levar dano
//   blink         piscando
// Efeitos (partículas, brilhos, fumaça) são calculados a partir do
// tempo, então não precisam de estado guardado.
// =====================================================================
const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;
const hash1 = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

function rgba(hex, a) {
  if (hex[0] !== '#') return hex;
  const full = hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex;
  const n = parseInt(full.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

function monsterGrad(ctx, color, x, y, r) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.1);
  g.addColorStop(0, shadeColor(color, 1.35));
  g.addColorStop(0.55, color);
  g.addColorStop(1, shadeColor(color, 0.62));
  return g;
}

// Brilho aditivo
function glow(ctx, x, y, r, color, a = 1) {
  if (a <= 0 || r <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, a));
  g.addColorStop(0.4, rgba(color, a * 0.35));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

function groundShadow(ctx, rx, ry, a = 0.3) {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(0,0,0,${a})`);
  g.addColorStop(0.7, `rgba(0,0,0,${a * 0.7})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.scale(1, ry / rx);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// Membro com contorno: linha grossa arredondada
function limb(ctx, x1, y1, x2, y2, w, color, outline = 'rgba(20,12,16,.55)') {
  ctx.lineCap = 'round';
  ctx.strokeStyle = outline;
  ctx.lineWidth = w + 0.9;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}

// Dois segmentos (coxa+canela, braço+antebraço). Ângulos medidos a partir de +y.
function seg2(x, y, a1, l1, a2, l2) {
  const kx = x + Math.sin(a1) * l1;
  const ky = y + Math.cos(a1) * l1;
  return { kx, ky, ex: kx + Math.sin(a1 + a2) * l2, ey: ky + Math.cos(a1 + a2) * l2 };
}

// Osso com as pontas arredondadas
function bone(ctx, x1, y1, x2, y2, w, color) {
  limb(ctx, x1, y1, x2, y2, w, color, 'rgba(40,34,28,.6)');
  for (const [x, y] of [[x1, y1], [x2, y2]]) circle(ctx, x, y, w * 0.85, color);
}

// Rastro curvo de um golpe (arco que some)
function swingTrail(ctx, x, y, r, a0, a1, color, alpha) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const n = 8;
  for (let i = 0; i < n; i++) {
    const k0 = i / n;
    const k1 = (i + 1) / n;
    ctx.strokeStyle = rgba(color, alpha * k1 * 0.8);
    ctx.lineWidth = 0.6 + k1 * 2.6;
    ctx.beginPath();
    ctx.arc(x, y, r, lerp(a0, a1, k0), lerp(a0, a1, k1), a1 < a0);
    ctx.stroke();
  }
  ctx.restore();
}

// Partículas sem estado: cada uma tem um ciclo de vida a partir do tempo
function motes(ctx, t, n, seed, fn) {
  for (let i = 0; i < n; i++) {
    const h = hash1(seed + i * 7.31);
    const speed = 0.35 + hash1(seed + i * 3.7) * 0.5;
    const k = (t * speed + h) % 1;
    fn(k, i, h);
  }
}

// Estado da animação de um monstro (no mapa ou no combate).
// Detecta movimento pela mudança de posição no mundo; vira para onde anda
// ou, parado, para o alvo (lookX). off = deslocamento do tempo do monstro.
function monsterAnim(o, t, off, lookX) {
  const x = o.px;
  const y = o.py;
  if (o._mx !== undefined) {
    const dx = x - o._mx;
    const dy = y - o._my;
    if (Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05) {
      o._mvAt = t;
      if (Math.abs(dx) > 0.05) o._face = dx > 0 ? 1 : -1;
    }
  }
  o._mx = x;
  o._my = y;
  const moving = t - (o._mvAt === undefined ? -9 : o._mvAt) < 0.15;
  let face = o._face || 1;
  if (!moving && lookX !== null && lookX !== undefined && Math.abs(lookX - x) > 2) face = lookX > x ? 1 : -1;
  const an = { moving, face, seed: 0 };
  if (o.atkAt !== undefined) an.attackT = o.atkAt + off;
  if (o.hurtAt !== undefined) an.hurtT = o.hurtAt + off;
  return an;
}

function drawMonster(ctx, shape, cx, by, size, color, t, an = {}) {
  const s = size / 32;
  const moving = !!an.moving;
  const ph = an.phase !== undefined ? an.phase : t * 7;
  const seed = an.seed || 0;
  const AT = 0.5;
  const at = an.attackT !== undefined ? t - an.attackT : 99;
  const ap = at >= 0 && at < AT ? at / AT : 1;
  const wind = ap < 0.4 ? easeOut(ap / 0.4) : ap < 0.55 ? 1 - easeOut((ap - 0.4) / 0.15) : 0;
  const strike = ap >= 0.4 && ap < 1 ? (ap < 0.55 ? easeOut((ap - 0.4) / 0.15) : 1 - easeInOut((ap - 0.55) / 0.45)) : 0;
  const ht = an.hurtT !== undefined ? t - an.hurtT : 99;
  const hurt = ht >= 0 && ht < 0.35 ? 1 - ht / 0.35 : 0;
  const blink = (t + seed * 2.3) % 3.8 < 0.12;

  ctx.save();
  ctx.translate(cx, by);
  ctx.scale(s, s);
  if ((an.face || 1) < 0) ctx.scale(-1, 1);
  if (hurt) {
    ctx.translate(-hurt * 3, 0);
    ctx.rotate(-hurt * 0.08);
  }
  const fn = MONSTERS[shape] || MONSTERS.slime;
  ctx.lineJoin = 'round';
  fn(ctx, color, t + seed, { moving, ph, wind, strike, atk: Math.max(wind * 0.5, strike), swing: ap, hurt, blink, seed });
  ctx.restore();
}

const MONSTERS = {
  // -------------------------------------------------------------------
  // Slime: geleia translúcida com um osso engolido, bolhas e pingos
  // -------------------------------------------------------------------
  slime(ctx, c, t, a) {
    let lift = 0;
    let sq = Math.sin(t * 3.1) * 0.05;
    let splash = -1;
    if (a.moving) {
      const k = (a.ph / TAU) % 1;
      if (k < 0.22) sq = Math.sin((k / 0.22) * Math.PI) * 0.22;
      else if (k < 0.78) {
        const air = (k - 0.22) / 0.56;
        lift = Math.sin(air * Math.PI) * 10;
        sq = -0.14 * Math.sin(air * Math.PI);
      } else {
        sq = Math.sin(((k - 0.78) / 0.22) * Math.PI) * 0.28;
        splash = (k - 0.78) / 0.22;
      }
    }
    sq += a.wind * 0.22 - a.strike * 0.18 + a.hurt * Math.sin(t * 40) * 0.12;
    const fx = a.strike * 7 - a.wind * 2;
    lift += a.strike * 4;

    // poça molhada e sombra
    ellipse(ctx, fx * 0.4, 0.4, 15, 3.4, rgba(c, 0.18));
    ctx.save();
    ctx.scale(1 - lift * 0.03, 1);
    groundShadow(ctx, 14, 3.6, 0.32);
    ctx.restore();

    // respingos ao pousar
    if (splash >= 0) {
      for (let i = 0; i < 6; i++) {
        const ang = Math.PI + (i / 5) * Math.PI;
        const d = 8 + splash * 10;
        const x = Math.cos(ang) * d * 1.3;
        const y = Math.sin(ang) * d * 0.5 - Math.sin(splash * Math.PI) * 4;
        circle(ctx, x, y, 1.3 * (1 - splash), rgba(c, 0.8));
      }
    }

    ctx.translate(fx, -lift);
    const w = 14.5 * (1 + sq);
    const h = 19 * (1 - sq) + a.strike * 2;
    // Contorno ondulado
    const body = () => {
      ctx.beginPath();
      const N = 26;
      for (let i = 0; i <= N; i++) {
        const th = (i / N) * Math.PI;
        const wob = 1 + Math.sin(th * 3 + t * 4.2) * 0.035 + Math.sin(th * 5 - t * 3) * 0.02;
        const x = -Math.cos(th) * w * wob;
        const y = -Math.pow(Math.sin(th), 0.85) * h * wob - (th > 0.2 && th < 2.9 ? 0 : 0);
        if (i === 0) ctx.moveTo(x, 0);
        ctx.lineTo(x, Math.min(0, y));
      }
      ctx.quadraticCurveTo(0, 2.6, -w, 0);
      ctx.closePath();
    };
    // Corpo translúcido
    const g = ctx.createRadialGradient(-w * 0.35, -h * 0.65, 1, 0, -h * 0.4, w * 1.25);
    g.addColorStop(0, `rgba(255,255,255,.55)`);
    g.addColorStop(0.18, rgba(c, 0.8));
    g.addColorStop(0.75, rgba(c, 0.86));
    g.addColorStop(1, shadeColor(c, 0.55));
    body();
    ctx.fillStyle = g;
    ctx.fill();

    ctx.save();
    body();
    ctx.clip();
    // Núcleo mais escuro
    ellipse(ctx, 1, -h * 0.25, w * 0.62, h * 0.32, rgba('#0a2a10', 0.22));
    // Osso engolido, girando devagar
    ctx.save();
    ctx.translate(-3 + Math.sin(t * 0.7) * 2, -h * 0.3 + Math.cos(t * 0.9) * 1.2);
    ctx.rotate(t * 0.4);
    ctx.globalAlpha = 0.45;
    bone(ctx, -3.2, 0, 3.2, 0, 1.1, '#f2ead6');
    ctx.restore();
    // Moeda
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.translate(5, -h * 0.18 + Math.sin(t * 1.3) * 0.8);
    ctx.scale(Math.cos(t * 1.7), 1);
    circle(ctx, 0, 0, 1.6, '#e0b03a');
    ctx.restore();
    // Bolhas subindo
    motes(ctx, t * 0.8, 6, 3, (k, i, hh) => {
      const x = (hh - 0.5) * w * 1.3 + Math.sin(t * 2 + i) * 1.2;
      const y = -2 - k * h * 0.85;
      circle(ctx, x, y, 0.5 + hh * 0.9, `rgba(255,255,255,${0.35 * Math.sin(k * Math.PI)})`);
    });
    // Brilho de borda (luz de fundo)
    ctx.strokeStyle = 'rgba(255,255,255,.18)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(1.5, -h * 0.45, w * 0.9, h * 0.6, 0, -0.2, 1.2);
    ctx.stroke();
    ctx.restore();

    body();
    ctx.strokeStyle = shadeColor(c, 0.42);
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // Reflexos
    ctx.save();
    ctx.rotate(-0.35);
    ellipse(ctx, -2 - w * 0.25, -h * 0.62, 3.8, 1.9, 'rgba(255,255,255,.6)');
    ctx.restore();
    circle(ctx, -w * 0.12, -h * 0.82, 0.9, 'rgba(255,255,255,.85)');
    circle(ctx, w * 0.62, -h * 0.35, 0.6, 'rgba(255,255,255,.5)');

    // Pingos escorrendo pelos lados
    for (let i = 0; i < 2; i++) {
      const k = (t * 0.32 + i * 0.5) % 1;
      const side = i ? 1 : -1;
      const th = 0.55 + k * 0.6;
      const x = side * Math.cos(Math.PI / 2 - th) * w * 0.98;
      const y = -Math.cos(th) * h * 0.95;
      const dr = k > 0.85 ? (k - 0.85) / 0.15 : 0;
      ellipse(ctx, x + side * 0.4, y + 1 + dr * 4, 0.9, 1.4 + k, rgba(c, 0.9));
      circle(ctx, x + side * 0.1, y + 0.5, 0.35, 'rgba(255,255,255,.6)');
    }

    // Rosto
    const ey = -h * 0.46;
    const look = 0.9 + a.strike * 0.6;
    for (const x of [-4.4, 4.6]) {
      ellipse(ctx, x, ey, 2.7, a.blink ? 0.35 : 3.2, '#ffffff');
      ctx.strokeStyle = shadeColor(c, 0.35);
      ctx.lineWidth = 0.45;
      ctx.beginPath();
      ctx.ellipse(x, ey, 2.7, a.blink ? 0.35 : 3.2, 0, 0, TAU);
      ctx.stroke();
      if (!a.blink) {
        const angry = a.wind + a.strike > 0.2;
        circle(ctx, x + look, ey + 0.3, angry ? 1.3 : 1.7, '#1a1420');
        circle(ctx, x + look - 0.5, ey - 0.5, 0.6, '#ffffff');
        circle(ctx, x + look + 0.5, ey + 0.9, 0.3, 'rgba(255,255,255,.7)');
        if (angry) {
          ctx.strokeStyle = '#1a1420';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(x - 2.2, ey - 3.6 - (x < 0 ? 0.8 : 0));
          ctx.lineTo(x + 2.2, ey - 3.6 - (x < 0 ? 0 : 0.8));
          ctx.stroke();
        }
      }
    }
    // Bochechas
    ellipse(ctx, -7.2, ey + 3, 1.8, 0.9, 'rgba(255,120,150,.35)');
    ellipse(ctx, 7.6, ey + 3, 1.8, 0.9, 'rgba(255,120,150,.35)');
    // Boca
    const my = -h * 0.22;
    if (a.wind + a.strike > 0.15) {
      const o = 1 + (a.wind + a.strike) * 1.4;
      ellipse(ctx, 1, my, 2.4, o, '#2a0f1a');
      ellipse(ctx, 1, my + o * 0.5, 1.4, o * 0.4, '#e86a8a');
      tri(ctx, -0.6, my - o, 0.4, my - o, -0.1, my - o + 1, '#ffffff');
      tri(ctx, 1.6, my - o, 2.6, my - o, 2.1, my - o + 1, '#ffffff');
    } else {
      ctx.strokeStyle = '#1a1420';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(1, my - 1, 1.8, 0.25, Math.PI - 0.25);
      ctx.stroke();
    }
  },

  // -------------------------------------------------------------------
  // Morcego: asas de membrana com dedos, pelo, nariz-folha, guincho
  // -------------------------------------------------------------------
  bat(ctx, c, t, a) {
    const f = t * 13;
    const flap = Math.sin(f + Math.sin(f) * 0.5); // desce mais rápido do que sobe
    const dive = a.strike;
    const hy = -17 + Math.sin(t * 2.7) * 2.2 + flap * 1.6 - a.wind * 3;
    const sh = 1 - Math.min(0.5, (-hy - 10) / 30);
    groundShadow(ctx, 9 * sh, 2.4 * sh, 0.25);

    ctx.save();
    ctx.translate(dive * 9 - a.wind * 3, hy + dive * 7);
    ctx.rotate(dive * 0.45 - a.wind * 0.2);
    const W = dive > 0.2 ? -0.9 : flap; // mergulho: asas para trás
    const dark = shadeColor(c, 0.55);
    const mem = shadeColor(c, 0.7);

    // Ondas do guincho
    if (a.wind > 0.05) {
      for (let i = 0; i < 3; i++) {
        const r = 4 + ((t * 26 + i * 5) % 15);
        ctx.strokeStyle = `rgba(255,190,220,${0.5 * a.wind * (1 - r / 19)})`;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(6, 1, r, -0.6, 0.6);
        ctx.stroke();
      }
    }

    const wing = (Wv, alpha) => {
      for (const m of [-1, 1]) {
        ctx.save();
        ctx.scale(m, 1);
        ctx.globalAlpha = alpha;
        const wx = 9;
        const wy = -1 - 7 * Wv;
        const t1 = [21, -5 - 11 * Wv];
        const t2 = [19, 3 - 6 * Wv];
        const t3 = [13, 6 - 3 * Wv];
        const mg = ctx.createLinearGradient(3, 0, 21, 0);
        mg.addColorStop(0, mem);
        mg.addColorStop(1, rgba(c, 0.88));
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.moveTo(3, -2);
        ctx.lineTo(wx, wy);
        ctx.lineTo(t1[0], t1[1]);
        ctx.quadraticCurveTo(lerp(t1[0], t2[0], 0.5) - 2.5, lerp(t1[1], t2[1], 0.5) + 0.5, t2[0], t2[1]);
        ctx.quadraticCurveTo(lerp(t2[0], t3[0], 0.5) - 2, lerp(t2[1], t3[1], 0.5) - 1.5, t3[0], t3[1]);
        ctx.quadraticCurveTo(8, 3.5, 3, 4);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = dark;
        ctx.lineWidth = 0.5;
        ctx.stroke();
        // ossos dos dedos
        ctx.strokeStyle = shadeColor(c, 1.25);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(3, -1.5);
        ctx.lineTo(wx, wy);
        for (const tp of [t1, t2, t3]) { ctx.moveTo(wx, wy); ctx.lineTo(tp[0], tp[1]); }
        ctx.stroke();
        // veias
        ctx.strokeStyle = rgba('#ff8ab0', 0.18);
        ctx.lineWidth = 0.35;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(13, 1, 12, 4.5);
        ctx.stroke();
        // garra do polegar
        ctx.strokeStyle = '#e8dcc8';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(wx + 0.5, wy - 2, wx - 0.8, wy - 2.4);
        ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    };
    // Rastro de movimento das asas
    if (dive < 0.2) wing(Math.sin(f - 0.7 + Math.sin(f - 0.7) * 0.5), 0.18);
    wing(W, 1);

    // Patinhas
    ctx.strokeStyle = dark;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (const x of [-1.5, 1.5]) { ctx.moveTo(x, 5); ctx.lineTo(x * 1.2, 7.5); ctx.lineTo(x * 1.2 + 0.6, 8); }
    ctx.stroke();

    // Corpo peludo
    ctx.fillStyle = monsterGrad(ctx, c, 0, 0, 7);
    ctx.beginPath();
    const N = 22;
    for (let i = 0; i <= N; i++) {
      const th = (i / N) * TAU;
      const r = 6.5 + (i % 2 ? 0.7 : 0) + Math.sin(t * 6 + i) * 0.15;
      const x = Math.cos(th) * r;
      const y = Math.sin(th) * r * 0.95;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.fill();
    ellipse(ctx, 0.5, 2.2, 3.6, 3.2, shadeColor(c, 1.35));
    ctx.strokeStyle = rgba('#ffffff', 0.15);
    ctx.lineWidth = 0.4;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) { ctx.moveTo(-1.5 + i * 0.8, 0.5); ctx.lineTo(-1.8 + i * 0.8, 1.8); }
    ctx.stroke();

    // Orelhas
    const tw = Math.sin(t * 7) > 0.9 ? 0.8 : 0;
    for (const m of [-1, 1]) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(m * 1.4, -4.5);
      ctx.quadraticCurveTo(m * 4, -14 - tw, m * 7.2, -12.5 - tw);
      ctx.quadraticCurveTo(m * 6.5, -7, m * 5, -3.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = dark;
      ctx.lineWidth = 0.4;
      ctx.stroke();
      ctx.fillStyle = '#d88aa0';
      ctx.beginPath();
      ctx.moveTo(m * 2.6, -5);
      ctx.quadraticCurveTo(m * 4.6, -12 - tw, m * 6.2, -11.2 - tw);
      ctx.quadraticCurveTo(m * 5.6, -7, m * 4.4, -4.5);
      ctx.closePath();
      ctx.fill();
    }

    // Nariz-folha
    ctx.fillStyle = shadeColor(c, 0.8);
    ctx.beginPath();
    ctx.moveTo(-1.2, 0.2);
    ctx.lineTo(0, -2.6);
    ctx.lineTo(1.2, 0.2);
    ctx.closePath();
    ctx.fill();
    ellipse(ctx, 0, 0.6, 1.6, 0.9, '#c46a82');
    circle(ctx, -0.6, 0.6, 0.3, '#3a1020');
    circle(ctx, 0.6, 0.6, 0.3, '#3a1020');

    // Olhos brilhando
    const er = 0.6 + a.atk * 0.6;
    for (const x of [-2.6, 2.6]) {
      glow(ctx, x, -1.6, 4 + er * 2, '#ff3030', 0.45 + a.atk * 0.4);
      circle(ctx, x, -1.6, 1.5, '#ff4d4d');
      circle(ctx, x + 0.3, -1.9, 0.5, '#ffe0e0');
    }
    // Boca e presas
    const mo = a.atk > 0.15 ? 1.6 * a.atk + 0.6 : 0;
    if (mo) ellipse(ctx, 0, 2.8, 2, mo, '#3a0f1a');
    tri(ctx, -1.5, 2.2, -0.5, 2.2, -1, 4 + mo * 0.6, '#ffffff');
    tri(ctx, 0.5, 2.2, 1.5, 2.2, 1, 4 + mo * 0.6, '#ffffff');
    ctx.restore();
  },

  // -------------------------------------------------------------------
  // Goblin: corcunda, orelhas enormes, faca enferrujada e funda
  // -------------------------------------------------------------------
  goblin(ctx, c, t, a) {
    const skin = c;
    const skinD = shadeColor(c, 0.72);
    const step = a.moving ? Math.sin(a.ph) : 0;
    const bob = a.moving ? Math.abs(Math.cos(a.ph)) * 1.6 : Math.sin(t * 2.6) * 0.4;
    const breathe = Math.sin(t * 2.6) * 0.35;
    groundShadow(ctx, 11, 3.2, 0.3);

    // Poeira dos passos
    if (a.moving) {
      const k = ((a.ph / Math.PI) % 1);
      if (k < 0.5) {
        const side = Math.floor(a.ph / Math.PI) % 2 ? 1 : -1;
        for (let i = 0; i < 3; i++) circle(ctx, side * 3 - 3 - k * 6 - i * 1.5, -1 - k * 3 - i * 0.6, (1.4 - k * 2) + i * 0.2, `rgba(180,160,130,${0.35 * (1 - k * 2)})`);
      }
    }

    // Pernas (dobradas: goblin anda agachado)
    const leg = (hx, ph, far) => {
      const sw = a.moving ? Math.sin(ph) * 0.6 : 0;
      const lift = a.moving ? Math.max(0, -Math.cos(ph)) * 0.9 : 0;
      const L = seg2(hx, -10.5, -0.35 + sw, 5.5, 0.75 + lift, 5.2);
      const col = far ? shadeColor(skin, 0.6) : skinD;
      limb(ctx, hx, -10.5, L.kx, L.ky, 2.6, col);
      limb(ctx, L.kx, L.ky, L.ex, L.ey, 2.1, col);
      // pé com garras
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(L.ex + 1.4, L.ey + 0.2, 2.6, 1.2, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#e8dcc0';
      ctx.lineWidth = 0.45;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) { ctx.moveTo(L.ex + 3 + i * 0.1, L.ey - 0.4 + i * 0.6); ctx.lineTo(L.ex + 4.2, L.ey + i * 0.6); }
      ctx.stroke();
    };
    leg(-1.5, a.ph + Math.PI, true);
    ctx.save();
    ctx.translate(0, -bob);

    // Braço de trás com a funda girando
    const sling = seg2(-3.5, -18, 0.5 - step * 0.5 + a.wind * 0.3, 4.2, -0.9, 4);
    limb(ctx, -3.5, -18, sling.kx, sling.ky, 2, shadeColor(skin, 0.6));
    limb(ctx, sling.kx, sling.ky, sling.ex, sling.ey, 1.7, shadeColor(skin, 0.6));
    const sa = t * (a.wind > 0.1 ? 22 : 3);
    const sx = sling.ex + Math.cos(sa) * (a.wind > 0.1 ? 4 : 0.6);
    const sy = sling.ey + 5 + Math.sin(sa) * (a.wind > 0.1 ? 2 : 0.3);
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(sling.ex, sling.ey);
    ctx.lineTo(sx, sy);
    ctx.stroke();
    circle(ctx, sx, sy, 1.1, '#8a7a6a');

    leg(2, a.ph, false);

    // Tronco curvado
    ctx.save();
    ctx.translate(0, -11);
    ctx.rotate(0.18 + a.strike * 0.15 - a.wind * 0.1);
    ctx.scale(1 + breathe * 0.03, 1 + breathe * 0.04);
    // barriga e costas
    ctx.fillStyle = monsterGrad(ctx, skin, 0, -5, 8);
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.quadraticCurveTo(-7.5, -6, -4.5, -10.5);
    ctx.quadraticCurveTo(0, -12.5, 4, -10);
    ctx.quadraticCurveTo(6.5, -4, 4.5, 0);
    ctx.closePath();
    ctx.fill();
    // túnica de couro remendada
    const tg = ctx.createLinearGradient(0, -9, 0, 3);
    tg.addColorStop(0, '#7a5232');
    tg.addColorStop(1, '#4a2e18');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(-6, -7.5);
    ctx.quadraticCurveTo(0, -9.5, 5.4, -7);
    ctx.lineTo(6, 1);
    const sway = Math.sin(t * 3 + step) * 0.6;
    for (let i = 0; i <= 6; i++) ctx.lineTo(6 - i * 2.1 + sway * (i % 2), 1 + (i % 2) * 2.2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,10,4,.55)';
    ctx.lineWidth = 0.5;
    ctx.stroke();
    // remendo costurado
    rrect(ctx, -3.5, -5.5, 3.6, 3, 0.4, '#9a7448');
    ctx.strokeStyle = '#e8d8b0';
    ctx.lineWidth = 0.3;
    ctx.setLineDash([0.5, 0.5]);
    ctx.strokeRect(-3.5, -5.5, 3.6, 3);
    ctx.setLineDash([]);
    // cinto de corda com bolsinha de pedras e caveirinha
    ctx.strokeStyle = '#b89a62';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-6, -1.5);
    ctx.quadraticCurveTo(0, -0.2, 6, -1.8);
    ctx.stroke();
    rrect(ctx, 2.6, -1.4, 2.8, 3.2, 1, '#6b4423');
    circle(ctx, -3.5, 0.2, 1.3, '#e8dcc0');
    circle(ctx, -3.9, 0, 0.35, '#2a1a10');
    circle(ctx, -3.1, 0, 0.35, '#2a1a10');
    ctx.restore();

    // Cabeça
    const look = Math.sin(t * 0.9) > 0.6 ? -0.8 : 0.6;
    const hx = 2.6 + a.strike * 2;
    const hy = -23 + breathe * 0.4;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(a.strike * 0.12 + Math.sin(t * 1.3) * 0.04);
    // orelhas
    for (const m of [-1, 1]) {
      const tw = Math.sin(t * 3.2 + m * 2) * 1.2 + (Math.sin(t * 9 + m) > 0.95 ? 1.5 : 0);
      ctx.fillStyle = m < 0 ? skinD : skin;
      ctx.beginPath();
      ctx.moveTo(m * 5, -2.5);
      ctx.quadraticCurveTo(m * 12, -6 + tw, m * 17.5, -5 + tw);
      ctx.lineTo(m * 15.5, -3.6 + tw);
      ctx.lineTo(m * 16.3, -2.6 + tw); // entalhe
      ctx.quadraticCurveTo(m * 11, 1.6, m * 5, 2.6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = shadeColor(skin, 0.45);
      ctx.lineWidth = 0.5;
      ctx.stroke();
      ctx.fillStyle = '#c86a6a';
      ctx.beginPath();
      ctx.moveTo(m * 6.5, -1.5);
      ctx.quadraticCurveTo(m * 11.5, -4.4 + tw, m * 14.5, -3.8 + tw);
      ctx.quadraticCurveTo(m * 10.5, 0.4, m * 6.5, 1.2);
      ctx.closePath();
      ctx.fill();
    }
    // brinco
    ctx.strokeStyle = '#e0c25a';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.arc(9, 0.6, 1, 0, TAU);
    ctx.stroke();
    // crânio
    ctx.fillStyle = monsterGrad(ctx, skin, 0, -1, 8);
    ctx.beginPath();
    ctx.moveTo(-6.5, 1);
    ctx.quadraticCurveTo(-7.5, -7, 0, -7.5);
    ctx.quadraticCurveTo(7.5, -7.2, 7, 0);
    ctx.quadraticCurveTo(6.5, 5.5, 1, 6);
    ctx.quadraticCurveTo(-5.5, 5.5, -6.5, 1);
    ctx.fill();
    ctx.strokeStyle = shadeColor(skin, 0.45);
    ctx.lineWidth = 0.6;
    ctx.stroke();
    // verrugas e manchas
    for (const [x, y, r] of [[-4, -4, 0.7], [-2.2, -5.6, 0.45], [4.5, 2.4, 0.5]]) circle(ctx, x, y, r, skinD);
    // fios de cabelo
    ctx.strokeStyle = '#2a2018';
    ctx.lineWidth = 0.4;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const bx = -1 + i * 1.2;
      ctx.moveTo(bx, -7.3);
      ctx.quadraticCurveTo(bx - 1 + Math.sin(t * 4 + i) * 0.6, -10, bx - 2.5, -9.6);
    }
    ctx.stroke();
    // sobrancelha pesada
    ctx.fillStyle = skinD;
    ctx.beginPath();
    ctx.moveTo(-4.6, -3.2);
    ctx.quadraticCurveTo(0.5, -5 + a.atk, 6, -3.6);
    ctx.lineTo(6, -2.4);
    ctx.quadraticCurveTo(0.5, -3.6 + a.atk * 1.5, -4.6, -2.2);
    ctx.fill();
    // olhos amarelos de pupila em fenda
    for (const x of [-1.8, 3.4]) {
      ellipse(ctx, x, -1.1, 1.9, a.blink ? 0.3 : 1.6, '#ffe066');
      if (!a.blink) {
        ctx.strokeStyle = '#c8402a';
        ctx.lineWidth = 0.35;
        ctx.beginPath();
        ctx.ellipse(x, -1.1, 1.9, 1.6, 0, 0, TAU);
        ctx.stroke();
        rrect(ctx, x + look - 0.35, -2.4, 0.7, 2.6, 0.3, '#1a1420');
        circle(ctx, x + look - 0.6, -1.8, 0.3, '#ffffff');
      }
    }
    // nariz adunco
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(1.2, -1);
    ctx.quadraticCurveTo(8.5, 0, 6.5, 3.6);
    ctx.quadraticCurveTo(4.5, 3.2, 2, 2.4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = shadeColor(skin, 0.45);
    ctx.lineWidth = 0.45;
    ctx.stroke();
    circle(ctx, 5.3, 2.8, 0.45, '#2a1810');
    circle(ctx, 6.8, 0.8, 0.45, skinD);
    // boca larga com dentes tortos
    const mo = 0.6 + a.atk * 1.8;
    ctx.fillStyle = '#3a1418';
    ctx.beginPath();
    ctx.moveTo(-4, 3.4);
    ctx.quadraticCurveTo(0.5, 4.5 + mo, 5, 3.6);
    ctx.quadraticCurveTo(0.5, 4.2, -4, 3.4);
    ctx.fill();
    for (const [x, d] of [[-2.8, 1], [-1, 1.3], [1, 0.9], [3, 1.4]]) tri(ctx, x - 0.5, 3.9, x + 0.5, 3.9, x, 3.9 + d * (0.6 + a.atk * 0.4), '#f4efd8');
    tri(ctx, 3.6, 4.2, 4.6, 4.1, 4.2, 2.6, '#f4efd8'); // presinha de baixo
    ctx.restore();

    // Braço da faca
    const ang = 0.7 - step * 0.5 + a.wind * 1.9 - a.strike * 1.6;
    const elbow = -0.6 - a.strike * 0.4 + a.wind * 0.3;
    const arm = seg2(3.5, -18.5, -ang, 4.4, elbow, 4.2);
    limb(ctx, 3.5, -18.5, arm.kx, arm.ky, 2.2, skin);
    limb(ctx, arm.kx, arm.ky, arm.ex, arm.ey, 1.9, skin);
    // rastro do golpe
    if (a.strike > 0.05) swingTrail(ctx, 3.5, -18.5, 13, -1.6, 0.3, '#ffffff', a.strike * 0.7);
    // faca serrilhada
    ctx.save();
    ctx.translate(arm.ex, arm.ey);
    ctx.rotate(-(-ang + elbow + 1.1)); // lâmina para a frente
    rrect(ctx, -0.7, -2.6, 1.4, 3, 0.4, '#4a2a14');
    ctx.fillStyle = '#9aa0a6';
    ctx.beginPath();
    ctx.moveTo(-1, 0.3);
    ctx.lineTo(1.1, 0.3);
    ctx.lineTo(1.4, 6);
    ctx.lineTo(0, 9);
    for (let i = 0; i < 4; i++) ctx.lineTo(i % 2 ? -1 : -1.6, 7.5 - i * 1.8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(160,80,30,.55)';
    circle(ctx, -0.3, 3, 0.6, 'rgba(160,80,30,.55)');
    circle(ctx, 0.4, 5.5, 0.5, 'rgba(160,80,30,.5)');
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.fillRect(0.4, 1, 0.3, 4.5);
    ctx.restore();
    // mão com garras
    circle(ctx, arm.ex, arm.ey, 1.3, skin);
    ctx.restore();
  },

  // -------------------------------------------------------------------
  // Esqueleto: ossos de verdade, chamas nos olhos, espada e escudo velhos
  // -------------------------------------------------------------------
  skeleton(ctx, c, t, a) {
    const B = c;
    const BD = shadeColor(c, 0.7);
    // tremedeira de ossos soltos
    const j = (n) => (a.moving ? (hash1(Math.floor(t * 14) + n) - 0.5) * 0.5 : 0);
    const bob = a.moving ? Math.abs(Math.cos(a.ph)) * 1.2 : Math.sin(t * 2) * 0.3;
    groundShadow(ctx, 10, 3, 0.3);

    // Pernas
    const leg = (hx, ph, col) => {
      const sw = a.moving ? Math.sin(ph) * 0.55 : 0;
      const lift = a.moving ? Math.max(0, -Math.cos(ph)) * 0.8 : 0;
      const L = seg2(hx, -12.5, -sw, 6.2, lift, 6);
      bone(ctx, hx, -12.5, L.kx + j(1), L.ky, 1.3, col);
      circle(ctx, L.kx + j(1), L.ky, 1.2, col); // rótula
      ctx.strokeStyle = col;
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(L.kx + 0.5, L.ky);
      ctx.lineTo(L.ex + 0.5, L.ey);
      ctx.stroke();
      bone(ctx, L.kx, L.ky, L.ex, L.ey, 1, col);
      // pé de ossinhos
      ctx.strokeStyle = col;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) { ctx.moveTo(L.ex, L.ey); ctx.lineTo(L.ex + 3, L.ey + 0.3 + i * 0.5 - 0.5); }
      ctx.stroke();
      circle(ctx, L.ex - 0.3, L.ey, 0.9, col);
    };
    leg(-1.8, a.ph + Math.PI, BD);

    ctx.save();
    ctx.translate(0, -bob);

    // Escudo quebrado no braço de trás
    const sa = seg2(-3.6, -22, 0.5 + Math.sin(a.ph) * (a.moving ? 0.3 : 0) - a.wind * 0.2, 4.5, -1.2, 4);
    bone(ctx, -3.6, -22, sa.kx, sa.ky, 0.9, BD);
    bone(ctx, sa.kx, sa.ky, sa.ex, sa.ey, 0.8, BD);
    ctx.save();
    ctx.translate(sa.ex + 1, sa.ey - 1);
    ctx.scale(0.75, 1);
    ctx.fillStyle = '#6b4a2a';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 6.2, -0.6, Math.PI * 1.55);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.35)';
    ctx.lineWidth = 0.4;
    ctx.beginPath();
    for (const x of [-3, 0, 3]) { ctx.moveTo(x, -5.8); ctx.lineTo(x, 5.8); }
    ctx.stroke();
    ctx.strokeStyle = '#7c8590';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 6, -0.6, Math.PI * 1.55);
    ctx.stroke();
    circle(ctx, 0, 0, 1.4, '#8a929c');
    circle(ctx, -0.4, -0.4, 0.4, '#d8dde2');
    ctx.restore();

    // Pelve e trapo
    ctx.fillStyle = B;
    ctx.beginPath();
    ctx.moveTo(-4, -14.5);
    ctx.quadraticCurveTo(0, -11, 4, -14.5);
    ctx.lineTo(3, -11.5);
    ctx.quadraticCurveTo(0, -10, -3, -11.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,34,28,.6)';
    ctx.lineWidth = 0.4;
    ctx.stroke();
    const rag = ctx.createLinearGradient(0, -14, 0, -5);
    rag.addColorStop(0, '#6a2420');
    rag.addColorStop(1, 'rgba(70,24,20,.6)');
    ctx.fillStyle = rag;
    ctx.beginPath();
    ctx.moveTo(-3.5, -13.5);
    ctx.lineTo(3.5, -13.5);
    for (let i = 0; i <= 4; i++) {
      const x = 3.5 - i * 1.75;
      ctx.lineTo(x + Math.sin(t * 3 + i) * 0.5, -6.5 - (i % 2) * 1.6 + Math.sin(t * 2.4 + i * 1.7) * 0.6);
    }
    ctx.closePath();
    ctx.fill();

    leg(1.8, a.ph, B);

    // Coluna
    ctx.save();
    ctx.translate(0, -14);
    ctx.rotate(a.strike * 0.12 - a.wind * 0.08);
    for (let i = 0; i < 4; i++) rrect(ctx, -0.9 + j(i + 4) * 0.4, -1.6 - i * 1.5, 1.8, 1.1, 0.4, B);
    // Costelas
    ctx.translate(0, -9.5);
    const br = Math.sin(t * 2) * 0.15;
    ctx.strokeStyle = B;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const y = -1.5 + i * 1.6;
      const w = 4.6 - i * 0.45 + br;
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(-0.2, y - 0.6);
      ctx.quadraticCurveTo(-w - 0.8, y - 0.2, -w * 0.7, y + 1.2);
      ctx.moveTo(0.2, y - 0.6);
      ctx.quadraticCurveTo(w + 0.8, y - 0.2, w * 0.7, y + 1.2);
      ctx.stroke();
    }
    ctx.lineWidth = 0.4;
    ctx.strokeStyle = 'rgba(40,34,28,.5)';
    ctx.beginPath();
    ctx.moveTo(-4.8, 0);
    ctx.lineTo(-4, 4);
    ctx.stroke();
    rrect(ctx, -0.7, -2.2, 1.4, 6, 0.5, B); // esterno
    // clavículas
    bone(ctx, -4.2, -3.2, 4.4, -3.4, 0.7, B);
    ctx.restore();

    // Crânio
    const chatter = (Math.sin(t * 2.2) > 0.75 ? Math.abs(Math.sin(t * 30)) * 0.8 : 0) + a.atk * 1.6;
    const hx = 1 + a.strike * 1.5;
    const hy = -32 + Math.sin(t * 1.1) * 0.3;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(Math.sin(t * 0.8) * 0.06 + a.strike * 0.1 + j(9) * 0.1);
    bone(ctx, -0.2, 3, 0, 5.5, 0.9, B); // pescoço
    const sg = ctx.createRadialGradient(-1.6, -3, 0.5, 0, -1, 7);
    sg.addColorStop(0, '#ffffff');
    sg.addColorStop(0.5, B);
    sg.addColorStop(1, BD);
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(-4.6, 1);
    ctx.quadraticCurveTo(-5.4, -5.4, 0, -5.8);
    ctx.quadraticCurveTo(5.4, -5.6, 5, 0.4);
    ctx.quadraticCurveTo(4.6, 2.4, 3, 2.8);
    ctx.lineTo(-2.6, 2.8);
    ctx.quadraticCurveTo(-4.4, 2.6, -4.6, 1);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,34,28,.6)';
    ctx.lineWidth = 0.45;
    ctx.stroke();
    // rachadura
    ctx.beginPath();
    ctx.moveTo(-1.5, -5.6);
    ctx.lineTo(-0.8, -4);
    ctx.lineTo(-1.8, -3);
    ctx.lineTo(-1.2, -1.8);
    ctx.stroke();
    // maçãs do rosto
    ellipse(ctx, 3.8, 1, 1, 0.6, BD);
    // órbitas
    for (const x of [-1.5, 2.6]) ellipse(ctx, x, -0.6, 1.6, 1.8, '#140e14');
    // cavidade nasal
    tri(ctx, 0.2, 1.3, 1.2, 1.3, 0.7, 0, '#140e14');
    // dentes de cima
    ctx.fillStyle = '#f4efe1';
    for (let i = 0; i < 5; i++) ctx.fillRect(-1.8 + i * 1.05, 2.5, 0.8, 1);
    // mandíbula solta
    ctx.save();
    ctx.translate(0, chatter);
    ctx.fillStyle = BD;
    ctx.beginPath();
    ctx.moveTo(-2.8, 3.4);
    ctx.lineTo(3.4, 3.4);
    ctx.lineTo(3, 5.4);
    ctx.quadraticCurveTo(0.3, 6.2, -2.4, 5.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f4efe1';
    for (let i = 0; i < 5; i++) ctx.fillRect(-1.8 + i * 1.05, 3.4, 0.8, 0.9);
    ctx.restore();
    // chamas fantasmas nos olhos
    const fc = '#5ef0ff';
    for (const x of [-1.5, 2.6]) {
      glow(ctx, x, -0.6, 4.5 + a.atk * 2, fc, 0.55 + a.atk * 0.4);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        const fl = Math.sin(t * 13 + i * 2 + x) * 0.5;
        ctx.fillStyle = rgba(fc, 0.55 - i * 0.12);
        ctx.beginPath();
        ctx.moveTo(x - 0.8 + i * 0.2, -0.2);
        ctx.quadraticCurveTo(x - 0.3 + fl, -2.5 - i, x + fl * 1.4, -3.8 - i * 0.9 - a.atk);
        ctx.quadraticCurveTo(x + 0.4 + fl, -2.2, x + 0.8 - i * 0.2, -0.2);
        ctx.fill();
      }
      ctx.restore();
      circle(ctx, x + 0.3, -0.5, 0.55, '#e8ffff');
    }
    ctx.restore();
    // brasas subindo
    motes(ctx, t, 4, 11, (k, i, h) => {
      const x = hx + (h - 0.5) * 6 + Math.sin(t * 3 + i) * 1.2;
      const y = hy - 2 - k * 12;
      circle(ctx, x, y, 0.45 * (1 - k) + 0.15, rgba(fc, 0.8 * (1 - k)));
    });

    // Braço da espada
    const swingA = 0.5 - (a.moving ? Math.sin(a.ph) * 0.4 : 0) + a.wind * 2.6 - a.strike * 2.3;
    const arm = seg2(3.6, -22.5, -swingA, 4.6, -0.4 + a.wind * 0.3, 4.3);
    if (a.strike > 0.05) swingTrail(ctx, 3.6, -22.5, 16, -2.4, 0.8, '#b8f6ff', a.strike * 0.8);
    bone(ctx, 3.6, -22.5, arm.kx, arm.ky, 1, B);
    bone(ctx, arm.kx, arm.ky, arm.ex, arm.ey, 0.85, B);
    // ombro
    circle(ctx, 3.6, -22.5, 1.4, B);
    // espada enferrujada
    ctx.save();
    ctx.translate(arm.ex, arm.ey);
    ctx.rotate(-swingA + 0.4 + a.wind * 0.3 + Math.PI);
    rrect(ctx, -0.6, -2.5, 1.2, 3, 0.3, '#3a2818');
    rrect(ctx, -2.6, 0.2, 5.2, 1, 0.4, '#7a6a4a');
    ctx.fillStyle = bladeGrad(ctx, '#a8acae');
    ctx.beginPath();
    ctx.moveTo(-1, 1.2);
    ctx.lineTo(1, 1.2);
    ctx.lineTo(0.9, 7);
    ctx.lineTo(1.3, 7.6); // entalhe
    ctx.lineTo(0.8, 8.2);
    ctx.lineTo(0.7, 13);
    ctx.lineTo(0, 14.6);
    ctx.lineTo(-0.9, 12.6);
    ctx.lineTo(-1, 1.2);
    ctx.closePath();
    ctx.fill();
    for (const [x, y, r] of [[0.2, 4, 0.6], [-0.3, 9.5, 0.7], [0.4, 11.5, 0.4]]) circle(ctx, x, y, r, 'rgba(150,70,30,.6)');
    ctx.restore();
    // mão
    ctx.strokeStyle = B;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) { ctx.moveTo(arm.ex, arm.ey); ctx.lineTo(arm.ex + Math.cos(i) * 1.6, arm.ey + Math.sin(i) * 1.6); }
    ctx.stroke();
    ctx.restore();
  },

  // -------------------------------------------------------------------
  // Fantasma: translúcido, cauda que ondula, correntes e geada
  // -------------------------------------------------------------------
  ghost(ctx, c, t, a) {
    const fl = Math.sin(t * 2) * 2.5;
    const flick = 0.82 + Math.sin(t * 9) * 0.04 + (hash1(Math.floor(t * 8)) > 0.93 ? -0.25 : 0);
    const hy = -10 + fl - a.wind * 2;
    groundShadow(ctx, 9, 2.4, 0.18 + fl * -0.01);

    // Rastro de névoa
    motes(ctx, t, 7, 21, (k, i, h) => {
      const x = -4 - k * 14 + Math.sin(t * 2 + i) * 2;
      const y = hy - 4 + (h - 0.5) * 10 + k * 3;
      circle(ctx, x, y, (1 - k) * 2.6 + 0.4, rgba(c, 0.22 * (1 - k)));
    });

    ctx.save();
    ctx.translate(a.strike * 9 - a.wind * 3, hy);
    ctx.globalAlpha = flick;
    // aura
    glow(ctx, 0, -6, 18, c, 0.28 + a.atk * 0.25);

    // Corpo com cauda ondulante
    const bodyPath = () => {
      ctx.beginPath();
      ctx.moveTo(-8, -6);
      ctx.bezierCurveTo(-9, -18, 9, -18, 8, -6);
      const tw = Math.sin(t * 3);
      ctx.bezierCurveTo(8, 2, 6 + tw * 2, 7, 1 + tw * 3, 10);
      ctx.bezierCurveTo(-3 + tw * 4, 13, -9 + tw * 2, 14, -12 + Math.sin(t * 3 - 1) * 3, 11);
      ctx.bezierCurveTo(-8, 9, -6, 5, -8, 2);
      ctx.closePath();
    };
    const bg = ctx.createLinearGradient(0, -16, -6, 14);
    bg.addColorStop(0, 'rgba(255,255,255,.95)');
    bg.addColorStop(0.35, rgba(c, 0.85));
    bg.addColorStop(1, rgba(c, 0));
    bodyPath();
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.save();
    bodyPath();
    ctx.clip();
    // dobras internas
    ctx.strokeStyle = rgba('#ffffff', 0.25);
    ctx.lineWidth = 0.6;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-6 + i * 4, -3);
      ctx.quadraticCurveTo(-5 + i * 4 + Math.sin(t * 2 + i) * 2, 3, -8 + i * 3 + Math.sin(t * 3 + i) * 2, 9);
      ctx.stroke();
    }
    ctx.restore();

    // Braços de névoa
    for (const m of [-1, 1]) {
      const reach = a.atk * 5;
      const sway = Math.sin(t * 2.5 + m) * 2;
      ctx.fillStyle = rgba(c, 0.75);
      ctx.beginPath();
      ctx.moveTo(m * 6.5, -9);
      ctx.quadraticCurveTo(m * 11 + reach, -9 + sway, m * 10 + reach * 1.4, -3 + sway - a.atk * 3);
      ctx.quadraticCurveTo(m * 8, -4, m * 6, -4);
      ctx.closePath();
      ctx.fill();
      // dedos
      ctx.strokeStyle = rgba('#ffffff', 0.7);
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      const fx = m * 10 + reach * 1.4;
      const fy = -3 + sway - a.atk * 3;
      for (let i = -1; i <= 1; i++) { ctx.moveTo(fx, fy); ctx.lineTo(fx + m * 1.4 + (a.atk ? 1.2 : 0), fy + i * 1.1 + 0.8); }
      ctx.stroke();
      if (m > 0) {
        // algema com corrente partida
        rrect(ctx, m * 8.6 + reach - 1, -5.6 + sway * 0.6 - a.atk * 2, 2.4, 1.4, 0.5, '#6b737d');
        ctx.strokeStyle = '#8a929c';
        ctx.lineWidth = 0.45;
        let px = m * 9.6 + reach;
        let py = -4.2 + sway * 0.6 - a.atk * 2;
        for (let i = 0; i < 4; i++) {
          const nx = px + Math.sin(t * 3 + i) * 0.6;
          const ny = py + 1.4;
          ctx.beginPath();
          ctx.ellipse((px + nx) / 2, (py + ny) / 2, 0.45, 0.8, 0, 0, TAU);
          ctx.stroke();
          px = nx;
          py = ny;
        }
      }
    }

    // Rosto
    for (const x of [-3, 2.6]) {
      ellipse(ctx, x, -10, 1.8, a.blink ? 0.3 : 2.5 + a.atk * 0.5, 'rgba(18,22,40,.85)');
      if (!a.blink) {
        glow(ctx, x + 0.4, -10, 3.5, '#bff4ff', 0.6);
        circle(ctx, x + 0.4, -10, 0.7, '#e8fbff');
      }
    }
    const mo = 1.2 + Math.sin(t * 1.7) * 0.4 + a.atk * 2.2;
    ellipse(ctx, 0, -5, 1.6 + a.atk * 0.6, mo, 'rgba(18,22,40,.85)');

    // Sopro gelado no ataque
    if (a.atk > 0.1) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 8; i++) {
        const k = (t * 3 + i / 8) % 1;
        const x = 2 + k * 14;
        const y = -5 + Math.sin(i * 2.3) * k * 4;
        circle(ctx, x, y, 0.5 + k * 1.4, `rgba(190,240,255,${0.5 * a.atk * (1 - k)})`);
      }
      ctx.restore();
    }
    ctx.restore();

    // Cristais de geada cintilando
    motes(ctx, t * 0.6, 5, 33, (k, i, h) => {
      const ang = h * TAU + t * 0.5;
      const x = Math.cos(ang) * 12;
      const y = hy - 6 + Math.sin(ang) * 8 - k * 4;
      const al = Math.sin(k * Math.PI) * 0.8;
      ctx.strokeStyle = `rgba(220,250,255,${al})`;
      ctx.lineWidth = 0.35;
      ctx.beginPath();
      ctx.moveTo(x - 1, y); ctx.lineTo(x + 1, y);
      ctx.moveTo(x, y - 1); ctx.lineTo(x, y + 1);
      ctx.stroke();
    });
  },

  // -------------------------------------------------------------------
  // Sombra: fumaça viva com olhos violeta e garras longas
  // -------------------------------------------------------------------
  shade(ctx, c, t, a) {
    const sway = Math.sin(t * 1.8) * 1.5;
    // poça de escuridão
    const pg = ctx.createRadialGradient(0, 0, 1, 0, 0, 14);
    pg.addColorStop(0, 'rgba(10,0,20,.6)');
    pg.addColorStop(1, 'rgba(10,0,20,0)');
    ctx.save();
    ctx.scale(1, 0.3);
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(0, 0, 14 + Math.sin(t * 2) * 1.5, 0, TAU);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(a.strike * 8 - a.wind * 3, 0);
    // fumaça subindo dos ombros e da cabeça
    motes(ctx, t, 10, 41, (k, i, h) => {
      const x = (h - 0.5) * 14 + Math.sin(t * 2 + i) * 2 * k + sway;
      const y = -18 - k * 16;
      circle(ctx, x, y, 1.5 + k * 3.5, `rgba(40,16,64,${0.22 * (1 - k)})`);
    });
    // corpo em camadas de fumaça
    for (let i = 0; i < 14; i++) {
      const h = hash1(i * 3.3 + 7);
      const yy = -2 - i * 1.8;
      const w = (i < 9 ? 3 + i * 0.6 : 8.4 - (i - 9) * 1.4) + Math.sin(t * 3 + i) * 0.6;
      const x = Math.sin(t * 1.6 + i * 0.7) * (1.6 - i * 0.08) + sway * (i / 14);
      ctx.fillStyle = `rgba(${18 + i * 2},${8 + i},${32 + i * 3},${0.75 + h * 0.2})`;
      ctx.beginPath();
      ctx.ellipse(x, yy, w, 2.6, 0, 0, TAU);
      ctx.fill();
    }
    // tentáculos de fumaça na base
    ctx.strokeStyle = 'rgba(20,8,34,.7)';
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      ctx.lineWidth = 1.6 - i * 0.2;
      ctx.beginPath();
      const bx = -4 + i * 2.6;
      ctx.moveTo(bx, -2);
      ctx.quadraticCurveTo(bx + Math.sin(t * 3 + i) * 4, 0, bx + Math.sin(t * 2 + i * 2) * 6, 1.2);
      ctx.stroke();
    }
    // brilho interno do núcleo
    glow(ctx, sway * 0.5, -14, 9, c, 0.35 + Math.sin(t * 3) * 0.1 + a.atk * 0.3);

    // braços longos com garras
    for (const m of [-1, 1]) {
      const front = m > 0;
      const reach = front ? a.strike * 7 - a.wind * 4 : 0;
      const raise = front ? a.wind * 6 : 0;
      const sx = m * 5 + sway * 0.6;
      const sy = -20;
      const ex = m * 9 + reach + Math.sin(t * 2 + m) * 1.5;
      const ey = -8 - raise + Math.sin(t * 2.4 + m) * 1.5;
      ctx.strokeStyle = 'rgba(16,6,28,.95)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(m * 11 + reach * 0.5, -18 - raise, ex, ey);
      ctx.stroke();
      ctx.strokeStyle = rgba(c, 0.9);
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      for (let i = -1; i <= 1; i++) {
        ctx.moveTo(ex, ey);
        ctx.quadraticCurveTo(ex + m * 2, ey + i, ex + m * (3 + a.strike * 2), ey + 2 + i * 1.6);
      }
      ctx.stroke();
      if (front && a.strike > 0.05) {
        for (let i = -1; i <= 1; i++) swingTrail(ctx, 4, -18 + i * 1.6, 12, -1.2, 0.6, '#c58bff', a.strike * 0.6);
      }
    }

    // olhos e sorriso
    const hx = 2 + sway * 0.8 + a.strike * 2;
    const hy = -25;
    for (const [x, m] of [[-1.8, -1], [2.6, 1]]) {
      glow(ctx, hx + x, hy, 5 + a.atk * 3, '#c58bff', 0.6 + a.atk * 0.3);
      ctx.fillStyle = '#f0d8ff';
      ctx.beginPath();
      ctx.moveTo(hx + x - 1.6, hy - m * 0.1 - 0.6);
      ctx.lineTo(hx + x + 1.6, hy + m * 0.1 - 1.2);
      ctx.lineTo(hx + x + 0.4, hy + 0.8);
      ctx.closePath();
      ctx.fill();
    }
    const grin = 0.5 + a.atk;
    ctx.strokeStyle = `rgba(200,140,255,${0.5 + a.atk * 0.4})`;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(hx - 2.5, hy + 3);
    for (let i = 1; i <= 6; i++) ctx.lineTo(hx - 2.5 + i * 0.95, hy + 3 + (i % 2 ? grin : 0) + Math.sin((i / 6) * Math.PI) * 0.8);
    ctx.stroke();
    ctx.restore();
  },

  // -------------------------------------------------------------------
  // Orc: musculoso, presas, ombreira de ferro, machado pesado
  // -------------------------------------------------------------------
  orc(ctx, c, t, a) {
    const skin = c;
    const skinD = shadeColor(c, 0.72);
    const step = a.moving ? Math.sin(a.ph * 0.8) : 0;
    const ph = a.ph * 0.8;
    const bob = a.moving ? Math.abs(Math.cos(ph)) * 1.8 : 0;
    const breathe = Math.sin(t * 1.8);
    groundShadow(ctx, 13, 3.6, 0.34);

    // poeira e rachaduras quando o machado bate
    if (a.strike > 0.6) {
      const k = 1 - a.strike;
      for (let i = 0; i < 6; i++) {
        const ang = Math.PI + (i / 5) * Math.PI;
        circle(ctx, 16 + Math.cos(ang) * (3 + k * 10), -1 + Math.sin(ang) * (1 + k * 5), 1.6 - k, `rgba(170,150,120,${0.6 * a.strike})`);
      }
    }
    if (a.moving) {
      const k = (ph / Math.PI) % 1;
      if (k < 0.35) for (let i = 0; i < 4; i++) circle(ctx, (i - 1.5) * 3, -k * 4, 1.5 + k * 3, `rgba(170,150,120,${0.3 * (1 - k / 0.35)})`);
    }

    const leg = (hx, p, far) => {
      const sw = a.moving ? Math.sin(p) * 0.45 : 0;
      const lift = a.moving ? Math.max(0, -Math.cos(p)) * 0.7 : 0;
      const L = seg2(hx, -12, -sw, 6, lift, 5.5);
      const col = far ? shadeColor(skin, 0.58) : skinD;
      limb(ctx, hx, -12, L.kx, L.ky, 4.4, col);
      limb(ctx, L.kx, L.ky, L.ex, L.ey - 1, 3.6, col);
      // bota com pelo
      const bc = far ? '#2a1a12' : '#3d2618';
      rrect(ctx, L.ex - 2.6, L.ey - 4, 5.2, 4.2, 1, bc);
      rrect(ctx, L.ex - 2.6, L.ey - 0.8, 6.4, 1.6, 0.8, bc);
      ellipse(ctx, L.ex, L.ey - 4, 3.2, 1.3, far ? '#7a6a58' : '#a89478');
    };
    leg(-3, ph + Math.PI, true);

    ctx.save();
    ctx.translate(0, -bob);

    // braço de trás (punho fechado)
    const ba = 0.3 + step * 0.4 - a.wind * 0.3;
    const back = seg2(-6, -24, ba, 6, -0.5, 5.5);
    limb(ctx, -6, -24, back.kx, back.ky, 4, shadeColor(skin, 0.6));
    limb(ctx, back.kx, back.ky, back.ex, back.ey, 3.4, shadeColor(skin, 0.6));
    circle(ctx, back.ex, back.ey, 2.2, shadeColor(skin, 0.6));
    rrect(ctx, back.kx - 1.8, back.ky, 3.6, 3, 0.6, '#3d2618'); // braçadeira

    leg(3, ph, false);

    // Tronco
    ctx.save();
    ctx.translate(0, -12);
    ctx.rotate(a.strike * 0.2 - a.wind * 0.12);
    ctx.scale(1 + breathe * 0.02, 1 + breathe * 0.03);
    // saiote de couro com placas
    const kilt = ctx.createLinearGradient(0, -2, 0, 6);
    kilt.addColorStop(0, '#5a3a22');
    kilt.addColorStop(1, '#3a2414');
    ctx.fillStyle = kilt;
    ctx.beginPath();
    ctx.moveTo(-7, -2);
    ctx.lineTo(7, -2);
    ctx.lineTo(8, 5);
    ctx.lineTo(-8, 5);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      const x = -7 + i * 3.8;
      rrect(ctx, x, 0, 3.2, 4.5 + Math.sin(t * 3 + i) * 0.3, 0.5, i % 2 ? '#7c8590' : '#6b737d');
      circle(ctx, x + 1.6, 0.8, 0.4, '#c3cad3');
    }
    // torso nu e musculoso
    const tg = ctx.createRadialGradient(-2, -10, 1, 0, -7, 11);
    tg.addColorStop(0, shadeColor(skin, 1.3));
    tg.addColorStop(0.6, skin);
    tg.addColorStop(1, shadeColor(skin, 0.6));
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(-6.5, -1);
    ctx.quadraticCurveTo(-9.5, -9, -8, -14);
    ctx.quadraticCurveTo(0, -17, 8, -14);
    ctx.quadraticCurveTo(9.5, -9, 6.5, -1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,24,10,.5)';
    ctx.lineWidth = 0.6;
    ctx.stroke();
    // peitoral e abdômen
    ctx.strokeStyle = rgba('#1a2410', 0.4);
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(-5, -9.5);
    ctx.quadraticCurveTo(-2, -8, 0, -10);
    ctx.quadraticCurveTo(2, -8, 5, -9.5);
    ctx.moveTo(0, -9.6);
    ctx.lineTo(0, -2);
    ctx.moveTo(-2.5, -6.2); ctx.lineTo(2.5, -6.2);
    ctx.moveTo(-2.3, -3.8); ctx.lineTo(2.3, -3.8);
    ctx.stroke();
    // pintura de guerra
    ctx.strokeStyle = 'rgba(190,40,30,.7)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-5, -12); ctx.lineTo(-2, -11);
    ctx.moveTo(-5.4, -10.4); ctx.lineTo(-2.4, -9.6);
    ctx.stroke();
    // cicatriz
    ctx.strokeStyle = shadeColor(skin, 1.4);
    ctx.lineWidth = 0.4;
    ctx.beginPath();
    ctx.moveTo(2, -12); ctx.lineTo(5, -6);
    for (let i = 0; i < 4; i++) { ctx.moveTo(2.4 + i * 0.75 - 0.5, -11 + i * 1.5); ctx.lineTo(2.4 + i * 0.75 + 0.6, -11.3 + i * 1.5); }
    ctx.stroke();
    // correia cruzada
    ctx.strokeStyle = '#3d2618';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-6.5, -13);
    ctx.lineTo(6, -1.5);
    ctx.stroke();
    // cinto com fivela de caveira
    rrect(ctx, -7.5, -2.6, 15, 2.6, 0.6, '#2e1c10');
    circle(ctx, 0, -1.3, 1.8, '#e8dcc0');
    circle(ctx, -0.6, -1.6, 0.4, '#2a1a10');
    circle(ctx, 0.6, -1.6, 0.4, '#2a1a10');
    // pele de fera nas costas
    ctx.fillStyle = '#6b5a44';
    ctx.beginPath();
    ctx.moveTo(-8.5, -15);
    ctx.quadraticCurveTo(-4, -18.5, 1, -16);
    ctx.lineTo(-2, -13);
    for (let i = 0; i < 5; i++) ctx.lineTo(-3 - i * 1.3, -13.5 + (i % 2) * 1.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Cabeça
    const hx = 2 + a.strike * 2.5 - a.wind;
    const hy = -32 + breathe * 0.3;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(a.strike * 0.1 - a.wind * 0.08);
    // coque de cabelo
    ctx.fillStyle = '#1a1410';
    ctx.beginPath();
    ctx.moveTo(-2, -6.5);
    ctx.quadraticCurveTo(-4.5, -11 + Math.sin(t * 2) * 0.4, -7.5 + Math.sin(t * 2.4) * 0.8, -9);
    ctx.quadraticCurveTo(-4, -9, -0.5, -6.5);
    ctx.fill();
    rrect(ctx, -3.4, -9.2, 2, 1.6, 0.4, '#c9a13a');
    // orelhas
    ctx.fillStyle = skinD;
    ctx.beginPath();
    ctx.moveTo(-5, -2);
    ctx.lineTo(-9, -4.5);
    ctx.lineTo(-5.5, 1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#c9a13a';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.arc(-7, -1.5, 0.8, 0, TAU);
    ctx.arc(-6, -0.2, 0.7, 0, TAU);
    ctx.stroke();
    // crânio e mandíbula grande
    ctx.fillStyle = monsterGrad(ctx, skin, 0, -2, 8);
    ctx.beginPath();
    ctx.moveTo(-5.6, 1);
    ctx.quadraticCurveTo(-6.4, -7, 0.5, -7.2);
    ctx.quadraticCurveTo(6.8, -7, 6.4, -1);
    ctx.quadraticCurveTo(7.5, 4.5, 3, 5.8);
    ctx.lineTo(-2.5, 5.8);
    ctx.quadraticCurveTo(-5.8, 5, -5.6, 1);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,24,10,.55)';
    ctx.lineWidth = 0.6;
    ctx.stroke();
    // sobrancelha franzida
    ctx.fillStyle = skinD;
    ctx.beginPath();
    ctx.moveTo(-3.5, -3.6);
    ctx.lineTo(6.6, -3.2);
    ctx.lineTo(6.4, -1.8);
    ctx.lineTo(1.5, -2.2 + a.atk * 0.4);
    ctx.lineTo(-3.5, -2.4);
    ctx.closePath();
    ctx.fill();
    // olhos vermelhos
    for (const x of [0, 4.4]) {
      if (a.blink) { ctx.fillStyle = '#1a1410'; ctx.fillRect(x - 1, -1.4, 2, 0.4); continue; }
      ellipse(ctx, x, -1.2, 1.2, 0.9, '#ffe9c0');
      circle(ctx, x + 0.4, -1.1, 0.6, '#c81e1e');
      glow(ctx, x + 0.4, -1.1, 2.4, '#ff3a1a', 0.25 + a.atk * 0.5);
    }
    // nariz achatado e vapor
    ellipse(ctx, 4, 1.2, 1.8, 1.2, skinD);
    circle(ctx, 3.4, 1.6, 0.35, '#1a1410');
    circle(ctx, 4.8, 1.6, 0.35, '#1a1410');
    const puff = (t * 0.45) % 1;
    if (puff < 0.35) {
      const k = puff / 0.35;
      for (let i = 0; i < 2; i++) circle(ctx, 5.5 + k * 4 + i, 2.5 + k * 1.5 - i * 0.6, 0.6 + k * 1.6, `rgba(230,230,230,${0.35 * (1 - k)})`);
    }
    // boca e presas
    const mo = a.atk * 1.4;
    ctx.fillStyle = '#2a0e0e';
    ctx.beginPath();
    ctx.moveTo(-1.5, 3.5);
    ctx.quadraticCurveTo(2.5, 4.4 + mo, 6, 3.2);
    ctx.quadraticCurveTo(2.5, 3.8, -1.5, 3.5);
    ctx.fill();
    for (const x of [0, 4.6]) {
      ctx.fillStyle = '#f4ecd2';
      ctx.beginPath();
      ctx.moveTo(x - 0.7, 4.6 + mo * 0.3);
      ctx.quadraticCurveTo(x - 0.6, 1.4, x + 0.3, 0.9);
      ctx.lineTo(x + 0.7, 4.4 + mo * 0.3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Ombreira com espinhos
    const shx = 5.5 + a.strike * 1.5;
    const shy = -25.5;
    const pg = ctx.createLinearGradient(shx - 4, shy - 4, shx + 4, shy + 3);
    pg.addColorStop(0, '#d8dee4');
    pg.addColorStop(1, '#4a5058');

    // Braço do machado
    const swingA = 0.4 - step * 0.4 + a.wind * 2.8 - a.strike * 2.6;
    const arm = seg2(6, -24, -swingA, 6, -0.5 + a.wind * 0.4, 5.6);
    if (a.strike > 0.05) swingTrail(ctx, 6, -24, 20, -2.6, 1, '#fff2d0', a.strike * 0.85);
    limb(ctx, 6, -24, arm.kx, arm.ky, 4.2, skin);
    limb(ctx, arm.kx, arm.ky, arm.ex, arm.ey, 3.6, skin);
    rrect(ctx, arm.kx - 1.8, arm.ky + 0.5, 3.6, 3, 0.6, '#3d2618');
    // machado
    ctx.save();
    ctx.translate(arm.ex, arm.ey);
    ctx.rotate(-swingA + 0.5 + a.wind * 0.4 + Math.PI);
    ctx.fillStyle = woodGrad(ctx, 0.9);
    ctx.fillRect(-0.9, -3, 1.8, 17);
    ctx.fillStyle = '#2a1a10';
    for (const y of [-1.5, 0.5]) ctx.fillRect(-1, y, 2, 0.7);
    const ag = ctx.createLinearGradient(0, 8, 9, 14);
    ag.addColorStop(0, '#5a6068');
    ag.addColorStop(0.5, '#c3cad3');
    ag.addColorStop(1, '#f2f5f8');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.moveTo(0.8, 8.5);
    ctx.quadraticCurveTo(7, 6, 9.5, 9.5);
    ctx.quadraticCurveTo(10.5, 13, 9, 17);
    ctx.quadraticCurveTo(6, 14.5, 0.8, 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,34,40,.6)';
    ctx.lineWidth = 0.4;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.75)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(9.2, 9.8);
    ctx.quadraticCurveTo(10, 13, 8.8, 16.2);
    ctx.stroke();
    // espigão traseiro
    tri(ctx, -0.8, 9.5, -0.8, 13, -4.5, 11.5, '#6b737d');
    circle(ctx, 0, 11.3, 1.1, '#8a929c');
    ctx.restore();
    circle(ctx, arm.ex, arm.ey, 2.2, skin);

    // ombreira por cima do braço
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.ellipse(shx, shy, 4.2, 3.2, -0.2, Math.PI, TAU);
    ctx.lineTo(shx + 4, shy + 1.5);
    ctx.lineTo(shx - 4, shy + 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,20,24,.6)';
    ctx.lineWidth = 0.4;
    ctx.stroke();
    for (const [dx, h] of [[-2, 3.5], [0.8, 4.5], [3.2, 3]]) tri(ctx, shx + dx - 0.8, shy - 2.2, shx + dx + 0.8, shy - 2.2, shx + dx + 0.2, shy - 2.2 - h, '#9aa3ab');
    circle(ctx, shx - 2.5, shy, 0.45, '#2a2a2a');
    circle(ctx, shx + 2.5, shy, 0.45, '#2a2a2a');
    ctx.restore();
  },

  // -------------------------------------------------------------------
  // Vorgath: demônio que devora a luz, com a Chama presa no peito
  // -------------------------------------------------------------------
  boss(ctx, c, t, a) {
    const fl = -5 + Math.sin(t * 1.3) * 2.5;
    const pulse = Math.sin(t * 2) * 0.5 + 0.5;
    const rage = a.atk;

    // Círculo rúnico no chão
    ctx.save();
    ctx.scale(1, 0.32);
    ctx.rotate(t * 0.3);
    ctx.strokeStyle = rgba(c, 0.35 + pulse * 0.2 + rage * 0.3);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * TAU;
      ctx.save();
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(20.5, -1.5);
      ctx.lineTo(23.5, 0);
      ctx.lineTo(20.5, 1.5);
      if (i % 3 === 0) { ctx.moveTo(22, -2); ctx.lineTo(22, 2); }
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    for (let i = 0; i <= 5; i++) {
      const ang = (i * 2 * TAU) / 5 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(ang) * 20, Math.sin(ang) * 20);
      else ctx.lineTo(Math.cos(ang) * 20, Math.sin(ang) * 20);
    }
    ctx.stroke();
    ctx.restore();
    groundShadow(ctx, 18, 4.5, 0.45);

    // Luz sendo sugada para ele (espiral de faíscas douradas)
    motes(ctx, t * 0.7, 14, 51, (k, i, h) => {
      const r = 34 * (1 - k) + 4;
      const ang = h * TAU + k * 3.5;
      const x = Math.cos(ang) * r;
      const y = -26 + Math.sin(ang) * r * 0.55;
      circle(ctx, x, y, 0.4 + (1 - k) * 0.8, `rgba(255,214,120,${0.75 * Math.sin(k * Math.PI)})`);
    });

    // Aura
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const ag = ctx.createRadialGradient(0, -28, 3, 0, -28, 40);
    ag.addColorStop(0, rgba(c, 0.3 + pulse * 0.15 + rage * 0.35));
    ag.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = ag;
    ctx.fillRect(-42, -70, 84, 76);
    ctx.restore();

    ctx.translate(a.strike * 4, fl - a.wind * 3);

    // Asas esfarrapadas
    const wf = Math.sin(t * 1.6) * 0.5 + rage * 0.6;
    for (const m of [-1, 1]) {
      ctx.save();
      ctx.translate(m * 6, -40);
      ctx.scale(m, 1);
      ctx.rotate(-0.2 - wf * 0.35);
      const wg = ctx.createLinearGradient(0, 0, 30, 0);
      wg.addColorStop(0, '#2a1240');
      wg.addColorStop(1, 'rgba(30,10,50,.75)');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(12, -14);
      ctx.lineTo(30, -12);
      ctx.quadraticCurveTo(26, -4, 29, 4);
      ctx.quadraticCurveTo(23, 2, 22, 10);
      ctx.lineTo(20, 8);
      ctx.quadraticCurveTo(15, 7, 14, 15);
      ctx.quadraticCurveTo(9, 10, 3, 14);
      ctx.closePath();
      ctx.fill();
      // rasgos
      ctx.globalCompositeOperation = 'destination-out';
      circle(ctx, 22, -4, 1.6, '#000');
      circle(ctx, 15, 3, 1.1, '#000');
      circle(ctx, 25, -8, 0.9, '#000');
      ctx.globalCompositeOperation = 'source-over';
      // ossos e veias brilhantes
      ctx.strokeStyle = '#4a2a66';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(12, -14);
      for (const [x, y] of [[30, -12], [29, 4], [22, 10], [14, 15]]) { ctx.moveTo(12, -14); ctx.lineTo(x, y); }
      ctx.stroke();
      ctx.strokeStyle = rgba(c, 0.35 + pulse * 0.35);
      ctx.lineWidth = 0.4;
      ctx.beginPath();
      ctx.moveTo(12, -14);
      ctx.quadraticCurveTo(16, -4, 18, 6);
      ctx.moveTo(14, -12);
      ctx.quadraticCurveTo(22, -8, 26, -2);
      ctx.stroke();
      tri(ctx, 11, -14, 13.5, -14, 12, -18.5, '#d8c8b0'); // garra da asa
      ctx.restore();
    }

    // Manto de fumaça (parte de baixo flutuando)
    const rg = ctx.createLinearGradient(0, -34, 0, 4);
    rg.addColorStop(0, '#2c1544');
    rg.addColorStop(1, 'rgba(14,6,24,.2)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(-11, -32);
    ctx.lineTo(11, -32);
    ctx.quadraticCurveTo(16, -16, 17, 0);
    for (let i = 0; i <= 8; i++) ctx.lineTo(17 - i * 4.25, (i % 2 ? -5 : 2) + Math.sin(t * 3.5 + i * 1.3) * 2);
    ctx.quadraticCurveTo(-16, -16, -11, -32);
    ctx.closePath();
    ctx.fill();
    motes(ctx, t, 8, 61, (k, i, h) => {
      const x = (h - 0.5) * 30;
      circle(ctx, x + Math.sin(t + i) * 2, 2 - k * 10, 1.5 + k * 3, `rgba(30,12,50,${0.45 * (1 - k)})`);
    });
    // runas no manto
    ctx.fillStyle = rgba(c, 0.45 + pulse * 0.4);
    for (let i = 0; i < 4; i++) {
      const y = -24 + i * 6;
      ctx.fillRect(-9 + i * 1.2, y, 1, 2.2);
      ctx.fillRect(8 - i * 1.2, y + 1, 1, 2.2);
    }

    // Peitoral com a gaiola da Chama
    const chest = ctx.createLinearGradient(-9, -44, 9, -28);
    chest.addColorStop(0, '#4a3a5a');
    chest.addColorStop(1, '#170c24');
    ctx.fillStyle = chest;
    ctx.beginPath();
    ctx.moveTo(-10, -44);
    ctx.quadraticCurveTo(0, -47, 10, -44);
    ctx.lineTo(8, -30);
    ctx.quadraticCurveTo(0, -27, -8, -30);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7a6a8a';
    ctx.lineWidth = 0.5;
    ctx.stroke();
    // a Chama roubada
    const fy = -37;
    ellipse(ctx, 0, fy, 7.5, 6.5, '#1a0a06');
    glow(ctx, 0, fy, 13 + rage * 6, '#ff8a20', 0.38 + rage * 0.2);
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const w = 3.2 - i * 0.6;
      const hgt = 6 + i * 0.5 + Math.sin(t * 9 + i) * 0.8 + rage * 2;
      ctx.fillStyle = ['#ff6a1a', '#ff9a30', '#ffd060', '#fff4c0'][i];
      ctx.beginPath();
      ctx.moveTo(-w, fy + 3);
      ctx.quadraticCurveTo(-w - 0.5, fy - hgt * 0.4, Math.sin(t * 7 + i) * 0.8, fy + 3 - hgt);
      ctx.quadraticCurveTo(w + 0.5, fy - hgt * 0.4, w, fy + 3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // barras da gaiola (costelas)
    ctx.strokeStyle = '#2a1a36';
    ctx.lineWidth = 1.2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 2.2, -43);
      ctx.quadraticCurveTo(i * 3.2, -37, i * 2, -30.5);
      ctx.stroke();
    }
    ctx.strokeStyle = '#9a86b0';
    ctx.lineWidth = 0.35;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 2.2 - 0.3, -43);
      ctx.quadraticCurveTo(i * 3.2 - 0.3, -37, i * 2 - 0.3, -30.5);
      ctx.stroke();
    }

    // Braços com garras
    for (const m of [-1, 1]) {
      const front = m > 0;
      const raise = front ? a.wind * 12 - a.strike * 4 : a.wind * 6;
      const reach = front ? a.strike * 9 : a.strike * 2;
      const sx = m * 10;
      const sy = -42;
      const ex = m * 15 + reach;
      const ey = -27 - raise + Math.sin(t * 1.8 + m) * 1.5;
      const ac = front ? '#2a1440' : '#1c0c2c';
      limb(ctx, sx, sy, (sx + ex) / 2 + m * 3, (sy + ey) / 2 - 2, 4, ac, 'rgba(0,0,0,.5)');
      limb(ctx, (sx + ex) / 2 + m * 3, (sy + ey) / 2 - 2, ex, ey, 3.4, ac, 'rgba(0,0,0,.5)');
      circle(ctx, ex, ey, 2.6, front ? '#c9b0e8' : '#8a70a8');
      ctx.strokeStyle = '#efe4ff';
      ctx.lineWidth = 0.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = -1; i <= 1; i++) {
        ctx.moveTo(ex + i * 0.9, ey - 1);
        ctx.quadraticCurveTo(ex + i * 1.8 + m * 1.5, ey - 4, ex + i * 2.2 + m * 2.8, ey - 5.2 - Math.abs(i));
      }
      ctx.stroke();
      if (front && a.strike > 0.05) {
        for (let i = -1; i <= 1; i++) swingTrail(ctx, 6, -36 + i * 2.2, 17, -1.4, 0.7, '#d9a8ff', a.strike * 0.7);
      }
      // ombreira com chifre
      const og = ctx.createLinearGradient(sx - 4, sy - 6, sx + 4, sy + 2);
      og.addColorStop(0, '#6a5a7a');
      og.addColorStop(1, '#1c1028');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 5, 3.6, m * 0.3, Math.PI, TAU);
      ctx.lineTo(sx + 5, sy + 1.5);
      ctx.lineTo(sx - 5, sy + 1.5);
      ctx.closePath();
      ctx.fill();
      tri(ctx, sx - m * 1, sy - 3, sx + m * 2, sy - 3, sx + m * 4.5, sy - 9, '#d8c8b0');
    }

    // Orbes sombrias girando
    for (let i = 0; i < 3; i++) {
      const ang = t * 1.6 + (i * TAU) / 3;
      const ox = Math.cos(ang) * 22;
      const oy = -32 + Math.sin(ang) * 6;
      const behind = Math.sin(ang) < 0;
      ctx.globalAlpha = behind ? 0.55 : 1;
      glow(ctx, ox, oy, 6, c, 0.9);
      circle(ctx, ox, oy, 1.6, '#1a0828');
      circle(ctx, ox - 0.4, oy - 0.4, 0.5, '#e8d0ff');
      ctx.globalAlpha = 1;
    }

    // Cabeça: crânio com elmo, coroa e chifres
    const hx = a.strike * 2;
    const hy = -52 + Math.sin(t * 1.1) * 0.6;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(Math.sin(t * 0.7) * 0.05 + a.strike * 0.08);
    for (const m of [-1, 1]) {
      const g = ctx.createLinearGradient(m * 4, -2, m * 16, -16);
      g.addColorStop(0, '#5a4a3a');
      g.addColorStop(1, '#f0e4c8');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(m * 4, -4);
      ctx.bezierCurveTo(m * 13, -4, m * 18, -10, m * 14, -19);
      ctx.bezierCurveTo(m * 14, -12, m * 10, -7.5, m * 5, -1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(60,40,30,.5)';
      ctx.lineWidth = 0.4;
      ctx.beginPath();
      for (let i = 1; i < 5; i++) {
        const k = i / 5;
        const x = m * lerp(5, 15, k);
        const y = lerp(-3, -15, k * k);
        ctx.moveTo(x - m * 1, y + 1.2);
        ctx.lineTo(x + m * 1.2, y - 1);
      }
      ctx.stroke();
    }
    // capuz
    ctx.fillStyle = '#1d0e2e';
    ctx.beginPath();
    ctx.moveTo(-8, 6);
    ctx.quadraticCurveTo(-10, -10, 0, -10);
    ctx.quadraticCurveTo(10, -10, 8, 6);
    ctx.quadraticCurveTo(0, 3, -8, 6);
    ctx.fill();
    // coroa de espinhos
    for (let i = -2; i <= 2; i++) tri(ctx, i * 2.6 - 1, -8.6, i * 2.6 + 1, -8.6, i * 2.6, -12.5 - (i === 0 ? 2 : 0) + Math.abs(i) * 0.6, '#3a2a4a');
    // rosto de caveira
    const sk = ctx.createRadialGradient(-1, -3, 0.5, 0, -1, 7);
    sk.addColorStop(0, '#d8cfe0');
    sk.addColorStop(1, '#6a5a7a');
    ctx.fillStyle = sk;
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.quadraticCurveTo(-5.5, -7, 0, -7);
    ctx.quadraticCurveTo(5.5, -7, 5, 0);
    ctx.quadraticCurveTo(4, 4.5, 0, 5);
    ctx.quadraticCurveTo(-4, 4.5, -5, 0);
    ctx.fill();
    // olhos dourados em chamas
    const eo = a.blink ? 0.3 : 1.5 + rage * 0.8;
    for (const x of [-2.2, 2.2]) {
      ellipse(ctx, x, -2, 1.9, 1.9, '#07030c');
      glow(ctx, x, -2, 7 + rage * 5, '#ffd23f', 0.8);
      ctx.fillStyle = '#ffe680';
      ctx.beginPath();
      ctx.ellipse(x, -2, 1.1, eo, 0, 0, TAU);
      ctx.fill();
      // chama escapando do olho
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,200,80,.5)';
      ctx.beginPath();
      ctx.moveTo(x - 0.8, -2.5);
      ctx.quadraticCurveTo(x + Math.sin(t * 8 + x) * 1.2, -6, x + 1 + Math.sin(t * 6 + x), -7.5 - rage * 2);
      ctx.quadraticCurveTo(x + 1, -4, x + 0.8, -2.5);
      ctx.fill();
      ctx.restore();
    }
    // boca com brilho
    const mo = 0.6 + rage * 2.2 + Math.sin(t * 2) * 0.2;
    ellipse(ctx, 0, 2.4, 2.6, mo, '#07030c');
    glow(ctx, 0, 2.4, 3 + mo * 2, '#ff9a30', 0.3 + rage * 0.5);
    ctx.fillStyle = '#e8dcc8';
    for (let i = 0; i < 4; i++) {
      tri(ctx, -2 + i * 1.3, 2.4 - mo, -1.2 + i * 1.3, 2.4 - mo, -1.6 + i * 1.3, 2.4 - mo + 1.1, '#e8dcc8');
      tri(ctx, -2 + i * 1.3, 2.4 + mo, -1.2 + i * 1.3, 2.4 + mo, -1.6 + i * 1.3, 2.4 + mo - 1.1, '#e8dcc8');
    }
    ctx.restore();

    // Onda de choque ao atacar
    if (a.strike > 0.05) {
      ctx.strokeStyle = rgba(c, a.strike * 0.7);
      ctx.lineWidth = 1.5 * a.strike;
      ctx.beginPath();
      ctx.ellipse(0, -30, 10 + (1 - a.strike) * 25, (10 + (1 - a.strike) * 25) * 0.7, 0, 0, TAU);
      ctx.stroke();
    }
  },
};

// =====================================================================
// Baú e gato
// =====================================================================
function drawChest(ctx, cx, by, t = performance.now() / 1000) {
  ctx.save();
  ctx.translate(cx, by);
  // luz dourada escapando
  glow(ctx, 0, -12, 18, '#ffcf5a', 0.12 + Math.sin(t * 2) * 0.05);
  groundShadow(ctx, 14, 3.6, 0.38);
  // caixa
  const g = ctx.createLinearGradient(0, -14, 0, 0);
  g.addColorStop(0, '#8a5424');
  g.addColorStop(1, '#5a3412');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-11.5, -13.5);
  ctx.lineTo(11.5, -13.5);
  ctx.lineTo(11, -0.5);
  ctx.lineTo(-11, -0.5);
  ctx.closePath();
  ctx.fill();
  // tábuas e veios
  ctx.strokeStyle = 'rgba(30,14,4,.45)';
  ctx.lineWidth = 0.45;
  ctx.beginPath();
  for (const y of [-9.5, -5]) { ctx.moveTo(-11, y); ctx.lineTo(11, y); }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,170,.12)';
  ctx.beginPath();
  for (let i = 0; i < 6; i++) { ctx.moveTo(-10 + i * 3.5, -12.5 + (i % 3)); ctx.quadraticCurveTo(-8.5 + i * 3.5, -11 + (i % 2), -7 + i * 3.5, -12.2 + (i % 3)); }
  ctx.stroke();
  // tampa arqueada
  const lg = ctx.createLinearGradient(0, -22, 0, -13);
  lg.addColorStop(0, '#c07a36');
  lg.addColorStop(1, '#7a4a1e');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.moveTo(-12.5, -13);
  ctx.quadraticCurveTo(-12.5, -22, 0, -22);
  ctx.quadraticCurveTo(12.5, -22, 12.5, -13);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,14,4,.5)';
  ctx.lineWidth = 0.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,230,190,.25)';
  ctx.beginPath();
  ctx.moveTo(-10, -18);
  ctx.quadraticCurveTo(0, -21.5, 10, -18);
  ctx.stroke();
  // fresta de luz entre tampa e caixa
  ctx.fillStyle = `rgba(255,220,120,${0.55 + Math.sin(t * 3) * 0.2})`;
  ctx.fillRect(-11, -13.8, 22, 0.7);
  // faixas de ferro com rebites
  const iron = ctx.createLinearGradient(0, -22, 0, 0);
  iron.addColorStop(0, '#f0d27a');
  iron.addColorStop(1, '#9a7420');
  ctx.fillStyle = iron;
  ctx.fillRect(-12.5, -14.4, 25, 1.8);
  for (const x of [-9.5, 7.5]) {
    ctx.fillRect(x, -21.2, 2, 20.8);
    for (const y of [-19, -11, -4]) circle(ctx, x + 1, y, 0.45, '#5a4010');
  }
  // fechadura
  rrect(ctx, -2.8, -16.5, 5.6, 6.5, 1.2, '#f2c94c');
  ctx.strokeStyle = '#8a6418';
  ctx.lineWidth = 0.4;
  ctx.strokeRect(-2.8, -16.5, 5.6, 6.5);
  circle(ctx, 0, -14, 0.9, '#3a2408');
  ctx.fillStyle = '#3a2408';
  ctx.fillRect(-0.35, -14, 0.7, 2);
  // brilhos
  motes(ctx, t * 0.5, 4, 71, (k, i, h) => {
    const x = (h - 0.5) * 22;
    const y = -14 - k * 14;
    const al = Math.sin(k * Math.PI);
    ctx.fillStyle = `rgba(255,236,160,${al * 0.9})`;
    ctx.fillRect(x - 0.25, y - 1.2 * al, 0.5, 2.4 * al);
    ctx.fillRect(x - 1.2 * al, y - 0.25, 2.4 * al, 0.5);
  });
  ctx.restore();
}

function drawCat(ctx, cx, by, t) {
  ctx.save();
  ctx.translate(cx, by);
  groundShadow(ctx, 10, 3, 0.32);
  const c = '#e8913a';
  const cd = '#c06a22';
  const breathe = Math.sin(t * 2.6) * 0.45;
  // rabo balançando
  const sw = Math.sin(t * 2.2) * 3;
  ctx.lineCap = 'round';
  ctx.strokeStyle = cd;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-7, -5);
  ctx.bezierCurveTo(-14, -5, -13 + sw * 0.3, -13, -9 + sw, -18);
  ctx.stroke();
  ctx.strokeStyle = c;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.strokeStyle = cd;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([1.2, 1.6]);
  ctx.stroke();
  ctx.setLineDash([]);
  circle(ctx, -9 + sw, -18, 1.3, '#f6efe0');
  // corpo deitado
  ctx.fillStyle = monsterGrad(ctx, c, 0, -6, 9);
  ctx.beginPath();
  ctx.ellipse(-0.5, -5.5 - breathe * 0.5, 8.5, 5 + breathe, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(80,30,6,.4)';
  ctx.lineWidth = 0.5;
  ctx.stroke();
  // listras
  ctx.strokeStyle = cd;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const x of [-5, -2, 1]) { ctx.moveTo(x, -10 - breathe); ctx.quadraticCurveTo(x + 1, -7, x - 0.3, -4.5); }
  ctx.stroke();
  // patinhas brancas
  ellipse(ctx, 3, -0.9, 2, 1.1, '#f6efe0');
  ellipse(ctx, 6.5, -0.9, 2, 1.1, '#f6efe0');
  // cabeça com inclinação ocasional
  const tilt = Math.sin(t * 0.6) > 0.7 ? Math.sin(t * 3) * 0.12 : 0;
  ctx.save();
  ctx.translate(6.5, -11.5);
  ctx.rotate(tilt);
  const tw = Math.sin(t * 5) > 0.93 ? 1.4 : 0;
  for (const [x1, x2, x3, tip] of [[-4, -2.6 - tw, 0, -5.8], [0.4, 3 + tw, 4.4, -5.8]]) {
    tri(ctx, x1, -2.4, x2, tip - 0.4, x3, -3.4, c);
    tri(ctx, x1 + 0.9, -2.8, x2, tip + 1.2, x3 - 0.9, -3.4, '#f2b0b8');
  }
  ctx.fillStyle = monsterGrad(ctx, c, 0, 0, 5.5);
  ctx.beginPath();
  ctx.ellipse(0.2, 0, 5.2, 4.5, 0, 0, TAU);
  ctx.fill();
  ellipse(ctx, 0.6, 2, 2.6, 1.8, '#f6efe0');
  ctx.strokeStyle = cd;
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  for (const x of [-1, 0.4, 1.8]) { ctx.moveTo(x, -4.2); ctx.lineTo(x - 0.1, -2.6); }
  ctx.stroke();
  const bl = t % 4 < 0.15 || (t % 4 > 0.3 && t % 4 < 0.42);
  for (const x of [-1.9, 2.3]) {
    if (bl) {
      ctx.strokeStyle = '#2a1a10';
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.arc(x, -0.6, 1, 0.2, Math.PI - 0.2);
      ctx.stroke();
    } else {
      ellipse(ctx, x, -0.6, 1.1, 1.5, '#7ac24a');
      ctx.fillStyle = '#1a1420';
      ctx.fillRect(x - 0.22, -1.8, 0.45, 2.4);
      circle(ctx, x - 0.4, -1.2, 0.3, '#ffffff');
    }
  }
  tri(ctx, 0.1, 1.3, 1.1, 1.3, 0.6, 2, '#e88a9a');
  ctx.strokeStyle = 'rgba(255,255,255,.7)';
  ctx.lineWidth = 0.3;
  ctx.beginPath();
  for (const d of [-0.6, 0.4]) {
    ctx.moveTo(2.4, 2 + d); ctx.lineTo(6.5, 1.6 + d * 1.6);
    ctx.moveTo(-1.2, 2 + d); ctx.lineTo(-5, 1.6 + d * 1.6);
  }
  ctx.stroke();
  ctx.restore();
  // "zzz" quando está de olhos fechados por mais tempo
  if (Math.sin(t * 0.25) > 0.6) {
    ctx.fillStyle = 'rgba(255,255,255,.7)';
    ctx.font = '5px VT323, monospace';
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.5 + i / 3) % 1;
      ctx.globalAlpha = Math.sin(k * Math.PI) * 0.8;
      ctx.fillText('z', 10 + k * 5, -16 - k * 8);
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
