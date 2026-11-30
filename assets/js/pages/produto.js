import { initShell, productCard, loader, hydrateLoaders, toast, openCart, icon } from "../ui.js";
import { getProduct, related, lineLabel, KINDS, totalStock } from "../catalog.js";
import { productMedia } from "../art.js";
import { cart } from "../cart.js";
import { CONFIG } from "../config.js";
import { html, raw, mount, money, $, $$, params } from "../util.js";
import { shirtTable, bootTable, howToMeasure } from "../sizes.js";

const slug = params().get("p");
const root = $("[data-pdp]");
initShell({});
mount(root, loader("Carregando produto"));
hydrateLoaders(root);

let product = null;
try { product = await getProduct(slug); } catch { /* tratado abaixo */ }

if (!product) {
  document.title = "Produto não encontrado — MS IMPORTS";
  mount(root, html`<div class="empty"><h2>Produto não encontrado</h2><p>Ele pode ter saído do catálogo. Veja os outros modelos disponíveis.</p><a class="btn btn--primary" href="/catalogo.html">Ver produtos</a></div>`);
} else {
  render(product);
}

function render(p) {
  document.title = `${p.name} — MS IMPORTS`;
  const metaDesc = document.createElement("meta");
  metaDesc.name = "description"; metaDesc.content = p.description?.slice(0, 155) || p.name;
  document.head.append(metaDesc);

  const stock = totalStock(p);
  const sale = p.compare_at_cents && p.compare_at_cents > p.price_cents;
  const imgs = p.images.length ? p.images : [null];

  mount(root, html`
  <nav class="crumbs" aria-label="Trilha">
    <a href="/">Início</a><span aria-hidden="true">/</span>
    <a href="/catalogo.html?tipo=${p.kind}">${KINDS[p.kind]}</a><span aria-hidden="true">/</span>
    <a href="/catalogo.html?linha=${p.line}">${lineLabel(p.line)}</a>
  </nav>
  <div class="pdp">
    <div class="pdp__gallery">
      <div class="pdp__main" data-main>${productMedia(p, { eager: true })}</div>
      ${imgs.length > 1 ? html`<div class="pdp__thumbs">${imgs.map((_, i) => html`
        <button type="button" data-thumb="${i}" aria-pressed="${i === 0}" aria-label="Foto ${i + 1} de ${imgs.length}">${productMedia(p, { index: i })}</button>`)}</div>` : ""}
    </div>

    <div class="pdp__info">
      <div>
        <p class="pdp__line">${lineLabel(p.line)}</p>
        <h1>${p.name}</h1>
      </div>
      <div class="pdp__row">
        <span class="tag tag--lg"><span class="tag__price">${money(p.price_cents)}</span><span class="tag__sub">ou 12x de ${money(Math.ceil(p.price_cents / 12))}</span></span>
        ${sale ? html`<span class="card__was">${money(p.compare_at_cents)}</span>` : ""}
      </div>

      <form class="pdp__actions" data-buy novalidate>
        <fieldset class="sizes" aria-describedby="size-error">
          <legend class="label">Tamanho ${raw('<button type="button" class="text-link" data-open-guide style="margin-left:.5rem">Guia de tamanhos</button>')}</legend>
          ${p.variants.map((v) => html`
          <label class="size"><input type="radio" name="variant" value="${v.id}" ${v.stock <= 0 ? raw("disabled") : ""}><span>${v.size}</span></label>`)}
        </fieldset>
        <p class="field__error" id="size-error" aria-live="polite"></p>
        <p class="pdp__stock" data-stock aria-live="polite">${stock > 0 ? "Em estoque. Escolha o tamanho." : "Esgotado no momento."}</p>
        <div class="pdp__row">
          <div class="qty" role="group" aria-label="Quantidade">
            <button type="button" data-step="-1" aria-label="Diminuir quantidade">−</button>
            <output data-qty aria-live="polite">1</output>
            <button type="button" data-step="1" aria-label="Aumentar quantidade">+</button>
          </div>
          <button class="btn btn--primary" type="submit" style="flex:1" ${stock <= 0 ? raw("disabled") : ""}>Adicionar ao carrinho</button>
        </div>
        <a class="btn btn--whats" data-whats href="#" target="_blank" rel="noopener noreferrer">${icon.whats} Tirar dúvida no WhatsApp</a>
      </form>

      <ul class="pdp__perks" role="list">
        <li>${icon.check}<span>Peça conferida antes do envio: costura, tamanho e etiqueta.</span></li>
        <li>${icon.check}<span>Primeira troca de tamanho grátis em até 7 dias.</span></li>
        <li>${icon.check}<span>Frete grátis em compras acima de ${money(CONFIG.FREE_SHIPPING_MIN_CENTS)}.</span></li>
      </ul>

      <div class="pdp__desc"><h2 class="label">Sobre o produto</h2><p>${p.description || ""}</p></div>
    </div>
  </div>`);

  const form = $("[data-buy]");
  let qty = 1;
  const selected = () => p.variants.find((v) => v.id === new FormData(form).get("variant"));
  const updateWhats = () => {
    const v = selected();
    const msg = `Olá! Tenho uma dúvida sobre ${p.name}${v ? ` no tamanho ${v.size}` : ""}: ${location.origin}/produto.html?p=${p.slug}`;
    $("[data-whats]").href = `https://wa.me/${CONFIG.WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
  };
  updateWhats();

  form.addEventListener("change", () => {
    const v = selected(); if (!v) return;
    $("#size-error").textContent = "";
    const s = $("[data-stock]");
    s.textContent = v.stock <= 3 ? `Últimas ${v.stock} ${v.stock === 1 ? "unidade" : "unidades"} no tamanho ${v.size}.` : `Em estoque no tamanho ${v.size}.`;
    s.classList.toggle("pdp__stock--low", v.stock <= 3);
    qty = Math.min(qty, v.stock); $("[data-qty]").textContent = qty;
    updateWhats();
  });
  $$("[data-step]", form).forEach((b) => b.addEventListener("click", () => {
    const max = Math.min(10, selected()?.stock ?? 10);
    qty = Math.max(1, Math.min(max, qty + Number(b.dataset.step)));
    $("[data-qty]").textContent = qty;
  }));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const v = selected();
    if (!v) { $("#size-error").textContent = "Escolha um tamanho para continuar."; form.querySelector("input[name=variant]:not(:disabled)")?.focus(); return; }
    try {
      cart.add(p, v, qty);
      toast(`${p.name} (${v.size}) adicionado ao carrinho.`, { anim: "added-to-cart" });
      setTimeout(openCart, 700);
    } catch (err) { toast(err.message, { type: "error" }); }
  });

  $$("[data-thumb]").forEach((b) => b.addEventListener("click", () => {
    mount($("[data-main]"), productMedia(p, { index: Number(b.dataset.thumb) }));
    $$("[data-thumb]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  }));

  const dlg = $("#guia");
  $("[data-open-guide]").addEventListener("click", () => {
    mount($("[data-guide]"), html`<div class="prose" style="max-width:none">${howToMeasure(p.kind)}${p.kind === "chuteira" ? bootTable() : shirtTable()}
      <p><a href="/guia-de-tamanhos.html">Abrir guia completo</a></p></div>`);
    dlg.showModal();
  });
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });

  related(p).then((items) => {
    if (!items.length) return;
    $("[data-related]").hidden = false;
    mount($("[data-related-grid]"), html`${items.map(productCard)}`);
  });
}
