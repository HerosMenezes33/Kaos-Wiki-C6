# KAOS World Engine — Gate A: Tool Compatibility & License Matrix

**Data:** 2026-12-17 | **Fase:** Prompt 1 (Gate A — Auditoria e Prova de Compatibilidade) | **Frontend editado nesta fase:** Não (`0` arquivos editados em `src/`).

---

## 1. Resumo Executivo da Compatibilidade

| Camada Técnica | Status Gate A | Evidência Principal |
|---|---|---|
| Inventário não destrutivo do cliente C6 (`SHA-256`, headers, contagens) | **PASS** | `966` arquivos auditados (`6,933 GiB`), `0` erros de leitura, `0` binários executados, `0` alterações nos originais (`client-inventory.json` / `.csv`). |
| Leitura direta de pacotes `.unr/.usx/.utx/.ukx/.usk` do cliente C6 sem contorno de criptografia | **BLOCKED** | 100% dos pacotes relevantes (`157 .unr`, `207 .usx`, `427 .utx`, `18 .ukx`, `1 .usk`) usam cabeçalho proprietário UTF-16LE `Lineage2Ver111` / `Lineage2Ver121` (e `Lineage2Ver413` em `l2.ini`/`user.ini`), não o magic UE2 aberto `0x9E2A83C1`. A missão proíbe contornar criptografia ou executar binários desconhecidos. |
| Reconstrução de mapas inteiros (`.unr` terrain + BSP + actors + referências entre pacotes) via ferramentas públicas | **BLOCKED** | Mesmo em ferramentas open-source (UE Viewer/UModel), o suporte documentado foca malhas/texturas individuais e **não** garante reconstrução completa de níveis `.unr` com terreno/alocação/materiais de Lineage II Interlude C6. |
| Visualização WebGL própria (geometria glTF 2.0 + PBR + relevo + `InstancedMesh` + rotação) com fixture sintética licenciada | **PASS** | Prova de conceito executada com fixture própria MIT (`poc-synthetic-fixture/synthetic-beacon-tower.gltf`), zero arquivos do jogo: `16` instâncias rotacionadas + relevo `32×32`, `2` draw calls, `0,4 ms` frame mediano, `9,54 MiB` JS Heap, `0` erros. |
| Contrato de links externos oficiais para explorador de referência (`l2tools.org`) | **PASS (Condicional)** | URLs públicas `?npc=<id>` e `?position=<x,y,z>&rotation=0,0` validadas; documentação oficial em `https://l2tools.org/developers` (API pública read-only + MCP) — não concede redistribuição de geometria proprietária. |

---

## 2. Matriz de Ferramentas Auditadas

