# ADR 0003: Nenhum script de terceiros no navegador

- **Status:** aceita (29/11/2026)

## Decisão
Fontes (Big Shoulders Display e Barlow) e o player Lottie são hospedados no próprio site (`npm run vendor` copia de `node_modules`). O cliente do Supabase foi escrito à mão em `assets/js/supa.js` (REST + Auth + Storage), sem `supabase-js` via CDN.

## Por quê
A CSP fica `script-src 'self'`: mesmo que alguém consiga injetar HTML, o navegador não executa script externo. Isso protege a sessão (guardada no `localStorage`) e o checkout.

## Consequências
- Atualizar o player Lottie ou as fontes exige trocar a versão no `package.json` e rodar `npm run vendor`.
- O `supa.js` cobre só o que a loja usa; recursos novos do Supabase (Realtime, OAuth) precisariam ser adicionados.
