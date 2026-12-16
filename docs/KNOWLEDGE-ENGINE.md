# KAOS Knowledge Engine

- **Implementação:** `src/lib/knowledgeEngine.ts`.
- **Separação rigorosa de 3 camadas:**
  1. **Motor de Busca (`smartSearch.ts`):** localiza registros reais sem IA.
  2. **Motor Lógico Determinístico (`knowledgeEngine.ts` + `smartCraftEngine.ts` + `smartFarmEngine.ts` + `collaborationEngine.ts`):** roteia cada consulta para o mecanismo mais simples capaz de resolvê-la corretamente:
     - `Tallum Heavy` → Busca Textual Direta
     - `Cokess` → Correção Ortográfica (Fuzzy)
     - `Soulshot B` → Sinônimos L2
     - `6373` → Busca Exata por ID
     - `Armaduras Grade A` → Consulta Estruturada
     - `Sets com Casting Speed` → Motor Lógico de Atributos/Sets
     - `Onde farmar Cokes?` → Database + Smart Farm (~4,5 ms)
     - `Materiais para Maestro Mold` → Database + Smart Craft
     - `Necessidades da minha CP` → Motor Coletivo CP (protegido por privacidade)
  3. **Motor de IA Opcional (`aiAdapter.ts`):** acionado apenas se configurado e habilitado.

Relacionados: [[SMART-SEARCH]] · [[AI-ARCHITECTURE]] · [[SMART-CRAFT]] · [[SMART-FARM]]
