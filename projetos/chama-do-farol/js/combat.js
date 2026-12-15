'use strict';

// =====================================================================
// Combate tático por turnos no próprio mapa.
// Iniciativa (d20), Ação + Ação Bônus + Movimento por turno, rolagens
// d20 contra CA, alcance, linha de visão, áreas e ataques de oportunidade.
// =====================================================================

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const d20 = () => rand(1, 20);
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const tkey = (t) => `${t.x},${t.y}`;
const tileCenter = (t) => ({ x: (t.x + 0.5) * TILE, y: (t.y + 1) * TILE - 4 });
const DIR4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function physDamage(atk, power, def) {
  return Math.max(1, Math.round(atk * power * randf(0.85, 1.15) * 30 / (30 + def)));
}
function magDamage(mag, power, def) {
  return Math.max(1, Math.round(mag * power * randf(0.9, 1.1) * 30 / (30 + def * 0.5)));
}

const ACTIONS = {
  esquivar: { name: 'Esquivar', short: 'Esquivar', desc: 'Até o seu próximo turno, os inimigos atacam você com desvantagem.' },
  disparada: { name: 'Disparada', short: 'Disparada', desc: 'Ganha movimento extra igual ao seu movimento normal.' },
  desengajar: { name: 'Desengajar', short: 'Desengajar', desc: 'Neste turno você se afasta dos inimigos sem sofrer ataques de oportunidade.' },
};

// ---------- Combatentes (o jogador ou uma unidade inimiga) ----------
const isPlayer = (c) => c === G.combat.player;
const cname = (c) => (isPlayer(c) ? G.player.name : c.name);
const cpos = (c) => (isPlayer(c) ? G.tile : c);
const cbody = (c) => (isPlayer(c) ? G : c);
const calive = (c) => (isPlayer(c) ? G.player.hp > 0 : !c.dead);
// CA = 10 + defesa/3 + Destreza. Acerto = nível/2 + atributo principal da classe.
// (Saves antigos, sem atributos, usam o bônus fixo de antes.)
const playerAC = () => 10 + Math.floor(pDef() / 3) + Math.max(-1, pMod('des'));
const primaryMod = () => pMod(CLASS_PRIMARY[G.player.cls]);
const playerHit = () => (G.player.attrs ? 1 + primaryMod() : 3) + Math.floor(G.player.lv / 2) + pm('hit');
const playerCritMin = () => Math.max(15, CLASSES[G.player.cls].critMin - pm('crit'));
const liveUnits = () => G.combat.units.filter((u) => !u.dead);

function hitChance(bonus, ac, disadv) {
  const p = clamp((21 - (ac - bonus)) / 20, 0.05, 0.95);
  return disadv ? p * p : p;
}

function rollAttack(bonus, ac, { disadv = false, critMin = 20, lucky = false } = {}) {
  let a = d20();
  if (lucky && a === 1) a = d20(); // Pequenino sortudo
  const b = d20();
  const roll = disadv ? Math.min(a, b) : a;
  const crit = roll >= critMin;
  const hit = roll !== 1 && (crit || roll + bonus >= ac);
  return { roll, a, b, total: roll + bonus, hit, crit: hit && crit, disadv };
}

function logRoll(att, def, r, bonus, ac) {
  const dice = r.disadv ? `d20 ${r.roll} (desvantagem: ${r.a} e ${r.b})` : `d20 ${r.roll}`;
  const res = r.roll === 1 ? 'falha crítica' : r.crit ? 'CRÍTICO!' : r.hit ? 'acerto' : 'erro';
  log(`${att} → ${def}: ${dice} + ${bonus} = ${r.total} vs CA ${ac}: ${res}`, r.crit ? 'crit' : r.hit ? 'hit' : 'miss');
}

// =====================================================================
// Ocupação do grid
// =====================================================================
function blockedTile(t, mover) {
  const map = G.map;
  if (!isWalkable(map, t.x, t.y)) return true;
  if (mover !== 'player' && t.x === G.tile.x && t.y === G.tile.y) return true;
  for (const e of map.entities) {
    if (e === mover || (e.type === 'unit' && e.dead)) continue;
    if (e.x === t.x && e.y === t.y) return true;
  }
  return false;
}

function nearestFree(start, taken) {
  const seen = new Set([tkey(start)]);
  const q = [start];
  while (q.length) {
    const c = q.shift();
    if (!blockedTile(c, null) && !taken.has(tkey(c))) return c;
    for (const [dx, dy] of DIR4) {
      const n = { x: c.x + dx, y: c.y + dy };
      if (seen.has(tkey(n)) || !isWalkable(G.map, n.x, n.y)) continue;
      seen.add(tkey(n));
      q.push(n);
    }
  }
  return null;
}

function makeUnit(id, at, count, seen) {
  const b = ENEMIES[id];
  seen[id] = (seen[id] || 0) + 1;
  const suffix = count[id] > 1 ? ` ${'ABCDEFGHIJ'[seen[id] - 1] || seen[id]}` : '';
  const c = tileCenter(at);
  return {
    ...b, type: 'unit', id, name: b.name + suffix, hp: b.hp, mhp: b.hp,
    x: at.x, y: at.y, px: c.x, py: c.y, goal: null,
    poison: 0, reaction: true, dead: false, flash: 0, idSeed: Math.random() * 10,
  };
}

// =====================================================================
// Início e fim do combate
// =====================================================================
async function startCombat(trigger, opts = {}) {
  const map = G.map;
  G.scene = 'combat';
  G.moving = false;
  G.held = [];
  G.near = null;
  G.tile = tileOf(G.px, G.py);
  G.goal = tileCenter(G.tile);

  const C = G.combat = {
    units: [], order: [], cur: null, round: 1, res: null, mode: 'none',
    entry: null, targets: [], ti: 0, busy: false, buffs: {}, uses: {}, dodge: false, disengage: false,
    xp: 0, gold: 0, reach: null, endTurn: null, escaped: false, floaters: [], hurt: 0,
    player: { reaction: true },
  };

  // Quem entra na luta: o grupo que te viu + grupos próximos e visíveis.
  const spawns = (opts.units || []).map((u) => ({ id: u.id, at: u.at }));
  for (const e of [...map.entities]) {
    if (e.type !== 'enemy') continue;
    const t = tileOf(e.px, e.py);
    const joins = e === trigger || (map.vis[t.y * map.w + t.x] && cheb(t, G.tile) <= 7 && !(e.stun > 0));
    if (!joins) continue;
    removeEntity(e);
    for (const id of e.group) spawns.push({ id, at: t });
  }

  const count = {};
  const seen = {};
  for (const s of spawns) count[s.id] = (count[s.id] || 0) + 1;
  const taken = new Set();
  for (const s of spawns) {
    const at = nearestFree(s.at, taken);
    if (!at) continue;
    taken.add(tkey(at));
    C.units.push(makeUnit(s.id, at, count, seen));
  }
  map.entities.push(...C.units);

  C.player.init = d20() + Math.floor(pSpd() / 3);
  for (const u of C.units) u.init = d20() + Math.floor(u.spd / 3);
  C.order = [C.player, ...C.units].sort((a, b) => b.init - a.init || (isPlayer(a) ? -1 : 1));

  showCombatUI(true);
  banner('Combate!', '#ff6b6b', 1100);
  shake(4);
  for (const u of C.units) emit(u.px, u.py - 10, { n: 10, color: ['#ff6b6b', '#ffffff'], glow: true, speed: 60, life: 0.5, size: 2 });
  log(`Combate · ${G.map.name}`, 'sep');
  log(`Iniciativa (d20 + agilidade): ${C.order.map((c) => `${cname(c)} ${c.init}`).join(', ')}.`);
  log('Rodada 1', 'round');
  await sleep(900);

  let result = null;
  while (!result) {
    for (const actor of [...C.order]) {
      if (!calive(actor)) continue;
      C.cur = actor;
      renderInitiative();
      if (isPlayer(actor)) await playerTurn();
      else await enemyTurn(actor);
      result = checkEnd();
      if (result) break;
    }
    C.round++;
    if (!result) log(`Rodada ${C.round}`, 'round');
  }
  return finishCombat(result);
}

