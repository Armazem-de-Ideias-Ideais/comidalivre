# ADR 0003 · Privacidade da localização

- Status: aceita (2026-12-04)

## Contexto
Alguns pontos (bancos de sementes, cozinhas e geladeiras solidárias, plantas em quintais com acesso autorizado) podem expor casas ou pessoas atendidas.

## Decisão
- Duas colunas de posição: `places.geom_public` (pública) e `place_private.geom_exact` (só moderação).
- Ponto aproximado: centro de uma célula de ~300 m, desenhado como círculo tracejado.
- Algumas categorias são sempre aproximadas; a pessoa pode escolher aproximar qualquer ponto.
- Denúncias de privacidade, risco, local sensível e propriedade privada ocultam o ponto na hora.
- Fotos são reprocessadas no navegador para remover EXIF.

## Consequências
Rotas exatas para pontos aproximados não existem por design; quem precisa entra em contato pelo canal do responsável.
