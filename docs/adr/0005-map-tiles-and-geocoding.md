# ADR 0005 · Mapa de fundo e busca de endereço

- Status: aceita (2026-12-04)

## Decisão
- Tiles vetoriais e estilo do OpenFreeMap (gratuito, sem chave, dados OSM). MapLibre GL no navegador.
- Busca de endereço e país pelo Nominatim, sempre via o Worker: identificação por User-Agent, cache na borda (7 dias para busca, 30 para país) e espaçamento de 1 s, conforme a política de uso.
- País inicial pelo `request.cf.country`, sem guardar IP.

## Consequências
- Sem custo e sem chave no frontend.
- Se o uso crescer além da política do Nominatim, trocamos o `NOMINATIM_URL` por uma instância própria ou outro provedor sem mudar o app.
