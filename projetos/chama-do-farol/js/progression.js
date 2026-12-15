'use strict';

// =====================================================================
// Progressão: perícias (pontos a cada nível) e talentos.
// - p.skillPts / p.talentPts : pontos livres
// - p.ranks   : { pericia: nível 0..5 }
// - p.talents : [ ids ] (o aumento de atributo pode repetir)
// =====================================================================
const SKILL_PTS_PER_LEVEL = 2;
const TALENT_PTS_PER_LEVEL = 1;
const RANK_MAX = 5;

// Categoria de cada arma (pelo desenho que ela usa)
const WEAPON_CAT = {
  sword: 'espadas', dagger: 'adagas', axe: 'machados', greataxe: 'machados',
  mace: 'macas', hammer: 'macas', staff: 'cajados', bow: 'arcos',
};

// ---------------------------------------------------------------------
// Técnicas e poderes novos que as perícias e talentos destravam
// weapon = só aparece com essa arma em mãos
// healHp = cura também uma fração da vida máxima
// ---------------------------------------------------------------------
Object.assign(SKILLS, {
  estocada: { name: 'Estocada Precisa', short: 'Estocada', mp: 2, act: 'action', range: 1, target: 'one', kind: 'phys', power: 1.5, hitBonus: 4, fx: 'slash', weapon: 'espadas', desc: 'Golpe de espada com +4 no acerto e dano alto.' },
  cortesRapidos: { name: 'Cortes Rápidos', short: 'Cortes', mp: 3, act: 'bonus', range: 1, target: 'one', kind: 'phys', power: 0.6, hits: 2, fx: 'slash', weapon: 'adagas', desc: 'Dois cortes rápidos de adaga. Usa a ação bônus!' },
  redemoinho: { name: 'Redemoinho de Aço', short: 'Redemoin.', mp: 5, act: 'action', range: 1, target: 'around', kind: 'phys', power: 1.1, fx: 'heavy', weapon: 'machados', desc: 'Gira o machado e atinge todos os inimigos em volta.' },
  esmagar: { name: 'Esmagar', short: 'Esmagar', mp: 3, act: 'action', range: 1, target: 'one', kind: 'phys', power: 1.3, stun: 1, fx: 'heavy', weapon: 'macas', desc: 'Pancada que pode atordoar por 1 turno (com teste).' },
  tiroPerfurante: { name: 'Tiro Perfurante', short: 'Perfurante', mp: 3, act: 'action', range: 8, target: 'one', kind: 'phys', power: 1.7, hitBonus: 2, fx: 'arrow', weapon: 'arcos', desc: 'Flecha que atravessa armaduras: +2 no acerto e dano alto.' },
  golpeArcano: { name: 'Golpe Arcano', short: 'G. Arcano', mp: 2, act: 'action', range: 1, target: 'one', kind: 'mag', power: 1.5, fx: 'arcane', weapon: 'cajados', desc: 'O cajado explode em energia ao tocar o alvo.' },
  chuteGiratorio: { name: 'Chute Giratório', short: 'Chute', mp: 3, act: 'action', range: 1, target: 'around', kind: 'phys', power: 0.9, fx: 'slash', weapon: 'desarmado', desc: 'Chute em círculo que atinge todos em volta. Só de mãos livres.' },
  primeirosSocorros: { name: 'Primeiros Socorros', short: 'Socorros', mp: 2, act: 'bonus', target: 'self', kind: 'heal', power: 0.8, healHp: 0.15, desc: 'Faz um curativo rápido. Usa a ação bônus.' },
  segundoFolego: { name: 'Segundo Fôlego', short: 'Fôlego', mp: 0, act: 'bonus', target: 'self', kind: 'heal', power: 0.5, healHp: 0.28, perCombat: 1, desc: 'Recupera boa parte da vida. 1 vez por combate, sem mana.' },
});

