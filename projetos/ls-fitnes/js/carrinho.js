// Sacola de compras. Fica salva no navegador da cliente e vira uma mensagem de WhatsApp.

const Sacola = (() => {
  const CHAVE = 'sacola-v1';
  const painel = $('[data-sacola]');
  const lista = $('[data-sacola-itens]');
  const resumo = $('[data-sacola-resumo]');
  const form = $('[data-sacola-form]');

  // Guarda só id, cor, tamanho e quantidade; o preço sempre vem do catálogo atual.
  // É lido em iniciar(), depois que os produtos (do arquivo ou da planilha) estão carregados.
  let itens = [];

  const linhas = () => itens.map((item) => ({ item, produto: buscarProduto(item.id) }));
  const subtotal = () => linhas().reduce((soma, { item, produto }) => soma + produto.preco * item.qtd, 0);
  const totalPecas = () => itens.reduce((soma, i) => soma + i.qtd, 0);

  // Cupom aplicado (o código; o desconto é recalculado a cada mudança da sacola).
  let codigoCupom = armazenamento.ler('cupom-v1', '');
  const cupomAtual = () => (codigoCupom && Vitrine.carregou ? Vitrine.cupom(codigoCupom, subtotal()) : null);
  const desconto = () => {
    const c = cupomAtual();
    return c && !c.erro ? c.desconto : 0;
  };
  // Frete pela cidade do endereço (null quando não há tabela ou ainda não tem CEP).
  function freteAtual() {
    if (form.elements.entrega.value === 'retirada') return { valor: 0, texto: 'Retirada na loja' };
    return Vitrine.frete(form.elements.cidade.value, subtotal() - desconto());
  }
  function totais() {
    const sub = subtotal();
    const desc = desconto();
    const fr = freteAtual();
    return { sub, desc, fr, total: Math.round((sub - desc + (fr?.valor || 0)) * 100) / 100 };
  }

  function adicionar(novo) {
    const igual = itens.find((i) => i.id === novo.id && i.cor === novo.cor && i.tamanho === novo.tamanho);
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
    const meta = Vitrine.gratisAcima();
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
        const cor = produto.cores.find((c) => c.nome === item.cor) || produto.cores[0];
        return `
        <li class="item">
          <div class="item__imagem">${Catalogo.imagem(produto, cor)}</div>
          <div class="item__info">
            <p class="item__nome">${esc(produto.nome)}</p>
            <p class="item__variacao">${esc(item.cor)} · Tam. ${esc(item.tamanho)}</p>
            ${Vitrine.temEstoque(produto, item.cor, item.tamanho) ? '' : '<p class="item__esgotado">Esgotou nesta cor e tamanho. A loja confirma na conversa.</p>'}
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

    const { sub, desc, fr, total } = totais();
    const cup = cupomAtual();
    resumo.hidden = false;
    resumo.innerHTML = `
      ${barraFrete(sub - desc)}
      <p class="resumo__linha"><span>Subtotal</span><span>${formatarPreco(sub)}</span></p>
      ${desc ? `<p class="resumo__linha resumo__desconto"><span>Cupom ${esc(cup.codigo)}</span><span>− ${formatarPreco(desc)}</span></p>` : ''}
      ${fr ? `<p class="resumo__linha"><span>${fr.texto === 'Retirada na loja' ? 'Retirada' : 'Frete'}${fr.prazo ? ` <small>(${esc(fr.prazo)})</small>` : ''}</span><span>${esc(fr.valor == null ? 'a combinar' : fr.valor === 0 ? 'Grátis' : formatarPreco(fr.valor))}</span></p>` : ''}
      <p class="resumo__linha resumo__total"><span>Total</span><strong>${formatarPreco(total)}</strong></p>
      <p class="resumo__nota">${textoParcelas(total) || 'Pagamento combinado pelo WhatsApp.'}</p>`;
    form.hidden = false;
    $('[data-pedido-nota]').textContent =
      fr && fr.valor != null ? 'O pagamento e o envio são confirmados pela loja na conversa.' : 'O frete e o pagamento são confirmados pela loja na conversa.';
    mostrarCupom();
  }

  function mostrarCupom() {
    const caixa = $('[data-cupom]');
    caixa.hidden = !Vitrine.carregou;
    const status = $('[data-cupom-status]');
    const c = cupomAtual();
    if (!codigoCupom || !c) {
      status.textContent = '';
      status.dataset.tipo = '';
      return;
    }
    form.elements.cupom.value = codigoCupom;
    status.textContent = c.erro ? c.erro : `Cupom aplicado: ${c.texto}.`;
    status.dataset.tipo = c.erro ? 'erro' : 'ok';
  }

  function aplicarCupom() {
    const codigo = form.elements.cupom.value.trim().toUpperCase();
    codigoCupom = codigo;
    armazenamento.gravar('cupom-v1', codigo);
    if (codigo) registrar('cupom/aplicado', `Aplicou cupom ${codigo}`);
    desenhar();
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
      ...resumoMensagem(),
      '',
      `*Nome:* ${dados.nome}`,
      `*WhatsApp:* ${dados.telefone}`,
      `*Entrega:* ${dados.entrega === 'retirada' ? 'Retirar na loja' : 'Enviar para o endereço abaixo'}`,
    ];
    if (dados.entrega === 'envio') partes.push(`*Endereço:* ${enderecoCompleto(dados)}`);
    partes.push(`*Pagamento:* ${dados.pagamento}`);
    if (dados.obs) partes.push(`*Observação:* ${dados.obs}`);
    return partes.join('\n');
  }

  function resumoMensagem() {
    const { sub, desc, fr, total } = totais();
    const partes = [`*Subtotal:* ${formatarPreco(sub)}`];
    if (desc) partes.push(`*Cupom ${cupomAtual().codigo}:* − ${formatarPreco(desc)}`);
    if (fr && form.elements.entrega.value === 'envio') partes.push(`*Frete:* ${fr.valor == null ? 'a combinar' : fr.valor === 0 ? 'grátis' : formatarPreco(fr.valor)}${fr.prazo ? ` (${fr.prazo})` : ''}`);
    if (desc || fr) partes.push(`*Total:* ${formatarPreco(total)}${fr?.valor == null && form.elements.entrega.value === 'envio' ? ' + frete' : ''}`);
    return partes;
  }

  // Registra o pedido no painel da loja (além da mensagem do WhatsApp).
  // Com a cliente na conta, ele também aparece em "Meus pedidos"; se isso falhar, vai como antes.
  function enviarAoPainel(dados) {
    const { sub, desc, fr, total } = totais();
    const pedido = {
      nome: dados.nome.slice(0, 80),
      telefone: dados.telefone.slice(0, 30),
      entrega: dados.entrega === 'retirada' ? 'retirada' : 'envio',
      endereco: dados.entrega === 'envio' ? enderecoCompleto(dados).slice(0, 300) : '',
      pagamento: (dados.pagamento || '').slice(0, 60),
      obs: (dados.obs || '').slice(0, 300),
      itens: linhas()
        .slice(0, 30)
        .map(({ item, produto }) => ({ id: produto.id, nome: produto.nome, cor: item.cor, tamanho: item.tamanho, qtd: item.qtd, preco: produto.preco })),
      subtotal: sub,
      cupom: desc ? cupomAtual().codigo : '',
      desconto: desc,
      frete: fr?.valor ?? null,
      freteTexto: (fr?.valor == null ? (dados.entrega === 'envio' ? 'Frete a combinar' : '') : fr.texto).slice(0, 80),
      total,
      criado: new Date().toISOString(),
    };
    const semConta = () => Vitrine.enviarPedido(pedido).catch(() => {});
    if (typeof Conta !== 'undefined' && Conta.logada) Conta.enviarPedido(pedido).catch(semConta);
    else semConta();
  }

  const CAMPOS_ENDERECO = ['cep', 'rua', 'numero', 'complemento', 'bairro', 'cidade'];

  function enderecoCompleto(d) {
    const rua = [d.rua, d.numero].filter(Boolean).join(', ') + (d.complemento ? ` - ${d.complemento}` : '');
    return [rua, d.bairro, d.cidade, d.cep && `CEP ${d.cep}`].filter(Boolean).join(', ');
  }

  // CEP: formata enquanto digita e, com 8 números, busca rua, bairro e cidade no ViaCEP.
  function ligarCEP() {
    const campo = form.elements.cep;
    const status = $('[data-cep-status]');
    let ultimo = '';
    campo.addEventListener('input', async () => {
      const numeros = campo.value.replace(/\D/g, '').slice(0, 8);
      campo.value = numeros.length > 5 ? `${numeros.slice(0, 5)}-${numeros.slice(5)}` : numeros;
      if (numeros.length !== 8 || numeros === ultimo) return;
      ultimo = numeros;
      status.textContent = 'Buscando o endereço…';
      status.dataset.tipo = '';
      try {
        const resposta = await fetch(`https://viacep.com.br/ws/${numeros}/json/`);
        const d = await resposta.json();
        if (d.erro) throw Error('CEP não encontrado');
        if (campo.value.replace(/\D/g, '') !== numeros) return;
        form.elements.rua.value = d.logradouro || form.elements.rua.value;
        form.elements.bairro.value = d.bairro || form.elements.bairro.value;
        form.elements.cidade.value = [d.localidade, d.uf].filter(Boolean).join(' - ');
        desenhar(); // o frete muda com a cidade
        status.textContent = 'Endereço encontrado. Confira e informe o número.';
        status.dataset.tipo = 'ok';
        (d.logradouro ? form.elements.numero : form.elements.rua).focus();
      } catch {
        status.textContent = 'Não achamos esse CEP. Confira os números ou preencha o endereço à mão.';
        status.dataset.tipo = 'erro';
        ultimo = '';
      }
    });
  }

  // Preenche nome, WhatsApp e endereço (do aparelho ou da conta). Sem "trocar", só os campos vazios.
  function preencher(d, trocar = false) {
    if (!d) return;
    for (const campo of ['nome', 'telefone', ...CAMPOS_ENDERECO]) {
      const el = form.elements[campo];
      if (d[campo] && (trocar || !el.value.trim())) el.value = d[campo];
    }
    if (d.cidade) desenhar(); // o frete muda com a cidade
  }

  function montarFormulario() {
    $('[data-pagamentos]').innerHTML = [...LOJA.formasPagamento, 'A combinar']
      .map((f) => `<option>${esc(f)}</option>`)
      .join('');

    if (!LOJA.retirada) {
      $('[data-opcao-retirada]').remove();
      form.elements.entrega.value = 'envio';
    }

    preencher(armazenamento.ler('cliente-v1', {}));
    ligarCEP();

    const campoEndereco = $('[data-campo-endereco]');
    const mostrarEndereco = () => {
      const envio = form.elements.entrega.value === 'envio';
      campoEndereco.hidden = !envio;
      $$('[data-obrigatorio-envio]', campoEndereco).forEach((c) => (c.required = envio));
    };
    form.addEventListener('change', (e) => {
      mostrarEndereco();
      if (e.target.name === 'entrega' || e.target.name === 'cidade') desenhar();
    });
    mostrarEndereco();
    $('[data-aplicar-cupom]').addEventListener('click', aplicarCupom);
    form.elements.cupom.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        aplicarCupom();
      }
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const dados = Object.fromEntries(new FormData(form));
      for (const chave in dados) dados[chave] = String(dados[chave]).trim();
      const cliente = { nome: dados.nome, telefone: dados.telefone };
      for (const campo of CAMPOS_ENDERECO) cliente[campo] = dados[campo] || '';
      armazenamento.gravar('cliente-v1', cliente);
      // Na conta: guarda os dados novos para a próxima compra, em qualquer aparelho.
      if (typeof Conta !== 'undefined' && Conta.logada) {
        const mudou = Object.fromEntries(Conta.CAMPOS.filter((k) => (cliente[k] || '') !== (Conta.dados?.[k] || '')).map((k) => [k, (cliente[k] || '').slice(0, Conta.LIMITE[k])]));
        if (Object.keys(mudou).length) Conta.salvar(mudou).catch(() => {});
      }
      registrar('pedido/enviado', `Enviou pedido de ${formatarPreco(totais().total)}`);
      enviarAoPainel(dados);
      window.open(linkWhatsApp(mensagem(dados)), '_blank', 'noopener');
      mostrarAviso('Pedido pronto! É só enviar a mensagem no WhatsApp.');
    });
  }

  const abrir = () => {
    if (!painel.open) painel.showModal();
  };

  function iniciar() {
    itens = armazenamento.ler(CHAVE, []).filter((i) => i && buscarProduto(i.id) && i.qtd > 0);
    montarFormulario();
    desenhar();

    $$('[data-sacola-abrir]').forEach((b) => b.addEventListener('click', abrir));

    painel.addEventListener('click', (e) => {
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

  return { iniciar, adicionar, abrir, preencher };
})();
