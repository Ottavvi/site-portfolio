'use strict';

// =====================================================================
// Tela de criação de personagem (e edição de aparência no meio do jogo)
// openCreator(mode, spec) devolve uma Promise com a ficha pronta,
// ou null se a pessoa cancelar.
// =====================================================================
const CR = {
  spec: null,
  mode: 'new',
  tab: 'origem',
  dir: 0,
  walking: false,
  attackT: -9,
  raf: 0,
  resolve: null,
  prevScene: null,
};
const CR_DIRS = [{ x: 0, y: 1 }, { x: 1, y: 0 }, { x: 0, y: -1 }, { x: -1, y: 0 }];
const CR_TABS = [['origem', 'Origem'], ['classe', 'Classe'], ['atributos', 'Atributos'], ['aparencia', 'Aparência']];
const $cr = (id) => document.getElementById(id);

function openCreator(mode, spec) {
  CR.mode = mode;
  CR.spec = JSON.parse(JSON.stringify(spec));
  CR.tab = mode === 'edit' ? 'aparencia' : 'origem';
  CR.prevScene = G.scene;
  G.scene = 'creator';
  G.held = [];
  $cr('creator').hidden = false;
  $cr('cr-title').textContent = mode === 'edit' ? 'Editar aparência' : 'Criação de personagem';
  $cr('cr-done').textContent = mode === 'edit' ? 'Salvar' : 'Começar aventura';
  $cr('cr-back').textContent = mode === 'edit' ? 'Cancelar' : 'Voltar';
  $cr('cr-name').value = CR.spec.name || '';
  renderCreator();
  startPreview();
  return new Promise((res) => { CR.resolve = res; });
}

function closeCreator(result) {
  $cr('creator').hidden = true;
  cancelAnimationFrame(CR.raf);
  G.scene = CR.prevScene;
  const r = CR.resolve;
  CR.resolve = null;
  if (r) r(result);
}

// ---------------------------------------------------------------------
// Pré-visualização animada
// ---------------------------------------------------------------------
function startPreview() {
  const c = $cr('cr-preview');
  const g = c.getContext('2d');
  cancelAnimationFrame(CR.raf);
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
    g.ellipse(W / 2, H - 26, 62, 14, 0, 0, Math.PI * 2);
    g.fill();
    const eq = CR.mode === 'edit' && G.player ? G.player.equip : startingEquip(CR.spec.cls, CR.spec.bg);
    const look = buildLook(CR.spec.cls, CR.spec.race, CR.spec.look, CR.spec.subrace, eq);
    g.save();
    g.translate(W / 2, H - 26);
    g.scale(3.6, 3.6);
    drawPerson(g, 0, 0, look, t, CR_DIRS[CR.dir], CR.walking, { attackT: CR.attackT });
    g.restore();
    CR.raf = requestAnimationFrame(loop);
  };
  CR.raf = requestAnimationFrame(loop);
}

// ---------------------------------------------------------------------
// Desenho da interface
// ---------------------------------------------------------------------
function bonusText(race, sub, cls) {
  const b = raceSub(race, sub).bonus || {};
  const parts = [];
  if (b.all) parts.push(`+${b.all} em todos`);
  for (const [k, v] of Object.entries(b)) {
    if (k === 'all') continue;
    parts.push(k === 'primary' ? `${signed(v)} no principal` : `${signed(v)} ${ATTRS.find((a) => a.id === k).short}`);
  }
  return parts.join(', ');
}

function renderCreator() {
  const s = CR.spec;
  const tabs = $cr('cr-tabs');
  tabs.innerHTML = '';
  for (const [id, label] of CR_TABS) {
    if (CR.mode === 'edit' && id !== 'aparencia') continue;
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.dataset.tab = id;
    if (CR.tab === id) b.className = 'on';
    tabs.appendChild(b);
  }
  const html = { origem: tabOrigem, classe: tabClasse, atributos: tabAtributos, aparencia: tabAparencia }[CR.tab]();
  const content = $cr('cr-content');
  const scroll = content.scrollTop;
  content.innerHTML = html;
  content.scrollTop = scroll;
  renderSummary();
  $cr('cr-walk').classList.toggle('on', CR.walking);
  $cr('cr-done').disabled = CR.mode === 'new' && pointsUsed(s.attrs) > POINT_BUDGET;
}