// ---------------------------------------------------------------------
// Perícias
// perRank: bônus por nível · r3 / r5: o que destrava nos níveis 3 e 5
// ---------------------------------------------------------------------
const WEAPON_PERICIAS = [
  { id: 'espadas', name: 'Espadas', r3: { skill: 'estocada' }, r5: { crit: 1, text: 'Crítico com 19-20 usando espadas' } },
  { id: 'adagas', name: 'Adagas', r3: { skill: 'cortesRapidos' }, r5: { poison: 0.25, text: '25% de chance de envenenar com adagas' } },
  { id: 'machados', name: 'Machados', r3: { skill: 'redemoinho' }, r5: { critDmg: 0.5, text: 'Críticos com machados causam +50%' } },
  { id: 'macas', name: 'Maças e Martelos', r3: { skill: 'esmagar' }, r5: { undead: 0.35, text: '+35% de dano em mortos-vivos com maças' } },
  { id: 'arcos', name: 'Arcos', r3: { skill: 'tiroPerfurante' }, r5: { crit: 1, text: 'Crítico com 19-20 usando arcos' } },
  { id: 'cajados', name: 'Cajados', r3: { skill: 'golpeArcano' }, r5: { dmg: 0.12, text: '+12% de dano mágico com cajado em mãos' } },
  { id: 'desarmado', name: 'Combate Desarmado', r3: { skill: 'chuteGiratorio' }, r5: { stun: 0.2, text: '20% de chance de atordoar de mãos livres' } },
];

const GENERAL_PERICIAS = [
  { id: 'vigor', name: 'Vigor', per: '+5 de vida máxima', stat: { mhp: 5 }, r3: { mods: { regen: 1 }, text: 'Regenera 1 de vida por turno' }, r5: { mods: { relentless: 1 }, text: 'Implacável: 1x por combate, fica com 1 de vida' } },
  { id: 'foco', name: 'Foco Arcano', per: '+3 de mana e +4% de dano mágico', stat: { mmp: 3 }, mods: { spell: 0.04 }, r3: { skill: 'escudoArcano' }, r5: { mods: { spell: 0.1 }, text: '+10% de dano mágico' } },
  { id: 'defesa', name: 'Defesa', per: '+1 de defesa', mods: { def: 1 }, r3: { mods: { ward: 1 }, text: 'Reduz 1 de todo dano recebido' }, r5: { mods: { ward: 1 }, text: 'Reduz mais 1 de todo dano' } },
  { id: 'reflexos', name: 'Reflexos', per: '+1 de agilidade', mods: { spd: 1 }, r3: { mods: { move: 1 }, text: '+1 de movimento em combate' }, r5: { mods: { lucky: 1 }, text: 'Sortudo: rola de novo o 1 natural' } },
  { id: 'medicina', name: 'Medicina', per: '+8% de cura', mods: { heal: 0.08 }, r3: { skill: 'primeirosSocorros' }, r5: { mods: { regen: 2 }, text: 'Regenera 2 de vida por turno' } },
  { id: 'negociacao', name: 'Negociação', per: '+4% de desconto na loja', mods: { shop: 0.04 }, r3: { mods: { xp: 0.1 }, text: '+10% de experiência' }, r5: { mods: { steal: 0.2 }, text: 'Mais chance de roubar' } },
];

const PERICIA_BY_ID = Object.fromEntries([...WEAPON_PERICIAS, ...GENERAL_PERICIAS].map((x) => [x.id, x]));
const WEAPON_PER_RANK = 'Por nível: +6% de dano; +1 no acerto nos níveis 2 e 4';

