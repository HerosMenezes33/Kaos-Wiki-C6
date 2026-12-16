# Smart Farm — Individual & CP

- **Implementação:** `src/lib/smartFarmEngine.ts` + aba **Smart Farm** em `/companion/farm` + módulo público `/farm`.
- **Funcionamento:**
  - Lê automaticamente os materiais faltantes de todos os projetos ativos do [[SMART-CRAFT]] (individuais e CP compartilhados) e cruza com nível do personagem, tabela real de Drop/Spoil dos 38 monstros e quests relacionadas.
  - Prioriza monstros que atendem **múltiplos objetivos simultaneamente** (ex.: `Valley Treant Elder Lv. 53` atendendo Asofe + Mold Glue + Varnish).
  - **Zero taxas/hora inventadas:** apresenta apenas chances verificadas da database C6.
  - **Fluxo fechado (1 clique):** botão `+5 coletados` atualiza inventário, recalcula prontidão no Smart Craft, persiste evento confirmado no [[EVENT-ENGINE]] e gera alerta na central de [[NOTIFICATIONS]].

Relacionados: [[SMART-CRAFT]] · [[PLAYER-SYSTEM]] · [[CP-SYSTEM]]
