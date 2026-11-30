// Acesso ao catálogo: Supabase (RLS só expõe produtos ativos) ou dados de demonstração.
import { DEMO_MODE } from "./config.js";
import { rest } from "./supa.js";
import { DEMO_PRODUCTS } from "./demo-data.js";

export const KINDS = { camisa: "Camisas", chuteira: "Chuteiras" };
export const LINES = {
  temporada: { label: "Temporada 26/27", kind: "camisa" },
  retro: { label: "Retrô", kind: "camisa" },
  selecoes: { label: "Seleções", kind: "camisa" },
  campo: { label: "Campo", kind: "chuteira" },
  society: { label: "Society", kind: "chuteira" },
  futsal: { label: "Futsal", kind: "chuteira" },
};
export const lineLabel = (l) => LINES[l]?.label ?? "";

const SELECT = "id,slug,name,kind,line,price_cents,compare_at_cents,featured,images,art,description,created_at,variants:product_variants(id,size,stock)";
const SIZE_ORDER = ["PP", "P", "M", "G", "GG", "XGG"];
const sortSizes = (vs) => [...vs].sort((a, b) => {
  const ia = SIZE_ORDER.indexOf(a.size), ib = SIZE_ORDER.indexOf(b.size);
  if (ia >= 0 && ib >= 0) return ia - ib;
  return Number(a.size) - Number(b.size) || String(a.size).localeCompare(b.size);
});
const normalize = (p) => ({ ...p, images: p.images || [], variants: sortSizes(p.variants || []) });
const stripAccents = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export const totalStock = (p) => p.variants.reduce((n, v) => n + Math.max(0, v.stock), 0);

function applyClientFilters(list, { kind, lines = [], sizes = [], q, sort, featured }) {
  let out = list;
  if (kind) out = out.filter((p) => p.kind === kind);
  if (lines.length) out = out.filter((p) => lines.includes(p.line));
  if (featured) out = out.filter((p) => p.featured);
  if (sizes.length) out = out.filter((p) => p.variants.some((v) => sizes.includes(v.size) && v.stock > 0));
  if (q) {
    const t = stripAccents(q).split(/\s+/).filter(Boolean);
    out = out.filter((p) => { const hay = stripAccents(`${p.name} ${lineLabel(p.line)} ${p.kind}`); return t.every((w) => hay.includes(w)); });
  }
  const s = { "preco-asc": (a, b) => a.price_cents - b.price_cents, "preco-desc": (a, b) => b.price_cents - a.price_cents, novidades: (a, b) => b.created_at.localeCompare(a.created_at) }[sort];
  return s ? [...out].sort(s) : out;
}

let cache = null;
async function fetchAll() {
  if (DEMO_MODE) return DEMO_PRODUCTS.map(normalize);
  if (cache) return cache;
  const rows = await rest(`products?select=${SELECT}&active=eq.true&order=created_at.desc&limit=500`);
  cache = rows.map(normalize);
  return cache;
}

export async function listProducts(filters = {}) {
  return applyClientFilters(await fetchAll(), filters);
}

export async function getProduct(slug) {
  if (!/^[a-z0-9-]{1,120}$/.test(slug || "")) return null;
  if (DEMO_MODE) return (await fetchAll()).find((p) => p.slug === slug) ?? null;
  const rows = await rest(`products?select=${SELECT}&slug=eq.${encodeURIComponent(slug)}&active=eq.true&limit=1`);
  return rows[0] ? normalize(rows[0]) : null;
}

export async function related(p, n = 4) {
  const all = await fetchAll();
  return all.filter((x) => x.id !== p.id && x.kind === p.kind).sort((a, b) => (b.line === p.line) - (a.line === p.line)).slice(0, n);
}
