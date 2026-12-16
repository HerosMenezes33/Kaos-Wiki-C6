# Índice de Backups Verificados — KAOS Atlas

## Backup Independente Master Implementation 6.1 (Mais Recente)
- **Pasta:** `D:\KAOS-Atlas-Backups\2026-12-13_02-26_Master-6.1`
- **Arquivo ZIP:** `D:\KAOS-Atlas-Backups\2026-12-13_02-26_Master-6.1.zip` (32.53 MB)
- **SHA-256 do ZIP:** `79238b1e0674ab928b95821b9ec596ace9b9cc5bcc1b832bf48049d5c9dfcafd`
- **Arquivos incluídos:** 1264 arquivos (51.43 MB descomprimido)
- **Estrutura completa (Seção 38/59):** `Projeto/`, `Database/`, `Assets/`, `Documentacao/`, `Obsidian/`, `Canvas/`, `Relatorios/`, `Screenshots/`, `Manifesto/`, `RESTORE.md`
- **Segredos excluídos:** Sim (`.env`, tokens, chaves e credenciais excluídos; recuperação documentada separadamente em `RESTORE.md`).

### Resultado Real do Teste de Restauração (Ambiente Separado)
- **Status:** **PASS 100%** (em `2026-12-13T05:27:52.054Z`, instalação ativa não alterada)
- `Expand-Archive`: **OK**
- SQLite `PRAGMA integrity_check=ok`, `foreign_key_check=0`
- `npm run validate:data`: **PASS**
- `npm test`: **PASS (57/57)**
- `npm run test:server`: **PASS (3/3)**
- `npm run build`: **PASS**
- Diretório temporário removido após validação: **Sim**

## Backups Anteriores Preservados (Intactos)
- `D:\KAOS-Atlas-Backups\2026-12-13_01-43_Master-4.0` (`.zip` 28,48 MB · SHA-256: `5a02de80137d331191e9ce28335ff636f0d3da116a0dea6349fe0db05b9e7261`)
- `D:\KAOS-Atlas-Backups\2026-12-13_01-20_Consolidacao` (`.zip` 21,35 MB · SHA-256: `1e02ac2c4f8460af030a618fa4320ccf9ea3e8d5771ac4f6cf21a6793d7ca827`)
- `D:\Projetos\KAOS-Atlas\database\backups\pre-masterplan-20261212-234234`
- `D:\Projetos\KAOS-Atlas\database\backups\pre-mp3-20261213-004700`
- `D:\Projetos\KAOS-Atlas\database\backups\pre-master4-20261213-012359`
- `D:\Projetos\KAOS-Atlas\database\backups\pre-master61-20261213-020147`

Relacionados: [[HANDOFF]] · [[TEST-REPORT]] · [[DEPLOYMENT]]

| 2026-12-13_03-03 | Master-6.2 | `D:\KAOS-Atlas-Backups\2026-12-13_03-03_Master-6.2.zip` | 14.39 MB | `985ABCC47E1E3A372DFE162D42A6D2B9569D5FB3F61B316A702A1873399C0CE0` | Validado em pasta temporária isolada |

| 2026-12-13_03-23 | Structured-DB | `D:\KAOS-Atlas-Backups\2026-12-13_03-23_Structured-DB.zip` | 13.1 MB | `3432508310E075474EAACE7AD35D30F0D569AFDFF83492C87C431FF0DEDF9D53` | Validado em pasta temporária isolada (45 tabelas SQLite + KAOS API v1) |
| 2026-12-13_04-03 | Pre-L2Tools | `D:\KAOS-Atlas-Backups\2026-12-13_04-03_Pre-L2Tools.zip` | 30.99 MB | — | Backup preventivo pré-engenharia reversa L2Tools |
| 2026-12-13_04-28 | L2Tools-Formula-Engine | `D:\KAOS-Atlas-Backups\2026-12-13_04-28_L2Tools-Formula-Engine.zip` | 31.75 MB | `2C0DE23AE98A42B58BA5260F53F6F9781D642FFCAE7937D32F1B1168720F0049` | Restauração isolada PASS (`validate-data` + SQLite `integrity_check=ok`, `fk=0`) |
| 2026-12-13_04-31 | Pre-Master-8.1 | `D:\KAOS-Atlas-Backups\2026-12-13_04-31_Pre-Master-8.1.zip` | — | — | Backup preventivo antes do Master Implementation 8.1 |
| 2026-12-13_04-53 | Master-8.1-Final | `D:\KAOS-Atlas-Backups\2026-12-13_04-53_Master-8.1-Final.zip` | 32.49 MB | `D480FF7FADF8379593E51143CC9C779D6CF00236CFAAAE47D2B742D0D260B506` | **Restauração isolada PASS** (774 arquivos sem segredos, `validate-data` PASS, SQLite `integrity_check=ok`, `fkErrors=0`) |
| 2026-12-13_05-17 | UX-Governance-Final | `D:\KAOS-Atlas-Backups\2026-12-13_05-17_UX-Governance-Final.zip` | 37.1 MB | `E461152FE841247AA148D2F6F643E8C1CCBBA8E3919AC44BFFBF8458A66966F6` | **Restauração isolada PASS** (792 arquivos sem segredos, `validate-data` PASS, SQLite `integrity_check=ok`, `fkErrors=0`) |
| 2026-12-13_05-39 | Visual-First-Final | `D:\KAOS-Atlas-Backups\2026-12-13_05-39_Visual-First-Final.zip` | 38.87 MB | `76EBD05C2C3664C0EDFEFAE08CF8E300301E4B6305568DBAF13681B1C0C5D1F6` | **Restauração isolada PASS** (806 arquivos sem segredos, `validate-data` PASS, SQLite `integrity_check=ok`, `fkErrors=0`) |
| 2026-12-13_15-20 | KAOS-9.0-Quests342-Final | `D:\KAOS-Atlas-Backups\2026-12-13_15-20_KAOS-9.0-Quests342-Final.zip` | 43.55 MB | `8FF247097828D19A51896AAE0F0D5A41E50E2765F669F62633F1DB66436F10F3` | **Restauração isolada PASS** (sem segredos, `validate:data` PASS, SQLite `integrity_check=ok`/`fk=0`, `test:server` 3/3, `kaos90.test.ts` 4/4, `npm run build` PASS) |
| 2026-12-13_16-47 | KAOS-9.0-Quests342-Complete | `D:\KAOS-Atlas-Backups\2026-12-13_16-47_KAOS-9.0-Quests342-Complete.zip` | 51.38 MB | `824A33E5EBC30B7BA409BF98DAFDC8430BC49DDA4171F9DB7606B6340703B03A` | **Restauração isolada PASS** (341/341 fichas L2-Servera + #127 local + cabeçalho/rodapé + Noblesse/Subclass; sem segredos, `validate:data` PASS, SQLite `integrity_check=ok`/`fk=0`, `test:server` 3/3, `kaos90.test.ts` 5/5, `npm run build` PASS) |
