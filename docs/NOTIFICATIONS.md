# Central de Notificações Multicanal

- **Implementação:** `src/lib/notificationEngine.ts` + aba `Notificações` em `/companion/notifications` + configuração sem código em `/admin`.
- **Confiabilidade:** fila persistente, chave de idempotência (`eventId:channelId`) evitando duplicatas, retentativas com backoff exponencial (`2s → 4s → 8s`), horários silenciosos configuráveis, registro de falhas e reprocessamento manual autorizado.
- **Firewall de Privacidade:** `canDeliverToChannel` bloqueia estritamente envio de eventos `private` para canais coletivos (`cp-authorized`), registrando status `blocked-privacy`.
- **Falha externa não bloqueante:** indisponibilidade de webhooks ou internet nunca trava o Atlas; a central interna segue 100% operacional offline.

Relacionados: [[EVENT-ENGINE]] · [[INTEGRATIONS]] · [[SECURITY]]
