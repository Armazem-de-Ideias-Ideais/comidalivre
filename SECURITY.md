# Segurança

## Como relatar uma falha

Escreva para **coolmeia@coolmeia.org** com o assunto `[Comida Livre] segurança`. Não abra *issue* pública para falhas que exponham dados pessoais ou coordenadas protegidas. Responderemos em até 7 dias.

## Modelo de segurança

- O navegador usa apenas a chave pública *anon* do Supabase. Ela não dá acesso a nada que as regras de linha (RLS) não liberem.
- `anon` e `authenticated` só têm `SELECT` nas tabelas, filtrado por RLS. `INSERT`, `UPDATE` e `DELETE` foram revogados.
- Toda escrita passa por funções `security definer` com `search_path` fixo, que checam login, papel, limites diários e moderação, e devolvem códigos curtos de erro.
- Coordenadas exatas e contatos de responsáveis ficam em `place_private` e `revision_private`, legíveis só pela moderação. O público vê o ponto aproximado (centro de uma célula de ~300 m) quando a categoria ou a pessoa pede.
- Denúncias de risco, privacidade, local sensível ou propriedade privada ocultam o ponto na hora, até a revisão.
- Fotos são convertidas em WebP no navegador, o que remove EXIF e a localização do aparelho. O bucket só aceita WebP de até 10 MB, na pasta do próprio usuário.
- O Worker não guarda IPs. O país vem de `request.cf.country` e não é registrado.
- Cabeçalhos: CSP restrita, `nosniff`, `frame-ancestors 'none'`, HSTS e `Permissions-Policy`.

## Segredos

Nenhum segredo vive no repositório. A `service_role` do Supabase não é usada pelo app nem pelo Worker. Credenciais de implantação (Cloudflare, Supabase) ficam nos segredos do GitHub Actions ou na máquina de quem administra.
