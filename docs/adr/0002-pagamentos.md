# ADR 0002: Mercado Pago + InfinitePay + WhatsApp

- **Status:** aceita (29/11/2026)
- **Decidido por:** Matheus ("os 2 e o TAP da INFINITE PAY")

## Contexto
O cliente quer pagar com Pix ou cartão parcelado e também ter a opção de fechar pelo WhatsApp.

## Decisão
1. **Mercado Pago Checkout Pro**: o servidor cria uma preferência com um único item no valor total já calculado; o cliente paga na página do MP. Confirmação por webhook com assinatura HMAC (`x-signature`) e consulta do pagamento na API do MP.
2. **InfinitePay Checkout Integrado** (`POST /links`): o "TAP" da InfinitePay (InfiniteTap) é para pagamento presencial com o celular como maquininha; para a loja online, a integração equivalente é o Checkout Integrado, com Pix e cartão em até 12x. O webhook dela **não tem assinatura**, então todo aviso é confirmado em `/payment_check` antes de liberar o pedido.
3. **WhatsApp**: o pedido é criado e reservado por 1 h; o cliente é levado ao `wa.me` com o resumo. O admin confirma o pagamento manualmente no painel.

## Consequências
- Cartão nunca passa pelos nossos servidores (escopo PCI mínimo).
- Um pedido sempre nasce no banco antes do pagamento (estoque reservado).
- Se o InfiniteTap presencial for necessário (loja física, feira), é uma integração separada por deeplink no app: fora do escopo desta versão.
