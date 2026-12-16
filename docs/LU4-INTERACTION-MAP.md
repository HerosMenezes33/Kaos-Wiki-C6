# LU4 — Mapa de Interações e Fluxos

1. **Seleção de Grade → Item/Receita → Adição ao Multirreceita** → recalcula grafo compartilhado, estoque e lista de compras.
2. **Clique em nó do grafo** → destaca arestas de entrada e saída (rastreio de consumo de recurso compartilhado).
3. **Edição de estoque/preço** → sincroniza imediatamente custos, lista de compras e rentabilidade sem recarregar página.
4. **Reimplementação no KAOS Atlas (`/workshop`):** adicionada alternativa acessível em lista + `tabIndex={0}` para teclado + proteção estrita de `preço desconhecido ≠ 0`.
