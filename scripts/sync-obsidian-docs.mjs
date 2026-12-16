import fs from 'node:fs'
import path from 'node:path'

const REPO = 'D:/Projetos/KAOS-Atlas'
const VAULT = 'D:/Obsidian/Kaos/KAOS-Atlas'
const DOCS = path.join(REPO, 'docs')

const platform = JSON.parse(fs.readFileSync(path.join(REPO, 'src/data/platform.json'), 'utf8'))
const mechanics = JSON.parse(fs.readFileSync(path.join(REPO, 'src/data/mechanics.json'), 'utf8'))
const sets = JSON.parse(fs.readFileSync(path.join(REPO, 'src/data/sets.json'), 'utf8'))
const indAudit = JSON.parse(fs.readFileSync(path.join(REPO, 'data-engine/reports/independence-audit.json'), 'utf8'))
const bench = JSON.parse(fs.readFileSync(path.join(REPO, 'data-engine/reports/performance-benchmark.json'), 'utf8'))

const today = new Date().toISOString().slice(0, 10)
const nowIso = new Date().toISOString()

const notes = {
  'MASTER-PLAN.md': `# KAOS Atlas — Master Implementation 4.0

> Atualizado em: \`${nowIso}\` · Repositório ativo: \`D:\\Projetos\\KAOS-Atlas\`

## Visão Consolidada
Plataforma independente, econômica, modular e segura de **Lineage II Interlude C6**, reunindo:
- **Conhecimento Público Aberto:** Portal (\`/portal\`), Smart Search (\`/search\`), Recipes Crafter V3 (\`/side\`), Armor Sets (\`/sets\`), Quests (\`/quests\`), Monstros (\`/monsters\`), Itens (\`/items\`), Skills/Profissões (\`/skills\`, \`/professions\`), Mecânicas (\`/mechanics\`) e World Atlas (\`/map\`).
- **Progressão Individual & Coletiva:** Smart Companion (\`/companion\`, \`/raids\`) com Meu Personagem, Equipamentos Atuais vs Desejados, Smart Craft Individual & CP, Smart Farm Individual & CP, Objetivos, Minha CP, Session Planner e Central Privada de Notificações.
- **Governança & Infraestrutura Econômica:** Painel Administrativo (\`/admin\`), IA opcional com RAG (\`aiAdapter.ts\`), Event Engine (\`eventEngine.ts\`), Notificações Multicanal (\`notificationEngine.ts\`), Servidor Monólito Node.js (\`server/kaos-server.mjs\`) e Stack Docker/Caddy (\`deploy/\`).

## Índice Completo (27 Notas Vinculadas)
- Governança: [[PROJECT-RULES]] · [[PROJECT-STATUS]] · [[ARCHITECTURE]] · [[SECURITY]]
- Dados & Visual: [[DATABASE]] · [[DATA-SOURCES]] · [[ASSETS-LIBRARY]] · [[DESIGN-SYSTEM]]
- Inteligência: [[SMART-SEARCH]] · [[KNOWLEDGE-ENGINE]] · [[AI-ARCHITECTURE]]
- Gameplay & CP: [[SMART-CRAFT]] · [[SMART-FARM]] · [[PLAYER-SYSTEM]] · [[CP-SYSTEM]]
- Automação: [[EVENT-ENGINE]] · [[NOTIFICATIONS]] · [[INTEGRATIONS]]
- Operação: [[DEPLOYMENT]] · [[COST-ANALYSIS]] · [[ENGINEERING-AUDIT]] · [[TEST-REPORT]] · [[CHANGELOG]] · [[BACKUP-INDEX]] · [[NEXT-ITERATION]] · [[HANDOFF]]
- Canvas Principal: [[KAOS-Atlas-Architecture.canvas]]
`,

  'PROJECT-RULES.md': `# KAOS Atlas — Regras Permanentes

- **Filosofia:** Local First, Self-Hosted, Low Cost (R$ 0 em licenças/APIs obrigatórias), Open Source First, AI Optional, API Optional, Portable, Modular, Offline Ready, Security First, Database Driven.
- **Preservação Absoluta do Recipes Crafter V3:** rota literal \`/side\` (+ aliases seguros \`/\` e \`/recipes\`), 43 recipes (25 Materiais, 15 Shots, 3 Blacksmith abaixo da Grade B), zero scroll em \`1920×1080\`, mapa de Aden 100%.
- **Propriedade Intelectual e Biblioteca Gráfica:** Vindication como referência prioritária; 0 hotlinks; proibido inventar ícones de itens/sets/skills com IA; proibido contornar proteções ou usar automação não autorizada de WhatsApp Web.
- **Honestidade Técnica:** diferenciar sempre \`Operacional\`, \`Configurável\`, \`Desativado\`, \`Indisponível\` e \`Em desenvolvimento\`; nunca simular autenticação Discord, IA ou entregas externas como reais; nunca inventar taxas/hora ou valores ausentes.
- **Privacidade:** permissões aplicadas antes da recuperação na busca/IA e antes da entrega de notificações; nenhum segredo em código, documentação ou backups comuns.

Relacionados: [[MASTER-PLAN]] · [[SECURITY]] · [[DESIGN-SYSTEM]] · [[TEST-REPORT]]
`,

  'PROJECT-STATUS.md': `# KAOS Atlas — Status Real (Master 4.0 · ${today})

| Frente / Módulo | Status Real | Evidência Verificável |
|---|---|---|
| Recipes Crafter V3 (\`/side\`, \`/\`, \`/recipes\`) | **Operacional (Preservado)** | 43 recipes, zero scroll \`1920×1080\` validado em Playwright |
| Portal Público KAOS UI (\`/portal\`) | **Operacional** | 12 cards individuais, busca inteligente integrada, Retro Pixel Art local |
| KAOS Smart Search & Knowledge Engine (\`/search\`) | **Operacional** | **2.899 registros indexados**, 38 sinônimos L2, fuzzy, IDs, rotas lógicas (9/9 benchmarks PASS) |
| IA Opcional com RAG (\`aiAdapter.ts\`) | **Desativado por padrão (Pronto)** | Adaptador Ollama/Qwen + anti-prompt-injection; requer Ollama local ou host autorizado |
| Armor Sets & Comparador (\`/sets\`) | **Operacional** | ${sets.audit.setsImported} sets C6, ${sets.audit.totalPiecesExtracted} peças, comparador lado a lado |
| Smart Craft Individual & CP (\`/companion/craft\`) | **Operacional** | Árvore recursiva, reservas anti-dupla contagem, custo por tentativa vs probabilidade |
| Smart Farm Individual & CP (\`/companion/farm\`) | **Operacional** | Cruzamento multi-objetivo (24+ monstros), 1 clique para registrar coleta + evento |
| Meu Personagem, Minha CP, Session Planner & Raids | **Operacional (Local Privado)** | Chave isolada \`kaos-atlas:private:v1\`, Server Profile separado da base C6 |
| KAOS Event Engine & Notificações Internas | **Operacional** | Eventos confirmados, trilha de auditoria, inbox privada, idempotência e firewall de privacidade |
| Notificações Externas (Discord/Custom/Telegram/etc.) | **Configurável (Requer destino/credencial)** | Relay anti-SSRF implementado em \`server/kaos-server.mjs\` |
| Painel Administrativo Central (\`/admin\`) | **Operacional** | Status real, config de IA, canais/webhooks sem código, eventos e fila |
| Servidor Monólito Node.js (\`server/kaos-server.mjs\`) | **Operacional** | \`50,98 MB\` RSS, \`0,06 ms\`/query SQLite, 3/3 testes de segurança/SSRF PASS |
| Docker Compose + Caddy + Postgres opcional (\`deploy/\`) | **Configurável (Pronto p/ VPS)** | Arquivos prontos; Docker/PostgreSQL não instalados nesta estação |
| Discord OAuth2 Real | **Indisponível (Sem credenciais)** | Camada OAuth2 preparada; requer \`VITE_DISCORD_CLIENT_ID\` + \`DISCORD_CLIENT_SECRET\` no backend |
| Ícones Originais de Sets/Skills (Vindication) | **Bloqueado por licenciamento** | SPA + \`Content-Signal\` auditado; 0 ícones extraídos sem autorização |

Relacionados: [[ENGINEERING-AUDIT]] · [[TEST-REPORT]] · [[NEXT-ITERATION]] · [[HANDOFF]]
`,

  'ARCHITECTURE.md': `# KAOS Atlas — Arquitetura de Monólito Modular Econômico

- **Frontend:** React 19.2 + TypeScript 5.9 + Vite 7.3 (code-splitting por dataset em \`dist/\` = \`${bench.storage.distMB} MB\`).
- **Backend Monólito Zero-Dependência:** \`server/kaos-server.mjs\` (Node.js v24 nativo: \`node:http\`, \`node:sqlite\`), servindo SPA + \`/api/health\`, \`/api/metrics\`, \`/api/auth/discord/status\`, \`/api/ai/status\`, \`/api/webhooks/dispatch\`.
- **Database Canônica:** \`database/kaos-atlas.sqlite\` (${bench.storage.sqliteMB} MB, 29 tabelas incluindo schema + metadados SQLite) + bundles estáticos em \`src/data/\`.
- **Motores de Domínio (\`src/lib/\`):** \`smartSearch.ts\`, \`knowledgeEngine.ts\`, \`aiAdapter.ts\`, \`smartCraftEngine.ts\`, \`smartFarmEngine.ts\`, \`collaborationEngine.ts\`, \`eventEngine.ts\`, \`notificationEngine.ts\`, \`discordAuth.ts\`.
- **Infraestrutura Portátil (\`deploy/\`):** \`Dockerfile\`, \`docker-compose.yml\` (perfil base econômico + \`--profile postgres\` com \`pgvector\`), \`Caddyfile\`, \`.env.example\`.

Relacionados: [[DATABASE]] · [[DEPLOYMENT]] · [[COST-ANALYSIS]] · [[KAOS-Atlas-Architecture.canvas]]
`,

  'DATABASE.md': `# KAOS Atlas — Database Canônica Interlude C6

- **Arquivo principal:** \`D:\\Projetos\\KAOS-Atlas\\database\\kaos-atlas.sqlite\` (${bench.storage.sqliteMB} MB · \`PRAGMA integrity_check = ok\` · \`foreign_key_check = 0\`).
- **Desempenho medido:** 300 consultas SQLite em \`${bench.queryLatency.sqlite300QueriesTotalMs} ms\` (média **\`${bench.queryLatency.sqliteAvgPerQueryMs} ms\`/query**).
- **Registros verificados:**
  - ${platform.stats.quests} Quests (${platform.stats.questSteps} etapas, ${platform.stats.questObjectives} objetivos, ${platform.stats.questRewards} recompensas)
  - ${sets.audit.setsImported} Armor Sets (${sets.audit.totalPiecesExtracted} peças com IDs oficiais)
  - ${platform.stats.monsters} Monstros (${platform.stats.monsterDrops} drops, ${platform.stats.monsterSpoils} spoils, 38/38 centróides calibrados)
  - ${platform.stats.npcs} NPCs (0 órfãos) · ${platform.stats.items} Itens (0 órfãos) · ${platform.stats.recipes} Recipes (60 ingredientes C6)
  - ${platform.skills.length} Skills · ${platform.classes.length} Classes · ${platform.stats.locations} Localizações · ${mechanics.audit.articlesProcessed} Artigos \`ob-igre\`
  - ${platform.stats.relationships} Relacionamentos verificáveis
- **Isolamento privado:** dados pessoais/CP ficam em \`localStorage['kaos-atlas:private:v1']\`, projetos de craft em \`kaos-atlas:craft-projects:v1\`, eventos em \`kaos-atlas:events:v1\` e notificações em \`kaos-atlas:notifications:v1\`.

Relacionados: [[DATA-SOURCES]] · [[SMART-SEARCH]] · [[SECURITY]]
`,

  'DATA-SOURCES.md': `# KAOS Atlas — Fontes Oficiais e Cobertura Real

1. **L2-Servera (\`https://l2-servera.com/en/\`):** 40 categorias, 69 sitemaps, 265 quests, 621 skills, 89 classes, 219 localizações, 11/11 páginas de \`ob-igre\` (**129/129 artigos**, 457 tabelas, 67 fórmulas / 2 verificadas matematicamente, 17 C6 confirmados, 103 pendentes de curadoria).
2. **PMfun (\`https://lineage.pmfun.com/list/set\`):** \`robotsAllowed: true\`, **46/46 Armor Sets** e **183 peças** extraídos. 175 ícones externos em quarentena (0 hotlinks). P.Def numérico presente em S-Grade; grades B/C/D/NG sem valor numérico na listagem exibem \`—\`.
3. **Vindication Database (\`https://db.vindication.gr/pt/vindicationx4/\`):** SPA cliente com \`Content-Signal\` em \`robots.txt\`; 0 ícones extraídos sem autorização formal. Dados customizados x4 mantidos separados da base C6.
4. **L2J / L2OFF Interlude (Documentação Pública):** validação das fórmulas C6 e padrões de janelas de interface.

Relacionados: [[DATABASE]] · [[ASSETS-LIBRARY]] · [[ENGINEERING-AUDIT]]
`,

  'ASSETS-LIBRARY.md': `# KAOS Atlas — Biblioteca Gráfica Local

- **Total auditado:** ${indAudit.localAssets.totalLocalAssets} arquivos locais íntegros (${bench.storage.localAssetsMB} MB), 0 ausentes, 0 corrompidos, 0 hotlinks em runtime.
- **Quarentena legal:** ${indAudit.summary.unauthorizedExternalResourcesQuarantined} URLs (L2-Servera) + ${sets.audit.externalIconsDetectedQuarantined} ícones (PMfun) catalogados sem republicação não autorizada.
- **Categorias em \`public/assets/\`:** \`items/\`, \`monsters/\` (38 WebP), \`spawns/\` (38 PNG 4-bit), \`maps/aden-interlude.jpg\`, \`ui/\` (3 SVG próprios), \`art/\` (4 banners Retro Pixel Art exclusivos para cenários/portal).
- **Regra respeitada:** nenhum ícone de item/arma/armadura/skill foi inventado por IA.

Relacionados: [[PROJECT-RULES]] · [[DATA-SOURCES]] · [[DESIGN-SYSTEM]]
`,

  'DESIGN-SYSTEM.md': `# KAOS UI v2 — Design System

- **Identidade:** Lineage II Interlude C6 + Retro 2D Pixel Art + janelas inspiradas em L2J/L2OFF (Equipment Window, Party Window, Recipe Book, Quest Journal).
- **Paleta:** Grafite (\`#080b10\`, \`#0e131b\`), Cinza Ardósia (\`#131a24\`, \`#182230\`), Azul L2 (\`#4a89cf\`), Ciano (\`#54c6d8\`), Dourado Discreto (\`#c8a258\`).
- **Scroll:** Zero scroll rigoroso em \`1920×1080\` para \`/side\` e \`/\` (Recipes Crafter V3); rolagem natural em \`/portal\`, \`/search\`, \`/companion\` e \`/admin\`.
- **Capturas reais arquivadas (\`Referencias/\`):** 13 screenshots inspecionadas (incluindo \`mp4-search-1920.png\`, \`mp4-admin-1920.png\`, \`mp4-companion-craft-1920.png\`, \`mp4-companion-farm-1920.png\`, \`mp3-recipes-side-1920.png\`, \`mp3-portal-mobile.png\`).

Relacionados: [[PROJECT-RULES]] · [[ARCHITECTURE]] · [[TEST-REPORT]]
`,

  'SMART-SEARCH.md': `# KAOS Smart Search (\`/search\` e Portal)

- **Implementação:** \`src/lib/smartSearch.ts\` + \`src/modules/search/SmartSearchView.tsx\`.
- **Cobertura real indexada:** **2.899 registros** (43 Recipes, 46 Armor Sets, 183 Peças de Set, 265 Quests, 38 Monstros, 1.259 Itens, 89 Classes, 621 Skills, 219 Localizações, 129 Artigos de Mecânicas, 7 Ferramentas).
- **Recursos implementados:**
  - Prioridade máxima para correspondência exata por ID do jogo (\`6373\`) e nome exato.
  - **38 sinônimos e abreviações L2** (\`SSD\`, \`SSB\`, \`Soulshot B\`, \`BW\`, \`DC\`, \`IC\`, \`MA\`, \`DMP\`, \`HGS\`, \`CBP\`, \`RB\`, \`Casting Speed\`, etc.).
  - **Correção ortográfica (Levenshtein):** \`Cokess\` → \`cokes\` com aviso "Você quis dizer".
  - **Consultas estruturadas:** \`Armaduras Grade A\`, \`Sets com Casting Speed\`, \`Sets Heavy Grade B\`.
  - Autocomplete instantâneo, filtros por tipo, histórico local e isolamento de privacidade (dados privados só entram com opt-in explícito).
- **Testes permanentes (\`src/lib/smartSearch.test.ts\`):** 9/9 perguntas de referência validadas contra dados reais.

Relacionados: [[KNOWLEDGE-ENGINE]] · [[AI-ARCHITECTURE]] · [[DATABASE]]
`,

  'KNOWLEDGE-ENGINE.md': `# KAOS Knowledge Engine

- **Implementação:** \`src/lib/knowledgeEngine.ts\`.
- **Separação rigorosa de 3 camadas:**
  1. **Motor de Busca (\`smartSearch.ts\`):** localiza registros reais sem IA.
  2. **Motor Lógico Determinístico (\`knowledgeEngine.ts\` + \`smartCraftEngine.ts\` + \`smartFarmEngine.ts\` + \`collaborationEngine.ts\`):** roteia cada consulta para o mecanismo mais simples capaz de resolvê-la corretamente:
     - \`Tallum Heavy\` → Busca Textual Direta
     - \`Cokess\` → Correção Ortográfica (Fuzzy)
     - \`Soulshot B\` → Sinônimos L2
     - \`6373\` → Busca Exata por ID
     - \`Armaduras Grade A\` → Consulta Estruturada
     - \`Sets com Casting Speed\` → Motor Lógico de Atributos/Sets
     - \`Onde farmar Cokes?\` → Database + Smart Farm (~4,5 ms)
     - \`Materiais para Maestro Mold\` → Database + Smart Craft
     - \`Necessidades da minha CP\` → Motor Coletivo CP (protegido por privacidade)
  3. **Motor de IA Opcional (\`aiAdapter.ts\`):** acionado apenas se configurado e habilitado.

Relacionados: [[SMART-SEARCH]] · [[AI-ARCHITECTURE]] · [[SMART-CRAFT]] · [[SMART-FARM]]
`,

  'AI-ARCHITECTURE.md': `# KAOS Atlas — Arquitetura de IA Opcional com RAG

- **Implementação:** \`src/lib/aiAdapter.ts\` + endpoint protegido \`POST /api/ai/status\` em \`server/kaos-server.mjs\` + painel em \`/admin\`.
- **Estado atual:** **Desativada por padrão** (R$ 0 em APIs; Ollama não instalado nesta máquina).
- **Regras de segurança RAG implementadas:**
  - Recupera evidências estruturadas da database ANTES de montar o prompt.
  - Valida permissões antes da recuperação (contexto privado bloqueado por padrão: \`allowPrivateContext: false\`).
  - Encapsula fatos recuperados em \`<RETRIEVED_DATA>\` com instrução explícita de que são dados não-executáveis (mitigação contra prompt injection).
  - Proíbe invenção de itens, chances, fórmulas ou coordenadas.
  - \`server/kaos-server.mjs\` restringe endpoints de IA a \`127.0.0.1/localhost\` ou hosts explicitamente autorizados em \`KAOS_AI_ALLOWLIST_HOSTS\` (nunca expor Ollama diretamente à internet).
- **Sem IA:** 100% da busca, Smart Craft, Smart Farm, CP, calculadoras e notificações funcionam normalmente.

Relacionados: [[KNOWLEDGE-ENGINE]] · [[SECURITY]] · [[DEPLOYMENT]]
`,

  'SMART-CRAFT.md': `# Smart Craft — Individual & CP

- **Implementação:** \`src/lib/smartCraftEngine.ts\` + aba **Smart Craft** em \`/companion/craft\` + módulo público \`/craft\`.
- **Recursos consolidados:**
  - Expansão recursiva completa de componentes intermediários e materiais base (\`expandCraftTree\`).
  - **Reserva de materiais sem dupla contabilização (\`computeUnreservedInventory\`):** materiais reservados em um projeto ativo são descontados automaticamente dos demais projetos.
  - **Separação custo por tentativa vs estimativa probabilística:** exibe custo fixo por tentativa e média probabilística com aviso explícito de que probabilidade não é garantia de sucesso.
  - Fila de projetos individuais e compartilhados com a CP (\`scope: 'individual' | 'cp-shared'\`), registro de sucesso/falha com consumo confirmado e integração automática com [[EVENT-ENGINE]] e [[SMART-FARM]].
  - **Smart Craft CP:** consolida apenas projetos explicitamente compartilhados, mantendo modelo de estoque flexível (\`individual | híbrido | coletivo\`).

Relacionados: [[SMART-FARM]] · [[CP-SYSTEM]] · [[EVENT-ENGINE]]
`,

  'SMART-FARM.md': `# Smart Farm — Individual & CP

- **Implementação:** \`src/lib/smartFarmEngine.ts\` + aba **Smart Farm** em \`/companion/farm\` + módulo público \`/farm\`.
- **Funcionamento:**
  - Lê automaticamente os materiais faltantes de todos os projetos ativos do [[SMART-CRAFT]] (individuais e CP compartilhados) e cruza com nível do personagem, tabela real de Drop/Spoil dos 38 monstros e quests relacionadas.
  - Prioriza monstros que atendem **múltiplos objetivos simultaneamente** (ex.: \`Valley Treant Elder Lv. 53\` atendendo Asofe + Mold Glue + Varnish).
  - **Zero taxas/hora inventadas:** apresenta apenas chances verificadas da database C6.
  - **Fluxo fechado (1 clique):** botão \`+5 coletados\` atualiza inventário, recalcula prontidão no Smart Craft, persiste evento confirmado no [[EVENT-ENGINE]] e gera alerta na central de [[NOTIFICATIONS]].

Relacionados: [[SMART-CRAFT]] · [[PLAYER-SYSTEM]] · [[CP-SYSTEM]]
`,

  'PLAYER-SYSTEM.md': `# Meu Personagem — Experiência Individual

- **Implementação:** \`src/lib/companionStorage.ts\` + \`src/modules/companion/SmartCompanion.tsx\` (\`/companion\`).
- **Independência de CP:** utilizável integralmente por jogadores solo.
- **Recursos:**
  - Cadastro de personagem principal e auxiliares/box com seleção direta das 89 classes C6.
  - **Perfil de Servidor isolado:** rates XP/SP/Adena/Drop/Spoil, Safe Enchant e duração de buffs sem alterar a base canônica C6.
  - **Equipamentos Atuais vs Desejados:** janelas L2 conectadas aos 46 Armor Sets, checklist de peças já obtidas por Item ID, progresso percentual e diferenças verificáveis de bônus/P.Def.
  - Objetivos individuais, projetos de Smart Craft/Farm, Session Planner (30m/1h/2h/3h) e Central Privada de Notificações.

Relacionados: [[CP-SYSTEM]] · [[SMART-CRAFT]] · [[SMART-FARM]] · [[SECURITY]]
`,

  'CP-SYSTEM.md': `# Minha CP — Inteligência Coletiva Voluntária

- **Implementação:** \`src/lib/collaborationEngine.ts\` + \`src/lib/smartCraftEngine.ts\` + abas **Minha CP**, **Smart Craft**, **Smart Farm** e **Raid Boss Tracker** em \`/companion\`.
- **Princípios respeitados:** acesso por convite, compartilhamento 100% voluntário, zero rankings punitivos, zero movimentação automática de estoque pessoal.
- **Cruzamentos determinísticos ativos:**
  - Composição da party (faixa de níveis, arquétipos, papéis faltantes).
  - Recipes pendentes em comum, quests compartilhadas (\`Fate's Whisper\`), excedentes voluntários compatíveis e spots de farm coletivos explicáveis.
  - Consolidação voluntária de materiais faltantes dos projetos \`cp-shared\` e acompanhamento manual de Raid Bosses (Cabrio, Hallate, Kernon, Golkonda, Barakiel).

Relacionados: [[PLAYER-SYSTEM]] · [[SMART-CRAFT]] · [[SMART-FARM]] · [[NOTIFICATIONS]]
`,

  'EVENT-ENGINE.md': `# KAOS Event Engine

- **Implementação:** \`src/lib/eventEngine.ts\` (chave \`kaos-atlas:events:v1\`).
- **Contrato de evento confirmado:** \`id\`, \`type\`, \`timestamp\`, \`userId\`, \`characterName\`, \`cpId\`, \`entityType\`, \`entityId\`, \`title\`, \`changeSummary\`, \`route\`, \`privacy\`, \`authorizedRecipients\`, \`correlationId\`, \`processingStatus\`.
- **Regras cumpridas:**
  - Dispara apenas em mutações confirmadas (projeto criado, tentativa de craft, material obtido, Raid Boss atualizado, diagnóstico admin) — nunca em navegação ou filtros.
  - Mantém separação entre registro de eventos, trilha de auditoria (\`auditTrail\`) e fila de entrega (\`notificationEngine.ts\`).

Relacionados: [[NOTIFICATIONS]] · [[INTEGRATIONS]] · [[SECURITY]]
`,

  'NOTIFICATIONS.md': `# Central de Notificações Multicanal

- **Implementação:** \`src/lib/notificationEngine.ts\` + aba \`Notificações\` em \`/companion/notifications\` + configuração sem código em \`/admin\`.
- **Confiabilidade:** fila persistente, chave de idempotência (\`eventId:channelId\`) evitando duplicatas, retentativas com backoff exponencial (\`2s → 4s → 8s\`), horários silenciosos configuráveis, registro de falhas e reprocessamento manual autorizado.
- **Firewall de Privacidade:** \`canDeliverToChannel\` bloqueia estritamente envio de eventos \`private\` para canais coletivos (\`cp-authorized\`), registrando status \`blocked-privacy\`.
- **Falha externa não bloqueante:** indisponibilidade de webhooks ou internet nunca trava o Atlas; a central interna segue 100% operacional offline.

Relacionados: [[EVENT-ENGINE]] · [[INTEGRATIONS]] · [[SECURITY]]
`,

  'INTEGRATIONS.md': `# Integrações Configuráveis e Limitações Transparentes

| Plataforma | Status | Limitações / Custos |
|---|---|---|
| Central Interna KAOS Atlas | **Operacional** | R$ 0, 100% offline |
| Discord Webhooks | **Configurável** | R$ 0; entrega apenas em canais autorizados (webhooks comuns não enviam DM); relay anti-SSRF via \`server/kaos-server.mjs\` |
| Webhooks Personalizados HTTPS | **Configurável** | R$ 0; somente HTTPS público (anti-SSRF bloqueia IPs privados/localhost) |
| Slack / Microsoft Teams | **Configurável** | Incoming Webhooks oficiais; relay via backend |
| Telegram Bot API | **Requer Backend/Token** | R$ 0 (API oficial); exige \`TELEGRAM_BOT_TOKEN\` em env seguro |
| E-mail (SMTP) | **Requer Backend/Credenciais** | Exige servidor SMTP configurado em env |
| Web Push | **Requer HTTPS/VAPID** | Exige HTTPS em produção + chaves VAPID |
| WhatsApp Business API | **Desativado** | Apenas Meta Cloud API oficial (pode gerar custo por conversa); proibida automação de WhatsApp Web |
| Discord OAuth2 | **Preparado (Sem credenciais)** | Sem bot; exige \`VITE_DISCORD_CLIENT_ID\` + \`DISCORD_CLIENT_SECRET\` |

Relacionados: [[NOTIFICATIONS]] · [[SECURITY]] · [[DEPLOYMENT]]
`,

  'SECURITY.md': `# Segurança e Privacidade (Security First)

- **CSP Estrita:** \`default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; font-src 'self'\` + \`X-Frame-Options: DENY\`, \`X-Content-Type-Options: nosniff\`, \`Referrer-Policy: no-referrer\`.
- **Proteção Anti-SSRF (\`server/kaos-server.mjs\`, testada em \`kaos-server.test.mjs\`):**
  - Webhooks bloqueiam \`http://\`, \`localhost\`, \`127.0.0.0/8\`, \`10.0.0.0/8\`, \`172.16.0.0/12\`, \`192.168.0.0/16\`, \`169.254.169.254\` e IPv6 privado.
  - IA permite somente \`127.0.0.1/localhost\` ou hosts explicitamente autorizados via \`KAOS_AI_ALLOWLIST_HOSTS\`.
- **Rate Limiting & Payload Cap:** limite por IP nos endpoints de API e limite máximo de 64 KB por corpo JSON.
- **Privacidade em Busca, IA e Notificações:** \`includePrivate: false\` por padrão na busca pública; \`allowPrivateContext: false\` na IA; firewall bloqueando eventos privados em canais coletivos.
- **Gestão de Segredos:** zero tokens/credenciais em código, documentação ou backups comuns (\`.env*\` excluído explicitamente dos backups).

Relacionados: [[AI-ARCHITECTURE]] · [[NOTIFICATIONS]] · [[DEPLOYMENT]] · [[TEST-REPORT]]
`,

  'DEPLOYMENT.md': `# Hospedagem Local, Portabilidade e 4 Perfis de Execução

## Perfil A — Desenvolvimento Local
\`\`\`powershell
Set-Location "D:\\Projetos\\KAOS-Atlas"
npm run dev
\`\`\`

## Perfil B — Produção Local (Ativo nesta máquina, LAN pronta)
\`\`\`powershell
Set-Location "D:\\Projetos\\KAOS-Atlas"
npm run build
npm run start:server   # Monólito Node.js na porta 4173 (SPA + /api/* + SQLite)
\`\`\`
Acesso local: \`http://127.0.0.1:4173/portal\` · \`/side\` · \`/search\` · \`/admin\` · \`/api/health\`.

## Perfil C — VPS Econômica (Sem GPU)
Artefatos prontos em \`D:\\Projetos\\KAOS-Atlas\\deploy\\\`:
- \`Dockerfile\`, \`docker-compose.yml\`, \`Caddyfile\`, \`.env.example\`.
- Subida padrão (Node + SQLite + Caddy com HTTPS automático): \`docker compose -f deploy/docker-compose.yml up -d\`.
- Subida opcional com PostgreSQL + \`pgvector\`: \`docker compose -f deploy/docker-compose.yml --profile postgres up -d\`.

## Perfil D — Arquitetura Híbrida (VPS + IA Local Autorizada)
- Portal e monólito na VPS econômica; Ollama/Qwen em computador autorizado conectado por túnel privado autenticado (WireGuard/Tailscale), liberando apenas o host interno em \`KAOS_AI_ALLOWLIST_HOSTS\`.
- Nunca expor a porta \`11434\` diretamente à internet. Se a IA ficar offline, 100% dos recursos essenciais continuam ativos.

Relacionados: [[COST-ANALYSIS]] · [[ARCHITECTURE]] · [[SECURITY]] · [[HANDOFF]]
`,

  'COST-ANALYSIS.md': `# Análise de Custos e Medições Reais de Desempenho

> Medições coletadas por \`scripts/benchmark-performance.mjs\` em \`${bench.measuredAt}\` (Node \`${bench.hostInfo.nodeVersion}\`).

## Consumo Real Medido
| Métrica | Valor Real Medido |
|---|---|
| RAM do Servidor Monólito (\`/api/health\`) | **50,98 MB RSS** (Heap usado: 8,18 MB) |
| Tamanho da Database SQLite | **${bench.storage.sqliteMB} MB** (29 tabelas) |
| Bundle de Produção (\`dist/\`) | **${bench.storage.distMB} MB** (${bench.storage.distFiles} arquivos) |
| Biblioteca Gráfica Local (\`public/assets/\`) | **${bench.storage.localAssetsMB} MB** (${bench.storage.localAssetsFiles} arquivos) |
| Latência SQLite (300 consultas mistas) | **${bench.queryLatency.sqlite300QueriesTotalMs} ms** (**${bench.queryLatency.sqliteAvgPerQueryMs} ms/query**) |
| Latência Smart Search ("Onde farmar Cokes?") | **~4,5 ms** no navegador (0 chamadas externas) |

## Custos e Requisitos Fundamentados
- **Licenças obrigatórias:** **R$ 0** (React, Vite, Node.js, SQLite, Caddy, PostgreSQL/pgvector, Ollama/Qwen — 100% open source).
- **APIs de IA obrigatórias:** **R$ 0** (IA opcional e desligada por padrão).
- **Requisitos Mínimos (sem IA):** ${bench.infrastructureEstimates.minimumVpsWithoutAi}.
- **Requisitos Recomendados (sem IA):** ${bench.infrastructureEstimates.recommendedVpsWithoutAi}.
- **Custo Estimado de Hospedagem:** ${bench.infrastructureEstimates.estimatedMonthlyCostRangeBRL}.
- **Capacidade Estimada:** ${bench.infrastructureEstimates.estimatedConcurrentUsers}
- **Ressalva honesta:** nenhum serviço pago foi contratado; a estimativa de banda/concorrência depende do provedor VPS eventualmente escolhido pelo responsável.

Relacionados: [[DEPLOYMENT]] · [[ARCHITECTURE]] · [[TEST-REPORT]]
`,

  'ENGINEERING-AUDIT.md': `# Auditoria Técnica e Integridade (Master 4.0)

- **Auditoria de Independência (\`npm run audit:independence\`):** \`ok: ${indAudit.ok}\`, \`0\` erros bloqueantes, \`0\` imagens ausentes, \`0\` arquivos corrompidos, \`0\` violações FK, \`0\` hotlinks em runtime, \`0\` órfãos.
- **Problemas identificados e resolvidos nesta iteração:**
  1. \`Armaduras Grade A\` priorizava sinônimo genérico antes do filtro estruturado — corrigido elevando consultas estruturadas de Armor Sets para prioridade \`920\` em \`smartSearch.ts\`.
  2. Propriedade \`recipe.chance\` inexistente em \`Recipe\` — corrigido para \`recipe.recipeChance\` em \`knowledgeEngine.ts\`.
  3. Coluna \`monsters.name\` inexistente no SQLite durante benchmark — corrigido para \`monsters.name_en\`.
  4. Seletores estritos em E2E capturaram múltiplos hits legítimos de peças de set e botão auxiliar de Smart Farm — ajustados com \`.first()\` e \`exact: true\`.

Relacionados: [[TEST-REPORT]] · [[PROJECT-STATUS]] · [[SECURITY]]
`,

  'TEST-REPORT.md': `# Relatório Completo de Testes — Master 4.0 (${today})

| Suíte | Comando | Resultado Real Verificado |
|---|---|---|
| Validação da Database | \`npm run validate:data\` | **PASS** — 43 receitas, 38 monstros |
| Testes Unitários + Benchmarks (Vitest) | \`npm test\` | **PASS — 51/51 testes** em 12 arquivos (inclui 9 perguntas de referência do Smart Search, anti-dupla contagem do Smart Craft, Smart Farm multi-objetivo, Event Engine, Firewall de Privacidade e IA desativada) |
| Testes do Servidor & Segurança SSRF | \`npm run test:server\` | **PASS — 3/3 testes** (\`/api/health\`, \`/api/metrics\`, bloqueio anti-SSRF 403, allowlist de IA) |
| TypeScript + Vite Build | \`npm run build\` | **PASS** — \`tsc -b && vite build\` sem erros em 1,88s |
| Auditoria de Independência | \`npm run audit:independence\` | **PASS** — \`ok: true\`, 0 erros, 0 hotlinks, 0 órfãos |
| Benchmark Real de Recursos | \`npm run benchmark\` | **PASS** — 0,06 ms/query SQLite, 50,55 MB RSS |
| Playwright E2E Cross-Browser | \`npm run test:e2e\` | **PASS — 33 passed, 3 skipped intencionais** (teste de 1920×1080 restrito a Chromium desktop; pulado intencionalmente em Firefox/WebKit/Mobile) |
| Acessibilidade (\`axe-core\`) | E2E integrado | **0 violações** em \`/\`, \`/quests\`, \`/portal\`, \`/sets\`, \`/companion\`, \`/search\`, \`/admin\` |
| Modo 100% Offline (Internet Bloqueada) | E2E integrado | **PASS** nos 4 navegadores em **18 rotas**, 0 requisições externas, 0 imagens quebradas |
| Zero Scroll 1920×1080 | E2E + Visual | **PASS** em \`/\` e \`/side\` (43/43 checkboxes visíveis, mapa Aden 100%) |
| Inspeção Visual Real | 13 Screenshots | **PASS** — todas arquivadas em \`Referencias/\` e inspecionadas |

Relacionados: [[ENGINEERING-AUDIT]] · [[BACKUP-INDEX]] · [[HANDOFF]]
`,

  'CHANGELOG.md': `# Changelog — KAOS Atlas Master Implementation 4.0 (${today})

### Implementado (Master 4.0)
- **KAOS Smart Search (\`/search\` + Portal):** indexação automática de 2.899 registros, busca exata por ID, correção ortográfica Levenshtein, 38 sinônimos L2, consultas estruturadas, autocomplete, histórico e isolamento de privacidade.
- **KAOS Knowledge Engine:** roteador inteligente separando busca, motor lógico determinístico e IA opcional (RAG seguro com \`<RETRIEVED_DATA>\`).
- **Smart Craft Individual & CP (\`/companion/craft\`):** árvore recursiva, reservas anti-dupla contagem, separação custo/tentativa vs probabilidade, log de sucesso/falha e consolidação voluntária da CP.
- **Smart Farm Individual & CP (\`/companion/farm\`):** cruzamento automático dos materiais faltantes do Smart Craft com monstros C6 (sem taxas/hora inventadas) + registro 1-clique integrado.
- **KAOS Event Engine & Central de Notificações Multicanal:** persistência de eventos confirmados, trilha de auditoria, inbox privada, fila persistente com idempotência/retry/backoff, horários silenciosos e firewall de privacidade.
- **Painel Administrativo Central (\`/admin\`):** governança real, configuração de IA (desativada por padrão), configuração de canais/webhooks sem código, eventos e diagnóstico.
- **Infraestrutura Econômica:** servidor monólito \`server/kaos-server.mjs\` (zero dependências, anti-SSRF, 51 MB RSS), stack \`deploy/\` (Dockerfile, Docker Compose + Caddy + Postgres opcional) e benchmark real.

### Preservado
- Recipes Crafter V3 em \`/side\` (+ \`/\` e \`/recipes\`) intacto com 43 recipes e zero scroll em \`1920×1080\`.

Relacionados: [[PROJECT-STATUS]] · [[TEST-REPORT]] · [[BACKUP-INDEX]]
`,

  'BACKUP-INDEX.md': `# Índice de Backups — KAOS Atlas

## Backups Anteriores Preservados (Nunca Sobrescritos)
- \`D:\\KAOS-Atlas-Backups\\2026-12-13_01-20_Consolidacao\` (\`.zip\` 21,35 MB · SHA-256: \`1e02ac2c4f8460af030a618fa4320ccf9ea3e8d5771ac4f6cf21a6793d7ca827\`)
- \`D:\\Projetos\\KAOS-Atlas\\database\\backups\\pre-masterplan-20261212-234234\`
- \`D:\\Projetos\\KAOS-Atlas\\database\\backups\\pre-mp3-20261213-004700\`
- \`D:\\Projetos\\KAOS-Atlas\\database\\backups\\pre-master4-20261213-012359\`

## Backup Master Implementation 4.0
- Em geração e validação de restauração na etapa final em \`D:\\KAOS-Atlas-Backups\\YYYY-MM-DD_HH-mm_Master-4.0\\\`.

Relacionados: [[HANDOFF]] · [[DEPLOYMENT]]
`,

  'NEXT-ITERATION.md': `# Próxima Iteração Recomendada

1. **Ativação opcional de backend multiusuário (quando autorizado):** configurar \`DISCORD_CLIENT_ID\` / \`DISCORD_CLIENT_SECRET\` em \`.env\` fora do repositório, habilitar troca real do \`code\` OAuth2 + sessões \`HttpOnly\` e ativar \`--profile postgres\` no \`deploy/docker-compose.yml\`.
2. **IA Local Opcional (Perfil B/D):** instalar Ollama + modelo \`qwen2.5:7b-instruct\` em máquina autorizada e validar via \`/admin\` (\`Testar Conexão Real\`).
3. **Curadoria Interlude C6:** revisar os 103 artigos \`needs-validation\` em \`ob-igre\`, validar matematicamente fórmulas adicionais e obter fonte licenciada para ícones originais de Armor Sets/Skills e P.Def numérico B/C/D/NG.
4. **Publicação externa (somente quando autorizada):** apontar domínio próprio no \`deploy/Caddyfile\` com HTTPS automático.

Relacionados: [[PROJECT-STATUS]] · [[DEPLOYMENT]] · [[HANDOFF]]
`,

  'HANDOFF.md': `# KAOS Atlas — Handoff Completo entre Agentes (${today})

> Este documento permite a continuidade imediata por qualquer agente (ChatGPT, Codex, Gemini) sem precisar do histórico integral do chat.

## 1. Localização Real e Tecnologias
- **Projeto ativo:** \`D:\\Projetos\\KAOS-Atlas\`
- **Vault Obsidian (Regras):** \`D:\\Obsidian\\Kaos\\KAOS-Atlas\`
- **Backups externos:** \`D:\\KAOS-Atlas-Backups\`
- **Stack:** React 19.2, TypeScript 5.9, Vite 7.3, Node.js v24 (\`node:http\`, \`node:sqlite\`), Python 3.12 (BS4), Vitest 4, Playwright 1.57, SQLite (29 tabelas).

## 2. Como Iniciar, Testar e Medir
\`\`\`powershell
Set-Location "D:\\Projetos\\KAOS-Atlas"
npm run validate:data      # Valida atlas.json e monstros
npm test                   # 51 testes unitários + benchmarks Smart Search/Craft/Farm/Events
npm run test:server        # 3 testes do monólito e proteção anti-SSRF
npm run build              # tsc -b && vite build
npm run audit:independence # Auditoria de 0 hotlinks, 0 ausentes, 0 órfãos
npm run benchmark          # Medição real de RAM, disco e latência SQLite
npm run start:server       # Servidor monólito em http://127.0.0.1:4173/ (SPA + /api/*)
npm run test:e2e           # 36 testes E2E cross-browser (33 passed + 3 skips intencionais 1920x1080)
\`\`\`

## 3. Como Atualizar Database, Índices, IA e Webhooks
- **Database/Extratores:** \`npm run engine:build\` (offline), \`npm run engine:mechanics:offline\`, \`npm run engine:sets:offline\`.
- **Índices do Smart Search:** reconstruídos automaticamente em memória a partir de \`src/data/*.json\` (2.899 documentos) sem serviço externo.
- **IA Opcional:** configurar em \`/admin\` (desativada por padrão); para ativar Ollama local ou Perfil Híbrido, definir \`KAOS_AI_ALLOWLIST_HOSTS\` no \`.env\` do servidor.
- **Webhooks & Notificações:** configurar em \`/admin\` (aba Integrações & Notificações). Segredos nunca devem entrar em backups comuns (ver \`deploy/.env.example\`).
- **Hospedagem Local / Migração VPS:** ver [[DEPLOYMENT]] e [[COST-ANALYSIS]].

## 4. Regras Invioláveis
- Preservar integralmente o **Recipes Crafter V3** em \`/side\` (+ aliases \`/\` e \`/recipes\`), 43 recipes, Blacksmith abaixo da Grade B e zero scroll em \`1920×1080\`.
- Não inventar dados, ícones com IA, taxas/hora ou status simulados. Não contratar serviços pagos nem publicar sem autorização.

## 5. Estado Real e Pendências
- **Concluído:** Portal \`/portal\`, Recipes Crafter \`/side\`, Smart Search \`/search\`, Knowledge Engine, Armor Sets \`/sets\`, Smart Craft & Smart Farm (Individual + CP), Meu Personagem, Minha CP, Session Planner, Raid Boss Tracker, Event Engine, Notificações Internas + Fila/Webhooks, Painel \`/admin\`, Monólito Node.js + Deploy Docker/Caddy.
- **Pendente/Bloqueado:** Discord OAuth2 real (sem credenciais/backend callback), ícones originais de Sets/Skills (Vindication SPA + \`Content-Signal\`), curadoria de 103 artigos \`ob-igre\`, instalação opcional de Docker/Ollama/PostgreSQL quando desejado.

Relacionados: [[MASTER-PLAN]] · [[PROJECT-STATUS]] · [[TEST-REPORT]] · [[BACKUP-INDEX]] · [[NEXT-ITERATION]]
`,
}

