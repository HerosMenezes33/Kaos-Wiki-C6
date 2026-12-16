# Autenticação, Hierarquia e Isolamento Multitenant

- **Hierarquia:** Database C6 → Servidores → Clans → CPs → Membros.
- **Provedores planejados:** Google OIDC (Líder de Clan autorizado pelo Admin), Discord OAuth2 (CP Líder / Membro / Solo), Admin separado.
- **Segurança comprovada:**
  - Adulteração de `localStorage` é rejeitada (`loadAuthSession()` sempre retorna `VISITOR_SESSION`, testado em `master61.test.ts`).
  - Backend `server/kaos-server.mjs` implementa sessões locais de avaliação assinadas por **HMAC-SHA256 + HttpOnly** (restritas a localhost) e **isolamento multitenant testado em `kaos-server.test.mjs`**: visitante/cookie forjado = `401`, acesso a clan adversário = `403`, CP Líder tentando alterar comunicação oficial do clan = `403`.
- **Limitação real:** OAuth Google/Discord real em produção aguarda credenciais `VITE_GOOGLE_CLIENT_ID`, `VITE_DISCORD_CLIENT_ID` e `DISCORD_CLIENT_SECRET`.