function checkEnd() {
  const C = G.combat;
  if (G.player.hp <= 0) return 'lose';
  if (!liveUnits().length) return 'win';
  if (C.escaped) return 'escape';
  return null;
}

async function finishCombat(result) {
  const C = G.combat;
  const map = G.map;
  C.mode = 'none';
  G.focus = null;
  if (G.goal) { G.px = G.goal.x; G.py = G.goal.y; G.goal = null; }
  await sleep(400);
  showCombatUI(false);
  log(result === 'win' ? 'Vitória!' : result === 'escape' ? 'Você fugiu do combate.' : 'Derrota...', result === 'win' ? 'hit' : 'miss');
  if (result === 'lose') return 'lose';

  map.entities = map.entities.filter((e) => e.type !== 'unit');
  if (result === 'escape') {
    for (const u of liveUnits()) {
      if (u.id === 'vorgath') map.entities.push({ type: 'boss', x: u.x, y: u.y, shape: 'boss', color: u.color });
      else if (u.id !== 'sombra') {
        map.entities.push({
          type: 'enemy', x: u.x, y: u.y, px: u.px, py: u.py, group: [u.id], shape: u.shape, color: u.color,
          stun: 3, vx: 0, vy: 0, wt: 0, idSeed: u.idSeed,
        });
      }
    }
  }
  G.scene = 'explore';
  G.combat = null;
  G.safe = 1.5;
  G.tile = tileOf(G.px, G.py);
  G.prevTile = G.tile;

  if (result === 'escape') await UI.say(null, 'Você escapou do combate.');
  if (result === 'win' && (C.xp || C.gold)) {
    G.player.gold += C.gold;
    let text = `Vitória! +${C.xp} XP, +${C.gold} de ouro.`;
    if (Math.random() < 0.25) { addItem('pocao'); text += ' Encontrou uma Poção!'; }
    updateHud();
    await UI.say(null, text);
    for (const line of gainXP(C.xp)) await UI.say(null, line);
  }
  updateHud();
  return result;
}

// =====================================================================
// Turno do jogador
// =====================================================================
function playerTurn() {
  const C = G.combat;
  C.res = { move: CLASSES[G.player.cls].move + pm('move'), action: 1, bonus: 1 };
  // Regeneração (subclasse, raça ou divindade)
  const regen = pm('regen');
  if (regen && G.player.hp < G.player.mhp) {
    const h = Math.min(regen, G.player.mhp - G.player.hp);
    G.player.hp += h;
    floatAt(G, `+${h}`, '#7dff9b');
    updateHud();
  }
  C.dodge = false;
  C.disengage = false;
  C.sneakUsed = false;
  C.player.reaction = true;
  for (const [stat, b] of Object.entries(C.buffs)) {
    if (--b.turns <= 0) { delete C.buffs[stat]; log(`${b.name} perdeu o efeito.`); }
  }
  C.mode = 'idle';
  G.focus = null;
  banner('Seu turno', '#ffcf5a', 900);
  const done = new Promise((res) => { C.endTurn = res; });
  computeReach();
  renderHotbar();
  return done;
}

function endPlayerTurn() {
  const C = G.combat;
  if (!C || !C.endTurn) return;
  const map = G.map;
  const far = liveUnits().every((u) => cheb(u, G.tile) > 8 || !map.vis[u.y * map.w + u.x]);
  if (far && liveUnits().length) C.escaped = true;
  const r = C.endTurn;
  C.endTurn = null;
  C.mode = 'none';
  C.reach = null;
  renderHotbar();
  r();
}

async function busyRun(fn) {
  const C = G.combat;
  C.busy = true;
  renderHotbar();
  try {
    await fn();
  } catch (err) {
    console.error(err);
  } finally {
    if (G.combat === C) {
      C.busy = false;
      if (checkEnd()) endPlayerTurn();
      else if (C.endTurn) { computeReach(); renderHotbar(); }
    }
  }
}

function combatKey(k, repeat) {
  const C = G.combat;
  if (!C || !C.endTurn || C.busy) return;
  if (C.mode === 'target') {
    if (repeat) return;
    if (k === 'left' || k === 'up') cycleTarget(-1);
    else if (k === 'right' || k === 'down') cycleTarget(1);
    else if (k === 'ok') confirmTarget();
    else if (k === 'back') cancelTarget();
    return;
  }
  if (DIRS[k]) { busyRun(() => playerStep(DIRS[k][0], DIRS[k][1])); return; }
  if (repeat) return;
  if (k === 'end') endPlayerTurn();
  else if (k[0] === 'h') selectEntry(Number(k.slice(1)));
}

function computeReach() {
  const C = G.combat;
  const start = G.tile;
  const dist = new Map([[tkey(start), 0]]);
  const prev = new Map();
  const q = [start];
  while (q.length) {
    const c = q.shift();
    const d = dist.get(tkey(c));
    if (d >= C.res.move) continue;
    for (const [dx, dy] of DIR4) {
      const n = { x: c.x + dx, y: c.y + dy };
      const k = tkey(n);
      if (dist.has(k) || blockedTile(n, 'player')) continue;
      dist.set(k, d + 1);
      prev.set(k, c);
      q.push(n);
    }
  }
  C.reach = { dist, prev };
}

async function stepBody(b, tile, ms = 130) {
  b.goal = tileCenter(tile);
  if (b !== G) { b.x = tile.x; b.y = tile.y; }
  await sleep(ms);
}

async function lunge(b, from, to) {
  const c = tileCenter(from);
  const t = tileCenter(to);
  const d = Math.hypot(t.x - c.x, t.y - c.y) || 1;
  b.goal = { x: c.x + ((t.x - c.x) / d) * 9, y: c.y + ((t.y - c.y) / d) * 9 };
  await sleep(90);
  b.goal = c;
  await sleep(70);
}

