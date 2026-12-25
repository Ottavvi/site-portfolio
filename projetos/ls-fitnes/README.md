# Loja de moda fitness feminina

Site de vendas estático: catálogo com filtros, página de cada produto, sacola salva no navegador e pedido enviado pronto pelo WhatsApp. Não precisa de servidor nem de build: é só abrir o `index.html` ou publicar a pasta no GitHub Pages.

## Onde editar

| O quê | Arquivo |
| --- | --- |
| Nome da loja, WhatsApp, Instagram, e-mail, cidade, parcelas, frete grátis, formas de pagamento | `js/config.js` |
| Prazo de postagem e de troca, texto e foto de "Sobre a marca", planilha, contador de visitas | `js/config.js` |
| Produtos, categorias e cores | `js/produtos.js` ou uma planilha do Google (veja abaixo) |
| Avaliações de clientes | `js/avaliacoes.js` |
| Peça do "Destaque da estação" | `destaque` em `js/config.js` |
| Palavras da faixa que corre na página | `index.html` (classe `faixa-rolante`) |
| Textos fixos (capa, vantagens, como comprar, guia de medidas, dúvidas) | `index.html` |
| Cores e fontes do site | `css/base.css` (variáveis no `:root`) |

### Fotos dos produtos

Coloque as fotos em `img/produtos/` e informe no produto:

```js
fotos: ['img/produtos/legging-essencial.jpg'],
```

Para uma foto diferente por cor, coloque em cada cor:

```js
cores: [{ nome: 'Preto', hex: '#232229', fotos: ['img/produtos/legging-preta.jpg'] }],
```

Sem fotos, o site desenha a peça na cor escolhida.

Com duas fotos ou mais, a janela do produto mostra miniaturas, a foto amplia com um toque e o card troca para a segunda foto ao passar o mouse. Use fotos em pé (4 × 5) com pelo menos 1000 px de largura, para o zoom ficar nítido.

### Complete o look

Na janela de cada produto aparecem até três peças que combinam. Para escolher quais, informe no produto:

```js
combina: ['top-nadador', 'jaqueta-corta-vento'],
```

Sem esse campo, o site sugere sozinho peças de categorias que formam conjunto (legging com top, top com legging ou shorts, e assim por diante).

## Produtos pela planilha do Google

Dá para cadastrar e editar os produtos numa planilha, pelo celular, sem mexer em código:

1. No Google Planilhas, abra **Arquivo → Importar** e envie o `planilha-modelo.csv` desta pasta. Ele já vem com todos os produtos atuais.
2. Edite à vontade. Uma linha é um produto. A primeira linha (os nomes das colunas) não pode mudar.
3. Abra **Arquivo → Compartilhar → Publicar na Web**, escolha a aba e o formato **Valores separados por vírgula (.csv)** e copie o link.
4. Cole o link em `planilha` no `js/config.js`.

Depois disso, cada mudança na planilha aparece no site em alguns minutos (o Google atualiza o arquivo publicado sozinho).

| Coluna | Como preencher |
| --- | --- |
| `id` | sem espaços nem acentos; vira o link do produto |
| `categoria` | `leggings`, `tops`, `conjuntos`, `shorts`, `macaquinhos` ou `blusas` |
| `preco`, `preco_antigo` | `129,90` (o preço antigo aparece riscado; vazio = sem promoção) |
| `novo`, `esgotado` | `sim` ou vazio |
| `tamanhos` | `PP, P, M, G, GG` |
| `cores` | `Preto #232229; Vinho #6d1f3a` (para fotos por cor: `Preto #232229 = foto1.jpg \| foto2.jpg`) |
| `fotos`, `detalhes` | itens separados por `\|` |
| `combina` | ids separados por vírgula |

Linhas com erro (sem preço, sem cor, categoria que não existe) são puladas, e o motivo aparece no console do navegador. Se a planilha estiver fora do ar, o site usa os produtos do `js/produtos.js`.

## Conta da cliente

Com o site publicado, aparece um botão de pessoa no topo. A cliente cria uma conta com e-mail e senha e passa a ter:

- nome, WhatsApp e endereço já preenchidos na sacola (e salvos de novo a cada pedido);
- favoritos guardados na conta, iguais em qualquer aparelho;
- **Meus pedidos**: cada pedido enviado com a conta aparece como *Recebido*. Quando o painel vira o pedido em venda, muda para *Confirmado* (com o número da venda); se o pedido for arquivado, para *Cancelado*;
- **Cashback**: o saldo e o vencimento da cliente da loja com o mesmo WhatsApp. O painel atualiza sozinho sempre que está aberto.

Para funcionar:

1. O login por **E-mail/senha** precisa estar ativo no Firebase (Authentication → Sign-in method). É o mesmo do painel.
2. Publique as regras novas: `firebase deploy --only firestore:rules`.

Quem tem conta no site não entra no painel: o painel só aceita os e-mails liberados nele.

## Avaliações

