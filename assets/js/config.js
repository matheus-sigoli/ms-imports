// Configuração PÚBLICA do front-end.
// A anon key do Supabase é pública por design: quem protege os dados são as políticas RLS.
// NUNCA coloque aqui a service_role key, tokens do Mercado Pago ou qualquer segredo.
// Esses ficam só nas variáveis de ambiente da Vercel (usadas pelas funções em /api).

export const CONFIG = Object.freeze({
  SUPABASE_URL: "https://lzvdjcqstevlxittqknf.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx6dmRqY3FzdGV2bHhpdHRxa25mIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwMTk0MjYsImV4cCI6MjExMTU5NTQyNn0.o8sIzO-V9rq7p6ALdMsPgG7EXDrClfrQJAWEY4qiUsM", // anon (pública)
  WHATSAPP_NUMBER: "5511941586970", // só dígitos, com DDI 55
  STORE_NAME: "MS IMPORTS",
  // Regras de frete exibidas no front. O valor cobrado é SEMPRE recalculado no servidor.
  FREE_SHIPPING_MIN_CENTS: 39900,
  FLAT_SHIPPING_CENTS: 2490,
  MAX_INSTALLMENTS: 12,
});

// Sem Supabase configurado, a loja roda em "modo demonstração" com produtos de exemplo.
export const DEMO_MODE = !CONFIG.SUPABASE_URL || !CONFIG.SUPABASE_ANON_KEY;
