# Como contribuir

Obrigado por cuidar do comum. Há três jeitos de contribuir.

## 1. Mapeando

Use o app: adicione lugares, confirme visitas, corrija informações e denuncie riscos. Tudo o que você publica entra na base aberta sob ODbL, e as fotos sob CC BY-SA 4.0.

## 2. Com código, design ou tradução

1. Abra uma *issue* antes de mudanças grandes, para combinar o caminho.
2. Crie um branch a partir de `main`.
3. Antes de abrir o PR, rode:
   ```bash
   npm run typecheck && npm test && npm run build
   npm run test:db   # se mexeu em supabase/
   ```
4. Descreva no PR o que muda para quem usa o mapa e como você testou.

Regras do projeto:

- **Nada de segredos no frontend.** Variáveis `VITE_*` vão para o navegador. Só a URL e a chave *anon* do Supabase podem estar lá. Nunca use a `service_role` no app nem no Worker.
- **Escrita só por funções do banco.** Novas operações de escrita viram funções `security definer` com `set search_path`, checagem de login e limites, e testes pgTAP.
- **Toda mudança de banco é uma migração nova** em `supabase/migrations/`. Nunca edite uma migração já aplicada em produção.
- **Privacidade por padrão.** Coordenadas exatas de pontos sensíveis ficam em `place_private`. Não adicione coleta de dados pessoais sem passar pela governança.
- **Acessibilidade.** Alvos de toque de 44 px ou mais, contraste AA, rótulos em todos os campos, tudo utilizável sem o mapa (a Lista).
- **Textos nos três idiomas.** Toda string nova entra em `src/i18n/pt-BR.ts`, `en.ts` e `es.ts`.
- **Dados reais.** Não publique dados inventados. Importações vêm de fontes com licença compatível com ODbL e passam por revisão (veja `scripts/import-osm.mjs`).

Ao contribuir, você aceita licenciar seu código sob AGPL-3.0-only.

## 3. Moderando

Pessoas moderadoras são indicadas pela governança do projeto. Veja [GOVERNANCE.md](GOVERNANCE.md).
