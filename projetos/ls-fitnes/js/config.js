// Dados gerais da loja. Tudo aqui aparece no site automaticamente.
// Itens marcados com PROVISÓRIO ainda precisam dos dados reais.

const LOJA = {
  nome: 'LS Fitness',
  slogan: 'Moda fitness feminina',

  // Só números, com DDI 55 + DDD. Ex.: '5511999998888'.
  // Vazio: o WhatsApp abre e pergunta para quem enviar o pedido.
  whatsapp: '', // PROVISÓRIO

  instagram: '', // Ex.: 'https://instagram.com/sualoja'. Vazio esconde os botões.
  email: '', // Vazio esconde.
  cidade: '', // Ex.: 'Florianópolis - SC'. Vazio esconde.

  parcelasSemJuros: 3, // PROVISÓRIO
  parcelaMinima: 30, // valor mínimo de cada parcela, em reais
  freteGratisAcima: null, // PROVISÓRIO: desligado até definir o valor (ex.: 299). null = sem frete grátis.
  formasPagamento: ['Pix', 'Cartão de crédito', 'Cartão de débito'], // PROVISÓRIO
  retirada: true, // a cliente pode retirar na loja?

  // Trocas e envio (seção "Trocas e envio").
  postagem: 'em até 2 dias úteis depois do pagamento', // PROVISÓRIO
  prazoTrocaDias: 30, // PROVISÓRIO. Dias, a partir do recebimento, para trocar tamanho ou cor.

  // Seção "Sobre a marca". Cada item de "texto" vira um parágrafo.
  sobre: {
    titulo: 'Conforto que acompanha o seu ritmo', // PROVISÓRIO
    texto: [
      // PROVISÓRIO: troque pela história da marca, contada por você.
      'Escolhemos cada peça pensando em caimento, conforto e tecido que aguenta o treino de verdade.',
      'O atendimento é de perto, pelo WhatsApp: ajudamos a acertar o tamanho, combinar as peças e resolver qualquer troca.',
    ],
    foto: '', // Ex.: 'img/sobre.jpg'. Vazio mostra um desenho das peças.
  },

  // Peça da seção "Destaque da estação" (o id do produto). Vazio esconde a seção.
  destaque: 'conjunto-treino-total', // PROVISÓRIO

  // Planilha do Google com os produtos (veja o README). Vazio usa js/produtos.js.
  planilha: '',

  // Cópia de demonstração do portfólio: sem ligação com o banco da loja (pedidos não chegam ao painel).
  nuvem: {},

  // Contador de visitas GoatCounter (veja o README). Ex.: 'lsfitnes'. Vazio desliga.
  goatcounter: '',
};
