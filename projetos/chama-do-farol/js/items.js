'use strict';

// =====================================================================
// Equipamento, mochila e algibeira
// - p.equip: { slot: id | null }
// - p.bag:   casas da mochila (array com { id, n } ou null)
// - p.pouch: casas da algibeira (só consumíveis; uso rápido em combate)
// =====================================================================

const SLOTS = [
  { id: 'cabeca', name: 'Cabeça', accepts: 'cabeca' },
  { id: 'capa', name: 'Capa', accepts: 'capa' },
  { id: 'armadura', name: 'Armadura', accepts: 'armadura' },
  { id: 'luvas', name: 'Luvas', accepts: 'luvas' },
  { id: 'botas', name: 'Botas', accepts: 'botas' },
  { id: 'amuleto', name: 'Amuleto', accepts: 'amuleto' },
  { id: 'anel1', name: 'Anel', accepts: 'anel' },
  { id: 'anel2', name: 'Anel', accepts: 'anel' },
  { id: 'mochila', name: 'Mochila', accepts: 'mochila' },
  { id: 'algibeira', name: 'Algibeira', accepts: 'algibeira' },
  { id: 'arma', name: 'Arma principal', accepts: 'arma' },
  { id: 'secundaria', name: 'Mão secundária', accepts: 'secundaria' },
  { id: 'distancia', name: 'Arma à distância', accepts: 'distancia' },
];
const SLOT_BY_ID = Object.fromEntries(SLOTS.map((s) => [s.id, s]));

const RARITY = {
  comum: { name: 'Comum', color: '#e6e0d0' },
  incomum: { name: 'Incomum', color: '#7ddc6a' },
  raro: { name: 'Raro', color: '#5aa8ff' },
  epico: { name: 'Muito raro', color: '#c77dff' },
};

const BASE_BAG = 4; // bolsos: casas sem mochila
const STACK_MAX = 10;

