// Seletor: troca a lista nativa de um <select> por um menu com o visual do site.
// O <select> continua sendo a fonte da verdade (valor, opções e evento change);
// o menu só o espelha. Opções com data-hex ganham uma bolinha da cor.
const Seletor = (() => {
  const SETA =
    '<svg class="seletor__seta" width="12" height="8" viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const CHECK =
    '<svg class="seletor__check" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2.5 7.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const escapar = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const todos = [];
  let aberto = null;

  function aprimorar(select) {
    const caixa = select.closest('.select');
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'seletor__botao';
    botao.setAttribute('aria-haspopup', 'listbox');
    botao.setAttribute('aria-expanded', 'false');
    const rotulo = caixa.querySelector('span')?.textContent || '';
    botao.innerHTML = `<span class="seletor__valor"></span>${SETA}`;
    const menu = document.createElement('div');
    menu.className = 'seletor__menu';
    menu.setAttribute('role', 'listbox');
    menu.setAttribute('aria-label', rotulo);
    menu.hidden = true;
    select.classList.add('seletor__nativo');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');
    caixa.classList.add('seletor');
    caixa.append(botao, menu);
    const item = { select, caixa, botao, menu };
    todos.push(item);
    mostrarValor(item);

    // Quem muda o <select> por código (filtros restaurados, opções refeitas) é espelhado.
    new MutationObserver(() => mostrarValor(item)).observe(select, { childList: true });
    select.addEventListener('change', () => mostrarValor(item));

    botao.addEventListener('click', (e) => {
      e.preventDefault();
      aberto === item ? fechar() : abrir(item);
    });
    botao.addEventListener('keydown', (e) => {
      if (['ArrowDown', 'ArrowUp'].includes(e.key) && aberto !== item) {
        e.preventDefault();
        abrir(item);
      }
    });
    menu.addEventListener('click', (e) => {
      const op = e.target.closest('[data-valor]');
      if (op) escolher(item, op.dataset.valor);
    });
    menu.addEventListener('keydown', (e) => teclado(item, e));
  }

  function mostrarValor(item) {
    const op = item.select.selectedOptions[0];
    item.botao.querySelector('.seletor__valor').textContent = op ? op.textContent : '';
  }

  function abrir(item) {
    fechar();
    const atual = item.select.value;
    item.menu.innerHTML = [...item.select.options]
      .map((o) => {
        const hex = o.dataset.hex;
        const sel = o.value === atual;
        return `<button type="button" role="option" class="seletor__opcao" data-valor="${escapar(o.value)}" aria-selected="${sel}" tabindex="-1">${
          hex ? `<span class="seletor__cor" style="--cor:${escapar(hex)}"></span>` : ''
        }<span>${escapar(o.textContent)}</span>${CHECK}</button>`;
      })
      .join('');
    item.menu.hidden = false;
    // Abre para cima quando não cabe embaixo.
    item.caixa.classList.remove('seletor--acima');
    const r = item.menu.getBoundingClientRect();
    if (r.bottom > innerHeight - 8 && r.top - item.caixa.offsetHeight - r.height > 8) item.caixa.classList.add('seletor--acima');
    item.botao.setAttribute('aria-expanded', 'true');
    item.caixa.classList.add('seletor--aberto');
    aberto = item;
    const foco = item.menu.querySelector('[aria-selected="true"]') || item.menu.firstElementChild;
    foco?.focus({ preventScroll: true });
    foco?.scrollIntoView({ block: 'nearest' });
  }

  function fechar(devolverFoco) {
    if (!aberto) return;
    const item = aberto;
    aberto = null;
    item.menu.hidden = true;
    item.botao.setAttribute('aria-expanded', 'false');
    item.caixa.classList.remove('seletor--aberto');
    if (devolverFoco) item.botao.focus();
  }

  function escolher(item, valor) {
    fechar(true);
    if (item.select.value === valor) return;
    item.select.value = valor;
    item.select.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function teclado(item, e) {
    const ops = [...item.menu.querySelectorAll('.seletor__opcao')];
    const i = ops.indexOf(document.activeElement);
    const ir = (n) => {
      e.preventDefault();
      ops[Math.max(0, Math.min(ops.length - 1, n))]?.focus();
    };
    if (e.key === 'ArrowDown') ir(i + 1);
    else if (e.key === 'ArrowUp') ir(i - 1);
    else if (e.key === 'Home') ir(0);
    else if (e.key === 'End') ir(ops.length - 1);
    else if (e.key === 'Escape') {
      e.preventDefault();
      fechar(true);
    } else if (e.key === 'Tab') fechar();
    else if (e.key.length === 1) {
      // Digitar uma letra pula para a opção que começa com ela.
      const letra = e.key.toLowerCase();
      const alvo = ops.slice(i + 1).concat(ops.slice(0, i + 1)).find((o) => o.textContent.trim().toLowerCase().startsWith(letra));
      alvo?.focus();
    }
  }

  document.addEventListener('pointerdown', (e) => {
    if (aberto && !aberto.caixa.contains(e.target)) fechar();
  });
  addEventListener('resize', () => fechar());

  const iniciar = (seletor = '.select select') => document.querySelectorAll(seletor).forEach(aprimorar);

  // Para quem muda select.value por código (isso não dispara change).
  const atualizar = () => todos.forEach(mostrarValor);

  return { iniciar, fechar, atualizar };
})();
