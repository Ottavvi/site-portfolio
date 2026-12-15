'use strict';

// =====================================================================
// Criação de personagem: atributos, raças e sub-raças, antecedentes,
// aparência e a soma de todos os bônus do personagem.
// =====================================================================
const ATTRS = [
  { id: 'for', name: 'Força', short: 'FOR', desc: 'Dano físico das classes de força.' },
  { id: 'des', name: 'Destreza', short: 'DES', desc: 'Agilidade, iniciativa e CA. Dano de ladinos, patrulheiros e monges.' },
  { id: 'con', name: 'Constituição', short: 'CON', desc: 'Vida e defesa. Também dá vida a cada nível.' },
  { id: 'int', name: 'Inteligência', short: 'INT', desc: 'Poder mágico do Mago.' },
  { id: 'sab', name: 'Sabedoria', short: 'SAB', desc: 'Poder mágico de clérigos, druidas, monges e patrulheiros.' },
  { id: 'car', name: 'Carisma', short: 'CAR', desc: 'Magia de bardos, bruxos, feiticeiros e paladinos. Desconto na loja.' },
];
const POINT_COST = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
const POINT_BUDGET = 27;

// Atributo principal (acerto e CD) e atributo mágico de cada classe
const CLASS_PRIMARY = {
  barbaro: 'for', bardo: 'car', bruxo: 'car', clerigo: 'sab', druida: 'sab', feiticeiro: 'car',
  guerreiro: 'for', ladino: 'des', mago: 'int', monge: 'des', paladino: 'for', patrulheiro: 'des',
};
const CLASS_MAGIC = {
  bardo: 'car', bruxo: 'car', clerigo: 'sab', druida: 'sab', feiticeiro: 'car', mago: 'int',
  monge: 'sab', paladino: 'car', patrulheiro: 'sab',
};
const CLASS_PHYS = { ladino: 'des', patrulheiro: 'des', monge: 'des' };
const CLASS_RECOMMENDED = {
  barbaro: { for: 15, con: 14, des: 13, sab: 12, car: 10, int: 8 },
  bardo: { car: 15, des: 14, con: 13, sab: 12, int: 10, for: 8 },
  bruxo: { car: 15, con: 14, des: 13, sab: 12, int: 10, for: 8 },
  clerigo: { sab: 15, con: 14, for: 13, car: 12, des: 10, int: 8 },
  druida: { sab: 15, con: 14, des: 13, int: 12, car: 10, for: 8 },
  feiticeiro: { car: 15, con: 14, des: 13, int: 12, sab: 10, for: 8 },
  guerreiro: { for: 15, con: 14, des: 13, sab: 12, car: 10, int: 8 },
  ladino: { des: 15, con: 14, car: 13, sab: 12, int: 10, for: 8 },
  mago: { int: 15, con: 14, des: 13, sab: 12, car: 10, for: 8 },
  monge: { des: 15, sab: 14, con: 13, for: 12, int: 10, car: 8 },
  paladino: { for: 15, con: 14, car: 13, sab: 12, des: 10, int: 8 },
  patrulheiro: { des: 15, con: 14, sab: 13, for: 12, int: 10, car: 8 },
};

