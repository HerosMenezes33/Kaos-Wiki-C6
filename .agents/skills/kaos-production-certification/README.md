# KAOS Production Certification v2.0

Skill permanente de auditoria integral, certificação de produção e release gate para `D:\Projetos\KAOS-Atlas`.

## Uso rápido (Windows PowerShell)

```powershell
# Autoteste da própria skill
.\.agents\skills\kaos-production-certification\scripts\kaos-certify.ps1 -Command self-test

# Inventário integral
.\.agents\skills\kaos-production-certification\scripts\kaos-certify.ps1 -Command inventory

# Auditoria completa + geração dos 24 relatórios e dashboard HTML
.\.agents\skills\kaos-production-certification\scripts\kaos-certify.ps1 -Command audit-all

# Retomar do último checkpoint
.\.agents\skills\kaos-production-certification\scripts\kaos-certify.ps1 -Command resume

# Retestar falhas/itens corrigidos
.\.agents\skills\kaos-production-certification\scripts\kaos-certify.ps1 -Command retest

# Gerar/recompilar certificação e dashboard
.\.agents\skills\kaos-production-certification\scripts\kaos-certify.ps1 -Command certify

# Verificar plano de rollback seguro
.\.agents\skills\kaos-production-certification\scripts\kaos-certify.ps1 -Command rollback
```

## Estrutura

- `SKILL.md` — Fonte única oficial de regras.
- `config/certification.config.json` — Ambientes, viewports, idiomas, metas e domínios.
- `workflows/master-certification.json` — Pipeline com checkpoints e fila persistente.
- `schemas/` — JSON Schemas de inventário e cobertura.
- `scripts/` — Scripts Node.js + entrypoint único `kaos-certify.ps1`.
- `tests/skill-self-test.mjs` — Validação automatizada da skill.
- `templates/` — Template de certificação.
- `checkpoints/`, `reports/`, `evidence/` — Estado de execução e evidências sanitizadas (não versionar dados sensíveis).
