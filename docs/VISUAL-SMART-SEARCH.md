---
tags: [kaos-atlas, search, uix, interlude-c6, adr-021]
updated: 2026-12-14
---

# Visual Smart Search — Busca Unificada Interlude C6

> Relacionado: [[SMART-SEARCH]] · [[PROJECT-STATUS]] · [[DECISIONS]] (`ADR-021`) · [[TEST-REPORT]]

## 1. Arquitetura Visual & Funcional (`SmartSearchView.tsx` + `PortalHome.tsx`)
- **Resultados ao vivo unificados** combinando KAOS API v1 (`items`, `monsters`, `skills`, `quests`) e índice local offline (`Armor Sets`, `Recipes Crafter`, `Mecânicas`, `Classes`, `Localizações`), sem exigir seleção prévia de subcategoria.
- **Apresentação visual limpa:** ícone/retrato original via `ItemIcon` / `Original Assets Engine`, nome oficial, categoria, grade (`NG`–`S`), descrição útil contextual (P.Atk/M.Atk/P.Def/M.Def para equipamentos, efeito/MP para skills, nível/HP/drops/spoils para monstros/bosses, NPC/local/recompensa para quests) e distinção explícita entre **Receita (`Receita (Craft)`)** e **Produto**.
- **Sem poluição de `#ID` ou nomes de tabelas SQLite** nos cards primários — busca por ID canônico (`6373`, `6899`, `29022`, `350`, `4784`) 100% funcional, com referência discreta dentro do bloco recolhível `Proveniência`.
- **Navegação por teclado:** `ArrowDown` / `ArrowUp` / `Enter` tanto no `SmartSearchView` quanto na busca rápida do Portal (`/portal`).
- **Acessibilidade:** `0` violações `axe-core` (sem uso indevido de `role="listitem"` em `<article>`).

## 2. 10 Consultas de Referência Validadas em E2E (Seção 32)
Todas validadas nos 4 navegadores (`Chromium`, `Firefox`, `WebKit`, `Mobile`):
`Imperial` · `Tallum` · `Dark Crystal` · `Soulshot` · `Cokes` · `Acumen` · `Zaken` · `Barakiel` · `Noblesse` · `6373`.
