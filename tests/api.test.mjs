// Testes da API com fetch simulado. Rodar: npm test
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

Object.assign(process.env, {
  SITE_URL: "https://loja.test", SUPABASE_URL: "https://db.test", SUPABASE_SERVICE_ROLE_KEY: "srv", SUPABASE_ANON_KEY: "anon",
  MP_ACCESS_TOKEN: "mp", MP_WEBHOOK_SECRET: "segredo", INFINITEPAY_HANDLE: "msimports", WHATSAPP_NUMBER: "5511999999999", NODE_ENV: "production",
});

const { computeTotals } = await import("../assets/js/pricing.js");
const { validateCheckout } = await import("../api/_lib/validate.js");
const { verifyMercadoPagoSignature } = await import("../api/_lib/payments.js");
const checkout = (await import("../api/checkout.js")).default;
const mpWebhook = (await import("../api/webhooks/mercadopago.js")).default;
const ipWebhook = (await import("../api/webhooks/infinitepay.js")).default;
const orderApi = (await import("../api/order.js")).default;
const { hashToken } = await import("../api/_lib/token.js");

const V1 = "11111111-1111-4111-8111-111111111111";
const ORDER = "22222222-2222-4222-8222-222222222222";
const RULES = { freeShippingMin: 39900, flatShipping: 2490 };

// ---------- mocks ----------
let calls = [], routes = [];
const route = (match, reply) => routes.push({ match, reply });
globalThis.fetch = async (url, init = {}) => {
  url = String(url); calls.push({ url, init });
  const r = routes.find((x) => x.match(url, init));
  if (!r) return new Response(JSON.stringify({ message: `sem rota: ${url}` }), { status: 500 });
  const { status = 200, body } = typeof r.reply === "function" ? r.reply(url, init) : r.reply;
  return new Response(body === undefined || status === 204 ? null : JSON.stringify(body), { status });
};
let ipCounter = 0;
function call(fn, { method = "POST", url = "/api/x", body, headers = {} } = {}) {
  return new Promise((resolve) => {
    const req = { method, url, body, headers: { "content-type": "application/json", origin: "https://loja.test", "x-real-ip": `10.0.0.${++ipCounter % 250}`, ...headers }, socket: {} };
    const res = { statusCode: 200, headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(s) { resolve({ status: this.statusCode, body: JSON.parse(s) }); } };
    fn(req, res);
  });
}
const goodBody = (o = {}) => ({
  items: [{ variant_id: V1, qty: 2 }],
  customer: { name: "Ana Souza", email: "ana@exemplo.com", phone: "11912345678" },
  address: { cep: "06454000", street: "Rua A", number: "10", complement: "", neighborhood: "Centro", city: "Barueri", state: "SP" },
  method: "mercadopago", coupon: null, ...o,
});
beforeEach(() => {
  calls = []; routes = [];
  route((u) => u.includes("/rest/v1/product_variants"), { body: [{ id: V1, size: "M", stock: 5, product: { id: "p", name: "Camisa X", price_cents: 24990, active: true } }] });
  route((u) => u.includes("/rpc/create_order"), (u, i) => {
    const a = JSON.parse(i.body); const sub = 24990 * 2;
    return { body: [{ order_id: ORDER, order_code: "MS1001", subtotal: sub, total: sub - a.p_discount + a.p_shipping }] };
  });
  route((u, i) => u.includes("/rest/v1/orders") && i.method === "PATCH", { status: 204 });
  route((u) => u.includes("api.mercadopago.com/checkout/preferences"), { status: 201, body: { id: "pref1", init_point: "https://mp.test/pay" } });
});

// ---------- preços ----------
test("frete grátis acima do mínimo e cobrado abaixo", () => {
  assert.equal(computeTotals([{ unit_price_cents: 39900, qty: 1 }], null, RULES).shipping, 0);
  assert.equal(computeTotals([{ unit_price_cents: 20000, qty: 1 }], null, RULES).total, 22490);
});
test("cupom percentual tem teto de 90% e respeita mínimo", () => {
  assert.equal(computeTotals([{ unit_price_cents: 10000, qty: 1 }], { kind: "percent", value: 100 }, RULES).discount, 9000);
  assert.ok(computeTotals([{ unit_price_cents: 10000, qty: 1 }], { kind: "percent", value: 10, min_subtotal_cents: 50000 }, RULES).couponError);
});
test("cupom fixo nunca deixa o total negativo", () => {
  const t = computeTotals([{ unit_price_cents: 5000, qty: 1 }], { kind: "fixed", value: 999999 }, RULES);
  assert.equal(t.discount, 5000); assert.ok(t.total >= 0);
});

