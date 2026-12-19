# Portal 2 · continuidade para o Gemini

A versão experimental está disponível em [Portal 2](http://127.0.0.1:4173/portal-2), ao lado da Wiki. Compare com o [Portal original](http://127.0.0.1:4173/portal). A substituição e a publicação aguardam aprovação.

- O componente e o CSS ficam em `src/modules/portal2`. A configuração `brand` de `catalog.ts` aceita a futura logo e o vídeo. As 13 capturas em português ficam em `public/assets/portal2`.
- A busca usa o estado global. Os links para abas da enciclopédia e filtros do feed passam pelo App. Preservar o roteamento original de `/` e `/side`.
- Para repetir os fluxos, rode `npm run test:e2e -- portal-2.spec.ts` com a Wiki local. A última execução passou nos 12 casos após corrigir a largura da prévia móvel no WebKit.
- Consulte o Canvas **Portal 2 - Comparação visual** e a nota **Portal 2 - Avaliação experimental** em KAOS-Atlas no Obsidian. A pasta de evidências é `D:\Obsidian\Kaos\KAOS-Atlas\Referencias\portal-2-2026-12-18`.
- O resultado é para avaliação local. Permanecem duas divergências na contagem de quests, uma falha no teste offline de servidores e sete bloqueios gerais da auditoria de independência. Não alterar o banco para fazer os testes passarem.