| Ferramenta / Versão | Licença | Suporte Alegado | Suporte Testado nesta Auditoria | Comando Executado | Fixture Utilizada | Saída Observada | Tempo | Memória | Erro | Dependência | Alternativa |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **Python 3.12.10** (`hashlib`, `pathlib`, stdlib) | PSF License | Leitura binária, SHA-256, inspeção de cabeçalhos | **PASS** — inventário completo + detecção de headers `Lineage2Ver111`/`121`/`413` vs UE2 `0x9E2A83C1` | Script inline `python -` (leitura streaming 1 MiB) | `D:\KAOS-Research\Lineage II cliente C6\Lineage II - Chronicle Interlude` (`966` arquivos) | `INVENTORY_OK files=966 totalGiB=6.933 errors=0` | `62,89 s` | `< 32 MiB` (streaming) | Nenhum (`0`) | Python 3.12 local | Node.js `crypto` |
| **Three.js `r187` + `GLTFLoader`** (`node_modules/three`) | MIT | Renderização WebGL 2D/3D, glTF 2.0, `InstancedMesh`, materiais PBR, normais | **PASS** — geometria, material PBR, relevo, `16` instâncias, rotação, iluminação | `node -` + Playwright Chromium (`--use-gl=angle --use-angle=swiftshader`) em `poc-viewer.html` | `poc-synthetic-fixture/synthetic-beacon-tower.gltf` (fixture sintética própria MIT, `0` arquivos do jogo) | `ok:true`, `drawCalls:2`, `triangles:2240`, `errors:[]` + PNG verificado (`poc-synthetic-render.png`) | `243,4 ms` carga+render (`0,4 ms` frame mediano) | `9,54 MiB` JS Heap | Nenhum (`0`) | Node 24 + Playwright Chromium | Canvas 2D ortográfico (fallback sem WebGL) |
| **UE Viewer / UModel** (`github.com/gildor2/UEViewer`) | MIT | Leitura de pacotes UE1–UE4; lista Lineage II (entrada histórica de 2011) para skeletal/static meshes e texturas | **NÃO EXECUTADO EM BINÁRIOS DO JOGO (Documentação auditada)** — não instalado; proibido declarar compatibilidade C6 sem prova em fixture autorizada | Pesquisa documental em `gildor2/UEViewer` e `gildor.org/projects/umodel/compat` | N/A (documentação oficial) | Suporta exportação individual de StaticMesh/Texture em vários jogos UE2, mas **não** reconstrói mapas `.unr` completos, `TerrainInfo` customizado da NCSoft nem posicionamento completo de nível | N/A | N/A | Limitação estrutural para níveis completos `.unr` + wrappers `Lineage2Ver111/121` | Compilação / binário externo | Engine própria com camadas cartográficas autorizadas + link externo oficial |
| **Leitores genéricos UE2** (header `0x9E2A83C1`) | Variada (MIT/BSD) | Leitura de `NameTable`, `ImportTable`, `ExportTable` de pacotes UE2 padrão | **BLOCKED nos pacotes do cliente C6** — inspeção de magic bytes confirmou `0` pacotes com `0x9E2A83C1` em texto claro | Inspeção dos 64 bytes iniciais em `client-inventory.json` | Todos os `810` pacotes `.unr/.usx/.utx/.ukx/.usk` | 100% iniciam com assinatura UTF-16LE `Lineage2Ver111` ou `Lineage2Ver121` | Incluso nos `62,89 s` | `< 1 MiB` | Pacotes encapsulados/criptografados; contorno proibido pela política | Decodificação proprietária (bloqueada) | Fonte autorizada / fixtures próprias |
| **L2Tools Public API & Developers Portal** (`l2tools.org/developers`) | Termos de serviço L2Tools (uso via API pública/link) | API pública versionada read-only por crônica, OpenAPI e endpoint MCP (`https://l2tools.org/api/mcp`) | **DOCUMENTADO** — confirmado acesso público de documentação e deep-links `?npc=` / `?position=` | Verificação documental web + validação de fórmulas em `coordinate-contract.md` | Pares de referência Nanarin `#30956` e Poitan `#30458` | Deep-links validados; **não** autoriza cópia de código, interface ou redistribuição de malhas/níveis do jogo | N/A | N/A | API pública não garante acesso a geometria 3D | Conexão externa explícita quando o usuário clicar | Abertura explícita em nova aba (`openExternal()`) + aviso claro de serviço externo |

---

## 3. Separação Obrigatória de Suporte por Camada (Sem Confundir Malha com Mapa)

1. **Geometria individual (malha estática):** `PASS` em fixture própria glTF 2.0 (`9` vértices/instância, normais e índices validados). Em arquivos do cliente C6: `BLOCKED` pelo cabeçalho `Lineage2Ver111`.
2. **Transformações e instanciamento (`position`, `rotation`, `scale`, `InstancedMesh`):** `PASS` na fixture sintética (`16` instâncias em 1 draw call).
3. **Materiais e texturas:** `PASS` para PBR glTF 2.0 padrão (`KaosBrassPBR`). Em `.utx` do cliente C6: `BLOCKED` pelo cabeçalho `Lineage2Ver121`.
4. **Referências entre pacotes (`maps/*.unr` → `staticmeshes/*.usx` → `textures/*.utx`):** `BLOCKED` sem leitor autorizado dos pacotes encapsulados; nomes de arquivos semelhantes (ex.: `dion_v_sx.usx` e `dion_v_tx.utx`) **não** provam correspondência espacial nem integridade referencial.
5. **Terrenos (`TerrainInfo` / heightmaps) e níveis completos (`.unr`):** `PASS` para renderização de relevo sintético (`32×32`, `1089` vértices) no visualizador próprio; `BLOCKED` para extração direta de `.unr` do cliente C6.

---

## 4. Evidência da Prova de Conceito Sintética (Gate A)

- **Fixture MIT gerada:** `data-engine/reports/world-engine-gate-a/poc-synthetic-fixture/synthetic-beacon-tower.gltf`
- **Visualizador isolado:** `data-engine/reports/world-engine-gate-a/poc-synthetic-fixture/poc-viewer.html`
- **Resultado JSON:** `data-engine/reports/world-engine-gate-a/poc-synthetic-fixture/poc-result.json`
- **Captura renderizada:** `data-engine/reports/world-engine-gate-a/poc-synthetic-fixture/poc-synthetic-render.png`
- **Métricas reais (SwiftShader WebGL / Chromium headless):** `threeRevision: r187`, `drawCalls: 2`, `triangles: 2240`, `instancesRendered: 16`, `terrainVertices: 1089`, `loadAndRenderMs: 243.4 ms`, `medianFrameMs: 0.4 ms`, `jsHeapMB: 9.54 MiB`, `errors: []`.
