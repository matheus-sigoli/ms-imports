import { initShell, productCard, skeletonCards, jerseySVG, bootSVG, toast } from "../ui.js";
import { listProducts } from "../catalog.js";
import { html, mount, $, $$ } from "../util.js";

initShell({ active: "home" });

mount("[data-hero-art]", jerseySVG({ base: "#ffd21f", accent: "#ffd21f", trim: "#1fa24a" }, "Camisa amarela com gola verde"));
$$("[data-cat-art]").forEach((el) => mount(el, el.dataset.catArt === "camisa"
  ? jerseySVG({ base: "#1fa24a", accent: "#ffd21f", trim: "#ffd21f", pattern: "band" }, "")
  : bootSVG({ base: "#ffd21f", accent: "#0b1640", sole: "#1fa24a" }, "")));

const grid = $("[data-featured]");
mount(grid, skeletonCards(4));
try {
  const items = (await listProducts({ featured: true, sort: "novidades" })).slice(0, 8);
  mount(grid, items.length ? html`${items.map(productCard)}` : html`<p class="empty">Novidades chegando em breve.</p>`);
} catch (e) {
  mount(grid, html`<div class="empty"><h2>Não deu para carregar os produtos</h2><p>Verifique sua conexão e recarregue a página.</p></div>`);
  toast(e.message, { type: "error" });
}
