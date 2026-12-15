'use strict';

// =====================================================================
// Painel do personagem: equipamento, mochila e algibeira.
// openCharPanel() devolve uma Promise que resolve quando o painel fecha.
// - Clique: seleciona e mostra os detalhes
// - Duplo clique / Enter: ação principal (equipar, tirar, usar)
// - Arrastar e soltar: move entre casas (soltar no boneco = equipar)
// - "Mover": escolhe o destino com clique ou teclado
// =====================================================================
const CP = {
  el: null,
  sel: null, // { area, key }
  moving: null, // origem quando está no modo "Mover"
  confirm: null, // ação que pede confirmação (descartar)
  drag: null,
  raf: 0,
  resolve: null,
  prevScene: null,
  dir: 0,
  attackT: -9,
  flash: {},
  msgTimer: 0,
};

const STAT_ROWS = [
  ['hp', 'Vida'], ['mp', 'Mana'], ['atk', 'Ataque'], ['def', 'Defesa'],
  ['mag', 'Magia'], ['spd', 'Agilidade'], ['ac', 'CA'], ['hit', 'Acerto'], ['crit', 'Crítico'],
];
const STAT_LABEL = { atk: 'ataque', def: 'defesa', mag: 'magia', spd: 'agilidade' };

// Item de exemplo para o desenho "apagado" das casas vazias
const SLOT_GHOST = {
  cabeca: 'elmo', capa: 'capaVermelha', armadura: 'gibao', luvas: 'luvasCouro', botas: 'botasCouro',
  amuleto: 'simbolo', anel1: 'anelForca', anel2: 'anelForca', mochila: 'mochila', algibeira: 'algibeira',
  arma: 'espadaGasta', secundaria: 'broquel', distancia: 'arcoCurto',
};

// ---------------------------------------------------------------------
// Ícones desenhados por código (guardados como imagem)
// ---------------------------------------------------------------------
const ICON_CACHE = {};
const ICON_SIZE = 64;

function itemIcon(id) {
  if (ICON_CACHE[id]) return ICON_CACHE[id];
  const c = document.createElement('canvas');
  c.width = c.height = ICON_SIZE;
  const g = c.getContext('2d');
  g.lineJoin = 'round';
  g.lineCap = 'round';
  try {
    drawItemIcon(g, id, ICON_SIZE);
  } catch (e) {
    circle(g, ICON_SIZE / 2, ICON_SIZE / 2, ICON_SIZE / 4, '#888');
  }
  ICON_CACHE[id] = c.toDataURL();
  return ICON_CACHE[id];
}

// Comprimento (de ponta a ponta, no eixo +y) das armas de drawWeaponShape
const WEAPON_SPAN = {
  dagger: [-3.7, 11], sword: [-3.7, 19], axe: [-2.5, 14], greataxe: [-2.5, 26],
  mace: [-2.6, 16.6], hammer: [-2.6, 14], staff: [-23.5, 13],
};

function drawItemIcon(g, id, S) {
  g.save();
  g.translate(S / 2, S / 2);
  if (ITEMS[id]) drawConsumableIcon(g, id, S);
  else {
    const d = EQUIPS[id];
    const v = d.vis || {};
    if (v.w) drawGearWeaponIcon(g, v, S);
    else drawGearIcon(g, d.slot, v, S);
  }
  g.restore();
}

function drawGearWeaponIcon(g, v, S) {
  const w = v.w;
  if (WEAPON_SPAN[w]) {
    const [a, b] = WEAPON_SPAN[w];
    const k = (S * 1.12) / (b - a);
    g.scale(k, k);
    g.rotate((-3 * Math.PI) / 4); // ponta para cima e para a direita
    g.translate(0, -(a + b) / 2);
    drawWeaponShape(g, v, 0);
  } else if (w === 'bow') {
    const L = v.long ? 15 : 12;
    const k = (S * 1.1) / (L * 2 + 2);
    g.scale(k, k);
    g.rotate(Math.PI / 4);
    g.translate(-2, 0);
    drawBowShape(g, v, 0);
  } else if (w === 'shield') {
    const k = S / 19;
    g.scale(k, k);
    drawShield(g, v);
  } else if (w === 'lute') {
    const k = S / 25;
    g.scale(k, k);
    g.rotate(Math.PI / 5);
    g.translate(0, 1.5);
    drawLuteShape(g);
  } else if (w === 'tome') {
    const k = S / 8.5;
    g.scale(k, k);
    drawTomeShape(g);
  } else if (w === 'orb') {
    const r = S * 0.26;
    const gl = g.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.7);
    gl.addColorStop(0, 'rgba(255,190,110,.75)');
    gl.addColorStop(1, 'rgba(255,120,40,0)');
    g.fillStyle = gl;
    g.fillRect(-S / 2, -S / 2, S, S);
    const og = g.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
    og.addColorStop(0, '#fff3c4');
    og.addColorStop(0.45, '#ffb347');
    og.addColorStop(1, '#c4441a');
    g.fillStyle = og;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();
  }
}

