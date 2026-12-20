---
name: kaos-production-certification
version: 2.0.0
description: >-
  Master Production Certification & Release Gate for KAOS Atlas (Lineage II Interlude C6).
  Executes full-coverage inventory, real-browser Playwright auditing across 8 viewports and
  4 languages (PT/EN/RU/ES), C6 entity/quest/image/i18n verification, OAuth/Neon/forms/security/
  accessibility/SEO/performance audits, checkpointed resume/retest, HTML dashboard, and strict
  APPROVED/BLOCKED release certification.
---

# KAOS Production Certification v2.0

Fonte única oficial de regras para auditoria integral, certificação de produção e liberação do **KAOS Atlas** (`D:\Projetos\KAOS-Atlas`).

## 1. Princípios Inegociáveis

1. **Executor único:** Gemini Antigravity (sem delegação para Codex, Claude ou OpenCode).
2. **Cobertura integral (zero amostragem silenciosa):** todo item inventariado recebe ID estável (`ROUTE-*`, `API-*`, `ENTITY-*`, `QUEST-*`, `IMG-*`, `I18N-*`, `FORM-*`, `AUTH-*`, `SEC-*`, `INFRA-*`, `PERF-*`, `A11Y-*`, `SEO-*`).
3. **Navegador real obrigatório:** validar JS, CSS, imagens (`naturalWidth > 0`), fontes, cliques, scroll, formulários, sessões, console, rede e screenshots sanitizados em local (`http://localhost:4173`), Preview e produção (`https://wiki.kaoshub.com.br`).
4. **Zero segredos expostos:** nunca gravar ou imprimir Client Secrets, `DATABASE_URL`, senhas, cookies ou tokens em código, logs, screenshots, relatórios, Git ou Obsidian.
5. **Preservação e isolamento:** nunca tocar em `kaos-bet-db`, `bet-007`, `kaoshub-redirects` (`discord.kaoshub.com.br`) ou reanexar `kaoshub.com.br`/`www.kaoshub.com.br` ao projeto Wiki.
6. **Estados oficiais de auditoria:** `PENDING`, `NOT TESTED`, `BLOCKED`, `FAIL`, `RETESTING`, `FIXED`, `PASS`. `PASS` após correção exige evidência real de reteste.
7. **Release Gate estrito (`APPROVED` ou `BLOCKED`):** nenhuma publicação ou aprovação artificial com bloqueio crítico/alto, OAuth real não verificado ou falha essencial pendente.

## 2. Comando Principal Único (Windows PowerShell)

```powershell
.\.agents\skills\kaos-production-certification\scripts\kaos-certify.ps1 -Command <ação>
```

Ações suportadas:
- `inventory` — Gera `artifacts/release-audit/MASTER-INVENTORY.json` cruzando rotas, código, bancos, APIs, assets e idiomas.
- `audit-data` — Audita 100% das entidades C6 (itens, armas, armaduras, sets, SA, recipes, monstros, bosses, NPCs, classes, skills).
- `audit-quests` — Audita 100% das 342 quests (etapas, NPCs, níveis, recompensas, coordenadas, imagens e GPS).
- `audit-i18n` — Audita 100% das traduções PT/EN/RU/ES (mojibake, chaves ausentes, placeholders, mistura).
- `audit-images` — Audita 100% dos arquivos de imagem/ícones (magic bytes, dimensões, 0-byte, duplicatas SHA-256, órfãos).
- `audit-browser` — Executa Playwright real em todas as rotas, 8 viewports (`360..3840`), 4 idiomas, interações, console/rede e screenshots sanitizados.
- `audit-a11y` — Executa auditoria WCAG 2.2 AA com `@axe-core/playwright`.
- `audit-security` — Executa scan de secrets (working tree + histórico), `npm audit`, CSP/HSTS/headers, permissões e LGPD.
- `audit-auth` — Executa bateria OAuth Google/Discord, PKCE, CSRF, cancelamento, erros e proteção de rotas.
- `audit-db` — Audita bancos SQLite (público + local) e Neon PostgreSQL (`neon-emerald-mirror`), integridade FK e backup/restore isolado.
- `audit-forms` — Audita formulários operacionais, validações e persistência.
- `audit-perf` — Executa análise de bundles, TTFB, Core Web Vitals e Lighthouse.
- `audit-seo` — Valida canonical, OG, Twitter Cards, favicon, robots.txt, sitemap.xml, hreflang, 404 e domínio oficial.
- `audit-infra` — Audita GitHub, Vercel, DNS KingHost, SSL/TLS, domínios reservados e limites de plano.
- `audit-all` — Executa a fila completa com checkpoints persistentes e gera todos os 24 entregáveis + `dashboard.html`.
- `resume` — Retoma do último checkpoint sem repetir etapas já aprovadas.
- `retest` — Reexecuta apenas cenários `FAIL`/`FIXED`/`BLOCKED` e atualiza evidências.
- `certify` — Compila `AUDIT-COVERAGE.json`, `dashboard.html`, todos os relatórios Markdown e calcula veredito `APPROVED` ou `BLOCKED`.
- `rollback` — Exibe e valida o plano de rollback seguro (sem ações destrutivas automáticas).
- `self-test` — Executa a suíte de autoteste da própria skill (`tests/skill-self-test.mjs`).

## 3. Entregáveis Obrigatórios (`artifacts/release-audit/`)

`MASTER-INVENTORY.json`, `AUDIT-COVERAGE.json`, `dashboard.html`, `BROWSER-AUDIT.md`, `FUNCTIONAL-AUDIT.md`, `VISUAL-AUDIT.md`, `IMAGE-AUDIT.md`, `DATA-AUDIT.md`, `QUEST-AUDIT.md`, `TRANSLATION-AUDIT.md`, `SECURITY-AUDIT.md`, `AUTH-AUDIT.md`, `DATABASE-AUDIT.md`, `FORMS-AUDIT.md`, `PERFORMANCE-AUDIT.md`, `ACCESSIBILITY-AUDIT.md`, `SEO-AUDIT.md`, `INFRASTRUCTURE-AUDIT.md`, `TEST-RESULTS.md`, `FIX-LOG.md`, `KNOWN-ISSUES.md`, `ROLLBACK-PLAN.md`, `RELEASE-CERTIFICATION.md` + `artifacts/oauth-migration/ANTIGRAVITY-AUTH-CERTIFICATION.md`.
