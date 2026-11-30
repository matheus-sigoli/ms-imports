-- Produtos de exemplo (gerado por scripts/gen-seed.mjs). Rode depois da migração.
with p as (insert into public.products (slug,name,kind,line,description,price_cents,compare_at_cents,art,featured)
  values ('camisa-brasil-i-2026','Camisa Brasil I 2026 Torcedor','camisa','selecoes','Modelo torcedor com tecido leve de secagem rápida, gola careca com ribana verde e acabamento conferido peça por peça.',24990,29990,'{"base":"#ffd21f","accent":"#ffd21f","trim":"#1fa24a","pattern":"solid"}'::jsonb,true)
  on conflict (slug) do nothing returning id)
insert into public.product_variants (product_id,size,stock,sku) select p.id, v.size, v.stock, v.sku from p, (values ('P',2,'CAMISA-BRASIL-I-2026-P'),('M',9,'CAMISA-BRASIL-I-2026-M'),('G',10,'CAMISA-BRASIL-I-2026-G'),('GG',11,'CAMISA-BRASIL-I-2026-GG'),('XGG',12,'CAMISA-BRASIL-I-2026-XGG')) as v(size,stock,sku);
with p as (insert into public.products (slug,name,kind,line,description,price_cents,compare_at_cents,art,featured)
  values ('camisa-brasil-ii-2026','Camisa Brasil II 2026 Torcedor','camisa','selecoes','A camisa azul do segundo uniforme. Tecido respirável e detalhes em amarelo nas mangas e na barra.',24990,null,'{"base":"#1e3a8a","accent":"#1e3a8a","trim":"#ffd21f","pattern":"solid"}'::jsonb,true)
  on conflict (slug) do nothing returning id)
insert into public.product_variants (product_id,size,stock,sku) select p.id, v.size, v.stock, v.sku from p, (values ('P',8,'CAMISA-BRASIL-II-2026-P'),('M',9,'CAMISA-BRASIL-II-2026-M'),('G',10,'CAMISA-BRASIL-II-2026-G'),('GG',11,'CAMISA-BRASIL-II-2026-GG'),('XGG',12,'CAMISA-BRASIL-II-2026-XGG')) as v(size,stock,sku);
with p as (insert into public.products (slug,name,kind,line,description,price_cents,compare_at_cents,art,featured)
  values ('camisa-retro-1970','Camisa Retrô 1970 Amarela','camisa','retro','Releitura da clássica de 1970 em algodão com toque macio, gola polo verde e corte reto.',21990,null,'{"base":"#f7c900","accent":"#f7c900","trim":"#0f7a37","pattern":"solid"}'::jsonb,true)
  on conflict (slug) do nothing returning id)
insert into public.product_variants (product_id,size,stock,sku) select p.id, v.size, v.stock, v.sku from p, (values ('P',8,'CAMISA-RETRO-1970-P'),('M',9,'CAMISA-RETRO-1970-M'),('G',10,'CAMISA-RETRO-1970-G'),('GG',2,'CAMISA-RETRO-1970-GG'),('XGG',12,'CAMISA-RETRO-1970-XGG')) as v(size,stock,sku);
with p as (insert into public.products (slug,name,kind,line,description,price_cents,compare_at_cents,art,featured)
  values ('camisa-retro-1994','Camisa Retrô 1994 Tetra','camisa','retro','Inspirada no uniforme do tetra, com faixa verde no peito e punhos azuis.',21990,null,'{"base":"#ffd21f","accent":"#1fa24a","trim":"#1e3a8a","pattern":"band"}'::jsonb,false)
  on conflict (slug) do nothing returning id)
insert into public.product_variants (product_id,size,stock,sku) select p.id, v.size, v.stock, v.sku from p, (values ('P',8,'CAMISA-RETRO-1994-P'),('M',9,'CAMISA-RETRO-1994-M'),('G',10,'CAMISA-RETRO-1994-G'),('GG',11,'CAMISA-RETRO-1994-GG'),('XGG',12,'CAMISA-RETRO-1994-XGG')) as v(size,stock,sku);
with p as (insert into public.products (slug,name,kind,line,description,price_cents,compare_at_cents,art,featured)
  values ('camisa-retro-1982','Camisa Retrô 1982 Seleção','camisa','retro','Para quem viu (ou queria ter visto) aquele time jogar. Algodão, gola V e escudo bordado.',19990,23990,'{"base":"#ffcf00","accent":"#ffcf00","trim":"#1a8f43","pattern":"solid"}'::jsonb,false)
  on conflict (slug) do nothing returning id)