// Desenhos em uma grade de 32x32 centrada em (0,0)
function drawGearIcon(g, slot, v, S) {
  const k = S / 32;
  g.scale(k, k);
  g.lineWidth = 1;
  g.strokeStyle = 'rgba(0,0,0,.45)';
  const outline = () => g.stroke();
  const shape = (pts, fill) => {
    g.fillStyle = fill;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
    outline();
  };

  if (slot === 'armadura') {
    const a = v.a;
    const base = { cloth: '#8a7a68', robe: '#3b4a8f', hide: '#8a6a4a', leather: v.color || '#7a4a26', chain: '#9aa3ab', plate: '#c3cad3' }[a] || '#8a7a68';
    let fill = base;
    if (a === 'plate' || a === 'chain') {
      const gr = g.createLinearGradient(-10, -10, 10, 12);
      gr.addColorStop(0, '#eef2f6');
      gr.addColorStop(1, a === 'plate' ? '#7c8590' : '#6b737d');
      fill = gr;
    }
    const long = a === 'robe';
    shape([[-6, -12], [-12, -9], [-14, 0], [-10, 1], [-9, -3], [-9, long ? 13 : 9], [9, long ? 13 : 9], [9, -3], [10, 1], [14, 0], [12, -9], [6, -12], [3, -9], [-3, -9]], fill);
    if (a === 'robe') {
      g.fillStyle = v.trim || '#c9a13a';
      g.fillRect(-1, -9, 2, 22);
      g.fillRect(-9, 11.5, 18, 1.5);
    } else if (a === 'chain') {
      g.strokeStyle = 'rgba(60,66,74,.55)';
      g.lineWidth = 0.6;
      for (let y = -6; y < 9; y += 2.2) for (let x = -8; x < 9; x += 2.2) { g.beginPath(); g.arc(x + ((y * 10) % 2), y, 0.8, 0, Math.PI * 2); g.stroke(); }
    } else if (a === 'plate') {
      g.strokeStyle = 'rgba(60,66,74,.6)';
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(0, -9); g.lineTo(0, 9);
      g.moveTo(-9, 2); g.quadraticCurveTo(0, 5, 9, 2);
      g.stroke();
      circle(g, -11.5, -6, 2.6, '#aab3bd');
      circle(g, 11.5, -6, 2.6, '#aab3bd');
    } else if (a === 'leather') {
      g.fillStyle = 'rgba(0,0,0,.25)';
      g.fillRect(-9, 3, 18, 2);
      if (v.studs) for (let y = -5; y < 9; y += 4) for (let x = -6; x <= 6; x += 4) circle(g, x, y, 0.8, '#e0d2a8');
    } else if (a === 'hide') {
      g.fillStyle = '#d8c7a6';
      for (let x = -12; x <= 10; x += 3.5) tri(g, x, -8.5, x + 3.5, -8.5, x + 1.7, -5.5, '#d8c7a6');
    } else {
      g.fillStyle = '#4a3020';
      g.fillRect(-9, 4, 18, 2);
      circle(g, 0, 5, 1.3, '#c9a13a');
    }
  } else if (slot === 'cabeca') {
    const h = v.h;
    if (h === 'helmet') {
      const gr = g.createLinearGradient(-10, -10, 10, 8);
      gr.addColorStop(0, shadeColor(v.color, 1.35));
      gr.addColorStop(1, shadeColor(v.color, 0.65));
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(-11, 8);
      g.lineTo(-11, -1);
      g.quadraticCurveTo(-11, -13, 0, -13);
      g.quadraticCurveTo(11, -13, 11, -1);
      g.lineTo(11, 8);
      g.lineTo(5, 8);
      g.lineTo(5, 0);
      g.lineTo(-5, 0);
      g.lineTo(-5, 8);
      g.closePath();
      g.fill();
      outline();
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.fillRect(-1, -12, 2, 12);
      if (v.plume) {
        g.fillStyle = v.plume;
        g.beginPath();
        g.moveTo(0, -13);
        g.quadraticCurveTo(10, -20, 14, -9);
        g.quadraticCurveTo(8, -14, 0, -11);
        g.fill();
      }
    } else if (h === 'hood') {
      shape([[0, -14], [11, -2], [12, 12], [-12, 12], [-11, -2]], v.color);
      ellipse(g, 0, 2, 6.5, 7.5, '#14101c');
    } else if (h === 'hat') {
      ellipse(g, 0, 8, 14, 4, shadeColor(v.color, 0.8));
      shape([[-8, 7], [8, 7], [3, -6], [6, -14], [-1, -7]], v.color);
      g.fillStyle = '#ffe680';
      g.font = '7px serif';
      g.textAlign = 'center';
      g.fillText('★', 0, 4);
    } else if (h === 'leaves') {
      g.strokeStyle = '#5a3a1e';
      g.lineWidth = 1.6;
      g.beginPath();
      g.ellipse(0, 2, 11, 5, 0, 0, Math.PI * 2);
      g.stroke();
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        g.save();
        g.translate(Math.cos(a) * 11, 2 + Math.sin(a) * 5);
        g.rotate(a + Math.PI / 2);
        ellipse(g, 0, 0, 2, 4, i % 2 ? '#5fae3a' : '#7fd05a');
        g.restore();
      }
    } else if (h === 'band') {
      rrect(g, -13, -3, 26, 6, 2, v.color);
      g.fillStyle = shadeColor(v.color, 0.75);
      g.beginPath();
      g.moveTo(10, 0); g.lineTo(15, 12); g.lineTo(12, 12); g.lineTo(8, 2);
      g.moveTo(8, 1); g.lineTo(10, 13); g.lineTo(7, 13); g.lineTo(6, 2);
      g.fill();
    }
  } else if (slot === 'capa') {
    const gr = g.createLinearGradient(-12, 0, 12, 0);
    gr.addColorStop(0, shadeColor(v.color, 0.7));
    gr.addColorStop(0.5, shadeColor(v.color, 1.2));
    gr.addColorStop(1, shadeColor(v.color, 0.7));
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(-6, -12);
    g.lineTo(6, -12);
    g.quadraticCurveTo(10, 2, 13, 13);
    g.quadraticCurveTo(6, 10, 2, 14);
    g.quadraticCurveTo(-3, 10, -7, 14);
    g.quadraticCurveTo(-10, 11, -13, 13);
    g.quadraticCurveTo(-10, 2, -6, -12);
    g.fill();
    outline();
    rrect(g, -8, -14, 16, 4, 2, shadeColor(v.color, 0.6));
    circle(g, 0, -12, 1.8, '#c9a13a');
  } else if (slot === 'luvas') {
    const fill = v.metal ? '#aab3bd' : v.color;
    shape([[-7, 13], [-7, 1], [-11, -3], [-9, -6], [-5, -2], [-5, -12], [-2, -13], [-1, -4], [0, -14], [3, -14], [3, -4], [5, -12], [8, -11], [7, 1], [7, 13]], fill);
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.fillRect(-7, 8, 14, 2.5);
    if (v.metal) { g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(-4, -6, 1.2, 6); g.fillRect(1, -9, 1.2, 6); }
  } else if (slot === 'botas') {
    const top = v.tall ? -13 : -5;
    shape([[-8, top], [2, top], [2, 6], [12, 7], [13, 12], [-8, 12]], v.color);
    g.fillStyle = 'rgba(0,0,0,.4)';
    g.fillRect(-8, 10, 21, 2);
    g.fillStyle = shadeColor(v.color, 1.3);
    g.fillRect(-8, top, 10, 2);
    if (v.glow) {
      g.strokeStyle = v.glow;
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(-10, -2); g.lineTo(-15, -6);
      g.moveTo(-10, 3); g.lineTo(-16, 2);
      g.moveTo(-10, 8); g.lineTo(-15, 10);
      g.stroke();
    }
  } else if (slot === 'amuleto') {
    g.strokeStyle = '#c9a13a';
    g.lineWidth = 1;
    g.setLineDash([1.5, 1]);
    g.beginPath();
    g.moveTo(-10, -13);
    g.quadraticCurveTo(-10, 4, 0, 4);
    g.quadraticCurveTo(10, 4, 10, -13);
    g.stroke();
    g.setLineDash([]);
    if (v.holy) {
      g.fillStyle = v.gem;
      g.fillRect(-1.5, 3, 3, 12);
      g.fillRect(-5, 6.5, 10, 3);
    } else {
      circle(g, 0, 8, 6, '#c9a13a');
      const gr = g.createRadialGradient(-1.5, 6.5, 0.5, 0, 8, 4.5);
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.4, v.gem);
      gr.addColorStop(1, shadeColor(v.gem, 0.55));
      g.fillStyle = gr;
      g.beginPath();
      g.arc(0, 8, 4.4, 0, Math.PI * 2);
      g.fill();
    }
  } else if (slot === 'anel') {
    g.strokeStyle = '#d9b44a';
    g.lineWidth = 3.2;
    g.beginPath();
    g.ellipse(0, 4, 9, 8, 0, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = '#8a6a1e';
    g.lineWidth = 0.8;
    g.beginPath();
    g.ellipse(0, 4, 10.6, 9.6, 0, Math.PI * 0.1, Math.PI * 0.9);
    g.stroke();
    tri(g, -5, -4, 5, -4, 0, -13, shadeColor(v.gem, 1.25));
    shape([[-5, -4], [5, -4], [3, -8], [-3, -8]], v.gem);
    circle(g, -1.2, -6.5, 1, 'rgba(255,255,255,.8)');
  } else if (slot === 'mochila') {
    const big = v.size || 0;
    rrect(g, -10 - big, -10, 20 + big * 2, 23, 4, v.color);
    outline();
    rrect(g, -10 - big, -10, 20 + big * 2, 10, [4, 4, 2, 2], shadeColor(v.color, 0.75));
    rrect(g, -3, -2, 6, 3, 1, '#c9a13a');
    g.strokeStyle = shadeColor(v.color, 0.6);
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(0, -11, 4, Math.PI, 0);
    g.stroke();
    if (big >= 1) rrect(g, -6, 4, 12, 7, 2, shadeColor(v.color, 0.85));
    if (v.roll) {
      rrect(g, -13 - big, -16, 26 + big * 2, 6, 3, v.roll);
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.fillRect(-6, -16, 1.5, 6);
      g.fillRect(5, -16, 1.5, 6);
    }
  } else if (slot === 'algibeira') {
    const one = (x, s) => {
      g.fillStyle = v.color;
      g.beginPath();
      g.moveTo(x - 7 * s, -4);
      g.lineTo(x + 7 * s, -4);
      g.quadraticCurveTo(x + 9 * s, 10, x, 12);
      g.quadraticCurveTo(x - 9 * s, 10, x - 7 * s, -4);
      g.fill();
      outline();
      rrect(g, x - 7.5 * s, -8, 15 * s, 6, 2, shadeColor(v.color, 0.7));
      circle(g, x, -2, 1.4, '#c9a13a');
    };
    if (v.double) { one(-6, 0.75); one(6, 0.75); } else one(0, 1);
    g.strokeStyle = '#4a2a14';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(-15, -6);
    g.lineTo(15, -6);
    g.stroke();
  }
}

