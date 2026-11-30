# ADR 0001: HTML/CSS/JS puro + Supabase + Vercel

- **Status:** aceita (29/11/2026)
- **Decidido por:** Matheus, na pergunta inicial do projeto

## Contexto
Loja pequena de camisas e chuteiras, com catálogo, carrinho, contas, painel admin e três formas de pagamento. Mesma stack já usada na Bella Pizzaria.

## Decisão
Front estático em HTML/CSS/JavaScript (ES modules, sem build), banco e autenticação no Supabase, funções serverless da Vercel em `/api` para tudo que envolve dinheiro ou segredos.

## Consequências
- Deploy simples e barato; nada para compilar.
- Toda regra que precisa de confiança roda no servidor ou no banco (RLS), nunca só no navegador.
- Sem framework, o cabeçalho/rodapé são montados por `assets/js/ui.js`. Páginas dependem de JavaScript para renderizar.
- Alternativa descartada: Next.js (mais robusto, mas exigiria build e não foi a escolha).
