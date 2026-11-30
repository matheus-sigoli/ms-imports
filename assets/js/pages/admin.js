// Painel admin. A interface esconde o painel de quem não é admin, mas quem PROTEGE é o banco:
// todas as escritas passam pelas políticas RLS (is_admin()) e pelos privilégios por coluna.
import { initShell, toast, loader, hydrateLoaders } from "../ui.js";
import { auth, rest, rpc, upload } from "../supa.js";
import { DEMO_MODE } from "../config.js";
import { DEMO_PRODUCTS } from "../demo-data.js";
import { LINES, KINDS, lineLabel } from "../catalog.js";
import { productMedia } from "../art.js";
import { html, raw, mount, money, $, $$, formatDate, STATUS_LABEL, safeUrl } from "../util.js";

initShell({});
const gate = $("[data-gate]"), app = $("[data-app]");
const SIZES = { camisa: ["P", "M", "G", "GG", "XGG"], chuteira: ["37", "38", "39", "40", "41", "42", "43", "44"] };
const FLOW = ["aguardando_pagamento", "aguardando_whatsapp", "pago", "separando", "enviado", "entregue", "cancelado", "expirado"];
const METHOD = { mercadopago: "Mercado Pago", infinitepay: "InfinitePay", whatsapp: "WhatsApp" };
const toCents = (v) => Math.round(Number(String(v).replace(/\./g, "").replace(",", ".")) * 100);
const fromCents = (c) => (c == null ? "" : (c / 100).toFixed(2).replace(".", ","));
const slugify = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 120);
const demoBlock = () => { toast("Modo demonstração: configure o Supabase para salvar alterações.", { type: "error" }); return true; };

// ---------- acesso ----------
async function start() {
  if (DEMO_MODE) {
    mount(gate, html`<p class="notice notice--warn" style="margin-bottom:1.5rem">Pré-visualização com dados de exemplo. Para usar de verdade, configure o Supabase e marque sua conta como admin (veja o README).</p>`);
    return open();
  }
  const user = auth.user();
  if (!user) return location.replace("/entrar.html?voltar=admin");
  $("[data-who]").textContent = user.email;
  let ok = false;
  try { ok = await rpc("is_admin"); } catch { /* sem acesso */ }
  if (!ok) return mount(gate, html`<div class="empty"><h2>Acesso restrito</h2><p>Sua conta não tem permissão para o painel da loja.</p><a class="btn btn--ghost" href="/conta.html">Voltar para minha conta</a></div>`);
  open();
}
function open() {
  app.hidden = false;
  $$("[data-tab]").forEach((t) => t.addEventListener("click", () => tab(t.dataset.tab)));
  tab("pedidos");
}
function tab(name) {
  $$("[data-tab]").forEach((t) => { const on = t.dataset.tab === name; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; });
  $$("[data-section]").forEach((s) => { s.hidden = s.dataset.section !== name; });
  ({ pedidos, produtos, cupons })[name]();
}
function dialog(title, content) {
  const d = $("#dlg");
  $("#dlg-title").textContent = title;
  mount($("[data-dlg-body]"), content);
  d.showModal();
  return d;
}