function drawConsumableIcon(g, id, S) {
  const k = S / 32;
  g.scale(k, k);
  if (id === 'corda') {
    g.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      g.strokeStyle = '#6b4a24';
      g.lineWidth = 4.2;
      g.beginPath();
      g.ellipse(0, -2 + i * 3.2, 10 - i * 0.6, 5.2, 0, 0, TAU);
      g.stroke();
      g.strokeStyle = '#c8a066';
      g.lineWidth = 2.6;
      g.stroke();
      g.strokeStyle = 'rgba(90,60,25,.6)';
      g.lineWidth = 0.6;
      g.setLineDash([1.2, 1.4]);
      g.stroke();
      g.setLineDash([]);
    }
    g.strokeStyle = '#c8a066';
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(8, 6);
    g.quadraticCurveTo(12, 12, 9, 15);
    g.stroke();
    return;
  }
  if (id === 'bomba') {
    const gr = g.createRadialGradient(-3, -1, 1, 0, 3, 11);
    gr.addColorStop(0, '#6a6a7a');
    gr.addColorStop(1, '#14141c');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(0, 3, 10, 0, Math.PI * 2);
    g.fill();
    rrect(g, -3, -9, 6, 4, 1, '#3a3a46');
    g.strokeStyle = '#a07a4a';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(0, -9);
    g.quadraticCurveTo(3, -14, 7, -12);
    g.stroke();
    circle(g, 7.5, -12.5, 2.4, '#ffcf5a');
    circle(g, 7.5, -12.5, 1.2, '#ffffff');
    return;
  }
  const color = { pocao: '#e5484d', eter: '#3e8ef7', elixir: '#c77dff' }[id] || '#5fd068';
  // Frasco
  g.fillStyle = 'rgba(220,235,255,.25)';
  g.beginPath();
  g.moveTo(-3, -11);
  g.lineTo(3, -11);
  g.lineTo(3, -5);
  g.quadraticCurveTo(11, -1, 11, 6);
  g.quadraticCurveTo(11, 14, 0, 14);
  g.quadraticCurveTo(-11, 14, -11, 6);
  g.quadraticCurveTo(-11, -1, -3, -5);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(230,240,255,.8)';
  g.lineWidth = 1;
  g.stroke();
  // Líquido
  g.save();
  g.clip();
  const gr = g.createLinearGradient(0, -2, 0, 14);
  gr.addColorStop(0, shadeColor(color, 1.3));
  gr.addColorStop(1, shadeColor(color, 0.6));
  g.fillStyle = gr;
  g.fillRect(-12, 0, 24, 15);
  g.restore();
  circle(g, -5, 3, 1.8, 'rgba(255,255,255,.55)');
  rrect(g, -4, -14, 8, 4, 1, '#8a5a2e');
  if (id === 'elixir') {
    g.fillStyle = '#ffe680';
    g.font = '7px serif';
    g.textAlign = 'center';
    g.fillText('✦', 0, 10);
  }
}

