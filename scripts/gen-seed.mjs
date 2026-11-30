// Gera supabase/seed.sql a partir dos produtos de demonstração.  Uso: node scripts/gen-seed.mjs
import { writeFileSync } from "node:fs";
import { DEMO_PRODUCTS } from "../assets/js/demo-data.js";
const q = (s) => (s == null ? "null" : `'${String(s).replace(/'/g, "''")}'`);
let sql = "-- Produtos de exemplo (gerado por scripts/gen-seed.mjs). Rode depois da migração.\n";
for (const p of DEMO_PRODUCTS) {
  sql += `with p as (insert into public.products (slug,name,kind,line,description,price_cents,compare_at_cents,art,featured)
  values (${q(p.slug)},${q(p.name)},${q(p.kind)},${q(p.line)},${q(p.description)},${p.price_cents},${p.compare_at_cents ?? "null"},${q(JSON.stringify(p.art))}::jsonb,${p.featured})
  on conflict (slug) do nothing returning id)
insert into public.product_variants (product_id,size,stock,sku) select p.id, v.size, v.stock, v.sku from p, (values ${p.variants.map((v) => `(${q(v.size)},${v.stock},${q(`${p.slug}-${v.size}`.toUpperCase())})`).join(",")}) as v(size,stock,sku);\n`;
}
sql += "\ninsert into public.coupons (code, kind, value, min_subtotal_cents) values ('BEMVINDO10','percent',10,0), ('FRETE0','shipping',0,20000) on conflict do nothing;\n";
sql += "\n-- Para tornar alguém admin (depois de criar a conta no site):\n-- insert into public.admins (user_id) select id from auth.users where email = 'seu-email@exemplo.com';\n";
writeFileSync(new URL("../supabase/seed.sql", import.meta.url), sql);
console.log("seed.sql gerado:", DEMO_PRODUCTS.length, "produtos");
