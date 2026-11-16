# Loja de moda fitness feminina

Site de vendas estático: catálogo com filtros, página de cada produto, sacola salva no navegador e pedido enviado pronto pelo WhatsApp. Não precisa de servidor nem de build: é só abrir o `index.html` ou publicar a pasta no GitHub Pages.

## Onde editar

| O quê                                                                                          | Arquivo                               |
| ---------------------------------------------------------------------------------------------- | ------------------------------------- |
| Nome da loja, WhatsApp, Instagram, e-mail, cidade, parcelas, frete grátis, formas de pagamento | `js/config.js`                        |
| Produtos, categorias e cores                                                                   | `js/produtos.js`                      |
| Textos fixos (capa, vantagens, como comprar, guia de medidas, dúvidas)                         | `index.html`                          |
| Cores e fontes do site                                                                         | `css/base.css` (variáveis no `:root`) |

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

### Link direto para um produto

`endereco-do-site/#produto/ID-DO-PRODUTO` abre o produto já na tela. Serve para bio do Instagram e stories.

## Ainda provisório

- Favicon
- Número do WhatsApp (vazio: o WhatsApp pergunta para quem enviar)
- Instagram, e-mail e cidade (vazios ficam escondidos)
- Todos os produtos, preços, cores e tamanhos
- Frete grátis acima de R$ 299, até 3x sem juros e formas de pagamento
- Textos de envio e troca (capa, vantagens e dúvidas) e a tabela de medidas
