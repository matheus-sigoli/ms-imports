-- =========================================================
-- MS IMPORTS — schema inicial
-- Princípios (ver docs/adr/0004-seguranca-dados.md):
--  * RLS ligado em TODAS as tabelas do schema public.
--  * Pedidos e pagamentos só são criados/alterados pelo servidor (service_role)
--    através de funções SECURITY DEFINER sem permissão para anon/authenticated.
--  * Cupons nunca são legíveis pelo navegador (evita listar códigos).
--  * Preços em centavos (integer), datas em timestamptz.
-- =========================================================

create extension if not exists citext with schema extensions;
create extension if not exists pg_cron;

-- ---------- tipos ----------
create type public.product_kind as enum ('camisa', 'chuteira');
create type public.product_line as enum ('temporada', 'retro', 'selecoes', 'campo', 'society', 'futsal');
create type public.order_status as enum ('aguardando_pagamento', 'aguardando_whatsapp', 'pago', 'separando', 'enviado', 'entregue', 'cancelado', 'expirado');
create type public.payment_method as enum ('mercadopago', 'infinitepay', 'whatsapp');
create type public.coupon_kind as enum ('percent', 'fixed', 'shipping');

-- ---------- admins ----------
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

-- SECURITY DEFINER para não recursar em RLS; search_path vazio contra sequestro de schema.
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.admins a where a.user_id = (select auth.uid()));
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create policy "admins: admin lê" on public.admins for select to authenticated using ((select public.is_admin()));
-- inserir/remover admins: só pelo SQL editor / service_role (sem política de escrita).

-- ---------- perfis ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text check (char_length(full_name) <= 120),
  phone text check (phone ~ '^[0-9]{10,13}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "profiles: dono lê" on public.profiles for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));
create policy "profiles: dono atualiza" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120));
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- endereços ----------
create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  label text check (char_length(label) <= 40),
  cep text not null check (cep ~ '^[0-9]{8}$'),
  street text not null check (char_length(street) between 1 and 160),
  number text not null check (char_length(number) between 1 and 10),
  complement text check (char_length(complement) <= 80),
  neighborhood text not null check (char_length(neighborhood) between 1 and 80),
  city text not null check (char_length(city) between 1 and 80),
  state text not null check (state ~ '^[A-Z]{2}$'),
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index addresses_user_id_idx on public.addresses (user_id);
alter table public.addresses enable row level security;
create policy "addresses: dono lê" on public.addresses for select to authenticated using (user_id = (select auth.uid()));
create policy "addresses: dono cria" on public.addresses for insert to authenticated with check (user_id = (select auth.uid()));
create policy "addresses: dono altera" on public.addresses for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "addresses: dono exclui" on public.addresses for delete to authenticated using (user_id = (select auth.uid()));

-- ---------- produtos ----------
create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{1,120}$'),
  name text not null check (char_length(name) between 2 and 140),
  kind public.product_kind not null,
  line public.product_line not null,
  description text check (char_length(description) <= 4000),
  price_cents integer not null check (price_cents >= 100),
  compare_at_cents integer check (compare_at_cents is null or compare_at_cents > price_cents),
  images text[] not null default '{}' check (array_length(images, 1) is null or array_length(images, 1) <= 8),
  art jsonb,
  featured boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_line_matches_kind check (
    (kind = 'camisa' and line in ('temporada', 'retro', 'selecoes')) or
    (kind = 'chuteira' and line in ('campo', 'society', 'futsal'))
  )
);
create index products_active_kind_idx on public.products (kind, line) where active;
alter table public.products enable row level security;
create policy "products: público vê ativos" on public.products for select to anon, authenticated using (active or (select public.is_admin()));
create policy "products: admin cria" on public.products for insert to authenticated with check ((select public.is_admin()));
create policy "products: admin altera" on public.products for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "products: admin exclui" on public.products for delete to authenticated using ((select public.is_admin()));

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  size text not null check (size ~ '^[A-Z0-9]{1,4}$'),
  stock integer not null default 0 check (stock >= 0),
  sku text unique,
  unique (product_id, size)
);
create index product_variants_product_id_idx on public.product_variants (product_id);
alter table public.product_variants enable row level security;
create policy "variants: público vê de produtos ativos" on public.product_variants for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and (p.active or (select public.is_admin()))));
create policy "variants: admin cria" on public.product_variants for insert to authenticated with check ((select public.is_admin()));
create policy "variants: admin altera" on public.product_variants for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "variants: admin exclui" on public.product_variants for delete to authenticated using ((select public.is_admin()));

