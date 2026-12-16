# Arquitetura de Internacionalização (i18n — 4 Idiomas)

- **Locales suportados:** 🇧🇷 `pt-BR`, 🇺🇸 `en-US`, 🇷🇺 `ru-RU`, 🇪🇸 `es-ES`.
- **Implementação:** `src/lib/i18n.ts` + `src/lib/i18nContext.tsx`.
- **Seletor global:** posicionado no topo do portal com **bandeira + nome do idioma**, acessível por teclado e leitor de tela (`aria-label="Selecionar idioma"`).
- **Persistência:** `localStorage['kaos-atlas:locale:v1']` sem perda de rota ou estado ao alternar idioma; overrides administrativos em `kaos-atlas:i18n-overrides:v1`.
- **Suporte a cirílico e acentos:** validado em UTF-8 nos arquivos e nos testes E2E em 4 navegadores.
