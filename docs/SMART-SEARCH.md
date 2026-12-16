# KAOS Smart Search (`/search` e Portal)

- **Implementação:** `src/lib/smartSearch.ts` + `src/modules/search/SmartSearchView.tsx`.
- **Cobertura real indexada:** **2.899 registros** (43 Recipes, 46 Armor Sets, 183 Peças de Set, 265 Quests, 38 Monstros, 1.259 Itens, 89 Classes, 621 Skills, 219 Localizações, 129 Artigos de Mecânicas, 7 Ferramentas).
- **Recursos implementados:**
  - Prioridade máxima para correspondência exata por ID do jogo (`6373`) e nome exato.
  - **38 sinônimos e abreviações L2** (`SSD`, `SSB`, `Soulshot B`, `BW`, `DC`, `IC`, `MA`, `DMP`, `HGS`, `CBP`, `RB`, `Casting Speed`, etc.).
  - **Correção ortográfica (Levenshtein):** `Cokess` → `cokes` com aviso "Você quis dizer".
  - **Consultas estruturadas:** `Armaduras Grade A`, `Sets com Casting Speed`, `Sets Heavy Grade B`.
  - Autocomplete instantâneo, filtros por tipo, histórico local e isolamento de privacidade (dados privados só entram com opt-in explícito).
- **Testes permanentes (`src/lib/smartSearch.test.ts`):** 9/9 perguntas de referência validadas contra dados reais.

Relacionados: [[KNOWLEDGE-ENGINE]] · [[AI-ARCHITECTURE]] · [[DATABASE]]