-- ---------- cupons (nunca expostos ao navegador) ----------
create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code extensions.citext not null unique check (code ~ '^[A-Za-z0-9_-]{3,24}$'),
  kind public.coupon_kind not null,
  value integer not null default 0 check (value >= 0),
  min_subtotal_cents integer not null default 0 check (min_subtotal_cents >= 0),
  max_uses integer check (max_uses is null or max_uses > 0),
  used_count integer not null default 0 check (used_count >= 0),
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint coupons_percent_cap check (kind <> 'percent' or value between 1 and 90)
);
alter table public.coupons enable row level security;
create policy "coupons: admin lê" on public.coupons for select to authenticated using ((select public.is_admin()));
create policy "coupons: admin cria" on public.coupons for insert to authenticated with check ((select public.is_admin()));
create policy "coupons: admin altera" on public.coupons for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "coupons: admin exclui" on public.coupons for delete to authenticated using ((select public.is_admin()));

-- ---------- pedidos ----------
create sequence public.order_code_seq start 1001;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('MS' || nextval('public.order_code_seq')),
  access_token_hash text not null,          -- sha256 do token entregue ao cliente (consulta sem login)
  user_id uuid references auth.users (id) on delete set null,
  status public.order_status not null default 'aguardando_pagamento',
  payment_method public.payment_method not null,
  customer jsonb not null,                  -- {name,email,phone}
  shipping_address jsonb not null,
  subtotal integer not null check (subtotal >= 0),
  discount integer not null default 0 check (discount >= 0),
  shipping integer not null default 0 check (shipping >= 0),
  total integer not null check (total >= 0),
  coupon_code text,
  provider_ref text,                        -- id da preferência/link no provedor
  provider_payment_id text,
  client_hash text,                         -- sha256 do IP de origem (anti-abuso; não guarda o IP)
  tracking_code text check (char_length(tracking_code) <= 40),
  admin_note text check (char_length(admin_note) <= 1000),
  expires_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_user_id_idx on public.orders (user_id);
create index orders_status_created_idx on public.orders (status, created_at desc);
create index orders_open_email_idx on public.orders (lower(customer ->> 'email')) where status in ('aguardando_pagamento', 'aguardando_whatsapp');
create index orders_open_client_idx on public.orders (client_hash) where status in ('aguardando_pagamento', 'aguardando_whatsapp');
-- um pagamento do provedor só pode quitar UM pedido
create unique index orders_provider_payment_uniq on public.orders (payment_method, provider_payment_id) where provider_payment_id is not null;
create index orders_expiring_idx on public.orders (expires_at) where status in ('aguardando_pagamento', 'aguardando_whatsapp');
alter table public.orders enable row level security;
create policy "orders: dono lê" on public.orders for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));
-- admin pode alterar SOMENTE status/rastreio/nota (coluna-nível via grant abaixo)
create policy "orders: admin altera" on public.orders for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
-- Privilégios por coluna: o hash do token nunca sai do banco pela API pública,
-- e o admin só consegue mexer em status, rastreio e nota (nunca em valores).
revoke all on public.orders from anon, authenticated;
grant select (id, code, user_id, status, payment_method, customer, shipping_address, subtotal, discount, shipping, total,
              coupon_code, provider_ref, provider_payment_id, tracking_code, admin_note, expires_at, paid_at, created_at, updated_at)
  on public.orders to authenticated;
grant update (status, tracking_code, admin_note) on public.orders to authenticated;
revoke all on public.coupons from anon;

create table public.order_items (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  variant_id uuid references public.product_variants (id) on delete set null,
  name text not null,
  size text not null,
  unit_price_cents integer not null check (unit_price_cents >= 0),
  qty integer not null check (qty between 1 and 10)
);
create index order_items_order_id_idx on public.order_items (order_id);
create index order_items_variant_id_idx on public.order_items (variant_id);
alter table public.order_items enable row level security;
create policy "order_items: dono lê" on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and (o.user_id = (select auth.uid()) or (select public.is_admin()))));

