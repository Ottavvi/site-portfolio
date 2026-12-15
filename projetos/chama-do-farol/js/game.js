'use strict';

const G = {
  scene: 'title',
  player: null,
  map: null,
  px: 0, // posição dos pés do jogador, em pixels
  py: 0,
  tile: { x: 0, y: 0 },
  prevTile: { x: 0, y: 0 },
  cam: { x: 480, y: 352 },
  facing: { x: 0, y: 1 },
  near: null,
  safe: 0,
  flags: {},
  deepest: 1,
  busy: false,
  combat: null,
  focus: null, // em combate, a câmera mira aqui (unidade ou ponto)
  goal: null,
  moving: false,
  held: [],
};

const SPEED = 118; // pixels por segundo
const ENEMY_WANDER = 32;
const ENEMY_CHASE = 78;

const $ = (id) => document.getElementById(id);
const canvas = $('screen');
const ctx = canvas.getContext('2d');
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

// =====================================================================
// Personagem
// =====================================================================
// equipBonus, addItem e consumeItem ficam em js/items.js
function pAtk() {
  let v = G.player.atk + equipBonus('atk') + pm('atk');
  const b = G.combat && G.combat.buffs.atk;
  if (b) v = Math.round(v * (1 + b.amount));
  return v;
}
function pDef() {
  let v = G.player.def + equipBonus('def') + pm('def');
  const b = G.combat && G.combat.buffs.def;
  if (b) v = Math.round(v * (1 + b.amount));
  return v;
}
const pMag = () => G.player.mag + equipBonus('mag') + pm('mag');
const pSpd = () => G.player.spd + equipBonus('spd') + pm('spd');
const floorN = () => (G.map && G.map.floor) || 1;
const xpNeed = (lv) => 10 + lv * lv * 6;

// Habilidades: da classe (por nível) + da subclasse (nível 3) + da raça
function learnedSkills() {
  const p = G.player;
  const list = CLASSES[p.cls].skills.filter(([lv]) => lv <= p.lv).map(([, id]) => id);
  const sc = subclassOf(p);
  if (sc && sc.skill && p.lv >= 3 && !list.includes(sc.skill)) list.push(sc.skill);
  const rs = p.race && raceSub(p.race, p.subrace).skill;
  if (rs) list.push(rs);
  // Técnicas das perícias e poderes dos talentos
  for (const id of progressionSkills(p)) if (!list.includes(id)) list.push(id);
  return list;
}

function gainXP(n) {
  const p = G.player;
  const c = CLASSES[p.cls];
  const out = [];
  n = Math.round(n * (1 + pm('xp')));
  p.xp += n;
  while (p.xp >= xpNeed(p.lv)) {
    p.xp -= xpNeed(p.lv);
    p.lv++;
    onLevelUp(p);
    for (const [k, v] of Object.entries(c.grow)) p[k] += v;
    // Constituição e robustez anã dão vida extra a cada nível
    p.mhp += Math.max(0, pMod('con')) + pm('lvhp');
    p.hp = Math.min(p.mhp, p.hp + c.grow.mhp + Math.round(p.mhp * 0.25));
    p.mp = Math.min(p.mmp, p.mp + c.grow.mmp + Math.round(p.mmp * 0.25));
    out.push(`${p.name} subiu para o nível ${p.lv}!`);
    for (const [lv, id] of c.skills) if (lv === p.lv) out.push(`Aprendeu ${SKILLS[id].name}!`);
    const sc = subclassOf(p);
    if (sc && sc.skill && p.lv === 3) out.push(`${sc.name}: aprendeu ${SKILLS[sc.skill].name}!`);
  }
  if (out.length) out.push(`Você tem ${p.skillPts} ${p.skillPts === 1 ? 'ponto' : 'pontos'} de perícia e ${p.talentPts} de talento para gastar. Abra o painel do personagem com a tecla I.`);
  updateHud();
  return out;
}

// Usa um consumível. from = { area, key } para gastar de uma casa específica.
function applyItem(id, from) {
  const p = G.player;
  const it = ITEMS[id];
  if (from) removeAt(from.area, from.key, 1);
  else consumeItem(id);
  let text;
  if (it.use === 'heal') {
    const r = Math.min(it.amount, p.mhp - p.hp);
    p.hp += r;
    floatAt(G, `+${r}`, '#7dff9b');
    if (G.combat) fxHeal(G.px, G.py);
    text = `${p.name} usa ${it.name}: +${r} de vida.`;
  } else if (it.use === 'mana') {
    const r = Math.min(it.amount, p.mmp - p.mp);
    p.mp += r;
    floatAt(G, `+${r}`, '#9ad0ff');
    text = `${p.name} usa ${it.name}: +${r} de mana.`;
  } else {
    p.hp = p.mhp;
    p.mp = p.mmp;
    floatAt(G, 'MAX', '#7dff9b');
    text = `${p.name} usa ${it.name}: vida e mana totalmente recuperadas!`;
  }
  updateHud();
  return text;
}

// =====================================================================
// HUD e telas
// =====================================================================
function updateHud() {
  const p = G.player;
  if (!p) return;
  const pct = (v, max) => `${clamp((100 * v) / max, 0, 100)}%`;
  $('hud-name').textContent = p.name;
  $('hud-class').textContent = CLASSES[p.cls].name;
  $('hud-lv').textContent = p.lv;
  const pts = pointsLeft(p);
  $('hud-lv').classList.toggle('pts', pts > 0);
  $('hud-lv').title = pts > 0 ? `Nível ${p.lv} · ${pts} ${pts === 1 ? 'ponto' : 'pontos'} para gastar (tecla I)` : `Nível ${p.lv}`;
  $('hp-fill').style.width = $('hp-ghost').style.width = pct(p.hp, p.mhp);
  $('hp-text').textContent = `${p.hp}/${p.mhp}`;
  $('mp-fill').style.width = $('mp-ghost').style.width = pct(p.mp, p.mmp);
  $('mp-text').textContent = `${p.mp}/${p.mmp}`;
  $('xp-fill').style.width = pct(p.xp, xpNeed(p.lv));
  $('hud-loc').textContent = G.map ? G.map.name : '';

  // Medalhão: treme ao levar dano, pulsa com a vida baixa
  const box = $('hud-player');
  box.classList.toggle('low', p.hp > 0 && p.hp / p.mhp < 0.3);
  if (G.hudHp !== undefined && p.hp < G.hudHp) {
    box.classList.remove('hit');
    void box.offsetWidth;
    box.classList.add('hit');
  }
  G.hudHp = p.hp;
  if (G.goldShown === undefined) G.goldShown = p.gold;
}

