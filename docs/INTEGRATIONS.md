# Integrações Configuráveis e Limitações Transparentes

| Plataforma | Status | Limitações / Custos |
|---|---|---|
| Central Interna KAOS Atlas | **Operacional** | R$ 0, 100% offline |
| Discord Webhooks | **Configurável** | R$ 0; entrega apenas em canais autorizados (webhooks comuns não enviam DM); relay anti-SSRF via `server/kaos-server.mjs` |
| Webhooks Personalizados HTTPS | **Configurável** | R$ 0; somente HTTPS público (anti-SSRF bloqueia IPs privados/localhost) |
| Slack / Microsoft Teams | **Configurável** | Incoming Webhooks oficiais; relay via backend |
| Telegram Bot API | **Requer Backend/Token** | R$ 0 (API oficial); exige `TELEGRAM_BOT_TOKEN` em env seguro |
| E-mail (SMTP) | **Requer Backend/Credenciais** | Exige servidor SMTP configurado em env |
| Web Push | **Requer HTTPS/VAPID** | Exige HTTPS em produção + chaves VAPID |
| WhatsApp Business API | **Desativado** | Apenas Meta Cloud API oficial (pode gerar custo por conversa); proibida automação de WhatsApp Web |
| Discord OAuth2 | **Preparado (Sem credenciais)** | Sem bot; exige `VITE_DISCORD_CLIENT_ID` + `DISCORD_CLIENT_SECRET` |

Relacionados: [[NOTIFICATIONS]] · [[SECURITY]] · [[DEPLOYMENT]]