-- eventos de pagamento recebidos (idempotência + auditoria)
create table public.payment_events (
  id bigint generated always as identity primary key,
  provider text not null,
  event_key text not null,
  order_id uuid references public.orders (id) on delete set null,
  payload jsonb,
  received_at timestamptz not null default now(),
  unique (provider, event_key)
);
create index payment_events_order_id_idx on public.payment_events (order_id);
alter table public.payment_events enable row level security;
create policy "payment_events: admin lê" on public.payment_events for select to authenticated using ((select public.is_admin()));

-- trilha de auditoria de mudanças do admin em pedidos
create table public.order_audit (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  actor uuid,
  old_status public.order_status,
  new_status public.order_status,
  changed_at timestamptz not null default now()
);
create index order_audit_order_id_idx on public.order_audit (order_id);
alter table public.order_audit enable row level security;
create policy "order_audit: admin lê" on public.order_audit for select to authenticated using ((select public.is_admin()));

-- ---------- updated_at ----------
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at = now(); return new; end; $$;
create trigger products_touch before update on public.products for each row execute function public.touch_updated_at();
create trigger orders_touch before update on public.orders for each row execute function public.touch_updated_at();
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();

-- auditoria + devolução de estoque quando o admin cancela
create or replace function public.on_order_status_change()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    insert into public.order_audit (order_id, actor, old_status, new_status)
    values (new.id, (select auth.uid()), old.status, new.status);
    -- cancelamento de pedido ainda não pago devolve o estoque reservado
    if new.status in ('cancelado', 'expirado') and old.status in ('aguardando_pagamento', 'aguardando_whatsapp') then
      update public.product_variants v set stock = v.stock + i.qty
      from public.order_items i where i.order_id = new.id and i.variant_id = v.id;
      -- e devolve o uso do cupom (senão pedidos abandonados esgotariam cupons limitados)
      if new.coupon_code is not null then
        update public.coupons set used_count = greatest(0, used_count - 1) where code = new.coupon_code::extensions.citext;
      end if;
    end if;
  end if;
  return new;
end;
$$;
create trigger orders_status_change after update of status on public.orders
  for each row execute function public.on_order_status_change();

-- =========================================================
-- Funções de servidor (só service_role executa)
-- =========================================================

-- Valida cupom e retorna suas regras (sem expor a tabela).
create or replace function public.coupon_lookup(p_code text)
returns table (code text, kind public.coupon_kind, value integer, min_subtotal_cents integer)
language sql stable security definer set search_path = ''
as $$
  select c.code::text, c.kind, c.value, c.min_subtotal_cents
  from public.coupons c
  where c.code = p_code::extensions.citext
    and c.active
    and (c.starts_at is null or c.starts_at <= now())
    and (c.ends_at is null or c.ends_at > now())
    and (c.max_uses is null or c.used_count < c.max_uses);
$$;

-- Cria pedido de forma atômica: trava as variantes, confere estoque, reserva, grava itens.
-- Os valores (subtotal, desconto, frete, total) chegam já calculados pela API a partir
-- dos preços lidos do banco; aqui revalidamos o subtotal contra o banco por segurança.
create or replace function public.create_order(
  p_items jsonb,             -- [{variant_id, qty}]
  p_customer jsonb,
  p_address jsonb,
  p_method public.payment_method,
  p_coupon text,
  p_discount integer,
  p_shipping integer,
  p_user_id uuid,
  p_token_hash text,
  p_hold interval,
  p_client_hash text
)
returns table (order_id uuid, order_code text, subtotal integer, total integer)
language plpgsql security definer set search_path = ''
as $$
declare
  v_order uuid;
  v_code text;
  v_sub integer := 0;
  v_units integer;
  r record;