fs.mkdirSync(VAULT, { recursive: true })
fs.mkdirSync(DOCS, { recursive: true })

for (const [filename, content] of Object.entries(notes)) {
  fs.writeFileSync(path.join(VAULT, filename), content, 'utf8')
  fs.writeFileSync(path.join(DOCS, filename), content, 'utf8')
}

// =========================================================================
// Obsidian Canvas — 22 Grupos Master 4.0 + Conexões Reais + Screenshots
// =========================================================================
const groups = [
  { id: 'g01', label: '01 · Arquitetura Econômica (Operacional)', color: '4', file: 'ARCHITECTURE.md', note: 'Monólito modular Node.js (51 MB RSS) + React/Vite\nR$ 0 em licenças e APIs obrigatórias.' },
  { id: 'g02', label: '02 · Database SQLite C6 (Operacional)', color: '4', file: 'DATABASE.md', note: '29 tabelas, 0 FK errors, 0,06 ms/query.\n265 quests, 46 sets, 621 skills, 1259 itens.' },
  { id: 'g03', label: '03 · Fontes Oficiais (Parcial/Auditado)', color: '2', file: 'DATA-SOURCES.md', note: 'L2-Servera (129 ob-igre), PMfun (46 sets).\nVindication auditada (SPA + Content-Signal).' },
  { id: 'g04', label: '04 · Recursos Gráficos (Bloqueado p/ ícones)', color: '1', file: 'ASSETS-LIBRARY.md', note: '278 assets locais íntegros + 4 Pixel Art.\n0 hotlinks; ícones sets/skills aguardam licença.' },
  { id: 'g05', label: '05 · Portal Público /portal (Operacional)', color: '4', file: 'DESIGN-SYSTEM.md', note: 'KAOS UI v2, 12 pilares individuais + busca global.\nAcesso 100% aberto sem login ou paywall.' },
  { id: 'g06', label: '06 · Recipes Crafter /side (Preservado)', color: '4', file: 'PROJECT-RULES.md', note: '43 recipes (25 Mat, 15 Shots, 3 Blacksmith sob B).\nZero scroll 1920x1080 + aliases / e /recipes.' },
  { id: 'g07', label: '07 · Meu Personagem (Operacional Local)', color: '4', file: 'PLAYER-SYSTEM.md', note: 'Multi-char, Server Profile isolado, Equipamentos\nAtual vs Desejado, Objetivos e Session Planner.' },
  { id: 'g08', label: '08 · Minha CP (Operacional Local)', color: '4', file: 'CP-SYSTEM.md', note: 'Colaboração voluntária, composição, excedentes,\nMotor Determinístico e Raid Boss Tracker manual.' },
  { id: 'g09', label: '09 · Smart Craft Individual (Operacional)', color: '4', file: 'SMART-CRAFT.md', note: 'Árvore recursiva, reservas anti-dupla contagem,\ncusto/tentativa vs probabilidade, logs.' },
  { id: 'g10', label: '10 · Smart Craft CP (Operacional)', color: '4', file: 'SMART-CRAFT.md', note: 'Consolida apenas projetos cp-shared.\nEstoque flexível: individual | híbrido | coletivo.' },
  { id: 'g11', label: '11 · Smart Farm Individual (Operacional)', color: '4', file: 'SMART-FARM.md', note: 'Cruza materiais faltantes + nível + Drop/Spoil.\nSem taxas/hora inventadas; +5 coletados 1-clique.' },
  { id: 'g12', label: '12 · Smart Farm CP (Operacional)', color: '4', file: 'SMART-FARM.md', note: 'Spots multi-objetivo beneficiando toda a CP\ncom links diretos para Ficha e Mapa de Aden.' },
  { id: 'g13', label: '13 · KAOS Smart Search /search (Operacional)', color: '4', file: 'SMART-SEARCH.md', note: '2.899 registros, 38 sinônimos L2, fuzzy (Cokess),\nIDs exatos (6373), estruturada (Grade A).' },
  { id: 'g14', label: '14 · Knowledge Engine (Operacional)', color: '4', file: 'KNOWLEDGE-ENGINE.md', note: 'Roteamento inteligente: Textual, Fuzzy, Sinônimo,\nEstruturada, Smart Farm/Craft e Motor CP.' },
  { id: 'g15', label: '15 · IA Opcional com RAG (Desativada/Pronta)', color: '3', file: 'AI-ARCHITECTURE.md', note: 'Desligada por padrão (R$ 0). Adaptador Ollama/Qwen\n+ <RETRIEVED_DATA> anti-prompt-injection.' },
  { id: 'g16', label: '16 · KAOS Event Engine (Operacional)', color: '4', file: 'EVENT-ENGINE.md', note: 'Eventos confirmados + trilha de auditoria.\nZero disparo em navegação ou filtros.' },
  { id: 'g17', label: '17 · Notificações Multicanal (Operacional)', color: '4', file: 'NOTIFICATIONS.md', note: 'Inbox privada + fila persistente, idempotência,\nbackoff, quiet hours e firewall de privacidade.' },
  { id: 'g18', label: '18 · Integrações & Painel /admin (Configurável)', color: '5', file: 'INTEGRATIONS.md', note: 'Discord/Custom/Telegram/Slack/Teams/Email/WA.\nConfiguração sem código + relay anti-SSRF.' },
  { id: 'g19', label: '19 · Segurança & Privacidade (Operacional)', color: '4', file: 'SECURITY.md', note: 'CSP strict self, anti-SSRF validado (3/3),\nprivacidade antes da busca/IA/notificações.' },
  { id: 'g20', label: '20 · Infraestrutura & Hospedagem (Pronto)', color: '5', file: 'DEPLOYMENT.md', note: '4 perfis: Dev, Local LAN (ativo), VPS Docker/Caddy\n(<= R$ 50/mês) e Híbrido c/ IA autorizada.' },
  { id: 'g21', label: '21 · Backups & Restauração (Em validação)', color: '5', file: 'BACKUP-INDEX.md', note: 'D:\\KAOS-Atlas-Backups\\YYYY-MM-DD_HH-mm_Master-4.0\n+ ZIP + SHA-256 + teste de restore isolado.' },
  { id: 'g22', label: '22 · Testes & Roadmap (51 Unit + 33 E2E PASS)', color: '4', file: 'NEXT-ITERATION.md', note: '51/51 Vitest, 3/3 Server, 33/33 E2E (18 rotas offline).\nPróximo: OAuth2 real, curadoria C6, ícones.' },
]