// Ouro "contando" até o valor real e retrato animado (chamados a cada quadro)
function updateHudFrame(dt, t) {
  const p = G.player;
  if (!p || $('hud').hidden) return;
  if (G.goldShown !== p.gold) {
    const diff = p.gold - G.goldShown;
    const step = Math.max(1, Math.ceil(Math.abs(diff) * Math.min(1, dt * 8)));
    if (diff > 0 && !$('hud-gold-box').classList.contains('gain')) {
      $('hud-gold-box').classList.add('gain');
      setTimeout(() => $('hud-gold-box').classList.remove('gain'), 500);
    }
    G.goldShown += Math.sign(diff) * Math.min(Math.abs(diff), step);
  }
  const goldText = String(G.goldShown);
  if ($('hud-gold').textContent !== goldText) $('hud-gold').textContent = goldText;
  drawHudFace(t);
}

function drawHudFace(t) {
  const c = $('hud-face');
  const g = c.getContext('2d');
  const W = c.width;
  const bg = g.createRadialGradient(W / 2, W * 0.35, 4, W / 2, W / 2, W * 0.7);
  bg.addColorStop(0, '#3d3166');
  bg.addColorStop(1, '#141024');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, W);
  g.save();
  g.translate(W / 2, W * 1.32);
  g.scale(2.6, 2.6);
  drawPerson(g, 0, 0, playerLook(), t, { x: 0, y: 1 }, false);
  g.restore();
}

function showEnd(title, text, buttons) {
  $('end-title').textContent = title;
  $('end-text').textContent = text;
  const box = $('end-buttons');
  box.innerHTML = '';
  for (const b of buttons) {
    const el = document.createElement('button');
    el.type = 'button';
    el.textContent = b.label;
    el.addEventListener('click', () => { el.blur(); b.fn(); });
    box.appendChild(el);
  }
  G.scene = 'overlay';
  $('end-screen').hidden = false;
  box.firstChild.focus();
}
function hideEnd() {
  $('end-screen').hidden = true;
}

// =====================================================================
// Salvar / carregar
// =====================================================================
function saveGame() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ player: G.player, flags: G.flags, deepest: G.deepest, cave: G.cave ? { seed: G.cave.seed } : null }));
    return true;
  } catch (e) {
    return false;
  }
}
function readSave() {
  try {
    const s = localStorage.getItem(SAVE_KEY);
    return s ? JSON.parse(s) : null;
  } catch (e) {
    return null;
  }
}
function loadGame() {
  const s = readSave();
  if (!s) return false;
  G.player = ensureProgress(migratePlayer(s.player));
  G.goldShown = undefined;
  G.hudHp = undefined;
  G.flags = s.flags || {};
  G.deepest = s.deepest || 1;
  G.cave = s.cave ? { seed: s.cave.seed, maps: {} } : null;
  G.combat = null;
  G.focus = null;
  G.goal = null;
  showCombatUI(false);
  loadVillage(23, 6);
  G.facing = { x: 0, y: 1 };
  G.scene = 'explore';
  $('hud').hidden = false;
  updateHud();
  return true;
}

// =====================================================================
// Mapas
// =====================================================================
const tileOf = (px, py) => ({ x: Math.floor(px / TILE), y: Math.floor((py - 4) / TILE) });

// Coloca o jogador no centro de uma casa (teleporte) e encaixa a câmera.
function placeAtTile(x, y) {
  G.px = (x + 0.5) * TILE;
  G.py = (y + 1) * TILE - 4;
  G.tile = { x, y };
  G.prevTile = { x, y };
  G.cam = { x: G.px, y: G.py - 16 };
  if (G.map && G.map.type === 'dungeon') computeFOV(G.map, x, y);
}
// Ao sair de um andar: libera a imagem grande do cenário e anota a hora
function leaveMap() {
  const m = G.map;
  if (m && m.type === 'dungeon') {
    m.layer = null;
    m.leftAt = performance.now() / 1000;
  }
  G.linkAnim = null;
}
function loadVillage(x, y) {
  leaveMap();
  G.map = buildVillage();
  placeAtTile(x, y);
  updateHud();
}

// Os andares ficam guardados: voltar a um andar mostra o mesmo mapa
function caveMap(n) {
  caveSeed();
  if (!G.cave.maps[n]) G.cave.maps[n] = generateFloor(n);
  return G.cave.maps[n];
}

// Põe o jogador numa casa livre ao lado de (x, y), de preferência embaixo
function placeNear(map, x, y) {
  const dirs = [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [0, 2], [2, 0], [-2, 0], [0, -2]];
  for (const [dx, dy] of dirs) {
    const nx = x + dx;
    const ny = y + dy;
    if (!isWalkable(map, nx, ny) || map.tiles[ny][nx] !== '.') continue;
    if (map.entities.some((e) => e.x === nx && e.y === ny)) continue;
    placeAtTile(nx, ny);
    G.facing = { x: Math.sign(dx), y: dx ? 0 : Math.sign(dy) || 1 };
    return;
  }
  placeAtTile(x, y);
}

// at = coordenadas da ligação usada (o mesmo ponto no andar novo)
function enterFloor(n, at) {
  leaveMap();
  const map = caveMap(n);
  G.map = map;
  map.name = `Caverna · Andar ${n}${G.flags.chama ? ' · Chama recuperada' : ''}`;
  const p = at || map.start;
  G.tile = { x: p.x, y: p.y };
  respawnFloor(map);
  placeNear(map, p.x, p.y);
  G.deepest = Math.max(G.deepest, n);
  G.safe = 1.4;
  updateHud();
}
function removeEntity(en) {
  G.map.entities = G.map.entities.filter((e) => e !== en);
}

