# MS IMPORTS

Loja online de camisas de futebol e chuteiras. HTML/CSS/JS puro + Supabase + Vercel, com pagamento por Mercado Pago, InfinitePay ou WhatsApp.

Sem configurar nada, a loja abre em **modo demonstração** (produtos de exemplo, pagamento simulado).

## Rodar localmente

```bash
npm install          # baixa fontes e player Lottie (só para copiar)
npm run vendor       # copia para assets/fonts e assets/vendor
npx vercel dev       # front + funções /api em http://localhost:3000
```

Só o front, sem API: `npx serve .` (ou a extensão Live Server do VS Code).

## Colocar no ar

### 1. Supabase
> **Já feito (30/11/2026):** projeto `MS Imports` (`lzvdjcqstevlxittqknf`, São Paulo) criado, migração e seed aplicados, `config.js` preenchido. Falta só os itens 4, 5 e 6 abaixo.

1. Crie um projeto em supabase.com.
2. SQL Editor → cole e rode `supabase/migrations/0001_init.sql`.
3. Rode `supabase/seed.sql` se quiser os produtos de exemplo (gerado por `npm run seed`).
4. **Authentication → Providers → Email**: deixe **Confirm email** ligado; em *Password*, mínimo **8** caracteres.
5. **Authentication → URL Configuration**: *Site URL* = seu domínio; adicione `https://SEU-DOMINIO/entrar.html` em *Redirect URLs*.
6. Crie sua conta pelo site e torne-se admin no SQL Editor:
   ```sql
   insert into public.admins (user_id) select id from auth.users where email = 'seu-email@exemplo.com';
   ```
7. Em `assets/js/config.js`, preencha `SUPABASE_URL`, `SUPABASE_ANON_KEY` (é pública) e `WHATSAPP_NUMBER`.

### 2. Vercel
1. Importe o repositório na Vercel (Framework: *Other*, sem build command).
2. Cadastre as variáveis de `.env.example` em *Settings → Environment Variables*. **A `SUPABASE_SERVICE_ROLE_KEY` e os tokens de pagamento nunca vão para o front.**
3. A CSP em `vercel.json` já aponta para a URL exata do projeto Supabase.
4. *Firewall → Rate limiting*: crie uma regra para `/api/checkout` e `/api/coupon` (ex.: 20 req/min por IP). O limite em memória das funções é só uma segunda camada.

### 3. Mercado Pago
1. *Suas integrações → Credenciais de produção*: copie o **Access Token** para `MP_ACCESS_TOKEN`.
2. *Webhooks*: URL `https://SEU-DOMINIO/api/webhooks/mercadopago`, evento **Pagamentos**. Copie a **assinatura secreta** para `MP_WEBHOOK_SECRET`.

### 4. InfinitePay
1. No app/painel, ative **Checkout → Habilitar checkout integrado** (sem isso a API responde `external_checkout_not_enabled`).
2. `INFINITEPAY_HANDLE` = sua InfiniteTag sem o `$`.

### 5. Antes de abrir
- Revise `politicas.html` com seu contador/advogado.
- Decida sobre o CPF no checkout (veja `docs/adr/0006-dados-coletados.md`).
- Faça uma compra de R$ 1,00 em cada método e confira o pedido mudando para **Pago** no painel.

## Testes

```bash
npm test                         # API: preço, cupom, validação, webhooks (fetch simulado)
psql "$DATABASE_URL" -f tests/sql/security.test.sql   # RLS em um banco de TESTE (cria dados)
node tests/e2e.mjs http://localhost:3000              # navegador (precisa do playwright)
```

## Estrutura

```
index.html, catalogo.html, produto.html, checkout.html, pedido.html,
entrar.html, conta.html, admin.html, guia-de-tamanhos.html, politicas.html, 404.html
assets/css      app.css (design system), admin.css
assets/js       núcleo (util, supa, cart, catalog, pricing, ui, art, lottie) + pages/
assets/lottie   animações (geradas por scripts/build-lottie.mjs)
api/            checkout, coupon, order, webhooks/{mercadopago,infinitepay}; _lib/
supabase/       migração com RLS + seed
docs/           ADRs (decisões) e SEGURANCA.md
CONTEXT.md      glossário do domínio
graphify-out/   grafo do projeto (python3 scripts/build-graph.py)
```

Grafo do projeto: abra `graphify-out/graph.html`. Para o graphify completo: `pip install graphifyy && graphify .`
