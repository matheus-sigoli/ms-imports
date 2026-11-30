// Acesso ao Supabase com a service_role (somente no servidor).
import { env } from "./env.js";
import { HttpError } from "./http.js";

const headers = () => ({
  apikey: env.SUPABASE_SERVICE_ROLE_KEY,
  Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
  "Content-Type": "application/json",
});

async function parse(res) {
  const text = await res.text();
  let body = null; try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  if (!res.ok) {
    const err = new Error(body?.message || `supabase ${res.status}`);
    err.code = body?.code; err.status = res.status; err.details = body?.details;
    throw err;
  }
  return body;
}

export async function rpc(fn, args) {
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: headers(), body: JSON.stringify(args) });
  return parse(res);
}

export async function select(path) {
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, { headers: headers() });
  return parse(res);
}

export async function insert(table, row, { ignoreDuplicates = false, onConflict = "" } = {}) {
  const qs = onConflict ? `?on_conflict=${encodeURIComponent(onConflict)}` : "";
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/${table}${qs}`, {
    method: "POST",
    headers: { ...headers(), Prefer: `return=minimal${ignoreDuplicates ? ",resolution=ignore-duplicates" : ""}` },
    body: JSON.stringify(row),
  });
  return parse(res);
}

export async function update(path, patch) {
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, { method: "PATCH", headers: { ...headers(), Prefer: "return=minimal" }, body: JSON.stringify(patch) });
  return parse(res);
}

// Valida o JWT do cliente perguntando ao próprio Supabase Auth (nunca confiamos no token sem checar).
export async function userFromRequest(req) {
  const h = String(req.headers.authorization || "");
  const m = h.match(/^Bearer\s+([A-Za-z0-9._-]{20,4096})$/);
  if (!m) return null;
  const res = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, { headers: { apikey: env.SUPABASE_ANON_KEY || env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${m[1]}` } });
  if (!res.ok) throw new HttpError(401, "Sessão expirada. Entre de novo.");
  const u = await res.json();
  return u?.id ? { id: u.id, email: u.email } : null;
}
