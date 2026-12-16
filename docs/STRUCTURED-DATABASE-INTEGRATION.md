# KAOS Atlas — Structured Database Integration (L2API / aCis Interlude C6)

- **Data:** 2026-12-13
- **Fonte Estruturada Auditada:** `https://github.com/cuteshaun/lineage2-api` (`https://l2api.dev/api/openapi.json`, v1.0.0-rc.1, 30 endpoints públicos)
- **Licença & Proveniência:** **MIT License** (código/esquema comunitário, não afiliado à NCSoft). Datasets derivados de **aCis** + arquivos `.dat` do cliente Interlude C6. Aviso técnico permanente: valores aCis não são assumidos automaticamente como 100% equivalentes a PTS/L2OFF sem validação cruzada.
- **Fonte complementar `info.linengine.com`:** retornou **DNS `ENOTFOUND`** durante a auditoria (registrado honestamente; validação cruzada executada contra PMfun, L2-Servera e base existente do KAOS Atlas).

## Números Divulgados vs Confirmados nos Arquivos Importados

| Entidade | Divulgado (Referência) | Confirmado no SQLite Local | Achado de Auditoria |
|---|---:|---:|---|
| Items | 9.206 | **9.206** | 9.173 com referência `iconName/iconFile` |
| NPCs | 6.472 | **6.472** | Inclui 3.150 monstros/combate e 223 Raid/Grand Bosses |
| Monstros | 3.150 | **3.150** | 38/38 monstros do Crafter validados 100% por ID e nível |
| Drop & Spoil | 40.878 | **29.531** (24.918 drops + 4.613 spoils) | **Divergência documental detectada:** `40.878` corresponde exatamente aos registros de **spawns** (`spawns.json`); Drop+Spoil reais somam `29.531` em 2.376 tabelas. 2 registros Epic Boss Antharas (>100%, multi-roll aCis) registrados como anomalia auditável. |
| Spawns (X, Y, Z) | — | **40.878** | 0 coordenadas fora de faixa, 0 NPCs inválidos |
| Quests | 329 | **329** (+342 textos `questname`) | 154 casadas com L2-Servera + 175 novas quests estruturadas |
| Classes | 89 | **89** | Árvore completa com `parentClassId` e skills |
| Armor Sets | 51 | **51** (**51/51 com P.Def numérico**) | 45/46 sets PMfun cruzados por ID de peça; 11 divergências registradas sem sobrescrita |
| Hennas | 180 | **180** | `symbolId`, `dyeItemId`, `statChanges`, `allowedClassIds` |
| Localizações (Hunting Zones) | 209 | **209** | Com coordenadas exatas `(x, y, z, minLevel)` |
| Regiões | 19 | **19** | Regiões canônicas de Aden |
| Datasets extras importados | — | **15.308** skill-levels (**2.651** skills únicas), **871** recipes, **463** shops, **11** multisells, **334** spellbooks | 0 erros de integridade referencial |

## Motores Implementados (`data-engine/l2api/`)
1. **KAOS Data Importer** (`importer.mjs`): importação offline-first a partir do cache SHA-256 local (`--refresh` opcional).
2. **KAOS Data Normalizer** (`normalizer.mjs`): normalização de grades, chances aCis, P.Def numérico e slugs.
3. **KAOS Data Validator** (`validator.mjs`): validação de integridade referencial, duplicidade, coordenadas e multi-roll Antharas.
4. **KAOS Data Conflict Resolver** (`conflict-resolver.mjs`): validação cruzada sem sobrescrita (11 conflitos auditáveis em `l2_conflicts`).
5. **KAOS Data Coverage Engine** (`coverage-engine.mjs`): cobertura Antes vs Depois e Divulgado vs Confirmado.
6. **KAOS Asset Resolver** (`asset-resolver.mjs`): mapeamento de 9.173 referências de ícones com Vindication como prioridade #1 e quarentena comercial de ícones NCSoft.
7. **KAOS Translation Engine** (`translation-engine.mjs`): taxonomia estruturada em 4 idiomas (`pt-BR`, `en-US`, `ru-RU`, `es-ES`) preservando IDs canônicos e nomes oficiais pesquisáveis sem duplicar entidades.
8. **KAOS API v1 Local** (`server/kaos-api-v1.mjs`): 17 endpoints locais servidos diretamente do SQLite (`database/kaos-atlas.sqlite`, 45 tabelas, `integrity_check = ok`, `fk = 0`) com 0 dependência externa em runtime.

## Evidências Visuais
- `Referencias/Structured-DB/admin-sources-l2api.png`
- `Referencias/Structured-DB/sets-pdef-crossvalidated.png`
