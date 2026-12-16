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

## 4. Integração Multi-Agente

- **Canonical Root:** `D:\Projetos\Skills\KAOS-Design-Intelligence`
- **Mirror Ativo no Projeto (Codex / Gemini / Antigravity / Orca):** `D:\Projetos\KAOS-Atlas\.agents\skills\kaos-design-intelligence\SKILL.md`
- **Inventário Oficial:** registrado em `D:\Projetos\Skills\SKILLS-INVENTORY.json` e `D:\Obsidian\Kaos\02 - Ferramentas de Desenvolvimento\Skills\`.