function renderSummary() {
  const s = CR.spec;
  const el = $cr('cr-summary');
  const sc = SUBCLASSES[s.cls].find((x) => x.id === s.sub);
  const who = `${raceSub(s.race, s.subrace).name} · ${CLASSES[s.cls].name}`;
  if (CR.mode === 'edit') {
    el.innerHTML = `<div class="cr-who">${who}</div>`;
    return;
  }
  const mods = collectMods(s);
  const fin = finalAttrs(s.attrs, s.race, s.subrace, s.cls);
  const st = deriveStats(s.cls, s.race, fin, mods);
  const m = (id) => attrMod(fin[id]);
  const armor = equipBonus('def', { equip: startingEquip(s.cls, s.bg) });
  const def = st.def + armor + (mods.def || 0);
  const ac = 10 + Math.floor(def / 3) + Math.max(-1, m('des'));
  const hit = 1 + m(CLASS_PRIMARY[s.cls]) + (mods.hit || 0);
  const rows = [
    ['Vida', st.mhp], ['Mana', st.mmp], ['Ataque', st.atk + (mods.atk || 0)], ['Magia', st.mag + (mods.mag || 0)],
    ['CA', ac], ['Acerto', signed(hit)], ['Agilidade', st.spd + (mods.spd || 0)], ['Movimento', CLASSES[s.cls].move + (mods.move || 0)],
  ];
  const deity = s.deity && s.deity !== 'nenhuma' ? ` · ${DEITIES[s.deity].name}` : '';
  el.innerHTML = `<div class="cr-who">${who}</div>
    <div class="cr-sub">${sc ? sc.name : ''}${deity} · ${BACKGROUNDS[s.bg].name}</div>
    <div class="cr-stats">${rows.map(([k, v]) => `<span>${k}</span><b>${v}</b>`).join('')}</div>`;
}

function tabOrigem() {
  const s = CR.spec;
  const races = Object.entries(RACES).map(([id, r]) => `
    <button type="button" class="cr-card${s.race === id ? ' sel' : ''}" data-act="race:${id}">
      <b>${r.name}</b><span>${r.desc}</span>
      <span class="cr-bonus">${Object.keys(r.subs).length > 1 ? `${Object.keys(r.subs).length} linhagens` : bonusText(id, Object.keys(r.subs)[0], s.cls)}</span>
    </button>`).join('');
  const subs = Object.entries(RACES[s.race].subs).map(([id, sb]) => `
    <button type="button" class="cr-card${s.subrace === id ? ' sel' : ''}" data-act="subrace:${id}">
      <b>${sb.name}</b><span class="cr-bonus">${bonusText(s.race, id, s.cls)}</span><em>${sb.perk}</em>
    </button>`).join('');
  const bgs = Object.entries(BACKGROUNDS).map(([id, b]) => `
    <button type="button" class="cr-card${s.bg === id ? ' sel' : ''}" data-act="bg:${id}">
      <b>${b.name}</b><span>${b.desc}</span><em>${b.perk}</em>
    </button>`).join('');
  return `<div class="cr-sec"><h3>Raça</h3><div class="cr-cards compact">${races}</div></div>
    <div class="cr-sec"><h3>Sub-raça · ${RACES[s.race].name}</h3><div class="cr-cards">${subs}</div></div>
    <div class="cr-sec"><h3>Antecedente</h3><div class="cr-cards">${bgs}</div></div>`;
}