// ---------------------------------------------------------------------
// Catálogo de equipamentos. slot = onde vai; vis = como aparece no corpo.
// hands: 2 = arma de duas mãos (ocupa a mão secundária).
// ---------------------------------------------------------------------
const EQUIPS = {
  // Armas
  adaga: { name: 'Adaga Velha', slot: 'arma', also: ['secundaria'], atk: 1, price: 8, vis: { w: 'dagger' }, desc: 'Leve e fácil de esconder.' },
  espadaGasta: { name: 'Espada Gasta', slot: 'arma', atk: 1, price: 10, vis: { w: 'sword' }, desc: 'Já viu dias melhores, mas ainda corta.' },
  espadaCurta: { name: 'Espada Curta', slot: 'arma', atk: 2, price: 30, vis: { w: 'sword', len: 0.8 }, desc: 'Rápida e equilibrada.' },
  espadaFerro: { name: 'Espada de Ferro', slot: 'arma', atk: 4, price: 60, vis: { w: 'sword' }, desc: 'Uma lâmina sólida de ferreiro.' },
  laminaRunica: { name: 'Lâmina Rúnica', slot: 'arma', atk: 9, mag: 3, price: 220, rarity: 'raro', vis: { w: 'sword', rune: '#7fd8ff' }, desc: 'Runas azuis brilham ao longo do fio.' },
  machadinha: { name: 'Machadinha', slot: 'arma', also: ['secundaria'], atk: 3, price: 40, vis: { w: 'axe' }, desc: 'Boa para lenha e para goblins.' },
  machadoGasto: { name: 'Machado Grande Gasto', slot: 'arma', hands: 2, atk: 1, price: 12, vis: { w: 'greataxe' }, desc: 'Pesado, de duas mãos.' },
  machadoGrande: { name: 'Machado de Guerra', slot: 'arma', hands: 2, atk: 7, price: 140, rarity: 'incomum', vis: { w: 'greataxe', steel: '#dfe4ea' }, desc: 'Duas mãos, lâmina dupla.' },
  maca: { name: 'Maça', slot: 'arma', atk: 1, price: 12, vis: { w: 'mace' }, desc: 'Simples e eficiente.' },
  macaFerro: { name: 'Maça Cravejada', slot: 'arma', atk: 4, price: 70, vis: { w: 'mace', spikes: true }, desc: 'Cravos de ferro na cabeça.' },
  martelo: { name: 'Martelo de Guerra', slot: 'arma', atk: 1, price: 14, vis: { w: 'hammer' }, desc: 'O preferido dos templários.' },
  cajado: { name: 'Cajado de Carvalho', slot: 'arma', hands: 2, atk: 1, mag: 1, price: 12, vis: { w: 'staff' }, desc: 'Duas mãos. Canaliza magia.' },
  cajadoArcano: { name: 'Cajado Arcano', slot: 'arma', hands: 2, atk: 1, mag: 6, price: 170, rarity: 'raro', vis: { w: 'staff', gem: '#c77dff' }, desc: 'Duas mãos. Um cristal pulsa na ponta.' },
  // Armas à distância
  arcoCurto: { name: 'Arco Curto', slot: 'distancia', atk: 1, price: 15, vis: { w: 'bow' }, desc: 'Arco de caça.' },
  arcoLongo: { name: 'Arco Longo', slot: 'distancia', atk: 5, price: 130, rarity: 'incomum', vis: { w: 'bow', long: true }, desc: 'Teixo envergado, flechas longas.' },
  // Mão secundária
  broquel: { name: 'Broquel', slot: 'secundaria', def: 1, price: 15, vis: { w: 'shield', color: '#8a5a2e', rim: '#9aa3ab' }, desc: 'Pequeno escudo de madeira.' },
  escudoTemplo: { name: 'Escudo do Templo', slot: 'secundaria', def: 1, price: 20, vis: { w: 'shield', color: '#2f4fa8', rim: '#e0c25a', cross: true }, desc: 'Escudo com o brasão da ordem.' },
  escudoAco: { name: 'Escudo de Aço', slot: 'secundaria', def: 4, price: 110, rarity: 'incomum', vis: { w: 'shield', color: '#aab3bd', rim: '#e6eaee', steel: true }, desc: 'Pesado, mas para quase tudo.' },
  alaude: { name: 'Alaúde', slot: 'secundaria', mag: 1, price: 20, vis: { w: 'lute' }, desc: 'Fica nas costas até a hora da canção.' },
  tomo: { name: 'Tomo Sombrio', slot: 'secundaria', mag: 1, price: 20, vis: { w: 'tome' }, desc: 'As páginas sussurram à noite.' },
  orbe: { name: 'Orbe Flamejante', slot: 'secundaria', mag: 1, price: 20, vis: { w: 'orb' }, desc: 'Flutua ao seu lado, sempre morno.' },
  // Armaduras
  roupas: { name: 'Roupas Simples', slot: 'armadura', price: 0, vis: { a: 'cloth' }, desc: 'Camisa, calça e um cinto.' },
  tunicaMago: { name: 'Túnica de Estudante', slot: 'armadura', mag: 1, price: 15, vis: { a: 'robe' }, desc: 'Bordada com runas simples.' },
  vestesSagradas: { name: 'Vestes Sagradas', slot: 'armadura', price: 15, vis: { a: 'robe', trim: '#e0c25a' }, desc: 'Vestes brancas de templo.' },
  vestesDruida: { name: 'Vestes do Bosque', slot: 'armadura', price: 15, vis: { a: 'robe', trim: '#7fd05a' }, desc: 'Tecido rústico, cheiro de musgo.' },
  peles: { name: 'Peles Velhas', slot: 'armadura', def: 1, price: 15, vis: { a: 'hide' }, desc: 'Peles costuradas à mão.' },
  gibao: { name: 'Gibão de Couro', slot: 'armadura', def: 3, price: 50, vis: { a: 'leather', color: '#7a4a26' }, desc: 'Couro fervido, leve e firme.' },
  couroBatido: { name: 'Couro Batido', slot: 'armadura', def: 5, price: 120, rarity: 'incomum', vis: { a: 'leather', color: '#5a3a22', studs: true }, desc: 'Couro reforçado com rebites.' },
  cota: { name: 'Cota de Malha', slot: 'armadura', def: 7, price: 190, rarity: 'incomum', vis: { a: 'chain' }, desc: 'Milhares de anéis de ferro.' },
  placas: { name: 'Armadura de Placas', slot: 'armadura', def: 11, spd: -2, price: 420, rarity: 'raro', vis: { a: 'plate' }, desc: 'Proteção máxima. -2 de agilidade.' },
  // Cabeça
  capuz: { name: 'Capuz de Viajante', slot: 'cabeca', spd: 1, price: 15, vis: { h: 'hood', color: '#2d4a3c' }, desc: 'Esconde o rosto nas sombras.' },
  chapeuMago: { name: 'Chapéu Pontudo', slot: 'cabeca', mag: 1, price: 15, vis: { h: 'hat', color: '#2a3a8f' }, desc: 'Clássico. Estrelinha inclusa.' },
  coroaFolhas: { name: 'Coroa de Folhas', slot: 'cabeca', mag: 1, price: 15, vis: { h: 'leaves' }, desc: 'Nunca murcha.' },
  faixa: { name: 'Faixa de Treino', slot: 'cabeca', spd: 1, price: 10, vis: { h: 'band', color: '#c0392b' }, desc: 'Segura o suor e o foco.' },
  elmo: { name: 'Elmo de Ferro', slot: 'cabeca', def: 2, price: 45, vis: { h: 'helmet', color: '#9aa3ab' }, desc: 'Simples, mas segura uma pancada.' },
  elmoDourado: { name: 'Elmo do Templo', slot: 'cabeca', def: 1, price: 20, vis: { h: 'helmet', color: '#e0c25a', plume: '#c0392b' }, desc: 'Dourado, com penacho vermelho.' },
  // Capas
  capaVermelha: { name: 'Capa Carmesim', slot: 'capa', price: 12, vis: { color: '#8a2118' }, desc: 'Esvoaça bonito na corrida.' },
  capaAzul: { name: 'Capa da Ordem', slot: 'capa', price: 12, vis: { color: '#2f4fa8' }, desc: 'Azul da ordem dos paladinos.' },
  capaVerde: { name: 'Capa de Caçador', slot: 'capa', price: 12, vis: { color: '#35502a' }, desc: 'Some no meio do mato.' },
  capaDourada: { name: 'Capa de Palco', slot: 'capa', price: 12, vis: { color: '#c9a13a' }, desc: 'Para ser visto de longe.' },
  capaRoxa: { name: 'Capa do Pacto', slot: 'capa', price: 12, vis: { color: '#4a2a5c' }, desc: 'Cheira levemente a enxofre.' },
  capaSombras: { name: 'Capa das Sombras', slot: 'capa', def: 1, spd: 2, price: 140, rarity: 'raro', vis: { color: '#1f1a2e' }, desc: 'Parece engolir a luz.' },
  // Luvas e botas
  luvasCouro: { name: 'Luvas de Couro', slot: 'luvas', def: 1, price: 20, vis: { color: '#6b4423' }, desc: 'Protegem do frio e das farpas.' },
  manoplas: { name: 'Manoplas', slot: 'luvas', def: 2, atk: 1, price: 85, rarity: 'incomum', vis: { color: '#9aa3ab', metal: true }, desc: 'Luvas de ferro articuladas.' },
  botasGastas: { name: 'Botas Gastas', slot: 'botas', price: 5, vis: { color: '#3a2a22' }, desc: 'Confortáveis de tanto uso.' },
  botasCouro: { name: 'Botas de Couro', slot: 'botas', spd: 1, price: 25, vis: { color: '#5a3a22', tall: true }, desc: 'Cano alto, sola firme.' },
  botasVento: { name: 'Botas do Vento', slot: 'botas', spd: 3, price: 150, rarity: 'raro', vis: { color: '#3f6a8a', tall: true, glow: '#9ad0ff' }, desc: 'Você mal sente o chão.' },
  // Amuletos e anéis
  simbolo: { name: 'Símbolo Sagrado', slot: 'amuleto', mag: 1, price: 15, vis: { gem: '#e0c25a', holy: true }, desc: 'Abençoado no templo.' },
  amuleto: { name: 'Amuleto Lunar', slot: 'amuleto', def: 3, mag: 5, price: 160, rarity: 'raro', vis: { gem: '#9ad0ff' }, desc: 'Brilha fraco sob a lua.' },
  colarDente: { name: 'Colar de Presas', slot: 'amuleto', atk: 2, price: 60, vis: { gem: '#f4efe1' }, desc: 'Troféus de caça.' },
  anelForca: { name: 'Anel da Força', slot: 'anel', atk: 2, price: 90, rarity: 'incomum', vis: { gem: '#e5484d' }, desc: 'Pesa mais do que parece.' },
  anelProtecao: { name: 'Anel de Proteção', slot: 'anel', def: 2, price: 90, rarity: 'incomum', vis: { gem: '#5fd068' }, desc: 'Uma pequena barreira invisível.' },
  anelArcano: { name: 'Anel Arcano', slot: 'anel', mag: 3, price: 110, rarity: 'incomum', vis: { gem: '#9b5de5' }, desc: 'Zumbe baixinho perto de magia.' },
  // Mochilas e algibeiras
  mochilaPequena: { name: 'Mochila Pequena', slot: 'mochila', cap: 8, price: 10, vis: { size: 0, color: '#7a5532' }, desc: '+8 casas no inventário.' },
  mochila: { name: 'Mochila de Couro', slot: 'mochila', cap: 14, price: 45, vis: { size: 1, color: '#6b4423' }, desc: '+14 casas no inventário.' },
  mochilaGrande: { name: 'Mochila de Aventureiro', slot: 'mochila', cap: 22, price: 110, rarity: 'incomum', vis: { size: 2, color: '#5a4630', roll: '#3f5f3a' }, desc: '+22 casas, com saco de dormir.' },
  algibeira: { name: 'Algibeira de Couro', slot: 'algibeira', quick: 3, price: 8, vis: { color: '#8a5a2e' }, desc: '3 casas de acesso rápido: itens daqui usam só a ação bônus no combate.' },
  algibeiraDupla: { name: 'Algibeira Dupla', slot: 'algibeira', quick: 5, price: 50, rarity: 'incomum', vis: { color: '#6b3a1e', double: true }, desc: '5 casas de acesso rápido para o combate.' },
};

