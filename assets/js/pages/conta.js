import { initShell, loader, hydrateLoaders, toast } from "../ui.js";
import { auth, rest, rpc } from "../supa.js";
import { DEMO_MODE } from "../config.js";
import { html, mount, money, $, $$, formatDate, STATUS_LABEL, maskCep, maskPhone, onlyDigits } from "../util.js";

initShell({});
const user = auth.user();
if (!user) location.replace("/entrar.html?voltar=conta");

$("[data-hello]").textContent = `Olá, ${user?.user_metadata?.full_name?.split(" ")[0] || user?.email || ""}.`;
$("[data-logout]").addEventListener("click", async () => { await auth.signOut(); location.href = "/"; });
if (!DEMO_MODE) rpc("is_admin").then((ok) => { if (ok) $("[data-admin-link]").hidden = false; }).catch(() => {});

const loaded = {};
function tab(name) {
  $$("[data-tab]").forEach((t) => { const on = t.dataset.tab === name; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; });
  $$("[data-section]").forEach((s) => { s.hidden = s.dataset.section !== name; });
  if (!loaded[name]) { loaded[name] = true; ({ pedidos, enderecos, dados })[name](); }
}
$$("[data-tab]").forEach((t) => t.addEventListener("click", () => tab(t.dataset.tab)));

async function pedidos() {
  const el = $('[data-section="pedidos"]');
  mount(el, loader("Carregando pedidos")); hydrateLoaders(el);
  try {
    const rows = await rest("orders?select=id,code,status,total,created_at,payment_method,tracking_code,order_items(name,size,qty)&order=created_at.desc&limit=50");
    if (!rows.length) return mount(el, html`<div class="empty"><h2>Nenhum pedido ainda</h2><p>Quando você comprar, seus pedidos aparecem aqui.</p><a class="btn btn--primary" href="/catalogo.html">Ver produtos</a></div>`);
    mount(el, html`<div class="table-wrap"><table class="table">
      <thead><tr><th scope="col">Pedido</th><th scope="col">Data</th><th scope="col">Itens</th><th scope="col">Total</th><th scope="col">Situação</th><th scope="col">Rastreio</th></tr></thead>
      <tbody>${rows.map((o) => html`<tr>
        <td>${o.code}</td><td>${formatDate(o.created_at)}</td>
        <td style="white-space:normal;min-width:220px">${o.order_items.map((i) => `${i.qty}× ${i.name} (${i.size})`).join(", ")}</td>
        <td>${money(o.total)}</td><td><span class="status status--${o.status}">${STATUS_LABEL[o.status] || o.status}</span></td>
        <td>${o.tracking_code || "—"}</td></tr>`)}</tbody></table></div>`);
  } catch (e) { mount(el, html`<div class="empty"><h2>Não deu para carregar</h2><p>${e.message}</p></div>`); }
}

