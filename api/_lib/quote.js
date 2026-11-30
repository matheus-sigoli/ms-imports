// Monta o orçamento do pedido a partir do BANCO (nunca dos preços enviados pelo navegador).
import { select, rpc } from "./db.js";
import { env } from "./env.js";
import { HttpError } from "./http.js";
import { computeTotals } from "../../assets/js/pricing.js";

export async function quote(items, couponCode) {
  const ids = items.map((i) => i.variant_id).join(",");
  const rows = await select(`product_variants?select=id,size,stock,product:products(id,name,price_cents,active)&id=in.(${ids})`);
  const byId = new Map(rows.map((r) => [r.id, r]));

  const lines = items.map((i) => {
    const v = byId.get(i.variant_id);
    if (!v || !v.product?.active) throw new HttpError(409, "Um dos produtos do carrinho não está mais disponível. Atualize o carrinho.");
    if (v.stock < i.qty) throw new HttpError(409, `Estoque insuficiente para ${v.product.name} (${v.size}). Disponível: ${v.stock}.`, { variant_id: v.id, available: v.stock });
    return { variant_id: v.id, name: v.product.name, size: v.size, qty: i.qty, unit_price_cents: v.product.price_cents };
  });

  let coupon = null;
  if (couponCode) {
    const [c] = await rpc("coupon_lookup", { p_code: couponCode });
    if (!c) throw new HttpError(422, "Cupom inválido ou expirado.", { fields: { coupon: "Cupom inválido ou expirado." } });
    coupon = c;
  }
  const totals = computeTotals(lines, coupon, { freeShippingMin: env.FREE_SHIPPING_MIN_CENTS, flatShipping: env.FLAT_SHIPPING_CENTS });
  if (totals.couponError) throw new HttpError(422, totals.couponError, { fields: { coupon: totals.couponError } });
  return { lines, coupon, totals };
}
