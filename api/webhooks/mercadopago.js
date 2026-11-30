// POST /api/webhooks/mercadopago — notificação de pagamento.
// 1) valida a assinatura HMAC; 2) busca o pagamento na API do MP (não confia no corpo);
// 3) registra o evento (idempotência); 4) marca o pedido como pago conferindo o valor.
import { handler, send, assertMethod, rateLimit, readJson } from "../_lib/http.js";
import { env, requireEnv } from "../_lib/env.js";
import { rpc, insert } from "../_lib/db.js";
import { isUuid } from "../_lib/validate.js";
import { verifyMercadoPagoSignature, getMercadoPagoPayment } from "../_lib/payments.js";

export default handler(async (req, res) => {
  assertMethod(req, "POST");
  rateLimit(req, "wh-mp", { limit: 120, windowMs: 60_000 });
  requireEnv("SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "MP_ACCESS_TOKEN", "MP_WEBHOOK_SECRET");

  const url = new URL(req.url, "http://x");
  const body = await readJson(req, 32_768).catch(() => ({}));
  const type = url.searchParams.get("type") || body.type;
  const dataId = url.searchParams.get("data.id") || body?.data?.id;

  if (!verifyMercadoPagoSignature({ signature: req.headers["x-signature"], requestId: req.headers["x-request-id"], dataId, secret: env.MP_WEBHOOK_SECRET })) {
    console.warn("[mp] assinatura inválida");
    return send(res, 401, { error: "assinatura inválida" });
  }
  if (type !== "payment" || !/^\d{1,24}$/.test(String(dataId))) return send(res, 200, { ignored: true });

  const p = await getMercadoPagoPayment(dataId);
  const orderId = p.external_reference;
  if (!isUuid(orderId)) return send(res, 200, { ignored: true });

  // registra o evento (auditoria); duplicatas são ignoradas e mark_order_paid é idempotente,
  // então um reenvio depois de uma falha parcial ainda conclui o processamento.
  await insert("payment_events", { provider: "mercadopago", event_key: `${p.id}:${p.status}`, order_id: orderId, payload: { status: p.status, status_detail: p.status_detail, amount: p.transaction_amount, method: p.payment_method_id } }, { ignoreDuplicates: true, onConflict: "provider,event_key" });

  if (p.status === "approved" && p.currency_id === "BRL") {
    const result = await rpc("mark_order_paid", { p_order: orderId, p_provider: "mercadopago", p_payment_id: String(p.id), p_amount: Math.round(Number(p.transaction_amount) * 100) });
    return send(res, 200, { result });
  }
  send(res, 200, { status: p.status });
});
