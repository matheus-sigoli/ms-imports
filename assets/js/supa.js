// Cliente Supabase mínimo (REST + Auth + Storage) sem dependências externas.
// Motivo: não carregar scripts de CDN de terceiros (CSP script-src 'self') — ver docs/adr/0003.
import { CONFIG, DEMO_MODE } from "./config.js";

const KEY = "ms_session_v1";
const base = CONFIG.SUPABASE_URL.replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(message, status, code) { super(message); this.status = status; this.code = code; }
}

function readSession() {
  try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; }
}
function writeSession(s) {
  if (s) localStorage.setItem(KEY, JSON.stringify({
    access_token: s.access_token, refresh_token: s.refresh_token,
    expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600),
    user: s.user ? { id: s.user.id, email: s.user.email, user_metadata: s.user.user_metadata || {} } : null,
  }));
  else localStorage.removeItem(KEY);
  window.dispatchEvent(new CustomEvent("auth:change"));
}

let refreshing = null;
async function validSession() {
  const s = readSession();
  if (!s) return null;
  if (s.expires_at - 60 > Date.now() / 1000) return s;
  refreshing ??= authFetch("/token?grant_type=refresh_token", { refresh_token: s.refresh_token })
    .then((ns) => { writeSession(ns); return readSession(); })
    .catch(() => { writeSession(null); return null; })
    .finally(() => { refreshing = null; });
  return refreshing;
}

async function parse(res) {
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  if (!res.ok) {
    const msg = body?.msg || body?.message || body?.error_description || body?.error || "Erro de comunicação.";
    throw new ApiError(translate(msg), res.status, body?.code || body?.error_code);
  }
  return body;
}

function translate(msg) {
  const m = String(msg);
  if (/Invalid login credentials/i.test(m)) return "E-mail ou senha incorretos.";
  if (/Email not confirmed/i.test(m)) return "Confirme seu e-mail pelo link que enviamos antes de entrar.";
  if (/User already registered/i.test(m)) return "Já existe uma conta com esse e-mail. Tente entrar.";
  if (/Password should be at least/i.test(m)) return "A senha precisa ter pelo menos 8 caracteres.";
  if (/rate limit/i.test(m)) return "Muitas tentativas. Espere um minuto e tente de novo.";
  if (/row-level security|permission denied/i.test(m)) return "Você não tem permissão para essa ação.";
  return m;
}

async function authFetch(path, body, token) {
  if (DEMO_MODE) throw new ApiError("Login indisponível no modo demonstração. Configure o Supabase em assets/js/config.js.", 503);
  const res = await fetch(`${base}/auth/v1${path}`, {
    method: "POST",
    headers: { apikey: CONFIG.SUPABASE_ANON_KEY, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  return parse(res);
}

export const auth = {
  session: readSession,
  user: () => readSession()?.user ?? null,
  async signIn(email, password) {
    const s = await authFetch("/token?grant_type=password", { email, password });
    writeSession(s); return s.user;
  },
  async signUp(email, password, full_name) {
    const r = await authFetch("/signup", { email, password, data: { full_name } });
    if (r?.access_token) writeSession(r);
    return r;
  },
  async recover(email) {
    return authFetch("/recover", { email, redirect_to: `${location.origin}/entrar.html?modo=nova-senha` });
  },
  async updatePassword(password, token) {
    const t = token || (await validSession())?.access_token;
    const res = await fetch(`${base}/auth/v1/user`, {
      method: "PUT",
      headers: { apikey: CONFIG.SUPABASE_ANON_KEY, Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    return parse(res);
  },
  async signOut() {
    const s = readSession();
    writeSession(null);
    if (s && !DEMO_MODE) {
      fetch(`${base}/auth/v1/logout`, { method: "POST", headers: { apikey: CONFIG.SUPABASE_ANON_KEY, Authorization: `Bearer ${s.access_token}` } }).catch(() => {});
    }
  },
  // usado após o link de recuperação (tokens chegam no hash da URL)
  consumeRecoveryHash() {
    const h = new URLSearchParams(location.hash.slice(1));
    if (h.get("type") === "recovery" && h.get("access_token")) {
      const token = h.get("access_token");
      history.replaceState(null, "", location.pathname + location.search);
      return token;
    }
    return null;
  },
  async token() { return (await validSession())?.access_token ?? null; },
};

// REST (PostgREST). path ex.: "products?select=*&active=eq.true"
export async function rest(path, { method = "GET", body, prefer, signal } = {}) {
  if (DEMO_MODE) throw new ApiError("Banco não configurado (modo demonstração).", 503);
  const token = (await auth.token()) || CONFIG.SUPABASE_ANON_KEY;
  const res = await fetch(`${base}/rest/v1/${path}`, {
    method, signal,
    headers: {
      apikey: CONFIG.SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(prefer ? { Prefer: prefer } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return parse(res);
}

export const rpc = (fn, args = {}) => rest(`rpc/${encodeURIComponent(fn)}`, { method: "POST", body: args });

// Upload para o Storage (somente admins conseguem, por política RLS do bucket).
export async function upload(bucket, path, file) {
  const token = await auth.token();
  const res = await fetch(`${base}/storage/v1/object/${bucket}/${path}`, {
    method: "POST",
    headers: { apikey: CONFIG.SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, "Content-Type": file.type, "x-upsert": "false" },
    body: file,
  });
  await parse(res);
  return `${base}/storage/v1/object/public/${bucket}/${path}`;
}

// Chamada às funções serverless do próprio site (/api/*)
export async function api(path, body, { method = "POST" } = {}) {
  const token = DEMO_MODE ? null : await auth.token();
  const res = await fetch(`/api/${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: method === "GET" ? undefined : JSON.stringify(body ?? {}),
    credentials: "same-origin",
  });
  return parse(res);
}
