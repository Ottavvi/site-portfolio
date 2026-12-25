// Vitrine: categorias, busca, filtros, favoritos, grade de produtos e a janela de cada produto.

const Catalogo = (() => {
  const estado = { categoria: 'todas', tamanho: '', cor: '', busca: '', ordem: 'relevancia' };
  const grade = $('[data-grade]');
  const contagem = $('[data-contagem]');
  const modal = $('[data-produto-modal]');

  // ---------- Favoritos (salvos no navegador e, com conta, na conta da cliente) ----------

  const CHAVE_FAVORITOS = 'favoritos-v1';
  let favoritos = new Set(armazenamento.ler(CHAVE_FAVORITOS, []));
  const ehFavorito = (id) => favoritos.has(id);
  const aoMudarFav = [];

  // Troca a lista inteira (quando a conta da cliente traz os favoritos dela).
  function definirFavoritos(lista) {
    favoritos = new Set(lista);
    armazenamento.gravar(CHAVE_FAVORITOS, [...favoritos]);
    $$('[data-favorito]').forEach((b) => marcarFavorito(b, b.dataset.favorito));
    atualizarChipFavoritos();
    if (estado.categoria === 'favoritos') desenharGrade();
  }

  function alternarFavorito(id) {
    if (favoritos.has(id)) favoritos.delete(id);
    else {
      favoritos.add(id);
      registrar(`favorito/${id}`, `Favoritou ${buscarProduto(id)?.nome || id}`);
    }
    armazenamento.gravar(CHAVE_FAVORITOS, [...favoritos]);
    aoMudarFav.forEach((f) => f([...favoritos]));
    $$(`[data-favorito="${CSS.escape(id)}"]`).forEach((b) => marcarFavorito(b, id));
    atualizarChipFavoritos();
    if (estado.categoria === 'favoritos') desenharGrade();
    mostrarAviso(favoritos.has(id) ? 'Salvo nos favoritos.' : 'Removido dos favoritos.');
  }

  function marcarFavorito(botao, id) {
    const salvo = ehFavorito(id);
    botao.setAttribute('aria-pressed', salvo);
    botao.setAttribute('aria-label', salvo ? 'Tirar dos favoritos' : 'Salvar nos favoritos');
  }

  const botaoFavorito = (id, classe = 'favorito') =>
    `<button class="${classe}" type="button" data-favorito="${esc(id)}" aria-pressed="${ehFavorito(id)}" aria-label="${
      ehFavorito(id) ? 'Tirar dos favoritos' : 'Salvar nos favoritos'
    }">${ICONES.coracao}</button>`;

  function atualizarChipFavoritos() {
    const chip = $('[data-categoria="favoritos"]');
    if (!chip) return;
    const validos = PRODUTOS.filter((p) => favoritos.has(p.id)).length;
    chip.querySelector('span').textContent = validos ? `(${validos})` : '';
  }

  // ---------- Imagens ----------

  function imagem(produto, cor, carregamento = 'lazy', indice = 0) {
    const fotos = fotosDaCor(produto, cor);
    if (fotos.length) {
      const foto = fotos[Math.min(indice, fotos.length - 1)];
      return `<img ${atributosFoto(foto, carregamento === 'eager' ? 'g' : 'p')} alt="${esc(`${produto.nome} ${cor.nome}`)}" loading="${carregamento}">`;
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

  const nomesDasCores = () =>
    [...new Set(PRODUTOS.flatMap((p) => p.cores.map((c) => c.nome)))].sort((a, b) => a.localeCompare(b, 'pt-BR'));

  const hexDaCor = (nome) => PRODUTOS.flatMap((p) => p.cores).find((c) => c.nome === nome)?.hex || '';

  function montarCategorias() {
    $('[data-categorias]').innerHTML = CATEGORIAS.map(
      (cat) => `
      <li>
        <button class="categoria" type="button" data-ir-categoria="${cat.id}">
          <span class="categoria__imagem">${ilustracao(cat.tipo, cat.cor)}</span>
          <span class="categoria__nome">${esc(cat.nome)}</span>
        </button>
      </li>`
    ).join('');

    $('[data-filtro-categorias]').innerHTML =
      [{ id: 'todas', nome: 'Tudo' }, ...CATEGORIAS]
        .map(
          (cat) =>
            `<button class="chip" type="button" data-categoria="${cat.id}" aria-pressed="${cat.id === estado.categoria}">${esc(cat.nome)}</button>`
        )
        .join('') +
      `<button class="chip chip--favoritos" type="button" data-categoria="favoritos" aria-pressed="false">${ICONES.coracao} Favoritos <span></span></button>`;
    atualizarChipFavoritos();

    $('[data-filtro-tamanho]').innerHTML =
      '<option value="">Todos</option>' + TODOS_TAMANHOS.map((t) => `<option>${t}</option>`).join('');

    $('[data-filtro-cor]').innerHTML =
      '<option value="">Todas</option>' +
      nomesDasCores()
        .map((nome) => `<option value="${esc(nome)}" data-hex="${esc(hexDaCor(nome))}">${esc(nome)}</option>`)
        .join('');
  }

  // A busca procura no nome, na categoria, na descrição, nos detalhes e nas cores.
  function textoDoProduto(p) {
    const categoria = CATEGORIAS.find((c) => c.id === p.categoria)?.nome || '';
    return normalizar([p.nome, categoria, p.descricao, ...(p.detalhes || []), ...p.cores.map((c) => c.nome)].join(' '));
  }

  function filtrados() {
    const palavras = normalizar(estado.busca).split(/\s+/).filter(Boolean);
    const lista = PRODUTOS.filter(
      (p) =>
        (estado.categoria === 'todas' ||
          (estado.categoria === 'favoritos' ? favoritos.has(p.id) : p.categoria === estado.categoria)) &&
        (!estado.tamanho || p.tamanhos.includes(estado.tamanho)) &&
        (!estado.cor || p.cores.some((c) => c.nome === estado.cor)) &&
        (!palavras.length || palavras.every((w) => textoDoProduto(p).includes(w)))
    );
    const disponivel = (p) => (p.esgotado ? 1 : 0);
    const ordens = {
      relevancia: (a, b) => disponivel(a) - disponivel(b),
      novidades: (a, b) => disponivel(a) - disponivel(b) || Number(b.novo) - Number(a.novo),
      menor: (a, b) => a.preco - b.preco,
      maior: (a, b) => b.preco - a.preco,
    };
    return lista.sort(ordens[estado.ordem]);
  }

  const temFiltro = () => estado.categoria !== 'todas' || estado.tamanho || estado.cor || estado.busca;

  function card(p) {
    // Com filtro de cor, o card já mostra a peça na cor procurada.
    const cor = p.cores.find((c) => c.nome === estado.cor) || p.cores[0];
    const fotos = fotosDaCor(p, cor);
    const segunda = fotos.length > 1 ? `<img class="card__foto2" ${atributosFoto(fotos[1])} alt="" loading="lazy">` : '';
    const bolinhas = p.cores
      .slice(0, 5)
      .map((c) => `<span class="bolinha" style="--cor:${c.hex}"></span>`)
      .join('');
    return `
      <article class="card${p.esgotado ? ' card--esgotado' : ''}">
        <div class="card__imagem">
          ${etiquetas(p)}
          ${imagem(p, cor)}
          ${segunda}
          <span class="card__acao" aria-hidden="true">${p.esgotado ? 'Ver detalhes' : 'Escolher cor e tamanho'}</span>
        </div>
        ${botaoFavorito(p.id)}
        <div class="card__info">
          <h3 class="card__nome"><button type="button" data-abrir="${p.id}" data-cor-inicial="${esc(cor.nome)}">${esc(p.nome)}</button></h3>
          ${blocoPreco(p)}
          <p class="card__parcelas">${textoParcelas(p.preco)}</p>
          <p class="card__cores" title="${esc(p.cores.map((c) => c.nome).join(', '))}">
            ${bolinhas}<span class="sr">${p.cores.length} cores</span>
          </p>
        </div>
      </article>`;
  }

  function desenharGrade() {
    const lista = filtrados();
    contagem.textContent = `${lista.length} ${lista.length === 1 ? 'produto' : 'produtos'}`;
    $('[data-limpar-filtros-topo]').hidden = !temFiltro();

    if (!lista.length) {
      const vazio =
        estado.categoria === 'favoritos' && !favoritos.size
          ? 'Você ainda não salvou nenhuma peça. Toque no ♡ de uma peça para guardar aqui.'
          : 'Nenhuma peça encontrada.';
      grade.innerHTML = `<p class="grade__vazia">${vazio} <button class="link" type="button" data-limpar-filtros>Limpar filtros</button></p>`;
      return;
    }
    grade.innerHTML = lista.map(card).join('');
  }

  function aplicarFiltros() {
    $$('[data-categoria]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.categoria === estado.categoria));
    $('[data-filtro-tamanho]').value = estado.tamanho;
    $('[data-filtro-cor]').value = estado.cor;
    $('[data-ordem]').value = estado.ordem;
    $('[data-busca]').value = estado.busca;
    if (typeof Seletor !== 'undefined') Seletor.atualizar();
    desenharGrade();
  }

  function limparFiltros() {
    Object.assign(estado, { categoria: 'todas', tamanho: '', cor: '', busca: '' });
    aplicarFiltros();
  }

  function irParaCategoria(id) {
    estado.categoria = id;
    aplicarFiltros();
    $('#loja').scrollIntoView({ behavior: 'smooth' });
  }

  // ---------- Complete o look ----------

  // Sem indicação no cadastro (campo "combina"), sugere peças de categorias que formam conjunto.
  const COMBINACOES = {
    leggings: ['tops', 'blusas'],
    tops: ['leggings', 'shorts'],
    shorts: ['tops'],
    conjuntos: ['blusas'],
    macaquinhos: ['blusas'],
    blusas: ['leggings', 'tops'],
  };

  function sugestoes(p) {
    const escolhidas = (p.combina || []).map(buscarProduto).filter((x) => x && x.id !== p.id);
    const categorias = COMBINACOES[p.categoria] || [];
    const automaticas = PRODUTOS.filter(
      (x) => x.id !== p.id && !x.esgotado && categorias.includes(x.categoria) && !escolhidas.includes(x)
    ).sort((a, b) => categorias.indexOf(a.categoria) - categorias.indexOf(b.categoria) || Number(b.novo) - Number(a.novo));
    return [...escolhidas, ...automaticas].slice(0, 3);
  }

  function blocoLook(p) {
    const lista = sugestoes(p);
    if (!lista.length) return '';
    return `
      <section class="look" aria-label="Complete o look">
        <h3 class="look__titulo">Complete o <em>look</em></h3>
        <ul class="look__lista">
          ${lista
            .map(
              (x) => `
            <li>
              <button class="look__item" type="button" data-abrir="${x.id}">
                <span class="look__imagem">${imagem(x, x.cores[0])}</span>
                <span class="look__nome">${esc(x.nome)}</span>
                <span class="look__preco">${formatarPreco(x.preco)}</span>
              </button>
            </li>`
            )
            .join('')}
        </ul>
      </section>`;
  }

  // ---------- Janela do produto ----------

  function galeria(p, cor, indice) {
    const fotos = fotosDaCor(p, cor);
    const miniaturas =
      fotos.length > 1
        ? `<div class="miniaturas" role="group" aria-label="Fotos">
            ${fotos
              .map(
                (f, i) =>
                  `<button class="miniatura" type="button" data-foto="${i}" aria-pressed="${i === indice}" aria-label="Foto ${i + 1} de ${fotos.length}"><img ${atributosFoto(f)} alt=""></button>`
              )
              .join('')}
          </div>`
        : '';
    const zoom = fotos.length ? ' produto__imagem--foto' : '';
    return `
      <div class="produto__imagem${zoom}" data-produto-imagem ${fotos.length ? 'title="Toque para ampliar"' : ''}>
        ${etiquetas(p)}
        ${imagem(p, cor, 'eager', indice)}
      </div>
      ${miniaturas}`;
  }

  function abrir(id, corInicial) {
    const p = buscarProduto(id);
    if (!p) return;
    const corDoCard = p.cores.find((c) => c.nome === corInicial);
    const escolha = { cor: corDoCard || p.cores[0], foto: 0, tamanho: p.tamanhos.length === 1 ? p.tamanhos[0] : '', qtd: 1 };

    const cores = p.cores
      .map(
        (c, i) => `
        <label class="amostra" title="${esc(c.nome)}">
          <input type="radio" name="cor" value="${i}" ${c === escolha.cor ? 'checked' : ''}>
          <span class="amostra__cor" style="--cor:${c.hex}"></span>
          <span class="sr">${esc(c.nome)}</span>
        </label>`
      )
      .join('');

    // Tamanhos da cor escolhida: os que acabaram no estoque continuam clicáveis, para pedir aviso.
    const tamanhos = () =>
      TODOS_TAMANHOS.map((t) => {
        const tem = p.tamanhos.includes(t);
        const acabou = tem && !Vitrine.temEstoque(p, escolha.cor.nome, t);
        return `
        <label class="tamanho${acabou ? ' tamanho--esgotado' : ''}" ${acabou ? 'title="Esgotado nesta cor"' : ''}>
          <input type="radio" name="tamanho" value="${t}" ${tem ? '' : 'disabled'} ${escolha.tamanho === t ? 'checked' : ''}>
          <span>${t}</span>
        </label>`;
      }).join('');
    const esgotadoAgora = () => p.esgotado || (escolha.tamanho && !Vitrine.temEstoque(p, escolha.cor.nome, escolha.tamanho));

    const duvida = linkWhatsApp(`Olá! Tenho uma dúvida sobre o produto *${p.nome}*.`);

    modal.innerHTML = `
      <button class="fechar" type="button" data-fechar aria-label="Fechar">${ICONES.fechar}</button>
      <div class="produto">
        <div class="produto__galeria" data-galeria>${galeria(p, escolha.cor, 0)}</div>
        <form class="produto__info" data-produto-form novalidate>
          <p class="produto__categoria">${esc(CATEGORIAS.find((c) => c.id === p.categoria)?.nome || '')}</p>
          <div class="produto__titulo">
            <h2 class="produto__nome" id="produto-titulo">${esc(p.nome)}</h2>
            ${botaoFavorito(p.id, 'favorito favorito--grande')}
          </div>
          ${blocoPreco(p)}
          <p class="produto__parcelas">${textoParcelas(p.preco)}</p>
          <p class="produto__descricao">${esc(p.descricao)}</p>

          <fieldset class="campo-opcoes">
            <legend>Cor: <strong data-nome-cor>${esc(escolha.cor.nome)}</strong></legend>
            <div class="amostras">${cores}</div>
          </fieldset>

          <fieldset class="campo-opcoes">
            <legend>Tamanho <a class="link" href="#medidas" data-fechar>Guia de medidas</a></legend>
            <div class="tamanhos" data-tamanhos>${tamanhos()}</div>
            <p class="produto__aviso-tamanho" data-aviso-tamanho hidden>Esgotado nesta cor e tamanho.</p>
            <p class="erro" data-erro-tamanho hidden>Escolha um tamanho.</p>
          </fieldset>

          <div class="produto__comprar">
            <div class="quantidade" aria-label="Quantidade">
              <button type="button" data-qtd="-1" aria-label="Diminuir">−</button>
              <output data-qtd-valor>1</output>
              <button type="button" data-qtd="1" aria-label="Aumentar">+</button>
            </div>
            <button class="botao botao--principal botao--largo" type="submit" data-botao-comprar></button>
          </div>

          <div class="me-avise" data-me-avise hidden>
            <p><strong>Me avise quando chegar</strong><br><span data-me-avise-peca></span></p>
            <div class="campo-dupla">
              <label class="campo"><span>Seu nome</span><input name="aviso-nome" autocomplete="name"></label>
              <label class="campo"><span>WhatsApp com DDD</span><input name="aviso-telefone" inputmode="tel" autocomplete="tel" placeholder="(11) 99999-8888"></label>
            </div>
            <button class="botao botao--principal botao--largo" type="button" data-enviar-aviso>Quero ser avisada</button>
            <p class="me-avise__ok" data-me-avise-ok hidden>Pronto! Avisamos você pelo WhatsApp quando chegar.</p>
          </div>

          <a class="botao botao--contorno botao--largo" href="${duvida}" target="_blank" rel="noopener" data-registrar="whatsapp/duvida" data-duvida>
            ${ICONES.whatsapp} Tirar dúvida no WhatsApp
          </a>

          <ul class="produto__detalhes">${(p.detalhes || []).map((d) => `<li>${esc(d)}</li>`).join('')}</ul>
          ${blocoLook(p)}
        </form>
      </div>`;
    modal.setAttribute('aria-labelledby', 'produto-titulo');

    const form = $('[data-produto-form]', modal);
    const caixaGaleria = $('[data-galeria]', modal);
    const erroTamanho = $('[data-erro-tamanho]', modal);
    const redesenharGaleria = () => (caixaGaleria.innerHTML = galeria(p, escolha.cor, escolha.foto));
    const botaoComprar = $('[data-botao-comprar]', modal);
    const caixaAviso = $('[data-me-avise]', modal);
    const salvo = armazenamento.ler('cliente-v1', {});
    if (salvo.nome) form.elements['aviso-nome'].value = salvo.nome;
    if (salvo.telefone) form.elements['aviso-telefone'].value = salvo.telefone;

    // Botão principal: comprar, ou pedir aviso quando a cor/tamanho acabou.
    function atualizarCompra() {
      const acabou = esgotadoAgora();
      $('[data-aviso-tamanho]', modal).hidden = !(acabou && !p.esgotado);
      if (!acabou) {
        botaoComprar.textContent = 'Adicionar à sacola';
        botaoComprar.dataset.modo = 'comprar';
        caixaAviso.hidden = true;
        return;
      }
      botaoComprar.textContent = Vitrine.ativa ? 'Me avise quando chegar' : 'Esgotado';
      botaoComprar.dataset.modo = 'avisar';
      botaoComprar.disabled = !Vitrine.ativa && p.esgotado;
      $('[data-me-avise-peca]', modal).textContent = [p.nome, escolha.cor.nome, escolha.tamanho && `tam. ${escolha.tamanho}`].filter(Boolean).join(' · ');
      $('[data-me-avise-ok]', modal).hidden = true;
      if (!Vitrine.ativa) {
        // Sem a ligação com o painel: o aviso vai pelo WhatsApp.
        const link = $('[data-duvida]', modal);
        link.href = linkWhatsApp(`Olá! Quero ser avisada quando chegar *${p.nome}*, ${escolha.cor.nome}${escolha.tamanho ? `, tam. ${escolha.tamanho}` : ''}.`);
        link.innerHTML = `${ICONES.whatsapp} Avise-me quando chegar`;
      }
    }
    atualizarCompra();

    form.addEventListener('change', (e) => {
      if (e.target.name === 'cor') {
        escolha.cor = p.cores[Number(e.target.value)];
        escolha.foto = 0;
        $('[data-nome-cor]', modal).textContent = escolha.cor.nome;
        redesenharGaleria();
        $('[data-tamanhos]', modal).innerHTML = tamanhos();
        atualizarCompra();
      }
      if (e.target.name === 'tamanho') {
        escolha.tamanho = e.target.value;
        erroTamanho.hidden = true;
        atualizarCompra();
      }
    });

    form.addEventListener('click', async (e) => {
      if (e.target.closest('[data-enviar-aviso]')) {
        const nome = form.elements['aviso-nome'].value.trim();
        const telefone = form.elements['aviso-telefone'].value.trim();
        if (!nome || telefone.replace(/\D/g, '').length < 10) return mostrarAviso('Informe seu nome e o WhatsApp com DDD.');
        const botao = e.target.closest('[data-enviar-aviso]');
        botao.disabled = true;
        const ok = await Vitrine.enviarAviso({
          produto: p.id, nomeProduto: p.nome, cor: escolha.cor.nome, tamanho: escolha.tamanho || '',
          nome: nome.slice(0, 80), telefone: telefone.slice(0, 30), criado: new Date().toISOString(),
        }).catch(() => false);
        botao.disabled = false;
        if (!ok) return mostrarAviso('Não conseguimos registrar agora. Tente de novo ou chame no WhatsApp.');
        armazenamento.gravar('cliente-v1', { ...armazenamento.ler('cliente-v1', {}), nome, telefone });
        const pedido = $('[data-sacola-form]');
        if (pedido && !pedido.elements.nome.value) pedido.elements.nome.value = nome;
        if (pedido && !pedido.elements.telefone.value) pedido.elements.telefone.value = telefone;
        $('[data-me-avise-ok]', modal).hidden = false;
        registrar(`aviso/${p.id}`, `Pediu aviso: ${p.nome}`);
        return;
      }
      const botao = e.target.closest('[data-qtd]');
      if (!botao) return;
      escolha.qtd = Math.min(10, Math.max(1, escolha.qtd + Number(botao.dataset.qtd)));
      $('[data-qtd-valor]', modal).textContent = escolha.qtd;
    });

    // Miniaturas e zoom: um toque amplia no ponto tocado; mover o dedo ou o mouse passeia pela foto.
    caixaGaleria.addEventListener('click', (e) => {
      const mini = e.target.closest('[data-foto]');
      if (mini) {
        escolha.foto = Number(mini.dataset.foto);
        return redesenharGaleria();
      }
      const caixa = e.target.closest('.produto__imagem--foto');
      if (!caixa || e.target.closest('.etiquetas')) return;
      posicionarZoom(caixa, e);
      caixa.classList.toggle('produto__imagem--zoom');
    });
    caixaGaleria.addEventListener('pointermove', (e) => {
      const caixa = e.target.closest('.produto__imagem--zoom');
      if (caixa) posicionarZoom(caixa, e);
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (botaoComprar.dataset.modo === 'avisar') {
        caixaAviso.hidden = false;
        (form.elements['aviso-nome'].value ? form.elements['aviso-telefone'] : form.elements['aviso-nome']).focus();
        return;
      }
      if (!escolha.tamanho) {
        erroTamanho.hidden = false;
        $('input[name="tamanho"]:not(:disabled)', modal).focus();
        return;
      }
      Sacola.adicionar({ id: p.id, cor: escolha.cor.nome, tamanho: escolha.tamanho, qtd: escolha.qtd });
      registrar(`sacola/${p.id}`, `Adicionou à sacola: ${p.nome}`);
      modal.close();
      Sacola.abrir();
    });

    history.replaceState(null, '', `#produto/${p.id}`);
    registrar(`produto/${p.id}`, `Abriu ${p.nome}`);
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
    $('.fechar', modal).focus();
  }

  function posicionarZoom(caixa, e) {
    const r = caixa.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 100;
    const y = ((e.clientY - r.top) / r.height) * 100;
    caixa.style.setProperty('--zx', `${Math.max(0, Math.min(100, x))}%`);
    caixa.style.setProperty('--zy', `${Math.max(0, Math.min(100, y))}%`);
  }

  function iniciar() {
    montarCategorias();
    desenharGrade();

    document.addEventListener('click', (e) => {
      const fav = e.target.closest('[data-favorito]');
      if (fav) return alternarFavorito(fav.dataset.favorito);

      const abrirBotao = e.target.closest('[data-abrir]');
      if (abrirBotao) return abrir(abrirBotao.dataset.abrir, abrirBotao.dataset.corInicial);

      const categoria = e.target.closest('[data-categoria]');
      if (categoria) {
        estado.categoria = categoria.dataset.categoria;
        return aplicarFiltros();
      }

      const atalho = e.target.closest('[data-ir-categoria]');
      if (atalho) return irParaCategoria(atalho.dataset.irCategoria);

      if (e.target.closest('[data-limpar-filtros], [data-limpar-filtros-topo]')) limparFiltros();
    });

    let espera;
    $('[data-busca]').addEventListener('input', (e) => {
      clearTimeout(espera);
      espera = setTimeout(() => {
        estado.busca = e.target.value;
        desenharGrade();
      }, 150);
    });
    $('[data-busca-form]').addEventListener('submit', (e) => {
      e.preventDefault();
      estado.busca = $('[data-busca]').value;
      desenharGrade();
      if (estado.busca) registrar(`busca/${normalizar(estado.busca)}`, `Buscou "${estado.busca}"`);
      grade.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    $('[data-filtro-tamanho]').addEventListener('change', (e) => {
      estado.tamanho = e.target.value;
      desenharGrade();
    });
    $('[data-filtro-cor]').addEventListener('change', (e) => {
      estado.cor = e.target.value;
      desenharGrade();
    });
    $('[data-ordem]').addEventListener('change', (e) => {
      estado.ordem = e.target.value;
      desenharGrade();
    });

    modal.addEventListener('click', (e) => {
      if (e.target === modal || e.target.closest('[data-fechar]')) modal.close();
    });
    modal.addEventListener('close', () => {
      if (location.hash.startsWith('#produto/')) history.replaceState(null, '', location.pathname + location.search);
    });

    // Link direto para um produto (ex.: compartilhado no Instagram): site/#produto/legging-essencial
    const [, idNoLink] = location.hash.match(/^#produto\/(.+)$/) || [];
    if (idNoLink) abrir(decodeURIComponent(idNoLink));
  }

  return {
    iniciar,
    abrir,
    imagem,
    favoritos: () => [...favoritos],
    definirFavoritos,
    aoMudarFavoritos: (f) => aoMudarFav.push(f),
  };
})();
