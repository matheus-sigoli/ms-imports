// Estrutura compartilhada: cabeçalho, rodapé, gaveta do carrinho, toasts, cards.
import { CONFIG, DEMO_MODE } from "./config.js";
import { html, raw, mount, money, $, $$ } from "./util.js";
import { cart, shippingFor } from "./cart.js";
import { auth } from "./supa.js";
import { productMedia, jerseySVG, bootSVG } from "./art.js";
import { lineLabel, totalStock } from "./catalog.js";
import { play } from "./lottie.js";

export const icon = {
  bag: raw('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 8h14l-1.2 12.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>'),
  user: raw('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>'),
  search: raw('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>'),
  menu: raw('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>'),
  close: raw('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'),
  check: raw('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7"/></svg>'),
  whats: raw('<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" width="20" height="20"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3 1 2.6 1.1 2.8.1.2 1.9 2.9 4.6 4 1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2l-.4-.3Z"/></svg>'),
};

const NAV = [
  { href: "/catalogo.html?tipo=camisa", label: "Camisas", key: "camisa" },
  { href: "/catalogo.html?tipo=chuteira", label: "Chuteiras", key: "chuteira" },
  { href: "/catalogo.html?linha=retro", label: "Retrô", key: "retro" },
  { href: "/guia-de-tamanhos.html", label: "Guia de tamanhos", key: "guia" },
];

function header(active) {
  const user = auth.user();
  return html`
  <a class="skip-link" href="#conteudo">Pular para o conteúdo</a>
  <header class="site-header" data-open="false">
    <div class="wrap site-header__inner">
      <button class="icon-btn menu-toggle" type="button" aria-expanded="false" aria-controls="nav-principal" aria-label="Abrir menu">${icon.menu}</button>
      <a class="brand" href="/" aria-label="MS IMPORTS — página inicial"><span class="brand__ms">MS</span><span class="brand__imports">IMPORTS</span></a>
      <nav class="nav" id="nav-principal" aria-label="Principal">
        ${NAV.map((n) => html`<a href="${n.href}" ${n.key === active ? raw('aria-current="page"') : ""}>${n.label}</a>`)}
      </nav>
      <div class="header-actions">
        <form class="search-form" role="search" action="/catalogo.html">
          ${icon.search}
          <label class="sr-only" for="busca">Buscar produtos</label>
          <input id="busca" name="q" type="search" placeholder="Buscar produtos…" maxlength="60" autocomplete="off">
        </form>
        <a class="icon-btn" href="${user ? "/conta.html" : "/entrar.html"}" aria-label="${user ? "Minha conta" : "Entrar"}">${icon.user}</a>
        <button class="icon-btn" type="button" data-open-cart aria-label="Abrir carrinho" aria-controls="carrinho">
          ${icon.bag}<span class="badge-count" data-cart-count hidden>0</span>
        </button>
      </div>
    </div>
  </header>
  ${DEMO_MODE ? html`<div class="notice notice--warn" style="border-radius:0;text-align:center" role="note">Modo demonstração: produtos de exemplo e pagamento simulado. Configure o Supabase para ativar a loja.</div>` : ""}`;
}

function footer() {
  const wa = `https://wa.me/${CONFIG.WHATSAPP_NUMBER}`;
  return html`
  <footer class="site-footer">
    <div class="wrap site-footer__grid">
      <div>
        <a class="brand" href="/" aria-label="MS IMPORTS"><span class="brand__ms">MS</span><span class="brand__imports">IMPORTS</span></a>
        <p style="margin-top:1rem;max-width:32ch">Camisas de futebol e chuteiras importadas, conferidas antes do envio.</p>
      </div>
      <div><h2>Loja</h2><ul>
        <li><a href="/catalogo.html?tipo=camisa">Camisas</a></li>
        <li><a href="/catalogo.html?tipo=chuteira">Chuteiras</a></li>
        <li><a href="/catalogo.html?linha=retro">Retrô</a></li>
        <li><a href="/guia-de-tamanhos.html">Guia de tamanhos</a></li>
      </ul></div>
      <div><h2>Ajuda</h2><ul>
        <li><a href="/politicas.html#trocas">Trocas e devoluções</a></li>
        <li><a href="/politicas.html#entrega">Prazos de entrega</a></li>
        <li><a href="/politicas.html#privacidade">Privacidade (LGPD)</a></li>
        <li><a href="/conta.html">Meus pedidos</a></li>
      </ul></div>
      <div><h2>Atendimento</h2><ul>
        <li><a href="${wa}" target="_blank" rel="noopener noreferrer">WhatsApp</a></li>
        <li>Seg. a sáb., 9h às 19h</li>
        <li>Pix, cartão em até 12x</li>
      </ul></div>
    </div>
    <div class="wrap site-footer__legal">
      <span>© ${new Date().getFullYear()} MS IMPORTS. Todos os direitos reservados.</span>
      <span>Pagamentos processados por Mercado Pago e InfinitePay.</span>
    </div>
  </footer>`;
}

