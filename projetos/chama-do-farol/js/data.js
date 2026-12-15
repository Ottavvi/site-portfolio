'use strict';

// ---------- Utilidades ----------
const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const randf = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// ---------- Constantes ----------
const TILE = 32;
const VIEW_W = 20;
const VIEW_H = 15;
// Tela lógica de 640x480. RES = quantos pixels reais por pixel lógico
// (escolhido pela tela e reduzido sozinho se o jogo ficar lento).
const VW = 640;
const VH = 480;
let RES = 2;
const LAST_FLOOR = 5;
const SAVE_KEY = 'chama-do-farol-save-v1';

// ---------- Classes ----------
// attack = ataque básico (custa a Ação). move = casas por turno. critMin = menor d20 que vira crítico.
// fx = animação usada pelo ataque.
const CLASSES = {
  guerreiro: {
    name: 'Guerreiro',
    desc: 'Muita vida e armadura. Luta corpo a corpo e aguenta a linha de frente.',
    base: { mhp: 45, mmp: 8, atk: 10, def: 6, mag: 2, spd: 5 },
    grow: { mhp: 9, mmp: 1, atk: 3, def: 2, mag: 0, spd: 1 },
    attack: { name: 'Espada', short: 'Espada', range: 1, kind: 'phys', power: 1, fx: 'slash' },
    move: 5,
    critMin: 20,
    skills: [[1, 'golpeForte'], [3, 'gritoGuerra'], [6, 'giroLamina']],
  },
  paladino: {
    name: 'Paladino',
    desc: 'Armadura pesada e fé. Golpes sagrados (fortes contra mortos-vivos), cura com as mãos e aura de proteção.',
    base: { mhp: 42, mmp: 12, atk: 9, def: 7, mag: 6, spd: 4 },
    grow: { mhp: 8, mmp: 2, atk: 2, def: 2, mag: 2, spd: 1 },
    attack: { name: 'Martelo', short: 'Martelo', range: 1, kind: 'phys', power: 1, fx: 'slash' },
    move: 4,
    critMin: 20,
    skills: [[1, 'golpeDivino'], [2, 'maosCura'], [4, 'auraProtecao'], [6, 'luzSagrada']],
  },
  ladino: {
    name: 'Ladino',
    desc: 'Rápido: anda mais, Ataque Furtivo (+50% no 1º acerto do turno), crítico com 17+ e Disparada/Desengajar como ação bônus.',
    base: { mhp: 34, mmp: 12, atk: 8, def: 4, mag: 5, spd: 10 },
    grow: { mhp: 8, mmp: 2, atk: 2, def: 1, mag: 1, spd: 2 },
    attack: { name: 'Adaga', short: 'Adaga', range: 1, kind: 'phys', power: 1, fx: 'slash' },
    move: 6,
    critMin: 17,
    skills: [[1, 'facaArremessada'], [2, 'golpeDuplo'], [3, 'roubar'], [5, 'veneno']],
  },
  patrulheiro: {
    name: 'Patrulheiro',
    desc: 'Arqueiro de longo alcance (7 casas). Desengajar como ação bônus: recua e atira no mesmo turno. Marca a presa e faz chover flechas.',
    base: { mhp: 36, mmp: 12, atk: 9, def: 5, mag: 4, spd: 8 },
    grow: { mhp: 8, mmp: 2, atk: 3, def: 1, mag: 1, spd: 2 },
    attack: { name: 'Arco', short: 'Arco', range: 7, kind: 'phys', power: 1.0, fx: 'arrow' },
    move: 6,
    critMin: 19,
    skills: [[1, 'tiroCerteiro'], [2, 'marcaCacador'], [4, 'chuvaFlechas'], [6, 'tiroDuplo']],
  },
  mago: {
    name: 'Mago',
    desc: 'Frágil, mas ataca de longe e tem magias em área. Mantenha distância!',
    base: { mhp: 30, mmp: 24, atk: 4, def: 4, mag: 11, spd: 6 },
    grow: { mhp: 6, mmp: 4, atk: 1, def: 1, mag: 3, spd: 1 },
    attack: { name: 'Rajada Arcana', short: 'Rajada', range: 5, kind: 'mag', power: 0.8, fx: 'arcane' },
    move: 5,
    critMin: 20,
    skills: [[1, 'fogo'], [1, 'cura'], [4, 'raio'], [7, 'nevasca']],
  },
  druida: {
    name: 'Druida',
    desc: 'Magia da natureza: prende inimigos com raízes, cura, espinhos em área e tempestade.',
    base: { mhp: 32, mmp: 22, atk: 5, def: 4, mag: 10, spd: 6 },
    grow: { mhp: 7, mmp: 3, atk: 1, def: 1, mag: 3, spd: 1 },
    attack: { name: 'Espinho', short: 'Espinho', range: 4, kind: 'mag', power: 0.85, fx: 'thorn' },
    move: 5,
    critMin: 20,
    skills: [[1, 'raizes'], [1, 'curaNatureza'], [3, 'espinhos'], [6, 'tempestade']],
  },
};