// ---------- pedidos ----------
let orderFilter = "";
async function pedidos() {
  const el = $('[data-section="pedidos"]');
  mount(el, loader("Carregando pedidos")); hydrateLoaders(el);
  let rows = [];
  if (!DEMO_MODE) {
    try {
      const f = orderFilter ? `&status=eq.${orderFilter}` : "";
      rows = await rest(`orders?select=id,code,status,payment_method,customer,shipping_address,total,tracking_code,created_at,paid_at,order_items(name,size,qty)${f}&order=created_at.desc&limit=200`);
    } catch (e) { toast(e.message, { type: "error" }); }
  }
  const since = Date.now() - 30 * 864e5;
  const paid = rows.filter((o) => o.paid_at && new Date(o.paid_at) > since);
  mount(el, html`
    <dl class="kpis">
      <div class="kpi"><dt>Aguardando pagamento</dt><dd>${rows.filter((o) => o.status.startsWith("aguardando")).length}</dd></div>
      <div class="kpi"><dt>Para separar</dt><dd>${rows.filter((o) => o.status === "pago").length}</dd></div>
      <div class="kpi"><dt>Pagos (30 dias)</dt><dd>${paid.length}</dd></div>
      <div class="kpi"><dt>Receita (30 dias)</dt><dd>${money(paid.reduce((n, o) => n + o.total, 0))}</dd></div>
    </dl>
    <div class="admin-toolbar">
      <label class="field" style="grid-auto-flow:column;align-items:center;gap:.5rem"><span class="label">Situação</span>
        <select class="select" data-filter><option value="">Todas</option>${FLOW.map((s) => html`<option value="${s}" ${s === orderFilter ? raw("selected") : ""}>${STATUS_LABEL[s]}</option>`)}</select></label>
      <span class="spacer"></span>
      <button class="btn btn--ghost btn--sm" type="button" data-reload>Atualizar</button>
    </div>
    ${rows.length ? html`<div class="table-wrap"><table class="table">
      <thead><tr><th scope="col">Pedido</th><th scope="col">Data</th><th scope="col">Cliente</th><th scope="col">Itens</th><th scope="col" class="num">Total</th><th scope="col">Pagamento</th><th scope="col">Situação</th><th scope="col"><span class="sr-only">Ações</span></th></tr></thead>
      <tbody>${rows.map((o) => html`<tr>
        <td><strong>${o.code}</strong></td><td>${formatDate(o.created_at)}</td>
        <td>${o.customer?.name}<br><span class="field__hint">${o.shipping_address?.city}/${o.shipping_address?.state}</span></td>
        <td class="wrap-cell">${o.order_items.map((i) => `${i.qty}× ${i.name} (${i.size})`).join(", ")}</td>
        <td class="num">${money(o.total)}</td><td>${METHOD[o.payment_method]}</td>
        <td><span class="status status--${o.status}">${STATUS_LABEL[o.status]}</span></td>
        <td><button class="btn btn--ghost btn--sm" type="button" data-order="${o.id}">Gerenciar</button></td></tr>`)}</tbody></table></div>`
      : html`<div class="empty"><h2>Nenhum pedido ${orderFilter ? "nessa situação" : "ainda"}</h2><p>${DEMO_MODE ? "Os pedidos aparecem aqui quando a loja estiver ligada ao Supabase." : "Assim que alguém comprar, o pedido aparece aqui."}</p></div>`}`);
  $("[data-filter]", el).addEventListener("change", (e) => { orderFilter = e.target.value; pedidos(); });
  $("[data-reload]", el).addEventListener("click", pedidos);
  $$("[data-order]", el).forEach((b) => b.addEventListener("click", () => manageOrder(rows.find((o) => o.id === b.dataset.order))));
}