function drawer() {
  return html`
  <div class="drawer" id="carrinho" data-open="false" aria-hidden="true">
    <div class="drawer__scrim" data-close-cart></div>
    <section class="drawer__panel" role="dialog" aria-modal="true" aria-labelledby="carrinho-titulo" tabindex="-1">
      <div class="drawer__head">
        <h2 id="carrinho-titulo">Carrinho</h2>
        <button class="icon-btn" type="button" data-close-cart aria-label="Fechar carrinho">${icon.close}</button>
      </div>
      <div class="drawer__body" data-cart-body></div>
      <div class="drawer__foot" data-cart-foot></div>
    </section>
  </div>
  <div class="toasts" aria-live="polite" aria-atomic="false"></div>`;
}

export function lineThumb(l) {
  const p = { name: l.name, kind: l.kind, art: l.art, images: l.image ? [l.image] : [] };
  return productMedia(p);
}

function renderCart() {
  const lines = cart.lines();
  const body = $("[data-cart-body]"), foot = $("[data-cart-foot]");
  if (!body) return;
  if (!lines.length) {
    mount(body, html`<div class="empty"><h2>Carrinho vazio</h2><p>Escolha uma camisa ou chuteira para começar.</p>
      <a class="btn btn--primary" href="/catalogo.html">Ver produtos</a></div>`);
    mount(foot, "");
    return;
  }
  mount(body, html`<ul class="line-items">${lines.map((l) => html`
    <li class="line">
      <div class="line__img">${lineThumb(l)}</div>
      <div>
        <a class="line__name" href="/produto.html?p=${l.slug}" style="text-decoration:none">${l.name}</a>
        <div class="line__meta">Tamanho ${l.size}</div>
        <div class="line__controls">
          <div class="qty" role="group" aria-label="Quantidade de ${l.name}">
            <button type="button" data-qty="-1" data-id="${l.variant_id}" aria-label="Diminuir">−</button>
            <output aria-live="polite">${l.qty}</output>
            <button type="button" data-qty="1" data-id="${l.variant_id}" aria-label="Aumentar" ${l.qty >= (l.max ?? 10) ? raw("disabled") : ""}>+</button>
          </div>
          <button type="button" class="line__remove" data-remove="${l.variant_id}">Remover</button>
        </div>
      </div>
      <div class="line__price">${money(l.price_cents * l.qty)}</div>
    </li>`)}</ul>`);
  const sub = cart.subtotal();
  const ship = shippingFor(sub);
  const left = Math.max(0, CONFIG.FREE_SHIPPING_MIN_CENTS - sub);
  const pct = Math.min(100, Math.round((sub / CONFIG.FREE_SHIPPING_MIN_CENTS) * 100));
  mount(foot, html`
    <div class="ship-meter">${left > 0 ? html`Faltam <strong>${money(left)}</strong> para o frete grátis.` : "Frete grátis liberado."}
      <div class="ship-meter__bar"><span style="width:${pct}%"></span></div></div>
    <div class="totals">
      <div><span>Subtotal</span><span>${money(sub)}</span></div>
      <div><span>Frete</span><span>${ship ? money(ship) : "Grátis"}</span></div>
      <div class="totals__grand"><span>Total</span><span>${money(sub + ship)}</span></div>
    </div>
    <a class="btn btn--primary btn--block" href="/checkout.html">Finalizar compra</a>
    <button class="btn btn--ghost btn--block" type="button" data-close-cart>Continuar comprando</button>`);
}

function updateCount() {
  const n = cart.count();
  $$("[data-cart-count]").forEach((el) => { el.textContent = n; el.hidden = n === 0; });
}

let lastFocus = null;
export function openCart() {
  const d = $("#carrinho"); if (!d) return;
  lastFocus = document.activeElement;
  renderCart();
  d.dataset.open = "true"; d.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  $(".drawer__panel", d).focus();
}
export function closeCart() {
  const d = $("#carrinho"); if (!d || d.dataset.open !== "true") return;
  d.dataset.open = "false"; d.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  lastFocus?.focus?.();
}