function tabClasse() {
  const s = CR.spec;
  const c = CLASSES[s.cls];
  const classes = CLASS_ORDER.map((id) => {
    const k = CLASSES[id];
    const prim = ATTRS.find((a) => a.id === CLASS_PRIMARY[id]).short;
    return `<button type="button" class="cr-card${s.cls === id ? ' sel' : ''}" data-act="cls:${id}">
      <b>${k.name}</b><span class="cr-bonus">${prim} · Vida ${k.base.mhp} · Alcance ${k.attack.range}</span><span>${k.desc}</span>
    </button>`;
  }).join('');
  const skills = c.skills.map(([lv, sk]) => `${SKILLS[sk].name} (nv ${lv})`).join(', ');
  const subs = SUBCLASSES[s.cls].map((sb) => `
    <button type="button" class="cr-card${s.sub === sb.id ? ' sel' : ''}" data-act="sub:${sb.id}">
      <b>${sb.name}</b><span>${sb.desc}</span><em>${sb.perk}</em>
    </button>`).join('');
  const required = DEITY_REQUIRED.includes(s.cls);
  const deities = deitiesFor(s.cls).map((id) => {
    const d = DEITIES[id];
    return `<button type="button" class="cr-card${s.deity === id ? ' sel' : ''}" data-act="deity:${id}">
      <b>${d.name}</b>${d.title ? `<span class="cr-bonus">${d.title} · ${d.domain}</span>` : ''}<span>${d.desc}</span><em>${d.perk}</em>
    </button>`;
  }).join('');
  return `<div class="cr-sec"><h3>Classe</h3><div class="cr-cards compact">${classes}</div>
      <p class="cr-note"><b>${c.name}:</b> ataque básico ${c.attack.name} (alcance ${c.attack.range}), movimento ${c.move}. Habilidades: ${skills}.</p></div>
    <div class="cr-sec"><h3>Subclasse · ${c.name}</h3><div class="cr-cards">${subs}</div></div>
    <div class="cr-sec"><h3>Divindade${required ? ' (obrigatória para esta classe)' : ' (opcional)'}</h3><div class="cr-cards">${deities}</div></div>`;
}

function tabAtributos() {
  const s = CR.spec;
  const left = POINT_BUDGET - pointsUsed(s.attrs);
  const fin = finalAttrs(s.attrs, s.race, s.subrace, s.cls);
  const rbs = raceBonus(s.race, s.subrace, s.cls);
  const prim = CLASS_PRIMARY[s.cls];
  const rows = ATTRS.map((a) => {
    const v = s.attrs[a.id];
    const rb = rbs[a.id] || 0;
    const nextCost = v < 15 ? POINT_COST[v + 1] - POINT_COST[v] : 99;
    return `<div class="cr-attr${a.id === prim ? ' primary' : ''}">
      <div class="cr-attr-name"><b>${a.name}${a.id === prim ? ' ★' : ''}</b><small>${a.desc}</small></div>
      <button type="button" data-act="attr:${a.id}:-1"${v <= 8 ? ' disabled' : ''}>−</button>
      <span class="cr-base">${v}</span>
      <button type="button" data-act="attr:${a.id}:1"${nextCost > left ? ' disabled' : ''}>+</button>
      <span class="cr-race">${rb ? signed(rb) : ''}</span>
      <span class="cr-final">${fin[a.id]} <small>(${signed(attrMod(fin[a.id]))})</small></span>
    </div>`;
  }).join('');
  return `<div class="cr-sec">
    <div class="cr-points"><span>Pontos restantes: <b class="${left < 0 ? 'bad' : ''}">${left}</b> de ${POINT_BUDGET}</span>
      <button type="button" data-act="attrs:rec">Recomendado</button><button type="button" data-act="attrs:reset">Zerar</button></div>
    <div class="cr-attr head"><span>Atributo</span><span></span><span>Base</span><span></span><span>Raça</span><span>Final</span></div>
    ${rows}
    <p class="cr-note">Cada atributo vai de 8 a 15 antes do bônus da raça. De 8 a 13 custa 1 ponto por nível; 14 e 15 custam 2.
    ★ = atributo principal da classe (soma no acerto e na dificuldade das suas magias). O modificador é (valor − 10) ÷ 2.</p>
  </div>`;
}