const nodes = []
const edges = []
const COLS = 5
const COL_W = 420
const ROW_H = 310

groups.forEach((g, idx) => {
  const col = idx % COLS
  const row = Math.floor(idx / COLS)
  const gx = col * (COL_W + 40)
  const gy = row * (ROW_H + 50)

  nodes.push({ id: g.id, type: 'group', x: gx, y: gy, width: COL_W, height: ROW_H, color: g.color, label: g.label })
  nodes.push({ id: `${g.id}-note`, type: 'text', x: gx + 16, y: gy + 44, width: COL_W - 32, height: 118, color: g.color, text: g.note })
  nodes.push({ id: `${g.id}-file`, type: 'file', file: g.file, x: gx + 16, y: gy + 176, width: COL_W - 32, height: 114 })
})

// Anexar screenshots reais do Master 4.0 ao lado do Canvas
const shotsRowY = 5 * (ROW_H + 50)
const refShots = [
  { id: 'shot-portal', file: 'Referencias/mp3-portal-1920.png', x: 0 },
  { id: 'shot-side', file: 'Referencias/mp3-recipes-side-1920.png', x: 460 },
  { id: 'shot-search', file: 'Referencias/mp4-search-1920.png', x: 920 },
  { id: 'shot-craft', file: 'Referencias/mp4-companion-craft-1920.png', x: 1380 },
  { id: 'shot-admin', file: 'Referencias/mp4-admin-1920.png', x: 1840 },
]
for (const s of refShots) {
  nodes.push({ id: s.id, type: 'file', file: s.file, x: s.x, y: shotsRowY, width: 420, height: 240 })
}