// ---------------------------------------------------------------------
// Estrutura
// ---------------------------------------------------------------------
function buildCharPanel() {
  const el = document.createElement('div');
  el.id = 'charpanel';
  el.hidden = true;
  el.innerHTML = `
    <div class="cp-head">
      <div class="cp-title"><h2 id="cp-name"></h2><span id="cp-sub"></span></div>
      <div class="cp-tabs" id="cp-tabs">
        <button type="button" data-tab="equip" title="Tecla 1">Equipamento</button>
        <button type="button" data-tab="pericias" title="Tecla 2">Perícias<b class="cp-badge"></b></button>
        <button type="button" data-tab="talentos" title="Tecla 3">Talentos<b class="cp-badge"></b></button>
      </div>
      <div class="cp-gold"><span class="coin"></span><span id="cp-gold"></span></div>
      <button type="button" id="cp-close" title="Fechar (Esc)">✕</button>
    </div>
    <div class="cp-body">
      <div class="cp-left">
        <canvas id="cp-preview" width="180" height="200" title="Solte um equipamento aqui para vestir"></canvas>
        <div id="cp-stats" class="cp-stats"></div>
      </div>
      <div id="cp-prog" class="cp-prog" hidden></div>
      <div class="cp-right" id="cp-equip-view">
        <div class="cp-sec-h"><span>Equipamento</span><small id="cp-eq-note"></small></div>
        <div id="cp-equip" class="cp-grid equip"></div>
        <div class="cp-sec-h"><span>Algibeira</span><small>uso rápido: ação bônus em combate</small></div>
        <div id="cp-pouch" class="cp-grid bag"></div>
        <div class="cp-sec-h"><span>Mochila</span><small id="cp-bag-count"></small></div>
        <div id="cp-bag" class="cp-grid bag"></div>
      </div>
    </div>
    <div class="cp-detail">
      <img id="cp-d-icon" alt="">
      <div class="cp-d-text">
        <div id="cp-d-name"></div>
        <div id="cp-d-info"></div>
        <div id="cp-msg"></div>
      </div>
      <div id="cp-actions" class="cp-actions"></div>
    </div>
    <div id="cp-toast"></div>`;
  document.getElementById('game').appendChild(el);
  CP.el = el;

  el.querySelector('#cp-close').addEventListener('click', closeCharPanel);
  el.querySelector('#cp-tabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]');
    if (b) setPanelTab(b.dataset.tab);
  });
  el.querySelector('#cp-prog').addEventListener('click', (e) => {
    progressionClick(e, () => {
      CP.flash = {};
      renderCharPanel();
      updateHud();
      CP.bounce = performance.now() / 1000;
    }, panelToast);
  });
  const prev = el.querySelector('#cp-preview');
  prev.addEventListener('click', () => {
    CP.attackT = performance.now() / 1000;
    CP.dir = (CP.dir + 1) % 4;
  });
  el.addEventListener('pointerdown', onPanelPointerDown);
  el.addEventListener('dblclick', (e) => {
    const cell = e.target.closest('.cp-cell');
    if (cell) primaryAction(cellLoc(cell));
  });
}

function openCharPanel(tab = 'equip') {
  if (!CP.el) buildCharPanel();
  migratePlayer(G.player);
  ensureProgress(G.player);
  CP.tab = tab;
  CP.prevScene = G.scene;
  G.scene = 'panel';
  G.held = [];
  G.moving = false;
  CP.sel = { area: 'equip', key: 'arma' };
  CP.moving = null;
  CP.confirm = null;
  CP.el.hidden = false;
  renderCharPanel();
  startPanelPreview();
  return new Promise((res) => { CP.resolve = res; });
}

function closeCharPanel() {
  if (!CP.el || CP.el.hidden) return;
  endDrag();
  CP.el.hidden = true;
  cancelAnimationFrame(CP.raf);
  G.scene = CP.prevScene;
  updateHud();
  const r = CP.resolve;
  CP.resolve = null;
  if (r) r();
}

// ---------------------------------------------------------------------
// Desenho
// ---------------------------------------------------------------------
const cellLoc = (cell) => ({ area: cell.dataset.area, key: cell.dataset.area === 'equip' ? cell.dataset.key : Number(cell.dataset.key) });
const sameLoc = (a, b) => a && b && a.area === b.area && String(a.key) === String(b.key);

