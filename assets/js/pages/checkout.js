import { initShell, toast, lineThumb } from "../ui.js";
import { cart } from "../cart.js";
import { CONFIG, DEMO_MODE } from "../config.js";
import { auth, api, rest } from "../supa.js";
import { computeTotals } from "../pricing.js";
import { DEMO_COUPONS } from "../demo-data.js";
import { html, mount, money, $, $$, onlyDigits, maskPhone, maskCep, isEmail, safeUrl } from "../util.js";

initShell({});
const form = $("[data-form]");
const RULES = { freeShippingMin: CONFIG.FREE_SHIPPING_MIN_CENTS, flatShipping: CONFIG.FLAT_SHIPPING_CENTS };
let coupon = null; // { code, kind, value, min_subtotal_cents }

function renderSummary() {
  const lines = cart.lines();
  if (!lines.length) { form.hidden = true; $("[data-empty]").hidden = false; return; }
  mount($("[data-lines]"), html`<ul class="line-items">${lines.map((l) => html`
    <li class="line"><div class="line__img">${lineThumb(l)}</div>
      <div><div class="line__name">${l.name}</div><div class="line__meta">Tamanho ${l.size} · ${l.qty} un.</div></div>
      <div class="line__price">${money(l.price_cents * l.qty)}</div></li>`)}</ul>`);
  const t = computeTotals(lines.map((l) => ({ unit_price_cents: l.price_cents, qty: l.qty })), coupon, RULES);
  if (coupon && t.couponError) { setErr("coupon", t.couponError); coupon = null; return renderSummary(); }
  mount($("[data-totals]"), html`
    <div><span>Subtotal</span><span>${money(t.subtotal)}</span></div>
    ${t.discount ? html`<div class="totals__discount"><span>Cupom ${coupon.code}</span><span>− ${money(t.discount)}</span></div>` : ""}
    <div><span>Frete</span><span>${t.shipping ? money(t.shipping) : "Grátis"}</span></div>
    <div class="totals__grand"><span>Total</span><span>${money(t.total)}</span></div>`);
}

function setErr(name, msg) {
  const el = $(`[data-err="${name}"]`); if (el) el.textContent = msg || "";
  const input = form.elements[name];
  if (input && input.setAttribute) input.setAttribute("aria-invalid", msg ? "true" : "false");
}

// máscaras
form.phone.addEventListener("input", (e) => { e.target.value = maskPhone(e.target.value); });
form.cep.addEventListener("input", async (e) => {
  e.target.value = maskCep(e.target.value);
  const cep = onlyDigits(e.target.value);
  if (cep.length !== 8) return;
  try {
    const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
    const d = await r.json();
    if (d.erro) { setErr("cep", "CEP não encontrado. Confira os números."); return; }
    setErr("cep", "");
    form.street.value ||= d.logradouro || "";
    form.neighborhood.value ||= d.bairro || "";
    form.city.value = d.localidade || form.city.value;
    form.state.value = d.uf || form.state.value;
    (form.street.value ? form.number : form.street).focus();
  } catch { /* sem internet para o ViaCEP: o cliente preenche à mão */ }
});

// cupom
$("[data-apply-coupon]").addEventListener("click", async (e) => {
  const code = form.coupon.value.trim().toUpperCase();
  setErr("coupon", ""); $("[data-coupon-ok]").textContent = "";
  if (!/^[A-Z0-9_-]{3,24}$/.test(code)) { setErr("coupon", "Digite um código válido."); return; }
  const btn = e.currentTarget; btn.disabled = true;
  try {
    let c;
    if (DEMO_MODE) {
      c = DEMO_COUPONS[code];
      if (!c) throw new Error("Cupom inválido ou expirado.");
    } else {
      c = await api("coupon", { code, items: cart.lines().map((l) => ({ variant_id: l.variant_id, qty: l.qty })) });
    }
    coupon = { code, ...c };
    $("[data-coupon-ok]").textContent = `Cupom ${code} aplicado.`;
    renderSummary();
  } catch (err) { setErr("coupon", err.message); }
  finally { btn.disabled = false; }
});

