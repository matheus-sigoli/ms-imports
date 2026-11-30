// Ilustrações vetoriais dos produtos de demonstração (sem marcas nem escudos).
// Produtos reais usam fotos enviadas pelo painel admin (Supabase Storage).
import { raw, safeUrl, escapeHtml } from "./util.js";

let uid = 0;
const C = (c, fallback) => (/^#[0-9a-f]{3,8}$/i.test(c || "") ? c : fallback);

export function jerseySVG({ base = "#ffd21f", accent = "#1fa24a", trim = "#1e3a8a", pattern = "solid" } = {}, label = "Camisa") {
  const id = `j${++uid}`;
  base = C(base, "#ffd21f"); accent = C(accent, "#1fa24a"); trim = C(trim, "#1e3a8a");
  const body = "M60 22 L82 12 Q100 26 118 12 L140 22 L186 48 L170 90 L150 80 L150 206 Q100 214 50 206 L50 80 L30 90 L14 48 Z";
  const patterns = {
    solid: "",
    stripes: [0, 1, 2, 3, 4].map((i) => `<rect x="${58 + i * 20}" y="0" width="10" height="220" fill="${accent}"/>`).join(""),
    hoops: [0, 1, 2, 3, 4, 5].map((i) => `<rect x="0" y="${40 + i * 30}" width="200" height="14" fill="${accent}"/>`).join(""),
    sash: `<path d="M20 30 L70 10 L190 200 L140 220 Z" fill="${accent}"/>`,
    halves: `<rect x="100" y="0" width="100" height="220" fill="${accent}"/>`,
    band: `<rect x="0" y="92" width="200" height="34" fill="${accent}"/>`,
  };
  return raw(`<svg viewBox="0 0 200 220" role="img" aria-label="${escapeHtml(label)}" xmlns="http://www.w3.org/2000/svg">
  <defs><clipPath id="${id}"><path d="${body}"/></clipPath></defs>
  <g clip-path="url(#${id})">
    <rect width="200" height="220" fill="${base}"/>
    ${patterns[pattern] ?? ""}
    <path d="M14 48 L30 90 L50 80 L50 70 L28 58 Z M186 48 L170 90 L150 80 L150 70 L172 58 Z" fill="${trim}" opacity=".9"/>
    <path d="M50 200 Q100 208 150 200 L150 214 L50 214 Z" fill="${trim}"/>
    <path d="M60 22 L50 80 M140 22 L150 80" stroke="rgba(0,0,0,.12)" stroke-width="2" fill="none"/>
  </g>
  <path d="M82 12 Q100 34 118 12" fill="none" stroke="${trim}" stroke-width="6" stroke-linecap="round"/>
  <path d="${body}" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="1.5"/>
</svg>`);
}

export function bootSVG({ base = "#ffd21f", accent = "#1e3a8a", sole = "#1fa24a", kind = "campo" } = {}, label = "Chuteira") {
  base = C(base, "#ffd21f"); accent = C(accent, "#1e3a8a"); sole = C(sole, "#1fa24a");
  const upper = "M22 96 C20 74 40 66 70 61 L118 42 C134 35 150 31 162 36 L172 62 C194 68 216 74 226 88 C232 98 226 106 214 108 L30 108 C24 108 22 102 22 96 Z";
  const studs = kind === "campo"
    ? [42, 70, 150, 180, 206].map((x) => `<rect x="${x}" y="118" width="12" height="12" rx="3" fill="${sole}"/>`).join("")
    : kind === "society"
      ? Array.from({ length: 14 }, (_, i) => `<rect x="${32 + i * 13.5}" y="118" width="7" height="6" rx="2" fill="${sole}"/>`).join("")
      : "";
  const soleH = kind === "futsal" ? 14 : 10;
  return raw(`<svg viewBox="0 0 240 140" role="img" aria-label="${escapeHtml(label)}" xmlns="http://www.w3.org/2000/svg">
  <path d="M18 106 L228 106 C228 ${110 + soleH} 222 ${108 + soleH + 4} 210 ${108 + soleH + 4} L32 ${108 + soleH + 4} C22 ${108 + soleH + 4} 18 ${110 + soleH} 18 106 Z" fill="${sole}"/>
  ${studs}
  <path d="${upper}" fill="${base}"/>
  <path d="M60 92 C100 80 150 78 214 96" fill="none" stroke="${accent}" stroke-width="9" stroke-linecap="round"/>
  <path d="M118 42 C134 35 150 31 162 36 L172 62 C160 64 140 60 126 52 Z" fill="${accent}" opacity=".9"/>
  ${[0, 1, 2, 3].map((i) => `<path d="M${128 + i * 9} ${52 + i * 2} l10 -6" stroke="#f4f7f4" stroke-width="3" stroke-linecap="round"/>`).join("")}
  <path d="${upper}" fill="none" stroke="rgba(0,0,0,.22)" stroke-width="1.5"/>
</svg>`);
}

// Retorna a mídia de um produto: foto real (se houver) ou ilustração.
export function productMedia(p, { index = 0, eager = false } = {}) {
  const img = p.images?.[index];
  const url = img ? safeUrl(img) : "";
  if (url) {
    return raw(`<img src="${escapeHtml(url)}" alt="${escapeHtml(p.name)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" width="800" height="1000">`);
  }
  const art = p.art || {};
  return p.kind === "chuteira" ? bootSVG(art, p.name) : jerseySVG(art, p.name);
}
