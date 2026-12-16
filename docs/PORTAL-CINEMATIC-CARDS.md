---
tags: [kaos-atlas, portal, editorial-covers, uix, adr-020, adr-021]
updated: 2026-12-14
---

# Portal Cinematic Cards — KAOS Atlas (Interlude C6)

> Relacionado: [[PROJECT-STATUS]] · [[DECISIONS]] (`ADR-020`, `ADR-021`) · [[SEMANTIC-VISUAL-ENGINE]] · [[ORIGINAL-ASSETS-AUDIT]] · [[Referencias Visuais]]

## 1. Direção Editorial Aprovada
- Padrão estrutural: card **Mapa de Aden** (imagem ocupando 100% da largura superior do card, com gradiente inferior suave integrando texto e métricas).
- Direção artística: **Lineage II Interlude — Cinematic Editorial Design** (sem fileiras horizontais de pequenos ícones na área de capa).
- Escopo estrito: exclusivamente os **12 cards principais do Portal** (`/portal`). Todos os ícones originais da Wiki e das ferramentas permanecem preservados.

## 2. Separação Obrigatória de Classes de Assets
Conforme o manifesto auditado em `src/data/editorial-covers-manifest.json` (validado em `scripts/audit-assets.mjs`):
- **Editorial Cover Assets (`editorial_cover`)**: 11 capas temáticas originais produzidas para o KAOS Atlas com assistência de IA (`768×432`, JPEG Q86, `831 KB` total), marcadas explicitamente com `isInGameScreenshot: false` e `license: kaos-original-editorial`.
- **Preserved World Map (`preserved_world_map`)**: 12º card (`Mapa de Aden` → `/assets/maps/aden-interlude.jpg`, `2048×2048`), preservado integralmente (`license: legacy-map-pending-commercial-review`).
- **Zero contaminação métrica**: nenhuma capa editorial entra nas métricas de cobertura de `Original Entity Assets` (monstros, skills, itens ou screenshots in-game de quests).

## 3. Inventário dos 12 Cards
| Card | Rota | Asset | Focal Point |
|---|---|---|---|
| Quests | `/quests` | `/assets/portal-covers/cover-quests.jpg` | `center 24%` |
| Monstros | `/monsters` | `/assets/portal-covers/cover-monsters.jpg` | `center 28%` |
| Armor Sets | `/sets` | `/assets/portal-covers/cover-sets.jpg` | `center 20%` |
| Mecânicas | `/mechanics` | `/assets/portal-covers/cover-mechanics.jpg` | `center 55%` |
| Itens | `/items` | `/assets/portal-covers/cover-items.jpg` | `center 52%` |
| Skills & Classes | `/skills` | `/assets/portal-covers/cover-skills.jpg` | `center 22%` |
| Craft Workshop | `/workshop` | `/assets/portal-covers/cover-workshop.jpg` | `center 30%` |
| Character Simulator | `/simulator` | `/assets/portal-covers/cover-simulator.jpg` | `center 24%` |
| Subclass | `/quests/fate-s-whisper` | `/assets/portal-covers/cover-subclass.jpg` | `center 22%` |
| Noblesse | `/quests/noblesse` | `/assets/portal-covers/cover-noblesse.jpg` | `center 22%` |
| Mapa de Aden | `/map` | `/assets/maps/aden-interlude.jpg` | `center 50%` |
| Servidores | `/servers` | `/assets/portal-covers/cover-servers.jpg` | `center 42%` |
