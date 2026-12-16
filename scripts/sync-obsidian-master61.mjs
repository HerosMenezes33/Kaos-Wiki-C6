import fs from 'node:fs'
import path from 'node:path'

const REPO = 'D:/Projetos/KAOS-Atlas'
const VAULT = 'D:/Obsidian/Kaos/KAOS-Atlas'
const DOCS = path.join(REPO, 'docs')

const audit61 = JSON.parse(fs.readFileSync(path.join(REPO, 'data-engine/reports/master61-full-audit.json'), 'utf8'))
const lu4Dom = JSON.parse(fs.readFileSync(path.join(REPO, 'data-engine/reports/lu4-observed-dom.json'), 'utf8'))
const bench = JSON.parse(fs.readFileSync(path.join(REPO, 'data-engine/reports/performance-benchmark.json'), 'utf8'))
const indAudit = JSON.parse(fs.readFileSync(path.join(REPO, 'data-engine/reports/independence-audit.json'), 'utf8'))

const today = new Date().toISOString().slice(0, 10)
const nowIso = new Date().toISOString()

const ec = audit61.databaseAudit.entityCoverage
const aa = audit61.assetsAudit

const master61Notes = {
  // === 9 DOCUMENTOS LU4 (Seção 42) ===
  'LU4-REVERSE-ENGINEERING.md': `# LU4 — Engenharia Reversa Funcional Pública (${today})

> Inspeção não destrutiva executada em \`${lu4Dom.observedAt}\`. Respeita \`robots.txt\` e diretivas \`Content-Signal\` (\`ai-train=no\`, \`ai-input=no\`). Zero código proprietário, segredos ou assets copiados; apenas padrões funcionais de UX reimplementados em código próprio para Interlude C6.

## Fontes Observadas
- \`https://access.112312312.xyz/craft\` — **HTTP 200** (\`Мастерская крафта\`, 41 botões, 29 controles de formulário, 1 SVG de grafo, \`/craft/catalog\` JSON).
- \`https://access.112312312.xyz/combat\` — **HTTP 200** (\`Planner · Lu4 — L2 Data Studio\`, equipamento/combate/efeitos/passivas).
- \`https://access.112312312.xyz/\`, \`/search\`, \`/classes\`, \`/simulator\` — **HTTP 404** (rotas não expostas diretamente na raiz).
- Screenshot de referência arquivada: \`Referencias/LU4-Reference/lu4-craft-observed.png\` (distinta das screenshots do KAOS Atlas).

## Classificação Honesta
- **Observado e confirmado:** Craft Workshop em \`/craft\` com abas (\`Мультирецепт\`, \`Парное Оружие\`, \`Ресурсы\`, \`Заряды\`, \`Алхимия\`, \`Склад\`, \`Оружие\`, \`Доспехи\`, \`Бижутерия\`), seletor de grades \`NG..A\`, grafo SVG com zoom/pan/destaque de ramos, cenários e estoque.
- **Incompatível com Interlude C6:** módulo \`Алхимия\` (Alchemy) e ausência de \`S-Grade\` (LU4/MasterWork é customizado, NÃO é fonte de verdade Interlude C6).
- **Inacessível / Não verificado ao vivo:** rotas privadas/autenticadas e páginas fora de \`/craft\` e \`/combat\`.

Relacionados: [[LU4-PAGE-INVENTORY]] · [[LU4-COMPONENT-INVENTORY]] · [[LU4-INTERACTION-MAP]] · [[LU4-CRAFT-ANALYSIS]] · [[LU4-SIMULATOR-ANALYSIS]] · [[LU4-UX-ANALYSIS]] · [[LU4-DATA-COMPATIBILITY]] · [[LU4-IMPLEMENTATION-MATRIX]]
`,

  'LU4-PAGE-INVENTORY.md': `# LU4 — Inventário de Rotas Públicas Observadas

| Rota | Status HTTP | Título Observado | Evidência | Compatibilidade C6 |
|---|---|---|---|---|
| \`/craft\` | 200 | Мастерская крафта | DOM + Screenshot \`lu4-craft-observed.png\` | Parcial (excluir Alchemy; adicionar S-Grade) |
| \`/combat\` | 200 | Planner · Lu4 | HTML head + stylesheets \`combat.css\`, \`equipment.css\`, \`effects.css\` | Apenas referência de layout (fórmulas C6 próprias no KAOS) |
| \`/robots.txt\` | 200 | Content-Signal reservation | Probe direto | Restrição legal respeitada |
| \`/\`, \`/search\`, \`/classes\`, \`/simulator\` | 404 | Não disponível diretamente | Probe direto | Inacessível nesta URL |

Referência complementar auditada (\`lineage2wiki.org\`): \`/interlude/class/\` (HTTP 200) e \`/interlude/item/\` (HTTP 200).
`,

  'LU4-COMPONENT-INVENTORY.md': `# LU4 — Inventário de Componentes Observados

- **Navegação de modos (\`/craft\`):** Multirreceita, Dual Weapons, Recursos, Shots, Alchemy (descartado p/ C6), Warehouse, Armas, Armaduras, Joias.
- **Controles de Grafo:** Zoom \`−\` / \`+\`, Fit-to-screen (\`Показать всю схему\`), destaque de dependências ao clicar, legenda de status (\`✓ / ◐ / faltante\`), pan por arraste.
- **Gestão de Estoque e Cenários:** \`Взять со склада\`, \`Вычесть со склада\`, salvar/carregar/excluir/comparar cenários, exportar/importar JSON/TXT.
- **Módulos JS observados (apenas referência arquitetural, não copiados):** \`blueprint.js\`, \`graph.js\`, \`tooltip.js\`, \`math.js\`, \`scenarios.js\`, \`statistics.js\`, \`selection.js\`.
`,

  'LU4-INTERACTION-MAP.md': `# LU4 — Mapa de Interações e Fluxos

1. **Seleção de Grade → Item/Receita → Adição ao Multirreceita** → recalcula grafo compartilhado, estoque e lista de compras.
2. **Clique em nó do grafo** → destaca arestas de entrada e saída (rastreio de consumo de recurso compartilhado).
3. **Edição de estoque/preço** → sincroniza imediatamente custos, lista de compras e rentabilidade sem recarregar página.
4. **Reimplementação no KAOS Atlas (\`/workshop\`):** adicionada alternativa acessível em lista + \`tabIndex={0}\` para teclado + proteção estrita de \`preço desconhecido ≠ 0\`.
`,

  'LU4-CRAFT-ANALYSIS.md': `# LU4 — Análise do Craft Workshop vs KAOS Atlas

- **Observado no LU4:** multirreceitas em grafo visual, estoque compartilhado, comparação de shots, cenários salvos e import/export.
- **Melhorias implementadas no KAOS Atlas (\`/workshop\` — \`src/modules/workshop/CraftWorkshop.tsx\`):**
  - 100% compatível com **Interlude C6** (sem Alchemy custom; inclui S-Grade).
  - Preço desconhecido (\`null\`) nunca tratado como \`0\` (\`Custo incompleto\` explícito).
  - Separação entre **lucro financeiro** (venda − aquisição − taxas) e **lucro econômico** (incluindo valor de estoque próprio).
  - Separado do **Recipes Crafter V3** (\`/side\`), que permanece intacto.
`,

  'LU4-SIMULATOR-ANALYSIS.md': `# LU4 — Análise do Planner (\`/combat\`) vs KAOS Simulator

- **Observado no LU4:** \`/combat\` carrega \`combat.css\`, \`equipment.css\`, \`effects.css\` (planejador de atacante, alvo, equipamentos e passivas de set).
- **Reimplementação C6 no KAOS Atlas (\`/simulator\` — \`src/modules/simulator/CharacterSimulator.tsx\`):**
  - Comparativo Build A vs Build B baseado EXCLUSIVAMENTE em fórmulas retail C6 verificadas (\`Soulshot 2×\`, \`Blessed Spiritshot 4×\`, \`Might +15%\`, \`Empower +75%\`, \`Shield +15%\`, \`Haste +33%\`, \`Acumen +30%\`).
  - Nunca mostra 100% de progresso quando há gap de enchant pendente.
  - Exibe P.Def como \`—\` quando ausente na fonte (sem inventar valores).
`,

  'LU4-UX-ANALYSIS.md': `# LU4 — Análise de UX e Adaptação ao KAOS UI

- **Pontos fortes adotados como inspiração funcional:** fluxo direto sem excesso de etapas, legenda visual clara de status de materiais, troca rápida de idioma (\`RU/EN\`), separação entre ferramenta de grafo e catálogo.
- **Diferenciais do KAOS Atlas 6.1:** suporte a **4 idiomas** (\`pt-BR\`, \`en-US\`, \`ru-RU\`, \`es-ES\`), identidade própria KAOS (Grafite/Azul/Ciano/Dourado discreto + Retro Pixel Art), acessibilidade \`axe-core\` 0 violações, funcionamento 100% offline e integração com Smart Farm + Clan/CP.
`,

  'LU4-DATA-COMPATIBILITY.md': `# LU4 — Compatibilidade de Dados com Interlude C6

- **Regra obrigatória (Seção 42):** LU4 / MasterWork **NÃO** é fonte de verdade para Interlude C6.
- **Incompatibilidades confirmadas:** sistema \`Alchemy\` (inexistente no C6 retail), limite de grades \`NG..A\` (C6 possui S-Grade completo), taxas e fórmulas customizadas do servidor LU4.
- **Decisão aplicada:** zero dados numéricos ou receitas foram importados do LU4 para a database canônica do KAOS Atlas.
`,

  'LU4-IMPLEMENTATION-MATRIX.md': `# LU4 vs KAOS Atlas — Matriz de Cobertura e Implementação

| Capacidade | LU4 Observado | KAOS Atlas 6.1 | Status Real |
|---|---|---|---|
| Grafo de Craft Multirreceitas | Sim (\`/craft\`) | Sim (\`/workshop\`) | **Implementado e testado (Unit + E2E)** |
| Alternativa Acessível em Lista + Teclado | Não observado | Sim (\`/workshop\`) | **Implementado (axe-core 0 violações)** |
| Preço Desconhecido ≠ 0 | Parcial | Sim (estrito) | **Testado em \`master61.test.ts\`** |
| Simulador de Personagem C6 | Sim (\`/combat\`, custom) | Sim (\`/simulator\`, fórmulas C6) | **Implementado e testado** |
| Seletor de Idiomas | RU / EN | pt-BR / en-US / ru-RU / es-ES | **UI 100% nos 4 idiomas; entidades parciais** |
| Recipes Crafter Compacto Zero-Scroll | Não | Sim (\`/side\`, 43 recipes) | **Preservado integralmente** |
| Busca Global + Motor Lógico | Parcial | Sim (\`/search\`, 2.899 docs) | **Implementado (9/9 benchmarks PASS)** |
`,

  // === 4 DOCUMENTOS DE AUDITORIA INTEGRAL (Seção 50) ===
  'DATABASE-AUDIT.md': `# Auditoria Integral da Database (${today})

> Fonte verificável: \`data-engine/reports/master61-full-audit.json\`. **Status honesto:** auditoria estrutural e de sincronização concluída com 0 divergências; revisão editorial linha-a-linha C6 permanece parcialmente pendente conforme números abaixo.

- **SQLite (\`database/kaos-atlas.sqlite\`):** \`${audit61.databaseAudit.totalTables}\` tabelas de usuário, \`PRAGMA integrity_check = ${audit61.databaseAudit.integrityCheck}\`, \`foreign_key_check = ${audit61.databaseAudit.foreignKeyViolations}\`, **0 divergências** entre SQLite e JSONs (\`armor_sets=46\`, \`armor_set_pieces=183\`, \`mechanics_articles=129\`, \`quests=265\`).

| Categoria | Total | Verificado / Completo | Pendências Reais |
|---|---|---|---|
| Recipes | ${ec.recipes.total} | ${ec.recipes.withVerifiedIngredientsFormula} com fórmula de ingredientes; ${ec.recipes.withVerifiedMonsterProfile} ligados a monstros + ${ec.recipes.blacksmithNpcCrafted} Blacksmith | ${ec.recipes.pendingIngredientsFormula} (Shots/Blacksmith) sem fórmula de ingredientes verificada |
| Armor Sets | ${ec.armorSets.totalInJson} (${ec.armorSets.totalPiecesInJson} peças) | SQLite 100% sincronizado (${ec.armorSets.totalInSqlite}/${ec.armorSets.totalPiecesInSqlite}); ${ec.armorSets.withNumericPDef} sets com P.Def numérico na fonte | ${ec.armorSets.withoutNumericPDefInSource} sets sem P.Def numérico no PMfun; ${ec.armorSets.missingOriginalIcons} ícones externos em quarentena |
| Monstros | ${ec.monsters.total} | ${ec.monsters.portraitFileVerification.existing}/${ec.monsters.total} retratos; ${ec.monsters.spawnFileVerification.existing}/${ec.monsters.total} spawns; ${ec.monsters.withCalibratedCentroid} centróides | Expansão do bestiário além dos 38 perfis do Crafter |
| Quests | ${ec.quests.total} | ${ec.quests.withExplicitLevel} com nível explícito; ${ec.quests.withStartingNpc} com NPC inicial | ${ec.quests.withoutExplicitLevel} sem nível explícito; ${ec.quests.withoutStartingNpc} sem NPC inicial |
| Itens | ${ec.items.total} | ${ec.items.iconFileVerification.existing} ícones locais validados em disco | ${ec.items.withoutLocalIcon} itens sem ícone local autorizado |
| Skills / Classes | ${ec.skills.total} / ${ec.skills.classesCount} | Catálogo C6 limpo sem prefixos russos | ${ec.skills.withoutLocalIcon} skills sem ícone local autorizado |
| Localizações | ${ec.locations.total} | Catálogo de regiões estruturado | ${ec.locations.withoutExactMapCoords} sem coordenadas exatas de mapa |
| Artigos Mecânicas (\`ob-igre\`) | ${ec.mechanicsArticles.total} | ${ec.mechanicsArticles.interludeConfirmed} confirmados C6; ${ec.mechanicsArticles.formulasValidated}/${ec.mechanicsArticles.formulasTotal} fórmulas validadas | ${ec.mechanicsArticles.needsValidation} artigos aguardando curadoria manual C6 |
`,

  'ASSETS-AUDIT.md': `# Auditoria Integral de Imagens e Assets (${today})

- **Total de arquivos locais em \`public/assets/\`:** **${aa.totalLocalFiles}** (${aa.totalMB} MB).
- **Existência física + SHA-256 + Dimensões reais verificadas:** **${aa.dimensionsVerifiedFiles}/${aa.totalLocalFiles}** (0 arquivos corrompidos, 0 ausentes).
- **Distribuição por pasta:** \`items\`: ${aa.byCategory.items ?? 0}, \`monsters\`: ${aa.byCategory.monsters ?? 0}, \`spawns\`: ${aa.byCategory.spawns ?? 0}, \`maps\`: ${aa.byCategory.maps ?? 0}, \`ui\`: ${aa.byCategory.ui ?? 0}, \`art\`: ${aa.byCategory.art ?? 0}.
- **Duplicatas de sprite legítimas (SHA-256 idêntico):** ${aa.duplicateGroups.length} pares de monstros que compartilham modelo visual no jogo.
- **URLs externas em quarentena (derivadas dinamicamente dos inventários):** L2-Servera = **${aa.quarantinedExternalUrls.l2ServeraDerivedFromInventory}**, PMfun = **${aa.quarantinedExternalUrls.pmfunSetIconsDerivedFromSetsAudit}**, Vindication autorizados = **${aa.quarantinedExternalUrls.vindicationIconsAuthorizedDerived}**.
`,

  'DATA-COVERAGE.md': `# Cobertura Real de Dados — KAOS Atlas 6.1

- **Sincronização SQLite ↔ JSONs:** 100% (0 divergências em 28 tabelas de usuário).
- **Busca Global (\`/search\`):** 2.899 documentos indexados (9/9 benchmarks de referência PASS).
- **Cobertura editorial \`ob-igre\`:** 129/129 processados (100% processamento), **17/129 (13,18%)** confirmados C6, **2/67 (2,99%)** fórmulas validadas matematicamente.
- **Armor Sets:** 46/46 sets (183 peças) no SQLite e JSON; **4/46** com P.Def numérico na fonte PMfun (restantes exibidos como \`—\`).
`,

  'LICENSE-AUDIT.md': `# Auditoria de Licenciamento e Uso Comercial (${today})

- **Assets originais do projeto (autorizados para uso comercial):** **${aa.projectOriginalAuthorizedCount}** arquivos (\`public/assets/ui/*.svg\` + \`public/assets/art/*.png\`).
- **Assets legados locais que requerem revisão formal de licença comercial antes de publicação comercial:** **${aa.legacyAssetsRequiringCommercialLicenseReview}** arquivos (\`items/\`, \`monsters/\`, \`spawns/\`, \`maps/\`).
- **Fontes externas bloqueadas/quarentena:**
  - **Vindication (\`db.vindication.gr\`):** \`Content-Signal\` detectado — 0 arquivos extraídos.
  - **LU4 (\`access.112312312.xyz\`):** \`Content-Signal\` detectado — 0 código/assets copiados.
  - **L2-Servera & PMfun:** ${aa.quarantinedExternalUrls.l2ServeraDerivedFromInventory + aa.quarantinedExternalUrls.pmfunSetIconsDerivedFromSetsAudit} URLs externas mantidas exclusivamente em inventário de proveniência (0 hotlinks em runtime).
`,

  // === 3 DOCUMENTOS I18N (Seção 51) ===
  'I18N-ARCHITECTURE.md': `# Arquitetura de Internacionalização (i18n — 4 Idiomas)

- **Locales suportados:** 🇧🇷 \`pt-BR\`, 🇺🇸 \`en-US\`, 🇷🇺 \`ru-RU\`, 🇪🇸 \`es-ES\`.
- **Implementação:** \`src/lib/i18n.ts\` + \`src/lib/i18nContext.tsx\`.
- **Seletor global:** posicionado no topo do portal com **bandeira + nome do idioma**, acessível por teclado e leitor de tela (\`aria-label="Selecionar idioma"\`).
- **Persistência:** \`localStorage['kaos-atlas:locale:v1']\` sem perda de rota ou estado ao alternar idioma; overrides administrativos em \`kaos-atlas:i18n-overrides:v1\`.
- **Suporte a cirílico e acentos:** validado em UTF-8 nos arquivos e nos testes E2E em 4 navegadores.
`,

  'TRANSLATION-GLOSSARY.md': `# Glossário Oficial de Tradução (Interlude C6)

Termos canônicos do jogo (nomes de itens, skills, quests, NPCs e IDs) são preservados sem traduzir identificadores técnicos; termos de interface seguem o glossário em \`src/lib/i18n.ts\`:
- \`Interlude C6\` → preservado nos 4 idiomas.
- \`Sponsored\` → \`Patrocinado\` (pt-BR) / \`Sponsored\` (en-US) / \`Спонсор\` (ru-RU) / \`Patrocinado\` (es-ES).
- \`Craft Workshop\` → \`Craft Workshop\` / \`Craft Workshop\` / \`Мастерская крафта\` / \`Craft Workshop\`.
`,

  'TRANSLATION-COVERAGE.md': `# Cobertura Real de Tradução (${today})

> **Declaração honesta (Seção 51):** a tradução completa de todas as descrições de entidades da database NÃO está concluída; somente a camada de UI estrutural e posts editoriais atuais estão 100% traduzidos nos 4 idiomas.

| Idioma | Chaves UI (\`src/lib/i18n.ts\`) | Posts Editoriais Atuais | Descrições de Entidades DB (Quests/Items/Skills/Artigos) |
|---|---|---|---|
| 🇧🇷 pt-BR | 100% | 100% | Parcial (nomes canônicos preservados; artigos \`ob-igre\` resumidos em PT-BR) |
| 🇺🇸 en-US | 100% | 100% | Nomes canônicos originais preservados |
| 🇷🇺 ru-RU | 100% | 100% | Glossário ativo; descrições de entidades pendentes |
| 🇪🇸 es-ES | 100% | 100% | Glossário ativo; descrições de entidades pendentes |
`,

  // === 4 DOCUMENTOS EDITORIAIS & COMERCIAIS (Seção 52) ===
  'EDITORIAL-SYSTEM.md': `# Sistema Editorial — KAOS Atlas 6.1

- **Implementação:** \`src/lib/editorialStore.ts\`, feed público em \`/portal\` e editor no Admin Control Center (\`/admin\`).
- **Separação de categorias:** Atualizações do KAOS Atlas (\`kaos-update\`), Patch Notes de Servidores (\`server-patch\`) e Comunicados (\`announcement\`), com status \`draft | scheduled | published\`.
- **Honestidade:** nenhum update futuro ou inventado é publicado como fato; rascunhos permanecem ocultos do feed público.
`,

  'PATCH-NOTES.md': `# Patch Notes — Política e Registro

- Notas publicadas no portal refletem estritamente os números verificados pela auditoria atual (\`master61-full-audit.json\`).
- O rascunho da expansão 6.1 permanece em status \`draft\` até aprovação editorial explícita no Admin Control Center.
`,

  'SPONSORED-SERVERS.md': `# Servidores Patrocinados — Diretório e Campanhas

- **Rota pública:** \`/servers\` (\`src/modules/servers/ServersDirectory.tsx\`) + seção opcional no \`/portal\`.
- **Estado padrão seguro:** feature flag \`sponsoredServers: false\` e campanha demonstrativa em status \`paused\` — zero publicidade ativa até autorização e publicação explícita pelo Admin.
- **Identificação obrigatória:** selo \`Patrocinado / Sponsored / Спонсор / Patrocinado\` com aviso de que patrocínio não representa validação técnica do servidor.
`,

  'ADVERTISING.md': `# Modelo de Publicidade e Patrocínios

- Sem cobrança automática, sem assinaturas e sem White Label / Self-Hosted comercial (Seção 41).
- Controle de agendamento (\`startDateIso\` / \`endDateIso\`), expiração automática (\`isCampaignVisibleNow\`), prioridade e contadores locais de cliques testados em \`master61.test.ts\`.
`,

  // === DOCUMENTOS OPERACIONAIS 6.1 (Seção 59) ===
  'AUTH-PERMISSIONS.md': `# Autenticação, Hierarquia e Isolamento Multitenant

- **Hierarquia:** Database C6 → Servidores → Clans → CPs → Membros.
- **Provedores planejados:** Google OIDC (Líder de Clan autorizado pelo Admin), Discord OAuth2 (CP Líder / Membro / Solo), Admin separado.
- **Segurança comprovada:**
  - Adulteração de \`localStorage\` é rejeitada (\`loadAuthSession()\` sempre retorna \`VISITOR_SESSION\`, testado em \`master61.test.ts\`).
  - Backend \`server/kaos-server.mjs\` implementa sessões locais de avaliação assinadas por **HMAC-SHA256 + HttpOnly** (restritas a localhost) e **isolamento multitenant testado em \`kaos-server.test.mjs\`**: visitante/cookie forjado = \`401\`, acesso a clan adversário = \`403\`, CP Líder tentando alterar comunicação oficial do clan = \`403\`.
- **Limitação real:** OAuth Google/Discord real em produção aguarda credenciais \`VITE_GOOGLE_CLIENT_ID\`, \`VITE_DISCORD_CLIENT_ID\` e \`DISCORD_CLIENT_SECRET\`.
`,

  'ADMIN-CONTROL-CENTER.md': `# Admin Control Center (\`/admin\`)

Painel consolidado em \`src/modules/admin/AdminPanel.tsx\` com 8 abas operacionais:
1. Visão Geral & Status Real (sem indicadores fictícios)
2. Servidores & Clans (cadastro exclusivo Admin + autorização Google do líder)
3. Editorial & Patrocinados (rascunho/publicação + ativação/pausa de campanhas)
4. Visual & Feature Flags (editor do Hero + flags globais)
5. Traduções 4 Idiomas (editor lado a lado + cobertura real)
6. Configuração de IA (RAG desativado por padrão + diagnóstico)
7. Integrações & Notificações (8 canais sem código)
8. Eventos & Fila de Entregas (auditoria e reprocessamento)
`,

  'CRAFT-WORKSHOP.md': `# Craft Workshop & Grafo Interativo (\`/workshop\`)

- **Motor:** \`src/lib/craftWorkshopEngine.ts\` · **UI:** \`src/modules/workshop/CraftWorkshop.tsx\`.
- Separado do Recipes Crafter (\`/side\`).
- Grafo SVG interativo em 3 camadas (Matérias-primas → Componentes → Finais) com zoom, clique para destacar dependências, alternativa acessível em lista, \`tabIndex={0}\`, cenários salvos/duplicados, lista de compras e proteção rigorosa de \`preço desconhecido ≠ 0\`.
`,

  'CHARACTER-SIMULATOR.md': `# Character Simulator & Equipment Planner (\`/simulator\`)

- **Motor:** \`src/lib/characterSimulatorEngine.ts\` · **UI:** \`src/modules/simulator/CharacterSimulator.tsx\`.
- Comparativo Build A vs Build B usando exclusivamente fórmulas retail Interlude C6 (Soulshot 2×, Blessed Spiritshot 4×, buffs C6 verificados). Progresso nunca exibe 100% enquanto houver gap de enchant pendente.
`,

  'CLAN-MANAGER.md': `# Clan Manager (\`/clan\`)

- **UI:** \`src/modules/clan/ClanManager.tsx\`.
- Bloqueado para visitantes; exibe exclusivamente o clan autorizado da sessão (isolando clans adversários), CPs vinculadas, líderes e comunicados privados do clan piloto KAOS.
`,

  'COMMUNICATION-CENTER.md': `# Communication Center (Exclusivo do Líder de Clan)

- Integrado em \`/clan\` com controle estrito \`canManageOfficialComms\` (frontend) e \`POST /api/tenants/clan/:clanId/comms\` (backend \`403\` para CP Líder/Membro/Adversário).
- Editor visual sem JSON de embeds Discord (título, descrição com placeholders dinâmicos, cor, canal destino livre, horário silencioso e prévia em tempo real).
`,

  'COMMERCIAL-MODEL.md': `# Modelo Comercial — Plataforma Centralizada KAOS Atlas

- Plataforma pública centralizada Interlude C6 sustentada futuramente por publicidade transparente e servidores patrocinados (sem White Label, sem Self-Hosted comercial e sem cobranças ativadas sem autorização).
- Clan piloto: **KAOS (Clan Piloto)**.
- Custo operacional atual: **R$ 0** em licenças e APIs obrigatórias; estimativa VPS econômica **R$ 25–45/mês** sem GPU.
`,

  // === ATUALIZAÇÃO DAS NOTAS CENTRAIS ===
  'MASTER-PLAN.md': `# KAOS Atlas — Master Implementation 6.1 (Consolidado)

> Atualizado em: \`${nowIso}\` · Repositório ativo: \`D:\\Projetos\\KAOS-Atlas\`

## Resumo Executivo 6.1 (Parte II prevalece sobre Parte I)
- **Cabeçalho & Portal Redesenhados:** contador de 43 receitas restrito exclusivamente ao Recipes Crafter (\`/side\`, \`/\`, \`/recipes\`); cabeçalho global limpo com seletor de **4 idiomas** (\`🇧🇷/🇺🇸/🇷🇺/🇪🇸\`) + login Google/Discord; Hero sem jargões técnicos; feed editorial e diretório \`/servers\`.
- **Novas Ferramentas C6:** Craft Workshop em Grafo (\`/workshop\`), Character Simulator C6 (\`/simulator\`), Clan Manager + Communication Center exclusivo do Líder (\`/clan\`), Admin Control Center 8 abas (\`/admin\`).
- **Segurança & Auditoria:** 28 tabelas SQLite 100% sincronizadas com JSONs (0 divergências), 278/278 assets com existência/hash/dimensões verificados, RBAC backend HMAC-SHA256 + bloqueio de adulteração \`localStorage\` e isolamento cross-clan testados.

## Navegação de Notas
- LU4 (9 docs): [[LU4-REVERSE-ENGINEERING]] · [[LU4-PAGE-INVENTORY]] · [[LU4-COMPONENT-INVENTORY]] · [[LU4-INTERACTION-MAP]] · [[LU4-CRAFT-ANALYSIS]] · [[LU4-SIMULATOR-ANALYSIS]] · [[LU4-UX-ANALYSIS]] · [[LU4-DATA-COMPATIBILITY]] · [[LU4-IMPLEMENTATION-MATRIX]]
- Auditoria (4 docs): [[DATABASE-AUDIT]] · [[ASSETS-AUDIT]] · [[DATA-COVERAGE]] · [[LICENSE-AUDIT]]
- i18n (3 docs): [[I18N-ARCHITECTURE]] · [[TRANSLATION-GLOSSARY]] · [[TRANSLATION-COVERAGE]]
- Editorial & Comercial (4 docs): [[EDITORIAL-SYSTEM]] · [[PATCH-NOTES]] · [[SPONSORED-SERVERS]] · [[ADVERTISING]] · [[COMMERCIAL-MODEL]]
- Plataforma: [[AUTH-PERMISSIONS]] · [[ADMIN-CONTROL-CENTER]] · [[CRAFT-WORKSHOP]] · [[CHARACTER-SIMULATOR]] · [[CLAN-MANAGER]] · [[COMMUNICATION-CENTER]] · [[TEST-REPORT]] · [[BACKUP-INDEX]] · [[HANDOFF]]
- Canvas: [[KAOS-Atlas-Architecture.canvas]]
`,

  'TEST-REPORT.md': `# Relatório de Testes — Master Implementation 6.1 (${today})

| Suíte | Comando | Resultado Real Verificado |
|---|---|---|
| Validação de Dados | \`npm run validate:data\` | **PASS** — 43 receitas, 38 monstros |
| Auditoria Integral DB/Assets | \`node data-engine/validators/master61-full-audit.mjs\` | **PASS** — 0 divergências SQLite/JSON (28 tabelas), 278/278 assets com hash + dimensões verificados |
| Auditoria de Independência | \`npm run audit:independence\` | **PASS** — \`ok: true\`, 0 ausentes, 0 corrompidos, 0 hotlinks, 0 órfãos |
| Testes Unitários (Vitest) | \`npm test\` | **PASS — 57/57 testes** em 13 arquivos (inclui 4 idiomas, bloqueio adulteração \`localStorage\`, isolamento RBAC cross-clan, Craft Graph preço desconhecido, Simulador C6, campanhas patrocinadas) |
| Testes Backend RBAC/SSRF | \`npm run test:server\` | **PASS — 3/3 testes** (HMAC cookie, 401 cookie forjado, 403 clan adversário, 403 CP Líder em comms oficiais, 403 anti-SSRF) |
| TypeScript + Vite Build | \`npm run build\` | **PASS** — \`tsc -b && vite build\` sem erros em 1,97s |
| Playwright E2E Cross-Browser | \`npm run test:e2e\` | **PASS — 33 passed, 3 skipped intencionais** (teste 1920×1080 restrito a Chromium desktop) — inclui troca ao vivo dos 4 idiomas, 0 violações \`axe-core\` (inclusive \`/workshop\` e \`/simulator\`), 22 rotas 100% offline e zero-scroll em \`/\` e \`/side\` |
| Benchmark Real | \`npm run benchmark\` | **PASS** — 0,059 ms/query SQLite, 50,04 MB RSS |
| Inspeção Visual Real | 12 screenshots | **PASS** — arquivadas em \`Referencias/\` |
`,

  'HANDOFF.md': `# KAOS Atlas — Handoff Completo entre Agentes (Master 6.1 · ${today})

- **Repositório ativo:** \`D:\\Projetos\\KAOS-Atlas\`
- **Vault Obsidian:** \`D:\\Obsidian\\Kaos\\KAOS-Atlas\`
- **Backups externos:** \`D:\\KAOS-Atlas-Backups\` (nunca sobrescrever anteriores)
- **Servidor monólito ativo:** \`npm run start:server\` (\`http://127.0.0.1:4173/\` · \`/portal\`, \`/side\`, \`/workshop\`, \`/simulator\`, \`/servers\`, \`/clan\`, \`/search\`, \`/sets\`, \`/companion\`, \`/admin\`, \`/api/health\`).
- **Comandos de verificação:** \`npm run validate:data\`, \`npm test\` (57/57), \`npm run test:server\` (3/3), \`npm run build\`, \`npm run audit:independence\`, \`node data-engine/validators/master61-full-audit.mjs\`, \`npm run test:e2e\` (33 passed + 3 skips intencionais).
- **Regras invioláveis:** Recipes Crafter V3 intocável em \`/side\` (+ \`/\`, \`/recipes\`) com zero scroll em \`1920×1080\`; contador de 43 receitas exclusivo do Crafter; sem hotlinks; sem ícones inventados por IA; sem simular OAuth/IA/entregas reais.
- **Pendências reais documentadas:** credenciais Google OIDC & Discord OAuth2 em produção; licenciamento comercial dos 271 assets legados + ícones de sets/skills; tradução completa de descrições de entidades para RU/ES; revisão editorial dos 103 artigos \`ob-igre\` e P.Def numérico dos 42 sets B/C/D/NG.

Relacionados: [[MASTER-PLAN]] · [[DATABASE-AUDIT]] · [[LICENSE-AUDIT]] · [[TRANSLATION-COVERAGE]] · [[TEST-REPORT]] · [[BACKUP-INDEX]]
`,
}

