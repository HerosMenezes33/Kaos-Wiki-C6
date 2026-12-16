# Auditoria Técnica e Integridade (Master 4.0)

- **Auditoria de Independência (`npm run audit:independence`):** `ok: true`, `0` erros bloqueantes, `0` imagens ausentes, `0` arquivos corrompidos, `0` violações FK, `0` hotlinks em runtime, `0` órfãos.
- **Problemas identificados e resolvidos nesta iteração:**
  1. `Armaduras Grade A` priorizava sinônimo genérico antes do filtro estruturado — corrigido elevando consultas estruturadas de Armor Sets para prioridade `920` em `smartSearch.ts`.
  2. Propriedade `recipe.chance` inexistente em `Recipe` — corrigido para `recipe.recipeChance` em `knowledgeEngine.ts`.
  3. Coluna `monsters.name` inexistente no SQLite durante benchmark — corrigido para `monsters.name_en`.
  4. Seletores estritos em E2E capturaram múltiplos hits legítimos de peças de set e botão auxiliar de Smart Farm — ajustados com `.first()` e `exact: true`.

Relacionados: [[TEST-REPORT]] · [[PROJECT-STATUS]] · [[SECURITY]]
