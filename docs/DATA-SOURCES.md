# KAOS Atlas — Fontes Oficiais e Cobertura Real

1. **L2-Servera (`https://l2-servera.com/en/`):** 40 categorias, 69 sitemaps, 265 quests, 621 skills, 89 classes, 219 localizações, 11/11 páginas de `ob-igre` (**129/129 artigos**, 457 tabelas, 67 fórmulas / 2 verificadas matematicamente, 17 C6 confirmados, 103 pendentes de curadoria).
2. **PMfun (`https://lineage.pmfun.com/list/set` e `/list/map`):** `robotsAllowed: true`. **46/46 Armor Sets** e **183 peças** extraídos (175 ícones externos em quarentena). **117/117 mapas auditados** em 6 seções (`93` Interlude C6 compatíveis, `18` pós-C6 excluídos como Kamael/Hellbound/Gracia/Pailaka/Seed of Destruction, `6` históricos pré-C6; metadados de proveniência preservados sob `commercial-review-required`, 0 hotlinks em runtime — ver [[INTERACTIVE-WORLD-MAP]]).
3. **Vindication Database (`https://db.vindication.gr/pt/vindicationx4/`):** SPA cliente com `Content-Signal` em `robots.txt`; 0 ícones extraídos sem autorização formal. Dados customizados x4 mantidos separados da base C6.
4. **L2Tools (`https://l2tools.org/` · `https://manetli.com/en/apps/l2tools/`):** OpenAPI 3.1 pública (`robots.txt` libera `/api/v1/`, `/openapi.json`, `/llms.txt`, 10 req/s sem API key, escopo estrito `interlude` vs `high-five`). Integrada como adaptador independente `l2tools-public-api` no gateway API First (NPCs, Soul Crystal e XP) e utilizada em experimentos controlados de descoberta de fórmulas (`Evasion = 117` no Dark Fighter Nv.76, SS-D `156` shots, Zaken `10→11/11→12` 100% Full Party — ver [[CHARACTER-SIMULATOR]]).
5. **L2API (`https://l2api.dev/` · `github.com/cuteshaun/lineage2-api`):** 16 datasets estruturados MIT/aCis consolidados no SQLite central (45 tabelas) + adaptador `l2api-remote` com Circuit Breaker no gateway API First.
6. **LU4 (`https://access.112312312.xyz/craft`):** 9 documentos de engenharia reversa funcional ([[LU4-REVERSE-ENGINEERING]]); `Content-Signal` respeitado; Craft Canvas e Simulator reimplementados com código próprio C6 (Alchemy pós-C6 descartado).
7. **LinEngine (`https://info.linengine.com/`):** Indisponível externamente (`DNS ENOTFOUND`); mantido desativado no API Control Center.
8. **L2 Hub (`https://www.l2-hub.com/` — Seção 90 Master 8.1):** Auditado ao vivo (`HTTP 200`, `robots.txt` permite `/` e `/api/servers`, restringe `/api/`). Identificados 14 arquivos JSON estáticos (`/data/*.json`) e ferramentas Interlude (Craft/Hunt/Spoil/AOE/Seller/Manor/Clan).
9. **L2DB.PRO (`https://l2db.pro/` — Seção 90 Master 8.1):** Auditado ao vivo (`HTTP 200`, `robots.txt` `Allow: /`). Catálogo multi-crônica (`C1/C2/C4/Interlude/High Five`) e ferramentas de comparação, mantido apenas como referência de validação cruzada Interlude.
10. **L2Interlude (`https://l2interlude.com/en/tools/` — Seção 90 Master 8.1):** Auditado ao vivo (`HTTP 200`, `robots.txt` `Allow: /`). Hub mobile-friendly de calculadoras Drop/Spoil, EXP, Enchant (`+3/+4` safe, 66%) e Mapa Interativo.
11. **Lineage2Wiki (`https://lineage2wiki.org/interlude/` — Seção 90 Master 8.1):** Auditado ao vivo (`HTTP 200`, `robots.txt` permite crawl público). Taxonomia Interlude de classes, skills, quests, recipes, manor e Soul Crystal.
12. **L2J / L2OFF Interlude (Documentação Pública):** validação das fórmulas C6 e padrões de janelas de interface.

> Matriz consolidada das 12 fontes em `data-engine/reports/master81-research-matrix.json`.

Relacionados: [[DATABASE]] · [[ASSETS-LIBRARY]] · [[ENGINEERING-AUDIT]] · [[TEST-REPORT]]
