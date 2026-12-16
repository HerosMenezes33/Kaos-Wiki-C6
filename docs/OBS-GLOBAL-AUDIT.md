# Auditoria Global do Obsidian & Arquivos Externos (KAOS Knowledge Governance)

#auditoria #obsidian #governanca #kaos-atlas

- **Data:** 2026-12-13
- **Backup preventivo criado antes das atualizações:** `D:\KAOS-Atlas-Backups\2026-12-13_03-25_Obsidian-Pre-Governance`
- **Política aplicada:** **nenhum arquivo foi excluído automaticamente** (conforme Seção 4 e Regra #6 de [[Regras para Agentes KAOS]]).

## 1. Inventário do Cofre `D:\Obsidian\Kaos`
- **Total verificado na entrada:** 157 arquivos (119 notas `.md`, 3 arquivos `.canvas`, 35 imagens).
- **Subestruturas existentes:**
  1. `Biblioteca KAOS/` — 25 fichas de livros (`01 - Livros`), 7 conceitos (`02 - Conceitos`), 1 metodologia (`03 - Metodologias`), 1 regra de agentes (`04 - Aplicação Prática`), 1 auditoria de fontes (`05 - Pesquisas Futuras`), `Índice de conhecimento.md` e `Biblioteca KAOS.canvas`.
  2. `KAOS-Atlas/` — documentação completa do projeto, `KAOS-Atlas-Architecture.canvas` e `Referencias/`.
  3. `Remote Desktop Commander/` — 7 notas operacionais + `Manual Commander.canvas` (incluindo `Regra de organização.md` — *Canvas primeiro*).

## 2. Problemas Identificados & Ações Executadas

| Categoria | Achado Real | Ação Executada | Status |
|---|---|---|---|
| Arquivos vazios / duplicados soltos na raiz | `D:\Obsidian\Kaos\Catalogo e Dados.md` (0 bytes, duplicata de `KAOS-Atlas/Catalogo e Dados.md`) e `D:\Obsidian\Kaos\Índice de conhecimento.md` (0 bytes, duplicata de `Biblioteca KAOS/Índice de conhecimento.md`) | **Preservados** sem exclusão automática; recomendados para remoção após aprovação do proprietário | Aguardando aprovação |
| Notas órfãs (0 links de entrada / fora de Canvas) | 4 notas: `Auditoria das fontes.md`, `00 - Reconstruir o KAOS Atlas.md`, `CHANGELOG.md`, `TRANSLATION-AUDIT.md` | Todas vinculadas via wikilinks em `Índice de conhecimento.md`, `MASTER-PLAN.md` e nos Canvas | **Resolvido (0 órfãs)** |
| Imagens sem referência | 15 capturas em `KAOS-Atlas/Referencias/` (`mp3-*`, `mp4-*`, `mp61-*`, `mp62-*`) | Catalogadas em [[Referencias Visuais]] e conectadas ao fluxo de evidências | **Resolvido (0 não referenciadas)** |
| Canvas desconectados | 3 Canvas isolados sem painel central do ecossistema | Criado [[KAOS-Ecosystem.canvas]] conectando Biblioteca KAOS, Conceitos, Regras, KAOS Atlas e Remote Desktop Commander | **Resolvido** |
| Alinhamento `API First` & Biblioteca KAOS | `PROJECT-RULES.md`, `MASTER-PLAN.md` e `ARCHITECTURE.md` ainda refletiam regra antiga de armazenamento local irrestrito e não linkavam a Biblioteca KAOS | Atualizados com [[Regras para Agentes KAOS]] v0.2, [[DECISIONS]] (7 ADRs) e diretriz permanente **API First** | **Resolvido** |

## 3. Auditoria Específica: `D:\Obsidian\KAOS-Atlas-data` (Externo ao Cofre)
- **Localização:** `D:\Obsidian\KAOS-Atlas-data` (**52 arquivos · 1,41 MB**).
- **Verificação de dependências no código ativo (`D:\Projetos\KAOS-Atlas`):** **0 dependências ativas** em `src/`, `server/`, `scripts/`, `data-engine/` ou `package.json`.
- **Classificação integral dos 52 arquivos:**

| Grupo | Quantidade | Tamanho | Classificação | Recomendação (mediante aprovação) |
|---|---:|---:|---|---|
| `kaos-atlas-v4.html` | 1 | 32,7 KB | Evidência histórica (protótipo HTML anterior ao React/Vite) | Arquivar em `D:\KAOS-Atlas-Backups\legacy-archive\` |
| `monsters.json` | 1 | 584,3 KB | Dataset legado substituído por `src/data/atlas.json` + SQLite `l2_npcs/l2_drops` + [[KAOS-API-V1]] | Substituível por API; mover para arquivo morto fora do Obsidian |
| `loc-*.html` | 25 | ~286 KB | Cache HTML de scraping legado (V1/V2) | 100% substituível por dados estruturados L2API / [[KAOS-API-V1]] |
| `npc-*.html` | 25 | ~503 KB | Cache HTML de scraping legado (V1/V2) | 100% substituível por dados estruturados L2API / [[KAOS-API-V1]] |

> **Conclusão:** O Obsidian deve concentrar conhecimento e documentação, não caches HTML legados. Nenhum dos 52 arquivos foi movido ou excluído sem aprovação explícita.

Relacionados: [[MASTER-PLAN]] · [[PROJECT-RULES]] · [[DECISIONS]] · [[HANDOFF]] · [[KAOS-Ecosystem.canvas]]