// Descrição curta dos tipos para o painel
const GEAR_TYPE = {
  arma: 'Arma', distancia: 'Arma à distância', secundaria: 'Mão secundária', armadura: 'Armadura', cabeca: 'Cabeça',
  capa: 'Capa', luvas: 'Luvas', botas: 'Botas', amuleto: 'Amuleto', anel: 'Anel', mochila: 'Mochila', algibeira: 'Algibeira',
};

// Kit inicial de cada classe (aparece no corpo desde o começo)
const STARTING_KIT = {
  guerreiro: { arma: 'espadaGasta', capa: 'capaVermelha' },
  paladino: { arma: 'martelo', secundaria: 'escudoTemplo', cabeca: 'elmoDourado', capa: 'capaAzul' },
  ladino: { arma: 'adaga', secundaria: 'adaga', cabeca: 'capuz' },
  patrulheiro: { arma: 'adaga', distancia: 'arcoCurto', capa: 'capaVerde' },
  mago: { arma: 'cajado', armadura: 'tunicaMago', cabeca: 'chapeuMago' },
  druida: { arma: 'cajado', armadura: 'vestesDruida', cabeca: 'coroaFolhas' },
  barbaro: { arma: 'machadoGasto', armadura: 'peles' },
  bardo: { arma: 'adaga', secundaria: 'alaude', capa: 'capaDourada' },
  bruxo: { arma: 'adaga', secundaria: 'tomo', capa: 'capaRoxa' },
  clerigo: { arma: 'maca', armadura: 'vestesSagradas', amuleto: 'simbolo' },
  feiticeiro: { arma: 'adaga', secundaria: 'orbe', armadura: 'tunicaMago' },
  monge: { cabeca: 'faixa' },
};