function swatchRow(label, key, colors, allowNone = false) {
  const cur = CR.spec.look[key];
  const sw = colors.map((c) => `<button type="button" class="sw${cur === c ? ' sel' : ''}" style="background:${c}" data-act="look:${key}:${c}" title="${c}"></button>`).join('');
  const none = allowNone ? `<button type="button" class="sw none${cur === null ? ' sel' : ''}" data-act="look:${key}:null" title="Sem">✕</button>` : '';
  const custom = `<label class="sw-custom" title="Cor personalizada"><input type="color" data-color="${key}" value="${cur || '#000000'}"><span>+</span></label>`;
  return `<div class="cr-row"><span class="cr-label">${label}</span><div class="cr-swatches">${none}${sw}${custom}</div></div>`;
}

function chipRow(label, key, opts) {
  const cur = String(CR.spec.look[key]);
  const chips = opts.map(([v, l]) => `<button type="button" class="chip-opt${cur === v ? ' sel' : ''}" data-act="look:${key}:${v}">${l}</button>`).join('');
  return `<div class="cr-row"><span class="cr-label">${label}</span><div class="cr-chips">${chips}</div></div>`;
}

function tabAparencia() {
  const L = LOOK_OPTIONS;
  return `<div class="cr-sec">
    <h3>Corpo e rosto</h3>
    ${swatchRow('Pele', 'skin', L.skin)}
    ${chipRow('Cabelo', 'hairStyle', L.hairStyle)}
    ${swatchRow('Cor do cabelo', 'hairColor', L.hairColor)}
    ${chipRow('Barba', 'beard', L.beard)}
    ${swatchRow('Olhos', 'eyes', L.eyes)}
    ${chipRow('Rosto', 'face', L.face)}
    <h3>Roupas</h3>
    ${swatchRow('Roupa', 'body', L.outfit)}
    ${swatchRow('Calça', 'pants', L.pants)}
    ${swatchRow('Capa', 'cape', L.cape, true)}
    ${chipRow('Chapéu / elmo', 'headgear', [['true', 'Mostrar'], ['false', 'Esconder']])}
  </div>`;
}

// ---------------------------------------------------------------------
// Ações
// ---------------------------------------------------------------------
function applyAct(act) {
  const s = CR.spec;
  const [kind, a, b] = act.split(':');
  const skinDefault = () => raceSub(s.race, s.subrace).skin || RACES[s.race].skin;
  if (kind === 'race' || kind === 'subrace') {
    const wasDefault = s.look.skin === skinDefault();
    if (kind === 'race') {
      s.race = a;
      s.subrace = firstSub(a);
    } else s.subrace = a;
    if (wasDefault) s.look.skin = skinDefault();
    const hair = raceSub(s.race, s.subrace).hair;
    if (hair) s.look.hairColor = hair;
  } else if (kind === 'bg') {
    s.bg = a;
  } else if (kind === 'cls') {
    const untouched = ATTRS.every((x) => s.attrs[x.id] === CLASS_RECOMMENDED[s.cls][x.id]);
    if (untouched) s.attrs = { ...CLASS_RECOMMENDED[a] };
    const d = HERO_LOOK[a];
    Object.assign(s.look, { body: d.body, pants: d.pants, cape: d.cape || null });
    s.cls = a;
    s.sub = SUBCLASSES[a][0].id;
    if (!deitiesFor(a).includes(s.deity)) s.deity = deitiesFor(a)[0];
  } else if (kind === 'sub') {
    s.sub = a;
  } else if (kind === 'deity') {
    s.deity = a;
  } else if (kind === 'attr') {
    const v = s.attrs[a] + Number(b);
    if (v < 8 || v > 15) return;
    const next = { ...s.attrs, [a]: v };
    if (pointsUsed(next) > POINT_BUDGET) return;
    s.attrs = next;
  } else if (kind === 'attrs') {
    if (a === 'rec') s.attrs = { ...CLASS_RECOMMENDED[s.cls] };
    else for (const x of ATTRS) s.attrs[x.id] = 8;
  } else if (kind === 'look') {
    s.look[a] = b === 'null' ? null : b === 'true' ? true : b === 'false' ? false : b;
  }
  renderCreator();
}

