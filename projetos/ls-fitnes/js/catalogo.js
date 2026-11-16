// Vitrine: categorias, filtros, grade de produtos e a janela de cada produto.

const Catalogo = (() => {
  const estado = { categoria: 'todas', tamanho: '', ordem: 'relevancia' };
  const grade = $('[data-grade]');
  const contagem = $('[data-contagem]');
  const modal = $('[data-produto-modal]');

  function imagem(produto, cor, carregamento = 'lazy') {
    const fotos = fotosDaCor(produto, cor);
    if (fotos.length) {
      return `<img src="${esc(fotos[0])}" alt="${esc(`${produto.nome} ${cor.nome}`)}" loading="${carregamento}">`;
    }
    return ilustracao(produto.tipo, cor.hex);
  }

  function blocoPreco(produto) {
    const antigo = produto.precoAntigo
      ? `<s class="preco__antigo"><span class="sr">De </span>${formatarPreco(produto.precoAntigo)}</s>`
      : '';
    return `<p class="preco">${antigo}<span class="preco__atual">${formatarPreco(produto.preco)}</span></p>`;
  }

  function etiquetas(produto) {
    const lista = [];
    if (produto.esgotado) lista.push('<span class="etiqueta etiqueta--esgotado">Esgotado</span>');
    else if (produto.precoAntigo) {
      const desconto = Math.round((1 - produto.preco / produto.precoAntigo) * 100);
      lista.push(`<span class="etiqueta etiqueta--oferta">-${desconto}%</span>`);
    }
    if (produto.novo && !produto.esgotado) lista.push('<span class="etiqueta">Novo</span>');
    return lista.length ? `<div class="etiquetas">${lista.join('')}</div>` : '';
  }

  // ---------- Categorias e filtros ----------

  function montarCategorias() {
    $('[data-categorias]').innerHTML = CATEGORIAS.map(
      cat => `
      <li>
        <button class="categoria" type="button" data-ir-categoria="${cat.id}" style="--tom:${fundoDaCor(cat.cor)}">
          <span class="categoria__imagem">${ilustracao(cat.tipo, cat.cor)}</span>
          <span class="categoria__nome">${esc(cat.nome)}</span>
        </button>
      </li>`
    ).join('');

    $('[data-filtro-categorias]').innerHTML = [{ id: 'todas', nome: 'Tudo' }, ...CATEGORIAS]
      .map(
        cat =>
          `<button class="chip" type="button" data-categoria="${cat.id}" aria-pressed="${cat.id === estado.categoria}">${esc(cat.nome)}</button>`
      )
      .join('');

    $('[data-filtro-tamanho]').innerHTML =
      '<option value="">Todos</option>' + TODOS_TAMANHOS.map(t => `<option>${t}</option>`).join('');
  }

  function filtrados() {
    const lista = PRODUTOS.filter(
      p =>
        (estado.categoria === 'todas' || p.categoria === estado.categoria) &&
        (!estado.tamanho || p.tamanhos.includes(estado.tamanho))
    );
    const disponivel = p => (p.esgotado ? 1 : 0);
    const ordens = {
      relevancia: (a, b) => disponivel(a) - disponivel(b),
      novidades: (a, b) => disponivel(a) - disponivel(b) || Number(b.novo) - Number(a.novo),
      menor: (a, b) => a.preco - b.preco,
      maior: (a, b) => b.preco - a.preco
    };
    return lista.sort(ordens[estado.ordem]);
  }

  function desenharGrade() {
    const lista = filtrados();
    contagem.textContent = `${lista.length} ${lista.length === 1 ? 'produto' : 'produtos'}`;

    if (!lista.length) {
      grade.innerHTML = `<p class="grade__vazia">Nenhuma peça com esse filtro. <button class="link" type="button" data-limpar-filtros>Limpar filtros</button></p>`;
      return;
    }

    grade.innerHTML = lista
      .map(p => {
        const cor = p.cores[0];
        const bolinhas = p.cores
          .slice(0, 5)
          .map(c => `<span class="bolinha" style="--cor:${c.hex}"></span>`)
          .join('');
        return `
        <article class="card${p.esgotado ? ' card--esgotado' : ''}">
          <div class="card__imagem" style="--tom:${fundoDaCor(cor.hex)}">
            ${etiquetas(p)}
            ${imagem(p, cor)}
          </div>
          <div class="card__info">
            <h3 class="card__nome"><button type="button" data-abrir="${p.id}">${esc(p.nome)}</button></h3>
            ${blocoPreco(p)}
            <p class="card__parcelas">${textoParcelas(p.preco)}</p>
            <p class="card__cores" title="${esc(p.cores.map(c => c.nome).join(', '))}">
              ${bolinhas}<span class="sr">${p.cores.length} cores</span>
            </p>
          </div>
        </article>`;
      })
      .join('');
  }

  function aplicarFiltros() {
    $$('[data-categoria]').forEach(b => b.setAttribute('aria-pressed', b.dataset.categoria === estado.categoria));
    $('[data-filtro-tamanho]').value = estado.tamanho;
    $('[data-ordem]').value = estado.ordem;
    desenharGrade();
  }

  function irParaCategoria(id) {
    estado.categoria = id;
    aplicarFiltros();
    $('#loja').scrollIntoView({ behavior: 'smooth' });
  }

  // ---------- Janela do produto ----------

  function abrir(id) {
    const p = buscarProduto(id);
    if (!p) return;
    const escolha = { cor: p.cores[0], tamanho: p.tamanhos.length === 1 ? p.tamanhos[0] : '', qtd: 1 };

    const cores = p.cores
      .map(
        (c, i) => `
        <label class="amostra" title="${esc(c.nome)}">
          <input type="radio" name="cor" value="${i}" ${i === 0 ? 'checked' : ''}>
          <span class="amostra__cor" style="--cor:${c.hex}"></span>
          <span class="sr">${esc(c.nome)}</span>
        </label>`
      )
      .join('');

    const tamanhos = TODOS_TAMANHOS.map(t => {
      const tem = p.tamanhos.includes(t);
      return `
        <label class="tamanho">
          <input type="radio" name="tamanho" value="${t}" ${tem ? '' : 'disabled'} ${escolha.tamanho === t ? 'checked' : ''}>
          <span>${t}</span>
        </label>`;
    }).join('');

    const duvida = linkWhatsApp(`Olá! Tenho uma dúvida sobre o produto *${p.nome}*.`);

    modal.innerHTML = `
      <button class="fechar" type="button" data-fechar aria-label="Fechar">${ICONES.fechar}</button>
      <div class="produto">
        <div class="produto__imagem" data-produto-imagem style="--tom:${fundoDaCor(escolha.cor.hex)}">
          ${etiquetas(p)}
          ${imagem(p, escolha.cor, 'eager')}
        </div>
        <form class="produto__info" data-produto-form novalidate>
          <p class="produto__categoria">${esc(CATEGORIAS.find(c => c.id === p.categoria)?.nome || '')}</p>
          <h2 class="produto__nome" id="produto-titulo">${esc(p.nome)}</h2>
          ${blocoPreco(p)}
          <p class="produto__parcelas">${textoParcelas(p.preco)}</p>
          <p class="produto__descricao">${esc(p.descricao)}</p>

          <fieldset class="campo-opcoes">
            <legend>Cor: <strong data-nome-cor>${esc(escolha.cor.nome)}</strong></legend>
            <div class="amostras">${cores}</div>
          </fieldset>

          <fieldset class="campo-opcoes">
            <legend>Tamanho <a class="link" href="#medidas" data-fechar>Guia de medidas</a></legend>
            <div class="tamanhos">${tamanhos}</div>
            <p class="erro" data-erro-tamanho hidden>Escolha um tamanho.</p>
          </fieldset>

          <div class="produto__comprar">
            <div class="quantidade" aria-label="Quantidade">
              <button type="button" data-qtd="-1" aria-label="Diminuir">−</button>
              <output data-qtd-valor>1</output>
              <button type="button" data-qtd="1" aria-label="Aumentar">+</button>
            </div>
            <button class="botao botao--principal botao--largo" type="submit" ${p.esgotado ? 'disabled' : ''}>
              ${p.esgotado ? 'Esgotado' : 'Adicionar à sacola'}
            </button>
          </div>

          <a class="botao botao--contorno botao--largo" href="${duvida}" target="_blank" rel="noopener">
            ${ICONES.whatsapp} ${p.esgotado ? 'Avise-me quando chegar' : 'Tirar dúvida no WhatsApp'}
          </a>

          <ul class="produto__detalhes">${p.detalhes.map(d => `<li>${esc(d)}</li>`).join('')}</ul>
        </form>
      </div>`;
    modal.setAttribute('aria-labelledby', 'produto-titulo');

    const form = $('[data-produto-form]', modal);
    const caixaImagem = $('[data-produto-imagem]', modal);
    const erroTamanho = $('[data-erro-tamanho]', modal);

    form.addEventListener('change', e => {
      if (e.target.name === 'cor') {
        escolha.cor = p.cores[Number(e.target.value)];
        $('[data-nome-cor]', modal).textContent = escolha.cor.nome;
        caixaImagem.style.setProperty('--tom', fundoDaCor(escolha.cor.hex));
        caixaImagem.innerHTML = etiquetas(p) + imagem(p, escolha.cor, 'eager');
      }
      if (e.target.name === 'tamanho') {
        escolha.tamanho = e.target.value;
        erroTamanho.hidden = true;
      }
    });

    form.addEventListener('click', e => {
      const botao = e.target.closest('[data-qtd]');
      if (!botao) return;
      escolha.qtd = Math.min(10, Math.max(1, escolha.qtd + Number(botao.dataset.qtd)));
      $('[data-qtd-valor]', modal).textContent = escolha.qtd;
    });

    form.addEventListener('submit', e => {
      e.preventDefault();
      if (p.esgotado) return;
      if (!escolha.tamanho) {
        erroTamanho.hidden = false;
        $('input[name="tamanho"]:not(:disabled)', modal).focus();
        return;
      }
      Sacola.adicionar({ id: p.id, cor: escolha.cor.nome, tamanho: escolha.tamanho, qtd: escolha.qtd });
      modal.close();
      Sacola.abrir();
    });

    history.replaceState(null, '', `#produto/${p.id}`);
    modal.showModal();
    $('.fechar', modal).focus();
  }

  function iniciar() {
    montarCategorias();
    desenharGrade();

    document.addEventListener('click', e => {
      const abrirBotao = e.target.closest('[data-abrir]');
      if (abrirBotao) return abrir(abrirBotao.dataset.abrir);

      const categoria = e.target.closest('[data-categoria]');
      if (categoria) {
        estado.categoria = categoria.dataset.categoria;
        return aplicarFiltros();
      }

      const atalho = e.target.closest('[data-ir-categoria]');
      if (atalho) return irParaCategoria(atalho.dataset.irCategoria);

      if (e.target.closest('[data-limpar-filtros]')) {
        Object.assign(estado, { categoria: 'todas', tamanho: '' });
        aplicarFiltros();
      }
    });

    $('[data-filtro-tamanho]').addEventListener('change', e => {
      estado.tamanho = e.target.value;
      desenharGrade();
    });
    $('[data-ordem]').addEventListener('change', e => {
      estado.ordem = e.target.value;
      desenharGrade();
    });

    modal.addEventListener('click', e => {
      if (e.target === modal || e.target.closest('[data-fechar]')) modal.close();
    });
    modal.addEventListener('close', () => {
      if (location.hash.startsWith('#produto/')) history.replaceState(null, '', location.pathname + location.search);
    });

    // Link direto para um produto (ex.: compartilhado no Instagram): site/#produto/legging-essencial
    const [, idNoLink] = location.hash.match(/^#produto\/(.+)$/) || [];
    if (idNoLink) abrir(decodeURIComponent(idNoLink));
  }

  return { iniciar, abrir, imagem };
})();
