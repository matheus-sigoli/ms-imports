// Utilidades HTTP das funções serverless: respostas, CORS fechado, rate limit, leitura segura do corpo.
import { env } from "./env.js";

export class HttpError extends Error {
  constructor(status, message, extra) { super(message); this.status = status; this.extra = extra; }
}

export function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(JSON.stringify(body));
}

export const clientIp = (req) =>
  String(req.headers["x-real-ip"] || req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown").split(",")[0].trim();

// Rate limit simples em memória (por instância). Em produção, some a isto uma regra
// de rate limit no Firewall da Vercel (ver docs/SEGURANCA.md) — instâncias não compartilham memória.
const buckets = new Map();
export function rateLimit(req, key, { limit, windowMs }) {
  const id = `${key}:${clientIp(req)}`;
  const now = Date.now();
  const b = buckets.get(id);
  if (!b || now > b.reset) { buckets.set(id, { count: 1, reset: now + windowMs }); return; }
  b.count += 1;
  if (b.count > limit) throw new HttpError(429, "Muitas tentativas. Espere um pouco e tente de novo.");
  if (buckets.size > 5000) for (const [k, v] of buckets) if (now > v.reset) buckets.delete(k);
}

// Requisições do navegador precisam vir do próprio site (defesa extra contra CSRF).
export function assertSameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return; // fetch same-origin em alguns navegadores omite; o Bearer/cookies não são usados para ações perigosas
  const allowed = new URL(env.SITE_URL).origin;
  const isLocal = /^http:\/\/localhost(:\d+)?$/.test(origin) && env.NODE_ENV !== "production";
  if (origin !== allowed && !isLocal) throw new HttpError(403, "Origem não permitida.");
}

export function assertMethod(req, ...methods) {
  if (!methods.includes(req.method)) throw new HttpError(405, "Método não permitido.");
}

export async function readJson(req, maxBytes = 16_384) {
  if (req.body && typeof req.body === "object") {
    if (JSON.stringify(req.body).length > maxBytes) throw new HttpError(413, "Requisição grande demais.");
    return req.body;
  }
  const type = String(req.headers["content-type"] || "");
  if (!type.includes("application/json")) throw new HttpError(415, "Envie JSON.");
  let size = 0; const chunks = [];
  for await (const c of req) { size += c.length; if (size > maxBytes) throw new HttpError(413, "Requisição grande demais."); chunks.push(c); }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"); }
  catch { throw new HttpError(400, "JSON inválido."); }
}

// Envolve o handler: erros conhecidos viram resposta limpa; erros inesperados não vazam detalhes.
export const handler = (fn) => async (req, res) => {
  try { await fn(req, res); }
  catch (e) {
    if (e instanceof HttpError) return send(res, e.status, { error: e.message, ...(e.extra || {}) });
    if (e?.expose) return send(res, e.status || 400, { error: e.message });
    console.error("[api]", req.url, e?.message, e?.stack?.split("\n")[1]);
    send(res, 500, { error: "Erro interno. Tente de novo em instantes." });
  }
};