function makeCell(area, key, stack, label) {
  const c = document.createElement('div');
  c.className = 'cp-cell';
  c.dataset.area = area;
  c.dataset.key = key;
  if (label) {
    const l = document.createElement('span');
    l.className = 'cp-slot-label';
    l.textContent = label;
    c.appendChild(l);
  }
  if (stack) {
    const img = document.createElement('img');
    img.src = itemIcon(stack.id);
    img.alt = itemDef(stack.id).name;
    img.draggable = false;
    c.appendChild(img);
    c.style.setProperty('--rar', rarityOf(stack.id).color);
    c.classList.add('full');
    const rr = itemDef(stack.id).rarity;
    if (rr === 'raro' || rr === 'epico') c.classList.add('shine');
    if (stack.n > 1) {
      const n = document.createElement('b');
      n.className = 'cp-n';
      n.textContent = stack.n;
      c.appendChild(n);
    }
    c.title = itemDef(stack.id).name;
  } else if (area === 'equip') {
    const img = document.createElement('img');
    img.src = itemIcon(SLOT_GHOST[key]);
    img.className = 'ghost';
    img.alt = '';
    img.draggable = false;
    c.appendChild(img);
    c.title = `${SLOT_BY_ID[key].name}: vazio`;
  }
  if (sameLoc(CP.sel, { area, key })) c.classList.add('sel');
  if (sameLoc(CP.moving, { area, key })) c.classList.add('from');
  return c;
}

function setPanelTab(tab) {
  CP.tab = tab;
  CP.moving = null;
  renderCharPanel();
  const prog = CP.el.querySelector('#cp-prog');
  prog.scrollTop = 0;
}

function panelToast(text) {
  const t = CP.el.querySelector('#cp-toast');
  t.textContent = text;
  t.classList.remove('show');
  void t.offsetWidth; // reinicia a animação
  t.classList.add('show');
}

function renderCharPanel() {
  const p = G.player;
  const el = CP.el;
  const q = (s) => el.querySelector(s);
  // Abas
  const tab = CP.tab || 'equip';
  for (const b of el.querySelectorAll('#cp-tabs [data-tab]')) {
    b.classList.toggle('on', b.dataset.tab === tab);
    const badge = b.querySelector('.cp-badge');
    if (badge) {
      const n = b.dataset.tab === 'pericias' ? p.skillPts : p.talentPts;
      badge.textContent = n || '';
      badge.hidden = !n;
    }
  }
  const prog = q('#cp-prog');
  const equipView = tab === 'equip';
  q('#cp-equip-view').hidden = !equipView;
  q('.cp-detail').hidden = !equipView;
  prog.hidden = equipView;
  if (tab === 'pericias') renderPericias(prog);
  else if (tab === 'talentos') renderTalents(prog);
  q('#cp-name').textContent = p.name;
  const race = p.race ? `${raceSub(p.race, p.subrace).name} · ` : '';
  q('#cp-sub').textContent = `${race}${CLASSES[p.cls].name} · Nível ${p.lv}`;
  q('#cp-gold').textContent = p.gold;

  // Equipamento
  const eq = q('#cp-equip');
  eq.innerHTML = '';
  for (const s of SLOTS) {
    const id = p.equip[s.id];
    const cell = makeCell('equip', s.id, id ? { id, n: 1 } : null, s.name);
    // Arma de duas mãos ocupa a mão secundária
    if (s.id === 'secundaria' && !id && p.equip.arma && EQUIPS[p.equip.arma].hands === 2) {
      cell.querySelector('img').src = itemIcon(p.equip.arma);
      cell.classList.add('twohand');
      cell.title = 'Ocupada pela arma de duas mãos';
    }
    eq.appendChild(cell);
  }
  const two = p.equip.arma && EQUIPS[p.equip.arma].hands === 2;
  q('#cp-eq-note').textContent = two ? 'arma de duas mãos: sem mão secundária' : '';

  // Algibeira e mochila
  const pouch = q('#cp-pouch');
  pouch.innerHTML = '';
  p.pouch.forEach((s, i) => pouch.appendChild(makeCell('pouch', i, s)));
  if (!p.pouch.length) {
    const e = document.createElement('div');
    e.className = 'cp-empty';
    e.textContent = 'Sem algibeira equipada.';
    pouch.appendChild(e);
  }
  const bag = q('#cp-bag');
  bag.innerHTML = '';
  p.bag.forEach((s, i) => bag.appendChild(makeCell('bag', i, s)));
  const used = p.bag.filter(Boolean).length;
  q('#cp-bag-count').textContent = `${used}/${p.bag.length} casas${p.equip.mochila ? '' : ' (sem mochila: só os bolsos)'}`;
  q('#cp-bag-count').classList.toggle('full', used >= p.bag.length);

  renderStats();
  renderDetail();
}

// Simula o equipamento depois de uma ação, para mostrar a diferença
function previewEquip(fn) {
  const p = G.player;
  const clone = { ...p, ...snapshot(p) };
  const res = fn(clone);
  return res && res.ok ? clone : null;
}

function renderStats() {
  const p = G.player;
  const vals = {
    hp: `${p.hp}/${p.mhp}`, mp: `${p.mp}/${p.mmp}`, atk: pAtk(), def: pDef(), mag: pMag(), spd: pSpd(),
    ac: playerAC(), hit: signed(playerHit()), crit: `${playerCritMin()}-20`,
  };
  // Prévia do item selecionado
  let delta = {};
  const s = CP.sel && getAt(p, CP.sel);
  if (s && isGear(s.id) && (CP.tab || 'equip') === 'equip') {
    const after = CP.sel.area === 'equip'
      ? previewEquip((c) => unequip(CP.sel.key, c))
      : previewEquip((c) => equipFrom(CP.sel, c));
    if (after) {
      for (const k of ['atk', 'def', 'mag', 'spd']) {
        const d = equipBonus(k, after) - equipBonus(k, p);
        if (d) delta[k] = d;
      }
      if (delta.def) {
        const acAfter = 10 + Math.floor((pDef() + delta.def) / 3) + Math.max(-1, pMod('des'));
        if (acAfter !== vals.ac) delta.ac = acAfter - vals.ac;
      }
    }
  }
  const box = CP.el.querySelector('#cp-stats');
  box.innerHTML = STAT_ROWS.map(([k, label]) => {
    const d = delta[k];
    const dTxt = d ? `<em class="${d > 0 ? 'up' : 'down'}">${signed(d)}</em>` : '';
    const fl = CP.flash[k] ? ` class="flash-${CP.flash[k]}"` : '';
    return `<span>${label}</span><b${fl}>${vals[k]}${dTxt}</b>`;
  }).join('');
  CP.flash = {};
}

