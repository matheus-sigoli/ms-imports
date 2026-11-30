-- Testes de segurança do banco. Cada bloco falha com exceção se a regra for violada.
\set ON_ERROR_STOP on
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'cliente@x.com'),
  ('aaaaaaaa-0000-4000-8000-000000000002', 'admin@x.com'),
  ('aaaaaaaa-0000-4000-8000-000000000003', 'outro@x.com');
insert into public.admins values ('aaaaaaaa-0000-4000-8000-000000000002');

-- pedido criado pelo servidor para o cliente 1
set role service_role;
select order_id as oid from public.create_order(
  (select jsonb_agg(jsonb_build_object('variant_id', v.id, 'qty', 2)) from public.product_variants v join public.products p on p.id=v.product_id where p.slug='camisa-brasil-i-2026' and v.size='M'),
  '{"name":"Ana","email":"a@x.com","phone":"11912345678"}', '{"cep":"06454000"}', 'mercadopago', 'BEMVINDO10', 4998, 0,
  'aaaaaaaa-0000-4000-8000-000000000001', 'hash123', '30 minutes', null) \gset
reset role;
do $$ begin
  assert (select stock from product_variants v join products p on p.id=v.product_id where slug='camisa-brasil-i-2026' and size='M') = 7, 'estoque deveria cair de 9 para 7';
  assert (select used_count from coupons where code='BEMVINDO10') = 1, 'uso do cupom não contou';
  assert (select total from orders limit 1) = 44982, 'total errado';
  raise notice 'OK: create_order reserva estoque e calcula total no banco';
end $$;

-- ===== visitante anônimo =====
set role anon;
do $$ begin
  assert (select count(*) from products) = 15, 'anon deveria ver produtos ativos';
  begin perform * from coupons; raise exception 'FALHA: anon leu cupons'; exception when insufficient_privilege then null; end;
  begin perform * from orders; raise exception 'FALHA: anon leu pedidos'; exception when insufficient_privilege then null; end;
  begin perform public.coupon_lookup('BEMVINDO10'); raise exception 'FALHA: anon executou coupon_lookup'; exception when insufficient_privilege then null; end;
  begin perform public.mark_order_paid(gen_random_uuid(), 'x', 'x', 1); raise exception 'FALHA: anon marcou pago'; exception when insufficient_privilege then null; end;
  begin insert into products (slug,name,kind,line,price_cents) values ('x','xx','camisa','retro',1000); raise exception 'FALHA: anon criou produto'; exception when insufficient_privilege then null; end;
  begin update product_variants set stock = 999; exception when insufficient_privilege then null; end;
  assert (select max(stock) from product_variants) < 999, 'FALHA: anon alterou estoque';
  raise notice 'OK: anônimo só lê catálogo';
end $$;
reset role;

-- ===== cliente logado (dono do pedido) =====
set role authenticated; set request.jwt.claim.sub = 'aaaaaaaa-0000-4000-8000-000000000001';
do $$ begin
  assert (select count(*) from orders) = 1, 'cliente deveria ver o próprio pedido';
  assert (select count(*) from order_items) = 1, 'cliente deveria ver os itens';
  begin perform access_token_hash from orders; raise exception 'FALHA: cliente leu hash do token'; exception when insufficient_privilege then null; end;
  begin update orders set status = 'pago'; exception when insufficient_privilege then null; end;
  begin update orders set total = 1; raise exception 'FALHA: cliente alterou total'; exception when insufficient_privilege then null; end;
  assert (select status from orders) = 'aguardando_pagamento', 'FALHA: cliente marcou o próprio pedido como pago';
  begin perform public.create_order('[]','{}','{}','whatsapp',null,0,0,null,'h','1 minute', null); raise exception 'FALHA: cliente chamou create_order'; exception when insufficient_privilege then null; end;
  begin perform * from coupons; exception when insufficient_privilege then null; end;
  assert (select count(*) from coupons) = 0, 'FALHA: cliente viu cupons';
  begin insert into admins values ('aaaaaaaa-0000-4000-8000-000000000001'); raise exception 'FALHA: cliente virou admin'; exception when insufficient_privilege or others then null; end;
  assert not public.is_admin(), 'FALHA: cliente é admin';
  insert into addresses (cep,street,number,neighborhood,city,state) values ('06454000','Rua A','1','Centro','Barueri','SP');
  begin insert into addresses (user_id,cep,street,number,neighborhood,city,state) values ('aaaaaaaa-0000-4000-8000-000000000003','06454000','R','1','C','B','SP'); raise exception 'FALHA: criou endereço para outro usuário'; exception when insufficient_privilege or check_violation then null; end;
  raise notice 'OK: cliente vê só o que é dele e não altera valores';
