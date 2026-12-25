// Área da cliente: conta com e-mail e senha (Firebase Auth pela API REST, sem biblioteca).
// Com a conta, os dados da sacola já vêm preenchidos, os favoritos valem em qualquer aparelho,
// e ela acompanha os pedidos e o saldo de cashback. Sem a nuvem ligada, o botão nem aparece.

const Conta = (() => {
  const CHAVE = 'conta-v1';
  const CAMPOS = ['nome', 'telefone', 'cep', 'rua', 'numero', 'complemento', 'bairro', 'cidade'];
  // Tamanho máximo de cada campo (o mesmo das regras do banco).
  const LIMITE = { nome: 80, telefone: 30, cep: 12, rua: 120, numero: 20, complemento: 80, bairro: 80, cidade: 80 };
  const painel = $('[data-conta]');
  const corpo = $('[data-conta-corpo]');
  const chave = () => Vitrine.chave;

  let sessao = armazenamento.ler(CHAVE, null); // { uid, email, idToken, refreshToken, expira }
  let dados = null; // documento contas/{uid}
  let pedidos = null; // lista de "Meus pedidos" (null = ainda não carregou)
  let modo = 'entrar'; // entrar | criar | esqueci
  let aviso = '';
  const ouvintes = [];

  const logada = () => !!sessao?.uid;
  const avisar = () => ouvintes.forEach((f) => f(dados));

  // ---------- Login (Identity Toolkit) ----------

  const ERROS = {
    EMAIL_EXISTS: 'Já existe uma conta com esse e-mail. Toque em "Entrar".',
    EMAIL_NOT_FOUND: 'E-mail ou senha incorretos.',
    INVALID_PASSWORD: 'E-mail ou senha incorretos.',
    INVALID_LOGIN_CREDENTIALS: 'E-mail ou senha incorretos.',
    INVALID_EMAIL: 'E-mail inválido.',
    USER_DISABLED: 'Esta conta foi desativada. Fale com a loja.',
    TOO_MANY_ATTEMPTS_TRY_LATER: 'Muitas tentativas. Espere alguns minutos.',
    OPERATION_NOT_ALLOWED: 'O login por e-mail ainda não está ativo. Fale com a loja.',
    WEAK_PASSWORD: 'A senha precisa ter pelo menos 6 caracteres.',
    TOKEN_EXPIRED: 'Sua sessão expirou. Entre de novo.',
    INVALID_REFRESH_TOKEN: 'Sua sessão expirou. Entre de novo.',
    USER_NOT_FOUND: 'Sua sessão expirou. Entre de novo.',
  };
  const traduzir = (codigo) => ERROS[String(codigo).split(/[ :]/)[0]] || 'Não foi possível agora. Confira a internet e tente de novo.';

  async function auth(acao, corpoReq) {
    const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:${acao}?key=${chave()}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpoReq),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Error(traduzir(j.error?.message));
    return j;
  }

  function guardar(j) {
    sessao = {
      uid: j.localId || j.user_id,
      email: j.email ?? sessao?.email ?? '',
      idToken: j.idToken || j.id_token,
      refreshToken: j.refreshToken || j.refresh_token,
      expira: Date.now() + (Number(j.expiresIn || j.expires_in) || 3600) * 1000 - 60000,
    };
    armazenamento.gravar(CHAVE, sessao);
  }

  // Token válido para o banco; renova sozinho quando passa de uma hora.
  async function token() {
    if (!logada()) throw Error('Entre na sua conta.');
    if (Date.now() < sessao.expira) return sessao.idToken;
    const r = await fetch(`https://securetoken.googleapis.com/v1/token?key=${chave()}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(sessao.refreshToken)}`,
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = traduzir(j.error?.message);
      if (r.status === 400 || r.status === 403) sair(msg);
      throw Error(msg);
    }
    guardar(j);
    return sessao.idToken;
  }

  // ---------- Banco (Firestore REST, com o login da cliente) ----------

  const caminho = (resto = '') => `${Vitrine.base()}/contas/${sessao.uid}${resto}`;
  const nomeDoc = (resto) => `projects/${Vitrine.projeto}/databases/(default)/documents/${resto}`;
  const campos = (obj) => Vitrine.para(obj).mapValue.fields;
  const objeto = (doc) => Vitrine.de({ mapValue: { fields: doc.fields || {} } });

  async function banco(url, opcoes = {}) {
    const r = await fetch(url, {
      ...opcoes,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await token()}`, ...(opcoes.headers || {}) },
    });
    if (r.status === 404) return null;
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Error(j.error?.status === 'PERMISSION_DENIED' ? 'Sem permissão para isso.' : 'Não foi possível falar com a loja agora.');
    return j;
  }

  async function carregarDados() {
    const doc = await banco(`${caminho()}?key=${chave()}`);
    dados = doc ? objeto(doc) : {};
    dados.favoritos ||= [];
    return dados;
  }

  // Grava só os campos dados; o cashback (que é do painel) fica como está.
  async function salvar(parcial) {
    const limpo = { ...parcial, atualizado: new Date().toISOString() };
    if (!logada()) return;
    const mascara = Object.keys(limpo)
      .map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`)
      .join('&');
    await banco(`${caminho()}?key=${chave()}&${mascara}`, { method: 'PATCH', body: JSON.stringify({ fields: campos(limpo) }) });
    dados = { ...(dados || {}), ...limpo };
    avisar();
  }

  async function carregarPedidos() {
    const j = await banco(`${caminho('/pedidos')}?key=${chave()}&pageSize=100`);
    pedidos = (j?.documents || [])
      .map((d) => ({ ...objeto(d), id: d.name.split('/').pop() }))
      .sort((a, b) => (a.criado < b.criado ? 1 : -1));
    return pedidos;
  }

  // Pedido de quem está na conta: a loja recebe o pedido e a cliente ganha a cópia em "Meus pedidos",
  // as duas gravações juntas (a regra confere que a cópia tem o mesmo id do pedido da loja).
  const novoId = () => Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) => 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'[b % 62]).join('');

  async function enviarPedido(pedido) {
    const id = novoId();
    const loja = { ...pedido, uid: sessao.uid };
    const copia = { status: 'recebido' };
    for (const k of ['itens', 'subtotal', 'desconto', 'cupom', 'frete', 'freteTexto', 'total', 'entrega', 'pagamento', 'criado']) copia[k] = pedido[k];
    const r = await fetch(`${Vitrine.base()}:commit?key=${chave()}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await token()}` },
      body: JSON.stringify({
        writes: [
          { update: { name: nomeDoc(`pedidosSite/${id}`), fields: campos(loja) }, currentDocument: { exists: false } },
          { update: { name: nomeDoc(`contas/${sessao.uid}/pedidos/${id}`), fields: campos(copia) }, currentDocument: { exists: false } },
        ],
      }),
      keepalive: true, // continua mesmo abrindo o WhatsApp em seguida
    });
    if (!r.ok) throw Error('pedido não registrado');
    if (pedidos) pedidos.unshift({ ...copia, id });
    return id;
  }

  // ---------- Entrar, criar, sair ----------

  // Favoritos: junta os deste aparelho com os da conta e grava na conta se apareceu algum novo.
  function juntarFavoritos() {
    const daConta = dados.favoritos || [];
    const juntos = [...new Set([...daConta, ...Catalogo.favoritos()])].slice(0, 200);
    Catalogo.definirFavoritos(juntos);
    return juntos.length !== daConta.length ? { favoritos: juntos } : {};
  }

  async function depoisDeEntrar(nome) {
    await carregarDados();
    // Primeira vez: o que já estava salvo neste aparelho vira o cadastro da conta.
    const origem = { ...armazenamento.ler('cliente-v1', {}), ...(nome ? { nome } : {}) };
    const novo = juntarFavoritos();
    for (const k of CAMPOS) if (!dados[k] && origem[k]) novo[k] = String(origem[k]).slice(0, LIMITE[k]);
    if (!dados.email && sessao.email) novo.email = sessao.email.slice(0, 120);
    if (Object.keys(novo).length) await salvar(novo).catch(() => {});
    if (nome) Sacola.preencher({ nome }, true); // o nome digitado ao criar a conta vale na sacola
    avisar();
  }

  async function entrar(email, senha) {
    guardar(await auth('signInWithPassword', { email, password: senha, returnSecureToken: true }));
    await depoisDeEntrar();
  }

  async function criar(nome, email, senha) {
    guardar(await auth('signUp', { email, password: senha, returnSecureToken: true }));
    await depoisDeEntrar(nome);
  }

  async function recuperar(email) {
    await auth('sendOobCode', { requestType: 'PASSWORD_RESET', email });
  }

  function sair(motivo = '') {
    sessao = null;
    dados = null;
    pedidos = null;
    try {
      localStorage.removeItem(CHAVE);
    } catch {
      /* sem armazenamento */
    }
    modo = 'entrar';
    aviso = motivo;
    avisar();
    if (painel.open) desenhar();
  }

  // ---------- Tela ----------

  const STATUS = { recebido: 'Recebido', confirmado: 'Confirmado', cancelado: 'Cancelado' };
  const dataBR = (iso) => (iso ? new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }) : '');
  const diaBR = (dia) => (dia ? dia.split('-').reverse().join('/') : '');
  const hojeLocal = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const saldo = () => {
    const c = dados?.cashback;
    return c && c.valor > 0 && (!c.vence || c.vence >= hojeLocal()) ? c : null;
  };

  function telaEntrar() {
    const titulo = { entrar: 'Entrar na sua conta', criar: 'Criar minha conta', esqueci: 'Nova senha' }[modo];
    return `
      <div class="conta__boas-vindas">
        <h3>${titulo}</h3>
        <p>${
          modo === 'esqueci'
            ? 'Digite o e-mail da conta. Enviamos um link para você criar uma senha nova.'
            : 'Com a conta, seus dados já vêm preenchidos na sacola, os favoritos ficam salvos em qualquer aparelho e você acompanha seus pedidos e o cashback.'
        }</p>
      </div>
      ${aviso ? `<p class="conta__aviso">${esc(aviso)}</p>` : ''}
      <form class="pedido conta__form" data-conta-form="${modo}">
        ${modo === 'criar' ? '<label class="campo"><span>Seu nome</span><input name="nome" autocomplete="name" required maxlength="80" /></label>' : ''}
        <label class="campo"><span>E-mail</span><input name="email" type="email" autocomplete="email" required maxlength="120" /></label>
        ${
          modo === 'esqueci'
            ? ''
            : `<label class="campo"><span>Senha${modo === 'criar' ? ' <small>(mínimo 6 caracteres)</small>' : ''}</span><input name="senha" type="password" minlength="6" required autocomplete="${
                modo === 'criar' ? 'new-password' : 'current-password'
              }" /></label>`
        }
        <p class="conta__erro" data-conta-erro hidden></p>
        <button class="botao botao--principal botao--largo" type="submit">${{ entrar: 'Entrar', criar: 'Criar conta', esqueci: 'Enviar o link' }[modo]}</button>
      </form>
      <div class="conta__links">
        ${modo !== 'entrar' ? '<button class="link" type="button" data-conta-modo="entrar">Já tenho conta</button>' : '<button class="link" type="button" data-conta-modo="criar">Criar uma conta</button>'}
        ${modo === 'entrar' ? '<button class="link" type="button" data-conta-modo="esqueci">Esqueci a senha</button>' : ''}
      </div>`;
  }

  function listaPedidos() {
    if (pedidos === null) return '<p class="conta__vazio">Carregando seus pedidos…</p>';
    if (!pedidos.length) return '<p class="conta__vazio">Você ainda não fez pedidos com a conta. Eles aparecem aqui assim que você enviar a sacola.</p>';
    return `<ul class="conta__pedidos">${pedidos
      .map(
        (p) => `
        <li class="conta__pedido">
          <div class="conta__pedido-topo">
            <span>${esc(dataBR(p.criado))}${p.venda ? ` · venda nº ${esc(p.venda)}` : ''}</span>
            <span class="conta__status" data-status="${esc(p.status || 'recebido')}">${esc(STATUS[p.status] || 'Recebido')}</span>
          </div>
          <p class="conta__pedido-itens">${esc((p.itens || []).map((i) => `${i.qtd}x ${i.nome} (${i.cor}, ${i.tamanho})`).join(' · '))}</p>
          <p class="conta__pedido-total"><span>${p.entrega === 'retirada' ? 'Retirada na loja' : 'Envio'}${p.pagamento ? ` · ${esc(p.pagamento)}` : ''}</span><strong>${formatarPreco(Number(p.total) || 0)}${
            p.entrega === 'envio' && p.frete == null ? ' + frete' : ''
          }</strong></p>
        </li>`
      )
      .join('')}</ul>`;
  }

  function telaConta() {
    const d = dados || {};
    const cb = saldo();
    const nFav = PRODUTOS.filter((p) => Catalogo.favoritos().includes(p.id)).length;
    const valor = (k) => esc(d[k] || '');
    return `
      <div class="conta__boas-vindas">
        <h3>Olá${d.nome ? `, ${esc(d.nome.split(' ')[0])}` : ''}!</h3>
        <p>${esc(sessao.email || '')}</p>
      </div>
      ${aviso ? `<p class="conta__aviso">${esc(aviso)}</p>` : ''}
      <div class="conta__cartoes">
        <div class="conta__cartao">
          <span>Cashback</span>
          <strong>${cb ? formatarPreco(cb.valor) : formatarPreco(0)}</strong>
          <small>${cb ? `Use até ${esc(diaBR(cb.vence))} na próxima compra.` : 'O saldo aparece aqui depois das compras.'}</small>
        </div>
        <button class="conta__cartao conta__cartao--botao" type="button" data-conta-favoritos>
          <span>Favoritos</span>
          <strong>${nFav}</strong>
          <small>${nFav ? 'Ver as peças salvas' : 'Toque no coração das peças'}</small>
        </button>
      </div>

      <section class="conta__secao">
        <h3>Meus pedidos</h3>
        ${listaPedidos()}
        ${cb ? '<p class="conta__nota">Para usar o cashback, avise a loja na conversa do pedido.</p>' : ''}
      </section>

      <section class="conta__secao">
        <h3>Meus dados</h3>
        <form class="pedido conta__form" data-conta-form="dados">
          <label class="campo"><span>Nome</span><input name="nome" autocomplete="name" maxlength="80" value="${valor('nome')}" /></label>
          <label class="campo"><span>WhatsApp com DDD</span><input name="telefone" type="tel" inputmode="tel" autocomplete="tel" maxlength="30" placeholder="(11) 99999-8888" value="${valor('telefone')}" /></label>
          <label class="campo campo--cep"><span>CEP</span><input name="cep" inputmode="numeric" autocomplete="postal-code" maxlength="9" placeholder="00000-000" value="${valor('cep')}" /></label>
          <label class="campo"><span>Rua</span><input name="rua" autocomplete="address-line1" maxlength="120" value="${valor('rua')}" /></label>
          <div class="campo-dupla">
            <label class="campo"><span>Número</span><input name="numero" maxlength="20" value="${valor('numero')}" /></label>
            <label class="campo"><span>Complemento</span><input name="complemento" maxlength="80" value="${valor('complemento')}" /></label>
          </div>
          <div class="campo-dupla">
            <label class="campo"><span>Bairro</span><input name="bairro" maxlength="80" value="${valor('bairro')}" /></label>
            <label class="campo"><span>Cidade e UF</span><input name="cidade" maxlength="80" value="${valor('cidade')}" /></label>
          </div>
          <p class="conta__nota">O cashback da loja chega pela conta com o mesmo WhatsApp do seu cadastro na loja.</p>
          <p class="conta__erro" data-conta-erro hidden></p>
          <button class="botao botao--contorno botao--largo" type="submit">Salvar meus dados</button>
        </form>
      </section>

      <button class="link conta__sair" type="button" data-conta-sair>Sair da conta</button>`;
  }

  function desenhar() {
    $('[data-conta-titulo]').textContent = logada() ? 'Minha conta' : 'Conta';
    corpo.innerHTML = logada() ? telaConta() : telaEntrar();
  }

  function marcarBotao() {
    const b = $('[data-conta-abrir]');
    b.classList.toggle('topo__conta--logada', logada());
    b.setAttribute('aria-label', logada() ? 'Minha conta' : 'Entrar na conta');
  }

  async function abrir() {
    aviso = '';
    desenhar();
    if (!painel.open) painel.showModal();
    if (!logada()) return;
    try {
      await Promise.all([carregarDados(), carregarPedidos()]);
    } catch (e) {
      aviso = e.message;
    }
    if (painel.open && logada()) desenhar();
  }

  function mostrarErro(form, texto) {
    const erro = $('[data-conta-erro]', form);
    erro.textContent = texto;
    erro.hidden = false;
  }

  async function enviarForm(form) {
    const c = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim()]));
    const botao = $('[type=submit]', form);
    botao.disabled = true;
    try {
      const tipo = form.dataset.contaForm;
      if (tipo === 'entrar') await entrar(c.email, c.senha);
      else if (tipo === 'criar') await criar(c.nome, c.email, c.senha);
      else if (tipo === 'esqueci') {
        await recuperar(c.email);
        modo = 'entrar';
        aviso = 'Pronto! Abra o e-mail que enviamos para criar a senha nova.';
        return desenhar();
      } else {
        const novo = {};
        for (const k of CAMPOS) novo[k] = (c[k] || '').slice(0, LIMITE[k]);
        await salvar(novo);
        Sacola.preencher(novo, true);
        mostrarAviso('Dados salvos.');
        botao.disabled = false;
        return;
      }
      aviso = '';
      mostrarAviso(tipo === 'criar' ? 'Conta criada!' : 'Você entrou na sua conta.');
      pedidos = null;
      desenhar();
      carregarPedidos()
        .catch(() => (pedidos = []))
        .then(() => painel.open && logada() && desenhar());
    } catch (e) {
      mostrarErro(form, e.message);
      botao.disabled = false;
    }
  }

  // Favoritos: cada mudança vai para a conta (agrupadas, para não gravar a cada toque).
  let esperaFav;
  function favoritosMudaram(lista) {
    if (!logada()) return;
    clearTimeout(esperaFav);
    esperaFav = setTimeout(() => salvar({ favoritos: lista.slice(0, 200) }).catch(() => {}), 800);
  }

  function iniciar() {
    const botao = $('[data-conta-abrir]');
    if (!Vitrine.ativa) {
      botao.remove();
      painel.remove();
      return;
    }
    botao.hidden = false;
    marcarBotao();
    ouvintes.push(marcarBotao, (d) => Sacola.preencher(d));
    Catalogo.aoMudarFavoritos(favoritosMudaram);
    botao.addEventListener('click', abrir);

    painel.addEventListener('click', (e) => {
      if (e.target === painel || e.target.closest('[data-fechar-conta]')) return painel.close();
      const m = e.target.closest('[data-conta-modo]');
      if (m) {
        modo = m.dataset.contaModo;
        aviso = '';
        desenhar();
        return $('input', corpo)?.focus();
      }
      if (e.target.closest('[data-conta-sair]')) return sair();
      if (e.target.closest('[data-conta-favoritos]')) {
        painel.close();
        $('[data-categoria="favoritos"]')?.click();
        $('#loja').scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
    painel.addEventListener('submit', (e) => {
      e.preventDefault();
      if (e.target.reportValidity()) enviarForm(e.target);
    });
    // CEP no cadastro: formata enquanto digita.
    painel.addEventListener('input', (e) => {
      if (e.target.name !== 'cep' || e.target.form?.dataset.contaForm !== 'dados') return;
      const n = e.target.value.replace(/\D/g, '').slice(0, 8);
      e.target.value = n.length > 5 ? `${n.slice(0, 5)}-${n.slice(5)}` : n;
    });

    // Já estava na conta neste aparelho: busca os dados para a sacola e os favoritos.
    if (logada())
      carregarDados()
        .then(() => {
          const novo = juntarFavoritos();
          if (novo.favoritos) salvar(novo).catch(() => {});
          avisar();
        })
        .catch(() => {});
  }

  return {
    iniciar,
    abrir,
    enviarPedido,
    salvar,
    get logada() {
      return logada();
    },
    get dados() {
      return dados;
    },
    aoMudar: (f) => ouvintes.push(f),
    CAMPOS,
    LIMITE,
  };
})();
