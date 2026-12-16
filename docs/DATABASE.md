# KAOS Atlas — Database Canônica Interlude C6

- **Arquivo principal:** `D:\Projetos\KAOS-Atlas\database\kaos-atlas.sqlite` (2.46 MB · `PRAGMA integrity_check = ok` · `foreign_key_check = 0`).
- **Desempenho medido:** 300 consultas SQLite em `18.03 ms` (média **`0.06 ms`/query**).
- **Registros verificados:**
  - 265 Quests (1229 etapas, 1297 objetivos, 1284 recompensas)
  - 46 Armor Sets (183 peças com IDs oficiais)
  - 38 Monstros (529 drops, 114 spoils, 38/38 centróides calibrados)
  - 476 NPCs (0 órfãos) · 1259 Itens (0 órfãos) · 43 Recipes (60 ingredientes C6)
  - 621 Skills · 89 Classes · 219 Localizações · 129 Artigos `ob-igre`
  - 4856 Relacionamentos verificáveis
- **Isolamento privado:** dados pessoais/CP ficam em `localStorage['kaos-atlas:private:v1']`, projetos de craft em `kaos-atlas:craft-projects:v1`, eventos em `kaos-atlas:events:v1` e notificações em `kaos-atlas:notifications:v1`.

Relacionados: [[DATA-SOURCES]] · [[SMART-SEARCH]] · [[SECURITY]]
