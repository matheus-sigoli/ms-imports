// Utilidades compartilhadas. Tudo que vira HTML passa por escape.

const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "`": "&#96;" };
export const escapeHtml = (v) => String(v ?? "").replace(/[&<>"'`]/g, (c) => ESC[c]);

// Marca um trecho como HTML confiável (gerado pelo próprio código, nunca por dados do usuário).
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Safe(String(s));

// Template com escape automático: html`<p>${nome}</p>`
export function html(strings, ...values) {
  let out = "";
  strings.forEach((str, i) => {
    out += str;
    if (i < values.length) out += render(values[i]);
  });
  return new Safe(out);
}
function render(v) {
  if (v instanceof Safe) return v.s;
  if (Array.isArray(v)) return v.map(render).join("");
  if (v === false || v == null) return "";
  return escapeHtml(v);
}

export function mount(el, content) {
  if (typeof el === "string") el = document.querySelector(el);
  if (!el) return null;
  el.innerHTML = content instanceof Safe ? content.s : escapeHtml(content);
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const money = (cents) => BRL.format((Number(cents) || 0) / 100);

export function installments(cents, max = 12) {
  const n = max;
  return `${n}x de ${money(Math.ceil(cents / n))}`;
}

// Só aceita URLs http(s) ou caminhos relativos do próprio site (evita javascript: em src/href).
export function safeUrl(u) {
  try {
    const url = new URL(u, location.origin);
    if (url.protocol === "https:" || (url.protocol === "http:" && url.hostname === location.hostname)) return url.href;
  } catch { /* noop */ }
  return "";
}

export const params = () => new URLSearchParams(location.search);

export function debounce(fn, ms = 250) {
  let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

export const onlyDigits = (s) => String(s ?? "").replace(/\D+/g, "");

export function maskPhone(v) {
  const d = onlyDigits(v).slice(0, 11);
  if (d.length <= 10) return d.replace(/(\d{0,2})(\d{0,4})(\d{0,4})/, (m, a, b, c) => [a && `(${a}`, a.length === 2 ? ") " : "", b, c && `-${c}`].join(""));
  return d.replace(/(\d{2})(\d{5})(\d{0,4})/, "($1) $2-$3");
}
export const maskCep = (v) => onlyDigits(v).slice(0, 8).replace(/(\d{5})(\d{1,3})/, "$1-$2");

export const isEmail = (s) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/.test(String(s).trim());

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function formatDate(iso) {
  try { return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }); }
  catch { return ""; }
}

export const STATUS_LABEL = {
  aguardando_pagamento: "Aguardando pagamento",
  aguardando_whatsapp: "Aguardando confirmação no WhatsApp",
  pago: "Pago",
  separando: "Em separação",
  enviado: "Enviado",
  entregue: "Entregue",
  cancelado: "Cancelado",
  expirado: "Expirado",
};
