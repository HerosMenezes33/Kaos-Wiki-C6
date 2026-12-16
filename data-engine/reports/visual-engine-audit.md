# KAOS Visual Engine v2.0 — Relatório Global de Auditoria e Melhoria Visual

- **Data (UTC):** `2026-12-16T17:11:30.814523+00:00`
- **Modo:** `APPLY (Recuperação + Restauração + Otimização)`
- **Cobertura de Auditoria:** **100% (23/23 categorias obrigatórias)**
- **Total de Referências e Recursos Auditados:** **22,140**
- **Ícones 64×64 Recuperados/Atualizados (L2Tools Oficial):** **0**
- **Ícones Faltantes Recuperados Offline (L2Tools + L2Servera):** **1,505**
- **Ícones de Receitas 60%/100% Restaurados (32×32 → 64×64):** **0**
- **Mapa de Aden (World Engine):** `1771x2560 → 1771x2560` (Recuperado de fonte superior)
- **Arquivos Físicos Corrompidos:** **0**
- **Referências `/assets/...` Quebradas no Código:** **0**
- **Originais Preservados em Backup (`data-engine/visual-engine/originals-backup/`):** **0**

## Classificação Global (7 Estados Obrigatórios)

| Classificação | Quantidade |
|---|---:|
| Original validado | 3,986 |
| Recuperado de fonte superior | 5,676 |
| Restaurado | 0 |
| Otimizado | 0 |
| Renderização corrigida | 9,670 |
| Substituído por versão superior validada | 0 |
| Pendente | 2,808 |

## Cobertura Completa das 23 Categorias Obrigatórias

| Categoria | Total | Original validado | Recuperado superior | Restaurado | Otimizado | Renderização corrigida | Substituído superior | Pendente |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Weapons | 1,255 | 30 | 0 | 0 | 0 | 1,209 | 0 | 16 |
| Armors | 993 | 158 | 0 | 0 | 0 | 827 | 0 | 8 |
| Armor Sets | 194 | 0 | 0 | 0 | 0 | 194 | 0 | 0 |
| Jewelries | 172 | 52 | 0 | 0 | 0 | 120 | 0 | 0 |
| Materials | 747 | 10 | 0 | 0 | 0 | 737 | 0 | 0 |
| Recipes | 1,839 | 24 | 0 | 0 | 0 | 1,815 | 0 | 0 |
| Consumables | 404 | 57 | 0 | 0 | 0 | 335 | 0 | 12 |
| Others | 2,545 | 608 | 0 | 0 | 0 | 1,897 | 0 | 40 |
| Skills | 2,621 | 639 | 1,505 | 0 | 0 | 163 | 0 | 314 |
| Special Abilities | 161 | 0 | 0 | 0 | 0 | 161 | 0 | 0 |
| Classes | 165 | 147 | 0 | 0 | 0 | 0 | 0 | 18 |
| Races | 10 | 10 | 0 | 0 | 0 | 0 | 0 | 0 |
| Grades | 14 | 14 | 0 | 0 | 0 | 0 | 0 | 0 |
| NPCs | 3,324 | 2 | 1,407 | 0 | 0 | 0 | 0 | 1,915 |
| Monsters | 2,965 | 76 | 2,543 | 0 | 0 | 0 | 0 | 346 |
| Raid Bosses | 207 | 0 | 207 | 0 | 0 | 0 | 0 | 0 |
| Grand Bosses | 16 | 0 | 13 | 0 | 0 | 0 | 0 | 3 |
| Quests | 2,987 | 655 | 0 | 0 | 0 | 2,197 | 0 | 135 |
| World Engine | 39 | 38 | 1 | 0 | 0 | 0 | 0 | 0 |
| Interface | 1,112 | 1,110 | 0 | 0 | 0 | 1 | 0 | 1 |
| Editorial | 303 | 303 | 0 | 0 | 0 | 0 | 0 | 0 |
| Visual Identity | 48 | 48 | 0 | 0 | 0 | 0 | 0 | 0 |
| Tools | 19 | 5 | 0 | 0 | 0 | 14 | 0 | 0 |

## Justificativas Técnicas de Recursos Pendentes

### Weapons
- **13**: Sem icon_name mapeado no datapack C6
- **3**: Ícone de item não presente no acervo offline (gateway l2api.dev)

### Armors
- **6**: Ícone de item não presente no acervo offline (gateway l2api.dev)
- **2**: Sem icon_name mapeado no datapack C6

### Consumables
- **3**: Ícone de item não presente no acervo offline (gateway l2api.dev)
- **9**: Sem icon_name mapeado no datapack C6

### Others
- **31**: Ícone de item não presente no acervo offline (gateway l2api.dev)
- **9**: Sem icon_name mapeado no datapack C6

### Skills
- **314**: Skill interna de sistema/NPC sem ícone próprio no cliente C6

### Classes
- **18**: Retrato individual da classe base/herdeira utiliza retrato da raça correspondente

### NPCs
- **1,915**: Criatura sem retrato 2D/WebP publicado no acervo L2Servera (modelo 3D disponível no acervo L2Tools)

### Monsters
- **346**: Criatura sem retrato 2D/WebP publicado no acervo L2Servera (modelo 3D disponível no acervo L2Tools)

### Grand Bosses
- **3**: Criatura sem retrato 2D/WebP publicado no acervo L2Servera (modelo 3D disponível no acervo L2Tools)

### Quests
- **135**: Ícone de item não presente no acervo offline (gateway l2api.dev)
