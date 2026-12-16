# KAOS Atlas

Portal offline de conhecimento e ferramentas para Lineage II Interlude C6.

## Rotas principais

- `/portal`: portal principal do KAOS Atlas.
- `/side`: Recipes Crafter V3 preservado.
- `/sets`: Armor Sets Atlas.
- `/companion`: Smart Companion.
- `/` e `/recipes`: aliases compatíveis do Recipes Crafter.

## Desenvolvimento

Requisitos: Node.js 22+, npm 10+ e os navegadores do Playwright.

```bash
npm ci
npm run dev
```

## Validação obrigatória

```bash
npm run validate:data
npm run engine:build
npm run audit:independence
npm test
npm run test:server
npm run build
npm run test:e2e
```

A aplicação pública funciona sem hotlinks ou dependências externas em runtime. Dados, imagens e mapas necessários ficam versionados localmente.

## Documentação

Consulte `docs/HANDOFF.md`, `docs/PROJECT-STATUS.md`, `docs/ARCHITECTURE.md`, `docs/DATA-ENGINE.md`, `docs/SECURITY.md` e `docs/DEPLOYMENT.md`.

Credenciais e arquivos `.env` reais não devem ser versionados. Use apenas os arquivos `.env.example` como referência.
