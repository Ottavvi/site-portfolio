// Liga tudo: preenche os dados da loja, menu do celular e inicia vitrine e sacola.

function preencherDadosDaLoja() {
  document.title = `${LOJA.nome} · ${LOJA.slogan}`;
  $$('[data-nome-loja]').forEach((el) => (el.textContent = LOJA.nome));
  $$('[data-ano]').forEach((el) => (el.textContent = new Date().getFullYear()));

  $$('[data-whats]').forEach((el) => {
    el.href = linkWhatsApp(`Olá! Vim pelo site da ${LOJA.nome}.`);
    el.target = '_blank';
    el.rel = 'noopener';
  });

  const links = {
    instagram: LOJA.instagram,
    email: LOJA.email && `mailto:${LOJA.email}`,
  };
  for (const [tipo, url] of Object.entries(links)) {
    $$(`[data-link="${tipo}"]`).forEach((el) => {
      if (!url) return el.remove();
      el.querySelector('a').href = url;
    });
  }
  $$('[data-cidade]').forEach((el) => (LOJA.cidade ? (el.textContent = LOJA.cidade) : el.remove()));

  $('[data-pagamentos-texto]').textContent = LOJA.formasPagamento.join(', ').replace(/, ([^,]*)$/, ' e $1');
}

function desenharIlustracoesFixas() {
  $$('[data-ilustracao]').forEach((el) => {
    el.innerHTML = ilustracao(el.dataset.ilustracao, el.dataset.cor);
  });
  $$('[data-icone]').forEach((el) => (el.innerHTML = ICONES[el.dataset.icone] || ''));
}

function menuCelular() {
  const botao = $('[data-menu-botao]');
  const menu = $('[data-menu]');
  const alternar = (abrir) => {
    botao.setAttribute('aria-expanded', abrir);
    menu.classList.toggle('nav--aberta', abrir);
    botao.innerHTML = abrir ? ICONES.fechar : ICONES.menu;
  };
  botao.addEventListener('click', () => alternar(botao.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', (e) => e.target.closest('a') && alternar(false));
}

// Fecha qualquer janela antes de seguir um link interno (ex.: "Ver a coleção" na sacola vazia).
document.addEventListener('click', (e) => {
  const link = e.target.closest('dialog a[href^="#"]');
  if (link) link.closest('dialog').close();
});

desenharIlustracoesFixas();
preencherDadosDaLoja();
menuCelular();
// Os produtos podem vir de uma planilha do Google: a vitrine e a sacola esperam a planilha carregar.
// O estoque do painel (disponível/esgotado, cupons e frete) chega junto.
Promise.allSettled([Planilha.carregar(), Vitrine.carregar()]).then(() => {
  Vitrine.aplicar();
  Catalogo.iniciar();
  Seletor.iniciar();
  Sacola.iniciar();
  Conta.iniciar();
  Paginas.iniciar();
  Efeitos.iniciar();
});
