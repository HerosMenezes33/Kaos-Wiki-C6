# Communication Center (Exclusivo do Líder de Clan)

- Integrado em `/clan` com controle estrito `canManageOfficialComms` (frontend) e `POST /api/tenants/clan/:clanId/comms` (backend `403` para CP Líder/Membro/Adversário).
- Editor visual sem JSON de embeds Discord (título, descrição com placeholders dinâmicos, cor, canal destino livre, horário silencioso e prévia em tempo real).
