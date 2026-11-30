// Carrinho no localStorage. Os preços aqui são só para EXIBIÇÃO:
// o servidor recalcula tudo a partir do banco no checkout (ver api/checkout.js).
import { CONFIG } from "./config.js";

const KEY = "ms_cart_v1";
export const MAX_QTY = 10;
export const MAX_UNITS = 10; // mesmo limite do servidor (create_order)
const MAX_LINES = 30;

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(data) ? data.filter((l) => l && typeof l.variant_id === "string" && Number.isInteger(l.qty)).slice(0, MAX_LINES) : [];
  } catch { return []; }
}
function save(lines) {
  localStorage.setItem(KEY, JSON.stringify(lines));
  window.dispatchEvent(new CustomEvent("cart:change", { detail: { lines } }));
}

export const cart = {
  lines: load,
  count: () => load().reduce((n, l) => n + l.qty, 0),
  add(product, variant, qty = 1) {
    const lines = load();
    const units = lines.reduce((n, l) => n + l.qty, 0);
    if (units + qty > MAX_UNITS) throw new Error(`Cada pedido aceita até ${MAX_UNITS} unidades. Para compras maiores, fale com a gente no WhatsApp.`);
    const existing = lines.find((l) => l.variant_id === variant.id);
    const cap = Math.min(MAX_QTY, variant.stock ?? MAX_QTY);
    if (existing) existing.qty = Math.min(cap, existing.qty + qty);
    else {
      if (lines.length >= MAX_LINES) throw new Error("Seu carrinho atingiu o limite de itens diferentes.");
      lines.push({
        product_id: product.id, variant_id: variant.id, slug: product.slug, name: product.name,
        kind: product.kind, size: variant.size, price_cents: product.price_cents,
        image: product.images?.[0] || null, art: product.art || null, qty: Math.min(cap, qty), max: cap,
      });
    }
    save(lines);
  },
  setQty(variant_id, qty) {
    const lines = load();
    const l = lines.find((x) => x.variant_id === variant_id);
    if (!l) return;
    const others = lines.reduce((n, x) => n + (x === l ? 0 : x.qty), 0);
    l.qty = Math.max(1, Math.min(l.max ?? MAX_QTY, MAX_UNITS - others, qty));
    save(lines);
  },
  remove(variant_id) { save(load().filter((l) => l.variant_id !== variant_id)); },
  clear() { save([]); localStorage.removeItem("ms_coupon"); },
  subtotal: () => load().reduce((n, l) => n + l.price_cents * l.qty, 0),
};

export function shippingFor(subtotal) {
  if (subtotal <= 0) return 0;
  return subtotal >= CONFIG.FREE_SHIPPING_MIN_CENTS ? 0 : CONFIG.FLAT_SHIPPING_CENTS;
}