function compareText(id, slot) {
  const p = G.player;
  const cur = p.equip[slot];
  if (!cur || cur === id) return '';
  const parts = [];
  for (const k of ['atk', 'def', 'mag', 'spd']) {
    const d = (EQUIPS[id][k] || 0) - (EQUIPS[cur][k] || 0);
    if (d) parts.push(`<em class="${d > 0 ? 'up' : 'down'}">${signed(d)} ${STAT_LABEL[k]}</em>`);
  }
  return `<br><small>Comparado com ${EQUIPS[cur].name}: ${parts.join(', ') || 'mesmos bônus'}</small>`;
}

function targetSlot(id) {
  const p = G.player;
  const d = EQUIPS[id];
  if (d.slot === 'anel') return !p.equip.anel1 ? 'anel1' : !p.equip.anel2 ? 'anel2' : 'anel1';
  return d.slot;
}

function actionsFor(loc) {
  const p = G.player;
  const s = loc && getAt(p, loc);
  if (!s) return [];
  const out = [];
  if (loc.area === 'equip') {
    out.push({ id: 'unequip', label: 'Guardar na mochila' });
  } else if (isGear(s.id)) {
    out.push({ id: 'equip', label: 'Equipar' });
  } else {
    const it = ITEMS[s.id];
    const tool = it.use === 'tool';
    out.push({ id: 'use', label: 'Usar', disabled: !!it.battleOnly || tool, title: tool ? 'Usada sozinha nos pontos de corda' : it.battleOnly ? 'Só em combate' : '' });
    if (loc.area === 'bag') out.push({ id: 'toPouch', label: 'Para a algibeira', disabled: !p.pouch.length });
    else out.push({ id: 'toBag', label: 'Para a mochila' });
  }
  out.push({ id: 'move', label: CP.moving ? 'Cancelar' : 'Mover' });
  if (loc.area !== 'equip') out.push({ id: 'drop', label: CP.confirm === 'drop' ? 'Confirmar?' : 'Descartar', danger: true });
  return out;
}

function renderDetail() {
  const p = G.player;
  const q = (s) => CP.el.querySelector(s);
  const loc = CP.sel;
  const s = loc && getAt(p, loc);
  const icon = q('#cp-d-icon');
  const name = q('#cp-d-name');
  const info = q('#cp-d-info');
  if (CP.moving) {
    const m = getAt(p, CP.moving);
    icon.src = m ? itemIcon(m.id) : '';
    icon.hidden = !m;
    name.textContent = m ? `Movendo: ${itemDef(m.id).name}` : '';
    name.style.color = 'var(--accent)';
    info.innerHTML = 'Escolha a casa de destino (clique ou setas + Enter). Esc cancela.';
  } else if (!s) {
    icon.hidden = true;
    name.style.color = '';
    if (loc && loc.area === 'equip') {
      name.textContent = `${SLOT_BY_ID[loc.key].name}: vazio`;
      info.innerHTML = loc.key === 'secundaria' && p.equip.arma && EQUIPS[p.equip.arma].hands === 2
        ? 'Sua arma de duas mãos ocupa esta mão.'
        : 'Arraste um item da mochila para cá.';
    } else {
      name.textContent = loc && loc.area === 'pouch' ? 'Casa da algibeira vazia' : 'Casa vazia';
      info.innerHTML = loc && loc.area === 'pouch' ? 'Poções guardadas aqui custam só a ação bônus em combate.' : 'Arraste itens para organizar.';
    }
  } else {
    const d = itemDef(s.id);
    const rar = rarityOf(s.id);
    icon.hidden = false;
    icon.src = itemIcon(s.id);
    name.textContent = `${d.name}${s.n > 1 ? ` x${s.n}` : ''}`;
    name.style.color = rar.color;
    if (isGear(s.id)) {
      const cmp = loc.area === 'equip' ? '' : compareText(s.id, targetSlot(s.id));
      info.innerHTML = `<span class="cp-type">${GEAR_TYPE[d.slot]} · ${rar.name}</span> · ${gearStatText(s.id)}<br>${d.desc}${cmp}`;
    } else {
      const where = loc.area === 'pouch' ? 'Na algibeira: ação bônus em combate.' : 'Na mochila: usar em combate gasta a ação.';
      info.innerHTML = `<span class="cp-type">Consumível</span> · ${d.desc}<br><small>${where}</small>`;
    }
  }

  const box = q('#cp-actions');
  box.innerHTML = '';
  const acts = CP.moving ? [{ id: 'move', label: 'Cancelar' }] : actionsFor(loc);
  acts.forEach((a, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.tabIndex = -1;
    b.textContent = a.label;
    b.disabled = !!a.disabled;
    if (a.title) b.title = a.title;
    if (a.danger) b.classList.add('danger');
    if (i === 0 && !CP.moving) b.classList.add('main');
    b.addEventListener('click', () => doAction(a.id));
    box.appendChild(b);
  });
}

function panelMsg(text, bad) {
  const m = CP.el.querySelector('#cp-msg');
  m.textContent = text || '';
  m.classList.toggle('bad', !!bad);
  clearTimeout(CP.msgTimer);
  if (text) CP.msgTimer = setTimeout(() => { m.textContent = ''; }, 2600);
}

