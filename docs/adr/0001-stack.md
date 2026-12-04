# ADR 0001 · Stack: React + Vite, Supabase, Cloudflare Worker

- Status: aceita (2026-12-04)

## Contexto
Projeto comunitário, sem orçamento fixo, que precisa de mapa rápido no celular, login simples, dados geográficos e custo zero no piloto.

## Decisão
- React 19 + TypeScript + Vite para o app (SPA, carregamento sob demanda).
- Supabase (Postgres + PostGIS, RLS, Auth, Storage) como banco e login.
- Cloudflare Worker com Static Assets para servir o site e os poucos endpoints de borda.

## Consequências
- Tudo cabe nos planos gratuitos no piloto.
- A lógica de negócio fica no banco (funções e RLS), testável com pgTAP, e não num servidor próprio.
- Dependemos do limite de 2 projetos gratuitos por organização no Supabase.