// ---------------------------------------------------------------------
// Raças e sub-raças. bonus.all = +N em todos; bonus.primary = no
// atributo principal da classe. Visual: ears, tusks, horns, tail, halo,
// crest, sx/sy (tamanho), skin/hair (cores padrão).
// ---------------------------------------------------------------------
const RACES = {
  humano: {
    name: 'Humano', desc: 'Versáteis e ambiciosos, estão em todo canto.', skin: '#e2b48c',
    subs: {
      comum: { name: 'Humano', bonus: { all: 1 }, perk: '+1 em tudo e +10% de experiência.', mods: { xp: 0.1 } },
      variante: { name: 'Humano Talentoso', bonus: { primary: 2, con: 1 }, perk: 'Um talento especial: +1 no acerto.', mods: { hit: 1 } },
    },
  },
  elfo: {
    name: 'Elfo', desc: 'Graciosos e de vida longa, com sentidos aguçados.', skin: '#f0d2b4', ears: true,
    subs: {
      alto: { name: 'Alto Elfo', bonus: { des: 2, int: 1 }, perk: 'Visão élfica e +10% de dano mágico.', mods: { fov: 2, spell: 0.1 } },
      floresta: { name: 'Elfo da Floresta', bonus: { des: 2, sab: 1 }, perk: 'Visão élfica e +1 de movimento.', mods: { fov: 2, move: 1 } },
      sombras: { name: 'Elfo das Sombras', bonus: { des: 2, car: 1 }, perk: 'Enxerga muito longe no escuro e crítico 1 mais fácil.', mods: { fov: 4, crit: 1 }, skin: '#8a8fb8', hair: '#e8e8e8' },
    },
  },
  anao: {
    name: 'Anão', desc: 'Baixos, teimosos e duros como pedra.', skin: '#d9a77c', sx: 1.1, sy: 0.9,
    subs: {
      colina: { name: 'Anão da Colina', bonus: { con: 2, sab: 1 }, perk: 'Robustez: +4 de vida e +2 por nível.', mods: { mhp: 4, lvhp: 2 } },
      montanha: { name: 'Anão da Montanha', bonus: { con: 2, for: 2 }, perk: 'Acostumado a armaduras: +2 de defesa.', mods: { def: 2 } },
    },
  },
  pequenino: {
    name: 'Pequenino', desc: 'Pequenos, simpáticos e incrivelmente sortudos.', skin: '#efc39b', sx: 0.84, sy: 0.8,
    subs: {
      pesleves: { name: 'Pequenino Pés-Leves', bonus: { des: 2, car: 1 }, perk: 'Sortudo: rola de novo um 1 no d20 ao atacar. +1 de movimento.', mods: { lucky: 1, move: 1 } },
      robusto: { name: 'Pequenino Robusto', bonus: { des: 2, con: 1 }, perk: 'Sortudo e resistente: recebe 2 de dano a menos.', mods: { lucky: 1, ward: 2 } },
    },
  },
  gnomo: {
    name: 'Gnomo', desc: 'Curiosos, inventivos e cheios de energia.', skin: '#f0c9a6', ears: 'small', sx: 0.82, sy: 0.78,
    subs: {
      floresta: { name: 'Gnomo da Floresta', bonus: { int: 2, des: 1 }, perk: 'Ilusionista nato: +1 na CD das suas magias.', mods: { dc: 1 } },
      rochas: { name: 'Gnomo das Rochas', bonus: { int: 2, con: 1 }, perk: 'Engenhoso: +1 de defesa e +4 de mana.', mods: { def: 1, mmp: 4 } },
    },
  },
  meioelfo: {
    name: 'Meio-elfo', desc: 'Entre dois mundos, à vontade em ambos.', skin: '#e9c2a0', ears: 'small',
    subs: {
      comum: { name: 'Meio-elfo', bonus: { car: 2, des: 1, con: 1 }, perk: 'Adaptável: +1 no acerto e visão melhor no escuro.', mods: { hit: 1, fov: 1 } },
    },
  },
  meioorc: {
    name: 'Meio-orc', desc: 'Fortes e intimidadores, com presas à mostra.', skin: '#9fb59a', tusks: true,
    subs: {
      comum: { name: 'Meio-orc', bonus: { for: 2, con: 1 }, perk: 'Implacável (1 vez por combate fica com 1 de vida) e críticos mais fortes.', mods: { relentless: 1, critDmg: 0.5 } },
    },
  },
  draconiano: {
    name: 'Draconiano', desc: 'Descendentes de dragões, com escamas e um sopro elemental.', skin: '#b5452f', crest: true, tail: true,
    subs: {
      vermelho: { name: 'Linhagem Vermelha', bonus: { for: 2, car: 1 }, perk: 'Sopro de Fogo (1 vez por combate).', mods: {}, skill: 'soproFogo', skin: '#b5452f' },
      dourado: { name: 'Linhagem Dourada', bonus: { for: 2, car: 1 }, perk: 'Sopro de Fogo e recebe 1 de dano a menos.', mods: { ward: 1 }, skill: 'soproFogo', skin: '#d4a52f' },
      azul: { name: 'Linhagem Azul', bonus: { for: 2, car: 1 }, perk: 'Sopro de Raio (1 vez por combate).', mods: {}, skill: 'soproRaio', skin: '#3f6fb0' },
      branco: { name: 'Linhagem Branca', bonus: { for: 2, con: 1 }, perk: 'Sopro de Gelo (1 vez por combate).', mods: {}, skill: 'soproGelo', skin: '#cfe3ea' },
      verde: { name: 'Linhagem Verde', bonus: { for: 2, sab: 1 }, perk: 'Sopro Venenoso (1 vez por combate).', mods: {}, skill: 'soproVeneno', skin: '#4f8a4a' },
    },
  },
  infernal: {
    name: 'Sangue-Infernal', desc: 'Um antepassado fez um pacto sombrio. Chifres e cauda denunciam isso.', skin: '#b4505a', horns: true, tail: true,
    subs: {
      chama: { name: 'Linhagem da Chama', bonus: { car: 2, int: 1 }, perk: '+10% de dano mágico e recebe 2 de dano a menos.', mods: { spell: 0.1, ward: 2 } },
      astucia: { name: 'Linhagem da Astúcia', bonus: { car: 2, des: 1 }, perk: 'Crítico 1 mais fácil e +1 de movimento.', mods: { crit: 1, move: 1 }, skin: '#7a5aa0' },
    },
  },
  celeste: {
    name: 'Sangue-Celeste', desc: 'Tocados pelos céus, carregam uma luz suave.', skin: '#f2dcc0', halo: true,
    subs: {
      protetor: { name: 'Protetor Celeste', bonus: { car: 2, sab: 1 }, perk: '+25% de cura e regenera 1 de vida por turno.', mods: { heal: 0.25, regen: 1 } },
      flagelo: { name: 'Flagelo Celeste', bonus: { car: 2, con: 1 }, perk: '+30% de dano contra mortos-vivos.', mods: { undead: 0.3 } },
    },
  },
};