// ---------------------------------------------------------------------
// Ações
// ---------------------------------------------------------------------
function statSnapshot() {
  return { atk: pAtk(), def: pDef(), mag: pMag(), spd: pSpd(), ac: playerAC() };
}

// Executa uma mudança e marca os atributos que subiram ou caíram
function applyChange(fn) {
  const before = statSnapshot();
  const res = fn();
  if (res && res.ok) {
    const after = statSnapshot();
    for (const k of Object.keys(before)) if (after[k] !== before[k]) CP.flash[k] = after[k] > before[k] ? 'up' : 'down';
    if (Object.keys(CP.flash).length) sfxEquip();
  }
  if (res && res.msg) panelMsg(res.msg, !res.ok);
  return res;
}

function sfxEquip() {
  CP.attackT = -9;
  CP.bounce = performance.now() / 1000;
}

function doAction(id) {
  const p = G.player;
  const loc = CP.sel;
  if (id !== 'drop') CP.confirm = null;
  if (id === 'move') {
    CP.moving = CP.moving ? null : (loc && getAt(p, loc) ? { ...loc } : null);
  } else if (id === 'equip') {
    const id = getAt(p, loc).id;
    const res = applyChange(() => equipFrom(loc));
    const slot = res.ok && SLOTS.map((s) => s.id).find((k) => p.equip[k] === id);
    if (slot) CP.sel = { area: 'equip', key: slot };
  } else if (id === 'unequip') {
    const was = p.equip[loc.key];
    const res = applyChange(() => unequip(loc.key));
    if (res.ok) {
      const i = p.bag.findIndex((s) => s && s.id === was);
      if (i >= 0) CP.sel = { area: 'bag', key: i };
    }
  } else if (id === 'use') {
    const s = getAt(p, loc);
    const text = applyItem(s.id, loc);
    panelMsg(text);
    updateHud();
  } else if (id === 'toPouch' || id === 'toBag') {
    const arr = id === 'toPouch' ? p.pouch : p.bag;
    const s = getAt(p, loc);
    let i = arr.findIndex((x) => x && x.id === s.id && x.n < STACK_MAX);
    if (i < 0) i = arr.indexOf(null);
    if (i < 0) panelMsg(id === 'toPouch' ? 'A algibeira está cheia.' : 'A mochila está cheia.', true);
    else {
      const to = { area: id === 'toPouch' ? 'pouch' : 'bag', key: i };
      const res = applyChange(() => moveItem(loc, to));
      if (res.ok) CP.sel = getAt(p, loc) ? loc : to;
    }
  } else if (id === 'drop') {
    if (CP.confirm !== 'drop') CP.confirm = 'drop';
    else {
      const s = getAt(p, loc);
      removeAt(loc.area, loc.key, s.n);
      panelMsg(`${itemDef(s.id).name} foi descartado.`);
      CP.confirm = null;
    }
  }
  renderCharPanel();
}

function primaryAction(loc) {
  CP.sel = loc;
  const a = actionsFor(loc).find((x) => !x.disabled && x.id !== 'move' && x.id !== 'drop');
  if (a) doAction(a.id);
  else renderCharPanel();
}

function moveTo(to) {
  const from = CP.moving;
  CP.moving = null;
  if (!from || sameLoc(from, to)) { renderCharPanel(); return; }
  const res = applyChange(() => moveItem(from, to));
  if (res.ok) CP.sel = getAt(G.player, to) ? to : from;
  renderCharPanel();
}

function selectCell(loc) {
  if (CP.moving) return moveTo(loc);
  if (!sameLoc(loc, CP.sel)) CP.confirm = null;
  CP.sel = loc;
  renderCharPanel();
}

// ---------------------------------------------------------------------
// Arrastar e soltar (mouse e toque)
// ---------------------------------------------------------------------
function onPanelPointerDown(e) {
  const cell = e.target.closest('.cp-cell');
  if (!cell || e.button > 0) return;
  const loc = cellLoc(cell);
  const s = getAt(G.player, loc);
  if (!s || CP.moving) { selectCell(loc); return; }
  e.preventDefault();
  CP.drag = { loc, x: e.clientX, y: e.clientY, started: false, ghost: null, id: s.id, pointerId: e.pointerId };
  window.addEventListener('pointermove', onDragMove);
  window.addEventListener('pointerup', onDragUp);
  window.addEventListener('pointercancel', endDrag);
}

function onDragMove(e) {
  const d = CP.drag;
  if (!d) return;
  if (!d.started) {
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
    d.started = true;
    const cellEl = CP.el.querySelector(`.cp-cell[data-area="${d.loc.area}"][data-key="${d.loc.key}"]`);
    const size = cellEl ? cellEl.getBoundingClientRect().width : 48;
    const g = document.createElement('img');
    g.src = itemIcon(d.id);
    g.className = 'cp-drag';
    g.style.width = g.style.height = `${size}px`;
    document.body.appendChild(g);
    d.ghost = g;
    d.size = size;
    if (cellEl) cellEl.classList.add('dragging');
    // Mostra onde pode soltar
    for (const c of CP.el.querySelectorAll('.cp-cell')) {
      const to = cellLoc(c);
      c.classList.toggle('can', !sameLoc(to, d.loc) && canHold(to, { id: d.id, n: to.area === 'equip' ? 1 : getAt(G.player, d.loc).n }));
    }
    CP.el.classList.add('is-dragging');
  }
  d.ghost.style.left = `${e.clientX - d.size / 2}px`;
  d.ghost.style.top = `${e.clientY - d.size / 2}px`;
  const over = document.elementFromPoint(e.clientX, e.clientY);
  for (const c of CP.el.querySelectorAll('.cp-cell.over')) c.classList.remove('over');
  const oc = over && over.closest && over.closest('.cp-cell');
  if (oc) oc.classList.add('over');
  CP.el.querySelector('#cp-preview').classList.toggle('over', !!(over && over.id === 'cp-preview' && isGear(d.id)));
}

