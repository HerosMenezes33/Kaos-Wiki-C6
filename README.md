<p align="center">
  <a href="https://wiki.kaoshub.com.br" target="_blank" rel="noopener noreferrer">
    <img src="https://raw.githubusercontent.com/HerosMenezes33/HerosMenezes33/main/assets/cards/card-kaos-atlas-official.jpg" alt="KAOS ATLAS — Game Knowledge & Tools" width="100%" />
  </a>
</p>

<h1 align="center">KAOS Atlas · Lineage II Interlude C6</h1>
<p align="center">Enciclopédia interativa e ferramentas para <b>Lineage II Interlude C6</b> — publicada em <a href="https://wiki.kaoshub.com.br">wiki.kaoshub.com.br</a> (parte do <b>KAOS HUB · Independent Technology Lab</b>).</p>

<p align="center">
  <a><img src="https://img.shields.io/badge/Lineage_II-Interlude_C6-000000?style=for-the-badge&logo=playstation&logoColor=FFD700" alt="Lineage II Interlude C6"></a>
  <a><img src="https://img.shields.io/badge/React-19-000000?style=for-the-badge&logo=react&logoColor=FFD700" alt="React 19"></a>
  <a><img src="https://img.shields.io/badge/TypeScript-5.9-000000?style=for-the-badge&logo=typescript&logoColor=FFD700" alt="TypeScript 5.9"></a>
  <a><img src="https://img.shields.io/badge/Vite-7-000000?style=for-the-badge&logo=vite&logoColor=FFD700" alt="Vite 7"></a>
  <a><img src="https://img.shields.io/badge/SQLite-Interlude-000000?style=for-the-badge&logo=sqlite&logoColor=FFD700" alt="SQLite Interlude"></a>
  <a><img src="https://img.shields.io/badge/zero_mock_data-✔-FFD700?style=for-the-badge" alt="Zero Mock Data"></a>
  <a><img src="https://img.shields.io/badge/license-private-000000?style=for-the-badge" alt="License"></a>
</p>

---

## 🧭 Sobre o KAOS Atlas

O **KAOS Atlas** é um portal offline de conhecimento e ferramentas para **Lineage II Interlude C6**. Todos os dados, ícones, mapas e recursos são entregues junto do build — não há consultas externas em tempo de execução, nem hotlinks, nem dependências de recursos externos.

> **Identidade visual:** preto (`#000000`) + amarelo dourado (`#FFD700`), design tecnológico, minimalista e profissional. Logos, banners e ícones em `public/assets/brand/`.

---

## 🗺️ Rotas principais

| Rota | Módulo |
|------|--------|
| `/portal` | Portal principal do KAOS Atlas |
| `/side` | Recipes Crafter V3 (preservado, 100%) |
| `/sets` | Armor Sets Atlas C6 (+ Boss Jewelry) |
| `/encyclopedia` | Enciclopédia C6 unificada (itens, monstros, bosses, NPCs) |
| `/special-abilities` | Weapon Special Abilities C6 |
| `/skills` | Skill Atlas C6 (89 classes, árvore de profissões) |
| `/quests` | Quest Atlas (341 quests jogáveis C6) |
| `/craft` / `/workshop` | Craft Workshop (871 receitas C6) |
| `/map` | World Atlas / KAOS World & GPS Navigation Engine |
| `/luxury` | Luxury Shop (Giran) |
| `/simulator` | Character Simulator C6 |
| `/farm` | Smart Farm |
| `/admin` | Painel administrativo isolado (`:4174`) |

---

## 🚀 Desenvolvimento

```bash
# Instalar dependências
npm ci

# Servidor de desenvolvimento (porta 4173)
npm run dev

# Build de produção (público + admin)
npm run build
```

### Validação obrigatória (antes de qualquer entrega)
```bash
npm run validate:data      # database + pipelines de assets
npm run engine:build       # engine de dados (offline)
npm run audit:independence # independência de recursos externos
npm test                   # suíte de testes unitários
npm run test:server        # testes do servidor
npm run build              # build de produção
npm run test:e2e           # testes E2E (Playwright)
```

A aplicação pública funciona **sem hotlinks ou dependências externas em runtime**. Dados, imagens e mapas ficam versionados localmente.

---

## 📦 Estrutura do repositório

```
KAOS-Atlas/
├── src/                 # Código-fonte React + TypeScript
├── public/assets/       # Ativos locais (ícones, mapas, banners, brand)
├── public/assets/brand/ # Identidade visual KAOS (SVG, PNG, ICO, favicon)
├── server/              # Backend integrado (kaos-server, admin, identity, API)
├── data-engine/         # Extratores, validadores, pipelines de dados
├── scripts/             # Scripts de manutenção, renderização e backup
├── database/            # SQLite central (kaos-atlas.sqlite)
├── admin/               # Painel administrativo isolado
├── docs/                # Documentação técnica (ADRs, regras, specs)
├── tests/               # Testes
├── .github/workflows/   # CI (validação, testes, build, auditoria)
└── dist/ / dist-admin/  # Builds de produção
```

---

## 🛡️ Regras permanentes do projeto

- **Interlude C6 Only:** apenas conteúdo canônico de Lineage II Interlude C6; zero dados de outras crônicas.
- **Zero Mock Data:** nenhum dado fictício em produção (apenas fixtures isoladas em testes).
- **Zero hotlinks / zero recursos externos em runtime:** todos os assets são locais e versionados.
- **Recipes Crafter V3 preservado:** 43 receitas, Blacksmith abaixo da Grade B, zero-scroll `1920×1080`, `0%` diff visual.
- **Identidade visual:** preto + amarelo dourado; logos e banners em `public/assets/brand/`.
- **Backup:** registro de backups verificados com SHA-256 e teste de restauração isolada.

---

## 📚 Documentação

Consulte `docs/HANDOFF.md`, `docs/PROJECT-STATUS.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/DATA-ENGINE.md`, `docs/SECURITY.md`, `docs/DEPLOYMENT.md` e `docs/BACKUP-INDEX.md`.

---

## 🔐 Credenciais

Credenciais e arquivos `.env` reais **não** devem ser versionados. Use apenas `.env.example` como referência.

---

<p align="center">
  <b>KAOS Atlas</b> · Lineage II Interlude C6 · Base de conhecimento oficial · <a href="https://wiki.kaoshub.com.br">wiki.kaoshub.com.br</a>
</p>