const raceSub = (race, sub) => {
  const r = RACES[race] || RACES.humano;
  return r.subs[sub] || Object.values(r.subs)[0];
};
const firstSub = (race) => Object.keys(RACES[race].subs)[0];

// ---------------------------------------------------------------------
// Antecedentes
// ---------------------------------------------------------------------
const BACKGROUNDS = {
  acolito: { name: 'Acólito', desc: 'Criado num templo, aprendeu a cuidar dos feridos.', perk: '+3 Poções e +10% de cura.', mods: { heal: 0.1 } },
  artesao: { name: 'Artesão', desc: 'Aprendiz de uma guilda de ferreiros.', perk: 'Começa com uma Espada de Ferro.', mods: {} },
  artista: { name: 'Artista', desc: 'Viveu de palcos, praças e aplausos.', perk: '+5% de desconto na loja e +30 de ouro.', mods: { shop: 0.05 } },
  charlatao: { name: 'Charlatão', desc: 'Vendeu muito remédio que não curava nada.', perk: '+50 de ouro e 2 Bombas.', mods: {} },
  criminoso: { name: 'Criminoso', desc: 'Sabe abrir fechaduras e bolsos alheios.', perk: '+80 de ouro.', mods: {} },
  eremita: { name: 'Eremita', desc: 'Anos de meditação longe de todos.', perk: '+2 Éteres e +4 de mana.', mods: { mmp: 4 } },
  erudito: { name: 'Erudito', desc: 'Passou anos entre livros e pergaminhos.', perk: '+3 Éteres e +1 na CD.', mods: { dc: 1 } },
  forasteiro: { name: 'Forasteiro', desc: 'Cresceu nas terras selvagens, longe das cidades.', perk: '+6 de vida e enxerga mais longe.', mods: { mhp: 6, fov: 1 } },
  heroi: { name: 'Herói do Povo', desc: 'Já salvou sua aldeia uma vez. Todos contam com você.', perk: '+1 no acerto.', mods: { hit: 1 } },
  marinheiro: { name: 'Marinheiro', desc: 'Anos no convés, enfrentando tempestades.', perk: '+2 de agilidade e +4 de vida.', mods: { spd: 2, mhp: 4 } },
  nobre: { name: 'Nobre', desc: 'Nasceu com um sobrenome importante e um cofre cheio.', perk: '+120 de ouro.', mods: {} },
  orfao: { name: 'Órfão das Ruas', desc: 'Sobreviveu sozinho nas vielas da cidade.', perk: '+2 de agilidade e 1 Bomba.', mods: { spd: 2 } },
  soldado: { name: 'Soldado', desc: 'Serviu na guarda de uma cidade distante.', perk: 'Começa com um Gibão de Couro.', mods: {} },
  andarilho: { name: 'Andarilho', desc: 'Cresceu nas estradas, sempre em movimento.', perk: '+1 de movimento em combate.', mods: { move: 1 } },
};