function emptyEquip() {
  return Object.fromEntries(SLOTS.map((s) => [s.id, null]));
}

// Equipamento inicial = kit da classe + itens do antecedente
function startingEquip(cls, bg) {
  const eq = emptyEquip();
  Object.assign(eq, { armadura: 'roupas', botas: 'botasGastas', mochila: 'mochilaPequena', algibeira: 'algibeira' }, STARTING_KIT[cls] || {});
  if (bg === 'soldado') eq.armadura = 'gibao';
  if (bg === 'artesao') {
    if (eq.arma && EQUIPS[eq.arma].hands === 2) eq.secundaria = null;
    eq.arma = 'espadaFerro';
  }
  return eq;
}

// ---------------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------------
const itemDef = (id) => ITEMS[id] || EQUIPS[id];
const isGear = (id) => !!EQUIPS[id];
const stackable = (id) => !!ITEMS[id];
const rarityOf = (id) => RARITY[(itemDef(id) && itemDef(id).rarity) || 'comum'];

function fitsSlot(id, slotId) {
  const d = EQUIPS[id];
  if (!d) return false;
  const acc = SLOT_BY_ID[slotId].accepts;
  return d.slot === acc || (d.also || []).includes(acc);
}

function bagCap(p = G.player) {
  const m = p.equip.mochila && EQUIPS[p.equip.mochila];
  return BASE_BAG + (m ? m.cap : 0);
}
function pouchCap(p = G.player) {
  const a = p.equip.algibeira && EQUIPS[p.equip.algibeira];
  return a ? a.quick : 0;
}

