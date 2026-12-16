# Database Schema — KAOS Atlas

Relacionado: [[ARCHITECTURE]] · [[DATA-ENGINE]] · [[DATA-PROVENANCE]]

O esquema oficial está em `database/schemas/001_initial_schema.sql` (SQLite 3 com `PRAGMA foreign_keys = ON`, projetado para migração direta para PostgreSQL).

## Tabelas implementadas (23 entidades)

- **Governança e origem:** `sources`, `import_history`, `assets`
- **Geografia e mapa:** `regions`, `maps`, `locations`
- **Entidades do jogo:** `npcs`, `npc_locations`, `monsters`, `monster_drops`, `monster_spoils`, `monster_spawns`, `items`, `recipes`, `recipe_ingredients`, `equipment`, `classes`, `skills`
- **Sistema de quests:** `quests`, `quest_steps`, `quest_requirements`, `quest_objectives`, `quest_rewards`

## Relacionamentos verificados na carga atual

- `monster_drops`: 529
- `monster_spoils`: 114
- `monster_spawns`: 38
- `recipe_ingredients`: 60 (25 receitas de materiais básicos Interlude)
- `quest_steps`: 795
- `quest_objectives`: 1.297
- `quest_rewards`: 1.284
- **Total de relacionamentos verificados:** 4.422 (com 0 chaves quebradas).
