---
name: kaos-design-intelligence
description: KAOS Design Intelligence V2 — Coordenador oficial de Design Research, Design System medieval editorial premium, Anti-AI-Slop, Motion Intelligence, qualidade de imagens/ícones/3D, acessibilidade, performance e auditoria visual automatizada para o ecossistema KAOS.
version: 2.0.0
owner: KAOS Ecosystem
canonical_path: D:\Projetos\Skills\KAOS-Design-Intelligence
---

# KAOS Design Intelligence V2

Skill canônica do ecossistema KAOS que integra pesquisa de design, sistema visual editorial medieval premium, **Motion Intelligence**, governança **Anti-AI-Slop**, qualidade de assets 2D/3D, acessibilidade (WCAG AA) e auditoria automatizada de regressão visual.

## 1. Arquitetura de Capacidades (Entradas, Saídas, Regras e Testes)

| Subdomínio | Entradas | Saídas | Dependências / Skills Integradas | Validação |
|---|---|---|---|---|
| **Design Research & References** | URLs de referência, `DESIGN.md`, capturas locais (`L2Servera`, `L2Tools`) | `references/DESIGN-REFERENCES-CATALOG.md`, tokens aprovados | `voltagent-awesome-design-md`, `heygen-hyperframes` (`style-sampling`) | `tests/validate-skill.mjs` |
| **Design System & Visual Identity** | Tokens CSS (`src/site-chrome.css`), temas Dark/Light, Grade C6 | Padrões documentados, componentes compartilhados | `meodai-color-expert`, `pbakaus-impeccable`, `meta-astryx` | Auditoria de contraste + tokens |
| **Anti-AI-Slop & Taste Governance** | JSX/TSX, CSS, capturas Playwright | Relatório de violações (dashboards genéricos, neon excessivo, caixas repetitivas) | `heydamir-unslop`, `leonxlnx-taste-skill`, `emilkowalski-skills` | `scripts/design-intelligence-cli.mjs --audit` |
| **Motion Intelligence & Microinterações** | Interações de botões, abas, cards, modais, ícones animados, 3D | Keyframes CSS leves, `prefers-reduced-motion`, suspensão fora de vista | `emilkowalski-skills`, `lottiefiles-motion-design-skill`, `mblode-agent-skills`, `greensock-gsap-skills` | Verificação CSS + reduced-motion |
| **Visual Asset, Icon & 3D Quality** | Inventário de assets, `KAOS-Visual-Engine`, `L2ModelViewer3D` | `ASSET-REGISTRY.json`, `3D-INVENTORY.json`, renders em lote | `KAOS-Visual-Engine`, `Three.js`, `Pillow/OpenCV` | Integridade + comparação antes/depois |
| **Design Auditor & Regressão Visual** | Rotas vivas (`:4173`), viewports `1920/1366/768/390`, 4 idiomas | Relatórios JSON/MD + matriz de aceite + screenshots | `Playwright`, `@axe-core/playwright`, `KAOS-Full-Audit` | Zero erros console/HTTP + a11y |

## 2. Direção Artística Obrigatória (KAOS Interlude C6)

- **Identidade:** medieval premium, editorial e cinematográfica; dourado institucional + Aden Navy + Royal/Sky Blue oficial KAOS; cores contextuais de Grade (`NG/D/C/B/A/S`) restritas a badges e acentos semânticos.
- **Proibições absolutas (Anti-AI-Slop):** nunca imitar Apple/Nothing; eliminar aparência genérica de dashboard, caixas repetitivas vazias, bordas excessivas, ícones minúsculos, textos truncados, neon exagerado, dados inventados ou assets de outras crônicas.
- **Idiomas e Temas:** 100% compatível com `pt-BR`, `en-US`, `ru-RU`, `es-ES` e modos Dark/Light.

## 3. Comando Executável de Auditoria e Certificação

```bash
# Auditar um diretório ou arquivo do KAOS Wiki (Anti-AI-Slop + Tokens + Motion + A11y)
node D:\Projetos\Skills\KAOS-Design-Intelligence\scripts\design-intelligence-cli.mjs --target D:\Projetos\KAOS-Atlas\src

# Validar e certificar a instalação e carregamento real desta skill
node D:\Projetos\Skills\KAOS-Design-Intelligence\tests\validate-skill.mjs
```

