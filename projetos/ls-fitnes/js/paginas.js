// Seções de conteúdo: Sobre a marca, Avaliações, Trocas e envio, e o contador de visitas.

const Paginas = (() => {
  function sobre() {
    const s = LOJA.sobre || {};
    $('[data-sobre-titulo]').textContent = s.titulo || '';
    $('[data-sobre-texto]').innerHTML = (s.texto || []).map((t) => `<p>${esc(t)}</p>`).join('');
    const foto = $('[data-sobre-foto]');
    if (s.foto) {
      foto.innerHTML = `<img src="${esc(s.foto)}" alt="" loading="lazy">`;
      foto.classList.add('sobre__imagem--foto');
    } else {
      // Sem foto: um arranjo das peças nas cores da marca.
      foto.innerHTML = [
        ['legging', '#2f4a3a'],
        ['top', '#c6a35a'],
        ['shorts', '#7a5236'],
      ]
        .map(([tipo, cor]) => `<span class="sobre__peca">${ilustracao(tipo, cor)}</span>`)
        .join('');
    }
  }

  function estrelas(nota) {
    const n = Math.max(1, Math.min(5, Math.round(nota || 5)));
    return `<span class="estrelas" aria-label="${n} de 5 estrelas">${Array.from(
      { length: 5 },
      (_, i) => `<span class="${i < n ? 'cheia' : ''}">${ICONES.estrela}</span>`
    ).join('')}</span>`;
  }

  function avaliacoes() {
    const lista = (typeof AVALIACOES !== 'undefined' ? AVALIACOES : []).filter((a) => a && a.texto && a.nome);
    const secao = $('[data-avaliacoes]');
    if (!lista.length) return secao.remove();
    secao.hidden = false;
    const media = lista.reduce((s, a) => s + (Number(a.nota) || 5), 0) / lista.length;
    $('[data-avaliacoes-media]').textContent = `${media.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} de 5 · ${
      lista.length
    } ${lista.length === 1 ? 'avaliação' : 'avaliações'}`;
    $('[data-avaliacoes-lista]').innerHTML = lista
      .map((a) => {
        const produto = a.produto && buscarProduto(a.produto);
        return `
        <li class="avaliacao">
          ${a.foto ? `<img class="avaliacao__foto" src="${esc(a.foto)}" alt="Foto enviada por ${esc(a.nome)}" loading="lazy">` : ''}
          ${estrelas(a.nota)}
          <blockquote>${esc(a.texto)}</blockquote>
          <p class="avaliacao__autora"><strong>${esc(a.nome)}</strong>${a.cidade ? ` · ${esc(a.cidade)}` : ''}</p>
          ${produto ? `<button class="link" type="button" data-abrir="${esc(produto.id)}">Comprou: ${esc(produto.nome)}</button>` : ''}
        </li>`;
      })
      .join('');
  }

  function trocasEEnvio() {
    $('[data-postagem]').textContent = LOJA.postagem || 'logo depois da confirmação do pagamento';
    const dias = Number(LOJA.prazoTrocaDias) || 7;
    $('[data-prazo-troca]').textContent = `${dias} dias`;
    const gratis = $('[data-frete-gratis-texto]');
    if (LOJA.freteGratisAcima) gratis.textContent = `Frete grátis em compras acima de ${formatarPreco(LOJA.freteGratisAcima)}.`;
    else gratis.remove();
    const retirada = $('[data-retirada-texto]');
    if (LOJA.retirada) retirada.textContent = 'Prefere buscar? Escolha "Retirar na loja" ao finalizar e combine o horário pelo WhatsApp.';
    else retirada.remove();
  }

  // GoatCounter: conta visitas sem cookies. Os eventos (produto aberto, sacola, pedido) vêm de registrar().
  function contador() {
    const codigo = String(LOJA.goatcounter || '').trim();
    if (!codigo || location.protocol === 'file:') return;
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://gc.zgo.at/count.js';
    script.dataset.goatcounter = `https://${encodeURIComponent(codigo)}.goatcounter.com/count`;
    document.head.append(script);

    document.addEventListener('click', (e) => {
      const alvo = e.target.closest('[data-whats], [data-registrar]');
      if (alvo) registrar(alvo.dataset.registrar || 'whatsapp/contato', 'Clicou no WhatsApp');
    });
  }

  // Destaque da estação: uma peça grande, com troca de cor ali mesmo.
  function destaque() {
    const secao = $('[data-destaque]');
    const p = LOJA.destaque && buscarProduto(LOJA.destaque);
    if (!p) return secao.remove();
    let cor = p.cores[0];
    const desenhar = () => {
      $('[data-destaque-imagem]').innerHTML = Catalogo.imagem(p, cor, 'lazy');
      $$('[data-destaque-cor]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.destaqueCor === cor.nome));
      $('[data-destaque-selo]').textContent = cor.nome;
    };
    $('[data-destaque-nome]').textContent = p.nome;
    $('[data-destaque-descricao]').textContent = p.descricao;
    const antigo = p.precoAntigo ? `<s class="preco__antigo">${formatarPreco(p.precoAntigo)}</s>` : '';
    const parcelas = textoParcelas(p.preco);
    $('[data-destaque-preco]').innerHTML = `<p class="preco">${antigo}<span class="preco__atual">${formatarPreco(p.preco)}</span></p>${
      parcelas ? `<p class="destaque__parcelas">${parcelas}</p>` : ''
    }`;
    $('[data-destaque-cores]').innerHTML = p.cores
      .map(
        (c) =>
          `<button class="destaque__cor" type="button" data-destaque-cor="${esc(c.nome)}" style="--cor:${c.hex}" aria-label="${esc(c.nome)}" title="${esc(c.nome)}"></button>`
      )
      .join('');
    $('[data-destaque-cores]').addEventListener('click', (e) => {
      const b = e.target.closest('[data-destaque-cor]');
      if (!b) return;
      cor = p.cores.find((c) => c.nome === b.dataset.destaqueCor);
      desenhar();
    });
    const abrir = $('[data-destaque-abrir]');
    if (p.esgotado) abrir.firstChild.textContent = 'Ver detalhes ';
    abrir.addEventListener('click', () => Catalogo.abrir(p.id, cor.nome));
    desenhar();
  }

  function iniciar() {
    destaque();
    sobre();
    avaliacoes();
    trocasEEnvio();
    contador();
  }

  return { iniciar };
})();