// ---------- Habilidades ----------
// act: 'action' ou 'bonus'. target: 'one' (um inimigo), 'self', 'around' (todos colados em você),
// 'area' (inimigo escolhido + raio `area` em volta, com teste de resistência).
// vsUndead = multiplicador contra mortos-vivos. root = turnos preso (se falhar no teste).
const SKILLS = {
  golpeForte: { name: 'Golpe Forte', short: 'G. Forte', mp: 3, act: 'action', range: 1, target: 'one', kind: 'phys', power: 1.8, fx: 'heavy', desc: 'Um ataque pesado corpo a corpo.' },
  gritoGuerra: { name: 'Grito de Guerra', short: 'Grito', mp: 4, act: 'bonus', target: 'self', kind: 'buff', stat: 'atk', amount: 0.5, turns: 3, desc: '+50% de ataque por 3 turnos. Usa a ação bônus.' },
  giroLamina: { name: 'Giro da Lâmina', short: 'Giro', mp: 7, act: 'action', range: 1, target: 'around', kind: 'phys', power: 1.2, fx: 'spin', desc: 'Ataca todos os inimigos colados em você.' },

  golpeDivino: { name: 'Golpe Divino', short: 'Divino', mp: 4, act: 'action', range: 1, target: 'one', kind: 'phys', power: 1.6, vsUndead: 1.6, fx: 'holy', desc: 'Golpe sagrado. Dano extra contra mortos-vivos.' },
  maosCura: { name: 'Mãos que Curam', short: 'Mãos', mp: 4, act: 'bonus', target: 'self', kind: 'heal', power: 2.4, desc: 'Recupera vida. Usa a ação bônus.' },
  auraProtecao: { name: 'Aura de Proteção', short: 'Aura', mp: 4, act: 'bonus', target: 'self', kind: 'buff', stat: 'def', amount: 0.6, turns: 3, desc: '+60% de defesa (e CA) por 3 turnos. Usa a ação bônus.' },
  luzSagrada: { name: 'Luz Sagrada', short: 'Luz', mp: 8, act: 'action', range: 4, target: 'area', area: 1, kind: 'mag', power: 1.4, vsUndead: 1.6, fx: 'holy', desc: 'Explosão de luz numa área 3x3. Forte contra mortos-vivos.' },

  facaArremessada: { name: 'Faca Arremessada', short: 'Faca', mp: 1, act: 'action', range: 5, target: 'one', kind: 'phys', power: 0.8, fx: 'knife', desc: 'Ataque à distância.' },
  golpeDuplo: { name: 'Golpe Duplo', short: 'Duplo', mp: 4, act: 'action', range: 1, target: 'one', kind: 'phys', power: 0.9, hits: 2, fx: 'slash', desc: 'Dois golpes, cada um com a sua rolagem.' },
  roubar: { name: 'Roubar', short: 'Roubar', mp: 2, act: 'bonus', range: 1, target: 'one', kind: 'steal', desc: 'Tenta roubar ouro ou um item. Usa a ação bônus.' },
  veneno: { name: 'Lâmina Venenosa', short: 'Veneno', mp: 5, act: 'action', range: 1, target: 'one', kind: 'phys', power: 1.0, poison: true, fx: 'poison', desc: 'Ataque que envenena por 4 turnos.' },

  tiroCerteiro: { name: 'Tiro Certeiro', short: 'Certeiro', mp: 3, act: 'action', range: 8, target: 'one', kind: 'phys', power: 1.8, hitBonus: 3, fx: 'arrow', desc: 'Flecha precisa: +3 no acerto e dano alto.' },
  marcaCacador: { name: 'Marca do Caçador', short: 'Marca', mp: 3, act: 'bonus', target: 'self', kind: 'buff', stat: 'atk', amount: 0.35, turns: 3, desc: '+35% de ataque por 3 turnos. Usa a ação bônus.' },
  chuvaFlechas: { name: 'Chuva de Flechas', short: 'Chuva', mp: 6, act: 'action', range: 7, target: 'area', area: 1, kind: 'phys', power: 1.1, fx: 'arrows', desc: 'Flechas caem numa área 3x3.' },
  tiroDuplo: { name: 'Tiro Duplo', short: 'Duplo', mp: 5, act: 'action', range: 7, target: 'one', kind: 'phys', power: 0.85, hits: 2, fx: 'arrow', desc: 'Duas flechas, cada uma com a sua rolagem.' },

  fogo: { name: 'Fogo', short: 'Fogo', mp: 4, act: 'action', range: 6, target: 'one', kind: 'mag', power: 1.6, fx: 'fire', desc: 'Uma bola de fogo à distância.' },
  cura: { name: 'Cura', short: 'Cura', mp: 5, act: 'bonus', target: 'self', kind: 'heal', power: 2.2, desc: 'Recupera vida. Usa a ação bônus.' },
  raio: { name: 'Raio', short: 'Raio', mp: 8, act: 'action', range: 6, target: 'area', area: 1, kind: 'mag', power: 1.3, fx: 'lightning', desc: 'Atinge o alvo e tudo em volta dele (3x3).' },
  nevasca: { name: 'Nevasca', short: 'Nevasca', mp: 14, act: 'action', range: 6, target: 'area', area: 2, kind: 'mag', power: 2.0, fx: 'ice', desc: 'Tempestade de gelo numa área grande (5x5).' },

  raizes: { name: 'Raízes', short: 'Raízes', mp: 3, act: 'action', range: 6, target: 'one', kind: 'mag', power: 0.6, root: 2, fx: 'thorn', desc: 'Pequeno dano e, se o alvo falhar no teste, fica preso por 2 turnos (não anda).' },
  curaNatureza: { name: 'Bênção da Natureza', short: 'Bênção', mp: 5, act: 'bonus', target: 'self', kind: 'heal', power: 2.2, desc: 'Recupera vida. Usa a ação bônus.' },
  espinhos: { name: 'Campo de Espinhos', short: 'Espinhos', mp: 7, act: 'action', range: 5, target: 'area', area: 1, kind: 'mag', power: 1.3, fx: 'thorns', desc: 'Espinhos brotam do chão numa área 3x3.' },
  tempestade: { name: 'Tempestade', short: 'Tempest.', mp: 13, act: 'action', range: 6, target: 'area', area: 2, kind: 'mag', power: 1.8, fx: 'lightning', desc: 'Relâmpagos numa área grande (5x5).' },
};