function countItem(id, p = G.player) {
  let n = 0;
  for (const s of [...p.bag, ...p.pouch]) if (s && s.id === id) n += s.n;
  return n;
}

// Todas as pilhas de consumíveis (para menus de uso)
function consumableStacks(p = G.player) {
  const out = [];
  const usable = (s) => s && ITEMS[s.id] && ITEMS[s.id].use !== 'tool';
  p.pouch.forEach((s, i) => { if (usable(s)) out.push({ area: 'pouch', key: i, stack: s }); });
  p.bag.forEach((s, i) => { if (usable(s)) out.push({ area: 'bag', key: i, stack: s }); });
  return out;
}

// ---------------------------------------------------------------------
// Adicionar e remover
// ---------------------------------------------------------------------
// Devolve quantos NÃO couberam.
function addItem(id, n = 1, p = G.player) {
  if (!itemDef(id)) return n;
  const stack = stackable(id);
  const areas = stack ? [p.pouch, p.bag] : [p.bag];
  if (stack) {
    for (const arr of areas) {
      for (const s of arr) {
        if (n <= 0) break;
        if (s && s.id === id && s.n < STACK_MAX) {
          const k = Math.min(n, STACK_MAX - s.n);
          s.n += k;
          n -= k;
        }
      }
    }
  }
  for (const arr of areas) {
    for (let i = 0; i < arr.length && n > 0; i++) {
      if (arr[i]) continue;
      const k = stack ? Math.min(n, STACK_MAX) : 1;
      arr[i] = { id, n: k };
      n -= k;
    }
  }
  return n;
}

function removeAt(area, key, n = 1, p = G.player) {
  const arr = area === 'pouch' ? p.pouch : p.bag;
  const s = arr[key];
  if (!s) return;
  s.n -= n;
  if (s.n <= 0) arr[key] = null;
}

// Gasta um consumível (a algibeira primeiro)
function consumeItem(id, p = G.player) {
  for (const [area, arr] of [['pouch', p.pouch], ['bag', p.bag]]) {
    const i = arr.findIndex((s) => s && s.id === id);
    if (i >= 0) { removeAt(area, i, 1, p); return true; }
  }
  return false;
}