// ---------- validação ----------
test("validação rejeita quantidade fora do limite, UF e honeypot", () => {
  assert.throws(() => validateCheckout(goodBody({ items: [{ variant_id: V1, qty: 50 }] })), /inválido/);
  assert.throws(() => validateCheckout(goodBody({ address: { ...goodBody().address, state: "XX" } })), /Confira/);
  assert.throws(() => validateCheckout(goodBody({ website: "spam" })), /processar/);
  assert.throws(() => validateCheckout(goodBody({ items: [{ variant_id: "1 or 1=1", qty: 1 }] })), /inválido/);
});
test("validação junta itens repetidos e remove caracteres de controle", () => {
  const v = validateCheckout(goodBody({ items: [{ variant_id: V1, qty: 4 }, { variant_id: V1, qty: 4 }], customer: { name: "Ana\u0000 Souza", email: "ANA@exemplo.com", phone: "(11) 91234-5678" } }));
  assert.deepEqual(v.items, [{ variant_id: V1, qty: 8 }]);
  assert.throws(() => validateCheckout(goodBody({ items: [{ variant_id: V1, qty: 6 }, { variant_id: "33333333-3333-4333-8333-333333333333", qty: 6 }] })), /10 unidades/);
  assert.equal(v.customer.email, "ana@exemplo.com"); assert.equal(v.customer.phone, "11912345678");
});

// ---------- assinatura MP ----------
test("assinatura do Mercado Pago: aceita a válida e recusa adulterada", () => {
  const ts = "1700000000", manifest = `id:123;request-id:req-1;ts:${ts};`;
  const v1 = crypto.createHmac("sha256", "segredo").update(manifest).digest("hex");
  assert.equal(verifyMercadoPagoSignature({ signature: `ts=${ts},v1=${v1}`, requestId: "req-1", dataId: "123", secret: "segredo" }), true);
  assert.equal(verifyMercadoPagoSignature({ signature: `ts=${ts},v1=${v1}`, requestId: "req-1", dataId: "124", secret: "segredo" }), false);
  assert.equal(verifyMercadoPagoSignature({ signature: "ts=1,v1=zz", requestId: "x", dataId: "1", secret: "segredo" }), false);
});

// ---------- checkout ----------
test("checkout usa o preço do banco, não o do navegador", async () => {
  const r = await call(checkout, { body: goodBody({ items: [{ variant_id: V1, qty: 2, price_cents: 1 }] }) });
  assert.equal(r.status, 201);
  assert.equal(r.body.total, 49980); // 2 × 249,90, frete grátis
  const pref = JSON.parse(calls.find((c) => c.url.includes("preferences")).init.body);
  assert.equal(pref.items[0].unit_price, 499.8);
  assert.equal(pref.external_reference, ORDER);
  assert.ok(r.body.token.length >= 20);
  const created = JSON.parse(calls.find((c) => c.url.includes("create_order")).init.body);
  assert.equal(created.p_token_hash, hashToken(r.body.token)); // só o hash vai para o banco
  assert.match(created.p_client_hash, /^[0-9a-f]{64}$/); // IP vai só como hash
});
test("checkout recusa origem de outro site (CSRF)", async () => {
  const r = await call(checkout, { body: goodBody(), headers: { origin: "https://golpe.test" } });
  assert.equal(r.status, 403);
});
test("checkout recusa estoque insuficiente", async () => {
  routes.unshift({ match: (u) => u.includes("/rest/v1/product_variants"), reply: { body: [{ id: V1, size: "M", stock: 1, product: { id: "p", name: "Camisa X", price_cents: 24990, active: true } }] } });
  const r = await call(checkout, { body: goodBody() });
  assert.equal(r.status, 409); assert.match(r.body.error, /Estoque insuficiente/);
});
test("checkout cancela o pedido se o Mercado Pago falhar", async () => {
  routes.unshift({ match: (u) => u.includes("preferences"), reply: { status: 500, body: { message: "down" } } });
  const r = await call(checkout, { body: goodBody() });
  assert.equal(r.status, 502);
  const cancel = calls.find((c) => c.url.includes(`/rest/v1/orders?id=eq.${ORDER}`) && c.init.method === "PATCH");
  assert.equal(JSON.parse(cancel.init.body).status, "cancelado");
});
test("checkout pelo WhatsApp devolve link wa.me com o código do pedido", async () => {
  const r = await call(checkout, { body: goodBody({ method: "whatsapp" }) });
  assert.equal(r.status, 201);
  assert.ok(r.body.redirect_url.startsWith("https://wa.me/5511999999999?text="));
  assert.match(decodeURIComponent(r.body.redirect_url), /MS1001/);
});
test("erro interno não vaza detalhes", async () => {
  routes.unshift({ match: (u) => u.includes("product_variants"), reply: { status: 500, body: { message: "relation secreta não existe" } } });
  const r = await call(checkout, { body: goodBody() });
  assert.equal(r.status, 500); assert.doesNotMatch(r.body.error, /secreta/);
});

