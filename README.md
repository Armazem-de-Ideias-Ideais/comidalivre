# Comida Livre

**Mapa colaborativo, gratuito e aberto dos recursos alimentares do comum.**
Árvores frutíferas em calçadas e praças, PANCs, hortas comunitárias, pomares públicos, cozinhas solidárias, geladeiras comunitárias, bancos de sementes, água potável e banheiros públicos gratuitos.

> A abundância que não vemos.

Piloto: Santa Maria (RS), projeto *100 Sementes de Abundância*. Uma iniciativa do Armazém de Ideias Ideais.
Controladora dos dados pessoais (LGPD): Coolmeia, Ideias em Cooperação · coolmeia@coolmeia.org.

## Licenças

| O quê | Licença |
|---|---|
| Código | [AGPL-3.0-only](LICENSE) |
| Base de dados (lugares, observações) | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| Fotos enviadas | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Mapa de fundo | © OpenStreetMap contributors · OpenFreeMap |

Veja [DATA_POLICY.md](DATA_POLICY.md).

## Como funciona

- **Frontend**: React 19 + TypeScript + Vite, mapa com MapLibre GL e estilo do OpenFreeMap. PT-BR, EN e ES.
- **Banco e login**: Supabase (Postgres + PostGIS, Row Level Security, Auth com link mágico e Google, Storage para fotos WebP).
- **Borda**: um Cloudflare Worker serve o site e alguns endpoints pequenos (país inicial, busca de endereço via Nominatim com cache, exportação de dados abertos, prévias de link).
- **Segurança**: o navegador só usa a chave pública *anon*. Toda escrita passa por funções do banco que checam login, limites e moderação. Coordenadas exatas de pontos sensíveis ficam em tabela que só a moderação lê.

Detalhes em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Rodar localmente

Requisitos: Node 20+, e para os testes do banco, PostgreSQL 15+ com PostGIS e pgTAP.

```bash
npm install
cp .env.example .env.local   # preencha com a URL e a chave anon de um projeto Supabase (ou deixe vazio)
npm run dev                  # http://localhost:5173
```

Sem Supabase configurado, o app abre, mostra o mapa e avisa que o banco não está ligado.

Para testar o Worker junto (busca de endereço, exportação):

```bash
npm run build
npx wrangler dev --var SUPABASE_URL:https://SEU.supabase.co --var SUPABASE_ANON_KEY:sua-chave-anon
```

## Testes

```bash
npm run typecheck   # TypeScript (app e Worker)
npm test            # testes de unidade (vitest)
npm run test:db     # migrações + pgTAP num banco temporário (PGURL=postgres://...)
```

## Estrutura

```
src/            app React (pages/, components/, lib/, i18n/)
worker/src/     Cloudflare Worker
supabase/       migrações SQL, testes pgTAP e um shim local que imita o Supabase
scripts/        teste do banco e importação do OpenStreetMap
docs/           arquitetura, design, implantação e decisões (ADRs)
```

## Contribuir

Leia [CONTRIBUTING.md](CONTRIBUTING.md), [GOVERNANCE.md](GOVERNANCE.md) e a Carta de Princípios na página *Sobre* do app. Falhas de segurança: [SECURITY.md](SECURITY.md).
