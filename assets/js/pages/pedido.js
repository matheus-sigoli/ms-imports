import { initShell, loader, hydrateLoaders, icon } from "../ui.js";
import { api } from "../supa.js";
import { CONFIG } from "../config.js";
import { play } from "../lottie.js";
import { html, mount, money, $, params, formatDate, STATUS_LABEL, sleep } from "../util.js";

initShell({});
const root = $("[data-order]");
const q = params();
const METHOD = { mercadopago: "Mercado Pago", infinitepay: "InfinitePay", whatsapp: "WhatsApp" };

const view = (o) => {
  const paid = ["pago", "separando", "enviado", "entregue"].includes(o.status);
  const waText = `Olá! Quero finalizar o pedido ${o.code || o.id}.`;
  return html`
  <div class="page-head" style="text-align:center;display:grid;justify-items:center;gap:.75rem">
    <div data-anim style="width:96px;height:96px"></div>
    <h1>${paid ? "Pedido confirmado" : o.status === "aguardando_whatsapp" ? "Pedido reservado" : o.status === "aguardando_pagamento" ? "Aguardando pagamento" : STATUS_LABEL[o.status] || "Pedido"}</h1>
    <p>${paid ? "Recebemos seu pagamento. Você vai receber o rastreio por e-mail quando o pedido sair."
      : o.status === "aguardando_whatsapp" ? "Seus itens estão reservados por 1 hora. Continue a conversa no WhatsApp para combinar o pagamento."
      : o.status === "aguardando_pagamento" ? "Assim que o pagamento for confirmado, esta página atualiza sozinha."
      : "Se tiver qualquer dúvida, fale com a gente pelo WhatsApp."}</p>
    <span class="status status--${o.status}">${STATUS_LABEL[o.status] || o.status}</span>
  </div>
  <section class="panel">
    <h2>Pedido ${o.code || o.id}</h2>
    <p class="field__hint" style="margin-bottom:1rem">${formatDate(o.created_at)} · ${METHOD[o.method] || ""}</p>
    <ul class="line-items">${(o.items || []).map((i) => html`<li class="line" style="grid-template-columns:1fr auto">
      <div><div class="line__name">${i.name}</div><div class="line__meta">Tamanho ${i.size} · ${i.qty} un.</div></div>
      <div class="line__price">${money(i.unit_price_cents * i.qty)}</div></li>`)}</ul>
    <div class="totals" style="margin-top:1.25rem">
      <div><span>Subtotal</span><span>${money(o.subtotal)}</span></div>
      ${o.discount ? html`<div class="totals__discount"><span>Desconto</span><span>− ${money(o.discount)}</span></div>` : ""}
      <div><span>Frete</span><span>${o.shipping ? money(o.shipping) : "Grátis"}</span></div>
      <div class="totals__grand"><span>Total</span><span>${money(o.total)}</span></div>
    </div>
    ${o.tracking_code ? html`<p class="notice" style="margin-top:1rem">Código de rastreio: <strong>${o.tracking_code}</strong></p>` : ""}
  </section>
  <div style="display:flex;gap:.75rem;justify-content:center;flex-wrap:wrap;margin:2rem 0">
    ${o.status === "aguardando_whatsapp" ? html`<a class="btn btn--whats" target="_blank" rel="noopener noreferrer" href="https://wa.me/${CONFIG.WHATSAPP_NUMBER}?text=${encodeURIComponent(waText)}">${icon.whats} Abrir WhatsApp</a>` : ""}
    <a class="btn btn--ghost" href="/catalogo.html">Continuar comprando</a>
  </div>`;
};

function show(o) {
  mount(root, view(o));
  const paid = ["pago", "separando", "enviado", "entregue"].includes(o.status);
  if (paid) play($("[data-anim]"), "added-to-cart", { fallback: '<div class="ball-fallback"></div>' });
  else if (["aguardando_pagamento", "aguardando_whatsapp"].includes(o.status)) play($("[data-anim]"), "ball-loader", { loop: true, fallback: '<div class="ball-fallback"></div>' });
}

if (q.get("demo")) {
  const o = JSON.parse(sessionStorage.getItem("ms_demo_order") || "null");
  if (o) show(o); else mount(root, html`<div class="empty"><h2>Nenhum pedido de demonstração</h2><a class="btn btn--primary" href="/catalogo.html">Ver produtos</a></div>`);
} else {
  // id + token vêm da URL (retorno do pagamento) ou da sessão. O token impede que alguém veja pedidos alheios trocando o id.
  const last = JSON.parse(sessionStorage.getItem("ms_last_order") || "null");
  const id = q.get("id") || last?.id, t = q.get("t") || last?.token;
  // retorno da InfinitePay traz transaction_nsu e slug: o servidor usa para confirmar o pagamento na hora
  const extra = q.get("transaction_nsu") && q.get("slug") ? `&transaction_nsu=${encodeURIComponent(q.get("transaction_nsu"))}&slug=${encodeURIComponent(q.get("slug"))}` : "";
  // remove o token da barra de endereço (não fica no histórico nem em prints)
  if (q.get("t")) { sessionStorage.setItem("ms_last_order", JSON.stringify({ id, token: t })); history.replaceState(null, "", "/pedido.html"); }
  if (!id || !t) {
    mount(root, html`<div class="empty"><h2>Pedido não encontrado</h2><p>Entre na sua conta para ver seus pedidos.</p><a class="btn btn--primary" href="/conta.html">Meus pedidos</a></div>`);
  } else {
    mount(root, loader("Buscando seu pedido")); hydrateLoaders(root);
    for (let i = 0; i < 24; i++) {
      try {
        const o = await api(`order?id=${encodeURIComponent(id)}&t=${encodeURIComponent(t)}${i === 0 ? extra : ""}`, null, { method: "GET" });
        if (i === 0 || o.status !== "aguardando_pagamento") show(o);
        if (o.status !== "aguardando_pagamento") break;
      } catch (e) {
        mount(root, html`<div class="empty"><h2>Não conseguimos carregar o pedido</h2><p>${e.message}</p></div>`); break;
      }
      await sleep(5000);
    }
  }
}