export function toast(message, { type = "ok", anim = null, ms = 3200 } = {}) {
  const box = $(".toasts"); if (!box) return;
  const t = document.createElement("div");
  t.className = `toast${type === "error" ? " toast--error" : ""}`;
  t.setAttribute("role", type === "error" ? "alert" : "status");
  mount(t, html`${anim ? html`<span class="toast__anim" aria-hidden="true"></span>` : ""}<span></span>`);
  t.lastElementChild.textContent = message;
  box.append(t);
  if (anim) play(t.querySelector(".toast__anim"), anim, { fallback: icon.check.toString() });
  setTimeout(() => t.remove(), ms);
}

export function loader(label = "Carregando") {
  return html`<div class="loader" role="status"><div class="loader__anim" data-lottie="ball"><div class="ball-fallback"></div></div><span>${label}…</span></div>`;
}
export function hydrateLoaders(root = document) {
  $$("[data-lottie='ball']", root).forEach((el) => play(el, "ball-loader", { loop: true, fallback: '<div class="ball-fallback"></div>' }));
}

export function productCard(p) {
  const stock = totalStock(p);
  const sale = p.compare_at_cents && p.compare_at_cents > p.price_cents;
  return html`
  <article class="card${stock === 0 ? " card--soldout" : ""}">
    <div class="card__media">
      ${productMedia(p)}
      ${stock === 0 ? html`<span class="card__flag">Esgotado</span>` : sale ? html`<span class="card__flag card__flag--sale">-${Math.round((1 - p.price_cents / p.compare_at_cents) * 100)}%</span>` : ""}
    </div>
    <div class="card__line">${lineLabel(p.line)}</div>
    <h3 class="card__name"><a href="/produto.html?p=${p.slug}">${p.name}</a></h3>
    <div class="card__price">
      <span class="tag"><span class="tag__price">${money(p.price_cents)}</span><span class="tag__sub">12x ${money(Math.ceil(p.price_cents / 12))}</span></span>
      ${sale ? html`<span class="card__was">${money(p.compare_at_cents)}</span>` : ""}
    </div>
  </article>`;
}

export function skeletonCards(n = 8) {
  return html`${Array.from({ length: n }, () => html`<div><div class="skeleton" style="aspect-ratio:4/5"></div><div class="skeleton" style="height:14px;width:40%;margin-top:12px"></div><div class="skeleton" style="height:18px;width:85%;margin-top:8px"></div></div>`)}`;
}

export { jerseySVG, bootSVG };

export function initShell({ active } = {}) {
  const top = document.querySelector("[data-shell='header']");
  const bottom = document.querySelector("[data-shell='footer']");
  if (top) mount(top, header(active));
  if (bottom) mount(bottom, html`${footer()}${drawer()}`);

  const h = $(".site-header");
  $(".menu-toggle")?.addEventListener("click", (e) => {
    const open = h.dataset.open !== "true";
    h.dataset.open = String(open);
    e.currentTarget.setAttribute("aria-expanded", String(open));
  });
  const q = new URLSearchParams(location.search).get("q");
  if (q && $("#busca")) $("#busca").value = q;

  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-open-cart],[data-close-cart],[data-qty],[data-remove]");
    if (!t) return;
    if (t.matches("[data-open-cart]")) openCart();
    else if (t.matches("[data-close-cart]")) closeCart();
    else if (t.matches("[data-qty]")) {
      const l = cart.lines().find((x) => x.variant_id === t.dataset.id);
      if (l) cart.setQty(l.variant_id, l.qty + Number(t.dataset.qty));
    } else if (t.matches("[data-remove]")) cart.remove(t.dataset.remove);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeCart();
    // prende o foco dentro da gaveta aberta
    const d = $("#carrinho");
    if (e.key === "Tab" && d?.dataset.open === "true") {
      const f = $$("a[href],button:not([disabled]),input,select,[tabindex]:not([tabindex='-1'])", d).filter((x) => x.offsetParent);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); }
      else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
    }
  });
  window.addEventListener("cart:change", () => { updateCount(); if ($("#carrinho")?.dataset.open === "true") renderCart(); });
  window.addEventListener("storage", (e) => { if (e.key === "ms_cart_v1") { updateCount(); renderCart(); } });
  updateCount();
}
