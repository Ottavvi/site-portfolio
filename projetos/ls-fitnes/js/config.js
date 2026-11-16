// Dados gerais da loja. Tudo aqui aparece no site automaticamente.
// Itens marcados com PROVISÓRIO ainda precisam dos dados reais.

const LOJA = {
  nome: 'LS Fitnes',
  slogan: 'Moda fitness feminina',

  // Só números, com DDI 55 + DDD. Ex.: '5511999998888'.
  // Vazio: o WhatsApp abre e pergunta para quem enviar o pedido.
  whatsapp: '', // PROVISÓRIO

  instagram: '', // Ex.: 'https://instagram.com/sualoja'. Vazio esconde os botões.
  email: '', // Vazio esconde.
  cidade: '', // Ex.: 'Florianópolis - SC'. Vazio esconde.

  parcelasSemJuros: 3, // PROVISÓRIO
  parcelaMinima: 30, // valor mínimo de cada parcela, em reais
  freteGratisAcima: 299, // PROVISÓRIO. Use null para não oferecer frete grátis.
  formasPagamento: ['Pix', 'Cartão de crédito', 'Cartão de débito'], // PROVISÓRIO
  retirada: true // a cliente pode retirar na loja?
};