insert into public.product_variants (product_id,size,stock,sku) select p.id, v.size, v.stock, v.sku from p, (values ('P',8,'CAMISA-RETRO-1982-P'),('M',2,'CAMISA-RETRO-1982-M'),('G',2,'CAMISA-RETRO-1982-G'),('GG',11,'CAMISA-RETRO-1982-GG'),('XGG',12,'CAMISA-RETRO-1982-XGG')) as v(size,stock,sku);
with p as (insert into public.products (slug,name,kind,line,description,price_cents,compare_at_cents,art,featured)
  values ('camisa-argentina-i-2026','Camisa Argentina I 2026','camisa','selecoes','Listras verticais celestes e brancas, tecido de malha dupla e numeração disponível sob encomenda.',25990,null,'{"base":"#e9f3fb","accent":"#7fb7e3","trim":"#13245c","pattern":"stripes"}'::jsonb,false)
  on conflict (slug) do nothing returning id)
insert into public.product_variants (product_id,size,stock,sku) select p.id, v.size, v.stock, v.sku from p, (values ('P',8,'CAMISA-ARGENTINA-I-2026-P'),('M',9,'CAMISA-ARGENTINA-I-2026-M'),('G',10,'CAMISA-ARGENTINA-I-2026-G'),('GG',11,'CAMISA-ARGENTINA-I-2026-GG'),('XGG',12,'CAMISA-ARGENTINA-I-2026-XGG')) as v(size,stock,sku);
with p as (insert into public.products (slug,name,kind,line,description,price_cents,compare_at_cents,art,featured)
  values ('camisa-alvinegra-26-27','Camisa Alvinegra Listrada 26/27','camisa','temporada','Temporada 26/27. Listras finas, gola em V e tecido com tecnologia de controle de suor.',23990,null,'{"base":"#f2f2f2","accent":"#151515","trim":"#151515","pattern":"stripes"}'::jsonb,true)
  on conflict (slug) do nothing returning id)
insert into public.product_variants (product_id,size,stock,sku) select p.id, v.size, v.stock, v.sku from p, (values ('P',8,'CAMISA-ALVINEGRA-26-27-P'),('M',9,'CAMISA-ALVINEGRA-26-27-M'),('G',10,'CAMISA-ALVINEGRA-26-27-G'),('GG',11,'CAMISA-ALVINEGRA-26-27-GG'),('XGG',12,'CAMISA-ALVINEGRA-26-27-XGG')) as v(size,stock,sku);
with p as (insert into public.products (slug,name,kind,line,description,price_cents,compare_at_cents,art,featured)
  values ('camisa-tricolor-26-27','Camisa Tricolor Faixa 26/27','camisa','temporada','Faixa diagonal no peito e detalhes pretos. Corte regular, ideal para usar no estádio ou no dia a dia.',23990,null,'{"base":"#f4f4f4","accent":"#c8102e","trim":"#111111","pattern":"sash"}'::jsonb,false)
  on conflict (slug) do nothing returning id)
insert into public.product_variants (product_id,size,stock,sku) select p.id, v.size, v.stock, v.sku from p, (values ('P',8,'CAMISA-TRICOLOR-26-27-P'),('M',9,'CAMISA-TRICOLOR-26-27-M'),('G',10,'CAMISA-TRICOLOR-26-27-G'),('GG',11,'CAMISA-TRICOLOR-26-27-GG'),('XGG',12,'CAMISA-TRICOLOR-26-27-XGG')) as v(size,stock,sku);
with p as (insert into public.products (slug,name,kind,line,description,price_cents,compare_at_cents,art,featured)
  values ('camisa-verdao-26-27','Camisa Verde e Branca 26/27','camisa','temporada','Verde profundo com detalhes brancos na gola e nas mangas. Temporada 26/27.',23990,null,'{"base":"#0f6b3a","accent":"#0f6b3a","trim":"#f4f4f4","pattern":"solid"}'::jsonb,false)
  on conflict (slug) do nothing returning id)