// Projétil de uma casa até outra (kind = tipo de animação, ver PROJ_STYLE)
function shoot(from, to, kind) {
  const a = tileCenter(from);
  const b = tileCenter(to);
  return fxProjectile(kind || 'arcane', { x: a.x, y: a.y - 16 }, { x: b.x, y: b.y - 14 });
}

const MELEE_COLOR = { heavy: '#ffd36b', holy: '#ffe066', poison: '#9be15d', spin: '#ffffff', slash: '#ffffff' };

function markAttack() {
  G.attackT = performance.now() / 1000;
}

function face(to) {
  const dx = to.x - G.tile.x;
  const dy = to.y - G.tile.y;
  if (Math.abs(dx) >= Math.abs(dy) && dx) G.facing = { x: Math.sign(dx), y: 0 };
  else if (dy) G.facing = { x: 0, y: Math.sign(dy) };
}

async function playerStep(dx, dy) {
  const C = G.combat;
  G.facing = { x: dx, y: dy };
  const to = { x: G.tile.x + dx, y: G.tile.y + dy };
  if (blockedTile(to, 'player')) return;
  if (C.res.move <= 0) { floatAt(G, 'Sem movimento', '#b9b0cf'); await sleep(200); return; }

  // Ataques de oportunidade de quem estava colado e deixa de estar
  if (!C.disengage) {
    for (const u of liveUnits()) {
      if (u.reaction && cheb(u, G.tile) <= 1 && cheb(u, to) > 1) {
        u.reaction = false;
        log(`${u.name} faz um ataque de oportunidade!`);
        await enemyAttack(u, meleeOf(u));
        if (G.player.hp <= 0) return;
      }
    }
  }
  C.res.move--;
  const from = G.tile;
  G.tile = to;
  await stepBody(G, to);
  G.prevTile = from;
  computeFOV(G.map, to.x, to.y);
}

async function walkPath(target) {
  const C = G.combat;
  const path = [];
  for (let c = target; c && tkey(c) !== tkey(G.tile); c = C.reach.prev.get(tkey(c))) path.unshift(c);
  for (const step of path) {
    if (G.player.hp <= 0 || !G.combat) return;
    await playerStep(step.x - G.tile.x, step.y - G.tile.y);
  }
}

// ---------- Barra de ações ----------
function buildEntries() {
  const C = G.combat;
  const p = G.player;
  const cls = CLASSES[p.cls];
  const list = [];
  const a = cls.attack;
  list.push({ label: a.short, name: a.name, desc: `Ataque básico (alcance ${a.range}).`, cost: 'action', mp: 0, range: a.range, target: 'one', kind: a.kind, power: a.power });
  for (const id of learnedSkills()) {
    const s = SKILLS[id];
    list.push({ ...s, label: s.short, cost: s.act, range: s.range || 0, skill: id });
  }
  list.push({ label: 'Itens', name: 'Itens', desc: 'Itens da algibeira usam a ação bônus; da mochila, a ação. Bomba sempre usa a ação.', cost: 'item' });
  for (const k of ['esquivar', 'disparada', 'desengajar']) {
    const ac = ACTIONS[k];
    list.push({ label: ac.short, name: ac.name, desc: ac.desc, cost: (p.cls === 'ladino' && k !== 'esquivar') || (p.cls === 'patrulheiro' && k === 'desengajar') ? 'bonus' : 'action', special: k });
  }
  list.push({ label: 'Fim do turno', name: 'Fim do turno', desc: 'Passa a vez (tecla F).', cost: 'none', end: true });

  const myTurn = C.endTurn && !C.busy;
  for (const e of list) {
    if (!myTurn) e.enabled = false;
    else if (e.end) e.enabled = true;
    else if (e.cost === 'item') e.enabled = consumableStacks().length > 0 && (C.res.action > 0 || C.res.bonus > 0);
    else e.enabled = C.res[e.cost] > 0 && p.mp >= (e.mp || 0) && !(e.perCombat && (C.uses[e.skill] || 0) >= e.perCombat);
  }
  return list;
}

function spend(e) {
  const C = G.combat;
  if (e.perCombat) C.uses[e.skill] = (C.uses[e.skill] || 0) + 1;
  if (e.cost === 'action' || e.cost === 'bonus') C.res[e.cost]--;
  if (e.mp) G.player.mp -= e.mp;
  if (e.item) { if (e.itemFrom) removeAt(e.itemFrom.area, e.itemFrom.key, 1); else consumeItem(e.item); }
  updateHud();
}

function selectEntry(i) {
  const C = G.combat;
  const e = C.entries && C.entries[i];
  if (!e || !e.enabled) return;
  if (e.end) return endPlayerTurn();
  if (e.cost === 'item') return busyRun(itemFlow);
  if (e.special || e.target === 'self' || e.target === 'around') return busyRun(() => execute(e, null));
  beginTarget(e);
}

function beginTarget(e, preselect) {
  const C = G.combat;
  const ts = liveUnits()
    .filter((u) => cheb(u, G.tile) <= e.range && lineClear(G.map, G.tile.x, G.tile.y, u.x, u.y))
    .sort((a, b) => cheb(a, G.tile) - cheb(b, G.tile));
  if (!ts.length) {
    floatAt(G, 'Nenhum alvo ao alcance', '#b9b0cf');
    return false;
  }
  C.mode = 'target';
  C.entry = e;
  C.targets = ts;
  C.ti = Math.max(0, preselect ? ts.indexOf(preselect) : 0);
  focusTarget();
  renderHotbar();
  return true;
}
function focusTarget() {
  const C = G.combat;
  const t = C.targets[C.ti];
  G.focus = { px: (G.px + t.px) / 2, py: (G.py + t.py) / 2 };
}
function cycleTarget(d) {
  const C = G.combat;
  C.ti = (C.ti + d + C.targets.length) % C.targets.length;
  focusTarget();
}
function confirmTarget() {
  const C = G.combat;
  const t = C.targets[C.ti];
  const e = C.entry;
  C.mode = 'idle';
  G.focus = null;
  busyRun(() => execute(e, t));
}
function cancelTarget() {
  const C = G.combat;
  C.mode = 'idle';
  C.entry = null;
  G.focus = null;
  renderHotbar();
}

// Custo de um item: algibeira = ação bônus, mochila = ação. Bomba sempre usa a ação.
function itemCost(st) {
  return ITEMS[st.stack.id].use === 'bomb' || st.area === 'bag' ? 'action' : 'bonus';
}

async function itemFlow() {
  const C = G.combat;
  const list = consumableStacks();
  const opts = list.map((st) => {
    const cost = itemCost(st);
    const where = st.area === 'pouch' ? 'algibeira' : 'mochila';
    return { label: `${ITEMS[st.stack.id].name} x${st.stack.n} · ${where} (${cost === 'action' ? 'ação' : 'bônus'})`, disabled: !C.res[cost] };
  });
  opts.push('Voltar');
  const i = await UI.choose(null, '', opts, {
    cancel: true,
    onFocus: (i) => UI.setText(i < list.length ? ITEMS[list[i].stack.id].desc : 'Dica: guarde poções na algibeira para usá-las com a ação bônus.'),
  });
  if (i < 0 || i === list.length) return;
  const st = list[i];
  const id = st.stack.id;
  const from = { area: st.area, key: st.key };
  if (ITEMS[id].use === 'bomb') {
    const e = { name: 'Bomba', label: 'Bomba', cost: 'action', range: 4, target: 'area', area: 1, fixed: ITEMS.bomba.amount, item: 'bomba', itemFrom: from };
    setTimeout(() => beginTarget(e), 0);
    return;
  }
  C.res[itemCost(st)]--;
  log(applyItem(id, from));
  await sleep(300);
}

