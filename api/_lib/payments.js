// Integrações de pagamento: Mercado Pago (Checkout Pro), InfinitePay (Checkout Integrado) e WhatsApp.
import crypto from "node:crypto";
import { env } from "./env.js";
import { HttpError } from "./http.js";

const brl = (c) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const timeout = (ms) => AbortSignal.timeout(ms);

export const orderUrl = (id, token) => `${env.SITE_URL}/pedido.html?id=${encodeURIComponent(id)}&t=${encodeURIComponent(token)}`;

// ---------- Mercado Pago ----------
export async function createMercadoPagoPreference({ order, items, customer, token, holdMinutes }) {
  const back = orderUrl(order.order_id, token);
  const body = {
    // um único item com o total já calculado no servidor: evita divergência de arredondamento e de desconto
    items: [{ id: order.order_code, title: `Pedido ${order.order_code} — MS IMPORTS`, description: items.map((i) => `${i.qty}x ${i.name} (${i.size})`).join(", ").slice(0, 250), quantity: 1, currency_id: "BRL", unit_price: order.total / 100 }],
    payer: { name: customer.name, email: customer.email },
    external_reference: order.order_id,
    notification_url: `${env.SITE_URL}/api/webhooks/mercadopago`,
    back_urls: { success: back, pending: back, failure: back },
    auto_return: "approved",
    statement_descriptor: "MSIMPORTS",
    payment_methods: { installments: 12 },
    expires: true,
    expiration_date_to: new Date(Date.now() + holdMinutes * 60_000).toISOString(),
    metadata: { order_code: order.order_code },
  };
  const res = await fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.MP_ACCESS_TOKEN}`, "Content-Type": "application/json", "X-Idempotency-Key": order.order_id },
    body: JSON.stringify(body),
    signal: timeout(10_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.init_point) {
    console.error("[mp] preferência falhou", res.status, data?.message);
    throw new HttpError(502, "Não foi possível abrir o Mercado Pago agora. Tente de novo ou escolha outra forma de pagamento.");
  }
  return { url: data.init_point, ref: data.id };
}

export async function getMercadoPagoPayment(id) {
  const res = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${env.MP_ACCESS_TOKEN}` }, signal: timeout(10_000),
  });
  if (!res.ok) throw new Error(`mp payment ${res.status}`);
  return res.json();
}

/**
 * Valida a assinatura x-signature do Mercado Pago.
 * manifest = "id:{data.id};request-id:{x-request-id};ts:{ts};"  → HMAC-SHA256 com a "assinatura secreta" do painel.
 */
export function verifyMercadoPagoSignature({ signature, requestId, dataId, secret }) {
  if (!signature || !secret || !dataId) return false;
  const parts = Object.fromEntries(String(signature).split(",").map((kv) => kv.split("=").map((s) => s.trim())));
  const { ts, v1 } = parts;
  if (!ts || !v1 || !/^[0-9a-f]{64}$/i.test(v1)) return false;
  const id = /^[a-z0-9]+$/i.test(dataId) ? String(dataId).toLowerCase() : dataId;
  let manifest = `id:${id};`;
  if (requestId) manifest += `request-id:${requestId};`;
  manifest += `ts:${ts};`;
  const expected = crypto.createHmac("sha256", secret).update(manifest).digest("hex");
  const a = Buffer.from(expected, "hex"), b = Buffer.from(v1, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// ---------- InfinitePay ----------
export async function createInfinitePayLink({ order, customer, address, token }) {
  const body = {
    handle: env.INFINITEPAY_HANDLE,
    order_nsu: order.order_id,
    items: [{ quantity: 1, price: order.total, description: `Pedido ${order.order_code} - MS IMPORTS` }],
    redirect_url: orderUrl(order.order_id, token),
    webhook_url: `${env.SITE_URL}/api/webhooks/infinitepay`,
    customer: { name: customer.name, email: customer.email, phone_number: `+55${customer.phone}` },
    address: { cep: address.cep, street: address.street, number: address.number, neighborhood: address.neighborhood, city: address.city, state: address.state, complement: address.complement || undefined },
  };
  const res = await fetch("https://api.checkout.infinitepay.io/links", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(env.INFINITEPAY_API_KEY ? { "X-Api-Key": env.INFINITEPAY_API_KEY } : {}) },
    body: JSON.stringify(body),
    signal: timeout(10_000),
  });
  const data = await res.json().catch(() => ({}));
  const url = data.url || data.link || data.checkout_url;
  if (!res.ok || !url) {
    console.error("[infinitepay] link falhou", res.status, data?.message || data?.error);
    throw new HttpError(502, "Não foi possível abrir a InfinitePay agora. Tente de novo ou escolha outra forma de pagamento.");
  }
  return { url, ref: data.slug || data.invoice_slug || null };
}

/** Confirma no servidor da InfinitePay se o pagamento existe e foi pago (o webhook não tem assinatura). */
export async function checkInfinitePay({ order_nsu, transaction_nsu, slug }) {
  const res = await fetch("https://api.checkout.infinitepay.io/payment_check", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(env.INFINITEPAY_API_KEY ? { "X-Api-Key": env.INFINITEPAY_API_KEY } : {}) },
    body: JSON.stringify({ handle: env.INFINITEPAY_HANDLE, order_nsu, transaction_nsu, slug }),
    signal: timeout(10_000),
  });
  const data = await res.json().catch(() => ({}));
  return { paid: res.ok && data.success === true && data.paid === true, amount: Number(data.amount) || 0, paid_amount: Number(data.paid_amount) || 0 };
}

// ---------- WhatsApp ----------
export function whatsappLink({ order, items, customer, address, token }) {
  const lines = [
    `Olá! Quero finalizar o pedido *${order.order_code}* na MS IMPORTS.`,
    "",
    ...items.map((i) => `• ${i.qty}x ${i.name} — tam. ${i.size} — ${brl(i.unit_price_cents * i.qty)}`),
    "",
    `Total: *${brl(order.total)}*`,
    `Nome: ${customer.name}`,
    `Entrega: ${address.street}, ${address.number} — ${address.city}/${address.state}`,
    "",
    `Acompanhar: ${orderUrl(order.order_id, token)}`,
  ];
  return `https://wa.me/${env.WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
}
