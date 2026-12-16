# KAOS WIKI — Certificação Skills & Classes + Smart Scroll + Footer Share (`SC-01..SC-55`)

**Data:** 2026-12-16  
**Ambiente Validado:** `http://127.0.0.1:4173/skills` (build `dist/` + servidor monólito `server/kaos-server.mjs`)  
**Cobertura Canônica:** `89/89` classes Interlude C6 (`Human: 29`, `Elf: 20`, `Dark Elf: 20`, `Orc: 13`, `Dwarf: 7`), `71` renders individuais + `18` renders oficiais `512×512 RGBA` por raça (`src/data/class-portraits-c6.json`), `89/89` vínculos de transfer quests (`src/data/classRequirementsC6.ts`), `51` Armor Sets, `161` armas SA e `8` joias épicas C6.  
**Qualidade de Teste:** `npm run build` (`0` erros), Vitest `29/29` (`130/130`), Backend `6/6`, Playwright `0` console/page errors, `0` imagens quebradas (`70/70` na tela principal + `66/66` na aba Equipamentos).

| ID | Critério | Estado | Evidência objetiva |
|---|---|---|---|
| SC-01 | Cards de raças ilustrados e profissionais | **Validado** | `RaceSelectionStrip.tsx` — 6 cards horizontais cinematográficos (`100px`) com paletas medievais distintas (`after-skills-1920.png`) |
| SC-02 | Imagens integradas ao fundo dos cards | **Validado** | Renders `512×512 RGBA` das 5 raças à direita + gradiente horizontal suave e fundo `hero-skills.webp` em Todas |
| SC-03 | Seleção visual consistente | **Validado** | Contorno dourado KAOS (`#d4a85a`), iluminação sutil sem neon, check pip dourado e `aria-pressed` |
| SC-04 | Contagens reais por raça | **Validado** | Calculadas dinamicamente de `apiClasses`: `89 / 29 / 20 / 20 / 13 / 7` |
| SC-05 | Filtros funcionais | **Validado** | Playwright confirmou seleção `Elf` (`aria-pressed="true"`), retorno `Todas` e preservação da pesquisa contextual |
| SC-06 | Árvore de profissões preservada | **Validado** | `ClassTreeFourBlocks.tsx` preservada integralmente em 4 blocos simultâneos |
| SC-07 | Hierarquia de classes correta | **Validado** | `Base (Lv.1) → 1ª (Lv.20) → 2ª (Lv.40) → 3ª (Lv.76)` com ramificações Fighter e Mystic C6 |
| SC-08 | Avatares de classes integrados | **Validado** | `ClassDetailView.tsx` + `class-portraits-c6.json` (`71` individuais + `18` `race-fallback` RGBA transparentes) |
| SC-09 | Ausência de mensagens técnicas no avatar | **Validado** | `noTechnicalDisclaimer: true` no Playwright; círculo "GL" e aviso técnico removidos integralmente |
| SC-10 | Imagens originais autorizadas | **Validado** | 100% acervo local Interlude C6 (L2Servera/L2Tools), sem IA substitutiva ou outras crônicas |
| SC-11 | Seletor limitado aos níveis com aquisição de skills | **Validado** | Gladiator: `16` botões (`0` vazios, `minSkillCount=2`); Silver Ranger `16/0`; Spellhowler `18/0`; Titan `4/0`; Bounty Hunter `16/0` |
| SC-12 | Habilidades aprendidas no nível | **Validado** | Modo `Aprendidas neste nível` ativo com filtro exato por `minPlayerLevel` |
| SC-13 | Habilidades acumuladas | **Validado** | Modo `Acumuladas até este nível` testado no Playwright (`cumSkillsCount=32` no Lv.40 do Gladiator) |
| SC-14 | Cálculo correto de SP | **Validado** | Deduplicação por `(skillId, skillLevel)` sem dupla contagem de skills herdadas + contagem explícita de `Automática (0 SP)` |
| SC-15 | Ícones de habilidades maiores | **Validado** | `44×44px` nas listagens principais e `48×48px` no modal de progressão (`after-gladiator-skills-panel-1920.png`) |
| SC-16 | Progressão de habilidades preservada | **Validado** | Expansão inline em `Todas as Habilidades` + modal completo com tabela de níveis, Power, MP, SP e Cast/Reuse |
| SC-17 | Expertise contextualizada | **Validado** | `detectExpertiseGrade` exibe `<GradeBadge />` oficial (D/C/B/A/S) ao lado do ícone da Expertise (`after-gladiator-skills-panel-1920.png`) |
| SC-18 | Quests de profissão vinculadas | **Validado** | `CLASS_TRANSFER_REQUIREMENTS` + `questCatalog` ligam `89/89` classes; Gladiator exibe `3` obrigatórias + `1` anterior + `1` futura (`after-gladiator-quests-panel-1920.png`) |
| SC-19 | Marks com ícones originais | **Validado** | `<ItemIcon>` canônico para todas as 23 Marks (`#211–#233`), 18 proof items (`#401–#418`) e `Secret Book of Giants` (`#70–#100`) |
| SC-20 | NPCs e requisitos corretos | **Validado** | NPC inicial (`Kash`, `Hollint`, `Kaien`), localização (`Dwarven Village`, `Talking Island`, `Gludio`) e nível mínimo exibidos |
| SC-21 | Links para Quest Engine | **Validado** | Botões `Abrir Guia Completo →` abrem `/quests/{slug}` preservando contexto de retorno (`kaos.skills.returnClassId`) |
| SC-22 | Armor Sets com imagens | **Validado** | Peça representativa + ícones das peças carregados com `0` quebradas (`after-gladiator-equip-panel-1920.png`) |
| SC-23 | Cards de conjuntos no padrão global | **Validado** | Grid 3 colunas desktop, acento dourado Heavy / verde Light / azul Robe, bônus em verde e botões alinhados |
| SC-24 | Ícones das peças dos conjuntos | **Validado** | Faixa clicável com `<ItemIcon size={32} />` para cada peça levando à Enciclopédia |
| SC-25 | Armas compatíveis com a classe | **Validado** | Subaba `Armas Compatíveis` alimentada por `weapon-sa-c6.json` (`24` armas compatíveis no Gladiator) |
| SC-26 | Joias contextualizadas | **Validado** | Subaba `Joias Épicas` com as `8` Boss Jewelry oficiais de `boss-jewelry-c6.json` e efeitos traduzidos |
| SC-27 | Grades e Armor Mastery padronizadas | **Validado** | `<GradeBadge />` + ícones oficiais de Armor Mastery (`skill0231`/`skill0232`/`skill0233`) + filtro por Grade C6 |
| SC-28 | Recomendações fundamentadas | **Validado** | Distinção explícita entre `Compatível (Mastery C6)` e `Referência Editorial C6`, sem recomendações arbitrárias |
| SC-29 | Integração com Enciclopédia | **Validado** | Links diretos para `/items/:id`, `/sets/:slug` e `/special-abilities` |
| SC-30 | Integração com ferramentas | **Validado** | Links para Craft Workshop (`/workshop`), Smart Farm (`/farm`) e Character Simulator (`/simulator`) |
| SC-31 | Cabeçalho individual aprimorado | **Validado** | 3 áreas equilibradas (Identidade / Avatar / Perfil Estratégico) (`after-gladiator-1920.png`) |
| SC-32 | Atributos sem truncamentos indevidos | **Validado** | Grid estruturado exibindo integralmente `Lutador Melee / Dano Físico` e `45 únicas (625 evoluções)` |
| SC-33 | Perfil de desempenho fundamentado | **Validado** | `noArbitraryPercentages: true` — avaliação qualitativa (`Muito Alto`/`Alto`/`Moderado`/`Situacional`) + metodologia + distribuição canônica (`26 Ativas / 15 Passivas / 4 Toggle`) |
| SC-34 | Abas contextuais funcionais | **Validado** | Todas as 7 abas (`Habilidades por Nível`, `Todas`, `Quests`, `Atributos`, `Equipamentos`, `Evolução`, `Simulador`) operacionais |
| SC-35 | Compartilhamento de classes | **Validado** | `ShareTriggerButton` com estado vivo (`classId`, `tab`, `level`) e Smart Link `/skills?classId=...` |
| SC-36 | Compartilhamento de skills | **Validado** | `ShareTriggerButton` por nível selecionado (com `tableRows` de skills e SP) e no modal de progressão individual da skill |
| SC-37 | Discord Embed válido | **Validado** | Prévia visual ao vivo com cor de Grade e payload JSON validado pelo `ShareEmbedModal` |
| SC-38 | Integração com Webhook Studio | **Validado** | Ponte direta `Abrir no Webhook Studio →` reutilizada sem duplicação |
| SC-39 | Smart Scroll global | **Validado** | `SmartScrollTopButton.tsx` montado globalmente em `App.tsx`, referência L2Servera `.sv-button-to-top` com barra de progresso vertical |
| SC-40 | Comportamento de rolagem validado | **Validado** | Playwright: `hiddenAtTop: true`, `visibleAfterScroll: true`, `progressAfterScroll: 100`, `returnedNearTop: true` |
| SC-41 | Footer com WhatsApp | **Validado** | `footer-share-whatsapp` visível em `GlobalFooter.tsx`, link oficial contextual (`buildSocialPlatformLinks`) |
| SC-42 | Footer com Discord | **Validado** | `footer-share-discord` abre `ShareEmbedModal` diretamente na aba `discord` (`discordPreviewVisibleFromFooter: true`) |
| SC-43 | Footer com Telegram | **Validado** | `footer-share-telegram` visível, compartilhamento contextual via URL oficial Telegram |
| SC-44 | Compartilhamento contextual | **Validado** | Usa `window.location.href`, `document.title` e `entityType` inferido da rota atual (nunca fixo na home) |
| SC-45 | Qualidade visual auditada | **Validado** | `10` capturas antes/depois inspecionadas diretamente; `0` imagens quebradas; polimentos aplicados (peitoral nos sets + contraste Light Mode no botão Compartilhar) |
| SC-46 | Quatro idiomas | **Validado** | Dicionários completos em `pt-BR`, `en-US`, `ru-RU`, `es-ES` em `RaceSelectionStrip`, `ClassDetailView`, `SmartScrollTopButton` e `GlobalFooter` |
| SC-47 | Dark Mode | **Validado** | Validado visualmente em `after-skills-1920.png`, `after-gladiator-1920.png` e `after-footer-scroll-1920.png` |
| SC-48 | Light Mode | **Validado** | Validado visualmente em `after-gladiator-en-light-1920.png` + ajuste de contraste do `ShareTriggerButton` |
| SC-49 | Responsividade | **Validado** | `1920×1080` (`0px`), `1366×768` (`0px`), `768×1024` (`0px`), `390×844` (`2px`, dentro da tolerância visual) |
| SC-50 | Acessibilidade | **Validado** | `aria-pressed`, `aria-label`, `tabIndex` dinâmico no Smart Scroll, foco visível, `prefers-reduced-motion`, indicadores além de cor (`✓`) |
| SC-51 | Ausência de regressões | **Validado** | `29/29` suites Vitest (`130/130`) e `6/6` backend tests aprovados sem alterações regressivas |
| SC-52 | Build aprovado | **Validado** | `tsc -b && vite build && vite build --config vite.admin.config.ts` sem erros |
| SC-53 | Testes funcionais aprovados | **Validado** | `verify_skills_redesign.mjs` aprovado com `0` erros de console e `0` erros de página |
| SC-54 | Validação real na porta 4173 | **Validado** | Executada ao vivo contra `http://127.0.0.1:4173/skills` e `/skills?classId=...` |
| SC-55 | Documentação e evidências | **Validado** | ADR-041 / Regra #50 registrada em `AGENTS.md`, `GEMINI.md`, Obsidian Main Brain, `DESIGN-SYSTEM.md` e relatório `SC-01..SC-55` |

### Pendências honestas / limites documentados
- **18/89 classes sem render individual dedicado no acervo local** (9 classes iniciais + 9 classes sem arte própria no L2Servera): utilizam oficialmente o render transparente `512×512 RGBA` da respectiva raça, sinalizado internamente via `data-avatar-source="race-fallback"` e legenda contextual (`Representação original da raça (C6)`), preservando transparência sem gerar personagens por IA.
- **Envio real a canais externos do Discord / crawlers Open Graph externos:** continuam sujeitos a domínio público HTTPS (`KAOS_PUBLIC_ORIGIN`) e autorização explícita de webhook, nunca simulados.