end $$;
reset role;

-- ===== outro cliente =====
set role authenticated; set request.jwt.claim.sub = 'aaaaaaaa-0000-4000-8000-000000000003';
do $$ begin
  assert (select count(*) from orders) = 0, 'FALHA: viu pedido de outra pessoa';
  assert (select count(*) from addresses) = 0, 'FALHA: viu endereço de outra pessoa';
  assert (select count(*) from order_items) = 0, 'FALHA: viu itens de outra pessoa';
  raise notice 'OK: isolamento entre clientes';
end $$;
reset role;

-- ===== admin =====
set role authenticated; set request.jwt.claim.sub = 'aaaaaaaa-0000-4000-8000-000000000002';
do $$ begin
  assert public.is_admin(), 'admin deveria ser admin';
  assert (select count(*) from coupons) = 2, 'admin deveria ver cupons';
  update products set featured = true where slug = 'camisa-retro-1994';
  insert into coupons (code, kind, value) values ('NATAL15', 'percent', 15);
  begin insert into coupons (code, kind, value) values ('TUDO', 'percent', 100); raise exception 'FALHA: cupom de 100%%'; exception when check_violation then null; end;
  begin update orders set total = 1; raise exception 'FALHA: admin alterou total'; exception when insufficient_privilege then null; end;
  update orders set status = 'cancelado';
  raise notice 'OK: admin gerencia catálogo/cupons e não mexe em valores';
end $$;
reset role;

do $$ begin
  assert (select stock from product_variants v join products p on p.id=v.product_id where slug='camisa-brasil-i-2026' and size='M') = 9, 'cancelamento deveria devolver estoque';
  assert (select count(*) from order_audit) = 1, 'auditoria não registrou';
  assert (select used_count from coupons where code='BEMVINDO10') = 0, 'cancelamento deveria devolver o uso do cupom';
  raise notice 'OK: cancelamento devolve estoque e gera auditoria';
end $$;

-- ===== pagamento =====
set role service_role;
select order_id as oid2 from public.create_order(
  (select jsonb_agg(jsonb_build_object('variant_id', v.id, 'qty', 1)) from public.product_variants v join public.products p on p.id=v.product_id where p.slug='chuteira-campo-velocity-fg' and v.size='40'),
  '{"name":"Ana"}', '{"cep":"1"}', 'infinitepay', null, 0, 0, null, 'h2', '30 minutes', null) \gset
do $$ declare o uuid := (select id from orders where status='aguardando_pagamento' limit 1); begin
  assert public.mark_order_paid(o, 'infinitepay', 't1', 100) = 'amount_mismatch', 'valor menor deveria ser recusado';
  assert (select status from orders where id=o) = 'aguardando_pagamento', 'não poderia ter pago';
  assert public.mark_order_paid(o, 'infinitepay', 't1', 49990) = 'ok', 'pagamento correto';
  assert public.mark_order_paid(o, 'infinitepay', 't1', 49990) = 'already_paid', 'idempotência';
  raise notice 'OK: pagamento confere valor e é idempotente';
end $$;
-- estoque insuficiente
do $$ begin
  perform public.create_order((select jsonb_agg(jsonb_build_object('variant_id', id, 'qty', 10)) from (select id from product_variants where stock = 2 limit 1) s), '{}', '{}', 'whatsapp', null, 0, 0, null, 'h', '1 minute', null);
  raise exception 'FALHA: vendeu mais que o estoque';
exception when sqlstate 'P0002' then raise notice 'OK: bloqueia venda acima do estoque';
end $$;
-- expiração
update orders set status='aguardando_whatsapp', expires_at = now() - interval '1 minute' where false;
select public.create_order((select jsonb_agg(jsonb_build_object('variant_id', id, 'qty', 1)) from (select id from product_variants order by id limit 1) s), '{}', '{}', 'whatsapp', null, 0, 0, null, 'h3', '-1 minute', null) \gset x_
do $$ declare before int := (select stock from product_variants order by id limit 1); begin
  assert public.release_expired_orders() = 1, 'deveria expirar 1 pedido';
  assert (select stock from product_variants order by id limit 1) = before + 1, 'expiração deveria devolver estoque';
  raise notice 'OK: reservas vencidas expiram e devolvem estoque';