// =====================================================================
// Exploração
// =====================================================================
async function runAction(fn) {
  if (G.busy) return;
  G.busy = true;
  const before = UI.count;
  try {
    await fn();
  } catch (err) {
    console.error(err);
  } finally {
    G.busy = false;
    if (UI.count !== before) G.held = [];
  }
}

// Ponto logo à frente do jogador, usado para interagir.
function probePoint() {
  return { x: G.px + G.facing.x * 20, y: G.py - 6 + G.facing.y * 20 };
}

function findNear() {
  const p = probePoint();
  let best = null;
  let bestD = 24;
  for (const e of G.map.entities) {
    if (e.type === 'enemy' || e.type === 'boss') continue;
    const f = entFeet(e);
    const d = Math.hypot(f.x - p.x, f.y - 6 - p.y);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}

// Movimento contínuo do jogador (chamado a cada quadro).
function movePlayer(dt) {
  let ix = 0;
  let iy = 0;
  for (const k of G.held) { ix += DIRS[k][0]; iy += DIRS[k][1]; }
  ix = Math.sign(ix);
  iy = Math.sign(iy);
  G.moving = !!(ix || iy);
  if (!G.moving) return;

  const last = DIRS[G.held[G.held.length - 1]];
  G.facing = { x: last[0], y: last[1] };
  const step = (SPEED * dt) / Math.hypot(ix, iy);
  moveBody(G.map, G, ix * step, iy * step, PLAYER_HW, PLAYER_H, solidBoxes(G.map));

  // Poeirinha nos passos
  G.dustT = (G.dustT || 0) + dt;
  if (G.dustT > 0.22) {
    G.dustT = 0;
    fxDust(G.px, G.py, G.map.type === 'village' ? 'rgba(210,190,150,.7)' : 'rgba(150,140,170,.6)');
  }

  const t = tileOf(G.px, G.py);
  if (t.x === G.tile.x && t.y === G.tile.y) return;
  G.prevTile = G.tile;
  G.tile = t;
  const map = G.map;
  if (map.type === 'dungeon') computeFOV(map, t.x, t.y);
  const ch = map.tiles[t.y][t.x];
  if (map.type === 'village' ? ch === '>' : LINK_INFO[ch]) runAction(() => onStairs(ch, t));
}

// Monstros da caverna: passeiam e perseguem o jogador quando o veem.
function updateEnemies(dt) {
  const map = G.map;
  G.safe = Math.max(0, G.safe - dt);
  for (const en of map.entities) {
    if (en.type === 'boss') {
      const f = entFeet(en);
      if (G.safe <= 0 && Math.hypot(G.px - f.x, G.py - f.y) < 30) { runAction(() => bossEncounter(en)); return; }
      continue;
    }
    if (en.type !== 'enemy') continue;
    if (en.stun > 0) { en.stun -= dt; en.alert = false; continue; }

    const t = tileOf(en.px, en.py);
    en.x = t.x;
    en.y = t.y;
    const dx = G.px - en.px;
    const dy = G.py - en.py;
    const dist = Math.hypot(dx, dy);

    // Ao estilo tático: o combate começa quando um monstro alerta chega perto
    if (G.safe <= 0 && (en.alert || dist < TILE) && dist < 2.6 * TILE) { runAction(() => fightEntity(en)); return; }

    let vx;
    let vy;
    let speed;
    if (map.vis[t.y * map.w + t.x] && dist < 7 * TILE && dist > 0) {
      vx = dx / dist;
      vy = dy / dist;
      speed = ENEMY_CHASE;
      en.alert = true;
    } else {
      en.alert = false;
      en.wt -= dt;
      if (en.wt <= 0) {
        en.wt = randf(0.8, 2.2);
        if (Math.random() < 0.4) { en.vx = 0; en.vy = 0; }
        else { const a = Math.random() * Math.PI * 2; en.vx = Math.cos(a); en.vy = Math.sin(a); }
      }
      vx = en.vx;
      vy = en.vy;
      speed = ENEMY_WANDER;
    }
    if (vx || vy) {
      const blocked = moveBody(map, en, vx * speed * dt, vy * speed * dt, 8, 8, null);
      if (blocked && !en.alert) en.wt = 0;
    }
  }
}

async function interactFacing() {
  const ent = findNear();
  if (ent) return interact(ent);
  const p = probePoint();
  const x = Math.floor(p.x / TILE);
  const y = Math.floor(p.y / TILE);
  if (G.map.type === 'village' && G.map.tiles[y] && G.map.tiles[y][x] === 'D') {
    return UI.say(null, 'A porta está trancada. Deve ter alguém dormindo lá dentro.');
  }
}

async function interact(ent) {
  if (ent.type === 'npc') {
    ent.dir = { x: -G.facing.x, y: -G.facing.y };
    await NPC_TALK[ent.id]();
    ent.dir = null;
    return;
  }
  if (ent.type === 'boss') return bossEncounter(ent);
  if (ent.type === 'bau') return openChest(ent);
  if (ent.type === 'gato') {
    removeEntity(ent);
    G.flags.comGato = true;
    await UI.say(null, 'Miau! Você encontrou o Pipoca, o gatinho do Tico.');
    return UI.say(null, 'Ele pula para dentro da sua mochila e se enrola. Hora de levá-lo para casa.');
  }
}

async function fightEntity(en) {
  const res = await startCombat(en);
  if (res === 'lose') return gameOver();
}

async function openChest(en) {
  removeEntity(en);
  const n = floorN();
  if (Math.random() < 0.45) {
    const g = rand(10, 25) + n * 10;
    G.player.gold += g;
    updateHud();
    return UI.say(null, `Você abriu o baú: ${g} de ouro!`);
  }
  // De vez em quando, um equipamento (melhores nos andares fundos)
  let id;
  if (Math.random() < 0.25) {
    const maxPrice = 40 + n * 45;
    id = pick(Object.keys(EQUIPS).filter((k) => EQUIPS[k].price >= 8 && EQUIPS[k].price <= maxPrice));
  } else {
    id = n >= 3 && Math.random() < 0.2 ? 'elixir' : pick(['pocao', 'pocao', 'eter', 'bomba']);
  }
  const name = itemDef(id).name;
  if (addItem(id) > 0) {
    const g = Math.max(5, Math.round(itemDef(id).price / 2));
    G.player.gold += g;
    updateHud();
    return UI.say(null, `Você abriu o baú: ${name}! Sem espaço na mochila, você troca por ${g} de ouro com um mascate na volta.`);
  }
  return UI.say(null, `Você abriu o baú: ${name}!`);
}

// Ligações entre andares: o que cada casa faz ao ser pisada
const LINK_INFO = {
  '>': { dir: 1, anim: 'stairs', banner: 'Você desce a escadaria' },
  A: { dir: 1, anim: 'descend', banner: 'Você desce pelo alçapão' },
  H: { dir: 1, anim: 'fall', banner: 'Você caiu num buraco!' },
  '<': { dir: -1, anim: 'stairs', banner: 'Você sobe a escadaria' },
  E: { dir: -1, anim: 'climb', banner: 'Você sobe a escada de mão' },
  U: { dir: -1, anim: 'rope', banner: 'Você sobe pela corda' },
};
const LINK_ANIM_MS = { stairs: 380, descend: 520, fall: 480, climb: 560, rope: 720 };

// Animação do jogador em cima da ligação (desenhada em render.js)
async function playLinkAnim(type, t) {
  G.px = (t.x + 0.5) * TILE;
  G.py = (t.y + 1) * TILE - 4;
  G.linkAnim = { type, t0: performance.now(), dur: LINK_ANIM_MS[type] };
  if (type === 'fall') fxDust(G.px, G.py, 'rgba(150,140,170,.8)');
  await sleep(LINK_ANIM_MS[type]);
}

async function onStairs(tile, at) {
  const map = G.map;
  G.moving = false;
  G.held = [];
  const stepBack = () => {
    const { x, y } = G.prevTile;
    placeAtTile(x, y);
    G.facing = { x: 0, y: 1 };
  };

  if (map.type === 'village') {
    if (!G.flags.missao) {
      await UI.say('Guarda Bruno', 'Ei! Ninguém entra na caverna sem falar com o Ancião Odo primeiro.');
      return stepBack();
    }
    let n = 1;
    if (G.deepest > 1) {
      const opts = [];
      for (let i = 1; i <= G.deepest; i++) opts.push(i === 1 ? 'Andar 1 (entrada)' : `Andar ${i} (elevador da mina)`);
      opts.push('Ficar na vila');
      const c = await UI.choose(null, 'Um ar frio sai da caverna. Um velho elevador de mina leva aos andares que você já alcançou.', opts, { cancel: true });
      if (c < 0 || c === opts.length - 1) return stepBack();
      n = c + 1;
    }
    await transition(() => enterFloor(n));
    banner(`Caverna · Andar ${n}`, '#c9b3ff');
    return;
  }

  const L = LINK_INFO[tile];
  if (!L) return;
  if (tile === 'U' && !countItem('corda')) {
    await UI.say(null, 'Um feixe de luz desce de um buraco no teto. Com uma corda daria para subir. (A Mercadora Lia vende cordas.)');
    return stepBack();
  }
  await playLinkAnim(L.anim, at);
  const goVillage = L.dir < 0 && map.floor === 1;
  const next = map.floor + L.dir;
  await transition(() => {
    if (goVillage) {
      loadVillage(19, 18);
      G.facing = { x: 0, y: -1 };
    } else enterFloor(next, at);
  });
  if (goVillage) {
    banner('Vila de Lumenvale', '#ffe9a8');
    return;
  }
  if (L.anim === 'fall') {
    shake(7);
    for (const dx of [-9, 0, 9]) fxDust(G.px + dx, G.py, 'rgba(150,140,170,.9)');
  }
  banner(`${L.banner} · Andar ${next}`, '#c9b3ff');
  if (L.anim === 'fall' && !countItem('corda')) await UI.say(null, 'Não dá para voltar pelo buraco. Procure uma escada... ou arranje uma corda.', { auto: 2600 });
  if (next === LAST_FLOOR && !G.flags.chama && L.dir > 0) await UI.say(null, 'Você sente uma presença terrível...', { auto: 1800 });
}

// Escurece a tela, troca o mapa e clareia de novo
async function transition(fn) {
  await fadeTo(1, 260);
  FX.parts = [];
  FX.effects = [];
  fn();
  await fadeTo(0, 380);
}

// =====================================================================
// Menu
// =====================================================================
function statusText() {
  const p = G.player;
  const c = CLASSES[p.cls];
  const sk = learnedSkills().map((id) => SKILLS[id].name).join(', ');
  const sc = subclassOf(p);
  const deity = p.deity && p.deity !== 'nenhuma' ? ` · Devoto(a) de ${DEITIES[p.deity].name}` : '';
  const origin = p.race ? `${raceSub(p.race, p.subrace).name} · ${BACKGROUNDS[p.bg].name} · ` : '';
  const subLine = sc ? `
${sc.name}${deity}` : deity ? `
${deity.slice(3)}` : '';
  const attrs = p.attrs ? `\n${ATTRS.map((a) => `${a.short} ${p.attrs[a.id]} (${signed(attrMod(p.attrs[a.id]))})`).join(' · ')}` : '';
  return `${origin}${c.name} · Nível ${p.lv} · XP ${p.xp}/${xpNeed(p.lv)}${subLine}${attrs}
Vida ${p.hp}/${p.mhp} · Mana ${p.mp}/${p.mmp}
Ataque ${pAtk()} · Defesa ${pDef()} · Magia ${pMag()} · Agilidade ${pSpd()}
Arma: ${p.equip.arma ? EQUIPS[p.equip.arma].name : 'mãos nuas'} · Armadura: ${p.equip.armadura ? EQUIPS[p.equip.armadura].name : 'nenhuma'}
Habilidades: ${sk}`;
}

async function openMenu() {
  while (true) {
    const pts = pointsLeft();
    const c = await UI.choose('Menu', '', ['Status', 'Inventário', `Perícias e talentos${pts ? ` (${pts}!)` : ''}`, 'Aparência', 'Log de combate', 'Voltar ao jogo'], { cancel: true });
    if (c === 4) { toggleLog(true); return; }
    if (c === 0) await UI.say(G.player.name, statusText());
    else if (c === 1) { await openCharPanel('equip'); return; }
    else if (c === 2) { await openCharPanel(G.player.skillPts || !G.player.talentPts ? 'pericias' : 'talentos'); return; }
    else if (c === 3) { await editAppearance(); return; }
    else return;
  }
}

// =====================================================================
// NPCs e história
// =====================================================================
const NPC_TALK = {
  async anciao() {
    const f = G.flags;
    const p = G.player;
    const N = 'Ancião Odo';
    if (f.fim) {
      return UI.say(N, f.final === 'heroi'
        ? 'A Chama brilha forte graças a você. Lumenvale nunca vai esquecer.'
        : 'A vila está segura. Obrigado... de verdade.');
    }
    if (f.chama) return ending();
    if (!f.missao) {
      await UI.say(N, `${p.name}... que bom que veio. Você sentiu o frio desta manhã, não sentiu?`);
      await UI.say(N, 'A Chama do Farol, que protege Lumenvale das trevas há gerações, foi roubada. Rastros de sombra levam até a caverna a sudeste.');
      await UI.say(N, 'Dizem que uma criatura chamada Vorgath se esconde no quinto andar, devorando a luz.');
      const c = await UI.choose(N, 'Você nos ajudaria?', ['Eu vou trazer a Chama de volta.', 'Quanto vocês pagam?', 'Preciso pensar.']);
      if (c === 0) {
        f.missao = 'heroi';
        addItem('pocao', 2);
        await UI.say(N, 'Coragem não falta a você! Leve estas duas Poções.');
        await UI.say(null, 'Você recebeu 2 Poções.');
      } else if (c === 1) {
        f.missao = 'mercenario';
        p.gold += 60;
        updateHud();
        await UI.say(N, '...Não temos muito. Aqui estão 60 moedas agora, e mais quando a Chama voltar.');
        await UI.say(null, 'Você recebeu 60 de ouro.');
      } else {
        return UI.say(N, 'Entendo. Mas não demore... o frio aumenta a cada noite.');
      }
      return UI.say(N, 'A Curandeira Iris deixa você descansar e registrar sua jornada. A Mercadora Lia vende suprimentos. Boa sorte.');
    }
    return UI.say(N, G.deepest > 1
      ? `Você já chegou ao andar ${G.deepest}. Vorgath espera no andar ${LAST_FLOOR}. Não desista.`
      : 'A caverna fica a sudeste, depois do guarda. Volte sempre que precisar descansar.');
  },

  async mercadora() {
    const N = 'Mercadora Lia';
    const p = G.player;
    const stock = [
      'pocao', 'eter', 'elixir', 'bomba', 'corda',
      'espadaCurta', 'espadaFerro', 'machadinha', 'macaFerro', 'machadoGrande', 'arcoCurto', 'arcoLongo', 'cajadoArcano', 'laminaRunica',
      'broquel', 'escudoAco', 'gibao', 'couroBatido', 'cota', 'placas', 'elmo', 'capuz', 'capaSombras',
      'luvasCouro', 'manoplas', 'botasCouro', 'botasVento', 'colarDente', 'amuleto', 'anelForca', 'anelProtecao', 'anelArcano',
      'mochila', 'mochilaGrande', 'algibeiraDupla',
    ];
    // Carisma dá desconto (5% por ponto de modificador)
    const disc = clamp(pMod('car'), -2, 5) * 0.05 + pm('shop');
    const price = (id) => Math.max(1, Math.round(itemDef(id).price * (1 - disc)));
    const sellPrice = (id) => Math.max(1, Math.floor(itemDef(id).price * (0.4 + Math.max(0, disc) / 2)));
    const owned = (id) => countItem(id) + Object.values(p.equip).filter((e) => e === id).length;

    const shopBuy = async () => {
      while (true) {
        const labels = stock.map((id) => {
          const have = owned(id);
          return { label: `${itemDef(id).name} · ${price(id)}g${have ? ` (tem ${have})` : ''}`, disabled: p.gold < price(id) };
        });
        labels.push('Voltar');
        const i = await UI.choose(N, '', labels, {
          cancel: true,
          onFocus: (i) => {
            if (i >= stock.length) return UI.setText(`Seu ouro: ${p.gold}`);
            const id = stock[i];
            const d = itemDef(id);
            if (!isGear(id)) return UI.setText(`${d.desc} Seu ouro: ${p.gold}`);
            const cur = p.equip[d.slot === 'anel' ? 'anel1' : d.slot];
            const now = cur ? ` Atual: ${EQUIPS[cur].name} (${gearStatText(cur)}).` : '';
            UI.setText(`${GEAR_TYPE[d.slot]}: ${gearStatText(id)}.${now} Seu ouro: ${p.gold}`);
          },
        });
        if (i < 0 || i === stock.length) return;
        const id = stock[i];
        const d = itemDef(id);
        if (p.gold < price(id)) { await UI.say(N, 'Hmm, você não tem ouro suficiente para isso.'); continue; }
        if (addItem(id) > 0) { await UI.say(N, 'Sua mochila está cheia! Venda alguma coisa ou arrume uma mochila maior.'); continue; }
        p.gold -= price(id);
        updateHud();
        if (isGear(id)) await UI.say(N, `Ótima escolha! ${d.name} está na sua mochila. Equipe pelo Inventário (Esc).`);
        else await UI.say(N, `Aqui está: ${d.name}.`, { auto: 900 });
      }
    };

    const shopSell = async () => {
      while (true) {
        const list = [];
        p.bag.forEach((s, key) => { if (s) list.push({ area: 'bag', key, s }); });
        p.pouch.forEach((s, key) => { if (s) list.push({ area: 'pouch', key, s }); });
        if (!list.length) return UI.say(N, 'Você não tem nada guardado para vender. O que está equipado precisa ir para a mochila antes.');
        const labels = list.map(({ s }) => `${itemDef(s.id).name}${s.n > 1 ? ` x${s.n}` : ''} · ${sellPrice(s.id)}g`);
        labels.push('Voltar');
        const i = await UI.choose(N, '', labels, {
          cancel: true,
          onFocus: (i) => {
            if (i >= list.length) return UI.setText(`Seu ouro: ${p.gold}`);
            const id = list[i].s.id;
            UI.setText(`${isGear(id) ? `${gearStatText(id)}.` : itemDef(id).desc} Seu ouro: ${p.gold}`);
          },
        });
        if (i < 0 || i === list.length) return;
        const it = list[i];
        const g = sellPrice(it.s.id);
        const name = itemDef(it.s.id).name;
        removeAt(it.area, it.key, 1);
        p.gold += g;
        updateHud();
        await UI.say(N, `Fechado: ${name} por ${g} de ouro.`, { auto: 900 });
      }
    };

    if (disc > 0) await UI.say(N, `Gostei de você. ${Math.round(disc * 100)}% de desconto em tudo!`, { auto: 1300 });
    await UI.say(N, 'Bem-vindo! Tenho de tudo um pouco para quem vai descer naquela caverna.');
    while (true) {
      const m = await UI.choose(N, `Seu ouro: ${p.gold}`, ['Comprar', 'Vender', 'Sair'], { cancel: true });
      if (m < 0 || m === 2) return UI.say(N, 'Volte sempre!');
      if (m === 0) await shopBuy();
      else await shopSell();
    }
  },

  async curandeira() {
    const N = 'Curandeira Iris';
    const p = G.player;
    const c = await UI.choose(N, 'Precisa de cuidados? Descansar aqui é de graça.', ['Descansar e salvar o jogo', 'Conversar', 'Sair'], { cancel: true });
    if (c === 0) {
      p.hp = p.mhp;
      p.mp = p.mmp;
      updateHud();
      const ok = saveGame();
      await UI.say(N, 'Pronto, energias renovadas.');
      return UI.say(null, ok ? 'Vida e mana restauradas. Jogo salvo.' : 'Vida e mana restauradas. (Não foi possível salvar neste navegador.)');
    }
    if (c === 1) return UI.say(N, pick(TIPS));
  },

  async crianca() {
    const N = 'Tico';
    const f = G.flags;
    if (f.gato === 'feito') return UI.say(N, 'O Pipoca dormiu o dia inteiro em cima do meu travesseiro. Valeu de novo!');
    if (f.comGato) {
      f.gato = 'feito';
      f.comGato = false;
      addItem('elixir');
      G.player.gold += 50;
      updateHud();
      await UI.say(N, 'PIPOCA!! Você achou ele!');
      await UI.say(N, 'Toma, é o Elixir que meu avô guardava. E as minhas economias!');
      return UI.say(null, 'Você recebeu 1 Elixir e 50 de ouro.');
    }
    if (f.gato === 'aceito') return UI.say(N, 'O Pipoca deve estar no segundo andar da caverna... ele sempre vai atrás dos morcegos.');
    await UI.say(N, 'Meu gatinho, o Pipoca, entrou na caverna atrás de um morcego e não voltou...');
    const c = await UI.choose(N, 'Você pode procurar ele?', ['Claro, vou encontrá-lo.', 'Agora não posso.']);
    if (c === 0) {
      f.gato = 'aceito';
      return UI.say(N, 'Obrigado! Acho que ele está no segundo andar.');
    }
    return UI.say(N, 'Tá bom... se mudar de ideia, me avisa.');
  },

  async guarda() {
    const N = 'Guarda Bruno';
    const f = G.flags;
    if (!f.missao) return UI.say(N, 'A caverna está perigosa demais. Só deixo passar quem tiver falado com o Ancião Odo.');
    if (!f.guardaPresente) {
      f.guardaPresente = true;
      addItem('pocao');
      await UI.say(N, 'Então o Ancião confia em você. Pegue esta Poção, por conta da guarda.');
      return UI.say(null, 'Você recebeu 1 Poção.');
    }
    if (f.chama) return UI.say(N, 'Você conseguiu mesmo! Pode descer quando quiser, mas cuidado: os monstros não foram embora.');
    return UI.say(N, pick(TIPS));
  },
};

async function bossEncounter(en) {
  const p = G.player;
  if (!G.flags.vorgathFalou) {
    G.flags.vorgathFalou = true;
    await UI.say('Vorgath', 'Mais um mortal atrás da Chama? Ela já é minha. Cada brasa dela me alimenta.');
    const c = await UI.choose('Vorgath', 'Fale, antes que eu apague você também.', ['Devolva a Chama!', 'Por que você a roubou?']);
    if (c === 1) {
      await UI.say('Vorgath', 'Enquanto a Chama brilha, as sombras definham. Sem ela, eu sou eterno. Uma troca justa, não acha?');
      await UI.say(p.name, 'Não.');
    } else {
      await UI.say('Vorgath', 'Venha buscá-la, então!');
    }
  } else {
    await UI.say('Vorgath', 'Voltou? Desta vez não há para onde correr.');
  }
  removeEntity(en);
  const res = await startCombat(null, { units: [{ id: 'vorgath', at: { x: en.x, y: en.y } }] });
  if (res === 'lose') return gameOver();
  if (res !== 'win') return;
  G.flags.chama = true;
  G.map.name += ' · Chama recuperada';
  updateHud();
  await UI.say(null, 'Vorgath se desfaz em fumaça. Entre as cinzas, a Chama do Farol volta a brilhar.');
  return UI.say(null, 'Você guarda a Chama com cuidado. Hora de voltar à vila e falar com o Ancião.');
}

async function ending() {
  const f = G.flags;
  const p = G.player;
  const N = 'Ancião Odo';
  await UI.say(N, 'Essa luz... é a Chama! Você conseguiu!');
  await UI.say(null, 'Você entrega a Chama ao Ancião. Ela sobe até o Farol e a vila inteira se ilumina.');
  if (f.missao === 'mercenario') {
    await UI.say(N, 'Prometemos pagar. Juntamos tudo o que a vila tinha: 300 moedas.');
    const c = await UI.choose(N, 'São suas.', ['Aceitar o pagamento.', 'Guardem para reconstruir a vila.']);
    if (c === 0) {
      p.gold += 300;
      f.final = 'mercenario';
      await UI.say(N, 'Um trato é um trato. Obrigado.');
    } else {
      f.final = 'heroi';
      await UI.say(N, 'Você veio pelo ouro, mas sai daqui como herói. Obrigado.');
    }
  } else {
    f.final = 'heroi';
    p.gold += 150;
    await UI.say(N, 'Tome estas 150 moedas. E, a partir de hoje, o título de Guarda da Chama.');
  }
  f.fim = true;
  updateHud();
  saveGame();
  const text = f.final === 'heroi'
    ? `A Chama do Farol volta a iluminar Lumenvale, e o nome de ${p.name} passa a ser contado em volta das fogueiras.`
    : `A Chama volta ao Farol e ${p.name} parte com o bolso cheio. Na vila, contam a história de quem salvou todos por 360 moedas.`;
  const extra = `\n\nNível ${p.lv} · ${p.gold} de ouro${f.gato === 'feito' ? ' · Pipoca resgatado' : ''}`;
  showEnd('Fim', text + extra, [
    { label: 'Continuar explorando', fn: () => { hideEnd(); G.scene = 'explore'; } },
    { label: 'Voltar ao título', fn: () => location.reload() },
  ]);
}

function gameOver() {
  const buttons = [];
  if (readSave()) buttons.push({ label: 'Carregar jogo salvo', fn: () => { hideEnd(); loadGame(); } });
  buttons.push({ label: 'Voltar ao título', fn: () => location.reload() });
  showEnd('Você caiu...', 'As sombras da caverna te envolvem. Mas toda lenda merece uma segunda chance.', buttons);
}

// =====================================================================
// Novo jogo
// =====================================================================
// Cria o jogador a partir da ficha montada na tela de criação
function createCharacter(spec) {
  const fin = finalAttrs(spec.attrs, spec.race, spec.subrace, spec.cls);
  const st = deriveStats(spec.cls, spec.race, fin, collectMods(spec));
  const p = {
    name: spec.name || pick(RANDOM_NAMES), cls: spec.cls, sub: spec.sub, race: spec.race, subrace: spec.subrace,
    bg: spec.bg, deity: spec.deity || 'nenhuma', attrs: fin, look: { ...spec.look },
    lv: 1, xp: 0, ...st, hp: st.mhp, mp: st.mmp,
    gold: 30 + Math.max(0, attrMod(fin.car)) * 10,
  };
  // Itens e ouro do antecedente
  const bg = spec.bg;
  const items = { pocao: 2, eter: 1, corda: 1 };
  if (bg === 'erudito') items.eter += 2;
  if (bg === 'eremita') items.eter += 2;
  if (bg === 'criminoso') p.gold += 80;
  if (bg === 'nobre') p.gold += 120;
  if (bg === 'artista') p.gold += 30;
  if (bg === 'charlatao') { p.gold += 50; items.bomba = 2; }
  if (bg === 'orfao') items.bomba = 1;
  if (bg === 'acolito') items.pocao += 3;
  setupInventory(p, startingEquip(spec.cls, bg), items);
  ensureProgress(p);
  // A arma da classe trocada pelo antecedente fica guardada na mochila
  const kit = (STARTING_KIT[spec.cls] || {}).arma;
  if (bg === 'artesao' && kit && kit !== p.equip.arma) addItem(kit, 1, p);
  G.player = p;
  G.goldShown = undefined;
  G.hudHp = undefined;
  G.flags = {};
  G.deepest = 1;
  G.cave = null; // nova semente: cavernas novas para cada personagem
  loadVillage(14, 12);
  G.facing = { x: 0, y: -1 };
}

// Atalho (usado pelos testes): personagem padrão da classe
function newGame(name, cls) {
  createCharacter({ ...defaultSpec(cls), name });
}

async function editAppearance() {
  const p = G.player;
  const race = p.race || 'humano';
  const spec = { name: p.name, cls: p.cls, sub: p.sub, race, subrace: p.subrace || firstSub(race), bg: p.bg || 'soldado', deity: p.deity || 'nenhuma', attrs: {}, look: { ...(p.look || defaultLook(p.cls, race)) } };
  const res = await openCreator('edit', spec);
  if (res) {
    p.name = res.name || p.name;
    p.look = { ...res.look };
    updateHud();
    saveGame();
  }
}

async function startNewGame(spec) {
  $('title').hidden = true;
  await fadeTo(1, 300);
  createCharacter(spec);
  G.scene = 'explore';
  $('hud').hidden = false;
  updateHud();
  await fadeTo(0, 600);
  banner('Vila de Lumenvale', '#ffe9a8', 1600);
  await runAction(async () => {
    await UI.say(null, 'Lumenvale sempre foi uma vila de noites claras, graças à Chama do Farol.');
    await UI.say(null, 'Mas esta manhã o Farol amanheceu apagado, e um frio estranho sobe da caverna a sudeste.');
    await UI.say(null, 'O Ancião Odo está na praça, logo acima. Vá falar com ele.');
  });
}

// =====================================================================
// Controles
// =====================================================================
const KEYMAP = {
  ArrowUp: 'up', w: 'up', W: 'up',
  ArrowDown: 'down', s: 'down', S: 'down',
  ArrowLeft: 'left', a: 'left', A: 'left',
  ArrowRight: 'right', d: 'right', D: 'right',
  Enter: 'ok', ' ': 'ok', z: 'ok', Z: 'ok',
  Escape: 'back', x: 'back', X: 'back', m: 'back', M: 'back',
  f: 'end', F: 'end',
  l: 'log', L: 'log',
  i: 'inv', I: 'inv',
};
for (let i = 1; i <= 9; i++) KEYMAP[String(i)] = `h${i - 1}`;
KEYMAP['0'] = 'h9';

function press(k, repeat) {
  if (UI.active) { UI.key(k, repeat); return; }
  // Painel do log: L abre/fecha, Esc fecha
  if (k === 'log' && !repeat && G.player) { toggleLog(); return; }
  if (k === 'back' && logOpen) { toggleLog(false); return; }
  if (G.scene === 'combat') { combatKey(k, repeat); return; }
  if (G.scene !== 'explore') return;
  if (DIRS[k]) {
    if (!repeat && !G.held.includes(k)) G.held.push(k);
  } else if (!repeat && !G.busy) {
    if (k === 'ok') runAction(interactFacing);
    else if (k === 'back') runAction(openMenu);
    else if (k === 'inv' && G.player) runAction(() => openCharPanel(pointsLeft() ? (G.player.skillPts ? 'pericias' : 'talentos') : 'equip'));
  }
}
function release(k) {
  G.held = G.held.filter((h) => h !== k);
}

document.addEventListener('keydown', (e) => {
  const tag = e.target && e.target.tagName;
  if (tag === 'INPUT') return;
  if (tag === 'BUTTON' && e.target.closest('.panel-screen')) return;
  if (G.scene === 'creator' || G.scene === 'panel') return;
  const k = KEYMAP[e.key];
  if (!k) return;
  e.preventDefault();
  press(k, e.repeat);
});
document.addEventListener('keyup', (e) => {
  const k = KEYMAP[e.key];
  if (k) release(k);
});
window.addEventListener('blur', () => { G.held = []; });

for (const btn of document.querySelectorAll('#touch button')) {
  const k = btn.dataset.k;
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); press(k, false); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(ev, () => release(k));
}