const LOOK_OPTIONS = {
  skin: ['#f6d7bd', '#efc39b', '#e2b48c', '#c99a6e', '#a8754d', '#8d5a3b', '#6b4128', '#9fb59a', '#a3a7b8', '#8a8fb8', '#b4505a', '#7a5aa0', '#b5452f', '#d4a52f', '#3f6fb0', '#4f8a4a', '#cfe3ea'],
  hairColor: ['#1d1d1d', '#3b2416', '#6b3a1e', '#a0632e', '#d4a017', '#e8d7b0', '#e8e8e8', '#b8402f', '#4a7a2e', '#5b6fd0', '#c76bb0'],
  hairStyle: [['curto', 'Curto'], ['franja', 'Franja'], ['longo', 'Longo'], ['ondulado', 'Ondulado'], ['rabo', 'Rabo de cavalo'], ['tranca', 'Trança'], ['coque', 'Coque'], ['cacheado', 'Cacheado'], ['moicano', 'Moicano'], ['raspado', 'Raspado'], ['careca', 'Careca']],
  beard: [['none', 'Nenhuma'], ['porFazer', 'Por fazer'], ['bigode', 'Bigode'], ['cavanhaque', 'Cavanhaque'], ['curta', 'Curta'], ['cheia', 'Cheia'], ['longa', 'Longa']],
  eyes: ['#3b2a1a', '#2f6fb0', '#3f8a3f', '#7a4a22', '#7a7f8a', '#9b5de5', '#d4a017', '#c0392b'],
  face: [['none', 'Nada'], ['sardas', 'Sardas'], ['cicatriz', 'Cicatriz'], ['pintura', 'Pintura de guerra'], ['tatuagem', 'Tatuagem']],
  outfit: ['#b5382c', '#3552c9', '#2f4a3e', '#4a6b2f', '#6b4f2a', '#c9cfd8', '#5b2a6b', '#d98b2b', '#2a2a35', '#e8e2d0', '#8a2f6b', '#2a1f3a'],
  pants: ['#3a2a22', '#2a3480', '#23302a', '#3d3222', '#5b6270', '#1f1f26', '#4a3820', '#6b2a2a'],
};

const RANDOM_NAMES = ['Aren', 'Lira', 'Kai', 'Sol', 'Bryn', 'Nara', 'Tavi', 'Mika', 'Rune', 'Zeno', 'Ayla', 'Dorn', 'Pip', 'Vex', 'Elo', 'Thar', 'Ysra', 'Gorm', 'Quill', 'Seren'];

const attrMod = (v) => Math.floor((v - 10) / 2);
const signed = (n) => (n >= 0 ? `+${n}` : String(n));

function defaultLook(cls, race = 'humano', sub) {
  const b = HERO_LOOK[cls];
  const r = RACES[race] || RACES.humano;
  const s = raceSub(race, sub);
  return {
    skin: s.skin || r.skin || b.skin, hairStyle: 'curto', hairColor: s.hair || b.hair, beard: 'none',
    eyes: '#3b2a1a', face: 'none', body: b.body, pants: b.pants, headgear: true,
  };
}

function defaultSpec(cls = 'guerreiro') {
  return {
    name: '', cls, sub: SUBCLASSES[cls][0].id, race: 'humano', subrace: 'comum', bg: 'soldado',
    deity: deitiesFor(cls)[0], attrs: { ...CLASS_RECOMMENDED[cls] }, look: defaultLook(cls),
  };
}

// Bônus de atributo da sub-raça (resolvendo "all" e "primary")
function raceBonus(race, sub, cls) {
  const b = raceSub(race, sub).bonus || {};
  const out = {};
  for (const a of ATTRS) out[a.id] = b.all || 0;
  for (const [k, v] of Object.entries(b)) {
    if (k === 'all') continue;
    const id = k === 'primary' ? CLASS_PRIMARY[cls] : k;
    out[id] += v;
  }
  return out;
}

function finalAttrs(attrs, race, sub, cls) {
  const rb = raceBonus(race, sub, cls);
  const out = {};
  for (const a of ATTRS) out[a.id] = attrs[a.id] + rb[a.id];
  return out;
}

function pointsUsed(attrs) {
  return ATTRS.reduce((s, a) => s + POINT_COST[attrs[a.id]], 0);
}

// Soma dos bônus passivos de raça, subclasse, divindade e antecedente
function collectMods(spec) {
  const out = {};
  const add = (m) => { for (const [k, v] of Object.entries(m || {})) out[k] = (out[k] || 0) + v; };
  add(raceSub(spec.race, spec.subrace).mods);
  const sc = (SUBCLASSES[spec.cls] || []).find((s) => s.id === spec.sub);
  if (sc) add(sc.mods);
  if (spec.deity && DEITIES[spec.deity]) add(DEITIES[spec.deity].mods);
  if (spec.bg && BACKGROUNDS[spec.bg]) add(BACKGROUNDS[spec.bg].mods);
  return out;
}

