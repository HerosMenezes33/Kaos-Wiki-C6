# KAOS API v1 — API Local Independente (SQLite Interlude C6)

- **Arquivo:** `server/kaos-api-v1.mjs` (montada em `server/kaos-server.mjs`, porta `4173`).
- **Banco:** `database/kaos-atlas.sqlite` (modo somente leitura, 45 tabelas de usuário, 0 dependência da L2API externa em runtime).
- **Endpoints disponíveis:**
  - `GET /api/v1/interlude` — resumo de contagens reais e índice de endpoints.
  - `GET /api/v1/interlude/items` (`?q=&grade=&type=&limit=&offset=`) e `/items/:id` (inclui `droppedBy`, `spoiledBy` e `recipes`).
  - `GET /api/v1/interlude/npcs`, `/monsters` (`?q=&raidOnly=1`) e `/monsters/:id` (inclui `drops`, `spoils`, `spawns`).
  - `GET /api/v1/interlude/skills`, `/recipes`, `/quests`, `/classes`, `/armor-sets`, `/hennas`, `/locations`, `/regions`.
  - `GET /api/v1/interlude/search?q=` — pesquisa SQLite unificada.
  - `GET /api/v1/interlude/coverage`, `/conflicts`, `/sources`.
- **Testes automatizados:** `server/kaos-server.test.mjs` (3/3 PASS).