async function execute(e, target) {
  const C = G.combat;
  const p = G.player;
  spend(e);

  if (e.special === 'esquivar') { C.dodge = true; floatAt(G, 'Esquivando', '#9ad0ff'); log(`${p.name} fica na defensiva.`); return sleep(300); }
  if (e.special === 'disparada') { C.res.move += CLASSES[p.cls].move; floatAt(G, 'Disparada!', '#9ad0ff'); log(`${p.name} corre: movimento extra.`); return sleep(300); }
  if (e.special === 'desengajar') { C.disengage = true; floatAt(G, 'Desengajado', '#9ad0ff'); log(`${p.name} recua com cuidado: sem ataques de oportunidade neste turno.`); return sleep(300); }

  if (e.kind === 'heal') {
    const real = Math.min(Math.round((pMag() * e.power + 8 + (e.healHp || 0) * p.mhp) * (1 + pm('heal'))), p.mhp - p.hp);
    p.hp += real;
    updateHud();
    floatAt(G, `+${real}`, '#7dff9b');
    fxHeal(G.px, G.py);
    log(`${p.name} usa ${e.name}: +${real} de vida.`);
    return sleep(500);
  }
  if (e.kind === 'buff') {
    const stats = e.stats || { [e.stat]: e.amount };
    const parts = [];
    for (const [stat, amount] of Object.entries(stats)) {
      C.buffs[stat] = { amount, turns: e.turns, name: e.name };
      parts.push(`${stat === 'atk' ? 'Ataque' : 'Defesa'} +${Math.round(amount * 100)}%`);
    }
    const color = stats.atk ? '#ffcf5a' : '#9ad0ff';
    floatAt(G, parts.join(' · '), color);
    fxBuff(G.px, G.py, color);
    log(`${p.name} usa ${e.name}: ${parts.join(', ').toLowerCase()} por ${e.turns} turnos.`);
    return sleep(500);
  }
  if (e.kind === 'dash') {
    C.res.move += e.amount;
    C.disengage = true;
    floatAt(G, `+${e.amount} movimento`, '#9ad0ff');
    emit(G.px, G.py - 8, { n: 14, color: ['#e6f6ff', '#9ad0ff'], glow: true, speed: 60, life: 0.5, size: 2 });
    log(`${p.name} usa ${e.name}: +${e.amount} de movimento e sem ataques de oportunidade.`);
    return sleep(300);
  }
  if (e.kind === 'steal') {
    face(target);
    markAttack();
    await lunge(G, G.tile, target);
    if (target.stolen) { log(`${target.name} não tem mais nada para roubar.`); return; }
    if (Math.random() < 0.65 + pm('steal')) {
      target.stolen = true;
      if (Math.random() < 0.35) { addItem('pocao'); floatAt(target, 'Poção!', '#ffcf5a'); log(`${p.name} roubou uma Poção de ${target.name}!`); }
      else { const g = rand(5, 10 + floorN() * 8); p.gold += g; updateHud(); floatAt(target, `+${g} ouro`, '#ffcf5a'); log(`${p.name} roubou ${g} de ouro de ${target.name}!`); }
    } else {
      floatAt(target, 'Percebeu!', '#b9b0cf');
      log(`${target.name} percebeu a tentativa de roubo.`);
    }
    return sleep(300);
  }
  if (e.target === 'area') return castArea(e, target);
  if (e.target === 'aura') return castArea(e, { x: G.tile.x, y: G.tile.y, px: G.px, py: G.py }, true);
  if (e.target === 'around') {
    const adj = liveUnits().filter((u) => cheb(u, G.tile) <= 1);
    addEffect({ type: 'ring', x: G.px, y: G.py - 12, r0: 6, r1: 40, color: '#ffffff', w: 4, dur: 300 });
    if (!adj.length) { log(`${p.name} gira a lâmina no vazio.`); return sleep(300); }
    for (const u of adj) await playerAttack(u, e);
    return;
  }
  return playerAttack(target, e);
}

async function playerAttack(u, e, reaction = false) {
  const C = G.combat;
  const p = G.player;
  face(u);
  const hits = e.hits || 1;
  for (let h = 0; h < hits && !u.dead; h++) {
    const disadv = e.range > 1 && liveUnits().some((o) => cheb(o, G.tile) <= 1);
    markAttack();
    if (e.range > 1) await shoot(G.tile, u, e.fx);
    else await lunge(G, G.tile, u);
    const mb = masteryBonus(e);
    const bonus = playerHit() + (e.hitBonus || 0) + mb.hit;
    let r;
    if (e.autoHit) {
      r = { roll: 0, hit: true, crit: false };
      log(`${p.name} → ${u.name}: ${e.name} acerta automaticamente.`, 'hit');
    } else {
      r = rollAttack(bonus, u.ac, { disadv, critMin: Math.max(15, playerCritMin() - mb.crit), lucky: pm('lucky') > 0 });
      logRoll(reaction ? `${p.name} (oportunidade)` : p.name, u.name, r, bonus, u.ac);
    }
    if (!r.hit) { floatAt(u, 'Errou', '#b9b0cf'); await sleep(380); continue; }
    if (e.range <= 1) {
      const ang = Math.atan2(u.py - G.py, u.px - G.px);
      fxSlash(u.px, u.py - 14, ang, MELEE_COLOR[e.fx] || '#ffffff', e.fx === 'heavy' || e.fx === 'holy' || r.crit);
    }
    if (e.fx === 'holy') emit(u.px, u.py - 14, { n: 16, color: ['#fff3b0', '#ffd23f'], glow: true, speed: 80, life: 0.6, size: 3, drag: 3 });
    let d = e.kind === 'mag' ? magDamage(pMag(), e.power, u.def) : physDamage(pAtk(), e.power, u.def);
    if (e.kind === 'phys' && u.physResist) d = Math.max(1, Math.round(d * u.physResist));
    if (e.kind === 'mag' && u.magWeak) d = Math.round(d * 1.5);
    if (e.vsUndead && u.undead) { d = Math.round(d * e.vsUndead); floatAt(u, 'Sagrado!', '#ffe066', -18); }
    d = boostDamage(d, e.kind, u);
    // Perícia com a arma: mais dano (e contra mortos-vivos, com maças)
    if (mb.dmg || (mb.undead && u.undead)) d = Math.round(d * (1 + mb.dmg + (u.undead ? mb.undead : 0)));
    if (r.crit) d = Math.round(d * (2 + pm('critDmg') + mb.critDmg));
    if (p.cls === 'ladino' && !C.sneakUsed && !reaction) {
      C.sneakUsed = true;
      d = Math.round(d * (1.5 + pm('sneak')));
      floatAt(u, 'Furtivo!', '#ffcf5a', -18);
      log('Ataque furtivo: +50% de dano.');
    }
    damageUnit(u, d, r.crit ? '#ffd23f' : e.kind === 'mag' ? '#9ad0ff' : '#ffffff', r.crit);
    if (e.poison && !u.dead) {
      u.poison = 4;
      emit(u.px, u.py - 12, { n: 12, color: ['#9be15d', '#5fa83a'], glow: true, speed: 30, life: 0.8, size: 3, gravity: -30 });
      log(`${u.name} foi envenenado.`);
    }
    if (e.root && !u.dead) tryRoot(u, e.root);
    const poisonChance = pm('poisonChance') + mb.poison;
    if (!u.dead && !e.poison && poisonChance && Math.random() < poisonChance) { u.poison = 3; floatAt(u, 'Veneno', '#9be15d', -18); }
    const stunChance = pm('stunChance') + mb.stun;
    if (!u.dead && (e.stun || (e.range <= 1 && stunChance && Math.random() < stunChance))) tryStun(u, e.stun || 1);
    drainHeal(d, e.drain);
    await sleep(420);
  }
}