// ---------------------------------------------------------------------
// Talentos
// type: passivo / poder / atributo / classe · lv = nível mínimo
// mods = bônus passivos · skill = poder novo · stat = soma direta
// ---------------------------------------------------------------------
const TALENTS = [
  // Gerais
  { id: 'aprimorar', name: 'Aprimoramento de Atributo', type: 'atributo', lv: 2, repeat: true, desc: '+2 em um atributo à sua escolha (máximo 20). Pode ser escolhido várias vezes.' },
  { id: 'robusto', name: 'Robusto', type: 'passivo', lv: 2, stat: { mhp: 12 }, desc: '+12 de vida máxima.' },
  { id: 'menteAfiada', name: 'Mente Afiada', type: 'passivo', lv: 2, stat: { mmp: 8 }, desc: '+8 de mana máxima.' },
  { id: 'precisao', name: 'Precisão de Combate', type: 'passivo', lv: 2, mods: { hit: 1 }, desc: '+1 em todas as jogadas de ataque.' },
  { id: 'passosLargos', name: 'Passos Largos', type: 'passivo', lv: 2, mods: { move: 1 }, desc: '+1 de movimento em combate.' },
  { id: 'estudioso', name: 'Estudioso', type: 'passivo', lv: 2, mods: { xp: 0.15 }, desc: '+15% de experiência.' },
  { id: 'olhoCritico', name: 'Olho Crítico', type: 'passivo', lv: 3, mods: { crit: 1 }, desc: 'Acerto crítico também com 19 no d20.' },
  { id: 'brutalidade', name: 'Brutalidade', type: 'passivo', lv: 3, mods: { dmg: 0.1 }, desc: '+10% de todo dano causado.' },
  { id: 'magiaVoraz', name: 'Magia Voraz', type: 'passivo', lv: 3, mods: { spell: 0.15 }, desc: '+15% de dano mágico.' },
  { id: 'cacadorMortos', name: 'Caçador de Mortos-vivos', type: 'passivo', lv: 3, mods: { undead: 0.3 }, desc: '+30% de dano em mortos-vivos (esqueletos, fantasmas, sombras e Vorgath).' },
  { id: 'peleDura', name: 'Pele Dura', type: 'passivo', lv: 4, mods: { ward: 2 }, desc: 'Reduz 2 de todo dano recebido.' },
  { id: 'misericordia', name: 'Golpe de Misericórdia', type: 'passivo', lv: 4, mods: { critDmg: 0.5 }, desc: 'Acertos críticos causam +50% de dano.' },
  { id: 'regeneracao', name: 'Regeneração', type: 'passivo', lv: 4, mods: { regen: 2 }, desc: 'Recupera 2 de vida no começo de cada turno.' },
  { id: 'sedeSangue', name: 'Sede de Sangue', type: 'passivo', lv: 5, mods: { drain: 0.1 }, desc: 'Cura 10% de todo dano que você causa.' },
  { id: 'implacavel', name: 'Implacável', type: 'passivo', lv: 5, mods: { relentless: 1 }, desc: '1 vez por combate, um golpe fatal deixa você com 1 de vida.' },
  { id: 'sortudo', name: 'Sortudo', type: 'passivo', lv: 3, mods: { lucky: 1 }, desc: 'Quando tirar 1 natural no ataque, rola de novo.' },
  // Poderes novos
  { id: 'tSegundoFolego', name: 'Segundo Fôlego', type: 'poder', lv: 2, skill: 'segundoFolego', desc: 'Poder: recupera ~28% da vida, 1 vez por combate, sem gastar mana.' },
  { id: 'tGolpeForte', name: 'Treino Marcial', type: 'poder', lv: 2, skill: 'golpeForte', desc: 'Poder: Golpe Forte, um ataque corpo a corpo pesado.' },
  { id: 'tFaca', name: 'Arremessador', type: 'poder', lv: 2, skill: 'facaArremessada', desc: 'Poder: Faca Arremessada, ataque físico à distância barato.' },
  { id: 'tDardos', name: 'Iniciado Arcano', type: 'poder', lv: 3, skill: 'dardosEnergia', desc: 'Poder: Dardos de Energia (usa Magia).' },
  { id: 'tCura', name: 'Dom da Cura', type: 'poder', lv: 3, skill: 'curarFerimentos', desc: 'Poder: Curar Ferimentos com a ação bônus (usa Magia).' },
  { id: 'tFogo', name: 'Piromante', type: 'poder', lv: 3, skill: 'fogo', desc: 'Poder: Fogo, magia de dano à distância (usa Magia).' },
  { id: 'tGrito', name: 'Grito de Batalha', type: 'poder', lv: 4, skill: 'gritoGuerra', desc: 'Poder: Grito de Guerra, fortalece seus ataques por alguns turnos.' },
  { id: 'tVeneno', name: 'Mestre dos Venenos', type: 'poder', lv: 4, skill: 'veneno', desc: 'Poder: Lâmina Venenosa, envenena o alvo.' },
  { id: 'tProtecao', name: 'Guardião', type: 'poder', lv: 4, skill: 'auraProtecao', desc: 'Poder: Aura de Proteção, aumenta sua defesa.' },
  { id: 'tDerrubar', name: 'Derrubar', type: 'poder', lv: 4, skill: 'derrubar', desc: 'Poder: derruba o inimigo com um golpe.' },
  { id: 'tChuva', name: 'Chuva de Flechas', type: 'poder', lv: 5, skill: 'chuvaFlechas', desc: 'Poder: flechas caem numa área 3x3.' },
  { id: 'tTempestade', name: 'Fúria da Tempestade', type: 'poder', lv: 6, skill: 'auraTempestade', desc: 'Poder: raios atingem tudo em volta de você (usa Magia).' },
  // Um talento-assinatura por classe
  { id: 'cBarbaro', cls: 'barbaro', name: 'Fúria Inabalável', type: 'classe', lv: 5, mods: { ward: 2, dmg: 0.1 }, desc: 'Reduz 2 de todo dano e +10% de dano.' },
  { id: 'cBardo', cls: 'bardo', name: 'Virtuoso', type: 'classe', lv: 5, mods: { dc: 2, stunChance: 0.1 }, desc: '+2 na dificuldade dos seus efeitos e 10% de chance de atordoar.' },
  { id: 'cBruxo', cls: 'bruxo', name: 'Pacto Profundo', type: 'classe', lv: 5, mods: { drain: 0.15, spell: 0.1 }, desc: 'Cura 15% do dano causado e +10% de dano mágico.' },
  { id: 'cClerigo', cls: 'clerigo', name: 'Bênção Maior', type: 'classe', lv: 5, mods: { heal: 0.3, undead: 0.2 }, desc: '+30% de cura e +20% contra mortos-vivos.' },
  { id: 'cDruida', cls: 'druida', name: 'Coração da Natureza', type: 'classe', lv: 5, mods: { regen: 3, heal: 0.2 }, desc: 'Regenera 3 de vida por turno e +20% de cura.' },
  { id: 'cFeiticeiro', cls: 'feiticeiro', name: 'Sangue Arcano', type: 'classe', lv: 5, mods: { wild: 1, spell: 0.1 }, desc: 'Surtos de magia caótica (+60% às vezes) e +10% de dano mágico.' },
  { id: 'cGuerreiro', cls: 'guerreiro', name: 'Mestre de Armas', type: 'classe', lv: 5, mods: { hit: 1, crit: 1 }, desc: '+1 no acerto e crítico com 19-20.' },
  { id: 'cLadino', cls: 'ladino', name: 'Assassino', type: 'classe', lv: 5, mods: { sneak: 0.5, crit: 1 }, desc: 'Ataque furtivo +50% mais forte e crítico com 19-20.' },
  { id: 'cMago', cls: 'mago', name: 'Arquimago', type: 'classe', lv: 5, mods: { spell: 0.2 }, stat: { mmp: 10 }, desc: '+20% de dano mágico e +10 de mana.' },
  { id: 'cMonge', cls: 'monge', name: 'Corpo Perfeito', type: 'classe', lv: 5, mods: { spd: 3, move: 1, stunChance: 0.1 }, desc: '+3 de agilidade, +1 de movimento e 10% de chance de atordoar.' },
  { id: 'cPaladino', cls: 'paladino', name: 'Aura Sagrada', type: 'classe', lv: 5, mods: { ward: 1, undead: 0.3, heal: 0.15 }, desc: 'Reduz 1 de dano, +30% contra mortos-vivos e +15% de cura.' },
  { id: 'cPatrulheiro', cls: 'patrulheiro', name: 'Olho de Falcão', type: 'classe', lv: 5, mods: { hit: 1, fov: 2, critDmg: 0.3 }, desc: '+1 no acerto, enxerga mais longe e críticos +30%.' },
];
const TALENT_BY_ID = Object.fromEntries(TALENTS.map((x) => [x.id, x]));
const TALENT_TYPE = { passivo: 'Passivo', poder: 'Poder', atributo: 'Atributo', classe: 'Classe' };

