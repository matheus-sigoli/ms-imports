// POST /api/coupon — confere um cupom contra o carrinho e devolve só as regras necessárias para exibir o desconto.
import { handler, send, assertMethod, assertSameOrigin, rateLimit, readJson } from "./_lib/http.js";
import { requireEnv } from "./_lib/env.js";
import { validateItems, validateCoupon } from "./_lib/validate.js";
import { quote } from "./_lib/quote.js";

export default handler(async (req, res) => {
  assertMethod(req, "POST");
  assertSameOrigin(req);
  // limite baixo: dificulta adivinhar códigos por força bruta
  rateLimit(req, "coupon", { limit: 10, windowMs: 10 * 60_000 });
  requireEnv("SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY");

  const body = await readJson(req, 8192);
  const code = validateCoupon(body.code);
  const { coupon, totals } = await quote(validateItems(body.items), code);
  send(res, 200, { kind: coupon.kind, value: coupon.value, min_subtotal_cents: coupon.min_subtotal_cents, discount: totals.discount, shipping: totals.shipping, total: totals.total });
});
