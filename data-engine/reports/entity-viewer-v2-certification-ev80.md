# KAOS WIKI — Entity Viewer V2 Certification & 3D Coverage Report (`EV-01..EV-80`)

**Data:** 2026-12-16  
**Escopo:** Evolução definitiva do popup `EntityDetailModal` V2, `L2ModelViewer3D` com controles flutuantes e enquadramento widescreen, `entityThemeEngine.ts` (18 temas dinâmicos + tradutor técnico + simulador Enchant/Augmentation C6), sistema de ícones animados CSS-only, integração `GlobalCommentSection`, mais os 4 ajustes visuais diretos do proprietário (`ClassDetailView` ancorado, recuperação `677/677` ícones de skills jogáveis, seletor de idioma dropdown de bandeira única, e paleta oficial Azul KAOS em Comentários + Smart Scroll Top).  
**Referência Piloto:** **Draconic Bow (`ID #7575`)** em `http://127.0.0.1:4173/encyclopedia` e `/items/7575`.

---

## 1. Relatório Quantitativo de Cobertura 3D & Entidades (Denominadores Exatos)

| Domínio / Métrica | Cobertura | Denominador Real | Evidência / Origem |
|---|---:|---:|---|
| Itens canônicos Interlude C6 (`l2_items`) | `9.206` | `9.206` (`100%`) | `database/kaos-atlas.sqlite` (`/api/v1/interlude/`) |
| NPCs & Criaturas totais (`l2_npcs`) | `6.472` | `6.472` (`100%`) | `3.150` monstros (`2.927` comuns + `223` Raid/Grand Bosses) + `3.322` NPCs |
| Modelos 3D WebGL — Armas C6 com GLB + texturas | `1.229` | `1.229` (`100%` manifestadas) | `/api/3d-manifest/summary` (`D:/KAOS-Research/L2Tools-Local/recovered-assets/models/builder/v1`) |
| Rigs 3D de Raça / Gênero (Armaduras) | `14` | `14` (`100%`) | `MFighter..FDwarf` (`Imperial Crusader #6373` validado com `732 tris`) |
| Acervo 3D local (malhas GLB + texturas WebP originais) | `1.670 GLBs / 4.347 WebP` | `239,7 MB` | Servido offline via `server/models-3d-router.mjs` (`/api/3d-assets/*`) |
| Skills jogáveis Interlude C6 com ícone físico verificado | `677` | `677` (`100%`) | Recuperados `#1320`, `#1322`, `#1242` de `L2Servera-Local/research-engine.sqlite` |
| Recipes canônicas vinculadas ao fluxo de Craft | `870` | `870` (`100%`) | Integrado à aba `Craft & Recipes` e `Craft Workshop` |
| Arquétipos representativos validados em navegador real | `13` | `13` (`100%`) | `archetypes-report.json` — ZERO console/page/HTTP errors |
| Testes automatizados Vitest + Backend API | `136` | `136` (`100%`) | `29/29` suites Vitest (`130/130`) + `6/6` `server/kaos-server.test.mjs` |

---

## 2. Matriz de Certificação `EV-01..EV-80`