// ---------- Itens ----------
const ITEMS = {
  pocao: { name: 'Poção', price: 15, use: 'heal', amount: 35, desc: 'Recupera 35 de vida.' },
  eter: { name: 'Éter', price: 25, use: 'mana', amount: 15, desc: 'Recupera 15 de mana.' },
  elixir: { name: 'Elixir', price: 150, use: 'full', desc: 'Recupera toda a vida e a mana.' },
  corda: { name: 'Corda', price: 20, use: 'tool', desc: 'Para subir pelos pontos de corda: feixes de luz que descem de buracos no teto. Não se gasta.' },
  bomba: { name: 'Bomba', price: 40, use: 'bomb', amount: 30, battleOnly: true, desc: 'Arremesse (alcance 4): cerca de 30 de dano numa área 3x3. Usa a ação.' },
};

// Equipamentos: veja js/items.js

// ---------- Inimigos ----------
// ac = Classe de Armadura, hit = bônus no d20, move = casas por turno.
// melee/ranged = ataques básicos; skill = especial com chance; skills = lista (chefe).
const ENEMIES = {
  slime: { name: 'Slime', hp: 14, atk: 6, def: 1, mag: 0, spd: 3, ac: 10, hit: 4, move: 3, xp: 5, gold: 4, color: '#5fd068', shape: 'slime' },
  morcego: { name: 'Morcego', hp: 11, atk: 6, def: 0, mag: 0, spd: 12, ac: 13, hit: 4, move: 6, xp: 5, gold: 3, color: '#7b5ea7', shape: 'bat' },
  goblin: {
    name: 'Goblin', hp: 22, atk: 9, def: 3, mag: 0, spd: 7, ac: 12, hit: 5, move: 5, xp: 11, gold: 9, color: '#8db040', shape: 'goblin',
    ranged: { name: 'Funda', kind: 'phys', power: 0.8, range: 4, fx: 'stone' },
  },
  esqueleto: { name: 'Esqueleto', undead: true, hp: 30, atk: 12, def: 6, mag: 0, spd: 6, ac: 13, hit: 6, move: 4, xp: 17, gold: 12, color: '#e8e2d0', shape: 'skeleton' },
  fantasma: {
    name: 'Fantasma', undead: true, hp: 26, atk: 7, def: 3, mag: 13, spd: 8, ac: 12, hit: 6, move: 5, xp: 19, gold: 14, color: '#bfe3ff', shape: 'ghost',
    physResist: 0.5, magWeak: true, melee: { name: 'Toque Gélido', kind: 'mag', power: 1.0, range: 1, fx: 'frost' },
  },
  orc: {
    name: 'Orc', hp: 44, atk: 16, def: 7, mag: 0, spd: 5, ac: 13, hit: 7, move: 4, xp: 28, gold: 22, color: '#5d7a3a', shape: 'orc',
    skill: { name: 'Pancada', kind: 'phys', power: 1.5, range: 1, chance: 0.3 },
  },
  sombra: { name: 'Sombra', undead: true, hp: 14, atk: 9, def: 2, mag: 0, spd: 9, ac: 11, hit: 5, move: 5, xp: 0, gold: 0, color: '#6a3d9a', shape: 'shade' },
  vorgath: {
    name: 'Vorgath', undead: true, hp: 250, atk: 24, def: 8, mag: 20, spd: 9, ac: 15, hit: 7, move: 4, xp: 0, gold: 0, color: '#a050ff', shape: 'boss', boss: true,
    skills: [
      { name: 'Garra Sombria', kind: 'phys', power: 1.3, range: 1 },
      { name: 'Sopro das Trevas', kind: 'mag', power: 1.4, range: 5, fx: 'dark' },
      { name: 'Drenar Luz', kind: 'mag', power: 1.0, range: 4, drain: true, fx: 'drain' },
    ],
  },
};

