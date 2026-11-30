// Regras de preço compartilhadas entre front (exibição) e servidor (cobrança).
// O servidor é a fonte da verdade: ele chama esta mesma função com preços lidos do banco.

/**
 * @param {{unit_price_cents:number, qty:number}[]} lines
 * @param {{kind:'percent'|'fixed'|'shipping', value:number, min_subtotal_cents?:number}|null} coupon
 * @param {{freeShippingMin:number, flatShipping:number}} rules
 */
export function computeTotals(lines, coupon, rules) {
  const subtotal = lines.reduce((n, l) => n + Math.round(l.unit_price_cents) * l.qty, 0);
  let shipping = subtotal === 0 ? 0 : subtotal >= rules.freeShippingMin ? 0 : rules.flatShipping;
  let discount = 0;
  let couponError = null;

  if (coupon) {
    if (subtotal < (coupon.min_subtotal_cents || 0)) {
      couponError = `Esse cupom vale para compras a partir de ${(coupon.min_subtotal_cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}.`;
    } else if (coupon.kind === "percent") {
      const pct = Math.min(90, Math.max(0, coupon.value)); // trava de segurança: nunca mais de 90%
      discount = Math.floor((subtotal * pct) / 100);
    } else if (coupon.kind === "fixed") {
      discount = Math.min(subtotal, Math.max(0, Math.round(coupon.value)));
    } else if (coupon.kind === "shipping") {
      shipping = 0;
    }
  }
  const total = Math.max(0, subtotal - discount + shipping);
  return { subtotal, discount, shipping, total, couponError };
}
