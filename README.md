<p align="center">
  <a href="https://wiki.kaoshub.com.br" target="_blank" rel="noopener noreferrer">
    <img src="./assets/branding/banner.webp" alt="KAOS ATLAS — Lineage II Interlude C6" width="100%" />
  </a>
</p>

<p align="center">
  <img src="./assets/branding/header-title.svg" alt="KAOS Atlas — Interlude C6 Full-Stack Platform" width="100%" />
</p>

<p align="center">
  <a href="https://wiki.kaoshub.com.br" target="_blank" rel="noopener noreferrer">
    <img src="https://img.shields.io/badge/PRODU%C3%87%C3%83O-wiki.kaoshub.com.br-38BDF8?style=for-the-badge&logo=vercel&logoColor=38BDF8&labelColor=070B12" alt="Produção wiki.kaoshub.com.br" />
  </a>
  <img src="https://img.shields.io/badge/LINEAGE_II-INTERLUDE_C6-FEDD02?style=for-the-badge&labelColor=070B12" alt="Lineage II Interlude C6" />
  <img src="https://img.shields.io/badge/DEPLOY-VERCEL-F8FAFC?style=for-the-badge&logo=vercel&logoColor=F8FAFC&labelColor=070B12" alt="Vercel" />
  <img src="https://img.shields.io/badge/DATABASE-NEON_%2B_SQLITE-34D399?style=for-the-badge&logo=postgresql&logoColor=34D399&labelColor=070B12" alt="Neon PostgreSQL + SQLite" />
  <img src="https://img.shields.io/badge/AUTH-GOOGLE_%26_DISCORD-A78BFA?style=for-the-badge&logo=google&logoColor=A78BFA&labelColor=070B12" alt="Google & Discord OAuth" />
  <img src="https://img.shields.io/badge/ZERO_MOCK_DATA-CERTIFICADO-10B981?style=for-the-badge&labelColor=070B12" alt="Zero Mock Data" />
</p>

<p align="center">
  <img src="./assets/branding/divider.svg" alt="KAOS Atlas Divider" width="100%" />
</p>

## Visão Institucional

