// Catálogo da loja. TODOS os produtos abaixo são PROVISÓRIOS (exemplos).
//
// Para adicionar um produto, copie um bloco { ... } e ajuste:
//   id          identificador único, sem espaços nem acentos (vira o link do produto)
//   categoria   um dos ids de CATEGORIAS
//   tipo        desenho usado enquanto não há fotos: legging, top, shorts, regata,
//               macaquinho, jaqueta, conjunto, conjunto-shorts
//   preco       use ponto nos centavos: 129.9
//   precoAntigo preço "de" riscado (promoção) ou null
//   novo        true mostra a etiqueta "Novo"
//   esgotado    true mostra o produto, mas não deixa comprar
//   cores       cada cor pode ter fotos próprias: { nome, hex, fotos: ['img/produtos/x.jpg'] }
//   fotos       fotos gerais do produto (usadas se a cor não tiver fotos próprias)

const CATEGORIAS = [
  { id: 'leggings', nome: 'Leggings', tipo: 'legging', cor: '#e2366f' },
  { id: 'tops', nome: 'Tops', tipo: 'top', cor: '#8f7fd6' },
  { id: 'conjuntos', nome: 'Conjuntos', tipo: 'conjunto', cor: '#1f5f6b' },
  { id: 'shorts', nome: 'Shorts', tipo: 'shorts', cor: '#c0603f' },
  { id: 'macaquinhos', nome: 'Macaquinhos', tipo: 'macaquinho', cor: '#2a2930' },
  { id: 'blusas', nome: 'Blusas e jaquetas', tipo: 'jaqueta', cor: '#5b6b3a' }
];

const COR = {
  preto: { nome: 'Preto', hex: '#232229' },
  grafite: { nome: 'Grafite', hex: '#4a4954' },
  offwhite: { nome: 'Off-white', hex: '#ece5da' },
  rosa: { nome: 'Rosa-chiclete', hex: '#e2366f' },
  quartzo: { nome: 'Rosa-quartzo', hex: '#e9b4ba' },
  vinho: { nome: 'Vinho', hex: '#6d1f3a' },
  lavanda: { nome: 'Lavanda', hex: '#a99be0' },
  petroleo: { nome: 'Azul-petróleo', hex: '#1f5f6b' },
  marinho: { nome: 'Azul-marinho', hex: '#26315c' },
  menta: { nome: 'Verde-menta', hex: '#9ed9c0' },
  oliva: { nome: 'Verde-oliva', hex: '#5b6b3a' },
  terracota: { nome: 'Terracota', hex: '#c0603f' },
  lima: { nome: 'Lima', hex: '#c9e45a' }
};

const TODOS_TAMANHOS = ['PP', 'P', 'M', 'G', 'GG'];