// ---------------------------------------------------------------------
// Estado do jogador
// ---------------------------------------------------------------------
function ensureProgress(p) {
  if (!p) return p;
  if (!p.ranks) p.ranks = {};
  if (!p.talents) p.talents = [];
  if (p.skillPts === undefined) {
    // Save antigo: recebe os pontos dos níveis que já subiu
    p.skillPts = SKILL_PTS_PER_LEVEL * Math.max(0, p.lv - 1);
    p.talentPts = TALENT_PTS_PER_LEVEL * Math.max(0, p.lv - 1);
  }
  return p;
}

const rankOf = (id, p = G.player) => (p.ranks && p.ranks[id]) || 0;
const pointsLeft = (p = G.player) => (p ? (p.skillPts || 0) + (p.talentPts || 0) : 0);

function onLevelUp(p) {
  ensureProgress(p);
  p.skillPts += SKILL_PTS_PER_LEVEL;
  p.talentPts += TALENT_PTS_PER_LEVEL;
}

// Bônus passivos vindos de perícias e talentos (somados aos de raça/classe)
function progressionMods(p) {
  const out = {};
  const add = (m, k = 1) => { for (const [key, v] of Object.entries(m || {})) out[key] = (out[key] || 0) + v * k; };
  for (const per of GENERAL_PERICIAS) {
    const r = rankOf(per.id, p);
    if (!r) continue;
    add(per.mods, r);
    if (r >= 3 && per.r3.mods) add(per.r3.mods);
    if (r >= 5 && per.r5.mods) add(per.r5.mods);
  }
  for (const id of p.talents || []) add((TALENT_BY_ID[id] || {}).mods);
  return out;
}
function progressionKey(p) {
  return `${(p.talents || []).join(',')}|${JSON.stringify(p.ranks || {})}`;
}