function onDragUp(e) {
  const d = CP.drag;
  if (!d) return;
  if (!d.started) {
    endDrag();
    selectCell(d.loc);
    return;
  }
  const over = document.elementFromPoint(e.clientX, e.clientY);
  endDrag();
  const cell = over && over.closest && over.closest('.cp-cell');
  if (cell) {
    const to = cellLoc(cell);
    if (sameLoc(to, d.loc)) { selectCell(to); return; }
    const res = applyChange(() => moveItem(d.loc, to));
    if (res.ok) CP.sel = to;
    else if (!res.msg) panelMsg('Não dá para colocar aí.', true);
    renderCharPanel();
  } else if (over && over.id === 'cp-preview' && isGear(d.id) && d.loc.area !== 'equip') {
    const slot = targetSlot(d.id);
    const res = applyChange(() => equipFrom(d.loc));
    if (res.ok) CP.sel = { area: 'equip', key: slot };
    renderCharPanel();
  }
}

function endDrag() {
  const d = CP.drag;
  window.removeEventListener('pointermove', onDragMove);
  window.removeEventListener('pointerup', onDragUp);
  window.removeEventListener('pointercancel', endDrag);
  CP.drag = null;
  if (!d) return;
  if (d.ghost) d.ghost.remove();
  if (!CP.el) return;
  CP.el.classList.remove('is-dragging');
  for (const c of CP.el.querySelectorAll('.cp-cell')) c.classList.remove('can', 'over', 'dragging');
  CP.el.querySelector('#cp-preview').classList.remove('over');
}

// ---------------------------------------------------------------------
// Teclado: setas andam pelas casas (pela posição na tela)
// ---------------------------------------------------------------------
function navigate(dx, dy) {
  const cells = [...CP.el.querySelectorAll('.cp-cell')];
  const cur = cells.find((c) => c.classList.contains('sel')) || cells[0];
  if (!cur) return;
  const r0 = cur.getBoundingClientRect();
  const cx = r0.left + r0.width / 2;
  const cy = r0.top + r0.height / 2;
  let best = null;
  let bestScore = Infinity;
  for (const c of cells) {
    if (c === cur) continue;
    const r = c.getBoundingClientRect();
    const x = r.left + r.width / 2 - cx;
    const y = r.top + r.height / 2 - cy;
    const along = x * dx + y * dy;
    if (along <= 2) continue;
    const across = Math.abs(dx ? y : x);
    const score = along + across * 2.5;
    if (score < bestScore) { bestScore = score; best = c; }
  }
  if (best) {
    CP.confirm = null;
    CP.sel = cellLoc(best);
    renderCharPanel();
    best.scrollIntoView({ block: 'nearest' });
  }
}

document.addEventListener('keydown', (e) => {
  if (G.scene !== 'panel' || !CP.el || CP.el.hidden) return;
  const k = KEYMAP[e.key];
  if (!k && e.key !== 'i' && e.key !== 'I' && e.key !== 'Delete') return;
  e.preventDefault();
  e.stopImmediatePropagation(); // o painel fecha sem reabrir o menu no mesmo toque
  if (e.repeat && !DIRS[k]) return;
  const tabKeys = { h0: 'equip', h1: 'pericias', h2: 'talentos' };
  if (tabKeys[k]) { setPanelTab(tabKeys[k]); return; }
  if ((CP.tab || 'equip') !== 'equip') {
    if (k === 'back' || e.key === 'i' || e.key === 'I') closeCharPanel();
    else if (k === 'up' || k === 'down') CP.el.querySelector('#cp-prog').scrollBy(0, k === 'up' ? -60 : 60);
    return;
  }
  if (DIRS[k]) navigate(DIRS[k][0], DIRS[k][1]);
  else if (k === 'ok') {
    if (CP.moving) moveTo(CP.sel);
    else primaryAction(CP.sel);
  } else if (k === 'back' || e.key === 'i' || e.key === 'I') {
    if (CP.moving) { CP.moving = null; renderCharPanel(); } else closeCharPanel();
  } else if (e.key === 'Delete' && CP.sel && CP.sel.area !== 'equip' && getAt(G.player, CP.sel)) doAction('drop');
});

// ---------------------------------------------------------------------
// Boneco animado
// ---------------------------------------------------------------------
const CP_DIRS = [{ x: 0, y: 1 }, { x: 1, y: 0 }, { x: 0, y: -1 }, { x: -1, y: 0 }];

function startPanelPreview() {
  const c = CP.el.querySelector('#cp-preview');
  const g = c.getContext('2d');
  cancelAnimationFrame(CP.raf);
  const loop = (now) => {
    const t = now / 1000;
    const W = c.width;
    const H = c.height;
    g.clearRect(0, 0, W, H);
    const bg = g.createRadialGradient(W / 2, H * 0.55, 10, W / 2, H * 0.55, W);
    bg.addColorStop(0, '#3a2f60');
    bg.addColorStop(1, '#120f20');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,.05)';
    g.beginPath();
    g.ellipse(W / 2, H - 22, 58, 13, 0, 0, Math.PI * 2);
    g.fill();
    // Pulinho ao trocar de equipamento
    const b = CP.bounce ? t - CP.bounce : 9;
    const hop = b < 0.35 ? Math.sin((b / 0.35) * Math.PI) * 8 : 0;
    g.save();
    g.translate(W / 2, H - 22 - hop);
    g.scale(3.4, 3.4);
    drawPerson(g, 0, 0, playerLook(), t, CP_DIRS[CP.dir], false, { attackT: CP.attackT });
    g.restore();
    if (b < 0.6) {
      g.fillStyle = `rgba(255,230,160,${0.35 * (1 - b / 0.6)})`;
      g.fillRect(0, 0, W, H);
    }
    CP.raf = requestAnimationFrame(loop);
  };
  CP.raf = requestAnimationFrame(loop);
}