// Estatísticas iniciais a partir da ficha
function deriveStats(cls, race, fin, mods = {}) {
  const c = CLASSES[cls].base;
  const m = (id) => attrMod(fin[id]);
  const phys = CLASS_PHYS[cls] || 'for';
  const magic = CLASS_MAGIC[cls] ? m(CLASS_MAGIC[cls]) : Math.max(m('int'), m('sab'));
  return {
    mhp: Math.max(10, c.mhp + m('con') * 3 + (mods.mhp || 0)),
    mmp: Math.max(4, c.mmp + Math.max(0, magic) * 2 + (mods.mmp || 0)),
    atk: Math.max(1, c.atk + m(phys)),
    def: Math.max(0, c.def + Math.max(0, m('con'))),
    mag: Math.max(0, c.mag + magic),
    spd: Math.max(1, c.spd + m('des')),
  };
}

// Visual completo: classe + raça + aparência escolhida + o que está equipado
function buildLook(cls, race, look, sub, equip) {
  const b = HERO_LOOK[cls];
  const r = RACES[race] || {};
  const l = look || {};
  const eq = equip || startingEquip(cls);
  const V = (slot) => (eq[slot] && EQUIPS[eq[slot]] ? EQUIPS[eq[slot]].vis : null);
  const weapon = V('arma');
  const offhand = V('secundaria');
  const ranged = V('distancia');
  const atk = CLASSES[cls].attack;
  let attackWith;
  if (atk.kind === 'mag') {
    if (weapon && weapon.w === 'staff') attackWith = 'staff';
    else if (offhand && ['orb', 'tome', 'lute'].includes(offhand.w)) attackWith = offhand.w;
    else attackWith = 'cast';
  } else if (atk.range > 1 && ranged) attackWith = 'bow';
  else attackWith = weapon ? weapon.w : 'fist';
  const boots = V('botas');
  const cape = V('capa');
  return {
    skin: l.skin || b.skin,
    hair: l.hairColor || b.hair,
    hairStyle: l.hairStyle || 'curto',
    beardStyle: l.beard || 'none',
    eyes: l.eyes || '#3b2a1a',
    face: l.face,
    body: l.body || b.body,
    pants: l.pants || b.pants,
    headgear: l.headgear !== false,
    armor: V('armadura') || { a: 'cloth' },
    head: V('cabeca'),
    cape: cape ? cape.color : null,
    gloves: V('luvas'),
    boots: boots || { color: '#2e2228' },
    amulet: V('amuleto'),
    backpack: V('mochila'),
    pouch: V('algibeira'),
    weapon,
    offhand,
    ranged,
    attackWith,
    ears: r.ears,
    tusks: r.tusks,
    horns: r.horns,
    tail: r.tail,
    halo: r.halo,
    crest: r.crest,
    sx: r.sx,
    sy: r.sy,
  };
}

function playerLook() {
  const p = G.player;
  return buildLook(p.cls, p.race, p.look, p.subrace, p.equip);
}

// ---------------------------------------------------------------------
// Atalhos para o jogador atual
// ---------------------------------------------------------------------
function pMod(id) {
  const p = G.player;
  return p && p.attrs ? attrMod(p.attrs[id]) : 0;
}

// Bônus passivos do jogador (com compatibilidade para saves antigos)
function playerMods() {
  const p = G.player;
  if (!p) return {};
  // Raça, subclasse, divindade e antecedente + perícias e talentos
  const key = `${p.race}|${p.subrace}|${p.cls}|${p.sub}|${p.deity}|${p.bg}|${progressionKey(p)}`;
  if (p._modsKey !== key) {
    const m = collectMods({ race: p.race || 'humano', subrace: p.subrace, cls: p.cls, sub: p.sub, deity: p.deity, bg: p.bg });
    for (const [k, v] of Object.entries(progressionMods(p))) m[k] = (m[k] || 0) + v;
    p._mods = m;
    p._modsKey = key;
  }
  return p._mods;
}
const pm = (k) => playerMods()[k] || 0;

function subclassOf(p = G.player) {
  return (SUBCLASSES[p.cls] || []).find((s) => s.id === p.sub);
}