// Categoria da arma usada num ataque (para as perícias de armas)
function weaponCategory(e, p = G.player) {
  if (e.kind === 'mag') {
    const w = p.equip.arma && EQUIPS[p.equip.arma];
    return w && w.vis.w === 'staff' ? 'cajados' : null;
  }
  if (e.range > 1) {
    if (e.fx === 'arrow' || e.fx === 'arrows') return p.equip.distancia ? 'arcos' : null;
    return null;
  }
  const w = p.equip.arma && EQUIPS[p.equip.arma];
  if (!w) return 'desarmado';
  return WEAPON_CAT[w.vis.w] || null;
}
function heldCategories(p = G.player) {
  const out = new Set();
  const w = p.equip.arma && EQUIPS[p.equip.arma];
  if (!w) out.add('desarmado');
  else if (WEAPON_CAT[w.vis.w]) out.add(WEAPON_CAT[w.vis.w]);
  const s = p.equip.secundaria && EQUIPS[p.equip.secundaria];
  if (s && WEAPON_CAT[s.vis.w]) out.add(WEAPON_CAT[s.vis.w]);
  if (p.equip.distancia) out.add('arcos');
  return out;
}

// Bônus da perícia da arma neste ataque
function masteryBonus(e, p = G.player) {
  const cat = weaponCategory(e, p);
  const r = cat ? rankOf(cat, p) : 0;
  const b = { cat, rank: r, hit: Math.floor(r / 2), dmg: r * 0.06, crit: 0, critDmg: 0, poison: 0, stun: 0, undead: 0 };
  if (r >= 5) {
    const x = PERICIA_BY_ID[cat].r5;
    b.crit = x.crit || 0;
    b.critDmg = x.critDmg || 0;
    b.poison = x.poison || 0;
    b.stun = x.stun || 0;
    b.undead = x.undead || 0;
    b.dmg += x.dmg || 0;
  }
  return b;
}

// Poderes ganhos com perícias e talentos (técnicas só com a arma certa)
function progressionSkills(p = G.player) {
  ensureProgress(p);
  const list = [];
  const held = heldCategories(p);
  for (const per of WEAPON_PERICIAS) {
    if (rankOf(per.id, p) >= 3 && held.has(per.id)) list.push(per.r3.skill);
  }
  for (const per of GENERAL_PERICIAS) {
    if (rankOf(per.id, p) >= 3 && per.r3.skill) list.push(per.r3.skill);
  }
  for (const id of p.talents) {
    const tl = TALENT_BY_ID[id];
    if (tl && tl.skill) list.push(tl.skill);
  }
  return list;
}