// Bônus de dano: geral, mágico, contra mortos-vivos e magia caótica
function boostDamage(d, kind, u) {
  let m = 1 + pm('dmg');
  if (kind === 'mag') m += pm('spell');
  if (u.undead) m += pm('undead');
  if (kind === 'mag' && pm('wild') && Math.random() < 0.2) {
    m += 0.6;
    floatAt(u, 'Surto!', '#c58bff', -18);
    log('Surto de magia caótica: +60% de dano!', 'crit');
  }
  return Math.max(1, Math.round(d * m));
}

// Roubo de vida (da habilidade + bônus passivo)
function drainHeal(d, own = 0) {
  const p = G.player;
  const k = (own || 0) + pm('drain');
  if (!k || p.hp >= p.mhp) return;
  const h = Math.min(Math.max(1, Math.round(d * k)), p.mhp - p.hp);
  p.hp += h;
  floatAt(G, `+${h}`, '#7dff9b', -12);
  updateHud();
}

function tryStun(u, turns) {
  if (u.boss) { floatAt(u, 'Resistiu', '#b9b0cf', -18); return; }
  const save = d20() + 2;
  if (save >= saveDC()) {
    log(`${u.name} resiste ao atordoamento (d20+2 = ${save}).`);
    return;
  }
  u.stunned = turns;
  floatAt(u, 'Atordoado!', '#ffe066', -18);
  emit(u.px, u.py - 26, { n: 10, color: ['#ffe066', '#ffffff'], glow: true, speed: 30, life: 0.8, size: 2.5 });
  log(`${u.name} ficou atordoado e vai perder o próximo turno.`, 'crit');
}

function saveDC() {
  return (G.player.attrs ? 8 + primaryMod() : 10) + Math.floor(G.player.lv / 2) + pm('dc');
}

function tryRoot(u, turns) {
  const save = d20() + 2;
  if (save >= saveDC()) {
    log(`${u.name} se solta das raízes (d20+2 = ${save}).`);
    return;
  }
  u.rooted = turns;
  floatAt(u, 'Preso!', '#7fd05a', -18);
  for (let i = 0; i < 6; i++) addEffect({ type: 'spike', x: u.px + randf(-12, 12), y: u.py + randf(-3, 3), h: randf(6, 12), dur: 600 });
  log(`${u.name} ficou preso nas raízes por ${turns} turnos.`);
}

async function castArea(e, center, aura = false) {
  const p = G.player;
  const dc = saveDC();
  if (!aura) face(center);
  markAttack();
  const kind = e.fixed ? 'bomb' : e.fx || 'arcane';
  const projKind = { bomb: 'stone', fire: 'fire', ice: 'frost', lightning: 'arcane', thorns: 'thorn', holy: 'holy', arrows: null }[kind];
  if (projKind && !aura) await shoot(G.tile, center, projKind);
  const hit = liveUnits().filter((o) => cheb(o, center) <= e.area);
  fxArea(kind, center.px, center.py - 6, e.area, hit);
  log(`${p.name} usa ${e.name}! (teste de resistência CD ${dc})`);
  if (kind === 'arrows') await sleep(380);
  for (const u of hit) {
    let d;
    if (e.fixed) d = e.fixed + rand(0, 6);
    else if (e.kind === 'phys') d = physDamage(pAtk(), e.power, u.def);
    else d = magDamage(pMag(), e.power, u.def);
    if (!e.fixed && e.kind === 'mag' && u.magWeak) d = Math.round(d * 1.5);
    if (!e.fixed && e.kind === 'phys' && u.physResist) d = Math.max(1, Math.round(d * u.physResist));
    if (e.vsUndead && u.undead) d = Math.round(d * e.vsUndead);
    if (!e.fixed) d = boostDamage(d, e.kind, u);
    const save = d20() + 2;
    if (save >= dc) {
      d = Math.max(1, Math.floor(d / 2));
      log(`${u.name} resiste em parte (d20+2 = ${save}): metade do dano.`);
    }
    damageUnit(u, d, e.fixed ? '#ffb347' : e.kind === 'phys' ? '#ffffff' : '#9ad0ff');
    if (!u.dead && (e.poison || (pm('poisonChance') && Math.random() < pm('poisonChance')))) u.poison = Math.max(u.poison, 3);
    if (!e.fixed) drainHeal(d, e.drain);
  }
  await sleep(650);
}

function damageUnit(u, d, color, crit = false) {
  const C = G.combat;
  u.hp = Math.max(0, u.hp - d);
  u.flash = 0.25;
  u.hurtAt = performance.now() / 1000;
  const ang = Math.atan2(u.py - G.py, u.px - G.px);
  u.kx = Math.cos(ang) * 6;
  u.ky = Math.sin(ang) * 3;
  floatAt(u, String(d), color, 0, crit ? 1.6 : 1.25);
  fxHit(u.px, u.py - 14, color, crit);
  if (u.hp <= 0 && !u.dead) {
    u.dead = true;
    u.deadAt = performance.now();
    C.xp += u.xp;
    C.gold += u.gold;
    fxDeath(u.px, u.py, u.color);
    log(`${u.name} foi derrotado!`);
  }
  renderInitiative();
}

// =====================================================================
// Turno dos inimigos
// =====================================================================
const meleeOf = (u) => u.melee || { name: 'Ataque', kind: 'phys', power: 1, range: 1 };

function enemyAttacks(u) {
  const list = [meleeOf(u)];
  if (u.ranged) list.push(u.ranged);
  if (u.skill) list.push(u.skill);
  if (u.skills) list.push(...u.skills);
  return list;
}