function randomizeCreator() {
  const s = CR.spec;
  const L = LOOK_OPTIONS;
  if (CR.mode === 'new') {
    s.race = pick(Object.keys(RACES));
    s.subrace = pick(Object.keys(RACES[s.race].subs));
    s.bg = pick(Object.keys(BACKGROUNDS));
    s.cls = pick(CLASS_ORDER);
    s.sub = pick(SUBCLASSES[s.cls]).id;
    s.deity = pick(deitiesFor(s.cls));
    s.attrs = { ...CLASS_RECOMMENDED[s.cls] };
    if (!$cr('cr-name').value.trim()) {
      s.name = pick(RANDOM_NAMES);
      $cr('cr-name').value = s.name;
    }
  }
  const raceSkin = raceSub(s.race, s.subrace).skin || RACES[s.race].skin;
  s.look = {
    skin: Math.random() < 0.6 ? raceSkin : pick(L.skin),
    hairStyle: pick(L.hairStyle)[0],
    hairColor: raceSub(s.race, s.subrace).hair || pick(L.hairColor),
    beard: Math.random() < 0.6 ? 'none' : pick(L.beard)[0],
    eyes: pick(L.eyes),
    face: Math.random() < 0.6 ? 'none' : pick(L.face)[0],
    body: pick(L.outfit),
    pants: pick(L.pants),
    cape: Math.random() < 0.4 ? null : pick(L.cape),
    headgear: Math.random() < 0.75,
  };
  renderCreator();
}


// ---------------------------------------------------------------------
// Eventos
// ---------------------------------------------------------------------
function finishCreator() {
  const s = CR.spec;
  if (CR.mode === 'new' && pointsUsed(s.attrs) > POINT_BUDGET) return;
  s.name = $cr('cr-name').value.trim() || s.name || pick(RANDOM_NAMES);
  closeCreator(JSON.parse(JSON.stringify(s)));
}

$cr('cr-tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-tab]');
  if (!b || b.dataset.tab === CR.tab) return;
  CR.tab = b.dataset.tab;
  renderCreator();
  $cr('cr-content').scrollTop = 0;
});

$cr('cr-content').addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (b && !b.disabled) applyAct(b.dataset.act);
});

// Cor personalizada: atualiza a prévia ao arrastar, redesenha ao confirmar
$cr('cr-content').addEventListener('input', (e) => {
  const key = e.target.dataset && e.target.dataset.color;
  if (key) CR.spec.look[key] = e.target.value;
});
$cr('cr-content').addEventListener('change', (e) => {
  const key = e.target.dataset && e.target.dataset.color;
  if (!key) return;
  CR.spec.look[key] = e.target.value;
  renderCreator();
});

$cr('cr-name').addEventListener('input', (e) => { CR.spec.name = e.target.value.trim(); });
$cr('cr-name').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
});

$cr('cr-turn-l').addEventListener('click', () => { CR.dir = (CR.dir + 1) % 4; });
$cr('cr-turn-r').addEventListener('click', () => { CR.dir = (CR.dir + 3) % 4; });
$cr('cr-walk').addEventListener('click', () => {
  CR.walking = !CR.walking;
  $cr('cr-walk').classList.toggle('on', CR.walking);
});
$cr('cr-preview').addEventListener('click', () => { CR.attackT = performance.now() / 1000; });

$cr('cr-back').addEventListener('click', () => closeCreator(null));
$cr('cr-random').addEventListener('click', randomizeCreator);
$cr('cr-done').addEventListener('click', finishCreator);

document.addEventListener('keydown', (e) => {
  if (G.scene !== 'creator' || $cr('creator').hidden) return;
  if (e.target && e.target.tagName === 'INPUT') return;
  if (e.key === 'Escape') { e.preventDefault(); closeCreator(null); }
});
