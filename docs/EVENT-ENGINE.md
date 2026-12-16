# KAOS Event Engine

- **Implementação:** `src/lib/eventEngine.ts` (chave `kaos-atlas:events:v1`).
- **Contrato de evento confirmado:** `id`, `type`, `timestamp`, `userId`, `characterName`, `cpId`, `entityType`, `entityId`, `title`, `changeSummary`, `route`, `privacy`, `authorizedRecipients`, `correlationId`, `processingStatus`.
- **Regras cumpridas:**
  - Dispara apenas em mutações confirmadas (projeto criado, tentativa de craft, material obtido, Raid Boss atualizado, diagnóstico admin) — nunca em navegação ou filtros.
  - Mantém separação entre registro de eventos, trilha de auditoria (`auditTrail`) e fila de entrega (`notificationEngine.ts`).

Relacionados: [[NOTIFICATIONS]] · [[INTEGRATIONS]] · [[SECURITY]]