end $$;
-- anti-sequestro de estoque: 3ª reserva aberta do mesmo e-mail é recusada
do $$ declare it jsonb := (select jsonb_agg(jsonb_build_object('variant_id', id, 'qty', 1)) from (select id from product_variants where stock > 5 limit 1) s);
begin
  perform public.create_order(it, '{"email":"bot@x.com","phone":"11900000000"}', '{}', 'whatsapp', null, 0, 0, null, 'b1', '2 hours', null);
  perform public.create_order(it, '{"email":"BOT@x.com","phone":"11900000001"}', '{}', 'whatsapp', null, 0, 0, null, 'b2', '2 hours', null);
  begin
    perform public.create_order(it, '{"email":"bot@X.com","phone":"11977777777"}', '{}', 'whatsapp', null, 0, 0, null, 'b3', '2 hours', null);
    raise exception 'FALHA: permitiu 3 reservas abertas do mesmo cliente';
  exception when sqlstate 'P0004' then raise notice 'OK: limita reservas abertas por e-mail/celular';
  end;
end $$;
-- correções da revisão independente
do $$ declare it jsonb := (select jsonb_agg(jsonb_build_object('variant_id', id, 'qty', 1)) from (select id from product_variants where stock > 5 order by id desc limit 1) s);
  big jsonb := (select jsonb_agg(jsonb_build_object('variant_id', id, 'qty', 6)) from (select id from product_variants where stock > 8 limit 2) s);
  o1 uuid; o2 uuid;
begin
  -- mais de 10 unidades por pedido
  begin perform public.create_order(big, '{"email":"g@x.com","phone":"11911111111"}', '{}', 'whatsapp', null, 0, 0, null, 'g', '1 hour', null);
    raise exception 'FALHA: aceitou 12 unidades';
  exception when sqlstate 'P0005' then raise notice 'OK: limita 10 unidades por pedido'; end;
  -- 4ª reserva da mesma origem com e-mails diferentes
  perform public.create_order(it, '{"email":"a1@x.com","phone":"11920000001"}', '{}', 'whatsapp', null, 0, 0, null, 'c1', '1 hour', 'ip-atacante');
  perform public.create_order(it, '{"email":"a2@x.com","phone":"11920000002"}', '{}', 'whatsapp', null, 0, 0, null, 'c2', '1 hour', 'ip-atacante');
  perform public.create_order(it, '{"email":"a3@x.com","phone":"11920000003"}', '{}', 'whatsapp', null, 0, 0, null, 'c3', '1 hour', 'ip-atacante');
  begin perform public.create_order(it, '{"email":"a4@x.com","phone":"11920000004"}', '{}', 'whatsapp', null, 0, 0, null, 'c4', '1 hour', 'ip-atacante');
    raise exception 'FALHA: 4ª reserva da mesma origem';
  exception when sqlstate 'P0004' then raise notice 'OK: limita reservas por origem mesmo trocando e-mail'; end;
  -- cupom de uso único não passa do limite
  insert into coupons (code, kind, value, max_uses) values ('UMAVEZ', 'percent', 10, 1);
  perform public.create_order(it, '{"email":"u1@x.com","phone":"11930000001"}', '{}', 'mercadopago', 'UMAVEZ', 0, 0, null, 'u1', '30 minutes', 'ip-u1');
  begin perform public.create_order(it, '{"email":"u2@x.com","phone":"11930000002"}', '{}', 'mercadopago', 'UMAVEZ', 0, 0, null, 'u2', '30 minutes', 'ip-u2');
    raise exception 'FALHA: cupom de uso único usado 2 vezes';
  exception when sqlstate 'P0006' then raise notice 'OK: cupom limitado não passa do limite'; end;
  assert (select used_count from coupons where code='UMAVEZ') = 1, 'used_count errado';
  -- mesmo pagamento não quita dois pedidos
  select order_id into o1 from public.create_order(it, '{"email":"p1@x.com","phone":"11940000001"}', '{}', 'infinitepay', null, 0, 0, null, 'p1', '30 minutes', 'ip-p1');
  select order_id into o2 from public.create_order(it, '{"email":"p2@x.com","phone":"11940000002"}', '{}', 'infinitepay', null, 0, 0, null, 'p2', '30 minutes', 'ip-p2');
  assert public.mark_order_paid(o1, 'infinitepay', 'TXN-REUSO', 999999) = 'ok', 'primeiro pagamento';
  assert public.mark_order_paid(o2, 'infinitepay', 'TXN-REUSO', 999999) = 'payment_reused', 'FALHA: pagamento reutilizado';
  assert (select status from orders where id = o2) = 'aguardando_pagamento', 'FALHA: segundo pedido ficou pago';
  raise notice 'OK: um pagamento quita só um pedido';
end $$;
reset role;
\echo TODOS_OS_TESTES_SQL_PASSARAM