begin
  -- serializa a criação de pedidos: as checagens de limite abaixo não podem correr em paralelo
  perform pg_advisory_xact_lock(hashtext('ms_create_order'));

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 30 then
    raise exception 'itens inválidos' using errcode = '22023';
  end if;

  -- anti-sequestro de estoque:
  --  * no máximo 10 unidades por pedido
  --  * no máximo 2 reservas abertas por e-mail/celular e 3 por origem (hash do IP)
  --  * no máximo 40 unidades reservadas em aberto por origem
  select coalesce(sum(x.qty), 0) into v_units from jsonb_to_recordset(p_items) as x(variant_id uuid, qty integer);
  if v_units > 10 then raise exception 'unidades demais' using errcode = 'P0005'; end if;
  if (select count(*) from public.orders o
      where o.status in ('aguardando_pagamento', 'aguardando_whatsapp') and o.expires_at > now()
        and (lower(o.customer ->> 'email') = lower(p_customer ->> 'email') or o.customer ->> 'phone' = p_customer ->> 'phone')) >= 2
     or (p_client_hash is not null and (select count(*) from public.orders o
      where o.status in ('aguardando_pagamento', 'aguardando_whatsapp') and o.expires_at > now() and o.client_hash = p_client_hash) >= 3)
     or (p_client_hash is not null and (select coalesce(sum(i.qty), 0) from public.orders o join public.order_items i on i.order_id = o.id
      where o.status in ('aguardando_pagamento', 'aguardando_whatsapp') and o.expires_at > now() and o.client_hash = p_client_hash) + v_units > 40) then
    raise exception 'reservas em aberto' using errcode = 'P0004';
  end if;

  -- trava as linhas de estoque na ordem do id (evita deadlock entre pedidos simultâneos)
  for r in
    select v.id, v.stock, v.size, p.id as product_id, p.name, p.price_cents, p.active, x.qty
    from jsonb_to_recordset(p_items) as x(variant_id uuid, qty integer)
    join public.product_variants v on v.id = x.variant_id
    join public.products p on p.id = v.product_id
    order by v.id
    for update of v
  loop
    if not r.active then raise exception 'produto indisponível: %', r.name using errcode = 'P0001'; end if;
    if r.qty < 1 or r.qty > 10 then raise exception 'quantidade inválida' using errcode = '22023'; end if;
    if r.stock < r.qty then raise exception 'estoque insuficiente: % (%)', r.name, r.size using errcode = 'P0002'; end if;
    v_sub := v_sub + r.price_cents * r.qty;
  end loop;

  if (select count(*) from jsonb_to_recordset(p_items) as x(variant_id uuid, qty integer)
      join public.product_variants v on v.id = x.variant_id) <> jsonb_array_length(p_items) then
    raise exception 'item não encontrado' using errcode = 'P0003';
  end if;

  if p_discount < 0 or p_discount > v_sub or p_shipping < 0 then
    raise exception 'valores inválidos' using errcode = '22023';
  end if;

  insert into public.orders (access_token_hash, user_id, status, payment_method, customer, shipping_address,
                             subtotal, discount, shipping, total, coupon_code, expires_at, client_hash)
  values (p_token_hash, p_user_id,
          case when p_method = 'whatsapp' then 'aguardando_whatsapp'::public.order_status else 'aguardando_pagamento'::public.order_status end,
          p_method, p_customer, p_address, v_sub, p_discount, p_shipping, v_sub - p_discount + p_shipping,
          nullif(upper(p_coupon), ''), now() + p_hold, p_client_hash)
  returning id, code into v_order, v_code;

  insert into public.order_items (order_id, product_id, variant_id, name, size, unit_price_cents, qty)
  select v_order, p.id, v.id, p.name, v.size, p.price_cents, x.qty
  from jsonb_to_recordset(p_items) as x(variant_id uuid, qty integer)
  join public.product_variants v on v.id = x.variant_id
  join public.products p on p.id = v.product_id;

  update public.product_variants v set stock = v.stock - x.qty
  from jsonb_to_recordset(p_items) as x(variant_id uuid, qty integer)
  where v.id = x.variant_id;

  if p_coupon is not null and p_coupon <> '' then
    -- revalida e consome o uso na mesma operação (sem janela de corrida)
    update public.coupons set used_count = used_count + 1
    where code = p_coupon::extensions.citext and active
      and (max_uses is null or used_count < max_uses)
      and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now());
    if not found then raise exception 'cupom esgotado' using errcode = 'P0006'; end if;
  end if;

  return query select v_order, v_code, v_sub, v_sub - p_discount + p_shipping;
end;
$$;

