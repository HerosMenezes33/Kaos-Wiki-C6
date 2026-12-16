# KAOS Formula Engine, Character Builder, Combat Simulator & Planners (Investigação L2Tools)

#formula-engine #simulator #l2tools #kaos-atlas #interlude-c6

> **Decisão Arquitetural:** [[DECISIONS#ADR-010 — Engenharia Reversa L2Tools, KAOS Formula Engine Versionado e Adaptador OpenAPI 3.1|ADR-010]] · **Fontes:** [[DATA-SOURCES]] · **Evidências Visuais:** [[Referencias Visuais]] · **Canvas:** [[KAOS-Atlas-Architecture.canvas]]

## 1. Investigação Técnica do Ecossistema L2Tools
- **Referências auditadas (via Playwright + HTTP não destrutivo, respeitando `robots.txt`):**
  - `https://manetli.com/en/apps/l2tools/` (`HTTP 200`, `Content-Signal` respeitado — apenas leitura factual).
  - `https://l2tools.org/` (`HTTP 200`, 3 namespaces separados: `/c1`, `/interlude`, `/high-five` — nunca misturar Interlude com High Five).
  - **Descoberta API First:** `l2tools.org/robots.txt` libera explicitamente `/api/v1/`, `/openapi.json` (OpenAPI 3.1.0, rate limit 10 req/s, sem chave de API), `/llms.txt` e `/api/mcp`, expondo 5 endpoints públicos: `npcs`, `npcs/{id}`, `npcs/{id}/drops`, `tools/soul-crystal?npcId=...` e `tools/xp?fromLevel=...&toLevel=...`.
  - **Adaptador independente integrado no Gateway (`server/api-gateway/`):** provedor `l2tools-public-api` (prioridade #2, TTL 900s, rate limit 30/min, fallback automático para `kaos-local-sqlite`), validado ao vivo em `/api/gateway/interlude/soul-crystal/29022` (`HTTP 200`, `count: 2`, Zaken `10→11` e `11→12` 100% Full Party).
- **Relatórios gerados:** `data-engine/reports/l2tools-reverse-engineering.json`, `l2tools-experiments.json` e `l2tools-formula-experiments.json`.

## 2. Inventário Funcional & Experimentos Controlados (Formula Discovery)
| Funcionalidade L2Tools | Verificação Real | Implementação Independente KAOS Atlas |
|---|---|---|
| Interlude Char Builder (`/interlude/tools/build-forge`) | Verificado ao vivo (7 abas: Buffs, Dyes, Skills, Details, Inventory, Compare, Cost) | `src/lib/formulaEngine.ts` + `src/modules/simulator/CharacterSimulator.tsx` (`/simulator`) |
| Experimentos de variável única (Dark Fighter Nv.1 → Nv.76) | Nv.1: `HP 107, CP 42, Eva 35`; Nv.76: `HP 1748, CP 699, Eva 117` | Validado em `formulaEngine.test.ts` (corrigiu bônus retail `level > 69 ? level - 69 : 0`, atingindo `Evasion = 117` exato!) |
| Teleport Cost Calculator (`/interlude/tools/teleport-cost`) | Verificado ao vivo (Cheapest vs Fewest teleports vs SOE) | `src/lib/teleportPlanner.ts` (Dijkstra menor custo vs menor saltos + Nv.≤40 gratuito + link `/map`) |
| Soul Crystal Planner (`/interlude/tools/soul-crystal` + OpenAPI) | Zaken `#29022`: `10→11` (`5577/5578/5579`) e `11→12` (`5580/5581/5582`) 100% Full Party | `src/lib/soulCrystalPlanner.ts` (Estágios `0→13`, Bosses verificados e tabela Gemstones C/B/A/S) |
| Soulshot & Spiritshot Calculator (`/interlude/tools/ss-craft-cost`) | SS-D: `1 Crystal D + 3 Soul Ore → 156 shots (40 MP)`; Ore NPC Helvetia `275a` (10% taxa) | `src/lib/economicCalculators.ts` (15 receitas C6 + Cristalização; **0 preços de mercado inventados**) |

## 3. Matriz de Fórmulas (Verificadas vs Pendentes)
- **Verificadas (`verified-c6`):** `STRmod/DEXmod/CONmod/INTmod/WITmod/MENmod`, `lvlMod = (Lv+89)/100`, `P.Atk`, `M.Atk`, `P.Def`, `M.Def`, `Atk.Spd`, `Cast.Spd`, `Crit Rate` (cap 500), `Accuracy / Evasion` (`floor(sqrt(DEX)*6 + Lv + max(0, Lv-69))`), `Speed` (cap 250), tabelas de Enchant C6 (safe `+3`, dobrado/triplicado acima de `+3`), teto de Dyes `+5` e restrição Fighter/Mystic, dano físico base (`70 × P.Atk / P.Def × SS`) e dano mágico base (`91 × √(M.Atk × BSS) / M.Def × SkillPower`, M.Crit `×4`).
- **Aproximações declaradas (`approximate-c6`):** curvas de `HP/MP/CP` por arquétipo de raça (tabelas exatas por classe individual variam ligeiramente no PTS).
- **Pendentes de validação PTS (`pending-validation`):** resistências elementais e de debuffs (Stun/Sleep/Root/Bleed), bloqueio direcional de escudo, variação aleatória de dano de arma (`±5%–10%`) e taxa de falha mágica por diferença de nível — nunca apresentadas como exatas.

## 4. Governança Administrativa (`FormulaManager.tsx` em `/admin`)
- Aba **Fórmulas & Gatekeepers** no Admin Control Center: edição segura de constantes numéricas de Server Profiles, cadastro de rotas Gatekeeper, testes de regressão integrados e fluxo **Rascunho → Prévia → Publicar → Reverter**, com **zero execução arbitrária de código** (`eval`/`Function` proibidos).

Relacionados: [[ARCHITECTURE]] · [[DATA-SOURCES]] · [[API-FIRST-ARCHITECTURE]] · [[INTERACTIVE-WORLD-MAP]] · [[DECISIONS]] · [[HANDOFF]]