## 4. Regras Permanentes de Componentização, Quests, Raças & Atributos (ADR-042)

- **Regra Permanente de Componentização:** Sempre reutilizar os componentes compartilhados do Design System em `src/components/visual/` — nunca criar versões independentes de um mesmo padrão visual.
- **`QuestIcon` (`src/components/visual/QuestIcon.tsx`):**
  - Classificação oficial pela natureza da quest (nunca pela recompensa): **Pergaminho de Quest** (`/assets/quests/quest-scroll.png`) para Quests de Classe, Subclass, Raid Bosses, Grand Bosses e Noblesse; **Pergaminho de Contrato** (`/assets/quests/contract-scroll.png`) para todas as demais quests.
  - Ícones temáticos medievais padronizados (sem emojis): **Objetivos** (`/assets/quests/section-objectives.png` — bússola medieval), **Diálogos** (`/assets/quests/section-dialogs.png` — pergaminho, pena e balões) e **Recompensas** (`/assets/quests/section-rewards.png` — bolsa medieval de moedas).
  - Páginas individuais de quests seguem obrigatoriamente a ordem lógica de 7 seções (`1. Informações Gerais` com fundo regional + busca/filtro translúcido e navegação fixa integrada → `2. Requisitos` → `3. Objetivos` → `4. Etapas e Progresso` → `5. Diálogos com NPCs` → `6. Recompensas` → `7. Localização e Mapas` ao final da página, preservando a localização resumida na listagem).
- **`RaceIcon` & `RaceBadgeList` (`src/components/visual/RaceIcon.tsx`):** medalhões HD das 5 raças Interlude C6 (`/assets/races/race-{human,elf,dark-elf,orc,dwarf}.png`) reutilizados globalmente em restrições de quests, classes, filtros e simuladores.
- **`AttributeIcon`, `AttributeBadge` & `RichAttributeText` (`src/components/visual/AttributeBadge.tsx`):** ícones HD Studio V2 em `/assets/attributes/statbonus_{con,dex,int,men,str,wit}.png` (originais `28×28` preservados em `originals/`) obrigatórios sempre que `CON/DEX/INT/MEN/STR/WIT` forem exibidos (Armor Sets, Armas/Armaduras, Classes, Skills, Dyes, Monstros/Bosses, Simuladores, Comparadores, Mecânicas e Artigos), preservando sinais `+`/`-`, cores semânticas e fórmulas.
- **Recursos Monetários & Progressão:** sempre usar ícones locais verificados para Adena, Ancient Adena, CRP, SP, XP e Cristais via `CurrencyValue` / `ResourceAmount`.

## 5. Integração Multi-Agente

