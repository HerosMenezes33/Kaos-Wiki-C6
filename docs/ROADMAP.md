# Roadmap — KAOS Atlas

Relacionado: [[MASTER-PLAN]] · [[CHANGELOG]] · [[DATA-PROVENANCE]]

## Concluído

- [x] **Fase 1:** Backup de segurança (`database/backups/`) e análise técnica/legal de `l2-servera.com`.
- [x] **Fase 2:** KAOS Data Engine (`data-engine/`) + banco relacional SQLite (`database/kaos-atlas.sqlite`, 23 tabelas).
- [x] **Fase 3:** Importação factual e validação de **265 quests Interlude** + **476 NPCs** + **1.259 itens** + **129 localizações** + **4.422 relacionamentos**.
- [x] **Fase 4:** Rotas próprias (`/recipes`, `/quests`, `/monsters`, `/items`, `/craft`, `/farm`, `/map`) e navegação modular + integração cruzada no Recipe Atlas.
- [x] **Fase 5:** **Quest Atlas**, **Monster Atlas**, **Item Atlas**, **Craft Atlas** (calculadora recursiva), **Farm Atlas** e **World Atlas** integrados.
- [x] **Fase 6/7 (infraestrutura local):** Documentação completa em `docs/`, Canvas Obsidian, scripts start/stop Windows e cobertura de testes automatizados.

## Próximas expansões (pendentes de fontes verificadas)

- [ ] **Class Atlas, Skill Atlas e Raid Atlas:** implementar quando os dados factuais estruturados de classes, skills (`category 109/112`) e Raid Bosses Interlude forem extraídos e validados pelo Data Engine (sem criar módulos vazios antes dos dados).
- [ ] **Calibração de coordenadas do World Atlas:** mapear coordenadas `(x, y)` das 129 regiões/cidades e NPCs sobre o mapa de Aden Interlude.
- [ ] **Fórmulas de craft para Shots e Blacksmith:** completar as 18 receitas restantes com validação factual Interlude.
- [ ] **Publicação externa (apenas sob autorização):** domínio próprio, HTTPS, CI/CD e eventual migração do SQLite para PostgreSQL caso haja contas de usuário.
