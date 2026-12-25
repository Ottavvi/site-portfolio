// Ligação do site com o painel (Firebase), sem login e sem biblioteca: lê o resumo público
// (disponível/esgotado, cupons e frete) e envia pedidos e "me avise quando chegar".
// Só liga no endereço publicado; abrindo o arquivo no computador, o site funciona como antes.

const Vitrine = (() => {
  const cfg = LOJA.nuvem || {};
  const ativa =
    !!cfg.projeto &&
    (/(^|\.)lsfitnes\.com\.br$|\.web\.app$|\.firebaseapp\.com$/.test(location.hostname) || new URLSearchParams(location.search).has('nuvem'));
  const base = () => window.FIRESTORE_URL || `https://firestore.googleapis.com/v1/projects/${cfg.projeto}/databases/(default)/documents`;
  let dados = { estoque: {}, cupons: {}, frete: {} };
  let carregou = false;

  // Formato do Firestore (REST) ⇄ objetos comuns.
  function de(v) {
    if (!v) return null;
    if ('stringValue' in v) return v.stringValue;
    if ('integerValue' in v) return Number(v.integerValue);
    if ('doubleValue' in v) return v.doubleValue;
    if ('booleanValue' in v) return v.booleanValue;
    if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, de(x)]));
    if ('arrayValue' in v) return (v.arrayValue.values || []).map(de);
    if ('timestampValue' in v) return v.timestampValue;
    return null;
  }
  function para(v) {
    if (v === null || v === undefined) return { nullValue: null };
    if (typeof v === 'boolean') return { booleanValue: v };
    if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    if (typeof v === 'string') return { stringValue: v };
    if (Array.isArray(v)) return { arrayValue: { values: v.map(para) } };
    return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, para(x)])) } };
  }

  // Busca o resumo. Se demorar, o site segue sem ele (tudo aparece como disponível).
  async function carregar() {
    if (!ativa) return;
    const controle = new AbortController();
    const tempo = setTimeout(() => controle.abort(), 3000);
    try {
      const r = await fetch(`${base()}/vitrine/site?key=${cfg.chave}`, { signal: controle.signal });
      if (!r.ok) return;
      const j = await r.json();
      dados = { estoque: {}, cupons: {}, frete: {}, ...de({ mapValue: { fields: j.fields || {} } }) };
      carregou = true;
      armazenamento.gravar('vitrine-v1', dados);
    } catch {
      // Sem conexão com o banco: usa o último resumo visto neste aparelho, se houver.
      const salvo = armazenamento.ler('vitrine-v1', null);
      if (salvo) {
        dados = salvo;
        carregou = true;
      }
    } finally {
      clearTimeout(tempo);
    }
  }

  // Marca como esgotadas as peças sem nenhuma cor/tamanho disponível no estoque do painel.
  function aplicar() {
    // Frete grátis definido no painel vale para o site todo (sacola, trocas e envio).
    if (dados.frete?.gratisAcima != null) LOJA.freteGratisAcima = dados.frete.gratisAcima;
    // Peças cadastradas no painel substituem as do arquivo e da planilha.
    if (Array.isArray(dados.produtos) && dados.produtos.length)
      PRODUTOS.splice(
        0,
        PRODUTOS.length,
        ...dados.produtos.map((p) => ({ ...p, cores: p.cores || [], tamanhos: p.tamanhos || [], fotos: p.fotos || [], detalhes: p.detalhes || [], combina: p.combina || [] }))
      );
    for (const p of PRODUTOS) {
      const mapa = dados.estoque?.[p.id];
      if (!mapa) continue;
      p.disponivel = mapa;
      if (!p.cores.some((c) => p.tamanhos.some((t) => mapa[`${c.nome}|${t}`] !== false))) p.esgotado = true;
    }
  }

  // false só quando o painel diz que acabou; sem informação, considera disponível.
  const temEstoque = (p, cor, tamanho) => !p.esgotado && p.disponivel?.[`${cor}|${tamanho}`] !== false;

  const hojeLocal = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const centavos = (v) => Math.round(v * 100) / 100;

  function cupom(codigo, subtotal) {
    const cod = String(codigo || '').trim().toUpperCase();
    const c = dados.cupons?.[cod];
    if (!c) return { erro: 'Cupom não encontrado.' };
    if (c.validade && c.validade < hojeLocal()) return { erro: 'Este cupom venceu.' };
    if (c.minimo && subtotal < c.minimo) return { erro: `Este cupom vale para compras a partir de ${formatarPreco(c.minimo)}.` };
    const desconto = centavos(c.tipo === '%' ? (subtotal * c.valor) / 100 : Math.min(c.valor, subtotal));
    return { codigo: cod, desconto, texto: c.tipo === '%' ? `${String(c.valor).replace('.', ',')}% de desconto` : `${formatarPreco(c.valor)} de desconto` };
  }

  const gratisAcima = () => dados.frete?.gratisAcima ?? LOJA.freteGratisAcima ?? null;
  const temTabelaFrete = () => ['cidade', 'estado', 'brasil'].some((g) => dados.frete?.[g] && (dados.frete[g].valor != null || dados.frete[g].prazo));

  // Frete pela cidade "Cidade - UF" que o CEP preencheu. null = sem tabela (combina no WhatsApp).
  function frete(cidadeUF, valorCompra) {
    if (!temTabelaFrete()) return null;
    const [cidade = '', uf = ''] = String(cidadeUF || '').split(/\s+-\s+/);
    if (!uf) return null;
    const meta = gratisAcima();
    if (meta && valorCompra >= meta) return { valor: 0, texto: 'Frete grátis' };
    const fr = dados.frete;
    const grupo =
      fr.cidade?.uf && fr.cidade.uf === uf.trim().toUpperCase() && normalizar(fr.cidade.nome || '') === normalizar(cidade)
        ? fr.cidade
        : fr.cidade?.uf === uf.trim().toUpperCase()
          ? fr.estado
          : fr.brasil;
    if (!grupo || grupo.valor == null) return { valor: null, texto: 'Frete a combinar', prazo: grupo?.prazo || '' };
    return { valor: grupo.valor, texto: grupo.valor === 0 ? 'Frete grátis' : formatarPreco(grupo.valor), prazo: grupo.prazo || '' };
  }

  function enviar(colecao, objeto) {
    if (!ativa) return Promise.resolve(false);
    return fetch(`${base()}/${colecao}?key=${cfg.chave}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: para(objeto).mapValue.fields }),
      keepalive: true, // continua mesmo abrindo o WhatsApp em seguida
    }).then((r) => r.ok);
  }

  return {
    get ativa() {
      return ativa;
    },
    get carregou() {
      return carregou;
    },
    carregar,
    aplicar,
    temEstoque,
    cupom,
    frete,
    gratisAcima,
    enviarPedido: (p) => enviar('pedidosSite', p),
    // Para a área da cliente (js/conta.js), que fala com o mesmo banco usando o login dela.
    de,
    para,
    base,
    projeto: cfg.projeto,
    chave: cfg.chave,
    enviarAviso: (a) => enviar('avisosSite', a),
  };
})();