async function enderecos() {
  const el = $('[data-section="enderecos"]');
  mount(el, loader("Carregando endereços")); hydrateLoaders(el);
  let rows = [];
  try { rows = await rest("addresses?select=*&order=is_default.desc,created_at.desc"); } catch (e) { toast(e.message, { type: "error" }); }
  mount(el, html`
    <ul role="list" style="display:grid;gap:1rem;margin-bottom:2rem">${rows.map((a) => html`
      <li class="panel" style="display:flex;justify-content:space-between;gap:1rem;align-items:start">
        <div><strong>${a.label || "Endereço"}</strong>${a.is_default ? html` <span class="status status--pago">Principal</span>` : ""}
          <p class="field__hint" style="margin-top:.4rem">${a.street}, ${a.number}${a.complement ? ` — ${a.complement}` : ""} · ${a.neighborhood} · ${a.city}/${a.state} · CEP ${maskCep(a.cep)}</p></div>
        <button class="btn btn--ghost btn--sm" type="button" data-del="${a.id}">Excluir</button>
      </li>`)}</ul>
    <form class="panel" data-addr novalidate>
      <h2>Novo endereço</h2>
      <div class="form-grid">
        <div class="field col-2"><label for="a-label">Nome</label><input class="input" id="a-label" name="label" maxlength="40" placeholder="Casa"></div>
        <div class="field col-2"><label for="a-cep">CEP</label><input class="input" id="a-cep" name="cep" inputmode="numeric" required maxlength="9"></div>
        <div class="field col-2"><label for="a-state">UF</label><input class="input" id="a-state" name="state" required maxlength="2"></div>
        <div class="field col-4"><label for="a-street">Rua</label><input class="input" id="a-street" name="street" required maxlength="160"></div>
        <div class="field col-2"><label for="a-number">Número</label><input class="input" id="a-number" name="number" required maxlength="10"></div>
        <div class="field col-2"><label for="a-comp">Complemento</label><input class="input" id="a-comp" name="complement" maxlength="80"></div>
        <div class="field col-2"><label for="a-nb">Bairro</label><input class="input" id="a-nb" name="neighborhood" required maxlength="80"></div>
        <div class="field col-2"><label for="a-city">Cidade</label><input class="input" id="a-city" name="city" required maxlength="80"></div>
        <label class="check col-6"><input type="checkbox" name="is_default"> Usar como endereço principal</label>
      </div>
      <p class="field__error" data-error role="alert"></p>
      <button class="btn btn--primary" type="submit" style="margin-top:1rem">Salvar endereço</button>
    </form>`);
  const f = $("[data-addr]", el);
  f.cep.addEventListener("input", (e) => { e.target.value = maskCep(e.target.value); });
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const body = { label: f.label.value.trim() || null, cep: onlyDigits(f.cep.value), street: f.street.value.trim(), number: f.number.value.trim(), complement: f.complement.value.trim() || null, neighborhood: f.neighborhood.value.trim(), city: f.city.value.trim(), state: f.state.value.trim().toUpperCase(), is_default: f.is_default.checked, user_id: user.id };
    if (body.cep.length !== 8 || !body.street || !body.number || !body.neighborhood || !body.city || !/^[A-Z]{2}$/.test(body.state)) { $("[data-error]", f).textContent = "Preencha todos os campos obrigatórios."; return; }
    try { await rest("addresses", { method: "POST", body, prefer: "return=minimal" }); toast("Endereço salvo."); loaded.enderecos = false; enderecos(); }
    catch (err) { $("[data-error]", f).textContent = err.message; }
  });
  $$("[data-del]", el).forEach((b) => b.addEventListener("click", async () => {
    if (!confirm("Excluir este endereço?")) return;
    try { await rest(`addresses?id=eq.${encodeURIComponent(b.dataset.del)}`, { method: "DELETE" }); toast("Endereço excluído."); enderecos(); }
    catch (err) { toast(err.message, { type: "error" }); }
  }));
}

async function dados() {
  const el = $('[data-section="dados"]');
  let profile = {};
  try { [profile = {}] = await rest(`profiles?select=full_name,phone&id=eq.${user.id}`); } catch { /* noop */ }
  mount(el, html`<form class="panel" data-profile novalidate style="max-width:560px">
    <h2>Meus dados</h2>
    <div style="display:grid;gap:1rem">
      <div class="field"><label for="p-name">Nome completo</label><input class="input" id="p-name" name="full_name" value="${profile.full_name || user.user_metadata?.full_name || ""}" maxlength="120" required></div>
      <div class="field"><label for="p-phone">Celular</label><input class="input" id="p-phone" name="phone" value="${maskPhone(profile.phone || "")}" maxlength="16"></div>
      <div class="field"><label>E-mail</label><input class="input" value="${user.email}" disabled></div>
      <p class="field__error" data-error role="alert"></p>
      <button class="btn btn--primary" type="submit">Salvar alterações</button>
    </div></form>
    <div class="panel" style="max-width:560px">
      <h2>Privacidade</h2>
      <p class="field__hint">Para pedir a exclusão da sua conta e dos seus dados (LGPD), fale com a gente pelo WhatsApp ou e-mail informados no rodapé. Pedidos com nota fiscal precisam ser guardados pelo prazo legal.</p>
    </div>`);
  const f = $("[data-profile]", el);
  f.phone.addEventListener("input", (e) => { e.target.value = maskPhone(e.target.value); });
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await rest(`profiles?id=eq.${user.id}`, { method: "PATCH", body: { full_name: f.full_name.value.trim().slice(0, 120), phone: onlyDigits(f.phone.value) || null }, prefer: "return=minimal" });
      toast("Dados atualizados.");
    } catch (err) { $("[data-error]", f).textContent = err.message; }
  });
}

if (user) tab("pedidos");