function manageOrder(o) {
  const a = o.shipping_address || {}, c = o.customer || {};
  const waNum = String(c.phone || "").replace(/\D/g, "");
  const d = dialog(`Pedido ${o.code}`, html`
    <div style="display:grid;gap:1rem">
      <div class="panel"><strong>${c.name}</strong><br>${c.email} · ${c.phone}<br>
        ${a.street}, ${a.number}${a.complement ? ` — ${a.complement}` : ""} · ${a.neighborhood} · ${a.city}/${a.state} · CEP ${a.cep}
        ${waNum ? html`<br><a class="text-link" target="_blank" rel="noopener noreferrer" href="https://wa.me/55${waNum}">Falar com o cliente no WhatsApp</a>` : ""}</div>
      <form data-order-form style="display:grid;gap:1rem">
        <div class="field"><label for="o-status">Situação</label><select class="select" id="o-status" name="status">${FLOW.map((s) => html`<option value="${s}" ${s === o.status ? raw("selected") : ""}>${STATUS_LABEL[s]}</option>`)}</select>
          <span class="field__hint">Cancelar um pedido ainda não pago devolve os itens ao estoque automaticamente.</span></div>
        <div class="field"><label for="o-track">Código de rastreio</label><input class="input" id="o-track" name="tracking_code" maxlength="40" value="${o.tracking_code || ""}"></div>
        <p class="field__error" data-error role="alert"></p>
        <button class="btn btn--primary" type="submit">Salvar pedido</button>
      </form>
    </div>`);
  $("[data-order-form]", d).addEventListener("submit", async (e) => {
    e.preventDefault(); if (DEMO_MODE && demoBlock()) return;
    const f = e.currentTarget;
    if (f.status.value === "cancelado" && o.status !== "cancelado" && !confirm(`Cancelar o pedido ${o.code}?`)) return;
    try {
      await rest(`orders?id=eq.${o.id}`, { method: "PATCH", body: { status: f.status.value, tracking_code: f.tracking_code.value.trim() || null }, prefer: "return=minimal" });
      toast("Pedido salvo."); d.close(); pedidos();
    } catch (err) { $("[data-error]", f).textContent = err.message; }
  });
}

// ---------- produtos ----------
async function loadProducts() {
  if (DEMO_MODE) return DEMO_PRODUCTS;
  return rest("products?select=*,variants:product_variants(id,size,stock)&order=created_at.desc&limit=500");
}
async function produtos() {
  const el = $('[data-section="produtos"]');
  mount(el, loader("Carregando produtos")); hydrateLoaders(el);
  let rows = [];
  try { rows = await loadProducts(); } catch (e) { toast(e.message, { type: "error" }); }
  const stockCell = (p) => {
    const vs = p.variants || [];
    const total = vs.reduce((n, v) => n + v.stock, 0);
    const out = vs.filter((v) => v.stock === 0).map((v) => v.size);
    return html`${total} un.${out.length ? html`<br><span class="out">Sem: ${out.join(", ")}</span>` : ""}`;
  };
  mount(el, html`
    <div class="admin-toolbar">
      <input class="input" type="search" placeholder="Filtrar por nome…" data-q aria-label="Filtrar produtos por nome">
      <span class="spacer"></span>
      <button class="btn btn--primary btn--sm" type="button" data-new>Novo produto</button>
    </div>
    <div class="table-wrap"><table class="table">
      <thead><tr><th scope="col"><span class="sr-only">Foto</span></th><th scope="col">Produto</th><th scope="col">Linha</th><th scope="col" class="num">Preço</th><th scope="col">Estoque</th><th scope="col">Visível</th><th scope="col"><span class="sr-only">Ações</span></th></tr></thead>
      <tbody>${rows.map((p) => html`<tr data-row="${p.name.toLowerCase()}">
        <td><div class="mini-thumb">${productMedia(p)}</div></td>
        <td><strong>${p.name}</strong>${p.featured ? html`<br><span class="field__hint">Destaque na home</span>` : ""}</td>
        <td>${KINDS[p.kind]} · ${lineLabel(p.line)}</td><td class="num">${money(p.price_cents)}</td>
        <td>${stockCell(p)}</td><td>${p.active ? "Sim" : html`<span class="out">Oculto</span>`}</td>
        <td><button class="btn btn--ghost btn--sm" type="button" data-edit="${p.id}">Editar</button></td></tr>`)}</tbody></table></div>`);
  $("[data-q]", el).addEventListener("input", (e) => { const q = e.target.value.toLowerCase(); $$("[data-row]", el).forEach((r) => { r.hidden = q && !r.dataset.row.includes(q); }); });
  $("[data-new]", el).addEventListener("click", () => editProduct(null));
  $$("[data-edit]", el).forEach((b) => b.addEventListener("click", () => editProduct(rows.find((p) => p.id === b.dataset.edit))));
}