function pickAttack(u) {
  const list = enemyAttacks(u);
  const dist = cheb(u, G.tile);
  const los = lineClear(G.map, u.x, u.y, G.tile.x, G.tile.y);
  const usable = list.filter((a) => dist <= (a.range || 1) && ((a.range || 1) <= 1 || los));
  if (!usable.length) return null;
  const melee = list[0];
  const special = usable.filter((a) => a !== melee && a !== u.ranged);
  const chance = u.skill ? u.skill.chance : u.skills ? 0.65 : 0;
  if (special.length && Math.random() < chance) return pick(special);
  if (usable.includes(melee)) return melee;
  return pick(usable);
}

function enemyPath(u, range) {
  const map = G.map;
  const start = { x: u.x, y: u.y };
  const goal = (t) => cheb(t, G.tile) <= range && (range <= 1 || lineClear(map, t.x, t.y, G.tile.x, G.tile.y));
  if (goal(start)) return [];
  const dist = new Map([[tkey(start), 0]]);
  const prev = new Map();
  const q = [start];
  let best = start;
  let bestScore = Infinity;
  let found = false;
  while (q.length) {
    const c = q.shift();
    const d = dist.get(tkey(c));
    if (goal(c)) { best = c; found = true; break; }
    const score = cheb(c, G.tile) * 100 + d;
    if (score < bestScore) { bestScore = score; best = c; }
    if (d > 40) continue;
    for (const [dx, dy] of DIR4) {
      const n = { x: c.x + dx, y: c.y + dy };
      const k = tkey(n);
      if (dist.has(k) || blockedTile(n, u)) continue;
      dist.set(k, d + 1);
      prev.set(k, c);
      q.push(n);
    }
  }
  if (!found && best === start) return [];
  const path = [];
  for (let c = best; c && tkey(c) !== tkey(start); c = prev.get(tkey(c))) path.unshift(c);
  return path;
}

async function enemyMove(u, range) {
  const C = G.combat;
  const path = enemyPath(u, range).slice(0, u.move);
  const playerMelee = CLASSES[G.player.cls].attack.range <= 1;
  for (const step of path) {
    if (C.player.reaction && playerMelee && cheb(u, G.tile) <= 1 && cheb(step, G.tile) > 1) {
      C.player.reaction = false;
      log(`${G.player.name} aproveita a abertura!`);
      await playerAttack(u, { ...CLASSES[G.player.cls].attack, range: 1 }, true);
      if (u.dead) return;
    }
    await stepBody(u, step, 150);
  }
}

async function enemyTurn(u) {
  const C = G.combat;
  u.reaction = true;
  G.focus = u;
  renderHotbar();
  await sleep(280);

  if (u.stunned > 0) {
    u.stunned--;
    floatAt(u, 'Atordoado', '#ffe066');
    log(`${u.name} está atordoado e perde o turno.`);
    await sleep(500);
    G.focus = null;
    return;
  }
  if (u.poison > 0) {
    u.poison--;
    const d = Math.max(2, Math.round(u.mhp * 0.08));
    log(`${u.name} sofre ${d} de dano do veneno.`);
    damageUnit(u, d, '#9be15d');
    await sleep(450);
    if (u.dead) { G.focus = null; return; }
  }

  if (u.boss && !u.summoned && u.hp < u.mhp / 2) {
    u.summoned = true;
    u.atk = Math.round(u.atk * 1.2);
    u.mag = Math.round(u.mag * 1.2);
    log('Vorgath ruge de fúria e invoca duas Sombras!');
    floatAt(u, 'Fúria!', '#c58bff');
    banner('Vorgath está furioso!', '#c58bff', 1300);
    shake(9);
    emit(u.px, u.py - 20, { n: 40, color: ['#9b5de5', '#3a1a5c', '#c58bff'], glow: true, speed: 140, life: 0.9, size: 4, drag: 2 });
    const taken = new Set();
    const idx = C.order.indexOf(u);
    const count = { sombra: 2 };
    const seen = {};
    for (let i = 0; i < 2; i++) {
      const at = nearestFree({ x: u.x, y: u.y }, taken);
      if (!at) continue;
      taken.add(tkey(at));
      const s = makeUnit('sombra', at, count, seen);
      s.init = u.init;
      C.units.push(s);
      G.map.entities.push(s);
      C.order.splice(idx + 1 + i, 0, s);
      emit(s.px, s.py - 10, { n: 24, color: ['#6a3d9a', '#c58bff', '#1a0d2a'], glow: true, speed: 50, life: 0.9, size: 4, gravity: -40 });
      addEffect({ type: 'ring', x: s.px, y: s.py - 4, r0: 24, r1: 4, color: '#9b5de5', w: 3, dur: 500, flat: true });
    }
    renderInitiative();
    await sleep(800);
    G.focus = null;
    return;
  }

  let a = pickAttack(u);
  if (!a && u.rooted > 0) {
    floatAt(u, 'Preso!', '#7fd05a');
    log(`${u.name} luta contra as raízes e não consegue andar.`);
    await sleep(400);
  } else if (!a) {
    await enemyMove(u, u.ranged ? u.ranged.range : 1);
    if (u.dead || G.player.hp <= 0) { G.focus = null; return; }
    a = pickAttack(u);
  }
  if (a) await enemyAttack(u, a);
  if (u.rooted > 0) u.rooted--;
  await sleep(150);
  G.focus = null;
}

async function enemyAttack(u, a) {
  const C = G.combat;
  const p = G.player;
  const range = a.range || 1;
  const adjacent = cheb(u, G.tile) <= 1;
  // Prepara o golpe (a animação do monstro levanta a arma antes de atacar)
  u.atkAt = performance.now() / 1000;
  await sleep(190);
  if (range > 1 && !adjacent) await shoot(u, G.tile, a.fx || (a.kind === 'mag' ? 'dark' : 'stone'));
  else await lunge(u, u, G.tile);

  const disadv = C.dodge || (range > 1 && adjacent);
  const ac = playerAC();
  const r = rollAttack(u.hit, ac, { disadv });
  if (a.name !== 'Ataque') floatAt(u, a.name, '#ffcf5a', -16);
  logRoll(`${u.name}${a.name !== 'Ataque' ? ` (${a.name})` : ''}`, p.name, r, u.hit, ac);
  if (!r.hit) {
    floatAt(G, 'Errou', '#b9b0cf');
    emit(G.px, G.py - 14, { n: 6, color: '#ffffff', shape: 'spark', speed: 90, life: 0.25, size: 1.5, drag: 4 });
    await sleep(420);
    return;
  }

  let d = a.kind === 'mag' ? magDamage(u.mag, a.power, pDef()) : physDamage(u.atk, a.power, pDef());
  if (r.crit) d *= 2;
  if (pm('ward')) d = Math.max(1, d - pm('ward'));
  p.hp = Math.max(0, p.hp - d);
  if (p.hp <= 0 && pm('relentless') && !C.relentless) {
    // Implacável: uma vez por combate, fica com 1 de vida
    C.relentless = true;
    p.hp = 1;
    floatAt(G, 'Implacável!', '#ffcf5a', -18);
    log(`${p.name} se recusa a cair! (Implacável)`, 'crit');
  }
  C.hurt = 0.35;
  if (range <= 1 || adjacent) fxSlash(G.px, G.py - 14, Math.atan2(G.py - u.py, G.px - u.px), '#ff6b6b', r.crit);
  if (a.fx === 'frost') emit(G.px, G.py - 14, { n: 14, color: ['#e6f6ff', '#9ad0ff'], glow: true, speed: 60, life: 0.7, size: 2.5 });
  fxHit(G.px, G.py - 14, '#ff6b6b', r.crit);
  shake(r.crit ? 8 : 3);
  floatAt(G, `-${d}`, '#ff6b6b', 0, r.crit ? 1.6 : 1.25);
  updateHud();
  if (a.drain) {
    const h = Math.min(u.mhp - u.hp, d);
    if (h) {
      u.hp += h;
      floatAt(u, `+${h}`, '#7dff9b');
      fxProjectile('drain', { x: G.px, y: G.py - 14 }, { x: u.px, y: u.py - 20 });
      log(`${u.name} absorve ${h} de vida.`);
    }
  }
  await sleep(480);
}