insert into public.product_variants (product_id,size,stock,sku) select p.id, v.size, v.stock, v.sku from p, (values ('P',8,'CAMISA-VERDAO-26-27-P'),('M',9,'CAMISA-VERDAO-26-27-M'),('G',10,'CAMISA-VERDAO-26-27-G'),('GG',11,'CAMISA-VERDAO-26-27-GG'),('XGG',2,'CAMISA-VERDAO-26-27-XGG')) as v(size,stock,sku);
with p as (insert into public.products (slug,name,kind,line,description,price_cents,compare_at_cents,art,featured)
  values ('chuteira-campo-velocity-fg','Chuteira Campo Velocity FG','chuteira','campo','Cabedal sintético fino para toque de bola preciso e solado FG com travas cônicas para gramado natural.',49990,59990,'{"base":"#ffd21f","accent":"#1e3a8a","sole":"#1fa24a","kind":"campo"}'::jsonb,true)
  on conflict (slug) do nothing returning id)
insert into public.product_variants (product_id,size,stock,sku) select p.id, v.size, v.stock, v.sku from p, (values ('37',8,'CHUTEIRA-CAMPO-VELOCITY-FG-37'),('38',9,'CHUTEIRA-CAMPO-VELOCITY-FG-38'),('39',10,'CHUTEIRA-CAMPO-VELOCITY-FG-39'),('40',11,'CHUTEIRA-CAMPO-VELOCITY-FG-40'),('41',12,'CHUTEIRA-CAMPO-VELOCITY-FG-41'),('42',13,'CHUTEIRA-CAMPO-VELOCITY-FG-42'),('43',14,'CHUTEIRA-CAMPO-VELOCITY-FG-43'),('44',2,'CHUTEIRA-CAMPO-VELOCITY-FG-44')) as v(size,stock,sku);
with p as (insert into public.products (slug,name,kind,line,description,price_cents,compare_at_cents,art,featured)
  values ('chuteira-campo-control-pro-fg','Chuteira Campo Control Pro FG','chuteira','campo','Malha com textura de controle na área de chute, colarinho em knit e travas híbridas.',54990,null,'{"base":"#1e3a8a","accent":"#ffd21f","sole":"#0b1640","kind":"campo"}'::jsonb,false)
  on conflict (slug) do nothing returning id)
insert into public.product_variants (product_id,size,stock,sku) select p.id, v.size, v.stock, v.sku from p, (values ('37',8,'CHUTEIRA-CAMPO-CONTROL-PRO-FG-37'),('38',9,'CHUTEIRA-CAMPO-CONTROL-PRO-FG-38'),('39',10,'CHUTEIRA-CAMPO-CONTROL-PRO-FG-39'),('40',11,'CHUTEIRA-CAMPO-CONTROL-PRO-FG-40'),('41',12,'CHUTEIRA-CAMPO-CONTROL-PRO-FG-41'),('42',13,'CHUTEIRA-CAMPO-CONTROL-PRO-FG-42'),('43',14,'CHUTEIRA-CAMPO-CONTROL-PRO-FG-43'),('44',15,'CHUTEIRA-CAMPO-CONTROL-PRO-FG-44')) as v(size,stock,sku);
with p as (insert into public.products (slug,name,kind,line,description,price_cents,compare_at_cents,art,featured)
  values ('chuteira-society-turf-grip','Chuteira Society Turf Grip TF','chuteira','society','Solado de borracha com cravos baixos para grama sintética. Palmilha com amortecimento extra.',32990,null,'{"base":"#1fa24a","accent":"#ffd21f","sole":"#0d2218","kind":"society"}'::jsonb,true)
  on conflict (slug) do nothing returning id)
insert into public.product_variants (product_id,size,stock,sku) select p.id, v.size, v.stock, v.sku from p, (values ('37',8,'CHUTEIRA-SOCIETY-TURF-GRIP-37'),('38',9,'CHUTEIRA-SOCIETY-TURF-GRIP-38'),('39',10,'CHUTEIRA-SOCIETY-TURF-GRIP-39'),('40',11,'CHUTEIRA-SOCIETY-TURF-GRIP-40'),('41',12,'CHUTEIRA-SOCIETY-TURF-GRIP-41'),('42',13,'CHUTEIRA-SOCIETY-TURF-GRIP-42'),('43',14,'CHUTEIRA-SOCIETY-TURF-GRIP-43'),('44',15,'CHUTEIRA-SOCIETY-TURF-GRIP-44')) as v(size,stock,sku);
with p as (insert into public.products (slug,name,kind,line,description,price_cents,compare_at_cents,art,featured)
  values ('chuteira-society-street-tf','Chuteira Society Street TF','chuteira','society','Visual limpo que vai do society para a rua. Cabedal resistente à abrasão.',29990,null,'{"base":"#eef5ee","accent":"#1e3a8a","sole":"#1e3a8a","kind":"society"}'::jsonb,false)
  on conflict (slug) do nothing returning id)
