# Arquitetura

```
 Navegador (React + MapLibre)
   │  HTML/JS/CSS, /api/*, /export/*, /p/:id          tiles e estilo
   ├──────────────► Cloudflare Worker + Static Assets   ◄── OpenFreeMap (tiles.openfreemap.org)
   │                   │  /api/geocode, /api/reverse ──► Nominatim (OSM), com cache na borda
   │                   │  /export/*, /p/:id ───────────► Supabase REST (chave anon)
   │  RPC, Auth, Storage (chave anon + JWT do usuário)
   └──────────────► Supabase: Postgres + PostGIS + RLS, Auth, Storage
```

## Frontend (`src/`)

- `main.tsx` monta `BrowserRouter`, `AppProvider` e `App`. `App.tsx` define as rotas; telas de formulário e moderação carregam sob demanda.
- `lib/app.tsx`: contexto com categorias, sessão, papel, *toast* e tradução de códigos de erro do banco (`errors.<código>`).
- `lib/api.ts`: um wrapper fino por função do banco. Erros viram `ApiError(code)`.
- `lib/maplibre.ts`: aponta o *web worker* do MapLibre para o arquivo que o Vite gera.
- `components/MapView.tsx`: fonte GeoJSON com *clusters* e marcadores HTML (pino com cor da família, ícone da categoria, selos de acesso restrito e fora de safra, círculo tracejado para ponto aproximado). Se o estilo não carrega em 12 s, a tela cai para a lista.
- Estado do mapa na URL: `?at=lat,lng,zoom&f=famílias&q=free,season&p=<id>`.
- `lib/image.ts`: converte fotos em WebP no navegador (remove EXIF) e gera miniatura.
- `i18n/`: PT-BR, EN, ES. O idioma segue o navegador e pode ser trocado no menu.

## Banco (`supabase/migrations/`)

1. `core_schema`: extensões (postgis, pg_trgm, unaccent em `extensions`), enums e tabelas.
2. `security_and_rpc`: RLS, revogação de escrita direta, funções auxiliares, funções de leitura (`places_in_bbox`, `place_detail`, `search_places`, `nearby_places`, `export_places`, `public_stats`...), escrita (`create_place`, `add_observation`, `update_place`, `report`, `register_photo`, perfil e LGPD) e moderação (`moderation_queue`, `moderate_place`, `review_suggestion`, `resolve_report`, `merge_places`, `restore_revision`, `set_user_role`).
3. `taxonomy_seed`: famílias, categorias e espécies.
4. `storage_photos`: bucket público `photos` (só WebP, 10 MB, pasta do próprio usuário).

Princípios:
- Leitura pública só de lugares publicados. Pendentes e ocultos só para autoria e moderação.
- `geom_public` é o que o mundo vê; `place_private.geom_exact` é a posição real. Para pontos aproximados, `approximate_point()` leva ao centro de uma célula de ~300 m.
- Cada edição grava um *snapshot* em `revisions`, o que permite restaurar.
- Cada ação de moderação grava uma linha em `moderation_actions` com justificativa pública; ações automáticas (por denúncia) são marcadas.

Os testes (`supabase/tests/`) rodam num Postgres comum com `supabase/local/00_supabase_shim.sql`, que imita os papéis `anon`, `authenticated` e `service_role`, `auth.users` e `auth.uid()`. O shim é só para testes locais e nunca é aplicado no Supabase.

## Worker (`worker/src/`)

- Serve `dist/` como *static assets*, com fallback de SPA. Só `/api/*`, `/export/*` e `/p/*` passam pelo código do Worker.
- `/api/geo`: país pelo `request.cf.country` e uma tabela de vistas iniciais (`countries.ts`). Nada é gravado.
- `/api/geocode` e `/api/reverse`: proxy do Nominatim, identificado por User-Agent, com cache de 7 e 30 dias e espaçamento de 1 s por isolate.
- `/export/places.{geojson,csv}`: lê `export_places` em páginas de 1000, cacheia por 1 h, inclui atribuição ODbL e neutraliza fórmulas no CSV.
- `/p/:id`: devolve o mesmo HTML do app com título e Open Graph do lugar (HTMLRewriter).
- Cabeçalhos de segurança no Worker e em `public/_headers` (mantidos iguais).

## Decisões

Veja `docs/adr/`.