// Soma direta em vida/mana (e no valor atual, para não parecer que perdeu)
function addStats(p, stat) {
  for (const [k, v] of Object.entries(stat || {})) {
    p[k] = (p[k] || 0) + v;
    if (k === 'mhp') p.hp = Math.min(p.mhp, p.hp + v);
    if (k === 'mmp') p.mp = Math.min(p.mmp, p.mp + v);
  }
}

function raiseRank(id, p = G.player) {
  const per = PERICIA_BY_ID[id];
  const r = rankOf(id, p);
  if (!per || r >= RANK_MAX || p.skillPts <= 0) return null;
  p.ranks[id] = r + 1;
  p.skillPts--;
  addStats(p, per.stat);
  const n = r + 1;
  if (n === 3 && per.r3.skill) return `Nova técnica: ${SKILLS[per.r3.skill].name}!`;
  if (n === 3) return `${per.name} 3: ${per.r3.text}!`;
  if (n === 5) return `${per.name} no máximo: ${per.r5.text}!`;
  return `${per.name} subiu para ${n}.`;
}

function talentState(tl, p = G.player) {
  if (tl.cls && tl.cls !== p.cls) return 'hidden';
  if (!tl.repeat && p.talents.includes(tl.id)) return 'owned';
  if (tl.skill && learnedSkills().includes(tl.skill)) return 'known';
  if (p.lv < tl.lv) return 'locked';
  return 'ok';
}

// Aumenta um atributo e refaz as estatísticas derivadas dele
function improveAttr(p, attr) {
  if (!p.attrs || p.attrs[attr] >= 20) return false;
  const mods = collectMods({ race: p.race || 'humano', subrace: p.subrace, cls: p.cls, sub: p.sub, deity: p.deity, bg: p.bg });
  const before = deriveStats(p.cls, p.race, p.attrs, mods);
  p.attrs[attr] = Math.min(20, p.attrs[attr] + 2);
  const after = deriveStats(p.cls, p.race, p.attrs, mods);
  const d = {};
  for (const k of Object.keys(after)) if (after[k] !== before[k]) d[k] = after[k] - before[k];
  for (const k of ['atk', 'def', 'mag', 'spd']) if (d[k]) p[k] += d[k];
  addStats(p, { mhp: d.mhp || 0, mmp: d.mmp || 0 });
  return true;
}

function learnTalent(id, p = G.player, attr) {
  const tl = TALENT_BY_ID[id];
  if (!tl || p.talentPts <= 0 || talentState(tl, p) !== 'ok') return null;
  if (tl.type === 'atributo') {
    if (!attr || !improveAttr(p, attr)) return null;
  }
  p.talents.push(id);
  p.talentPts--;
  addStats(p, tl.stat);
  if (tl.skill) return `Novo poder: ${SKILLS[tl.skill].name}!`;
  if (tl.type === 'atributo') return `${ATTRS.find((a) => a.id === attr).name} +2!`;
  return `Talento aprendido: ${tl.name}!`;
}

// ---------------------------------------------------------------------
// Telas (abas do painel do personagem)
// ---------------------------------------------------------------------
function pips(r) {
  let s = '';
  for (let i = 1; i <= RANK_MAX; i++) s += `<i class="${i <= r ? 'on' : ''}${i === 3 || i === 5 ? ' mark' : ''}"></i>`;
  return s;
}

function periciaCard(per, weapon) {
  const p = G.player;
  const r = rankOf(per.id);
  const unlock3 = per.r3.skill ? `Técnica: <b>${SKILLS[per.r3.skill].name}</b> — ${SKILLS[per.r3.skill].desc}` : per.r3.text;
  const line = (n, txt) => `<div class="pr-unlock ${r >= n ? 'got' : ''}"><span>${r >= n ? '✓' : `Nv ${n}`}</span>${txt}</div>`;
  const held = weapon && heldCategories(p).has(per.id);
  const curBonus = weapon
    ? (r ? `Agora: +${Math.floor(r / 2)} acerto, +${Math.round(r * 6)}% dano` : 'Sem treino ainda')
    : (r ? `Agora: ${per.per.replace(/\+(\d+)(%?)/g, (m, n, pc) => `+${Number(n) * r}${pc}`)}` : per.per);
  return `<div class="pr-card${held ? ' held' : ''}" data-per="${per.id}">
    <div class="pr-top"><b>${per.name}</b>${held ? '<em class="pr-tag">em mãos</em>' : ''}<span class="pr-pips">${pips(r)}</span>
    <button type="button" class="pr-plus" data-raise="${per.id}" ${r >= RANK_MAX || p.skillPts <= 0 ? 'disabled' : ''} title="Gastar 1 ponto">+</button></div>
    <div class="pr-cur">${curBonus}</div>
    ${line(3, unlock3)}${line(5, per.r5.text)}
  </div>`;
}

