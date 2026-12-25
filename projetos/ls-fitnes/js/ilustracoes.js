// Desenhos das peças, usados enquanto o produto não tem fotos.
// A peça é pintada na cor escolhida, então trocar a cor troca o desenho.

function misturar(hex, alvo, fator) {
  const n = parseInt(hex.slice(1), 16);
  const canais = [n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.round(c + (alvo - c) * fator));
  return `#${canais.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}
const escurecer = (hex, fator) => misturar(hex, 0, fator);
const clarear = (hex, fator) => misturar(hex, 255, fator);

const FORMAS = {
  legging: (c, e) => `
    <path d="M62 52h76l-5 170h-29l-4-118-4 118H67z" fill="${c}"/>
    <path d="M62 36h76v16H62z" fill="${e}"/>
    <path d="M100 56v44" stroke="${e}" stroke-width="2" opacity=".55"/>`,
  top: (c, e) => `
    <path d="M66 40c4 0 8 2 10 6 6 14 14 22 24 22s18-8 24-22c2-4 6-6 10-6l8 4c-4 22-2 46 4 66H54c6-20 8-44 4-66z" fill="${c}"/>
    <rect x="54" y="110" width="92" height="22" rx="3" fill="${e}"/>`,
  shorts: (c, e) => `
    <path d="M60 84h80l6 76h-40l-6-34-6 34H54z" fill="${c}"/>
    <path d="M60 70h80v14H60z" fill="${e}"/>`,
  regata: (c, e) => `
    <path d="M70 28h12c2 14 8 22 18 22s16-8 18-22h12c0 20 6 32 18 42v140H52V70c12-10 18-22 18-42z" fill="${c}"/>
    <path d="M52 196h96v14H52z" fill="${e}" opacity=".5"/>`,
  macaquinho: (c, e) => `
    <path d="M72 28h10c2 14 8 22 18 22s16-8 18-22h10c0 20 4 34 10 46l-2 46 10 70h-44l-2-36-2 36H54l10-70-2-46c6-12 10-26 10-46z" fill="${c}"/>
    <path d="M63 116h74v10H63z" fill="${e}"/>`,
  jaqueta: (c, e) => `
    <path d="M66 40 44 60 30 170l18 2 14-82z" fill="${e}"/>
    <path d="m134 40 22 20 14 110-18 2-14-82z" fill="${e}"/>
    <path d="M66 40 100 30l34 10 10 170H56z" fill="${c}"/>
    <path d="M86 33 100 48l14-15" fill="none" stroke="${e}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M100 48v162" stroke="${e}" stroke-width="3"/>
    <path d="M56 196h88v14H56z" fill="${e}"/>`,
};
FORMAS.conjunto = (c, e) =>
  `<g transform="translate(40 0) scale(.6)">${FORMAS.top(c, e)}</g>
   <g transform="translate(38 84) scale(.62)">${FORMAS.legging(c, e)}</g>`;
FORMAS['conjunto-shorts'] = (c, e) =>
  `<g transform="translate(40 18) scale(.6)">${FORMAS.top(c, e)}</g>
   <g transform="translate(20 58) scale(.8)">${FORMAS.shorts(c, e)}</g>`;

function ilustracao(tipo, cor) {
  const forma = FORMAS[tipo] || FORMAS.regata;
  const contorno = escurecer(cor, 0.35);
  return `<svg class="ilustracao" viewBox="0 0 200 240" aria-hidden="true" focusable="false">
    <g stroke="${contorno}" stroke-width="1.2">${forma(cor, escurecer(cor, 0.18))}</g>
  </svg>`;
}

// Fundo suave da imagem, puxado da cor da peça.
const fundoDaCor = (cor) => clarear(cor, 0.82);
