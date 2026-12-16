# LU4 — Análise do Craft Workshop vs KAOS Atlas

- **Observado no LU4:** multirreceitas em grafo visual, estoque compartilhado, comparação de shots, cenários salvos e import/export.
- **Melhorias implementadas no KAOS Atlas (`/workshop` — `src/modules/workshop/CraftWorkshop.tsx`):**
  - 100% compatível com **Interlude C6** (sem Alchemy custom; inclui S-Grade).
  - Preço desconhecido (`null`) nunca tratado como `0` (`Custo incompleto` explícito).
  - Separação entre **lucro financeiro** (venda − aquisição − taxas) e **lucro econômico** (incluindo valor de estoque próprio).
  - Separado do **Recipes Crafter V3** (`/side`), que permanece intacto.
