'use strict';

// =====================================================================
// As 12 classes clássicas de fantasia, subclasses e o panteão do jogo.
// Nomes, descrições e regras são próprios deste jogo.
// =====================================================================

Object.assign(CLASSES, {
  barbaro: {
    name: 'Bárbaro',
    desc: 'Fúria e força bruta. Muita vida e golpes imprudentes e devastadores.',
    base: { mhp: 50, mmp: 8, atk: 11, def: 5, mag: 1, spd: 6 },
    grow: { mhp: 10, mmp: 1, atk: 3, def: 1, mag: 0, spd: 1 },
    attack: { name: 'Machado Grande', short: 'Machado', range: 1, kind: 'phys', power: 1.05, fx: 'heavy' },
    move: 5,
    critMin: 20,
    skills: [[1, 'furia'], [2, 'ataqueImprudente'], [5, 'golpeBrutal']],
  },
  bardo: {
    name: 'Bardo',
    desc: 'Magia através da música: inspira, cura e atordoa com palavras.',
    base: { mhp: 32, mmp: 20, atk: 6, def: 4, mag: 9, spd: 7 },
    grow: { mhp: 6, mmp: 3, atk: 1, def: 1, mag: 3, spd: 1 },
    attack: { name: 'Zombaria Cortante', short: 'Zombaria', range: 5, kind: 'mag', power: 0.8, fx: 'arcane' },
    move: 5,
    critMin: 20,
    skills: [[1, 'inspiracao'], [1, 'palavraCurativa'], [3, 'ondaTrovejante'], [6, 'canticoAtordoante']],
  },
  bruxo: {
    name: 'Bruxo',
    desc: 'Poder concedido por um patrono misterioso. Rajadas sombrias e maldições.',
    base: { mhp: 32, mmp: 16, atk: 5, def: 4, mag: 11, spd: 6 },
    grow: { mhp: 6, mmp: 2, atk: 1, def: 1, mag: 3, spd: 1 },
    attack: { name: 'Rajada Mística', short: 'Rajada', range: 6, kind: 'mag', power: 0.95, fx: 'dark' },
    move: 5,
    critMin: 20,
    skills: [[1, 'maldicao'], [2, 'toqueVampirico'], [5, 'bracosSombrios']],
  },
  clerigo: {
    name: 'Clérigo',
    desc: 'Servo de uma divindade. Cura, protege e castiga mortos-vivos.',
    base: { mhp: 38, mmp: 18, atk: 8, def: 6, mag: 9, spd: 4 },
    grow: { mhp: 7, mmp: 3, atk: 2, def: 2, mag: 2, spd: 1 },
    attack: { name: 'Maça', short: 'Maça', range: 1, kind: 'phys', power: 1, fx: 'slash' },
    move: 5,
    critMin: 20,
    skills: [[1, 'chamaSagrada'], [1, 'curarFerimentos'], [3, 'armaEspiritual'], [5, 'expulsarMortos']],
  },
  feiticeiro: {
    name: 'Feiticeiro',
    desc: 'Magia no sangue. Frágil, mas com as maiores explosões do jogo.',
    base: { mhp: 28, mmp: 22, atk: 4, def: 3, mag: 12, spd: 6 },
    grow: { mhp: 5, mmp: 4, atk: 1, def: 1, mag: 3, spd: 1 },
    attack: { name: 'Dardo Arcano', short: 'Dardo', range: 6, kind: 'mag', power: 0.85, fx: 'arcane' },
    move: 5,
    critMin: 20,
    skills: [[1, 'dardosEnergia'], [2, 'escudoArcano'], [4, 'explosaoFlamejante']],
  },
  monge: {
    name: 'Monge',
    desc: 'Artes marciais e disciplina. Rápido, golpeia várias vezes e atordoa.',
    base: { mhp: 36, mmp: 12, atk: 9, def: 5, mag: 4, spd: 11 },
    grow: { mhp: 7, mmp: 2, atk: 2, def: 1, mag: 1, spd: 2 },
    attack: { name: 'Punhos', short: 'Punhos', range: 1, kind: 'phys', power: 0.9, fx: 'slash' },
    move: 6,
    critMin: 19,
    skills: [[1, 'rajadaGolpes'], [2, 'passoVento'], [4, 'golpeAtordoante']],
  },
});

