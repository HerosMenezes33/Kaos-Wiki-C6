---
name: kaos-visual-fidelity
description: KAOS Visual Fidelity — Produção de imagens cinematográficas Interlude C6 para o KAOS Atlas. Direção artística medieval retro MMORPG, consistência visual entre raças, progressão por nível, composição em camadas, tratamento de backgrounds, banners/cards/promos, pipeline de 8 etapas, controle de qualidade obrigatório e integração com Visual Engine, Design Intelligence e todos os agentes.
version: 1.0.0
owner: KAOS Ecosystem (OpenCode / Codex / Gemini / ORC)
canonical_path: D:\KAOS-Visual-Engine\skills\kaos-visual-fidelity\SKILL.md
active_mirror_path: D:\Projetos\KAOS-Atlas\.agents\skills\kaos-visual-fidelity\SKILL.md
---

# KAOS Visual Fidelity v1.0.0

Skill especializada na produção de recursos visuais cinematográficos para o KAOS Atlas, com foco na identidade **Lineage II Interlude C6** — medieval premium, editorial e cinematográfica — sem imagens genéricas de fantasia, sem estética cartoon, sem elementos modernos e sem referências incompatíveis com a crônica Interlude.

## 1. Propósito

Produzir artes originais e reutilizáveis para todas as páginas do KAOS Atlas (Portal, Journey, Central do Jogador, Conhecimento de Aden, Novidades, Comunidade, catálogos editoriais, etc.) seguindo um padrão permanente de qualidade visual, com rastreabilidade de procedência e validação obrigatória antes de qualquer integração em produção.

## 2. Direção Artística Obrigatória (Interlude C6)

### 2.1 Referência de qualidade — Lineage2AI

Analisada a direção artística de `https://lineage2ai.com/` (High Five, não Interlude — usada apenas como referência de composição e iluminação, **não como fonte de assets**):

| Elemento | Característica | Aplicação no KAOS Atlas |
|---|---|---|
| Composição de personagens | Personagens em grupo, interagindo com o ambiente, poses naturais | Personagens de cada raça em cenários de Aden, Giran, Talking Island, Enchanted Valley |
| Proporções e anatomia | Anatomia humana realista, estilização MMORPG coreano (NCSoft), sem exageros caricatos | Proporções coerentes exclusivamente para as 5 raças Interlude C6 (Human, Elf, Dark Elf, Orc, Dwarf — nunca Kamael) |
| Armaduras | Armaduras específicas por grade (NG/D/C/B/A/S), detalhadas, medievais | Armaduras coerentes com o nível da jornada (20/40/76/Noblesse) |
| Armas | Espadas, arcos, bastões, adagas, ferramentas de craft, cristais de alma | Armas originais C6, nunca invenções |
| Iluminação | Cinemática, ambiental (catedral, nascer do sol, mercado, cachoeira) | Sotaque dourado KAOS + luz preta/prata, contraste controlado |
| Enquadramento | Profundidade de campo, personagem como ponto focal, cenário como contexto | Personagens podem ultrapassar limites dos cards, nunca sobrepor textos |
| Cores | Preto, dourado envelhecido, prata; tons terrosos e atmosféricos | Paleta oficial KAOS: `#0a0e16` (preto), `#d6ad60` (dourado), `#c7cdd6` (prata) |
| Integração | Personagem + cenário como uma única cena, iluminação consistente | Fundos translúcidos cinemáticos, composição em 4 camadas |

### 2.2 Proibições absolutas (Anti-AI-Slop)

- **Nunca** imagens geradas por IA para substituir equipamentos oficiais do Lineage II Interlude C6
- **Nunca** importar assets de crônicas posteriores ao Interlude C6 (High Five, Goddess of Destruction, etc.)
- **Nunca** estética cartoon, anime, chibi, low-poly estilizado ou fantasia genérica de RPG medieval
- **Nunca** elementos modernos (armas de fogo, tecnologia sci-fi, roupas contemporâneas)
- **Nunca** hotlinks ou assets externos não autorizados
- **Nunca** sobrepor texto sobre áreas de alto contraste que prejudiquem legibilidade