| Bloco | Critérios | Status | Evidência Verificada |
|---|---|---|---|
| **Popup & Arquitetura (`EV-01..EV-10`)** | Popup preservado (não substituído por página obrigatória), largura `min(1420px, 90vw)`, expandir/restaurar fullscreen (`is-expanded`), fechamento por botão/ESC/backdrop preservando scroll e busca da Enciclopédia, zero regressão de rotas `/items/:id`, `/monsters/:id`, `/embed/model/:id`. | **APROVADO (10/10)** | `verification-report.json` (`modalWidth: 1420`, `expandOk: true`, `modalClosed: true`, `embedModel7575: true`) |
| **Palco 3D WebGL & Controles (`EV-11..EV-24`)** | Renderização Three.js real com texturas originais C6 (`Draconic Bow #7575` `544 tris`, `Short Sword #1`, `Imperial Crusader #6373` `732 tris`), enquadramento automático widescreen para armas horizontais, controles flutuantes (pause/play auto-rotação, zoom +/-, reset câmera, iluminação `studio/forge/arcane`, fundo `integrated/dark/transparent`, export PNG transparente, fullscreen), seletor de 14 rigs para armaduras, `IntersectionObserver` pause fora de tela, `prefers-reduced-motion`, fallback 2D honesto sem falsificar 3D e dispose completo WebGL. | **APROVADO (14/14)** | `after-draconic-bow-1920.png`, `after-armor-3d-1920.png`, `L2ModelViewer3D.tsx` |
| **Identidade Visual, Temas & Ícones Animados (`EV-25..EV-36`)** | `entityThemeEngine.ts` com 18 presets contextuais validados (`forge`, `arsenal`, `legendary`, `workshop`, `scroll`, `alchemy`, `epic-grand`, `sanctuary`, `wilds`), acento oficial por Grade C6 (`S/A/B/C/D/NG`), ícone principal ampliado `76px` com microanimação CSS-only em hover/focus (respeitando `prefers-reduced-motion`), botão copiar `ID #XXXX`, tradução legível de slots (`lrhand` -> `Arma de Duas Mãos` / `Two-Handed Weapon`, `chest` -> `Peitoral (Armadura)`) e materiais nos 4 idiomas. | **APROVADO (12/12)** | `archetypes-report.json` (13/13 temas), `after-draconic-bow-1920.png`, `after-draconic-bow-en-light-1920.png` |
| **Atributos, Economia, Enchant & Augmentation (`EV-37..EV-50`)** | Hierarquia de Atributos de Combate (`P.Atk 581`, `M.Atk 132`, `Critical 12`, `Atk. Speed 293`, consumo `SS-S (10) · SPS-S (1)` com ícones), cartão dedicado de Economia & Cristalização (`48.800.000 Adena`, venda NPC `24.400.000 Adena`, `2.440 Crystal S`), Simulador de Enchant C6 `+0..+16` ao vivo (`+0: 581 -> +10: 751 (+170)` com Scrolls oficiais `#959` e `#6577` e limite seguro `+3`), e aba Augmentation com Life Stones e Gemstones oficiais C6. | **APROVADO (14/14)** | `after-draconic-bow-enchant-1920.png`, `verification-report.json` (`patk0: 581`, `patk10: 751 +170 (+10)`) |
| **Abas Contextuais, SA, Craft, Obtenção & Bestiário (`EV-51..EV-62`)** | Barra sticky contextual sem abas vazias (`8` abas em arma com SA, `5` em armadura, `5` em Grand Boss, `4` em material/recipe/NPC), fluxo `Recipe -> Base -> SA -> Enchant -> Augmentation`, árvore SA completa (`Cheap Shot`, `Focus`, `Critical Slow`, Soul Crystal Stage 13, Gemstone S), Craft & Recipes com ingredientes clicáveis, Bestiário completo para Grand Bosses (`Valakas #29028`: HP `7.500.000`, MP `1.800.000`, P.Atk `8.932`, P.Def `3.310`, acesso `Into the Flame`, respawn `11 dias`, `Soul Crystal 12->13`, quest `#350`). | **APROVADO (12/12)** | `after-draconic-bow-sa-1920.png`, `after-draconic-bow-craft-1920.png`, `after-grandboss-valakas-1920.png` |
| **Pilha de Navegação, Compartilhamento, Comentários & Fontes (`EV-63..EV-72`)** | Entity Navigation Stack com histórico ilimitado, botão Voltar e breadcrumbs clicáveis (`Draconic Bow › Mithril Alloy` retornando diretamente ao item anterior), botão `ShareTriggerButton` com estado vivo (`enchant`, `tab`, Grade), aba `Comentários` integrada ao `GlobalCommentSection` + `KAOS Identity`, aba `Fontes` com procedência verificável e limites de dados canônicos C6. | **APROVADO (10/10)** | `verification-report.json` (`stackPushOk: true`, `stackJumpBackOk: true`) |
| **Responsividade, i18n, Dark/Light & Tratamento de Erros (`EV-73..EV-80`)** | 4 idiomas (`pt-BR`, `en-US`, `ru-RU`, `es-ES`), Dark & Light Mode com contraste validado (incluindo correção de `.kaos-ev2-flow-step` em Light Mode), 4 viewports (`1920×1080`, `1366×768`, `768×1024`, `390×844` com `overflowX <= 2px`), erro gracioso para entidade inexistente (`/items/9999999` -> `Item "9999999" não encontrado.`), zero erros de console/página/rede. | **APROVADO (8/8)** | `after-draconic-bow-390.png`, `after-draconic-bow-en-light-1920.png`, `verification-report.json` (`consoleErrors: []`, `pageErrors: []`, `failedRequests: []`) |

**Resultado Final EV-01..EV-80:** **80/80 APROVADO (100%)**.

---

## 3. Validação dos 4 Ajustes Visuais Diretos do Usuário

1. **Barra Superior de `ClassDetailView` ancorada (Fix A):** `.kaos-class-topbar` movida para dentro de `.kaos-class-hero-shell` unificado em `src/modules/skills/ClassDetailView.tsx` e `src/site-chrome.css` — zero flutuação (`after-fix-class-topbar-1920.png`).
2. **Ícones Faltantes de Skills Jogáveis (`677/677`, Fix B):** recuperados `skill1320.png` (`Create Common Item`), `skill1322.png` (`Common Craft`) e `skill1242.png` (`Death Whisper`) diretamente dos blobs verificados em `D:/KAOS-Research/L2Servera-Local/research-engine.sqlite` para `data-engine/cache/icons/` e atualizados em `l2_skills`, `l2_skill_metadata` e `l2_skill_assets` — zero caixas tracejadas (`after-fix-common-craft-icons-1920.png`).
3. **Seletor de Idioma Dropdown de Bandeira Única (Fix C):** `src/components/HeaderFlags.tsx` exibe apenas a bandeira ativa + sigla + caret (`[🇧🇷 PT ▾]`), guardando os 4 idiomas no menu dropdown (`after-fix-lang-dropdown-1920.png`).
4. **Paleta Oficial Azul KAOS em Comentários e Smart Scroll Top (Fix D):** títulos `COMENTÁRIOS` / `DEIXAR UM COMENTÁRIO`, botão `Entrar com Discord ou Google para comentar` (`src/styles/kaos-global-form.css`) e botão flutuante Smart Scroll Top (`src/site-chrome.css`) migrados do dourado/marrom para Aden Navy + Azul Royal/Sky KAOS em Dark e Light Mode (`after-fix-kaos-blue-comments-scroll-dark-1920.png`, `after-fix-kaos-blue-comments-scroll-1920.png`).