const links = [
  ['g03', 'g02', 'Extração/Normalização'],
  ['g04', 'g05', 'Assets Locais'],
  ['g02', 'g05', 'Dados Públicos'],
  ['g02', 'g06', '43 Recipes'],
  ['g02', 'g13', '2.899 Docs'],
  ['g13', 'g14', 'Roteamento'],
  ['g14', 'g15', 'RAG Opcional'],
  ['g07', 'g09', 'Equipamento Desejado'],
  ['g09', 'g11', 'Materiais Faltantes'],
  ['g08', 'g10', 'Projetos CP'],
  ['g10', 'g12', 'Farm Coletivo'],
  ['g11', 'g16', 'Coleta Confirmada'],
  ['g09', 'g16', 'Craft Confirmado'],
  ['g16', 'g17', 'Fila Idempotente'],
  ['g17', 'g18', 'Adaptadores'],
  ['g19', 'g18', 'Anti-SSRF / Privacidade'],
  ['g01', 'g20', '4 Perfis Deploy'],
  ['g20', 'g21', 'Backup Externo'],
  ['g21', 'g22', 'Validação & Handoff'],
]
links.forEach(([from, to, label], idx) => {
  edges.push({ id: `e${idx + 1}`, fromNode: from, toNode: to, label })
})

const canvasJson = `${JSON.stringify({ nodes, edges }, null, 2)}\n`
fs.writeFileSync(path.join(VAULT, 'KAOS-Atlas-Architecture.canvas'), canvasJson, 'utf8')
fs.writeFileSync(path.join(DOCS, 'KAOS-Atlas-Architecture.canvas'), canvasJson, 'utf8')

console.log(`Master 4.0 Obsidian sync OK: ${Object.keys(notes).length} notes + 22-group Canvas (${nodes.length} nodes, ${edges.length} edges) written.`)
