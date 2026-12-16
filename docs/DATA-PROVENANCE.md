# Proveniência de Dados — KAOS Atlas

Relacionado: [[SOURCE-ANALYSIS]] · [[ASSET-LICENSES]] · [[DATABASE-SCHEMA]]

| Fonte (`source_id`) | Papel | Dependência em runtime | Política |
|---|---|---|---|
| `kaos-atlas-local` | 43 recipes, 38 monstros, drops, spoils, fórmulas canônicas de 25 materiais e 271 assets locais | Nenhuma externa | Curadoria factual local |
| `pmfun-reference` | Conferência histórica em scripts de manutenção | Não | Somente referência de manutenção |
| `l2-servera` | Metadados factuais de 265 quests Interlude, NPCs, objetivos, recompensas e regiões | Não | Somente fatos estruturados + atribuição com `source_url` |

## Transparência sobre dados pendentes (zero invenção)

- **13 quests** sem nível mínimo explícito na fonte → exibidas como "Não especificado" / "Livre".
- **4 quests** sem NPC inicial explícito → exibidas como "Não especificado".
- **18 recipes** (Shots e Blacksmith) sem fórmula de ingredientes validada → não inventadas na calculadora.
- **129 localizações** indexadas sem calibração de coordenadas `(x, y)` no mapa → marcadas como `coordinatePrecision: "unknown"`.
