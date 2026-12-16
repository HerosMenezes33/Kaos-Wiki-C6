# KAOS Atlas — Arquitetura de IA Opcional com RAG

- **Implementação:** `src/lib/aiAdapter.ts` + endpoint protegido `POST /api/ai/status` em `server/kaos-server.mjs` + painel em `/admin`.
- **Estado atual:** **Desativada por padrão** (R$ 0 em APIs; Ollama não instalado nesta máquina).
- **Regras de segurança RAG implementadas:**
  - Recupera evidências estruturadas da database ANTES de montar o prompt.
  - Valida permissões antes da recuperação (contexto privado bloqueado por padrão: `allowPrivateContext: false`).
  - Encapsula fatos recuperados em `<RETRIEVED_DATA>` com instrução explícita de que são dados não-executáveis (mitigação contra prompt injection).
  - Proíbe invenção de itens, chances, fórmulas ou coordenadas.
  - `server/kaos-server.mjs` restringe endpoints de IA a `127.0.0.1/localhost` ou hosts explicitamente autorizados em `KAOS_AI_ALLOWLIST_HOSTS` (nunca expor Ollama diretamente à internet).
- **Sem IA:** 100% da busca, Smart Craft, Smart Farm, CP, calculadoras e notificações funcionam normalmente.

Relacionados: [[KNOWLEDGE-ENGINE]] · [[SECURITY]] · [[DEPLOYMENT]]