// ---------- webhooks ----------
test("webhook MP sem assinatura válida é recusado e não consulta pagamento", async () => {
  const r = await call(mpWebhook, { url: "/api/webhooks/mercadopago?type=payment&data.id=999", body: {}, headers: { "x-signature": "ts=1,v1=" + "0".repeat(64), "x-request-id": "r" } });
  assert.equal(r.status, 401);
  assert.ok(!calls.some((c) => c.url.includes("/v1/payments/")));
});
test("webhook MP válido confere o pagamento na API e marca pago com o valor real", async () => {
  route((u) => u.includes("/v1/payments/999"), { body: { id: 999, status: "approved", currency_id: "BRL", transaction_amount: 499.8, external_reference: ORDER } });
  route((u) => u.includes("payment_events"), { status: 201 });
  route((u) => u.includes("mark_order_paid"), { body: "ok" });
  const ts = "1700000000", v1 = crypto.createHmac("sha256", "segredo").update(`id:999;request-id:r;ts:${ts};`).digest("hex");
  const r = await call(mpWebhook, { url: "/api/webhooks/mercadopago?type=payment&data.id=999", body: {}, headers: { "x-signature": `ts=${ts},v1=${v1}`, "x-request-id": "r" } });
  assert.equal(r.status, 200);
  const mark = JSON.parse(calls.find((c) => c.url.includes("mark_order_paid")).init.body);
  assert.deepEqual(mark, { p_order: ORDER, p_provider: "mercadopago", p_payment_id: "999", p_amount: 49980 });
});
test("webhook InfinitePay forjado (payment_check diz não pago) não libera pedido", async () => {
  route((u) => u.includes("/rest/v1/orders?select=id,payment_method"), { body: [{ id: ORDER, payment_method: "infinitepay" }] });
  route((u) => u.includes("payment_check"), { body: { success: true, paid: false } });
  const r = await call(ipWebhook, { body: { order_nsu: ORDER, transaction_nsu: "t1", invoice_slug: "s1", amount: 49980, paid_amount: 49980 } });
  assert.equal(r.status, 200); assert.equal(r.body.paid, false);
  assert.ok(!calls.some((c) => c.url.includes("mark_order_paid")));
});

// ---------- consulta de pedido ----------
test("consulta de pedido com token errado responde 404 igual a inexistente", async () => {
  route((u) => u.includes("/rest/v1/orders?select="), { body: [{ id: ORDER, access_token_hash: hashToken("token-certo-1234567890abc"), status: "pago", order_items: [] }] });
  const bad = await call(orderApi, { method: "GET", url: `/api/order?id=${ORDER}&t=token-errado-1234567890abc` });
  assert.equal(bad.status, 404);
  const ok = await call(orderApi, { method: "GET", url: `/api/order?id=${ORDER}&t=token-certo-1234567890abc` });
  assert.equal(ok.status, 200); assert.equal(ok.body.access_token_hash, undefined);
});
