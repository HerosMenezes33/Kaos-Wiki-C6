# Hospedagem Local, Portabilidade e 4 Perfis de Execução

## Perfil A — Desenvolvimento Local
```powershell
Set-Location "D:\Projetos\KAOS-Atlas"
npm run dev
```

## Perfil B — Produção Local (Ativo nesta máquina, LAN pronta)
```powershell
Set-Location "D:\Projetos\KAOS-Atlas"
npm run build
npm run start:server   # Monólito Node.js na porta 4173 (SPA + /api/* + SQLite)
```
Acesso local: `http://127.0.0.1:4173/portal` · `/side` · `/search` · `/admin` · `/api/health`.

## Perfil C — VPS Econômica (Sem GPU)
Artefatos prontos em `D:\Projetos\KAOS-Atlas\deploy\`:
- `Dockerfile`, `docker-compose.yml`, `Caddyfile`, `.env.example`.
- Subida padrão (Node + SQLite + Caddy com HTTPS automático): `docker compose -f deploy/docker-compose.yml up -d`.
- Subida opcional com PostgreSQL + `pgvector`: `docker compose -f deploy/docker-compose.yml --profile postgres up -d`.

## Perfil D — Arquitetura Híbrida (VPS + IA Local Autorizada)
- Portal e monólito na VPS econômica; Ollama/Qwen em computador autorizado conectado por túnel privado autenticado (WireGuard/Tailscale), liberando apenas o host interno em `KAOS_AI_ALLOWLIST_HOSTS`.
- Nunca expor a porta `11434` diretamente à internet. Se a IA ficar offline, 100% dos recursos essenciais continuam ativos.

Relacionados: [[COST-ANALYSIS]] · [[ARCHITECTURE]] · [[SECURITY]] · [[HANDOFF]]
