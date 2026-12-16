# LU4 — Engenharia Reversa Funcional Pública (2026-12-13)

> Inspeção não destrutiva executada em `2026-12-13T05:02:34.291Z`. Respeita `robots.txt` e diretivas `Content-Signal` (`ai-train=no`, `ai-input=no`). Zero código proprietário, segredos ou assets copiados; apenas padrões funcionais de UX reimplementados em código próprio para Interlude C6.

## Fontes Observadas
- `https://access.112312312.xyz/craft` — **HTTP 200** (`Мастерская крафта`, 41 botões, 29 controles de formulário, 1 SVG de grafo, `/craft/catalog` JSON).
- `https://access.112312312.xyz/combat` — **HTTP 200** (`Planner · Lu4 — L2 Data Studio`, equipamento/combate/efeitos/passivas).
- `https://access.112312312.xyz/`, `/search`, `/classes`, `/simulator` — **HTTP 404** (rotas não expostas diretamente na raiz).
- Screenshot de referência arquivada: `Referencias/LU4-Reference/lu4-craft-observed.png` (distinta das screenshots do KAOS Atlas).

## Classificação Honesta
- **Observado e confirmado:** Craft Workshop em `/craft` com abas (`Мультирецепт`, `Парное Оружие`, `Ресурсы`, `Заряды`, `Алхимия`, `Склад`, `Оружие`, `Доспехи`, `Бижутерия`), seletor de grades `NG..A`, grafo SVG com zoom/pan/destaque de ramos, cenários e estoque.
- **Incompatível com Interlude C6:** módulo `Алхимия` (Alchemy) e ausência de `S-Grade` (LU4/MasterWork é customizado, NÃO é fonte de verdade Interlude C6).
- **Inacessível / Não verificado ao vivo:** rotas privadas/autenticadas e páginas fora de `/craft` e `/combat`.

Relacionados: [[LU4-PAGE-INVENTORY]] · [[LU4-COMPONENT-INVENTORY]] · [[LU4-INTERACTION-MAP]] · [[LU4-CRAFT-ANALYSIS]] · [[LU4-SIMULATOR-ANALYSIS]] · [[LU4-UX-ANALYSIS]] · [[LU4-DATA-COMPATIBILITY]] · [[LU4-IMPLEMENTATION-MATRIX]]
