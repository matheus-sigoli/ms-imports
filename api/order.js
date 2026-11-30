// GET /api/order?id=...&t=... — consulta pública do pedido protegida por token.
// Opcional: transaction_nsu & slug (retorno da InfinitePay) para confirmar o pagamento na hora.
import { handler, send, assertMethod, rateLimit, HttpError } from "./_lib/http.js";
import { requireEnv } from "./_lib/env.js";
import { select, rpc, insert } from "./_lib/db.js";
import { isUuid } from "./_lib/validate.js";
import { hashToken, safeEqualHex } from "./_lib/token.js";
import { checkInfinitePay } from "./_lib/payments.js";

export default handler(async (req, res) => {
  assertMethod(req, "GET");
  rateLimit(req, "order", { limit: 60, windowMs: 60_000 });
  requireEnv("SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY");

  const url = new URL(req.url, "http://x");
  const id = url.searchParams.get("id"), t = url.searchParams.get("t") || "";
  if (!isUuid(id) || !/^[A-Za-z0-9_-]{20,64}$/.test(t)) throw new HttpError(404, "Pedido não encontrado.");

  const fields = "id,code,status,payment_method,subtotal,discount,shipping,total,tracking_code,created_at,access_token_hash,order_items(name,size,qty,unit_price_cents)";
  let [o] = await select(`orders?select=${fields}&id=eq.${id}`);
  // mesma resposta para "não existe" e "token errado": não revela quais ids existem
  if (!o || !safeEqualHex(o.access_token_hash, hashToken(t))) throw new HttpError(404, "Pedido não encontrado.");

  const txn = url.searchParams.get("transaction_nsu"), slug = url.searchParams.get("slug");
  if (o.status === "aguardando_pagamento" && o.payment_method === "infinitepay" && txn && slug && /^[\w-]{1,80}$/.test(txn) && /^[\w-]{1,80}$/.test(slug)) {
    const chk = await checkInfinitePay({ order_nsu: o.id, transaction_nsu: txn, slug }).catch(() => ({ paid: false }));
    if (chk.paid) {
      await insert("payment_events", { provider: "infinitepay", event_key: `${txn}:paid`, order_id: o.id, payload: { via: "redirect", slug } }, { ignoreDuplicates: true, onConflict: "provider,event_key" });
      await rpc("mark_order_paid", { p_order: o.id, p_provider: "infinitepay", p_payment_id: txn, p_amount: chk.amount });
      [o] = await select(`orders?select=${fields}&id=eq.${id}`);
    }
  }

  send(res, 200, {
    id: o.id, code: o.code, status: o.status, method: o.payment_method, created_at: o.created_at,
    subtotal: o.subtotal, discount: o.discount, shipping: o.shipping, total: o.total, tracking_code: o.tracking_code,
    items: o.order_items,
  });
});
