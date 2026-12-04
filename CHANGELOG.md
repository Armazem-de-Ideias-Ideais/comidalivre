# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/). Versões seguem [SemVer](https://semver.org/lang/pt-BR/).

## [0.1.0] · 2026-12-04

Primeira versão do MVP, a partir da especificação V2.0 e da identidade visual aprovadas.

### Adicionado
- Esquema do banco (Postgres + PostGIS) com RLS, funções de leitura e escrita, limites diários, moderação com justificativa pública e histórico de revisões.
- Taxonomia inicial: 6 famílias e 21 categorias, incluindo água potável e banheiros públicos gratuitos; 28 espécies com nomes em PT, EN e ES.
- 65 testes pgTAP de segurança, limites e dados.
- Telas: Explorar (mapa e lista), Página do ponto, Adicionar, Corrigir, Entrar, Perfil, Sobre e Carta de Princípios, Colheita consciente, Privacidade e termos, Dados abertos, Moderação.
- PT-BR, EN e ES.
- Cloudflare Worker: país inicial, busca de endereço (Nominatim com cache), exportação GeoJSON e CSV, prévias de link, cabeçalhos de segurança.
- Script de importação do OpenStreetMap que gera arquivo para revisão.
- CI no GitHub Actions.
