# Análise Técnica da Fonte Pública — l2-servera.com

Relacionado: [[DATA-ENGINE]] · [[DATA-PROVENANCE]] · [[ASSET-LICENSES]]

## Verificação prévia de acesso (`robots.txt`)

- URL verificada: `https://l2-servera.com/robots.txt` (HTTP 200 em 2026-12-12).
- `/en/kategorii/quests/` e `/en/wp-json/wp/v2/` não são bloqueados para agentes comuns.
- Nenhum mecanismo de autenticação, CAPTCHA ou proteção foi contornado.

## Arquitetura descoberta

- **Plataforma:** WordPress + GTranslate (`/en/`) + Sitemaps XML (`/en/sitemap_index.xml`).
- **API estruturada pública:** `https://l2-servera.com/en/wp-json/wp/v2/posts` e `/categories`, com cabeçalhos `X-WP-Total` e `X-WP-TotalPages`.
- **Mapeamento de categorias encontradas:**
  - `1` (`quests`): 265 quests (subcategorias: `79` 1ª Profissão, `81` 2ª Profissão, `85` 3ª Profissão, `130` Marks, `95` Recipes, `93` Recursos, `94` Enchants, `96` Úteis, `97` Clã, `98` Humanos, `89` Elfos, `90` Elfos Negros).
  - `108` (`wiki` — Interlude Knowledge Base): `110` Itens (6.793), `131` Localizações (140), `112` Descrições de Skills (634), `109` Skills (89), `134` Augments (62), `135` Clan Halls (44), `136` Castelos (9), `143` Skill Books (15).
- **Padrão de IDs nos links internos:**
  - Monstros: `/kategorii/...-<20000..29999>/`
  - NPCs: `/kategorii/...-<30000..39999>/`
  - Itens: `/kategorii/wiki/items/<slug>-<itemId>/`
  - Localizações: `/kategorii/wiki/locations/<slug>/`

## Engenharia reversa dos mapas públicos (`mob-map.js` e `town-map.js`)

- **Biblioteca na fonte:** `Leaflet 1.9.4` com projeção plana `L.CRS.Simple`.
- **Dimensões e proporção:**
  - Mapa da fonte: `1771 × 2560 px` (`W/H = 0.6918`), `bounds = [[0, 0], [2560, 1771]]`, zoom `-4..4` (passo `0.25`), `maxBoundsViscosity: 1.0`.
  - Mapa local do KAOS Atlas (`public/assets/maps/aden-interlude.jpg`): `692 × 1000 px` (`W/H = 0.6920`).
  - Camadas locais de spawn (`public/assets/spawns/{id}.png`): `906 × 1310 px` (`W/H = 0.6916`, PNG 4-bit palette-indexed com transparência `tRNS`).
- **Semântica de camadas descoberta:** zonas subterrâneas (`data-deep="1"`) projetam contorno azul (`#4d8dff`) sobre a superfície; zonas de superfície usam contorno vermelho (`#ff3b3b`). Mapas de cidade (`town-map.js`) usam `data-at` em pixel e fullscreen ao toque no mobile.
- **Transformação no KAOS Atlas (`data-engine/parsers/spawn-centroid.mjs`):**
  - Origem normalizada top-left `(mapX, mapY) ∈ [0..1] × [0..1]`.
  - Projeção para o grid geodata Interlude (`X ∈ [-131072, 229376]`, `Y ∈ [-262144, 262144]`):
    - `worldX = -131072 + mapX × 360448`
    - `worldY = -262144 + mapY × 524288`
  - **38/38 centroides de monstros** calibrados diretamente dos PNGs locais e gravados em `monster_spawns` (`coordinate_precision = "overlay-centroid"`).

## Artefatos de inventário gerados

- `data-engine/reports/source-map.json`: mapa integral de APIs, 40 categorias, 69 sitemaps, 23 JS e 16 CSS públicos (`npm run engine:map`).
- `data-engine/reports/source-inventory.json`: inventário estruturado completo com os 12 campos obrigatórios por registro.
- `data-engine/reports/external-resource-inventory.json`: 1.525 URLs de mídia externa em 538 páginas escaneadas, todas em quarentena (`0` carregadas em runtime).

## Política adotada no KAOS Atlas

- Não copiamos parágrafos editoriais de terceiros nem fazemos hotlink de imagens do domínio.
- Extraímos exclusivamente metadados factuais estruturados e preservamos o link original apenas para atribuição e verificação.
