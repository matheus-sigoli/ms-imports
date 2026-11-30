# Grafo do projeto MS IMPORTS

Gerado por `scripts/build-graph.py` (fallback: o pacote graphify não estava instalado). Custo em tokens: 0 (extração estrutural, sem LLM).

**65 nós, 165 arestas, 6 comunidades.** Todas as arestas são EXTRACTED (lidas do código); nenhuma inferida.

## Comunidades

- **Front-end da loja** (27 nós, coesão 0.168): admin.html, assets/js/art.js, assets/js/cart.js, assets/js/catalog.js, assets/js/config.js, assets/js/lottie.js, assets/js/pages/admin.js, assets/js/pages/catalogo.js, assets/js/pages/conta.js, assets/js/pages/entrar.js, assets/js/pages/guia.js, assets/js/pages/home.js …
- **API de checkout e pagamentos** (15 nós, coesão 0.457): api/_lib/db.js, api/_lib/env.js, api/_lib/http.js, api/_lib/payments.js, api/_lib/quote.js, api/_lib/token.js, api/_lib/validate.js, api/checkout.js, api/coupon.js, api/order.js, api/webhooks/infinitepay.js, api/webhooks/mercadopago.js …
- **Banco de dados (Supabase)** (12 nós, coesão 0.288): db:coupon_lookup(), db:coupons, db:create_order(), db:mark_order_paid(), db:on_order_status_change(), db:order_audit, db:order_items, db:orders, db:product_variants, db:products, db:release_expired_orders(), db:touch_updated_at()
- **Front-end da loja 2** (7 nós, coesão 0.286): assets/js/demo-data.js, assets/js/pages/checkout.js, checkout.html, db:addresses, db:handle_new_user(), db:profiles, scripts/gen-seed.mjs
- **Página de políticas** (2 nós, coesão 1.0): assets/js/pages/politicas.js, politicas.html
- **Página 404** (2 nós, coesão 1.0): 404.html, assets/js/pages/home404.js

## God Nodes (mais conectados)

- `assets/js/ui.js` (18 conexões)
- `assets/js/pages/admin.js` (13 conexões)
- `assets/js/util.js` (12 conexões)
- `assets/js/pages/checkout.js` (12 conexões)
- `api/order.js` (11 conexões)
- `api/checkout.js` (11 conexões)
- `db:orders` (10 conexões)
- `api/_lib/http.js` (10 conexões)

## Pontes entre comunidades

- `assets/js/ui.js` (intermediação 0.251)
- `assets/js/pages/checkout.js` (intermediação 0.204)
- `assets/js/pages/admin.js` (intermediação 0.204)
- `db:orders` (intermediação 0.159)
- `assets/js/util.js` (intermediação 0.116)

## Surprising Connections

- `assets/js/ui.js` → `assets/js/pages/checkout.js` (importa, assets/js/pages/checkout.js:L1) liga *Front-end da loja* a *Front-end da loja 2*
- `db:orders` → `assets/js/pages/admin.js` (consulta, assets/js/pages/admin.js:L116) liga *Banco de dados (Supabase)* a *Front-end da loja*
- `assets/js/util.js` → `assets/js/pages/checkout.js` (importa, assets/js/pages/checkout.js:L7) liga *Front-end da loja* a *Front-end da loja 2*
- `api/checkout.js` → `assets/js/pages/checkout.js` (chama-http, assets/js/pages/checkout.js:L110) liga *API de checkout e pagamentos* a *Front-end da loja 2*
- `assets/js/ui.js` → `assets/js/pages/politicas.js` (importa, assets/js/pages/politicas.js:L1) liga *Front-end da loja* a *Página de políticas*
- `assets/js/ui.js` → `assets/js/pages/home404.js` (importa, assets/js/pages/home404.js:L1) liga *Front-end da loja* a *Página 404*
- `db:orders` → `assets/js/pages/conta.js` (consulta, assets/js/pages/conta.js:L26) liga *Banco de dados (Supabase)* a *Front-end da loja*
- `db:orders` → `api/checkout.js` (consulta, api/checkout.js:L62) liga *Banco de dados (Supabase)* a *API de checkout e pagamentos*

## Suggested Questions

- Se eu mudar a regra de frete em `assets/js/pricing.js`, quais páginas e endpoints mudam junto?
- Quais caminhos do código conseguem alterar `db:orders`, e qual deles passa pelo servidor?
- Que módulos do front dependem de `db:product_variants` (estoque) diretamente?
- Qual é o caminho de `checkout.html` até `db:mark_order_paid()`?