function renderPericias(box) {
  const p = G.player;
  box.innerHTML = `<div class="pr-head"><span>Pontos de perícia: <b class="${p.skillPts ? 'has' : ''}">${p.skillPts}</b></span>
    <small>+${SKILL_PTS_PER_LEVEL} a cada nível. ${WEAPON_PER_RANK}.</small></div>
    <h3 class="pr-sec">Armas</h3><div class="pr-grid">${WEAPON_PERICIAS.map((x) => periciaCard(x, true)).join('')}</div>
    <h3 class="pr-sec">Gerais</h3><div class="pr-grid">${GENERAL_PERICIAS.map((x) => periciaCard(x, false)).join('')}</div>`;
}

function renderTalents(box) {
  const p = G.player;
  const shown = TALENTS.filter((tl) => talentState(tl) !== 'hidden');
  const avail = shown.filter((tl) => ['ok', 'locked'].includes(talentState(tl)));
  const mine = p.talents.map((id) => TALENT_BY_ID[id]).filter(Boolean);
  const card = (tl) => {
    const st = talentState(tl);
    const can = st === 'ok' && p.talentPts > 0;
    let btn = '';
    if (tl.type === 'atributo') {
      btn = `<div class="tl-attrs">${ATTRS.map((a) => `<button type="button" data-learn="${tl.id}" data-attr="${a.id}" ${can && p.attrs && p.attrs[a.id] < 20 ? '' : 'disabled'} title="${a.name}: ${p.attrs ? p.attrs[a.id] : '-'}">${a.short} ${p.attrs ? p.attrs[a.id] : ''}</button>`).join('')}</div>`;
    } else btn = `<button type="button" class="tl-learn" data-learn="${tl.id}" ${can ? '' : 'disabled'}>Aprender</button>`;
    return `<div class="tl-card t-${tl.type}${st === 'locked' ? ' locked' : ''}">
      <div class="tl-top"><b>${tl.name}</b><em>${TALENT_TYPE[tl.type]}</em>${st === 'locked' ? `<span class="tl-req">Nível ${tl.lv}</span>` : ''}</div>
      <div class="tl-desc">${tl.desc}</div>${btn}</div>`;
  };
  const counts = {};
  for (const id of p.talents) counts[id] = (counts[id] || 0) + 1;
  box.innerHTML = `<div class="pr-head"><span>Pontos de talento: <b class="${p.talentPts ? 'has' : ''}">${p.talentPts}</b></span>
    <small>+${TALENT_PTS_PER_LEVEL} a cada nível. Talentos são permanentes.</small></div>
    ${mine.length ? `<h3 class="pr-sec">Seus talentos</h3><div class="tl-mine">${Object.keys(counts).map((id) => `<span class="t-${TALENT_BY_ID[id].type}">${TALENT_BY_ID[id].name}${counts[id] > 1 ? ` x${counts[id]}` : ''}</span>`).join('')}</div>` : ''}
    <h3 class="pr-sec">Disponíveis</h3><div class="pr-grid">${avail.sort((a, b) => a.lv - b.lv).map(card).join('')}</div>`;
}

function progressionClick(e, refresh, say) {
  const raise = e.target.closest('[data-raise]');
  if (raise && !raise.disabled) {
    const msg = raiseRank(raise.dataset.raise);
    if (msg) say(msg);
    refresh();
    return true;
  }
  const learn = e.target.closest('[data-learn]');
  if (learn && !learn.disabled) {
    const msg = learnTalent(learn.dataset.learn, G.player, learn.dataset.attr);
    if (msg) say(msg);
    refresh();
    return true;
  }
  return false;
}
