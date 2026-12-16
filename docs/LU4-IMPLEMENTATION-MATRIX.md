# LU4 vs KAOS Atlas — Matriz de Cobertura e Implementação

| Capacidade | LU4 Observado | KAOS Atlas 6.1 | Status Real |
|---|---|---|---|
| Grafo de Craft Multirreceitas | Sim (`/craft`) | Sim (`/workshop`) | **Implementado e testado (Unit + E2E)** |
| Alternativa Acessível em Lista + Teclado | Não observado | Sim (`/workshop`) | **Implementado (axe-core 0 violações)** |
| Preço Desconhecido ≠ 0 | Parcial | Sim (estrito) | **Testado em `master61.test.ts`** |
| Simulador de Personagem C6 | Sim (`/combat`, custom) | Sim (`/simulator`, fórmulas C6) | **Implementado e testado** |
| Seletor de Idiomas | RU / EN | pt-BR / en-US / ru-RU / es-ES | **UI 100% nos 4 idiomas; entidades parciais** |
| Recipes Crafter Compacto Zero-Scroll | Não | Sim (`/side`, 43 recipes) | **Preservado integralmente** |
| Busca Global + Motor Lógico | Parcial | Sim (`/search`, 2.899 docs) | **Implementado (9/9 benchmarks PASS)** |