// Ordem alfabética para a tela de criação
const CLASS_ORDER = ['barbaro', 'bardo', 'bruxo', 'clerigo', 'druida', 'feiticeiro', 'guerreiro', 'ladino', 'mago', 'monge', 'paladino', 'patrulheiro'];

// ---------------------------------------------------------------------
// Novas habilidades
// stats = vários buffs juntos · stun = turnos atordoado (com teste)
// autoHit = não rola ataque · drain = cura parte do dano · perCombat = usos por combate
// target 'aura' = área em volta de você
// ---------------------------------------------------------------------
Object.assign(SKILLS, {
  // Bárbaro
  furia: { name: 'Fúria', short: 'Fúria', mp: 3, act: 'bonus', target: 'self', kind: 'buff', stats: { atk: 0.4, def: 0.25 }, turns: 3, desc: '+40% de ataque e +25% de defesa por 3 turnos.' },
  ataqueImprudente: { name: 'Ataque Imprudente', short: 'Imprud.', mp: 2, act: 'action', range: 1, target: 'one', kind: 'phys', power: 1.6, hitBonus: 3, fx: 'heavy', desc: 'Golpe com +3 no acerto e dano alto.' },
  golpeBrutal: { name: 'Golpe Brutal', short: 'Brutal', mp: 5, act: 'action', range: 1, target: 'one', kind: 'phys', power: 2.2, fx: 'heavy', desc: 'Um golpe devastador.' },
  auraTempestade: { name: 'Aura da Tempestade', short: 'Aura', mp: 5, act: 'action', target: 'aura', area: 1, kind: 'mag', power: 1.3, fx: 'lightning', desc: 'Raios atingem tudo em volta de você.' },

  // Bardo
  inspiracao: { name: 'Inspiração', short: 'Inspirar', mp: 3, act: 'bonus', target: 'self', kind: 'buff', stat: 'atk', amount: 0.3, turns: 3, desc: '+30% de ataque por 3 turnos.' },
  palavraCurativa: { name: 'Palavra Curativa', short: 'Palavra', mp: 3, act: 'bonus', target: 'self', kind: 'heal', power: 1.8, desc: 'Cura rápida. Usa a ação bônus.' },
  ondaTrovejante: { name: 'Onda Trovejante', short: 'Onda', mp: 6, act: 'action', range: 3, target: 'area', area: 1, kind: 'mag', power: 1.3, fx: 'lightning', desc: 'Estrondo numa área 3x3 perto de você.' },
  canticoAtordoante: { name: 'Cântico Atordoante', short: 'Cântico', mp: 6, act: 'action', range: 6, target: 'one', kind: 'mag', power: 0.6, stun: 1, fx: 'arcane', desc: 'Pequeno dano e atordoa por 1 turno (com teste).' },
  floreio: { name: 'Floreio de Lâmina', short: 'Floreio', mp: 3, act: 'action', range: 1, target: 'one', kind: 'phys', power: 1.4, hitBonus: 2, fx: 'slash', desc: 'Golpe elegante com +2 no acerto.' },

  // Bruxo
  maldicao: { name: 'Maldição', short: 'Maldição', mp: 2, act: 'bonus', target: 'self', kind: 'buff', stat: 'atk', amount: 0.3, turns: 4, desc: 'Amaldiçoa os inimigos: +30% de dano por 4 turnos.' },
  toqueVampirico: { name: 'Toque Vampírico', short: 'Vampiro', mp: 4, act: 'action', range: 1, target: 'one', kind: 'mag', power: 1.4, drain: 0.5, fx: 'drain', desc: 'Dano e cura metade do que causar.' },
  bracosSombrios: { name: 'Braços Sombrios', short: 'Braços', mp: 7, act: 'action', target: 'aura', area: 1, kind: 'mag', power: 1.5, fx: 'thorns', desc: 'Tentáculos atingem tudo em volta de você.' },
  encantoFeerico: { name: 'Encanto do Bosque', short: 'Encanto', mp: 4, act: 'action', range: 6, target: 'one', kind: 'mag', power: 0.5, stun: 1, fx: 'arcane', desc: 'Encanta o alvo: atordoado por 1 turno (com teste).' },
  chamaInfernal: { name: 'Chama Infernal', short: 'Inferno', mp: 6, act: 'action', range: 5, target: 'area', area: 1, kind: 'mag', power: 1.4, fx: 'fire', desc: 'Fogo infernal numa área 3x3.' },
  sussurroLoucura: { name: 'Sussurro da Loucura', short: 'Sussurro', mp: 5, act: 'action', range: 6, target: 'one', kind: 'mag', power: 1.7, fx: 'dark', desc: 'Ataque psíquico poderoso.' },

  // Clérigo
  chamaSagrada: { name: 'Chama Sagrada', short: 'Chama', mp: 2, act: 'action', range: 5, target: 'one', kind: 'mag', power: 1.3, vsUndead: 1.6, fx: 'holy', desc: 'Fogo sagrado à distância. Forte contra mortos-vivos.' },
  curarFerimentos: { name: 'Curar Ferimentos', short: 'Curar', mp: 4, act: 'bonus', target: 'self', kind: 'heal', power: 2.4, desc: 'Cura. Usa a ação bônus.' },
  armaEspiritual: { name: 'Arma Espiritual', short: 'Arma Esp.', mp: 4, act: 'bonus', range: 5, target: 'one', kind: 'mag', power: 1.0, fx: 'holy', desc: 'Uma arma de luz ataca à distância. Usa a ação bônus!' },
  expulsarMortos: { name: 'Expulsar Mortos-vivos', short: 'Expulsar', mp: 7, act: 'action', target: 'aura', area: 2, kind: 'mag', power: 1.2, vsUndead: 2.0, fx: 'holy', desc: 'Luz divina em volta de você (5x5). Devastadora contra mortos-vivos.' },
  luzRadiante: { name: 'Clarão Radiante', short: 'Clarão', mp: 6, act: 'action', target: 'aura', area: 1, kind: 'mag', power: 1.5, vsUndead: 1.5, fx: 'holy', desc: 'Explosão de luz em volta de você.' },
  golpeTrovao: { name: 'Golpe do Trovão', short: 'Trovão', mp: 4, act: 'action', range: 1, target: 'one', kind: 'phys', power: 1.7, stun: 1, fx: 'heavy', desc: 'Golpe que pode atordoar (com teste).' },

  // Feiticeiro
  dardosEnergia: { name: 'Dardos de Energia', short: 'Dardos', mp: 3, act: 'action', range: 6, target: 'one', kind: 'mag', power: 0.55, hits: 3, autoHit: true, fx: 'arcane', desc: 'Três dardos que nunca erram.' },
  escudoArcano: { name: 'Escudo Arcano', short: 'Escudo', mp: 3, act: 'bonus', target: 'self', kind: 'buff', stat: 'def', amount: 0.7, turns: 2, desc: '+70% de defesa (e CA) por 2 turnos.' },
  explosaoFlamejante: { name: 'Explosão Flamejante', short: 'Explosão', mp: 12, act: 'action', range: 6, target: 'area', area: 2, kind: 'mag', power: 1.9, fx: 'fire', desc: 'Uma explosão enorme (5x5).' },
  toqueDivino: { name: 'Toque Divino', short: 'Toque', mp: 4, act: 'bonus', target: 'self', kind: 'heal', power: 2.0, desc: 'Cura com magia celestial. Usa a ação bônus.' },

  // Monge
  rajadaGolpes: { name: 'Rajada de Golpes', short: 'Rajada', mp: 3, act: 'action', range: 1, target: 'one', kind: 'phys', power: 0.7, hits: 3, fx: 'slash', desc: 'Três golpes rápidos, cada um com a sua rolagem.' },
  passoVento: { name: 'Passo do Vento', short: 'Vento', mp: 1, act: 'bonus', target: 'self', kind: 'dash', amount: 4, desc: '+4 de movimento e sem ataques de oportunidade neste turno.' },
  golpeAtordoante: { name: 'Golpe Atordoante', short: 'Atordoar', mp: 4, act: 'action', range: 1, target: 'one', kind: 'phys', power: 1.0, stun: 1, fx: 'heavy', desc: 'Golpe que atordoa por 1 turno (com teste).' },
  elementos: { name: 'Punho dos Elementos', short: 'Elementos', mp: 4, act: 'action', range: 4, target: 'area', area: 1, kind: 'mag', power: 1.2, fx: 'fire', desc: 'Lança fogo numa área 3x3.' },

  // Outras subclasses
  laminaArcana: { name: 'Lâmina Arcana', short: 'L. Arcana', mp: 4, act: 'action', range: 1, target: 'one', kind: 'mag', power: 1.5, fx: 'holy', desc: 'Golpe carregado de magia.' },
  derrubar: { name: 'Derrubar', short: 'Derrubar', mp: 4, act: 'action', range: 1, target: 'one', kind: 'phys', power: 1.2, stun: 1, fx: 'heavy', desc: 'Derruba o alvo: atordoado por 1 turno (com teste).' },
  votoInimizade: { name: 'Voto de Inimizade', short: 'Voto', mp: 3, act: 'bonus', target: 'self', kind: 'buff', stat: 'atk', amount: 0.35, turns: 3, desc: '+35% de ataque por 3 turnos.' },
  garrasLua: { name: 'Garras da Fera', short: 'Garras', mp: 3, act: 'action', range: 1, target: 'one', kind: 'phys', power: 1.7, fx: 'heavy', desc: 'Vira fera por um instante e rasga o alvo.' },
  companheiro: { name: 'Ataque do Companheiro', short: 'Lobo', mp: 2, act: 'bonus', range: 3, target: 'one', kind: 'phys', power: 0.8, fx: 'thorn', desc: 'Seu lobo ataca um inimigo próximo. Usa a ação bônus!' },

  // Sopros das linhagens dracônicas (1 vez por combate)
  soproFogo: { name: 'Sopro de Fogo', short: 'Sopro', mp: 0, act: 'action', range: 3, target: 'area', area: 1, kind: 'mag', power: 1.4, perCombat: 1, fx: 'fire', desc: 'Sopro de fogo numa área 3x3. 1 vez por combate.' },
  soproRaio: { name: 'Sopro de Raio', short: 'Sopro', mp: 0, act: 'action', range: 3, target: 'area', area: 1, kind: 'mag', power: 1.4, perCombat: 1, fx: 'lightning', desc: 'Sopro elétrico numa área 3x3. 1 vez por combate.' },
  soproGelo: { name: 'Sopro de Gelo', short: 'Sopro', mp: 0, act: 'action', range: 3, target: 'area', area: 1, kind: 'mag', power: 1.4, perCombat: 1, fx: 'ice', desc: 'Sopro congelante numa área 3x3. 1 vez por combate.' },
  soproVeneno: { name: 'Sopro Venenoso', short: 'Sopro', mp: 0, act: 'action', range: 3, target: 'area', area: 1, kind: 'mag', power: 1.3, perCombat: 1, poison: true, fx: 'thorns', desc: 'Nuvem tóxica numa área 3x3 que envenena. 1 vez por combate.' },
});

