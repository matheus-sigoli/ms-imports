// Variáveis de ambiente do servidor (configure na Vercel → Settings → Environment Variables).
// Nenhum desses valores pode ir para o front-end.
const read = (k, d) => process.env[k] ?? d;
const int = (k, d) => { const n = Number.parseInt(read(k, ""), 10); return Number.isFinite(n) ? n : d; };

export const env = {
  NODE_ENV: read("NODE_ENV", "development"),
  SITE_URL: read("SITE_URL", "http://localhost:3000"),
  SUPABASE_URL: read("SUPABASE_URL", ""),
  SUPABASE_ANON_KEY: read("SUPABASE_ANON_KEY", ""),
  SUPABASE_SERVICE_ROLE_KEY: read("SUPABASE_SERVICE_ROLE_KEY", ""),
  MP_ACCESS_TOKEN: read("MP_ACCESS_TOKEN", ""),
  MP_WEBHOOK_SECRET: read("MP_WEBHOOK_SECRET", ""),
  INFINITEPAY_HANDLE: read("INFINITEPAY_HANDLE", ""),
  INFINITEPAY_API_KEY: read("INFINITEPAY_API_KEY", ""),
  WHATSAPP_NUMBER: read("WHATSAPP_NUMBER", ""),
  FREE_SHIPPING_MIN_CENTS: int("FREE_SHIPPING_MIN_CENTS", 39900),
  FLAT_SHIPPING_CENTS: int("FLAT_SHIPPING_CENTS", 2490),
  ORDER_HOLD_MINUTES: int("ORDER_HOLD_MINUTES", 30),
  WHATSAPP_HOLD_MINUTES: int("WHATSAPP_HOLD_MINUTES", 60),
};

export function requireEnv(...keys) {
  const missing = keys.filter((k) => !env[k]);
  if (missing.length) {
    console.error("[env] faltando:", missing.join(", "));
    const e = new Error("Loja em configuração. Tente mais tarde."); e.status = 503; e.expose = true; throw e;
  }
}
