// Fotos das peças cadastradas pelo painel. Ficam no banco (coleção "fotos"), já comprimidas,
// em dois tamanhos: "p" (vitrine e miniaturas) e "g" (janela do produto).
// Na página, a foto aparece como <img data-fs="id" data-fs-tam="p">; este módulo busca e preenche,
// várias de uma vez, e guarda no aparelho para a próxima visita.

const Fotos = (() => {
  const cfg = (typeof LOJA !== 'undefined' && LOJA.nuvem) || {};
  const base = () => window.FIRESTORE_URL || `https://firestore.googleapis.com/v1/projects/${cfg.projeto}/databases/(default)/documents`;
  const nomeDoc = (chave) => `projects/${cfg.projeto}/databases/(default)/documents/fotos/${chave}`;
  const memoria = new Map(); // chave "id_tam" → data URL
  const pedindo = new Set();
  let fila = new Set();
  let temporizador = null;
  const CACHE = 'fotos-ls-v1';

  // No painel sem nuvem, as fotos ficam neste navegador.
  const chaveLocal = (chave) => `painel-foto:${chave}`;

  async function doCache(chaves) {
    if (!('caches' in window)) return;
    try {
      const c = await caches.open(CACHE);
      await Promise.all(
        chaves.map(async (k) => {
          const r = await c.match(`/__fotos/${k}`);
          if (r) memoria.set(k, await r.text());
        })
      );
    } catch {
      /* sem cache (navegação privada): busca de novo */
    }
  }

  async function guardarNoCache(k, dados) {
    if (!('caches' in window)) return;
    try {
      const c = await caches.open(CACHE);
      await c.put(`/__fotos/${k}`, new Response(dados));
    } catch {
      /* segue sem guardar */
    }
  }

  async function buscar(chaves) {
    await doCache(chaves);
    const faltam = chaves.filter((k) => !memoria.has(k));
    for (const k of faltam) {
      const local = localStorage.getItem(chaveLocal(k));
      if (local) memoria.set(k, local);
    }
    const daNuvem = faltam.filter((k) => !memoria.has(k));
    if (daNuvem.length && cfg.projeto) {
      // Até 100 por pedido (limite do Firestore).
      for (let i = 0; i < daNuvem.length; i += 100) {
        const parte = daNuvem.slice(i, i + 100);
        try {
          const r = await fetch(`${base()}:batchGet?key=${cfg.chave}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ documents: parte.map(nomeDoc) }),
          });
          if (!r.ok) continue;
          for (const item of await r.json()) {
            const dados = item.found?.fields?.dados?.stringValue;
            if (!dados) continue;
            const k = item.found.name.split('/').pop();
            memoria.set(k, dados);
            guardarNoCache(k, dados);
          }
        } catch {
          /* sem internet: tenta na próxima vez */
        }
      }
    }
  }

  function preencher(raiz = document) {
    for (const img of raiz.querySelectorAll('img[data-fs]')) {
      const k = `${img.dataset.fs}_${img.dataset.fsTam || 'p'}`;
      const dados = memoria.get(k);
      if (dados) {
        if (img.src !== dados) img.src = dados;
        img.removeAttribute('data-fs');
        img.classList.remove('foto-carregando');
      } else if (!pedindo.has(k)) fila.add(k);
    }
    if (fila.size && !temporizador) temporizador = setTimeout(esvaziar, 20);
  }

  async function esvaziar() {
    temporizador = null;
    const chaves = [...fila];
    fila = new Set();
    chaves.forEach((k) => pedindo.add(k));
    await buscar(chaves);
    chaves.forEach((k) => pedindo.delete(k));
    preencher();
  }

  // Toda imagem nova com data-fs na página é preenchida sozinha.
  function vigiar() {
    preencher();
    new MutationObserver(() => preencher()).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', vigiar);
  else vigiar();

  // Usado pelo painel ao enviar uma foto: aparece na hora, sem esperar a nuvem.
  function guardar(id, tamanhos, local = false) {
    for (const [tam, dados] of Object.entries(tamanhos)) {
      const k = `${id}_${tam}`;
      memoria.set(k, dados);
      if (local) localStorage.setItem(chaveLocal(k), dados);
      else guardarNoCache(k, dados);
    }
    preencher();
  }

  function esquecer(id) {
    for (const tam of ['p', 'g']) {
      memoria.delete(`${id}_${tam}`);
      localStorage.removeItem(chaveLocal(`${id}_${tam}`));
    }
  }

  return { preencher, guardar, esquecer };
})();

// Atributos de uma <img> para qualquer foto: endereço comum ou foto do painel ("fs:id").
const PIXEL_VAZIO = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
function atributosFoto(ref, tam = 'p') {
  const r = String(ref || '');
  if (r.startsWith('fs:')) return `src="${PIXEL_VAZIO}" data-fs="${esc(r.slice(3))}" data-fs-tam="${tam}" class="foto-carregando"`;
  // No painel (pasta /painel/), os caminhos do site ficam um nível acima.
  const ajustado = /^(https?:|data:|\/)/.test(r) || !location.pathname.includes('/painel/') ? r : `../${r}`;
  return `src="${esc(ajustado)}"`;
}
