// Efeitos de rolagem: elementos que surgem ao entrar na tela, topo que encolhe, barra de progresso,
// leve profundidade na capa, faixa de palavras que corre com a rolagem e botão de voltar ao topo.
// Quem pede "menos movimento" no aparelho vê tudo parado e já visível.

const Efeitos = (() => {
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Elementos que surgem ao entrar na tela. Itens de uma mesma lista entram um após o outro.
  const SELETORES = [
    '.titulo-secao',
    '.secao .sobretitulo',
    '.categorias > li',
    '.vantagens li',
    '.destaque__arte',
    '.destaque__texto > *',
    '.sobre__imagem',
    '.sobre__texto > *',
    '.avaliacao',
    '.passos li',
    '.politicas article',
    '.medidas > *',
    '.perguntas details',
    '.rodape__grade > *',
  ];

  let observador;

  function preparar(raiz = document) {
    const itens = raiz === document ? $$(SELETORES.join(',')) : [];
    if (raiz !== document) itens.push(...$$('.card', raiz));
    for (const el of itens) {
      if (el.classList.contains('revelar')) continue;
      const irmaos = [...el.parentElement.children].filter((x) => x.matches(SELETORES.join(',') + ',.card'));
      el.style.setProperty('--atraso', `${Math.min(irmaos.indexOf(el), 6) * 70}ms`);
      el.classList.add('revelar');
      observador.observe(el);
    }
  }

  function revelacoes() {
    observador = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          if (!e.isIntersecting) continue;
          e.target.classList.add('visivel');
          observador.unobserve(e.target);
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );
    preparar();
    // Os cards são redesenhados a cada filtro: os novos também entram suavemente.
    const grade = $('[data-grade]');
    new MutationObserver(() => preparar(grade)).observe(grade, { childList: true });
    preparar(grade);
  }

  function rolagem() {
    const raiz = document.documentElement;
    const barra = $('[data-progresso]');
    const voltar = $('[data-voltar-topo]');
    const hero = $('.hero');
    const faixa = $('[data-faixa-rolante]');
    let pedido = false;

    const atualizar = () => {
      pedido = false;
      const y = scrollY;
      const altura = raiz.scrollHeight - innerHeight;
      barra.style.transform = `scaleX(${altura > 0 ? y / altura : 0})`;
      raiz.classList.toggle('rolou', y > 24);
      voltar.classList.toggle('voltar-topo--visivel', y > innerHeight * 1.2);
      if (calmo) return;
      // Capa: as peças sobem em velocidades diferentes, dando profundidade.
      if (y < hero.offsetHeight + 200) hero.style.setProperty('--rolagem', y);
      // Faixa de palavras: anda para o lado conforme a página rola.
      const caixa = faixa.parentElement.getBoundingClientRect();
      if (caixa.bottom > 0 && caixa.top < innerHeight) faixa.parentElement.style.setProperty('--desvio', `${(innerHeight - caixa.top) * -0.35}px`);
    };
    addEventListener(
      'scroll',
      () => {
        if (!pedido) {
          pedido = true;
          requestAnimationFrame(atualizar);
        }
      },
      { passive: true }
    );
    addEventListener('resize', atualizar, { passive: true });
    atualizar();

    voltar.addEventListener('click', (e) => {
      e.preventDefault();
      scrollTo({ top: 0, behavior: calmo ? 'auto' : 'smooth' });
    });
  }

  function iniciar() {
    if (!calmo && 'IntersectionObserver' in window) {
      document.documentElement.classList.add('com-efeitos');
      revelacoes();
    }
    rolagem();
  }

  return { iniciar };
})();