## 3. Pipeline de Produção Visual — 8 Etapas

```
Pesquisa de referências
    ↓
Seleção de assets autorizados
    ↓
Definição da composição
    ↓
Geração ou renderização
    ↓
Avaliação de fidelidade temática
    ↓
Correção e tratamento
    ↓
Otimização WebP
    ↓
Validação visual no navegador
```

### Etapa 1 — Pesquisa de referências
- Consultar `D:\Obsidian\Kaos\KAOS-Atlas\Referencias Visuais.md`
- Consultar `D:\Obsidian\Kaos\KAOS-Atlas\Identidade-Visual-KAOS.md`
- Consultar `D:\KAOS-Research\L2Tools-Local\raw\` para cenários C6
- Identificar NPCs, quests, armaduras e locais reais de cada jornada (1ª/2ª/3ª Classe, Noblesse)

### Etapa 2 — Seleção de assets autorizados
- Priorizar assets locais em `public/assets/portal2/` e `data-engine/visual-engine/originals-backup/`
- Usar apenas assets com licença verificável (`kaos-original-editorial`, `legacy-map-pending-commercial-review`, originais C6)
- Registrar procedência no `ASSET-REGISTRY.json`

### Etapa 3 — Definição da composição
- Definir enquadramento, ponto focal, profundidade e iluminação
- Garantir que personagens não sobreponham textos ou componentes vizinhos
- Definir áreas seguras para sobreposição de UI (badges, títulos, CTAs)
- Dimensões alvo: 1024×768 (4:3) para journey cards, 468×90 para banners publicitários

### Etapa 4 — Geração ou renderização
- Gerar imagem via agente de imagem (Gemini) com prompt detalhado de direção artística
- Usar apenas referências de estilo, nunca cópia direta de ilustrações existentes
- Salvar original em `data-engine/visual-engine/originals-backup/` com SHA-256

### Etapa 5 — Avaliação de fidelidade temática
Checklist obrigatório antes de aprovar:
- [ ] Consistência com temática Interlude C6
- [ ] Coerência de equipamentos e época representada
- [ ] Anatomia e proporções corretas por raça
- [ ] Ausência de deformações (mãos, rostos, membros)
- [ ] Nitidez e iluminação cinematográfica adequadas
- [ ] Enquadramento adequado ao componente (áreas seguras para texto)
- [ ] Legibilidade de textos sobrepostos (contraste WCAG AA)
- [ ] Consistência com demais imagens do projeto
- [ ] Proveniência e autorização de uso dos assets

### Etapa 6 — Correção e tratamento
- Usar `D:\KAOS-Visual-Engine\kaos-visual.ps1` para:
  - `edit` — ajuste de brilho, contraste, denoise
  - `remove-background` — isolar personagem quando necessário
  - `replace-background` — substituir fundo por cenário C6 autorizado
  - `restore-region` — correção localizada com 0.0 diff fora da máscara
  - `upscale` — Real-ESRGAN 2x quando necessário
- Todas as edições são não destrutivas (originais preservados)

### Etapa 7 — Otimização WebP
- `kaos-visual.ps1 optimize <image> --preset card`
- Converter para WebP com qualidade otimizada
- Manter pixel-art (ícones <= 64px) sem suavização bilinear
- Gerar SHA-256 e registrar no asset registry

### Etapa 8 — Validação visual no navegador
- Abrir `http://localhost:4173/portal-2` nos viewports: 2560×1440, 1920×1080, 1366×768, tablet, mobile
- Verificar 4 idiomas (pt-BR, en-US, ru-RU, es-ES)
- Verificar temas Escuro e Claro
- Verificar `prefers-reduced-motion`
- Executar `npm run build`, `npm test`, `npm run validate:data`