- **Canonical Root:** `D:\Projetos\Skills\KAOS-Design-Intelligence`
- **Mirror Ativo no Projeto (Codex / Gemini / Antigravity / Orca):** `D:\Projetos\KAOS-Atlas\.agents\skills\kaos-design-intelligence\SKILL.md`
- **Inventário Oficial:** registrado em `D:\Projetos\Skills\SKILLS-INVENTORY.json` e `D:\Obsidian\Kaos\02 - Ferramentas de Desenvolvimento\Skills\`.

---

## ADR-043 — KAOS Location Backdrop System (Padrão Global Permanente)

- **Regra definitiva:** Uma única biblioteca de cenários (src/data/location-backdrop-catalog.json + src/lib/locationCatalog.ts), um único componente visual reutilizável (LocationBackdrop em src/components/visual/LocationBackdrop.tsx, reexportado por KaosVisualKit.tsx) e um único conjunto de design tokens em src/site-chrome.css (--kaos-loc-*) para toda a KAOS Wiki.
- **Acervo oficial verificado:** 37 cenários panorâmicos reais do Lineage II Interlude C6 extraídos do L2Tools (D:\KAOS-Research\L2Tools\raw\), otimizados sem distorção em public/assets/locations/c6/<id>.webp (1280x576). Proibido substituir por arte genérica, IA generativa ou outra cidade.
- **Aplicação obrigatória:**
  - Listagem de Quests (/quests): camada contínua da coluna Localização até Progresso (ariant="table-row"), com respiro vertical (inset: 4px 0 4px) e separador de 2px entre linhas.
  - Etapas de Quests (/quests/:slug): ariant="step-card" por etapa, resolvendo localidades distintas em quests multi-região.
  - Expansão global: NPCs, Monstros, Raid Bosses, Grand Bosses (EntityDetailModal, MonsterAtlas, RaidBossCenter, UnifiedEncyclopedia), Dungeons/Cidades (KaosInteractiveMap), Teleports (PlannersHub) e Smart Farm (SmartFarmVisual).
- **Localidades sem imagem verificada:** Permanecem com fundo neutro e registradas na fila oficial do Research Engine (D:\KAOS-Research\L2Tools\manifests\pending-location-scenery-queue.json).

---

## ADR-045 — KAOS Quest System V2 (4 Níveis Visuais + Elegibilidade Tipada)

- **Componente global obrigatório (`QuestTypeIcon` em `src/components/visual/QuestIcon.tsx`):** reutilizado em listagem, filtros, páginas individuais, pré-requisitos, quests relacionadas e referências cruzadas (`ItemRelationshipEngine`, `EntityDetailModal`, `MonsterAtlas`, `RecipeDetailModal`).
- **4 classificações visuais (prioridade estrita `1 > 2 > 3 > 4`):**
  1. **Quests de Transferência de Classe (`class_transfer`):** `/assets/quests/quest-scroll.png?v=ref3` (72 quests: 1ª/2ª/3ª profissão C6).
  2. **Quests Especiais (`special`):** `/assets/l2-icons/etc_royal_membership_i00.png` com borda dourada discreta `.is-special` (32 quests: Subclass, Noblesse, acesso a Grand/Raid Bosses, Soul Crystal `#350` e cadeia épica).
  3. **Quests de Materiais (`material`):** `/assets/items/etc_lump_white_i00.png` (30 quests cujo propósito principal é craft/materiais/recipes; ícones individuais de itens preservados na coluna Recompensas).
  4. **Quests Normais (`normal`):** `/assets/quests/contract-scroll.png?v=ref3` (207 quests).
- **Legenda superior interativa (4 idiomas PT/EN/ES/RU):** funciona como filtro clicável independente dos 10 cards de categoria detalhada, preservando `LocationBackdrop` (ADR-043) e estado vazio limpo sem scrollbar.
- **Elegibilidade tipada (`parseRaceEligibility` / `matchesRaceFilter`):** distingue explicitamente `universal`, `specific` e `unknown` para raça e classe; universais aparecem nos 5 filtros de raça e `unknown` nunca vaza para filtros específicos.


---

## Regra Permanente — Distinção de Ativos Visuais & Rejeição de Renderizações Técnicas (2026-12-19)

Em integração com `kaos-visual-fidelity`, toda avaliação visual no KAOS Atlas deve distinguir:
1. **Referência visual** (estudo de direção artística / screenshots originais — não usar como banner final).
2. **Renderização técnica** (modelos 3D em T-pose, poses rígidas ou viewport bruto — **proibida aprovação automática como arte promocional**).
3. **Arte promocional final** (composição cinematográfica completa, personagens em poses naturais, iluminação ambiental integrada, profundidade de campo e coerência estrita Interlude C6).

**Critérios de rejeição obrigatória:** T-pose ou poses rígidas, personagens repetidos entre banners, baixa resolução/borrão, screenshots brutos como arte final, fantasia medieval genérica, cartoon, crônicas posteriores ao Interlude C6 ou aplicação simples de filtros.


---

## Regra Permanente de Unificação Estrutural (Portal & Páginas Principais)

- Toda página principal do KAOS Atlas (incluindo `/portal-2`, `/encyclopedia`, `/quests`, `/sets`, `/skills`, `/special-abilities`, `/luxury`) **DEVE** reutilizar o mecanismo compartilhado `.kaos-scenic-hero` (`.kaos-scenic-hero-bg` + `.kaos-scenic-hero-fade`), `<KaosContentContainer>` e `<KaosContentSection>`.
- **Proibido** criar backgrounds `position: fixed` exclusivos ou seções soltas flutuando fora do `KaosContentContainer`, pois isso quebra a continuidade visual e interfere no stacking/aparência do `GlobalFooter`.
- Imagens temáticas de fundo podem ser exclusivas da rota, mas o mecanismo de exibição, rolagem, transparência e degradê deve ser 100% compartilhado.