// =====================================================================
// Interface: barra de iniciativa, barra de ações e registro
// =====================================================================
const $c = (id) => document.getElementById(id);

function showCombatUI(on) {
  $c('initiative').hidden = !on;
  $c('hotbar').hidden = !on;
  if (on) { renderInitiative(); renderHotbar(); }
}

// ---------- Log de combate (painel separado, abre com L) ----------
const LOG_MAX = 200;
const combatLog = [];
let logOpen = false;
{
  const btn = document.getElementById('btn-log');
  btn.addEventListener('mousedown', (e) => e.preventDefault());
  btn.addEventListener('click', () => toggleLog());
}

function log(text, kind = '') {
  combatLog.push({ text, kind });
  if (combatLog.length > LOG_MAX) combatLog.shift();
  if (logOpen) renderLog();
}

function toggleLog(force) {
  logOpen = force === undefined ? !logOpen : force;
  $c('combat-log').hidden = !logOpen;
  if (logOpen) renderLog();
  if (G.combat) renderHotbar();
}

function renderLog() {
  const list = $c('log-lines');
  list.innerHTML = '';
  if (!combatLog.length) {
    const empty = document.createElement('div');
    empty.className = 'log-empty';
    empty.textContent = 'Nenhum combate ainda.';
    list.appendChild(empty);
  }
  for (const line of combatLog) {
    const div = document.createElement('div');
    div.className = line.kind;
    div.textContent = line.text;
    list.appendChild(div);
  }
  list.scrollTop = list.scrollHeight;
}

function renderInitiative() {
  const C = G.combat;
  if (!C) return;
  const el = $c('initiative');
  el.innerHTML = '';
  for (const c of C.order) {
    if (!calive(c)) continue;
    const chip = document.createElement('div');
    chip.className = 'chip' + (c === C.cur ? ' cur' : '') + (isPlayer(c) ? ' player' : '');
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = isPlayer(c) ? playerLook().body : c.color;
    const name = document.createElement('span');
    name.className = 'nm';
    name.textContent = cname(c);
    const hp = document.createElement('span');
    hp.className = 'hpb';
    const fill = document.createElement('i');
    const ratio = isPlayer(c) ? G.player.hp / G.player.mhp : c.hp / c.mhp;
    fill.style.width = `${Math.max(0, ratio) * 100}%`;
    hp.appendChild(fill);
    chip.append(dot, name, hp);
    el.appendChild(chip);
  }
}

function renderHotbar() {
  const C = G.combat;
  if (!C) return;
  const myTurn = !!C.endTurn;
  $c('res-action').classList.toggle('off', !myTurn || !C.res || C.res.action <= 0);
  $c('res-bonus').classList.toggle('off', !myTurn || !C.res || C.res.bonus <= 0);
  $c('res-move').textContent = myTurn && C.res ? `Movimento ${C.res.move}` : '';

  let tip;
  if (!myTurn) tip = C.cur ? `Turno de ${cname(C.cur)}...` : '';
  else if (C.mode === 'target') tip = `${C.entry.name}: ←/→ troca o alvo · Enter confirma · Esc cancela`;
  else tip = 'Setas: andar · 1-9, 0: ações · F: fim do turno · L: log';
  $c('btn-log').classList.toggle('on', logOpen);
  $c('hotbar-tip').textContent = tip;

  C.entries = buildEntries();
  const box = $c('hotbar-actions');
  box.innerHTML = '';
  const nothingLeft = myTurn && C.res && !C.res.action && !C.res.bonus && !C.res.move;
  // Muitos poderes: a barra vira duas fileiras
  const n = C.entries.length;
  box.style.setProperty('--cols', n > 10 ? Math.ceil(n / 2) : n);
  box.classList.toggle('two-rows', n > 10);
  C.entries.forEach((e, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.tabIndex = -1;
    b.disabled = !e.enabled;
    const icon = e.cost === 'action' ? '●' : e.cost === 'bonus' ? '▲' : '';
    b.innerHTML = '<span class="k"></span><span class="c"></span><span class="l"></span>';
    b.querySelector('.k').textContent = e.end ? 'F' : i < 9 ? String(i + 1) : i === 9 ? '0' : '';
    const c = b.querySelector('.c');
    c.textContent = icon;
    c.classList.add(e.cost);
    b.querySelector('.l').textContent = e.label;
    b.title = `${e.name}${e.mp ? ` (${e.mp} MP)` : ''}: ${e.desc || ''}`;
    if (C.mode === 'target' && C.entry && C.entry.name === e.name) b.classList.add('sel');
    if (e.end && nothingLeft) b.classList.add('pulse');
    b.addEventListener('mousedown', (ev) => ev.preventDefault());
    b.addEventListener('click', () => {
      if (C.mode === 'target') cancelTarget();
      selectEntry(i);
    });
    box.appendChild(b);
  });
}

// =====================================================================
// Mouse: clicar numa casa para andar, num inimigo para atacar
// =====================================================================
function combatClick(wx, wy) {
  const C = G.combat;
  if (!C || !C.endTurn || C.busy || UI.active) return;
  const t = { x: Math.floor(wx / TILE), y: Math.floor((wy + 4) / TILE) };
  const unit = liveUnits().find((u) => u.x === t.x && u.y === t.y);
  if (C.mode === 'target') {
    if (unit && C.targets.includes(unit)) { C.ti = C.targets.indexOf(unit); confirmTarget(); }
    return;
  }
  if (unit) {
    const e = C.entries[0];
    if (e.enabled) beginTarget(e, unit);
    return;
  }
  if (C.reach && C.reach.dist.has(tkey(t)) && tkey(t) !== tkey(G.tile)) busyRun(() => walkPath(t));
}

// =====================================================================
// Animação e desenho
// =====================================================================
function floatAt(body, text, color, dy = 0, scale = 1) {
  const C = G.combat;
  if (!C) return;
  C.floaters.push({ x: body.px + randf(-6, 6), y: body.py - 44 + dy, text: String(text), color, scale, t0: performance.now() });
}

