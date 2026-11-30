# MS IMPORTS: glossário do domínio

Termos usados no código, no banco e na conversa sobre o projeto. Se um termo mudar, atualize aqui primeiro.

| Termo | Significado | Onde aparece |
|---|---|---|
| **Produto** | Um modelo vendido (ex.: "Camisa Brasil I 2026"). Tem tipo, linha, preço e fotos. | `products` |
| **Tipo** (`kind`) | `camisa` ou `chuteira`. | `product_kind` |
| **Linha** (`line`) | Subcategoria. Camisas: `temporada` (26/27), `retro`, `selecoes`. Chuteiras: `campo` (FG), `society` (TF), `futsal` (IC). | `product_line` |
| **Variante** | Um tamanho de um produto, com estoque próprio (P…XGG para camisas, 37…44 para chuteiras). O carrinho guarda variantes, não produtos. | `product_variants` |
| **Estoque reservado** | Unidades descontadas no momento em que o pedido é criado, antes do pagamento. Voltam ao estoque se o pedido expirar ou for cancelado. | `create_order`, trigger `on_order_status_change` |
| **Reserva** | Tempo que um pedido não pago segura o estoque: 30 min (Mercado Pago/InfinitePay) ou 1 h (WhatsApp). | `expires_at`, `ORDER_HOLD_MINUTES`, `WHATSAPP_HOLD_MINUTES` |
| **Pedido** | Compra criada pelo servidor. Tem um **código** curto (MS1001…) para o cliente e um **token** secreto para consulta sem login. | `orders` |
| **Token do pedido** | Segredo aleatório entregue ao cliente no link de acompanhamento. O banco guarda só o hash SHA-256. | `access_token_hash`, `api/order.js` |
| **Situação** (`status`) | `aguardando_pagamento` → `pago` → `separando` → `enviado` → `entregue`; ou `aguardando_whatsapp`; ou `cancelado`/`expirado`. | `order_status` |
| **Forma de pagamento** | `mercadopago` (Checkout Pro), `infinitepay` (Checkout Integrado) ou `whatsapp` (combinado na conversa). | `payment_method` |
| **Cupom** | Código de desconto: `percent` (1 a 90%), `fixed` (valor em centavos) ou `shipping` (frete grátis). Nunca é visível pelo navegador. | `coupons`, `coupon_lookup` |
| **Orçamento** (quote) | Cálculo de subtotal, desconto, frete e total feito no servidor a partir dos preços do banco. | `api/_lib/quote.js`, `assets/js/pricing.js` |
| **Admin** | Conta com permissão no painel. Definida só pela tabela `admins` (inserida pelo SQL editor). | `admins`, `is_admin()` |
| **Modo demonstração** | Front rodando sem Supabase configurado: produtos de exemplo, pagamento simulado. | `DEMO_MODE` em `assets/js/config.js` |
| **Etiqueta** | Elemento visual-assinatura da marca: etiqueta azul com furo, usada no preço e no hero (etiqueta de despacho). | `.tag`, `.waybill` |

Valores monetários são sempre **centavos inteiros**.
