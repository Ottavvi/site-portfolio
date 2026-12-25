// Produtos vindos de uma planilha do Google (publicada como CSV). Sem planilha, vale o js/produtos.js.
//
// Colunas (a primeira linha da planilha, nesta grafia):
//   id, nome, categoria, tipo, preco, preco_antigo, novo, esgotado, tamanhos, cores, fotos, descricao, detalhes, combina
//
//   preco        129,90 ou 129.90
//   novo         sim / não (vazio = não). O mesmo vale para "esgotado".
//   tamanhos     PP, P, M, G, GG
//   cores        Preto #232229; Vinho #6d1f3a      (nome e cor em código; separe as cores com ponto e vírgula)
//                Preto #232229 = foto1.jpg | foto2.jpg; Vinho #6d1f3a = foto3.jpg   (fotos próprias de cada cor)
//   fotos        endereços das fotos gerais, separados por |
//   detalhes     itens separados por |
//   combina      ids de peças que formam o look, separados por vírgula

const Planilha = (() => {
  // Lê CSV com aspas, vírgulas e quebras de linha dentro das células.
  function lerCSV(texto) {
    const linhas = [];
    let linha = [],
      celula = '',
      aspas = false;
    texto = texto.replace(/^\uFEFF/, '');
    for (let i = 0; i < texto.length; i++) {
      const c = texto[i];
      if (aspas) {
        if (c === '"' && texto[i + 1] === '"') {
          celula += '"';
          i++;
        } else if (c === '"') aspas = false;
        else celula += c;
      } else if (c === '"') aspas = true;
      else if (c === ',') {
        linha.push(celula);
        celula = '';
      } else if (c === '\n' || c === '\r') {
        if (c === '\r' && texto[i + 1] === '\n') i++;
        linha.push(celula);
        linhas.push(linha);
        linha = [];
        celula = '';
      } else celula += c;
    }
    if (celula || linha.length) {
      linha.push(celula);
      linhas.push(linha);
    }
    return linhas.filter((l) => l.some((c) => c.trim()));
  }

  const lista = (texto, separador) =>
    String(texto || '')
      .split(separador)
      .map((x) => x.trim())
      .filter(Boolean);

  const sim = (texto) => /^(sim|s|x|1|true|verdadeiro)$/i.test(String(texto || '').trim());

  function numero(texto) {
    const limpo = String(texto || '')
      .replace(/[R$\s]/g, '')
      .replace(/\.(?=\d{3}(\D|$))/g, '')
      .replace(',', '.');
    const n = parseFloat(limpo);
    return Number.isFinite(n) ? n : null;
  }

  // "Preto #232229 = a.jpg | b.jpg" → { nome: 'Preto', hex: '#232229', fotos: [...] }
  function lerCor(texto) {
    const [descricao, fotos] = texto.split('=');
    const hex = (descricao.match(/#[0-9a-f]{6}\b/i) || [])[0];
    const nome = descricao.replace(/#[0-9a-f]{6}\b/i, '').trim();
    // Também aceita só o nome de uma cor já conhecida em js/produtos.js (ex.: "preto" ou "Preto").
    const conhecida = Object.values(COR).find((c) => normalizar(c.nome) === normalizar(nome)) || COR[normalizar(nome)];
    if (!nome && !hex) return null;
    const cor = { nome: nome || conhecida?.nome || hex, hex: hex || conhecida?.hex || '#8a7f74' };
    const fotosDaCor_ = lista(fotos, '|');
    if (fotosDaCor_.length) cor.fotos = fotosDaCor_;
    return cor;
  }

  function paraProdutos(linhas) {
    const [cabecalho, ...dados] = linhas;
    const colunas = cabecalho.map((c) => normalizar(c).trim().replace(/\s+/g, '_'));
    const categorias = new Set(CATEGORIAS.map((c) => c.id));
    const produtos = [];
    const avisos = [];
    for (const [n, linha] of dados.entries()) {
      const v = Object.fromEntries(colunas.map((c, i) => [c, (linha[i] || '').trim()]));
      const onde = `linha ${n + 2}`;
      if (!v.id || !v.nome) continue;
      const preco = numero(v.preco);
      const cores = lista(v.cores, ';').map(lerCor).filter(Boolean);
      const tamanhos = lista(v.tamanhos, /[,;\s]+/).map((t) => t.toUpperCase());
      if (preco === null) avisos.push(`${onde}: preço inválido`);
      if (!cores.length) avisos.push(`${onde}: nenhuma cor`);
      if (!tamanhos.length) avisos.push(`${onde}: nenhum tamanho`);
      if (!categorias.has(v.categoria)) avisos.push(`${onde}: categoria "${v.categoria}" não existe`);
      if (preco === null || !cores.length || !tamanhos.length || !categorias.has(v.categoria)) continue;
      produtos.push({
        id: v.id.replace(/\s+/g, '-').toLowerCase(),
        nome: v.nome,
        categoria: v.categoria,
        tipo: v.tipo || CATEGORIAS.find((c) => c.id === v.categoria).tipo,
        preco,
        precoAntigo: numero(v.preco_antigo),
        novo: sim(v.novo),
        esgotado: sim(v.esgotado),
        cores,
        tamanhos,
        descricao: v.descricao || '',
        detalhes: lista(v.detalhes, '|'),
        fotos: lista(v.fotos, '|'),
        combina: lista(v.combina, ','),
      });
    }
    return { produtos, avisos };
  }

  // Substitui os produtos do js/produtos.js pelos da planilha. Se a planilha falhar, a loja segue com os do arquivo.
  async function carregar() {
    const endereco = String(LOJA.planilha || '').trim();
    if (!endereco) return;
    try {
      const resposta = await fetch(endereco, { cache: 'no-store' });
      if (!resposta.ok) throw Error(`a planilha respondeu ${resposta.status}`);
      const { produtos, avisos } = paraProdutos(lerCSV(await resposta.text()));
      if (avisos.length) console.warn('Planilha de produtos: linhas ignoradas\n' + avisos.join('\n'));
      if (!produtos.length) throw Error('nenhum produto válido');
      PRODUTOS.splice(0, PRODUTOS.length, ...produtos);
    } catch (erro) {
      console.warn('Planilha de produtos indisponível, usando js/produtos.js:', erro.message);
    }
  }

  return { carregar, lerCSV, paraProdutos };
})();