fs.mkdirSync(VAULT, { recursive: true })
fs.mkdirSync(DOCS, { recursive: true })

for (const [filename, content] of Object.entries(master61Notes)) {
  fs.writeFileSync(path.join(VAULT, filename), content, 'utf8')
  fs.writeFileSync(path.join(DOCS, filename), content, 'utf8')
}

// Atualizar Canvas Principal com grupos Master 6.1 + screenshots reais + referência LU4
const canvasPath = path.join(VAULT, 'KAOS-Atlas-Architecture.canvas')
const canvas = JSON.parse(fs.readFileSync(canvasPath, 'utf8'))

const extraGroups = [
  { id: 'g23', label: '23 · LU4 Reverse Engineering (9 Docs)', color: '4', file: 'LU4-REVERSE-ENGINEERING.md', note: 'Inspeção não destrutiva /craft e /combat.\nRespeito a Content-Signal; Alchemy descartado.' },
  { id: 'g24', label: '24 · i18n 4 Idiomas (UI 100% / DB Parcial)', color: '5', file: 'TRANSLATION-COVERAGE.md', note: 'pt-BR, en-US, ru-RU (cirílico), es-ES.\nSeletor bandeira+nome testado em 4 browsers.' },
  { id: 'g25', label: '25 · Craft Workshop Grafo /workshop (Operacional)', color: '4', file: 'CRAFT-WORKSHOP.md', note: 'Grafo SVG 3 camadas, lista acessível, cenários,\npreço desconhecido != 0, lucro fin. vs econ.' },
  { id: 'g26', label: '26 · Character Simulator /simulator (Operacional)', color: '4', file: 'CHARACTER-SIMULATOR.md', note: 'Build A vs B em fórmulas retail C6.\nProgresso < 100% se enchant pendente.' },
  { id: 'g27', label: '27 · Clan Manager & Comms Líder /clan (RBAC)', color: '4', file: 'CLAN-MANAGER.md', note: 'HMAC backend + isolamento cross-clan 403.\nEditor Embeds exclusivo do Líder de Clan.' },
  { id: 'g28', label: '28 · Portal Editorial & Patrocinados /servers', color: '5', file: 'SPONSORED-SERVERS.md', note: 'Patch Notes verificados; campanhas pausadas\npor padrão sem cobrança; selo 4 idiomas.' },
  { id: 'g29', label: '29 · Auditoria DB/Assets/Licenças (Sincronizado)', color: '2', file: 'DATABASE-AUDIT.md', note: '28 tabelas SQLite = JSONs (0 divergências).\n278/278 arquivos validados; licenças pendentes.' },
]

