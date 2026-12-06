# Implantação

Ambientes:

| Ambiente | Endereço | Worker | Supabase |
|---|---|---|---|
| staging | comidalivre-staging.armazemdeideias.org | `comidalivre-staging` | projeto de staging |
| produção | comidalivre.armazemdeideias.org | `comidalivre` | projeto de produção |

Nenhum serviço pago é necessário para o piloto: Supabase Free, Cloudflare Workers Free, OpenFreeMap e Nominatim são gratuitos. O plano Free do Supabase permite 2 projetos ativos por organização; veja a decisão registrada antes de criar um novo.

## 1. Supabase

### Projeto atual (criado em 2026-12-06)

| Item | Valor |
|---|---|
| Projeto | **Comida Livre**, ref `qyrgtnkhsebudioaedbh`, região `sa-east-1`, plano Free |
| URL | `https://qyrgtnkhsebudioaedbh.supabase.co` |
| Chave publicável | `sb_publishable_94beSvceZsSVpchtFP9Srw_SzgI4EOf` (pública; já em `wrangler.jsonc` e `.env.production`) |
| Migrações aplicadas | todas de `supabase/migrations/`, até `20261206120000_advisor_fixes.sql` |

Por enquanto é o único projeto: serve a staging e a produção. Quando houver um segundo
projeto para staging, troque os valores do ambiente `staging` em `wrangler.jsonc`.

Os alertas restantes do *Security Advisor* ("SECURITY DEFINER callable by authenticated")
são intencionais: toda escrita passa por essas funções (ADR 0002), e cada uma confere
quem chama com `require_user()` ou `require_moderator()`.

### Passos para um projeto novo

1. Crie o projeto (região São Paulo, `sa-east-1`).
2. Aplique as migrações em ordem (`supabase db push`, ou o SQL de cada arquivo em `supabase/migrations/`). Não aplique `supabase/local/`.
3. Auth:
   - *Site URL*: o endereço do ambiente.
   - *Redirect URLs*: `https://<endereço>/**`.
   - Provedores: e-mail (link mágico) e Google (crie o cliente OAuth no Google Cloud com o *callback* `https://<projeto>.supabase.co/auth/v1/callback`).
   - Modelo do e-mail do link mágico em português.
4. Copie a **URL** e a chave **anon** (públicas). Não copie a `service_role` para lugar nenhum do app.
5. Promova a primeira pessoa administradora pelo SQL Editor (uma vez):
   ```sql
   update public.profiles set role = 'admin' where id = '<uuid do usuário>';
   ```
   Depois disso, papéis são definidos pelo próprio app via `set_user_role`.

## 2. Cloudflare

1. Em `wrangler.jsonc`, preencha `SUPABASE_URL` e `SUPABASE_ANON_KEY` do ambiente (são públicos).
2. Faça o build com as mesmas variáveis para o navegador:
   ```bash
   VITE_SUPABASE_URL=... VITE_SUPABASE_ANON_KEY=... VITE_SITE_URL=https://comidalivre-staging.armazemdeideias.org \
     npm run build
   npx wrangler deploy --env staging
   ```
3. O domínio personalizado é criado pelo próprio deploy (`custom_domain: true`) na zona `armazemdeideias.org`. Isso só cria o registro do subdomínio novo; não altera outros registros da zona.

## 3. Verificação

- `/` abre o mapa; `/api/geo` responde com país; `/export/places.csv` baixa com a linha de atribuição.
- Login por link mágico funciona e volta para a página de origem.
- Uma conta comum não consegue ler `place_private` nem escrever direto nas tabelas (já coberto pelos testes pgTAP).

## 4. Dados iniciais

Para o piloto de Santa Maria, gere a importação do OSM e revise antes de aplicar:

```bash
node scripts/import-osm.mjs                # gera out/osm-santa-maria.{geojson,sql}
psql "$DATABASE_URL" -f out/osm-santa-maria.sql   # só depois da revisão
```