function editProduct(p) {
  const isNew = !p;
  p ||= { kind: "camisa", line: "temporada", active: true, featured: false, images: [], variants: [] };
  let images = [...(p.images || [])];
  const stockOf = (s) => p.variants?.find((v) => v.size === s)?.stock ?? 0;
  const d = dialog(isNew ? "Novo produto" : `Editar ${p.name}`, html`
    <form data-pform class="form-grid" novalidate>
      <div class="field col-6"><label for="f-name">Nome</label><input class="input" id="f-name" name="name" required maxlength="140" value="${p.name || ""}"></div>
      <div class="field col-6"><label for="f-slug">Endereço (slug)</label><input class="input" id="f-slug" name="slug" required pattern="[a-z0-9-]+" maxlength="120" value="${p.slug || ""}"><span class="field__hint">Aparece na URL: /produto.html?p=<span data-slug-preview>${p.slug || ""}</span></span></div>
      <div class="field col-3"><label for="f-kind">Tipo</label><select class="select" id="f-kind" name="kind">${Object.entries(KINDS).map(([k, v]) => html`<option value="${k}" ${k === p.kind ? raw("selected") : ""}>${v}</option>`)}</select></div>
      <div class="field col-3"><label for="f-line">Linha</label><select class="select" id="f-line" name="line"></select></div>
      <div class="field col-3"><label for="f-price">Preço (R$)</label><input class="input" id="f-price" name="price" inputmode="decimal" required value="${fromCents(p.price_cents)}"></div>
      <div class="field col-3"><label for="f-compare">Preço "de" (R$, opcional)</label><input class="input" id="f-compare" name="compare" inputmode="decimal" value="${fromCents(p.compare_at_cents)}"></div>
      <div class="field col-6"><label for="f-desc">Descrição</label><textarea class="textarea" id="f-desc" name="description" maxlength="4000">${p.description || ""}</textarea></div>
      <fieldset class="col-6" style="border:0;padding:0;margin:0"><legend class="label" style="margin-bottom:.5rem">Estoque por tamanho</legend><div class="stock-grid" data-stock></div></fieldset>
      <div class="field col-6"><span class="label">Fotos (até 8; JPG, PNG ou WebP, máx. 5 MB)</span>
        <div class="img-list" data-imgs></div>
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple data-file aria-label="Enviar fotos"></div>
      <label class="check col-3"><input type="checkbox" name="active" ${p.active ? raw("checked") : ""}> Visível na loja</label>
      <label class="check col-3"><input type="checkbox" name="featured" ${p.featured ? raw("checked") : ""}> Destaque na home</label>
      <p class="field__error col-6" data-error role="alert"></p>
      <div class="col-6"><button class="btn btn--primary" type="submit">${isNew ? "Criar produto" : "Salvar produto"}</button></div>
    </form>`);
  const f = $("[data-pform]", d);
  const renderLines = () => {
    mount(f.line, html`${Object.entries(LINES).filter(([, v]) => v.kind === f.kind.value).map(([k, v]) => html`<option value="${k}" ${k === p.line ? raw("selected") : ""}>${v.label}</option>`)}`);
    mount($("[data-stock]", f), html`${SIZES[f.kind.value].map((s) => html`<div class="field"><label for="st-${s}">${s}</label><input class="input" id="st-${s}" name="stock_${s}" type="number" min="0" max="9999" value="${stockOf(s)}"></div>`)}`);
  };
  const renderImgs = () => mount($("[data-imgs]", f), html`${images.map((u, i) => html`<figure><img src="${safeUrl(u)}" alt="Foto ${i + 1}"><button type="button" class="btn btn--sm" data-rm="${i}" aria-label="Remover foto ${i + 1}">✕</button></figure>`)}`);
  renderLines(); renderImgs();
  f.kind.addEventListener("change", renderLines);
  f.name.addEventListener("input", () => { if (isNew) { f.slug.value = slugify(f.name.value); $("[data-slug-preview]", f).textContent = f.slug.value; } });
  $("[data-imgs]", f).addEventListener("click", (e) => { const b = e.target.closest("[data-rm]"); if (b) { images.splice(Number(b.dataset.rm), 1); renderImgs(); } });
  $("[data-file]", f).addEventListener("change", async (e) => {
    if (DEMO_MODE && demoBlock()) return;
    for (const file of [...e.target.files]) {
      if (images.length >= 8) { toast("Limite de 8 fotos por produto.", { type: "error" }); break; }
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) { toast(`${file.name}: use JPG, PNG ou WebP até 5 MB.`, { type: "error" }); continue; }
      try {
        const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[file.type];
        const name = `${slugify(f.slug.value || "produto")}/${crypto.randomUUID()}.${ext}`;
        images.push(await upload("product-images", name, file)); renderImgs();
      } catch (err) { toast(err.message, { type: "error" }); }
    }
    e.target.value = "";
  });

  f.addEventListener("submit", async (e) => {
    e.preventDefault(); if (DEMO_MODE && demoBlock()) return;
    const err = $("[data-error]", f); err.textContent = "";
    const price = toCents(f.price.value), compare = f.compare.value.trim() ? toCents(f.compare.value) : null;
    if (f.name.value.trim().length < 2) return (err.textContent = "Informe o nome do produto.");
    if (!/^[a-z0-9-]{1,120}$/.test(f.slug.value)) return (err.textContent = "O slug aceita só letras minúsculas, números e hífen.");
    if (!Number.isInteger(price) || price < 100) return (err.textContent = "Informe um preço válido (mínimo R$ 1,00).");
    if (compare !== null && !(compare > price)) return (err.textContent = "O preço \"de\" precisa ser maior que o preço atual.");
    const body = { name: f.name.value.trim(), slug: f.slug.value, kind: f.kind.value, line: f.line.value, price_cents: price, compare_at_cents: compare, description: f.description.value.trim(), active: f.active.checked, featured: f.featured.checked, images };
    try {
      let id = p.id;
      if (isNew) { [{ id }] = await rest("products", { method: "POST", body, prefer: "return=representation" }); }
      else await rest(`products?id=eq.${id}`, { method: "PATCH", body, prefer: "return=minimal" });
      const variants = SIZES[f.kind.value].map((s) => ({ product_id: id, size: s, stock: Math.max(0, Math.min(9999, Number.parseInt(f[`stock_${s}`].value, 10) || 0)) }));
      await rest("product_variants?on_conflict=product_id,size", { method: "POST", body: variants, prefer: "resolution=merge-duplicates,return=minimal" });
      toast(isNew ? "Produto criado." : "Produto salvo."); d.close(); produtos();
    } catch (e2) { err.textContent = /duplicate|unique/i.test(e2.message) ? "Já existe um produto com esse slug." : e2.message; }
  });
}