Object.assign(HERO_LOOK, {
  barbaro: { body: '#7a5532', hair: '#8a3a1e', skin: '#d6a37a', pants: '#3a2a1a', gear: 'axe', fur: true },
  bardo: { body: '#8a2f6b', hair: '#d4a017', skin: '#efc39b', pants: '#3a2a40', gear: 'lute', cape: '#c9a13a' },
  bruxo: { body: '#2a1f3a', hair: '#1d1d1d', skin: '#e2b48c', pants: '#1f1a26', gear: 'tome', cape: '#4a2a5c' },
  clerigo: { body: '#e8e2d0', hair: '#6b3a1e', skin: '#c99a6e', pants: '#6b6270', gear: 'mace', robe: true, symbol: true },
  feiticeiro: { body: '#b5452f', hair: '#e8e8e8', skin: '#f0c9a6', pants: '#3a1f2a', gear: 'orb', robe: true },
  monge: { body: '#d98b2b', hair: '#1d1d1d', skin: '#c99a6e', pants: '#7a4a22', gear: 'band' },
});

// ---------------------------------------------------------------------
// Subclasses. mods = bônus passivos; skill = habilidade extra no nível 3.
// Chaves de mods: atk, def, mag, spd, mhp, mmp, move, hit, crit (crítico
// mais fácil), dmg/spell (% de dano), heal (% de cura), regen (vida por
// turno), dc, ward (dano recebido a menos), drain, stunChance,
// poisonChance, sneak, steal, wild, undead, fov.
// ---------------------------------------------------------------------
const SUBCLASSES = {
  barbaro: [
    { id: 'berserker', name: 'Caminho do Berserker', desc: 'A fúria sem freio de quem não teme nada.', perk: '+3 de ataque.', mods: { atk: 3 } },
    { id: 'totem', name: 'Caminho do Espírito Animal', desc: 'Um espírito animal guia e protege você.', perk: '+2 de defesa e regenera 1 de vida por turno.', mods: { def: 2, regen: 1 } },
    { id: 'tempestade', name: 'Caminho do Trovão', desc: 'Sua fúria vira trovão.', perk: 'Nível 3: Aura da Tempestade.', mods: {}, skill: 'auraTempestade' },
  ],
  bardo: [
    { id: 'saber', name: 'Colégio do Saber', desc: 'Colecionadores de segredos e histórias.', perk: '+1 na CD das magias e +4 de mana.', mods: { dc: 1, mmp: 4 } },
    { id: 'bravura', name: 'Colégio da Vanguarda', desc: 'Cantam na linha de frente, de armadura.', perk: '+2 de ataque e +2 de defesa.', mods: { atk: 2, def: 2 } },
    { id: 'espadas', name: 'Colégio do Duelo', desc: 'Artistas da esgrima.', perk: '+1 no acerto. Nível 3: Floreio de Lâmina.', mods: { hit: 1 }, skill: 'floreio' },
  ],
  bruxo: [
    { id: 'feerico', name: 'Pacto do Bosque Encantado', desc: 'Um pacto com espíritos travessos da floresta.', perk: '+1 na CD. Nível 3: Encanto do Bosque.', mods: { dc: 1 }, skill: 'encantoFeerico' },
    { id: 'infernal', name: 'Patrono Infernal', desc: 'Um pacto com um senhor das profundezas.', perk: 'Cura 10% do dano causado. Nível 3: Chama Infernal.', mods: { drain: 0.1 }, skill: 'chamaInfernal' },
    { id: 'antigo', name: 'Patrono Ancestral', desc: 'Um ser antigo e incompreensível sussurra para você.', perk: '+10% de dano mágico. Nível 3: Sussurro da Loucura.', mods: { spell: 0.1 }, skill: 'sussurroLoucura' },
  ],
  clerigo: [
    { id: 'vida', name: 'Domínio da Vida', desc: 'O poder de curar e preservar.', perk: '+30% de cura.', mods: { heal: 0.3 } },
    { id: 'luz', name: 'Domínio da Luz', desc: 'Luz que queima as trevas.', perk: '+20% de dano contra mortos-vivos. Nível 3: Clarão Radiante.', mods: { undead: 0.2 }, skill: 'luzRadiante' },
    { id: 'guerra', name: 'Domínio da Guerra', desc: 'Sacerdotes que lideram exércitos.', perk: '+1 no acerto e +2 de ataque.', mods: { hit: 1, atk: 2 } },
    { id: 'tempestade', name: 'Domínio da Tempestade', desc: 'A fúria dos céus e dos mares.', perk: '+10% de dano mágico. Nível 3: Golpe do Trovão.', mods: { spell: 0.1 }, skill: 'golpeTrovao' },
    { id: 'trapaca', name: 'Domínio da Trapaça', desc: 'Ilusões, enganos e sorte.', perk: 'Crítico 1 mais fácil e +1 de movimento.', mods: { crit: 1, move: 1 } },
    { id: 'conhecimento', name: 'Domínio do Conhecimento', desc: 'Guardiões dos segredos do mundo.', perk: '+1 na CD e +4 de mana.', mods: { dc: 1, mmp: 4 } },
  ],
  druida: [
    { id: 'terra', name: 'Círculo da Terra', desc: 'Magia ligada a um lugar sagrado.', perk: '+4 de mana e +10% de dano mágico.', mods: { mmp: 4, spell: 0.1 } },
    { id: 'lua', name: 'Círculo das Feras', desc: 'Mestres da transformação em animais.', perk: '+10 de vida e +2 de defesa. Nível 3: Garras da Fera.', mods: { mhp: 10, def: 2 }, skill: 'garrasLua' },
    { id: 'esporos', name: 'Círculo da Podridão', desc: 'O ciclo da decomposição e do renascimento.', perk: '30% de chance de envenenar com seus ataques.', mods: { poisonChance: 0.3 } },
  ],
  feiticeiro: [
    { id: 'draconica', name: 'Linhagem Dracônica', desc: 'Sangue de dragão nas veias.', perk: '+6 de vida e +2 de defesa.', mods: { mhp: 6, def: 2 } },
    { id: 'selvagem', name: 'Magia Caótica', desc: 'Sua magia é imprevisível.', perk: '20% de chance de uma magia sair 60% mais forte.', mods: { wild: 1 } },
    { id: 'divina', name: 'Alma Celestial', desc: 'Uma centelha divina mora em você.', perk: '+20% de cura. Nível 3: Toque Divino.', mods: { heal: 0.2 }, skill: 'toqueDivino' },
  ],
  guerreiro: [
    { id: 'campeao', name: 'Campeão', desc: 'Puro talento e treino físico.', perk: 'Crítico 1 mais fácil e +6 de vida.', mods: { crit: 1, mhp: 6 } },
    { id: 'mestre', name: 'Tático', desc: 'Domina manobras e posicionamento.', perk: '+1 no acerto. Nível 3: Derrubar.', mods: { hit: 1, atk: 1 }, skill: 'derrubar' },
    { id: 'arcano', name: 'Lâmina Arcana', desc: 'Combina espada e feitiçaria.', perk: '+3 de magia e +6 de mana. Nível 3: Lâmina Arcana.', mods: { mag: 3, mmp: 6 }, skill: 'laminaArcana' },
  ],
  ladino: [
    { id: 'ladrao', name: 'Ladrão', desc: 'Mãos rápidas e pés ligeiros.', perk: '+1 de movimento e roubos mais fáceis.', mods: { move: 1, steal: 0.2 } },
    { id: 'assassino', name: 'Assassino', desc: 'Especialista em golpes letais.', perk: 'Ataque Furtivo causa +30% a mais.', mods: { sneak: 0.3 } },
    { id: 'trapaceiro', name: 'Ilusionista das Sombras', desc: 'Usa magia para enganar e roubar.', perk: '+3 de magia e +4 de mana. Nível 3: Lâmina Arcana.', mods: { mag: 3, mmp: 4 }, skill: 'laminaArcana' },
  ],
  mago: [
    { id: 'evocacao', name: 'Escola de Evocação', desc: 'Fogo, gelo e raios.', perk: '+15% de dano mágico.', mods: { spell: 0.15 } },
    { id: 'abjuracao', name: 'Escola de Abjuração', desc: 'Proteções e barreiras.', perk: 'Recebe 2 de dano a menos e +1 de defesa.', mods: { ward: 2, def: 1 } },
    { id: 'necromancia', name: 'Escola de Necromancia', desc: 'A magia da vida e da morte.', perk: 'Cura 15% do dano que causar.', mods: { drain: 0.15 } },
  ],
  monge: [
    { id: 'maoAberta', name: 'Caminho da Mão Aberta', desc: 'Mestres do combate desarmado.', perk: '20% de chance de atordoar com golpes corpo a corpo.', mods: { stunChance: 0.2 } },
    { id: 'sombra', name: 'Caminho do Silêncio', desc: 'Lutadores furtivos que somem nas sombras.', perk: '+1 de movimento e crítico 1 mais fácil.', mods: { move: 1, crit: 1 } },
    { id: 'elementos', name: 'Caminho dos Elementos', desc: 'Dobra fogo, água, terra e ar.', perk: 'Nível 3: Punho dos Elementos.', mods: {}, skill: 'elementos' },
  ],
  paladino: [
    { id: 'devocao', name: 'Juramento da Devoção', desc: 'Honra, justiça e pureza.', perk: '+1 de defesa e +20% contra mortos-vivos.', mods: { def: 1, undead: 0.2 } },
    { id: 'ancioes', name: 'Juramento da Natureza', desc: 'Protege a vida e as coisas que crescem.', perk: 'Regenera 2 de vida por turno.', mods: { regen: 2 } },
    { id: 'vinganca', name: 'Juramento do Castigo', desc: 'Castigar os maus a qualquer custo.', perk: '+2 de ataque. Nível 3: Voto de Inimizade.', mods: { atk: 2 }, skill: 'votoInimizade' },
  ],
  patrulheiro: [
    { id: 'cacador', name: 'Caçador', desc: 'Especialista em abater presas perigosas.', perk: '+12% de dano.', mods: { dmg: 0.12 } },
    { id: 'feras', name: 'Companheiro Animal', desc: 'Luta ao lado de um lobo fiel.', perk: '+4 de vida. Nível 3: Ataque do Companheiro.', mods: { mhp: 4 }, skill: 'companheiro' },
    { id: 'sombrio', name: 'Espreitador das Sombras', desc: 'Caça nas profundezas escuras.', perk: '+1 no acerto e enxerga mais longe.', mods: { hit: 1, fov: 2 } },
  ],
};

