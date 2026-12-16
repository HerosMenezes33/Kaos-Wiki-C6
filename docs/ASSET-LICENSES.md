# Licenças e Inventário de Assets — KAOS Atlas

Relacionado: [[DATA-PROVENANCE]] · [[SOURCE-ANALYSIS]] · [[DEPLOYMENT]]

## Inventário atual (`public/assets/`)

Todos os **274 arquivos locais** (271 assets de jogo + 3 placeholders SVG próprios) são verificados automaticamente pelo auditor (`npm run audit:independence`) quanto a existência, cabeçalho binário (PNG/JPEG/WebP/SVG), tamanho > 0 e hash **SHA-256**:

- `public/assets/items/`: ícones locais de itens e recipes (PNG com transparência preservada).
- `public/assets/monsters/`: retratos locais de 38 monstros em WebP (3 pares compartilham o mesmo modelo 3D no Interlude: `20312`/`20313`, `20550`/`20573`, `22097`/`22098`).
- `public/assets/maps/`: mapa mundial de Aden Interlude (`aden-interlude.jpg`, proporção 692 × 1000).
- `public/assets/spawns/`: 38 camadas transparentes de pontos de spawn sobrepostas ao mapa.
- `public/assets/ui/`: placeholders SVG próprios do projeto (`placeholder-item.svg`, `placeholder-npc.svg`, `placeholder-quest.svg`).

## Quarentena de recursos externos descobertos (`external-resource-inventory.json`)

Na varredura individual das 265 páginas de quests em cache (incluindo `src`, `srcset`, `data-src`, CSS `url()`, `iframe` e scripts), foram catalogadas **1.450 URLs externas únicas** (`quest-explanatory-image`: 539, `npc-image`: 402, `item-icon`: 279, `equipment-image`: 134, `thumbnail`: 27, `skill-icon`: 25, `recipe-icon`: 15, `class-image`: 12, `monster-image`: 10, `map-image`: 7). Todas permanecem em quarentena (`requires-authorization-review`) e **0** são carregadas ou embutidas em runtime.

## Regras de conformidade

- **Zero hotlinks** para sites de terceiros (garantido pela CSP `img-src 'self' data:` e validado por teste E2E).
- Nenhuma imagem de `l2-servera.com` foi baixada ou republicada sem autorização; itens sem ícone local usam placeholder estilizado próprio.
- Antes de publicação comercial ou aberta em domínio público, revisar direitos autorais dos ícones e mapa derivados do cliente Lineage II Interlude.