const PRODUTOS = [
  {
    id: 'legging-essencial',
    nome: 'Legging Essencial',
    categoria: 'leggings',
    tipo: 'legging',
    preco: 129.9,
    precoAntigo: null,
    novo: false,
    cores: [COR.preto, COR.vinho, COR.oliva, COR.marinho],
    tamanhos: ['PP', 'P', 'M', 'G', 'GG'],
    descricao: 'A legging básica que vai com tudo: cintura alta, compressão média e toque macio.',
    detalhes: ['Cintura alta com cós duplo', 'Poliamida com elastano', 'Compressão média'],
    fotos: []
  },
  {
    id: 'legging-cos-trancado',
    nome: 'Legging Cós Trançado',
    categoria: 'leggings',
    tipo: 'legging',
    preco: 149.9,
    precoAntigo: null,
    novo: true,
    cores: [COR.rosa, COR.preto, COR.lavanda],
    tamanhos: ['P', 'M', 'G', 'GG'],
    descricao: 'Cós com amarração trançada na frente, que modela a cintura sem apertar.',
    detalhes: ['Cós trançado', 'Tecido de secagem rápida', 'Compressão alta'],
    fotos: []
  },
  {
    id: 'legging-recorte-lateral',
    nome: 'Legging Recorte Lateral',
    categoria: 'leggings',
    tipo: 'legging',
    preco: 139.9,
    precoAntigo: 169.9,
    novo: false,
    cores: [COR.grafite, COR.petroleo],
    tamanhos: ['PP', 'P', 'M', 'G'],
    descricao: 'Recortes nas laterais que alongam a silhueta, com bolso para o celular.',
    detalhes: ['Bolso lateral', 'Recortes de tela respirável', 'Compressão média'],
    fotos: []
  },
  {
    id: 'top-nadador',
    nome: 'Top Nadador',
    categoria: 'tops',
    tipo: 'top',
    preco: 79.9,
    precoAntigo: null,
    novo: false,
    cores: [COR.preto, COR.rosa, COR.offwhite, COR.menta],
    tamanhos: ['PP', 'P', 'M', 'G', 'GG'],
    descricao: 'Costas nadador e bojo removível, para treinos de média intensidade.',
    detalhes: ['Bojo removível', 'Costas nadador', 'Sustentação média'],
    fotos: []
  },
  {
    id: 'top-alca-cruzada',
    nome: 'Top Alça Cruzada',
    categoria: 'tops',
    tipo: 'top',
    preco: 89.9,
    precoAntigo: null,
    novo: true,
    cores: [COR.lavanda, COR.terracota, COR.preto],
    tamanhos: ['P', 'M', 'G'],
    descricao: 'Alças finas cruzadas nas costas e faixa elástica larga na base.',
    detalhes: ['Alças cruzadas', 'Faixa larga na base', 'Sustentação média'],
    fotos: []
  },
  {
    id: 'top-longline',
    nome: 'Top Longline',
    categoria: 'tops',
    tipo: 'top',
    preco: 99.9,
    precoAntigo: 119.9,
    novo: false,
    cores: [COR.petroleo, COR.quartzo],
    tamanhos: ['PP', 'P', 'M', 'G', 'GG'],
    descricao: 'Comprimento um pouco maior, que dá mais segurança em treinos de impacto.',
    detalhes: ['Modelo longline', 'Sustentação alta', 'Bojo fixo'],
    fotos: []
  },
  {
    id: 'conjunto-treino-total',
    nome: 'Conjunto Treino Total',
    categoria: 'conjuntos',
    tipo: 'conjunto',
    preco: 199.9,
    precoAntigo: 229.8,
    novo: false,
    cores: [COR.preto, COR.rosa, COR.petroleo],
    tamanhos: ['PP', 'P', 'M', 'G', 'GG'],
    descricao: 'Top nadador + legging essencial na mesma cor, com preço especial no conjunto.',
    detalhes: ['Top + legging', 'Poliamida com elastano', 'Mesma cor nas duas peças'],
    fotos: []
  },
  {
    id: 'conjunto-shorts-top',
    nome: 'Conjunto Shorts e Top',
    categoria: 'conjuntos',
    tipo: 'conjunto-shorts',
    preco: 169.9,
    precoAntigo: null,
    novo: true,
    cores: [COR.lavanda, COR.menta, COR.terracota],
    tamanhos: ['P', 'M', 'G'],
    descricao: 'Shorts biker com top de alça cruzada, feito para os dias de calor.',
    detalhes: ['Shorts + top', 'Tecido leve', 'Secagem rápida'],
    fotos: []
  },
  {
    id: 'shorts-biker',
    nome: 'Shorts Biker',
    categoria: 'shorts',
    tipo: 'shorts',
    preco: 89.9,
    precoAntigo: null,
    novo: false,
    cores: [COR.preto, COR.grafite, COR.vinho],
    tamanhos: ['PP', 'P', 'M', 'G', 'GG'],
    descricao: 'Comprimento até o meio da coxa, cintura alta e tecido que não sobe.',
    detalhes: ['Cintura alta', 'Barra com acabamento a laser', 'Compressão média'],
    fotos: []
  },
  {
    id: 'shorts-corrida',
    nome: 'Shorts Corrida 2 em 1',
    categoria: 'shorts',
    tipo: 'shorts',
    preco: 79.9,
    precoAntigo: null,
    novo: false,
    esgotado: true,
    cores: [COR.marinho, COR.rosa],
    tamanhos: ['P', 'M', 'G'],
    descricao: 'Shorts leve por fora com bermuda de compressão por dentro.',
    detalhes: ['2 em 1', 'Bolso interno', 'Tecido leve'],
    fotos: []
  },
  {
    id: 'macaquinho-fit',
    nome: 'Macaquinho Fit',
    categoria: 'macaquinhos',
    tipo: 'macaquinho',
    preco: 179.9,
    precoAntigo: null,
    novo: true,
    cores: [COR.preto, COR.oliva, COR.quartzo],
    tamanhos: ['P', 'M', 'G', 'GG'],
    descricao: 'Peça única com bojo embutido: é vestir e ir treinar.',
    detalhes: ['Bojo embutido', 'Costas abertas', 'Compressão média'],
    fotos: []
  },
  {
    id: 'regata-dry',
    nome: 'Regata Dry',
    categoria: 'blusas',
    tipo: 'regata',
    preco: 69.9,
    precoAntigo: null,
    novo: false,
    cores: [COR.offwhite, COR.preto, COR.lima],
    tamanhos: ['PP', 'P', 'M', 'G', 'GG'],
    descricao: 'Regata solta de tecido leve, para usar por cima do top.',
    detalhes: ['Modelagem solta', 'Tecido dry fit', 'Leve e respirável'],
    fotos: []
  },
  {
    id: 'jaqueta-corta-vento',
    nome: 'Jaqueta Corta-vento',
    categoria: 'blusas',
    tipo: 'jaqueta',
    preco: 239.9,
    precoAntigo: null,
    novo: false,
    cores: [COR.oliva, COR.preto],
    tamanhos: ['P', 'M', 'G'],
    descricao: 'Leve, dobra na própria bolsa e protege do vento no treino ao ar livre.',
    detalhes: ['Repele água', 'Dobra na própria bolsa', 'Zíper frontal'],
    fotos: []
  }
];