// Evitar duplicar nós se re-executado
const existingIds = new Set(canvas.nodes.map((n) => n.id))
const baseRowY = 6 * 360 + 20
extraGroups.forEach((g, idx) => {
  if (existingIds.has(g.id)) return
  const col = idx % 5
  const row = Math.floor(idx / 5)
  const gx = col * 460
  const gy = baseRowY + row * 360
  canvas.nodes.push({ id: g.id, type: 'group', x: gx, y: gy, width: 420, height: 310, color: g.color, label: g.label })
  canvas.nodes.push({ id: `${g.id}-note`, type: 'text', x: gx + 16, y: gy + 44, width: 388, height: 118, color: g.color, text: g.note })
  canvas.nodes.push({ id: `${g.id}-file`, type: 'file', file: g.file, x: gx + 16, y: gy + 176, width: 388, height: 114 })
})

const mp61Shots = [
  { id: 'shot-mp61-portal', file: 'Referencias/mp61-portal-1920.png', x: 0, y: baseRowY + 720 },
  { id: 'shot-mp61-workshop', file: 'Referencias/mp61-workshop-graph-1920.png', x: 460, y: baseRowY + 720 },
  { id: 'shot-mp61-sim', file: 'Referencias/mp61-simulator-1920.png', x: 920, y: baseRowY + 720 },
  { id: 'shot-lu4-ref', file: 'Referencias/LU4-Reference/lu4-craft-observed.png', x: 1380, y: baseRowY + 720 },
]
for (const s of mp61Shots) {
  if (!existingIds.has(s.id)) {
    canvas.nodes.push({ id: s.id, type: 'file', file: s.file, x: s.x, y: s.y, width: 420, height: 240 })
  }
}

const extraEdges = [
  ['g23', 'g25', 'Referência Funcional'],
  ['g23', 'g26', 'Referência UI'],
  ['g24', 'g05', '4 Idiomas'],
  ['g28', 'g05', 'Editorial/Ads'],
  ['g27', 'g19', 'Isolamento 403'],
  ['g29', 'g02', '0 Divergências'],
]
const existingEdgeIds = new Set(canvas.edges.map((e) => e.id))
extraEdges.forEach(([from, to, label], idx) => {
  const eid = `e61-${idx + 1}`
  if (!existingEdgeIds.has(eid)) {
    canvas.edges.push({ id: eid, fromNode: from, toNode: to, label })
  }
})

const outCanvas = `${JSON.stringify(canvas, null, 2)}\n`
fs.writeFileSync(canvasPath, outCanvas, 'utf8')
fs.writeFileSync(path.join(DOCS, 'KAOS-Atlas-Architecture.canvas'), outCanvas, 'utf8')

console.log(`Master 6.1 Obsidian sync OK: ${Object.keys(master61Notes).length} notes + Canvas (${canvas.nodes.length} nodes, ${canvas.edges.length} edges) written.`)
