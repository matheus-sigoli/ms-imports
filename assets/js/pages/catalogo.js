import { initShell, productCard, skeletonCards } from "../ui.js";
import { listProducts, LINES, KINDS } from "../catalog.js";
import { html, mount, $, $$, params } from "../util.js";

const p = params();
initShell({ active: p.get("linha") === "retro" ? "retro" : p.get("tipo") || "" });

const form = $("#filtros");
const grid = $("[data-grid]");
const SIZES = { camisa: ["P", "M", "G", "GG", "XGG"], chuteira: ["37", "38", "39", "40", "41", "42", "43", "44"] };
const VALID = { tipo: Object.keys(KINDS), linha: Object.keys(LINES), ordem: ["novidades", "preco-asc", "preco-desc"] };

// estado lido da URL (validado contra listas conhecidas)
const state = {
  tipo: VALID.tipo.includes(p.get("tipo")) ? p.get("tipo") : (LINES[p.get("linha")]?.kind || ""),
  linhas: p.getAll("linha").filter((l) => VALID.linha.includes(l)),
  tamanhos: p.getAll("tam").filter((t) => /^[A-Z0-9]{1,4}$/.test(t)),
  ordem: VALID.ordem.includes(p.get("ordem")) ? p.get("ordem") : "",
  q: (p.get("q") || "").slice(0, 60),
};

function renderFilterOptions() {
  const lines = Object.entries(LINES).filter(([, v]) => !state.tipo || v.kind === state.tipo);
  mount($("[data-lines]", form), html`<legend>Linha</legend>${lines.map(([k, v]) => html`
    <label class="check"><input type="checkbox" name="linha" value="${k}" ${state.linhas.includes(k) ? "checked" : ""}> ${v.label}</label>`)}`);
  const sizes = state.tipo ? SIZES[state.tipo] : [...SIZES.camisa, ...SIZES.chuteira];
  mount($("[data-sizes]", form), html`<legend>Tamanho disponível</legend><div class="sizes">${sizes.map((s) => html`
    <label class="size"><input type="checkbox" name="tam" value="${s}" ${state.tamanhos.includes(s) ? "checked" : ""}><span>${s}</span></label>`)}</div>`);
  $$('input[name="tipo"]', form).forEach((r) => { r.checked = r.value === state.tipo; });
  $('select[name="ordem"]').value = state.ordem;
}

function heading() {
  const line = state.linhas.length === 1 ? LINES[state.linhas[0]]?.label : null;
  const title = state.q ? `Busca: “${state.q}”` : line || KINDS[state.tipo] || "Produtos";
  $("[data-title]").textContent = title;
  document.title = `${title} — MS IMPORTS`;
}

function syncUrl() {
  const u = new URLSearchParams();
  if (state.tipo) u.set("tipo", state.tipo);
  state.linhas.forEach((l) => u.append("linha", l));
  state.tamanhos.forEach((t) => u.append("tam", t));
  if (state.ordem) u.set("ordem", state.ordem);
  if (state.q) u.set("q", state.q);
  history.replaceState(null, "", `${location.pathname}${u.size ? `?${u}` : ""}`);
}

async function load() {
  heading();
  mount(grid, skeletonCards(8));
  try {
    const items = await listProducts({ kind: state.tipo, lines: state.linhas, sizes: state.tamanhos, sort: state.ordem, q: state.q });
    $("[data-count]").textContent = `${items.length} ${items.length === 1 ? "produto" : "produtos"}`;
    mount(grid, items.length ? html`${items.map(productCard)}` : html`
      <div class="empty" style="grid-column:1/-1"><h2>Nenhum produto com esses filtros</h2>
      <p>Tente outro tamanho ou limpe os filtros para ver tudo.</p>
      <button class="btn btn--ghost" type="button" data-clear>Limpar filtros</button></div>`);
  } catch {
    mount(grid, html`<div class="empty" style="grid-column:1/-1"><h2>Não deu para carregar os produtos</h2><p>Verifique sua conexão e tente de novo.</p><button class="btn btn--ghost" type="button" data-retry>Tentar de novo</button></div>`);
  }
}

form.addEventListener("change", (e) => {
  const fd = new FormData(form);
  const newTipo = fd.get("tipo") || "";
  if (e.target.name === "tipo" && newTipo !== state.tipo) { state.linhas = []; state.tamanhos = []; }
  else {
    state.linhas = fd.getAll("linha");
    state.tamanhos = fd.getAll("tam");
  }
  state.tipo = newTipo;
  state.ordem = fd.get("ordem") || "";
  if (e.target.name === "tipo") renderFilterOptions();
  syncUrl(); load();
});
$('select[name="ordem"]').addEventListener("change", (e) => { state.ordem = e.target.value; syncUrl(); load(); });

function clearAll() {
  Object.assign(state, { tipo: "", linhas: [], tamanhos: [], ordem: "", q: "" });
  renderFilterOptions(); syncUrl(); load();
}
form.addEventListener("reset", (e) => { e.preventDefault(); clearAll(); });
grid.addEventListener("click", (e) => {
  if (e.target.closest("[data-clear]")) clearAll();
  if (e.target.closest("[data-retry]")) load();
});
$(".filters-toggle").addEventListener("click", (e) => {
  const open = form.dataset.open !== "true";
  form.dataset.open = String(open);
  e.currentTarget.setAttribute("aria-expanded", String(open));
});

renderFilterOptions();
load();
