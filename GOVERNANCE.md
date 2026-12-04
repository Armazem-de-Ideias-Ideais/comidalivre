# Governança

O Comida Livre é um bem comum digital. Esta é a governança inicial do piloto, para ser revista pela comunidade.

## Papéis

| Papel | Quem | O que pode fazer |
|---|---|---|
| Visitante | qualquer pessoa | ver o mapa, a lista, os dados abertos |
| Contribuidora | qualquer pessoa com conta | adicionar lugares, registrar visitas, sugerir correções, enviar fotos, denunciar |
| Moderação | pessoas indicadas | aprovar categorias pré-moderadas, revisar denúncias e sugestões, mesclar duplicatas, ocultar ou remover |
| Administração | coordenação do projeto | tudo da moderação, mais definir papéis |

Papéis são definidos pela função `set_user_role`, que só a administração executa. A responsável legal pelos dados pessoais (LGPD) é a **Coolmeia, Ideias em Cooperação**.

## Moderação

- Prazo de revisão: 48 horas. Depois disso, a fila sobe para a administração.
- Toda ação de moderação exige uma **justificativa pública**, registrada em `moderation_actions` (só acrescenta, nunca apaga).
- Categorias das famílias C (excedentes e resgate) e D (cozinhas, geladeiras, bancos de alimentos) passam por revisão antes de aparecer, porque envolvem pessoas atendidas e responsáveis.
- Antes de aprovar: o ponto não expõe endereço residencial nem pessoas atendidas; há responsável identificado e ciente; regras de conservação e validade estão claras.
- Não há ranking de pessoas. Contamos lugares, não competimos.

## Decisões

- Decisões de produto e de dados são registradas como ADRs em `docs/adr/`.
- Mudanças nas licenças, na política de dados ou nesta governança precisam de aprovação escrita da coordenação do projeto.
- Novas camadas do mapa do comum (por exemplo, eventos ou abrigos) entram como novas famílias de categorias, discutidas em *issue* pública.