## 4. Controle de Qualidade Obrigatório

Qualquer imagem deve passar por **todas** as verificações abaixo antes de ser aprovada:

| Critério | Requisito | Método de validação |
|---|---|---|
| Temática Interlude C6 | Cenários, NPCs, armaduras da crônica C6 | Referência L2Tools/L2Servera |
| Equipamentos | Coerentes com o nível (20/40/76/Noblesse) | Dados C6 oficiais |
| Anatomia | Sem deformações, proporções raciais corretas | Inspeção visual |
| Iluminação | Cinemática, consistente personagem+cenário | Inspeção visual |
| Áreas seguras | Texto não sobreposto por elementos da imagem | Teste em navegador |
| Contraste | WCAG AA para textos sobrepostos | Ferramenta de contraste |
| Formato | WebP otimizado, proporção preservada | `kaos-visual.ps1 validate` |
| Procedência | SHA-256 registrado, licença verificável | `ASSET-REGISTRY.json` |

**Rejeição automática:** imagem com aparência de RPG medieval genérico, elementos cartoon, ativos de outras crônicas, ou falha em qualquer critério acima.

## 5. Integração com Agentes

### Agentes suportados
- **OpenCode** — frontend/UI/UX, integração de imagens, carrossel, responsividade
- **Codex** — auditoria, testes, validação de regressão
- **Gemini** — geração e tratamento de imagens
- **KAOS Orchestration Engine** — coordenação entre agentes, handoffs estruturados

### Como acionar
```powershell
# Exemplo: gerar um banner de jornada
.\kaos-visual-fidelity.ps1 generate-banner --type journey-class-1 --output public/assets/portal2/

# Exemplo: validar imagem antes de integrar
.\kaos-visual-fidelity.ps1 validate-banner --image public/assets/portal2/journey-class-1-c6.webp
```

### Arquitetura independente de modelo
A skill não depende de nenhum modelo de IA específico. A geração de imagens é delegada ao agente disponível (Gemini por padrão), e o processamento/tratamento é feito pelo KAOS Visual Engine (local, não destrutivo).

## 6. Scripts e Comandos

### scripts/kaos-visual-fidelity-pipeline.mjs
Automatiza o fluxo de 8 etapas para produção de um ativo visual:
```bash
node scripts/kaos-visual-fidelity-pipeline.mjs --type journey-class-1 --output public/assets/portal2/
```

### presets/
- `journey-card.json` — preset para cards de jornada (1024×768, áreas seguras definidas)
- `banner-468x90.json` — preset para banners publicitários (468×90, totalmente clicável)
- `portal-cover.json` — preset para capas do portal (768×432, focal point configurável)

## 7. Dimensões e Especificações por Tipo de Ativo

| Tipo | Dimensões | Proporção | Uso |
|---|---|---|---|
| Journey card (bg) | 1024×768 | 4:3 | Journey do Aventureiro (4 cards) |
| Journey card (fg cutout) | 512×512 | 1:1 | Personagem recortado (camada B) |
| Banner publicitário | 468×90 | 26:5 | 2 slots de anúncio no Portal 2 |
| Capa de portal | 768×432 | 16:9 | 12 cards do Portal |
| Pillar card (bg) | 600×200 | 3:1 | Conhecimento de Aden (4 pilares) |
| Community card (bg) | 400×300 | 4:3 | Comunidade de Aden (4 cards) |
| Central head (bg) | 800×150 | 16:3 | Cabeçalhos da Central do Jogador |

## 8. Registro de Ativos (Asset Registry)

Todo ativo produzido deve ser registrado em:
- `D:\Projetos\KAOS-Atlas\data-engine\visual-engine\ASSET-REGISTRY.json`
- Campos obrigatórios: `id`, `nome`, `tipo`, `caminho`, `dimensoes`, `formato`, `sha256`, `procedencia`, `licenca`, `classificacao`, `etapaAprovacao`, `dataProducao`