const FLOOR_POOLS = {
  1: ['slime', 'slime', 'morcego'],
  2: ['slime', 'morcego', 'goblin'],
  3: ['goblin', 'morcego', 'esqueleto'],
  4: ['esqueleto', 'fantasma', 'goblin', 'orc'],
  5: ['fantasma', 'orc', 'esqueleto'],
};

const TIPS = [
  'Esquivar faz os inimigos atacarem com desvantagem: rolam dois d20 e ficam com o menor.',
  'Atacar à distância com um inimigo colado em você dá desvantagem. Afaste-se primeiro!',
  'Sair de perto de um inimigo provoca um ataque de oportunidade. Use Desengajar para evitar.',
  'Fantasmas resistem a golpes físicos, mas magia os machuca muito.',
  'Os monstros só te perseguem quando você consegue vê-los. Às vezes vale dar a volta.',
  'Para fugir de um combate, termine o turno bem longe e fora da vista dos inimigos.',
  'Os baús dos andares mais fundos guardam coisas melhores.',
  'Ao subir de nível você recupera parte da vida e da mana.',
];

// ---------- Vila ----------
// T árvore · ~ água · R telhado · # parede · D porta · = caminho · , flores · > entrada da caverna
// b arbusto · o pedra · f cerca · l poste de luz · w poço · c caixotes · s placa
const VILLAGE_MAP = [
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'T.b...,....o.....T.......bb..T',
  'T..RRRRRR.............RRRRRR.T',
  'T..######....,........######.T',
  'T..##D###cc...........###D##cT',
  'T...l=...................=l..T',
  'T....=====================...T',
  'T..,......l=.......=.........T',
  'T..........=.......=...~~~...T',
  'T....T.....=..,....=..~~~~~.oT',
  'T..........=....w..=..~~~~~..T',
  'T..........=========l..~~~...T',
  'T..,..........=..............T',
  'T.............=.......,ffffffT',
  'T....RRRRRR...=..............T',
  'T.b..######...=.........T..b.T',
  'T....##D###...=..............T',
  'T.....l=......=.....,........T',
  'T......========..............T',
  'T.............=====>.s.......T',
  'T..T..............o..o.......T',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
];
const VILLAGE_NPCS = [
  { id: 'anciao', name: 'Ancião Odo', x: 15, y: 8, body: '#6b4f9e', hair: '#e8e8e8', skin: '#e0b48a', beard: true, staff: true },
  { id: 'mercadora', name: 'Mercadora Lia', x: 7, y: 5, body: '#2e8b57', hair: '#4a2a12', skin: '#c98b5e', long: true },
  { id: 'curandeira', name: 'Curandeira Iris', x: 24, y: 5, body: '#f0f0f0', hair: '#d4a017', skin: '#f1c9a5', long: true },
  { id: 'crianca', name: 'Tico', x: 10, y: 17, body: '#e67e22', hair: '#2b1b0e', skin: '#8d5a3b', small: true },
  { id: 'guarda', name: 'Guarda Bruno', x: 20, y: 18, body: '#7f8c8d', hair: '#333', skin: '#d9a77c', helmet: true },
];

const HERO_LOOK = {
  guerreiro: { body: '#b5382c', hair: '#6b3a1e', skin: '#e2b48c', pants: '#3a2a22', gear: 'sword', cape: '#7a1f18' },
  paladino: { body: '#c9cfd8', hair: '#c98b2b', skin: '#e7b98f', pants: '#5b6270', gear: 'shield', helmet: '#e0c25a', cape: '#2f4fa8' },
  ladino: { body: '#2f4a3e', hair: '#1d1d1d', skin: '#b97c55', pants: '#23302a', gear: 'hood' },
  patrulheiro: { body: '#4a6b2f', hair: '#7a4a22', skin: '#d6a37a', pants: '#3d3222', gear: 'bow', cape: '#35502a' },
  mago: { body: '#3552c9', hair: '#e8d7b0', skin: '#f0c9a6', pants: '#2a3480', gear: 'hat', robe: true },
  druida: { body: '#6b4f2a', hair: '#4a7a2e', skin: '#c99a6e', pants: '#4a3820', gear: 'leaves', robe: true },
};
