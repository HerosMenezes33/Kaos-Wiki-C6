# KAOS Data Engine

Relacionado: [[ARCHITECTURE]] · [[SOURCE-ANALYSIS]] · [[DATA-PROVENANCE]] · [[DATABASE-SCHEMA]]

## Execução

```powershell
# Sincronização incremental (com cache de 7 dias e rate-limit de 350ms)
npm run engine:sync

# Reconstrução 100% offline a partir do cache local
npm run engine:build

# Validação da base de recipes/monstros
npm run validate:data
```

## Garantias operacionais

- **Desacoplamento:** falha na fonte externa jamais derruba a aplicação web pública.
- **Respeito à fonte:** rate-limit configurável, User-Agent identificável, respeito ao `robots.txt` e somente 3 requisições paginadas (`per_page=100`) para todo o catálogo de 265 quests.
- **Propriedade intelectual:** extrai apenas metadados factuais estruturados; gera descrições e etapas originais em português brasileiro; não realiza hotlink de imagens externas.
- **Relatórios gerados automaticamente:**
  - `data-engine/reports/import-report.json`
  - `data-engine/reports/integrity-report.json`
