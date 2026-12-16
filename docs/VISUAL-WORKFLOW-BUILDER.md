# KAOS Visual Workflow Builder (Master 6.2)

- **Arquivos:** `src/lib/workflowBuilder.ts`, `src/modules/clan/ClanManager.tsx`.
- **Governança estrita (Seções 19–22):** Exclusivo do **Líder de Clan** (`canManageOfficialComms(session, clanId)`). CP Líderes e Membros visualizam em modo somente leitura e não podem alterar canais/regras oficiais.
- **Fluxo visual sem JSON:** `Evento → Condição → Template → Destino → Entrega`. Permite criar, ativar/desativar, duplicar e testar entregas sem código arbitrário.
- **Proteção de credenciais:** `maskSecretEndpoint()` mascara URLs e tokens imediatamente após salvar (`https://discord.com/api/webhooks/••••`). Webhooks comuns do Discord explicitam que entregam apenas em canais autorizados (nunca DM).
- **Transparência de entrega:** Estados `Aguardando`, `Enviando`, `Aceito pelo provedor`, `Falhou`, `Reagendado` e `Cancelado`, deixando explícito que aceitação pelo provedor **não** comprova leitura pelo destinatário.
- **Nota honesta:** Entrega externa real para Discord/Telegram/WhatsApp/SMTP depende de credenciais/destinos reais configurados no ambiente; o servidor local protege o relay contra SSRF (`server/kaos-server.test.mjs`).
- **Evidência visual:** `Referencias/Master-6.2/mp62-clan-workflow-builder.png`.