insert into public.product_variants (product_id,size,stock,sku) select p.id, v.size, v.stock, v.sku from p, (values ('37',8,'CHUTEIRA-SOCIETY-STREET-TF-37'),('38',2,'CHUTEIRA-SOCIETY-STREET-TF-38'),('39',2,'CHUTEIRA-SOCIETY-STREET-TF-39'),('40',11,'CHUTEIRA-SOCIETY-STREET-TF-40'),('41',12,'CHUTEIRA-SOCIETY-STREET-TF-41'),('42',13,'CHUTEIRA-SOCIETY-STREET-TF-42'),('43',14,'CHUTEIRA-SOCIETY-STREET-TF-43'),('44',15,'CHUTEIRA-SOCIETY-STREET-TF-44')) as v(size,stock,sku);
with p as (insert into public.products (slug,name,kind,line,description,price_cents,compare_at_cents,art,featured)
  values ('chuteira-futsal-indoor-touch','Chuteira Futsal Indoor Touch IC','chuteira','futsal','Sola de borracha natural que não marca a quadra e biqueira reforçada para o toque de bico.',27990,null,'{"base":"#0b1640","accent":"#ffd21f","sole":"#d9c9a3","kind":"futsal"}'::jsonb,false)
  on conflict (slug) do nothing returning id)
insert into public.product_variants (product_id,size,stock,sku) select p.id, v.size, v.stock, v.sku from p, (values ('37',8,'CHUTEIRA-FUTSAL-INDOOR-TOUCH-37'),('38',9,'CHUTEIRA-FUTSAL-INDOOR-TOUCH-38'),('39',10,'CHUTEIRA-FUTSAL-INDOOR-TOUCH-39'),('40',11,'CHUTEIRA-FUTSAL-INDOOR-TOUCH-40'),('41',12,'CHUTEIRA-FUTSAL-INDOOR-TOUCH-41'),('42',13,'CHUTEIRA-FUTSAL-INDOOR-TOUCH-42'),('43',14,'CHUTEIRA-FUTSAL-INDOOR-TOUCH-43'),('44',15,'CHUTEIRA-FUTSAL-INDOOR-TOUCH-44')) as v(size,stock,sku);
with p as (insert into public.products (slug,name,kind,line,description,price_cents,compare_at_cents,art,featured)
  values ('chuteira-futsal-quadra-pro','Chuteira Futsal Quadra Pro IC','chuteira','futsal','Leve, com cabedal em couro sintético macio e entressola de EVA para giros rápidos.',31990,null,'{"base":"#ffd21f","accent":"#0b1640","sole":"#e8dcc0","kind":"futsal"}'::jsonb,false)
  on conflict (slug) do nothing returning id)
insert into public.product_variants (product_id,size,stock,sku) select p.id, v.size, v.stock, v.sku from p, (values ('37',8,'CHUTEIRA-FUTSAL-QUADRA-PRO-37'),('38',9,'CHUTEIRA-FUTSAL-QUADRA-PRO-38'),('39',10,'CHUTEIRA-FUTSAL-QUADRA-PRO-39'),('40',11,'CHUTEIRA-FUTSAL-QUADRA-PRO-40'),('41',2,'CHUTEIRA-FUTSAL-QUADRA-PRO-41'),('42',13,'CHUTEIRA-FUTSAL-QUADRA-PRO-42'),('43',14,'CHUTEIRA-FUTSAL-QUADRA-PRO-43'),('44',15,'CHUTEIRA-FUTSAL-QUADRA-PRO-44')) as v(size,stock,sku);

insert into public.coupons (code, kind, value, min_subtotal_cents) values ('BEMVINDO10','percent',10,0), ('FRETE0','shipping',0,20000) on conflict do nothing;

-- Para tornar alguém admin (depois de criar a conta no site):
-- insert into public.admins (user_id) select id from auth.users where email = 'seu-email@exemplo.com';
