# Política de dados

## O que é aberto

Lugares publicados, suas categorias, espécies, posição pública, acesso, horários, meses de safra, data da última visita e fonte. Tudo isso forma a base do Comida Livre, publicada sob **ODbL 1.0**.

Baixe em `/export/places.geojson` ou `/export/places.csv`. Ao reutilizar, cite "© Comida Livre contributors, ODbL 1.0" e compartilhe melhorias da base sob a mesma licença.

Fotos: **CC BY-SA 4.0**, com crédito ao Comida Livre.

## O que não é aberto

- E-mail e dados de login (ficam no Supabase Auth).
- Coordenada exata de pontos marcados como aproximados, e contato de responsáveis: só a moderação vê.
- Autoria das observações aparece só pelo nome público que a pessoa escolheu.
- IP: o servidor não guarda.

## Precisão e frescor

- Pontos aproximados são mostrados no centro de uma célula de cerca de 300 m.
- Bancos de sementes, mudas e as categorias solidárias usam ponto aproximado por padrão.
- Frescor pela última visita confirmada: até 6 meses, recente; até 1 ano, envelhecendo; até 2 anos, desbotado no mapa; mais de 2 anos, oculto do mapa (mas segue nos dados). Sem nenhuma visita confirmada, o ponto aparece como "não confirmado".

## Importações

Só importamos de fontes com licença compatível com ODbL, registrando a fonte em `data_sources` e a referência original em `source_ref`. A primeira fonte prevista é o OpenStreetMap (ODbL). Licenças de Falling Fruit e Mundraub ainda não foram verificadas e por isso não são importadas.

## Seus direitos (LGPD)

Na página *Privacidade* ou no *Perfil* você pode baixar todos os seus dados e excluir a conta. Ao excluir, seu perfil e seu e-mail são apagados; os lugares que você publicou continuam no mapa sem seu nome, porque fazem parte da base aberta.

Controladora: Coolmeia, Ideias em Cooperação · coolmeia@coolmeia.org.
