// Sacola de compras. Fica salva no navegador da cliente e vira uma mensagem de WhatsApp.

const Sacola = (() => {
  const CHAVE = 'sacola-v1';
  const painel = $('[data-sacola]');
  const lista = $('[data-sacola-itens]');
  const resumo = $('[data-sacola-resumo]');
  const form = $('[data-sacola-form]');

  // Guarda só id, cor, tamanho e quantidade; o preço sempre vem do catálogo atual.
  let itens = armazenamento.ler(CHAVE, []).filter(i => i && buscarProduto(i.id) && i.qtd > 0);

  const linhas = () => itens.map(item => ({ item, produto: buscarProduto(item.id) }));
  const subtotal = () => linhas().reduce((soma, { item, produto }) => soma + produto.preco * item.qtd, 0);
  const totalPecas = () => itens.reduce((soma, i) => soma + i.qtd, 0);

  function adicionar(novo) {
    const igual = itens.find(i => i.id === novo.id && i.cor === novo.cor && i.tamanho === novo.tamanho);
    if (igual) igual.qtd = Math.min(10, igual.qtd + novo.qtd);
    else itens.push(novo);
    atualizar();
    const contador = $('[data-contador]');
    contador.classList.remove('contador--pulo');
    void contador.offsetWidth;
    contador.classList.add('contador--pulo');
  }

  function atualizar() {
    armazenamento.gravar(CHAVE, itens);
    desenhar();
  }

  function barraFrete(valor) {
    const meta = LOJA.freteGratisAcima;
    if (!meta) return '';
    const falta = meta - valor;
    const progresso = Math.min(100, (valor / meta) * 100);
    const texto =
      falta > 0
        ? `Faltam <strong>${formatarPreco(falta)}</strong> para o frete grátis`
        : '<strong>Você ganhou frete grátis!</strong>';
    return `
      <div class="frete">
        <p>${texto}</p>
        <div class="frete__barra"><span style="width:${progresso}%"></span></div>
      </div>`;
  }

  function desenhar() {
    const n = totalPecas();
    $('[data-contador]').textContent = n;
    $('[data-contador]').hidden = n === 0;
    $('[data-sacola-qtd]').textContent = n ? `(${n})` : '';

    if (!itens.length) {
      lista.innerHTML = `
        <div class="sacola__vazia">
          <p>Sua sacola está vazia.</p>
          <a class="botao botao--principal" href="#loja" data-fechar-sacola>Ver a coleção</a>
        </div>`;
      resumo.hidden = true;
      form.hidden = true;
      return;
    }

    lista.innerHTML = linhas()
      .map(({ item, produto }, i) => {
        const cor = produto.cores.find(c => c.nome === item.cor) || produto.cores[0];
        return `
        <li class="item">
          <div class="item__imagem" style="--tom:${fundoDaCor(cor.hex)}">${Catalogo.imagem(produto, cor)}</div>
          <div class="item__info">
            <p class="item__nome">${esc(produto.nome)}</p>
            <p class="item__variacao">${esc(item.cor)} · Tam. ${esc(item.tamanho)}</p>
            <div class="item__linha">
              <div class="quantidade quantidade--pequena" aria-label="Quantidade de ${esc(produto.nome)}">
                <button type="button" data-alterar="${i}" data-delta="-1" aria-label="Diminuir">−</button>
                <output>${item.qtd}</output>
                <button type="button" data-alterar="${i}" data-delta="1" aria-label="Aumentar">+</button>
              </div>
              <p class="item__preco">${formatarPreco(produto.preco * item.qtd)}</p>
            </div>
          </div>
          <button class="item__remover" type="button" data-remover="${i}" aria-label="Remover ${esc(produto.nome)}">${ICONES.lixeira}</button>
        </li>`;
      })
      .join('');

    const valor = subtotal();
    resumo.hidden = false;
    resumo.innerHTML = `
      ${barraFrete(valor)}
      <p class="resumo__linha"><span>Subtotal</span><strong>${formatarPreco(valor)}</strong></p>
      <p class="resumo__nota">${textoParcelas(valor) || 'Pagamento combinado pelo WhatsApp.'}</p>`;
    form.hidden = false;
  }

  function mensagem(dados) {
    const pecas = linhas().map(
      ({ item, produto }) =>
        `• ${item.qtd}x *${produto.nome}*, ${item.cor}, tam. ${item.tamanho}: ${formatarPreco(produto.preco * item.qtd)}`
    );
    const partes = [
      `Olá! Quero fazer este pedido pelo site da ${LOJA.nome}:`,
      '',
      ...pecas,
      '',
      `*Subtotal:* ${formatarPreco(subtotal())}`,
      '',
      `*Nome:* ${dados.nome}`,
      `*Entrega:* ${dados.entrega === 'retirada' ? 'Retirar na loja' : 'Enviar para o endereço abaixo'}`
    ];
    if (dados.entrega === 'envio') partes.push(`*Endereço:* ${dados.endereco}`);
    partes.push(`*Pagamento:* ${dados.pagamento}`);
    if (dados.obs) partes.push(`*Observação:* ${dados.obs}`);
    return partes.join('\n');
  }

  function montarFormulario() {
    $('[data-pagamentos]').innerHTML = [...LOJA.formasPagamento, 'A combinar']
      .map(f => `<option>${esc(f)}</option>`)
      .join('');

    if (!LOJA.retirada) {
      $('[data-opcao-retirada]').remove();
      form.elements.entrega.value = 'envio';
    }

    const salvo = armazenamento.ler('cliente-v1', {});
    if (salvo.nome) form.elements.nome.value = salvo.nome;
    if (salvo.endereco) form.elements.endereco.value = salvo.endereco;

    const campoEndereco = $('[data-campo-endereco]');
    const mostrarEndereco = () => {
      const envio = form.elements.entrega.value === 'envio';
      campoEndereco.hidden = !envio;
      form.elements.endereco.required = envio;
    };
    form.addEventListener('change', mostrarEndereco);
    mostrarEndereco();

    form.addEventListener('submit', e => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const dados = Object.fromEntries(new FormData(form));
      for (const chave in dados) dados[chave] = String(dados[chave]).trim();
      armazenamento.gravar('cliente-v1', { nome: dados.nome, endereco: dados.endereco });
      window.open(linkWhatsApp(mensagem(dados)), '_blank', 'noopener');
      mostrarAviso('Pedido pronto! É só enviar a mensagem no WhatsApp.');
    });
  }

  const abrir = () => {
    if (!painel.open) painel.showModal();
  };

  function iniciar() {
    montarFormulario();
    desenhar();

    $$('[data-sacola-abrir]').forEach(b => b.addEventListener('click', abrir));

    painel.addEventListener('click', e => {
      if (e.target === painel || e.target.closest('[data-fechar-sacola]')) return painel.close();

      const alterar = e.target.closest('[data-alterar]');
      if (alterar) {
        const item = itens[Number(alterar.dataset.alterar)];
        item.qtd = Math.min(10, item.qtd + Number(alterar.dataset.delta));
        if (item.qtd < 1) itens.splice(itens.indexOf(item), 1);
        return atualizar();
      }

      const remover = e.target.closest('[data-remover]');
      if (remover) {
        itens.splice(Number(remover.dataset.remover), 1);
        atualizar();
      }

      if (e.target.closest('[data-esvaziar]') && confirm('Tirar todas as peças da sacola?')) {
        itens = [];
        atualizar();
      }
    });
  }

  return { iniciar, adicionar, abrir };
})();