// =====================================================================
// Loop principal
// =====================================================================
function update(dt, t) {
  updateFX(dt);
  updateHudFrame(dt, t);
  ambientParticles(dt);
  if (G.scene === 'title') {
    G.cam.x = (14.5 + Math.sin(t * 0.12) * 8) * TILE;
    G.cam.y = (11 + Math.cos(t * 0.09) * 4) * TILE;
    return;
  }

  const free = G.scene === 'explore' && !G.busy && !UI.active && G.map;
  if (free) {
    movePlayer(dt);
    if (G.map.type === 'dungeon' && !G.busy) updateEnemies(dt);
    G.near = findNear();
  } else {
    G.moving = false;
    if (!G.busy) G.near = null;
  }

  if (G.combat) combatUpdate(dt);

  // Câmera acompanha com suavidade (em combate, mira em quem está agindo)
  const f = G.combat && G.focus ? G.focus : G;
  const c = Math.min(1, dt * (G.combat ? 5 : 7));
  G.cam.x += (f.px - G.cam.x) * c;
  G.cam.y += (f.py - 16 - G.cam.y) * c;
}

function render(t) {
  if (G.map) drawMap(ctx, t);
}

canvas.addEventListener('click', (e) => {
  if (G.scene !== 'combat' || !G.lastCam) return;
  const r = canvas.getBoundingClientRect();
  const wx = ((e.clientX - r.left) * VW) / r.width + G.lastCam.x;
  const wy = ((e.clientY - r.top) * VH) / r.height + G.lastCam.y;
  combatClick(wx, wy);
});