function validate() {
  const f = form.elements; const errs = {};
  if (f.name.value.trim().split(/\s+/).length < 2) errs.name = "Informe nome e sobrenome.";
  if (!isEmail(f.email.value)) errs.email = "Informe um e-mail válido.";
  if (![10, 11].includes(onlyDigits(f.phone.value).length)) errs.phone = "Informe o celular com DDD.";
  if (onlyDigits(f.cep.value).length !== 8) errs.cep = "Informe um CEP com 8 dígitos.";
  ["street", "number", "neighborhood", "city"].forEach((k) => { if (!f[k].value.trim()) errs[k] = "Campo obrigatório."; });
  if (!/^[A-Za-z]{2}$/.test(f.state.value.trim())) errs.state = "UF com 2 letras.";
  if (!f.terms.checked) errs.terms = "Você precisa aceitar as políticas para continuar.";
  ["name", "email", "phone", "cep", "street", "number", "neighborhood", "city", "state", "terms"].forEach((k) => setErr(k, errs[k]));
  const first = Object.keys(errs)[0];
  if (first) f[first].focus();
  return !first;
}

let submitting = false;
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (submitting || !validate()) return;
  const f = form.elements;
  const payload = {
    items: cart.lines().map((l) => ({ variant_id: l.variant_id, qty: l.qty })),
    customer: { name: f.name.value.trim(), email: f.email.value.trim().toLowerCase(), phone: onlyDigits(f.phone.value) },
    address: { cep: onlyDigits(f.cep.value), street: f.street.value.trim(), number: f.number.value.trim(), complement: f.complement.value.trim(), neighborhood: f.neighborhood.value.trim(), city: f.city.value.trim(), state: f.state.value.trim().toUpperCase() },
    coupon: coupon?.code || null,
    method: f.method.value,
    website: f.website.value, // honeypot
  };
  submitting = true;
  const btn = $("[data-submit]"); btn.disabled = true;
  mount(btn, html`<span class="spinner" aria-hidden="true"></span> Criando pedido…`);
  $("[data-form-error]").textContent = "";
  try {
    if (DEMO_MODE) return demoCheckout(payload);
    const res = await api("checkout", payload);
    sessionStorage.setItem("ms_last_order", JSON.stringify({ id: res.order_id, token: res.token }));
    cart.clear();
    const target = safeUrl(res.redirect_url);
    if (payload.method === "whatsapp") {
      window.open(target, "_blank", "noopener");
      location.href = `/pedido.html?id=${encodeURIComponent(res.order_id)}&t=${encodeURIComponent(res.token)}`;
    } else if (target) {
      location.href = target;
    } else throw new Error("Não recebemos o link de pagamento. Tente de novo.");
  } catch (err) {
    $("[data-form-error]").textContent = err.message;
    btn.disabled = false; btn.textContent = "Ir para o pagamento";
    submitting = false;
  }
});

function demoCheckout(payload) {
  const lines = cart.lines();
  const t = computeTotals(lines.map((l) => ({ unit_price_cents: l.price_cents, qty: l.qty })), coupon, RULES);
  const order = { id: `DEMO-${Date.now().toString(36).toUpperCase()}`, status: payload.method === "whatsapp" ? "aguardando_whatsapp" : "pago", method: payload.method, created_at: new Date().toISOString(), ...t, items: lines.map((l) => ({ name: l.name, size: l.size, qty: l.qty, unit_price_cents: l.price_cents })), customer: payload.customer, address: payload.address };
  sessionStorage.setItem("ms_demo_order", JSON.stringify(order));
  cart.clear();
  toast("Pedido de demonstração criado. Nenhum pagamento foi feito.");
  location.href = `/pedido.html?demo=1`;
}

// pré-preenche com dados da conta
(async () => {
  const user = auth.user();
  if (!user) return;
  $("[data-login-hint]").hidden = true;
  form.email.value = user.email || "";
  form.name.value = user.user_metadata?.full_name || "";
  try {
    const [profile] = await rest(`profiles?select=full_name,phone&id=eq.${user.id}`);
    if (profile) { form.name.value = profile.full_name || form.name.value; form.phone.value = maskPhone(profile.phone || ""); }
    const [addr] = await rest(`addresses?select=*&order=is_default.desc,created_at.desc&limit=1`);
    if (addr) ["cep", "street", "number", "complement", "neighborhood", "city", "state"].forEach((k) => { form[k].value = k === "cep" ? maskCep(addr.cep) : addr[k] || ""; });
  } catch { /* segue sem pré-preencher */ }
})();

$$("input", form).forEach((i) => i.addEventListener("input", () => { if (i.getAttribute("aria-invalid") === "true") setErr(i.name, ""); }));
window.addEventListener("cart:change", renderSummary);
renderSummary();