## 9. Exemplos Iniciais — Quatro Banners de Jornada (Portal 2)

Produzir exemplos físicos para validação:

| Banner | Jornada | Nível | Cenário | Personagem |
|---|---|---|---|---|
| `journey-class-1-c6.webp` | 1ª Classe | Lv. 20 | Vilas Iniciais (Talking Island / Zona Inicial) | Guerreiro iniciante, armadura de couro leve, espada de madeira |
| `journey-class-2-c6.webp` | 2ª Classe | Lv. 40 | Giran, Marks (35/37/39) | Aventureiro intermediário, armadura C/B-grade, espada ou arco |
| `journey-class-3-c6.webp` | 3ª Classe | Lv. 76 | Tablets of Vision, Ketra/Varka | Personagem épico, armadura A/S-grade, cenário de olm ou fortaleza |
| `journey-noblesse-c6.webp` | Noblesse | Subclass 75 | Possessor of a Precious Soul + Barakiel | Personagem nobre, armadura divina/heroica, catedral de Aden |

**Salvar fisicamente em:** `public/assets/portal2/` (substituindo os existentes após aprovação)
**Não publicar no GitHub ou Vercel antes da aprovação.**

## 10. Documentação e Memória Permanente

Atualizar após cada ciclo de produção:
- `AGENTS.md` — adicionar referência à skill e ao pipeline
- `D:\Projetos\Skills\SKILLS-INVENTORY.json` — registrar nova skill
- `D:\Obsidian\Kaos\KAOS-Atlas\` — registrar nota de produção no KAOS Master Mission Ledger
- Relatórios de antes/depois em `data-engine/reports/`

---

**Regra permanente:** Nenhuma imagem produzida por esta skill entra em produção sem passar pelas 8 etapas do pipeline e pela validação visual obrigatória na Etapa 8.


---

## 7. Taxonomia Obrigatória de 3 Camadas & Critérios de Rejeição (Atualização 2026-12-19)

O pipeline visual do KAOS Atlas **DEVE** distinguir formalmente três categorias de ativos:

| Categoria | Definição | Pode ir para produção como Banner/Card Promocional? |
|---|---|---|
| **1. Referência visual** | Screenshots de clientes/wikis, estudos de direção artística (ex.: `lineage2ai.com`), retratos originais ou bancos de referência | **NÃO** — uso exclusivo para estudo de proporção, paleta e fidelidade |
| **2. Renderização técnica** | Modelos 3D brutos (T-pose, A-pose, viewport de viewer 3D, recortes sem iluminação integrada) | **NÃO** — uso exclusivo para validação de malha/textura; **proibida aprovação automática como arte promocional** |
| **3. Arte promocional final** | Composição cinematográfica completa, personagens em poses naturais/dinâmicas, iluminação ambiental integrada, profundidade de campo e validação no QA Gate | **SIM** — somente após passar 100% no checklist e aprovação visual |

### Rejeição Imediata (Bloqueio Obrigatório)
- Modelos 3D em **T-pose / poses rígidas** ou baixa resolução colados sobre fundo.
- **Screenshots brutos** utilizados como arte final de banner/card.
- **Personagens repetidos** entre banners de estágios diferentes (ex.: mesmo modelo nos 4 cards da Jornada).
- **Simples aplicação de filtros/upscale** como solução final para arte fraca.
- Imagens borradas, pixeladas, cartoon, fantasia medieval genérica ou equipamentos/raças fora do **Interlude C6** (sem Kamael, Vesper, Dynasty).
- **Regra de indisponibilidade:** caso a geração de imagem cinematográfica esteja indisponível em um agente, **nunca** produzir arte inferior (como T-pose) apenas para encerrar a tarefa — preservar as versões anteriores e delegar ao agente com capacidade visual.
