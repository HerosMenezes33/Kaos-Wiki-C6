# LU4 — Análise do Planner (`/combat`) vs KAOS Simulator

- **Observado no LU4:** `/combat` carrega `combat.css`, `equipment.css`, `effects.css` (planejador de atacante, alvo, equipamentos e passivas de set).
- **Reimplementação C6 no KAOS Atlas (`/simulator` — `src/modules/simulator/CharacterSimulator.tsx`):**
  - Comparativo Build A vs Build B baseado EXCLUSIVAMENTE em fórmulas retail C6 verificadas (`Soulshot 2×`, `Blessed Spiritshot 4×`, `Might +15%`, `Empower +75%`, `Shield +15%`, `Haste +33%`, `Acumen +30%`).
  - Nunca mostra 100% de progresso quando há gap de enchant pendente.
  - Exibe P.Def como `—` quando ausente na fonte (sem inventar valores).
