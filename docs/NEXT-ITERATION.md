# Próxima Iteração Recomendada

1. **Ativação opcional de backend multiusuário (quando autorizado):** configurar `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` em `.env` fora do repositório, habilitar troca real do `code` OAuth2 + sessões `HttpOnly` e ativar `--profile postgres` no `deploy/docker-compose.yml`.
2. **IA Local Opcional (Perfil B/D):** instalar Ollama + modelo `qwen2.5:7b-instruct` em máquina autorizada e validar via `/admin` (`Testar Conexão Real`).
3. **Curadoria Interlude C6:** revisar os 103 artigos `needs-validation` em `ob-igre`, validar matematicamente fórmulas adicionais e obter fonte licenciada para ícones originais de Armor Sets/Skills e P.Def numérico B/C/D/NG.
4. **Publicação externa (somente quando autorizada):** apontar domínio próprio no `deploy/Caddyfile` com HTTPS automático.

Relacionados: [[PROJECT-STATUS]] · [[DEPLOYMENT]] · [[HANDOFF]]
