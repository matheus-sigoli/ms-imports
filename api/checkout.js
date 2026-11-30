// POST /api/checkout — cria o pedido e devolve o link de pagamento (ou do WhatsApp).
import { handler, send, assertMethod, assertSameOrigin, rateLimit, readJson, HttpError, clientIp } from "./_lib/http.js";
import { env, requireEnv } from "./_lib/env.js";
import { rpc, update, userFromRequest } from "./_lib/db.js";
import { validateCheckout } from "./_lib/validate.js";
import { quote } from "./_lib/quote.js";
import { newToken, hashToken } from "./_lib/token.js";
import { createMercadoPagoPreference, createInfinitePayLink, whatsappLink } from "./_lib/payments.js";

const PG_ERRORS = { P0001: 409, P0002: 409, P0003: 409, P0004: 429, P0005: 400, P0006: 422, 22023: 400 };

export default handler(async (req, res) => {
  assertMethod(req, "POST");
  assertSameOrigin(req);
  rateLimit(req, "checkout", { limit: 8, windowMs: 60_000 });
  requireEnv("SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "SITE_URL");

  const input = validateCheckout(await readJson(req));
  if (input.method === "mercadopago") requireEnv("MP_ACCESS_TOKEN");
  if (input.method === "infinitepay") requireEnv("INFINITEPAY_HANDLE");
  if (input.method === "whatsapp") requireEnv("WHATSAPP_NUMBER");

  const user = await userFromRequest(req).catch(() => null);
  const { lines, totals } = await quote(input.items, input.coupon);
  if (totals.total < 100) throw new HttpError(400, "O valor mínimo do pedido é R$ 1,00.");

  const token = newToken();
  const hold = input.method === "whatsapp" ? env.WHATSAPP_HOLD_MINUTES : env.ORDER_HOLD_MINUTES;

  let order;
  try {
    [order] = await rpc("create_order", {
      p_items: input.items, p_customer: input.customer, p_address: input.address, p_method: input.method,
      p_coupon: input.coupon, p_discount: totals.discount, p_shipping: totals.shipping,
      p_user_id: user?.id ?? null, p_token_hash: hashToken(token), p_hold: `${hold} minutes`,
      p_client_hash: hashToken(`ip:${clientIp(req)}`),
    });
  } catch (e) {
    const status = PG_ERRORS[e.code];
    if (e.code === "P0005") throw new HttpError(400, "Cada pedido aceita até 10 unidades. Para compras maiores, fale com a gente no WhatsApp.");
    if (e.code === "P0006") throw new HttpError(422, "Esse cupom acabou de esgotar ou expirar.", { fields: { coupon: "Cupom esgotado ou expirado." } });
    if (e.code === "P0004") throw new HttpError(429, "Você já tem pedidos aguardando pagamento. Finalize um deles ou espere a reserva expirar.");
    if (status) throw new HttpError(status, /estoque/.test(e.message) ? `Acabou de esgotar: ${e.message.replace(/^.*?: /, "")}. Atualize o carrinho.` : "Seu carrinho mudou. Atualize e tente de novo.");
    throw e;
  }
  // defesa em profundidade: o banco recalculou o subtotal; se divergir do orçamento, aborta
  if (order.subtotal !== totals.subtotal || order.total !== totals.total) {
    await update(`orders?id=eq.${order.order_id}`, { status: "cancelado", admin_note: "cancelado: divergência de valores no checkout" });
    throw new HttpError(409, "Os preços mudaram enquanto você comprava. Confira o carrinho.");
  }

  let redirect;
  try {
    if (input.method === "mercadopago") redirect = await createMercadoPagoPreference({ order, items: lines, customer: input.customer, token, holdMinutes: hold });
    else if (input.method === "infinitepay") redirect = await createInfinitePayLink({ order, customer: input.customer, address: input.address, token });
    else redirect = { url: whatsappLink({ order, items: lines, customer: input.customer, address: input.address, token }), ref: null };
  } catch (e) {
    // sem link de pagamento: cancela e devolve o estoque (trigger no banco)
    await update(`orders?id=eq.${order.order_id}`, { status: "cancelado", admin_note: "cancelado: falha ao criar pagamento" }).catch(() => {});
    throw e;
  }
  if (redirect.ref) await update(`orders?id=eq.${order.order_id}`, { provider_ref: String(redirect.ref).slice(0, 120) }).catch(() => {});

  send(res, 201, { order_id: order.order_id, code: order.order_code, token, redirect_url: redirect.url, total: order.total });
});