// ---------------------------------------------------------------------
// Mover itens entre mochila, algibeira e equipamento.
// Tudo é testado numa cópia; só vale se couber.
// loc = { area: 'bag' | 'pouch' | 'equip', key: índice ou slot }
// ---------------------------------------------------------------------
function getAt(st, loc) {
  if (loc.area === 'equip') return st.equip[loc.key] ? { id: st.equip[loc.key], n: 1 } : null;
  return (loc.area === 'pouch' ? st.pouch : st.bag)[loc.key] || null;
}
function setAt(st, loc, s) {
  if (loc.area === 'equip') st.equip[loc.key] = s ? s.id : null;
  else (loc.area === 'pouch' ? st.pouch : st.bag)[loc.key] = s;
}
function canHold(loc, s) {
  if (!s) return true;
  if (loc.area === 'equip') return fitsSlot(s.id, loc.key) && s.n === 1;
  if (loc.area === 'pouch') return stackable(s.id);
  return true;
}

// Ajusta o tamanho da mochila/algibeira depois de trocar o equipamento
function resizeInv(st) {
  const cap = BASE_BAG + (st.equip.mochila ? EQUIPS[st.equip.mochila].cap : 0);
  const qc = st.equip.algibeira ? EQUIPS[st.equip.algibeira].quick : 0;
  const extraPouch = st.pouch.slice(qc).filter(Boolean);
  st.pouch = st.pouch.slice(0, qc);
  while (st.pouch.length < qc) st.pouch.push(null);
  const extraBag = st.bag.slice(cap).filter(Boolean);
  st.bag = st.bag.slice(0, cap);
  while (st.bag.length < cap) st.bag.push(null);
  for (const s of [...extraBag, ...extraPouch]) {
    const i = st.bag.indexOf(null);
    if (i < 0) return false;
    st.bag[i] = s;
  }
  return true;
}

// Duas mãos: tira o que estiver na mão secundária (ou a arma de 2 mãos)
function fixHands(st) {
  const a = st.equip.arma && EQUIPS[st.equip.arma];
  if (a && a.hands === 2 && st.equip.secundaria) {
    return { bump: 'secundaria' };
  }
  return null;
}

function snapshot(p) {
  return JSON.parse(JSON.stringify({ equip: p.equip, bag: p.bag, pouch: p.pouch }));
}
function commit(p, st) {
  p.equip = st.equip;
  p.bag = st.bag;
  p.pouch = st.pouch;
}
function stowInBag(st, s) {
  if (!s) return true;
  if (stackable(s.id)) {
    for (const b of st.bag) {
      if (b && b.id === s.id && b.n + s.n <= STACK_MAX) { b.n += s.n; return true; }
    }
  }
  const i = st.bag.indexOf(null);
  if (i < 0) return false;
  st.bag[i] = s;
  return true;
}

// Resultado: { ok, msg }
function moveItem(from, to, p = G.player) {
  if (from.area === to.area && from.key === to.key) return { ok: false };
  const st = snapshot(p);
  const a = getAt(st, from);
  if (!a) return { ok: false };
  const b = getAt(st, to);
  if (!canHold(to, a)) {
    if (to.area === 'pouch') return { ok: false, msg: 'Na algibeira só cabem poções e outros consumíveis.' };
    if (to.area === 'equip') return { ok: false, msg: `${itemDef(a.id).name} não vai em ${SLOT_BY_ID[to.key].name}.` };
    return { ok: false };
  }
  // Mesma pilha: junta
  if (b && b.id === a.id && stackable(a.id)) {
    const k = Math.min(a.n, STACK_MAX - b.n);
    if (k <= 0) return { ok: false };
    b.n += k;
    a.n -= k;
    setAt(st, to, b);
    setAt(st, from, a.n > 0 ? a : null);
  } else {
    if (b && !canHold(from, b)) {
      // não dá para trocar de lugar: tenta guardar o antigo na mochila
      setAt(st, to, a);
      setAt(st, from, null);
      if (!stowInBag(st, b)) return { ok: false, msg: 'A mochila está cheia.' };
    } else {
      setAt(st, to, a);
      setAt(st, from, b);
    }
  }
  // Regras de duas mãos
  if (to.area === 'equip' && to.key === 'secundaria') {
    const w = st.equip.arma && EQUIPS[st.equip.arma];
    if (w && w.hands === 2) {
      const old = st.equip.arma;
      st.equip.arma = null;
      if (!stowInBag(st, { id: old, n: 1 })) return { ok: false, msg: 'A mochila está cheia.' };
    }
  }
  if (fixHands(st)) {
    const old = st.equip.secundaria;
    st.equip.secundaria = null;
    if (!stowInBag(st, { id: old, n: 1 })) return { ok: false, msg: 'A mochila está cheia para guardar a mão secundária.' };
  }
  if (!resizeInv(st)) return { ok: false, msg: 'Não cabe tudo: esvazie um pouco a mochila antes.' };
  commit(p, st);
  return { ok: true };
}