-- Marca pedido como pago, conferindo o valor. Idempotente.
create or replace function public.mark_order_paid(p_order uuid, p_provider text, p_payment_id text, p_amount integer)
returns text
language plpgsql security definer set search_path = ''
as $$
declare o record;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then return 'not_found'; end if;
  if o.status in ('pago', 'separando', 'enviado', 'entregue') then return 'already_paid'; end if;
  if exists (select 1 from public.orders x where x.payment_method = o.payment_method and x.provider_payment_id = p_payment_id and x.id <> p_order) then
    update public.orders set admin_note = left(coalesce(admin_note, '') || format(' [alerta] pagamento %s já usado em outro pedido', p_payment_id), 1000) where id = p_order;
    return 'payment_reused';
  end if;
  if p_amount < o.total then
    update public.orders set admin_note = left(coalesce(admin_note, '') || format(' [alerta] pagamento %s de %s centavos menor que o total', p_payment_id, p_amount), 1000) where id = p_order;
    return 'amount_mismatch';
  end if;
  -- pedido expirado que foi pago depois: re-reserva o estoque se ainda houver
  if o.status in ('expirado', 'cancelado') then
    update public.product_variants v set stock = v.stock - i.qty
    from public.order_items i where i.order_id = p_order and i.variant_id = v.id and v.stock >= i.qty;
    if o.coupon_code is not null then
      update public.coupons set used_count = used_count + 1 where code = o.coupon_code::extensions.citext;
    end if;
  end if;
  update public.orders
    set status = 'pago', paid_at = now(), provider_payment_id = p_payment_id,
        admin_note = case when o.status in ('expirado', 'cancelado')
          then left(coalesce(admin_note, '') || ' [atenção] pago depois de expirar: confira o estoque antes de enviar', 1000)
          else admin_note end
    where id = p_order;
  insert into public.order_audit (order_id, actor, old_status, new_status) values (p_order, null, o.status, 'pago');
  return 'ok';
end;
$$;

-- Libera reservas vencidas (roda a cada 5 min pelo pg_cron).
create or replace function public.release_expired_orders()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare n integer;
begin
  with expired as (
    update public.orders set status = 'expirado'
    where status in ('aguardando_pagamento', 'aguardando_whatsapp') and expires_at < now()
    returning id
  ) select count(*) into n from expired;
  return n;  -- a devolução de estoque acontece no trigger orders_status_change
end;
$$;

-- Ninguém além do servidor executa as funções sensíveis.
revoke all on function public.coupon_lookup(text) from public, anon, authenticated;
revoke all on function public.create_order(jsonb, jsonb, jsonb, public.payment_method, text, integer, integer, uuid, text, interval, text) from public, anon, authenticated;
revoke all on function public.mark_order_paid(uuid, text, text, integer) from public, anon, authenticated;
revoke all on function public.release_expired_orders() from public, anon, authenticated;
grant execute on function public.coupon_lookup(text) to service_role;
grant execute on function public.create_order(jsonb, jsonb, jsonb, public.payment_method, text, integer, integer, uuid, text, interval, text) to service_role;
grant execute on function public.mark_order_paid(uuid, text, text, integer) to service_role;
grant execute on function public.release_expired_orders() to service_role;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.on_order_status_change() from public, anon, authenticated;

-- tabelas só de leitura para o navegador (escrita apenas pelo servidor)
revoke insert, update, delete on public.order_items, public.payment_events, public.order_audit from anon, authenticated;
revoke all on public.payment_events, public.order_audit from anon;
revoke all on public.order_items from anon;

select cron.schedule('ms-release-expired-orders', '*/5 * * * *', $$select public.release_expired_orders();$$);

-- ---------- storage: fotos dos produtos ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do nothing;

create policy "product-images: admin envia" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (select public.is_admin()));
create policy "product-images: admin altera" on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and (select public.is_admin()));
create policy "product-images: admin exclui" on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (select public.is_admin()));

-- ---------- privilégios explícitos (não depende dos defaults do projeto; o RLS continua filtrando linhas) ----------
grant usage on schema public to anon, authenticated, service_role;
grant select on public.products, public.product_variants to anon, authenticated;
grant insert, update, delete on public.products, public.product_variants to authenticated;
grant select, insert, update, delete on public.coupons to authenticated;
grant select, insert, update, delete on public.addresses to authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.admins, public.order_items, public.payment_events, public.order_audit to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
revoke all on function public.touch_updated_at() from public, anon, authenticated;