// ---------- cupons ----------
async function cupons() {
  const el = $('[data-section="cupons"]');
  mount(el, loader("Carregando cupons")); hydrateLoaders(el);
  let rows = [];
  if (DEMO_MODE) rows = [{ id: "d1", code: "BEMVINDO10", kind: "percent", value: 10, min_subtotal_cents: 0, used_count: 0, active: true }, { id: "d2", code: "FRETE0", kind: "shipping", value: 0, min_subtotal_cents: 20000, used_count: 0, active: true }];
  else try { rows = await rest("coupons?select=*&order=created_at.desc"); } catch (e) { toast(e.message, { type: "error" }); }
  const desc = (c) => (c.kind === "percent" ? `${c.value}% de desconto` : c.kind === "fixed" ? `${money(c.value)} de desconto` : "Frete grátis");
  mount(el, html`
    <div class="table-wrap" style="margin-bottom:2rem"><table class="table">
      <thead><tr><th scope="col">Código</th><th scope="col">Benefício</th><th scope="col">Mínimo</th><th scope="col">Usos</th><th scope="col">Validade</th><th scope="col">Ativo</th></tr></thead>
      <tbody>${rows.map((c) => html`<tr><td><strong>${c.code}</strong></td><td>${desc(c)}</td><td>${c.min_subtotal_cents ? money(c.min_subtotal_cents) : "—"}</td>
        <td>${c.used_count}${c.max_uses ? ` / ${c.max_uses}` : ""}</td><td>${c.ends_at ? `até ${formatDate(c.ends_at)}` : "Sem prazo"}</td>
        <td><label class="check"><input type="checkbox" data-toggle="${c.id}" ${c.active ? raw("checked") : ""}> <span class="sr-only">Ativo</span></label></td></tr>`)}</tbody></table></div>
    <form class="panel" data-cform novalidate style="max-width:720px">
      <h2>Novo cupom</h2>
      <div class="form-grid">
        <div class="field col-2"><label for="c-code">Código</label><input class="input" id="c-code" name="code" required maxlength="24" style="text-transform:uppercase"></div>
        <div class="field col-2"><label for="c-kind">Tipo</label><select class="select" id="c-kind" name="kind"><option value="percent">Porcentagem</option><option value="fixed">Valor fixo (R$)</option><option value="shipping">Frete grátis</option></select></div>
        <div class="field col-2"><label for="c-value">Valor</label><input class="input" id="c-value" name="value" inputmode="decimal" value="10"><span class="field__hint">% (1 a 90) ou R$</span></div>
        <div class="field col-2"><label for="c-min">Compra mínima (R$)</label><input class="input" id="c-min" name="min" inputmode="decimal" value="0"></div>
        <div class="field col-2"><label for="c-max">Limite de usos</label><input class="input" id="c-max" name="max" type="number" min="1" placeholder="Sem limite"></div>
        <div class="field col-2"><label for="c-end">Válido até</label><input class="input" id="c-end" name="ends" type="date"></div>
      </div>
      <p class="field__error" data-error role="alert"></p>
      <button class="btn btn--primary" type="submit" style="margin-top:1rem">Criar cupom</button>
    </form>`);
  $$("[data-toggle]", el).forEach((cb) => cb.addEventListener("change", async () => {
    if (DEMO_MODE && demoBlock()) { cb.checked = !cb.checked; return; }
    try { await rest(`coupons?id=eq.${cb.dataset.toggle}`, { method: "PATCH", body: { active: cb.checked }, prefer: "return=minimal" }); toast(cb.checked ? "Cupom ativado." : "Cupom desativado."); }
    catch (e) { cb.checked = !cb.checked; toast(e.message, { type: "error" }); }
  }));
  $("[data-cform]", el).addEventListener("submit", async (e) => {
    e.preventDefault(); if (DEMO_MODE && demoBlock()) return;
    const f = e.currentTarget, err = $("[data-error]", f); err.textContent = "";
    const code = f.code.value.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,24}$/.test(code)) return (err.textContent = "Código com 3 a 24 letras, números, _ ou -.");
    const kind = f.kind.value;
    const value = kind === "percent" ? Number.parseInt(f.value.value, 10) : kind === "fixed" ? toCents(f.value.value) : 0;
    if (kind === "percent" && !(value >= 1 && value <= 90)) return (err.textContent = "Porcentagem entre 1 e 90.");
    if (kind === "fixed" && !(value > 0)) return (err.textContent = "Informe o valor do desconto.");
    const body = { code, kind, value, min_subtotal_cents: toCents(f.min.value || 0) || 0, max_uses: f.max.value ? Number(f.max.value) : null, ends_at: f.ends.value ? new Date(`${f.ends.value}T23:59:59-03:00`).toISOString() : null };
    try { await rest("coupons", { method: "POST", body, prefer: "return=minimal" }); toast("Cupom criado."); cupons(); }
    catch (e2) { err.textContent = /duplicate|unique/i.test(e2.message) ? "Já existe um cupom com esse código." : e2.message; }
  });
}

start();
