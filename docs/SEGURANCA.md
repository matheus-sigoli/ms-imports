# Segurança: MS IMPORTS

O que protege a loja, camada por camada, e o que depende de configuração fora do código.

## Ameaças cobertas

| Ameaça | Proteção | Onde |
|---|---|---|
| Alterar preço no navegador | Servidor ignora preços do cliente e recalcula a partir do banco; o banco recalcula de novo em `create_order` e a API aborta se divergir | `api/_lib/quote.js`, `create_order` |
| Pagar menos que o total | `mark_order_paid` compara o valor confirmado pelo provedor com `orders.total` | migração |
| Webhook falso | MP: HMAC `x-signature` + consulta do pagamento na API. InfinitePay: confirmação em `/payment_check` (o corpo do aviso não é confiável) | `api/webhooks/*` |
| Reenvio de webhook | Eventos com chave única + `mark_order_paid` idempotente | `payment_events` |
| Ver pedido de outra pessoa | RLS por `user_id`; consulta sem login exige token aleatório de 192 bits (só o hash fica no banco); "não existe" e "token errado" respondem igual | `api/order.js` |
| Virar admin | Só a tabela `admins` define admin, e ela não aceita escrita pela API | migração |
| Admin mal-intencionado ou conta de admin roubada alterando valores | Privilégio por coluna: só `status`, `tracking_code`, `admin_note`; trilha em `order_audit` | migração |
| Listar ou adivinhar cupons | Tabela invisível ao navegador; validação só via servidor com rate limit (10/10 min por IP) | `api/coupon.js` |
| Cupom de 100% | Constraint `percent` entre 1 e 90; teto também no cálculo | migração, `pricing.js` |
| Sequestro de estoque | Reserva expira (30 min / 1 h, pg_cron a cada 5 min); até 10 unidades por pedido; máx. 2 reservas abertas por e-mail/celular, 3 por origem (hash do IP) e 40 unidades por origem; checagens serializadas com advisory lock | migração |
| Cupom limitado usado além do limite | Uso validado e consumido no mesmo `UPDATE` condicional dentro de `create_order` | migração |
| Um pagamento quitando vários pedidos | Índice único em `(payment_method, provider_payment_id)` + `mark_order_paid` recusa pagamento já usado | migração |
| Venda acima do estoque / corrida | `FOR UPDATE` nas variantes em ordem fixa + `CHECK (stock >= 0)` | `create_order` |
| XSS | Todo HTML dinâmico passa por `html```, que escapa por padrão; URLs filtradas por `safeUrl`; cores validadas; CSP `script-src 'self'` | `assets/js/util.js`, `vercel.json` |
| Clickjacking | `frame-ancestors 'none'` + `X-Frame-Options: DENY` | `vercel.json` |
| CSRF | API não usa cookies; checagem de `Origin` nos POSTs | `api/_lib/http.js` |
| Vazamento de erro interno | Erros inesperados viram mensagem genérica; detalhe só no log | `api/_lib/http.js` |
| Bots no checkout | Honeypot + rate limit (8/min por IP) | `checkout.html`, `api/checkout.js` |
| Upload malicioso | Bucket aceita só JPG/PNG/WebP/AVIF até 5 MB; escrita só para admin | migração |
| Token em logs/Referer | `Referrer-Policy: no-referrer` em pedido/checkout; token removido da barra de endereço | `vercel.json`, `pedido.js` |

## Precisa da sua configuração (fora do código)

1. **Supabase Auth**: confirmação de e-mail ligada, senha mínima de 8, *Redirect URLs* só com seu domínio. Considere ligar *Leaked password protection* (planos pagos).
2. **Supabase**: nunca compartilhe a `service_role`. Rode *Advisors → Security* depois da migração.
3. **pg_cron** ativo no projeto Supabase (Database → Extensions), senão as reservas não expiram.
4. **Vercel**: variáveis de ambiente marcadas como *Sensitive*; regra de rate limit no Firewall para `/api/checkout` e `/api/coupon`.
5. **CSP**: já restrita à URL exata do projeto Supabase.
6. **Contas dos provedores**: 2FA no Mercado Pago, InfinitePay, Supabase, Vercel e GitHub.
7. **Admins**: poucas contas, com senha forte e única.

## Testes de segurança

- `tests/api.test.mjs`: preço vindo do navegador é ignorado, CSRF, estoque, falha do MP cancela o pedido, webhook sem assinatura é recusado, webhook InfinitePay forjado não libera o pedido, consulta com token errado devolve 404.
- `tests/sql/security.test.sql`: anônimo, cliente, outro cliente e admin, cada um testado contra o RLS; pagamento com valor menor; idempotência; estoque; expiração; limite de reservas.

## Revisão independente (29/11/2026)

Um revisor separado auditou o código sem ter participado da construção. Resultado: nenhum achado crítico ou alto. Um médio (sequestro de estoque com e-mails trocados), um baixo (corrida no limite do cupom) e um "precisa validar" (reuso de pagamento InfinitePay) foram corrigidos e ganharam testes.
