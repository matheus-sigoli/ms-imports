// POST /api/webhooks/infinitepay — a InfinitePay não assina o webhook,
// então o corpo é tratado só como "aviso": confirmamos tudo via /payment_check antes de liberar o pedido.
import { handler, send, assertMethod, rateLimit, readJson } from "../_lib/http.js";
import { requireEnv } from "../_lib/env.js";
import { rpc, insert, select } from "../_lib/db.js";
import { isUuid } from "../_lib/validate.js";
import { checkInfinitePay } from "../_lib/payments.js";

export default handler(async (req, res) => {
  assertMethod(req, "POST");
  rateLimit(req, "wh-ip", { limit: 120, windowMs: 60_000 });
  requireEnv("SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "INFINITEPAY_HANDLE");

  const b = await readJson(req, 32_768);
  const orderId = b.order_nsu, txn = String(b.transaction_nsu || ""), slug = String(b.invoice_slug || b.slug || "");
  // 400 = não tente de novo (recomendação da InfinitePay para erros)
  if (!isUuid(orderId) || !/^[\w-]{1,80}$/.test(txn) || !/^[\w-]{1,80}$/.test(slug)) return send(res, 400, { error: "payload inválido" });

  const [order] = await select(`orders?select=id,payment_method&id=eq.${orderId}`);
  if (!order || order.payment_method !== "infinitepay") return send(res, 400, { error: "pedido desconhecido" });

  const chk = await checkInfinitePay({ order_nsu: orderId, transaction_nsu: txn, slug });
  if (!chk.paid) return send(res, 200, { paid: false });

  await insert("payment_events", { provider: "infinitepay", event_key: `${txn}:paid`, order_id: orderId, payload: { slug, amount: chk.amount, paid_amount: chk.paid_amount, capture_method: String(b.capture_method || "").slice(0, 20) } }, { ignoreDuplicates: true, onConflict: "provider,event_key" });
  // `amount` é o valor original (paid_amount pode ser maior por juros de parcelamento repassados)
  const result = await rpc("mark_order_paid", { p_order: orderId, p_provider: "infinitepay", p_payment_id: txn, p_amount: chk.amount });
  send(res, 200, { result });
});