A seção "Quem comprou aprova" só aparece quando `js/avaliacoes.js` tiver pelo menos uma avaliação. Use apenas avaliações reais, com autorização da cliente. O modelo está no próprio arquivo.

## Contador de visitas

O site conta visitas e cliques com o [GoatCounter](https://www.goatcounter.com), que é gratuito e não usa cookies:

1. Crie uma conta e escolha um código (por exemplo, `lsfitnes`).
2. Coloque o código em `goatcounter` no `js/config.js`.

No painel do GoatCounter aparecem, além das visitas:

- `produto/...`: peças abertas;
- `sacola/...`: adicionadas à sacola;
- `favorito/...`: salvas nos favoritos;
- `busca/...`: o que as clientes procuraram;
- `pedido/enviado`: pedidos enviados pelo WhatsApp;
- `whatsapp/...`: cliques no WhatsApp.

O contador só funciona com o site publicado (não ao abrir o arquivo direto do computador).

### Link direto para um produto

`endereco-do-site/#produto/ID-DO-PRODUTO` abre o produto já na tela. Serve para bio do Instagram e stories.

## Ainda provisório

- Favicon
- Número do WhatsApp (vazio: o WhatsApp pergunta para quem enviar)
- Instagram, e-mail e cidade (vazios ficam escondidos)
- Todos os produtos, preços, cores e tamanhos
- Frete grátis (desligado por enquanto), até 3x sem juros e formas de pagamento
- Textos de envio e troca (capa, vantagens e dúvidas) e a tabela de medidas
- Prazo de postagem e de troca (`postagem` e `prazoTrocaDias`)
- Texto e foto de "Sobre a marca" (`sobre`)
- Avaliações (a lista começa vazia)
- Peça do "Destaque da estação" e as cores de exemplo das peças (tons terrosos)

## Efeitos de rolagem

Os textos, cards e quadros surgem suavemente ao entrar na tela, o topo encolhe ao rolar, uma barra dourada mostra o quanto da página já foi lido, as peças da capa sobem em velocidades diferentes e a faixa de palavras anda com a rolagem. Tudo fica em `js/efeitos.js` e `css/efeitos.css`.

Quem ativa "reduzir movimento" no celular ou no computador vê a página parada, com tudo já visível.

## Painel da loja (`painel/`)

Sistema de gestão da loja física, no endereço do site + `/painel`. Na primeira vez ele pede o primeiro acesso da loja e depois a conta da administradora com PIN.

**O que tem:**

| Grupo | Telas |
| --- | --- |
| Início | Dashboard (vendas do dia e do mês, ticket, lucro bruto, meta, gráfico de 30 dias, alertas), Ranking (vendedoras, peças, clientes), Metas (da loja e de cada vendedora, com projeção) |
| Vendas | Emitir venda (peça por cor e tamanho conferindo o estoque, desconto, várias formas de pagamento, troco, crediário em parcelas, vale-troca, recibo para imprimir ou mandar no WhatsApp), Orçamentos (valem 7 dias e viram venda; no topo, os pedidos feitos no site), Loja online (cupons e frete por região do site), Venda / despesa (lançamentos do mês, cancelar venda), Caixa (abrir com troco, sangria, suprimento, fechar conferindo cada forma, relatório) |
| Estoque | Produtos (cadastro das peças com fotos, preço, promoção, cores e tamanhos; o site atualiza sozinho), Estoque (grade cor × tamanho, entrada de mercadoria, contagem, custo, aviso de estoque baixo, movimentações, avisos de "me avise quando chegar"), Trocas (peça volta ao estoque; diferença cobrada, devolvida ou em vale-troca), Preço e lucro (custo da peça + gastos de cada venda em R$ ou % + margem desejada = preço sugerido, e o lucro real no preço atual do site; "Usar" troca o preço), Etiquetas (código de barras por cor e tamanho, folha A4 ou impressora de etiquetas), Compras e fornecedores (a compra dá entrada no estoque, faz o custo médio com o frete e cria as contas a pagar) |
| Financeiro | Contas a receber (parcelas do crediário, recebimento parcial), Clientes devedores (cobrança pronta no WhatsApp), Contas a pagar (parcelas ou todo mês; pagar vira despesa), DRE (mês a mês, com comparação), Resumo do mês (relatório em PDF para guardar ou mandar para a contadora) |
| Pessoas | Clientes (ficha com compras, crediário e vale), Clientes que voltam (aniversários, clientes sumidas e cashback, com a mensagem pronta no WhatsApp), Vendedores (PIN, papel, comissão) |
| Conta | Meu perfil (trocar PIN, minhas vendas e comissão), Backup |

**Suporte técnico:** o login do administrador técnico fica marcado como suporte técnico em `painel/acesso` (campo `tecnico`). Ele tem os poderes da administradora, e as regras impedem que outra pessoa remova esse login ou altere a pessoa dele no PIN. Para trocar o técnico, só pelo console do Firebase.

**Quem vê o quê:** a administradora vê tudo. A vendedora vende, faz orçamentos, trocas, caixa, recebe parcelas e cadastra clientes, e vê só os próprios números. Não vê DRE, contas a pagar, devedores, vendedores nem backup, e o estoque fica só para consulta.

**Onde ficam os dados:** publicado (lsfitnes.com.br/painel ou ls-fitnes.web.app/painel), o painel salva na nuvem (Firebase, projeto `ls-fitnes`):

- Cada aparelho da loja entra **uma vez** com um e-mail liberado. Depois, cada pessoa escolhe o nome e digita o PIN.
- **Primeiro acesso:** na tela de login, "Primeiro acesso da loja" cria o login da dona do painel. Isso só funciona uma vez.
- **Liberar outros aparelhos:** Conta → Backup → Logins da nuvem. Só logins administradores liberam ou removem e-mails; remover desconecta o aparelho na hora.
- Vendas, estoque e o resto aparecem em todos os aparelhos em segundos. Sem internet, o painel continua funcionando e envia tudo quando a conexão volta.
- Quantidades de estoque e números de venda são somados na nuvem, então duas vendas ao mesmo tempo em aparelhos diferentes não se atropelam.
- O backup em arquivo continua disponível como cópia extra (o painel lembra uma vez por mês). "Restaurar backup" traz os dados de um painel antigo.
- Quem protege os dados são o login e as regras em `firestore.rules`. A configuração do Firebase em `painel/js/nuvem.js` não é secreta.
- Abrindo `painel/index.html` direto do computador (sem internet), ele funciona no modo antigo: dados só naquele navegador.

**Site ligado ao painel:** publicado, o site lê do painel um resumo público (`vitrine/site` no Firebase), e o painel o atualiza sozinho a cada mudança:

- **Estoque:** cada cor e tamanho aparece como disponível ou esgotado (o site não mostra quantidades). Peça sem nenhuma unidade fica esgotada. Peça cujo estoque nunca foi lançado continua disponível.
- **Me avise quando chegar:** no tamanho esgotado, a cliente deixa nome e WhatsApp. O pedido de aviso aparece em Estoque → Avisos. Quando a peça chega, o painel avisa e monta a mensagem do WhatsApp.
- **Pedidos do site:** além da mensagem no WhatsApp, o pedido aparece em Orçamentos → Pedidos do site. "Virar venda" cadastra a cliente pelo WhatsApp, põe as peças no caixa com o desconto do cupom, e o pedido sai da lista ao finalizar.
- **Cupons e frete:** em Vendas → Loja online. Os cupons podem ser em % ou em R$, com compra mínima e validade. O frete tem um valor para a cidade da loja, outro para o resto do estado e outro para o resto do Brasil: vazio quer dizer "a combinar", 0 quer dizer grátis. O frete grátis acima de um valor vale para o site todo. O frete é calculado pelo CEP na sacola.
- Qualquer pessoa pode criar um pedido ou um aviso, mas só o painel lê e apaga. As regras conferem os campos.
- Aberto do computador (fora do endereço publicado), o site funciona como antes, sem essa ligação. Para testar a ligação localmente, use `?nuvem` no endereço.

**Produtos pelo painel:** em Estoque → Produtos, "Trazer as peças para o painel" copia as peças do arquivo do site. A partir daí, o painel manda: o site mostra as peças de lá. As fotos são comprimidas no aparelho (até 1200 px) e ficam no banco, na coleção `fotos`, porque o armazenamento de arquivos do Firebase exige o plano pago. O site guarda as fotos no aparelho da cliente depois da primeira visita. "Voltar a usar as peças do arquivo do site" desfaz.

**Código de barras:** cada cor e tamanho ganha um código de 8 dígitos (Code 128) na primeira impressão da etiqueta. No caixa, o leitor USB digita o código no campo "Código de barras"; no celular Android, "Ler com a câmera" usa a câmera. Renomear uma cor no cadastro leva junto o estoque e os códigos.

**Cashback:** ligado em Clientes que voltam → Cashback. A cliente ganha a % sobre o que pagou e usa como forma de pagamento "Cashback". No DRE, o cashback usado entra como desconto. O pagamento de mercadoria comprada não é despesa no DRE: o custo entra quando a peça é vendida.

**Publicar mudanças:** `firebase deploy --only hosting` (site e painel) ou `firebase deploy --only firestore:rules` (regras), na pasta do projeto.

**Produtos:** vêm do site (`js/produtos.js` ou da planilha do Google). Preço, nome, cores e tamanhos mudam lá. O painel guarda estoque, custo e o resto. Em Backup há o botão **Baixar planilha (CSV)**, que gera a planilha do site marcando como esgotado o que acabou no estoque.

**Primeiros passos:** crie a sua conta → Estoque → em cada peça, "Entrada / contagem" com as quantidades e o custo → Vendedores → Caixa → Abrir caixa → Emitir venda.
