# Sistema visual

A identidade completa (conceito, logo, paletas e todas as telas do MVP) foi aprovada em 2026-12-04 e está no canvas de design do projeto. Este arquivo lista o que o código usa. Os valores vivem em `src/styles.css` (`:root`).

## Logo
Pino de mapa com uma fruta e uma folha (`src/components/Logo.tsx`, `public/favicon.svg`). Versões: símbolo e horizontal. A imagem de compartilhamento é `public/og.png`.

## Tipografia
- **Fraunces** (serifada) para títulos e números de destaque: `--serif`.
- **Inter** para texto e interface: `--sans`.

## Cores base

| Token | Valor | Uso |
|---|---|---|
| `--bg` | #F5F3E8 | fundo |
| `--card` | #FFFFFF | cartões |
| `--ink` | #1F2A22 | texto |
| `--ink-2` | #3D4A40 | texto secundário |
| `--muted` | #5A6B5E | legendas |
| `--line` | #DDD8C4 | bordas |
| `--green` | #346747 | ação principal, marca |
| `--terracotta` | #D8653D | botão de adicionar, destaque |
| `--terracotta-dark` | #B04A26 | texto em terracota (contraste AA) |
| `--warn-bg` / `--warn-ink` | #FBEFCB / #6B4E00 | avisos |
| `--danger-bg` / `--danger-ink` | #F6D8CC / #8A3418 | riscos e exclusão |

## Famílias

| Família | Token | Cor | Tinta do ícone |
|---|---|---|---|
| A · Plantas e frutos livres | `--fam-a` | #D8653D | branco |
| B · Cultivo comunitário | `--fam-b` | #5F7F3E | branco |
| C · Excedentes e partilha | `--fam-c` | #E9B949 | #1F2A22 |
| D · Solidariedade alimentar | `--fam-d` | #7B4B7A | branco |
| E · Sementes e mudas | `--fam-e` | #346747 | branco |
| F · Água e banheiros | `--fam-f` | #2E6A92 | branco |

## Pinos (`src/lib/pins.ts`)
- Mesma silhueta para todos; a cor diz a família e o ícone diz a categoria.
- Selos: cadeado (acesso com horário ou permissão) e relógio (fora de safra).
- Ponto aproximado: círculo tracejado, sem pino.
- Grupos: círculo verde com a contagem.
- Frescor: pontos de 1 a 2 anos aparecem desbotados; mais de 2 anos saem do mapa.

## Ícones
Traço de 2 px, 24 × 24, definidos em `src/lib/icons.ts` (um por categoria e os de interface).

## Acessibilidade
- Alvos de toque de 44 px ou mais.
- Contraste AA para texto. Terracota em texto usa `--terracotta-dark`.
- Toda informação do mapa também está na Lista (`/lista`).
- Formulários com rótulo visível; mensagens de status com `aria-live`.

## Layout
Mobile primeiro. A partir de 960 px, a tela Explorar mostra a lista ao lado do mapa (`.explore-side`).