// Resolução interna: nítida em telas grandes, mais leve se o computador sofrer
function setRes(r) {
  if (r === RES && canvas.width === VW * r) return;
  RES = r;
  canvas.width = Math.round(VW * r);
  canvas.height = Math.round(VH * r);
  if (G.map) G.map.layer = null; // repinta o cenário na nova resolução
}
function pickRes() {
  const shown = canvas.clientWidth || VW;
  const want = (shown * (window.devicePixelRatio || 1)) / VW;
  return clamp(Math.ceil(want * 2) / 2, 1, 2);
}
setRes(pickRes());
const perf = { n: 0, sum: 0, lowered: false };
window.addEventListener('resize', () => { if (!perf.lowered) setRes(pickRes()); });

let lastFrame = performance.now();
function frame(now) {
  const raw = now - lastFrame;
  const dt = clamp(raw / 1000, 0, 0.05); // o 1º quadro pode vir com tempo anterior
  lastFrame = now;
  // Mede uns 3 segundos de jogo; abaixo de ~40 fps, reduz a resolução
  if (G.scene === 'explore' || G.scene === 'combat') {
    if (raw > 0 && raw < 250) { perf.n++; perf.sum += raw; }
    if (perf.n >= 180) {
      if (perf.sum / perf.n > 25 && RES > 1) { setRes(Math.max(1, RES - 0.5)); perf.lowered = true; }
      perf.n = 0;
      perf.sum = 0;
    }
  }
  const t = now / 1000;
  update(dt, t);
  render(t);
  requestAnimationFrame(frame);
}

// =====================================================================
// Início
// =====================================================================
UI.init();
G.map = buildVillage();

$('btn-continue').disabled = !readSave();
$('btn-continue').addEventListener('click', (e) => {
  e.currentTarget.blur();
  $('title').hidden = true;
  if (!loadGame()) $('title').hidden = false;
});
$('btn-new').addEventListener('click', async (e) => {
  e.currentTarget.blur();
  $('title').hidden = true;
  const spec = await openCreator('new', defaultSpec('guerreiro'));
  if (spec) startNewGame(spec);
  else {
    $('title').hidden = false;
    $('btn-new').focus();
  }
});
$('btn-new').focus();

requestAnimationFrame(frame);
