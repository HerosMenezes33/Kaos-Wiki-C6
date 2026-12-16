---
tags: [kaos-atlas, workspace, scroll, split-pane, uix, adr-021]
updated: 2026-12-14
---

# Workspace Scroll Standard — Rolagem Independente & Split Redimensionável

> Relacionado: [[QUEST-ATLAS-QUALITY]] · [[PROJECT-STATUS]] · [[DECISIONS]] (`ADR-021`) · [[Referencias Visuais]]

## 1. Padrão Obrigatório para Dashboards Split-Pane da Wiki
Implementado no **Quest Atlas** (`.quest-split-workspace`) e estendido com estabilidade de rolagem (`scrollbar-gutter: stable`, `overscroll-behavior: contain`) aos módulos Wiki (`Bestiário`, `Skills`, `Itens`, `Sets`), preservando **100% intacto** o `/side` (`Recipes Crafter V3`, zero-scroll em `1920×1080`).

### Regras Técnicas Aplicadas
1. **Container pai:** `height: calc(100dvh - 196px); min-height: 520px; display: flex; min-width: 0; overflow: hidden;`.
2. **Painel esquerdo (`.quest-table-pane`):** `flex: 0 0 <leftPct>%; min-width: 300px; min-height: 0; display: flex; flex-direction: column; overflow: hidden;`, com `.quest-table-scroll` (`flex: 1 1 auto; min-height: 0; overflow-y: auto; overflow-x: auto; scrollbar-gutter: stable; overscroll-behavior: contain;`) e `thead th` sticky.
3. **Painel direito (`.quest-detail-pane`):** cabeçalho sticky (`.quest-detail-sticky-head` com título, progresso `%`, `Retomar Etapa` e `Abrir no Mapa`) + corpo `.quest-detail-scroll` (`flex: 1 1 auto; min-height: 0; overflow-y: auto; scrollbar-gutter: stable; overscroll-behavior: contain; padding-bottom: 48px;`) garantindo acesso confortável até a última etapa (`#quest-step-21` validado em E2E).
4. **Preservação de posição:** ao selecionar outra quest na tabela, apenas `.quest-detail-scroll` volta ao topo (`scrollTop = 0`); a posição de rolagem da tabela à esquerda é preservada.

## 2. Divisor Redimensionável & Presets Persistidos (`localStorage`)
- Chave de persistência: `kaos-atlas:quest-split:v1` (`{ leftPct, collapsed }`).
- **Divisor (`role="separator"`):** arraste via ponteiro (`24%`–`76%`), duplo clique para restaurar `52%`, e teclado (`ArrowLeft` / `ArrowRight` ±4%, `Home` `24%`, `End` `76%`).
- **Presets rápidos:** `Expandir Tabela` (`66%`), `Padrão` (`52%`), `Expandir Tutorial` (`34%`), `Recolher Tabela` / `Mostrar Tabela` (modo amplo `100%`).
- **Adaptação Tablet/Mobile (`<= 900px`):** empilhamento vertical limpo com tabela limitada a `46dvh` + botões de salto `Tabela` / `Tutorial` e zero overflow horizontal (`768×1024` e `390×844` validados).