O **KAOS Atlas** é a enciclopédia interativa e suíte de ferramentas oficiais de **Lineage II Interlude C6** do **KAOS HUB — Independent Technology Lab**, publicada em **[wiki.kaoshub.com.br](https://wiki.kaoshub.com.br)**.

Reúne **342 quests jogáveis conciliadas**, **871 receitas de craft**, **89 classes e árvore de skills**, **Armor Sets + Boss Jewelry**, **Weapon Special Abilities**, **World Atlas GPS**, **Character Simulator**, **Smart Farm**, **Conhecimento de Aden** e o **Player Hub 2.0** autenticado com persistência real em **Neon PostgreSQL**.

- **Estágio atual:** Produção ativa e certificada (`14/14` rotas `0` violações Axe WCAG 2.1 AA, `153` testes Vitest, `34` E2E Playwright).
- **Regra Interlude C6 Only & Zero Mock Data:** 100% catálogo canônico C6, zero hotlinks externos em runtime e zero dados fictícios.

<p align="center">
  <img src="./assets/branding/divider.svg" alt="Infraestrutura Vercel e Neon" width="100%" />
</p>

## Infraestrutura & Integrações — Vercel + Neon

<table>
  <tr>
    <td width="50%" valign="top">
      <p align="center">
        <img src="https://img.shields.io/badge/VERCEL-PRODUCTION_CDN_%26_API-F8FAFC?style=for-the-badge&logo=vercel&logoColor=F8FAFC&labelColor=070B12" alt="Vercel" />
      </p>
      <ul>
        <li><strong>Aplicação pública:</strong> <a href="https://wiki.kaoshub.com.br">https://wiki.kaoshub.com.br</a></li>
        <li><strong>Frontend:</strong> SPA React 19 + TypeScript 5.9 + Vite 7 com assets 4K WebP locais e zero hotlinks</li>
        <li><strong>Observabilidade:</strong> Vercel Analytics &amp; Speed Insights + API Serverless integrada</li>
        <li><strong>Isolamento Admin:</strong> KAOS Admin Control Center isolado em porta dedicada (<code>:4174</code>), nunca exposto no domínio público</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <p align="center">
        <img src="https://img.shields.io/badge/NEON-POSTGRESQL_%2B_OAUTH-34D399?style=for-the-badge&logo=postgresql&logoColor=34D399&labelColor=070B12" alt="Neon PostgreSQL" />
      </p>
      <ul>
        <li><strong>Persistência cloud:</strong> Neon PostgreSQL serverless (<code>@neondatabase/serverless</code>) para Player Hub 2.0, Clãs, CPs, Feed e Contribuições</li>
        <li><strong>Autenticação real:</strong> Google OAuth 2.0 e Discord OAuth 2.0 com sessões persistentes e hierarquia validada no backend</li>
        <li><strong>Catálogo canônico:</strong> SQLite local reconciliado (<code>database/kaos-atlas.sqlite</code>) alimentado pela KAOS Research Engine</li>
      </ul>
    </td>
  </tr>
</table>

<p align="center">
  <img src="./assets/documentation/architecture.svg" alt="KAOS Atlas Architecture Diagram" width="100%" />
</p>

<p align="center">
  <img src="./assets/branding/divider.svg" alt="Tecnologias" width="100%" />
</p>

## Tecnologias Utilizadas

<p align="center">
  <img src="https://img.shields.io/badge/React_19-070B12?style=for-the-badge&logo=react&logoColor=38BDF8" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript_5.9-070B12?style=for-the-badge&logo=typescript&logoColor=38BDF8" alt="TypeScript 5.9" />
  <img src="https://img.shields.io/badge/Vite_7-070B12?style=for-the-badge&logo=vite&logoColor=FEDD02" alt="Vite 7" />
  <img src="https://img.shields.io/badge/Node.js_22-070B12?style=for-the-badge&logo=nodedotjs&logoColor=10B981" alt="Node.js 22" />
  <img src="https://img.shields.io/badge/Vercel-070B12?style=for-the-badge&logo=vercel&logoColor=F8FAFC" alt="Vercel" />
  <img src="https://img.shields.io/badge/Neon_PostgreSQL-070B12?style=for-the-badge&logo=postgresql&logoColor=34D399" alt="Neon PostgreSQL" />
  <img src="https://img.shields.io/badge/SQLite-070B12?style=for-the-badge&logo=sqlite&logoColor=38BDF8" alt="SQLite" />
  <img src="https://img.shields.io/badge/Three.js-070B12?style=for-the-badge&logo=threedotjs&logoColor=F8FAFC" alt="Three.js" />
  <img src="https://img.shields.io/badge/Playwright-070B12?style=for-the-badge&logo=playwright&logoColor=10B981" alt="Playwright" />
  <img src="https://img.shields.io/badge/Vitest-070B12?style=for-the-badge&logo=vitest&logoColor=FEDD02" alt="Vitest" />
  <img src="https://img.shields.io/badge/GitHub_Actions-070B12?style=for-the-badge&logo=githubactions&logoColor=38BDF8" alt="GitHub Actions" />
  <img src="https://img.shields.io/badge/Obsidian-070B12?style=for-the-badge&logo=obsidian&logoColor=A78BFA" alt="Obsidian" />
</p>

## Principais Módulos

| Rota | Módulo |
|---|---|
| `/` | Portal V2 — Central do Jogador, Jornada do Aventureiro, Conhecimento de Aden e Feed oficial |
| `/skills` | Classes & Skills Atlas C6 (89 classes, 5 raças e árvore completa de profissões) |
| `/quests` | Quest Atlas C6 (342 quests jogáveis com etapas, NPCs e recompensas) |
| `/sets` | Armor Sets C6 & Boss Jewelry |
| `/special-abilities` | Weapon Special Abilities & Soul Crystals C6 |
| `/encyclopedia` | Enciclopédia unificada (itens, monstros, Raid/Grand Bosses e NPCs) |
| `/craft` · `/side` | Craft Workshop (871 receitas C6) e Recipes Crafter V3 |
| `/map` | World Atlas & KAOS GPS Navigation Engine |
| `/seven-signs` · `/olympiad` · `/clan-hall` · `/mechanics` | Subpáginas editoriais de Conhecimento de Aden |
| `/hub` | Player Hub 2.0 autenticado (personagens, inventário, projetos de craft, clãs e CPs no Neon) |

## Desenvolvimento & Validação

```bash
npm ci
npm run dev
npm test && npm run test:server && npm run build && npm run test:e2e
```

Credenciais e variáveis `.env` reais nunca são versionadas — utilize apenas `.env.example` como referência.

<p align="center">
  <sub><strong>KAOS Atlas</strong> · Lineage II Interlude C6 · <a href="https://wiki.kaoshub.com.br">wiki.kaoshub.com.br</a> · <a href="https://kaoshub.com.br">KAOS HUB</a></sub>
</p>
