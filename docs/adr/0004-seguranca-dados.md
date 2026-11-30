# ADR 0004: O banco é a última linha de defesa

- **Status:** aceita (29/11/2026)

## Decisão
- RLS ligado em todas as tabelas. O navegador usa só a chave anon.
- Pedidos, itens e pagamentos são escritos **apenas** por funções `SECURITY DEFINER` executáveis pela `service_role` (usada só em `/api`).
- `create_order` trava as variantes (`FOR UPDATE`), confere estoque, reserva e recalcula o subtotal com os preços do banco.
- `mark_order_paid` confere o valor pago contra o total e é idempotente.
- Privilégios por coluna em `orders`: o admin altera só `status`, `tracking_code` e `admin_note`; ninguém lê `access_token_hash` pela API.
- Cupons não são legíveis pelo navegador; percentual limitado a 90% por constraint.
- Contra o sequestro de estoque: até 10 unidades por pedido, 2 reservas abertas por e-mail/celular, 3 e 40 unidades por origem (hash do IP), com advisory lock.
- Cupom consumido por `UPDATE` condicional (sem corrida); pagamento do provedor único por pedido.
- Cancelamento/expiração devolve estoque e o uso do cupom (trigger).

## Consequências
Mesmo com um bug no front ou no painel, ninguém consegue pagar menos, ver pedido alheio ou se tornar admin. Os testes em `tests/sql/security.test.sql` provam isso.
