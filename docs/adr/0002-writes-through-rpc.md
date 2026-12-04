# ADR 0002 · Toda escrita passa por funções do banco

- Status: aceita (2026-12-04)

## Contexto
O navegador fala direto com o Supabase usando a chave pública. Regras de negócio (limites, moderação, privacidade) não podem depender do frontend.

## Decisão
`anon` e `authenticated` têm só `SELECT` (filtrado por RLS). Toda escrita é feita por funções `security definer` com `search_path` fixo, que validam login, papel, limites e estado, e devolvem códigos curtos de erro traduzidos no app.

## Consequências
- Uma única fonte de verdade para regras, coberta por testes pgTAP.
- Mudanças de regra exigem migração nova.
