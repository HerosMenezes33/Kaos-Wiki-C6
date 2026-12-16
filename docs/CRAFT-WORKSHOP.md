# Craft Workshop & Grafo Interativo (`/workshop`)

- **Motor:** `src/lib/craftWorkshopEngine.ts` · **UI:** `src/modules/workshop/CraftWorkshop.tsx`.
- Separado do Recipes Crafter (`/side`).
- Grafo SVG interativo em 3 camadas (Matérias-primas → Componentes → Finais) com zoom, clique para destacar dependências, alternativa acessível em lista, `tabIndex={0}`, cenários salvos/duplicados, lista de compras e proteção rigorosa de `preço desconhecido ≠ 0`.