// Equipar a partir da mochila/algibeira (escolhe o melhor slot)
function equipFrom(from, p = G.player) {
  const s = getAt(p, from);
  if (!s || !isGear(s.id)) return { ok: false };
  const d = EQUIPS[s.id];
  let slot = d.slot;
  if (d.slot === 'anel') slot = !p.equip.anel1 ? 'anel1' : !p.equip.anel2 ? 'anel2' : 'anel1';
  if (d.slot === 'arma' && (d.also || []).includes('secundaria') && p.equip.arma && !p.equip.secundaria) {
    const main = EQUIPS[p.equip.arma];
    if (main.hands !== 2) slot = 'secundaria';
  }
  return moveItem(from, { area: 'equip', key: slot }, p);
}

function unequip(slot, p = G.player) {
  const st = snapshot(p);
  const id = st.equip[slot];
  if (!id) return { ok: false };
  st.equip[slot] = null;
  if (!resizeInv(st)) return { ok: false, msg: 'Não cabe tudo: esvazie um pouco a mochila antes.' };
  if (!stowInBag(st, { id, n: 1 })) return { ok: false, msg: 'A mochila está cheia.' };
  commit(p, st);
  return { ok: true };
}

// Bônus somado de todo o equipamento
function equipBonus(stat, p = G.player) {
  let v = 0;
  for (const id of Object.values(p.equip)) v += (id && EQUIPS[id] && EQUIPS[id][stat]) || 0;
  return v;
}

function gearStatText(id) {
  const e = EQUIPS[id];
  if (!e) return '';
  const parts = [];
  const lab = { atk: 'ataque', def: 'defesa', mag: 'magia', spd: 'agilidade' };
  for (const k of ['atk', 'def', 'mag', 'spd']) if (e[k]) parts.push(`${signed(e[k])} ${lab[k]}`);
  if (e.cap) parts.push(`+${e.cap} casas`);
  if (e.quick) parts.push(`${e.quick} casas rápidas`);
  if (e.hands === 2) parts.push('duas mãos');
  return parts.join(', ') || 'sem bônus';
}

// ---------------------------------------------------------------------
// Jogadores novos e saves antigos
// ---------------------------------------------------------------------
function setupInventory(p, equip, items) {
  p.equip = { ...emptyEquip(), ...equip };
  p.bag = [];
  p.pouch = [];
  resizeInv(p);
  for (const [id, n] of Object.entries(items)) addItem(id, n, p);
}

function migratePlayer(p) {
  if (Array.isArray(p.bag) && p.equip && 'mochila' in p.equip) {
    resizeInv(p);
    return p;
  }
  const oldInv = p.inv || {};
  const old = p.equip || {};
  const eq = startingEquip(p.cls, p.bg);
  if (old.arma && EQUIPS[old.arma]) {
    if (EQUIPS[old.arma].hands !== 2 && EQUIPS[eq.arma || 'adaga'].hands === 2) eq.arma = old.arma;
    else if (old.arma !== 'adaga' || !eq.arma) eq.arma = old.arma;
  }
  if (old.armadura === 'amuleto') eq.amuleto = 'amuleto';
  else if (old.armadura && old.armadura !== 'roupas' && EQUIPS[old.armadura]) eq.armadura = old.armadura;
  if (eq.arma && EQUIPS[eq.arma].hands === 2) eq.secundaria = null;
  delete p.inv;
  setupInventory(p, eq, oldInv);
  return p;
}
