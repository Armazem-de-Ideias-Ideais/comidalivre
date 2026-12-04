# ADR 0006 · Água e banheiros no MVP; novas camadas como famílias

- Status: aceita (2026-12-04, decisão de Rafael)

## Contexto
Surgiu a ideia de um mapa de todo o comum (eventos, museus, abrigos). Para o MVP, a pergunta foi se água e banheiros públicos gratuitos entram.

## Decisão
- A família F passa a ser "Água e banheiros": água potável e banheiros públicos gratuitos.
- Outras camadas ficam fora do MVP. A arquitetura de famílias e categorias (com `resource_kind`, `extra_fields` e `moderation` por categoria) permite adicioná-las depois sem mudar o esquema.
