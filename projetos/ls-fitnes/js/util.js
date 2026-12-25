// Funções pequenas usadas por todo o site.

const $ = (seletor, raiz = document) => raiz.querySelector(seletor);
const $$ = (seletor, raiz = document) => [...raiz.querySelectorAll(seletor)];

const esc = (texto) =>
  String(texto).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const formatarPreco = (valor) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function textoParcelas(preco) {
  const n = Math.min(LOJA.parcelasSemJuros, Math.floor(preco / LOJA.parcelaMinima));
  return n > 1 ? `ou ${n}x de ${formatarPreco(preco / n)} sem juros` : '';
}

function linkWhatsApp(mensagem) {
  const numero = LOJA.whatsapp.replace(/\D/g, '');
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;
}

const buscarProduto = (id) => PRODUTOS.find((p) => p.id === id);
const fotosDaCor = (produto, cor) => (cor.fotos && cor.fotos.length ? cor.fotos : produto.fotos || []);

let temporizadorAviso;
function mostrarAviso(texto) {
  const aviso = $('[data-toast]');
  aviso.textContent = texto;
  aviso.classList.add('toast--visivel');
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => aviso.classList.remove('toast--visivel'), 2600);
}

const armazenamento = {
  ler(chave, padrao) {
    try {
      const valor = localStorage.getItem(chave);
      return valor === null ? padrao : JSON.parse(valor);
    } catch {
      return padrao;
    }
  },
  gravar(chave, valor) {
    try {
      localStorage.setItem(chave, JSON.stringify(valor));
    } catch {
      /* navegação privada: segue sem salvar */
    }
  },
};

// Texto sem acentos e em minúsculas, para a busca achar "calca" em "Calça".
const normalizar = (texto) =>
  String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

// Contador de visitas (GoatCounter). Só conta se LOJA.goatcounter estiver preenchido.
// Cada evento aparece no painel do GoatCounter com o nome dado aqui (ex.: "produto/legging-essencial").
function registrar(evento, titulo = evento) {
  try {
    window.goatcounter?.count?.({ path: evento, title: titulo, event: true });
  } catch {
    /* contador fora do ar: o site segue normalmente */
  }
}