function combatUpdate(dt) {
  const C = G.combat;
  const step = 300 * dt;
  for (const b of [G, ...C.units]) {
    if (!b.goal) continue;
    const dx = b.goal.x - b.px;
    const dy = b.goal.y - b.py;
    const d = Math.hypot(dx, dy);
    if (d <= step || d < 0.001) { b.px = b.goal.x; b.py = b.goal.y; b.goal = null; }
    else { b.px += (dx / d) * step; b.py += (dy / d) * step; }
  }
  G.moving = !!G.goal;
  const decay = Math.max(0, 1 - dt * 12);
  for (const u of C.units) {
    u.flash = Math.max(0, u.flash - dt);
    u.kx = (u.kx || 0) * decay;
    u.ky = (u.ky || 0) * decay;
  }
  C.hurt = Math.max(0, C.hurt - dt);
}

function drawUnit(ctx, u, cx, by, t) {
  let a = 1;
  if (u.dead) {
    a = 1 - (performance.now() - u.deadAt) / 450;
    if (a <= 0) return;
  }
  const size = u.boss ? 36 : u.id === 'orc' ? 30 : 26;
  cx += u.kx || 0;
  by += u.ky || 0;
  ctx.save();
  ctx.globalAlpha = a;
  if (u.flash > 0) ctx.filter = 'brightness(2.6)';
  if (u.dead) {
    // Desfaz encolhendo e subindo
    ctx.translate(cx, by);
    ctx.scale(1 + (1 - a) * 0.3, a);
    ctx.translate(-cx, -by);
  }
  drawMonster(ctx, u.shape, cx, by, size, u.color, t + u.idSeed, monsterAnim(u, t, u.idSeed, G.px));
  ctx.restore();
  if (u.dead) return;
  if (u.stunned > 0) {
    for (let i = 0; i < 3; i++) {
      const a = t * 4 + (i * Math.PI * 2) / 3;
      circle(ctx, cx + Math.cos(a) * 8, by - size * 1.3 - 14 + Math.sin(a) * 2.5, 1.8, '#ffe066');
    }
  }
  if (u.rooted > 0) {
    ctx.strokeStyle = '#4f8a2f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = -1; i <= 1; i++) {
      ctx.moveTo(cx + i * 7, by + 1);
      ctx.quadraticCurveTo(cx + i * 10 + Math.sin(t * 3 + i) * 2, by - 8, cx + i * 4, by - 13);
    }
    ctx.stroke();
    circle(ctx, cx - 4, by - 9, 1.6, '#7fd05a');
    circle(ctx, cx + 5, by - 6, 1.6, '#7fd05a');
  }
  const w = u.boss ? 40 : 28;
  const y = by - size * 1.3 - 8;
  const ratio = u.hp / u.mhp;
  ctx.fillStyle = 'rgba(0,0,0,.75)';
  ctx.fillRect(cx - w / 2 - 1, y - 1, w + 2, 6);
  ctx.fillStyle = ratio > 0.5 ? '#5fd068' : ratio > 0.25 ? '#f0c419' : '#e5484d';
  ctx.fillRect(cx - w / 2, y, w * ratio, 4);
  if (u.poison > 0) circle(ctx, cx + w / 2 + 4, y + 2, 2.5, '#9be15d');
}

function drawCombatUnder(ctx, camX, camY) {
  const C = G.combat;
  if (!C) return;
  const map = G.map;
  const myTurn = C.endTurn && !C.busy;
  const cell = (x, y, fill) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x * TILE - camX + 1, y * TILE - camY + 1, TILE - 2, TILE - 2);
  };

  if (myTurn && C.mode === 'idle' && C.reach) {
    for (const [k, d] of C.reach.dist) {
      if (!d) continue;
      const [x, y] = k.split(',').map(Number);
      cell(x, y, 'rgba(120,190,255,0.16)');
    }
  }
  if (myTurn && C.mode === 'target') {
    const e = C.entry;
    for (let y = G.tile.y - e.range; y <= G.tile.y + e.range; y++) {
      for (let x = G.tile.x - e.range; x <= G.tile.x + e.range; x++) {
        if (isWalkable(map, x, y) && map.vis[y * map.w + x]) cell(x, y, 'rgba(255,110,80,0.10)');
      }
    }
    const tg = C.targets[C.ti];
    if (e.target === 'area') {
      for (let y = tg.y - e.area; y <= tg.y + e.area; y++) {
        for (let x = tg.x - e.area; x <= tg.x + e.area; x++) if (isWalkable(map, x, y)) cell(x, y, 'rgba(255,170,60,0.32)');
      }
    }
  }

  const ring = (b, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(b.px - camX, b.py - camY, 13, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  };
  if (C.cur && calive(C.cur)) ring(cbody(C.cur), '#ffcf5a');
  if (myTurn && C.mode === 'target') ring(C.targets[C.ti], '#ff6b6b');
}

function drawCombatOver(ctx, camX, camY) {
  const C = G.combat;
  if (!C) return;
  const now = performance.now();
  const W = VW;
  const H = VH;

  // Chance de acerto sobre o alvo
  if (C.endTurn && !C.busy && C.mode === 'target') {
    const e = C.entry;
    const tg = C.targets[C.ti];
    let label;
    if (e.target === 'area') label = `Área · CD ${saveDC()}`;
    else if (e.kind === 'steal') label = '65%';
    else {
      const disadv = e.range > 1 && liveUnits().some((o) => cheb(o, G.tile) <= 1);
      label = `${Math.round(hitChance(playerHit() + (e.hitBonus || 0), tg.ac, disadv) * 100)}%${disadv ? ' (desvantagem)' : ''}`;
    }
    ctx.font = '18px VT323, monospace';
    const w = ctx.measureText(label).width + 12;
    const x = tg.px - camX;
    const y = tg.py - camY - (tg.boss ? 66 : 54);
    rrect(ctx, x - w / 2, y - 14, w, 18, 4, 'rgba(18,15,32,.92)');
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffcf5a';
    ctx.fillText(label, x, y);
  }

  // Números e textos flutuantes: "pulam" e sobem devagar
  C.floaters = C.floaters.filter((f) => now - f.t0 < 1100);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  for (const f of C.floaters) {
    const age = now - f.t0;
    const pop = age < 120 ? 1 + (1 - age / 120) * 0.6 : 1;
    const s = (f.scale || 1) * pop;
    ctx.globalAlpha = Math.min(1, 2 - age / 550);
    const x = f.x - camX;
    const y = f.y - camY - (1 - Math.pow(1 - Math.min(1, age / 1100), 3)) * 22;
    ctx.font = `bold ${Math.round(18 * s)}px VT323, monospace`;
    ctx.strokeStyle = '#000';
    ctx.strokeText(f.text, x, y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, x, y);
  }
  ctx.globalAlpha = 1;

  if (C.hurt > 0) {
    ctx.fillStyle = `rgba(229,72,77,${C.hurt * 0.5})`;
    ctx.fillRect(0, 0, W, H);
  }
}