// ---------------------------------------------------------------------
// Panteão (original deste jogo)
// ---------------------------------------------------------------------
const DEITY_REQUIRED = ['clerigo', 'paladino'];
const DEITIES = {
  nenhuma: { name: 'Nenhuma', title: '', domain: '', desc: 'Você não segue nenhum deus.', perk: 'Sem bônus.', mods: {}, classes: null },
  aurelion: { name: 'Aurelion', title: 'o Sol Nascente', domain: 'Luz', desc: 'Senhor da aurora, inimigo de tudo que vive na escuridão.', perk: '+20% de dano contra mortos-vivos.', mods: { undead: 0.2 }, classes: ['clerigo', 'paladino', 'feiticeiro', 'bardo'] },
  mirelle: { name: 'Mirelle', title: 'a Mãe das Fontes', domain: 'Vida', desc: 'Deusa das águas que curam e das colheitas.', perk: '+20% de cura.', mods: { heal: 0.2 }, classes: ['clerigo', 'paladino', 'druida', 'bardo'] },
  varn: { name: 'Varn', title: 'o Senhor das Batalhas', domain: 'Guerra', desc: 'Deus da coragem e da glória no combate.', perk: '+1 no acerto.', mods: { hit: 1 }, classes: ['clerigo', 'paladino', 'guerreiro', 'barbaro', 'monge'] },
  sylvara: { name: 'Sylvara', title: 'a Floresta Antiga', domain: 'Natureza', desc: 'A floresta que respira e lembra de tudo.', perk: 'Regenera 1 de vida por turno.', mods: { regen: 1 }, classes: ['druida', 'patrulheiro', 'clerigo', 'barbaro'] },
  oreth: { name: 'Oreth', title: 'o Guardião do Saber', domain: 'Conhecimento', desc: 'Deus das bibliotecas, dos mapas e dos segredos.', perk: '+1 na CD e +4 de mana.', mods: { dc: 1, mmp: 4 }, classes: ['clerigo', 'mago', 'bardo', 'bruxo'] },
  nyxa: { name: 'Nyxa', title: 'a Dama da Noite', domain: 'Trapaça', desc: 'Deusa das sombras, da sorte e dos segredos bem guardados.', perk: 'Crítico 1 mais fácil.', mods: { crit: 1 }, classes: ['ladino', 'bardo', 'bruxo', 'clerigo', 'monge'] },
  thalos: { name: 'Thalos', title: 'o Trovão', domain: 'Tempestade', desc: 'Deus dos céus furiosos e dos mares bravos.', perk: '+10% de dano mágico.', mods: { spell: 0.1 }, classes: ['clerigo', 'barbaro', 'druida', 'feiticeiro'] },
  morvana: { name: 'Morvana', title: 'a Guardiã do Repouso', domain: 'Morte', desc: 'Conduz as almas e odeia quem perturba os mortos.', perk: 'Cura 10% do dano causado.', mods: { drain: 0.1 }, classes: ['clerigo', 'paladino', 'bruxo'] },
  ferrum: { name: 'Ferrum', title: 'o Ferreiro Eterno', domain: 'Forja', desc: 'Deus dos artesãos, das muralhas e das armaduras.', perk: '+2 de defesa.', mods: { def: 2 }, classes: ['clerigo', 'paladino', 'guerreiro'] },
  lumina: { name: 'Lumina', title: 'a Estrela-Guia', domain: 'Viagem', desc: 'Protege viajantes e quem se perde no caminho.', perk: '+1 de movimento.', mods: { move: 1 }, classes: ['patrulheiro', 'ladino', 'monge', 'bardo', 'clerigo'] },
};

function deitiesFor(cls) {
  const list = Object.keys(DEITIES).filter((id) => id !== 'nenhuma' && DEITIES[id].classes.includes(cls));
  return DEITY_REQUIRED.includes(cls) ? list : ['nenhuma', ...list];
}
