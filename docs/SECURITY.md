# Segurança e Privacidade (Security First)

- **CSP Estrita:** `default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; font-src 'self'` + `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`.
- **Proteção Anti-SSRF (`server/kaos-server.mjs`, testada em `kaos-server.test.mjs`):**
  - Webhooks bloqueiam `http://`, `localhost`, `127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.169.254` e IPv6 privado.
  - IA permite somente `127.0.0.1/localhost` ou hosts explicitamente autorizados via `KAOS_AI_ALLOWLIST_HOSTS`.
- **Rate Limiting & Payload Cap:** limite por IP nos endpoints de API e limite máximo de 64 KB por corpo JSON.
- **Privacidade em Busca, IA e Notificações:** `includePrivate: false` por padrão na busca pública; `allowPrivateContext: false` na IA; firewall bloqueando eventos privados em canais coletivos.
- **Gestão de Segredos:** zero tokens/credenciais em código, documentação ou backups comuns (`.env*` excluído explicitamente dos backups).

Relacionados: [[AI-ARCHITECTURE]] · [[NOTIFICATIONS]] · [[DEPLOYMENT]] · [[TEST-REPORT]]
