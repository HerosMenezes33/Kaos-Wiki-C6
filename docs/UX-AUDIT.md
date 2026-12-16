# Auditoria de UX Antes / Depois & Redução de Cliques (Master 6.2)

## Comparativo Antes (Master 6.1) vs Depois (Master 6.2)

| Rota / Fluxo | Antes (6.1) | Depois (6.2) | Cliques Antes → Depois | Evidência Visual |
|---|---|---|---|---|
| `/companion` | Banner técnico (`kaos-atlas:private:v1`, `VITE_DISCORD_CLIENT_ID`) + 9 abas horizontais | **KAOS Player Hub** limpo + sidebar contextual agrupada + status humano (`Alterações salvas`) | 3 → 1 clique | `mp62-player-hub.png` |
| Equipar personagem | Dropdowns textuais + checkboxes | **L2 Equipment Slots** visuais lado a lado + Drag & Drop + modal DB | 5 → 2 cliques | `mp62-equipment-slots.png` |
| Consultar/ajustar estoque | Tabela texto dentro do Smart Craft | **L2 Visual Inventory Grid** com livre/reservado/faltante e ajuste em lote | 4 → 1 clique | `mp62-inventory-grid.png` |
| Registrar farm | Blocos de texto + banner fixo empurrando layout | **Smart Farm Visual 3 Áreas** + `+5` direto no card + Toast sem layout shift | 4 → 1 clique | `mp62-smart-farm-visual.png` |
| Encontrar qualquer entidade | Navegar até `/search` e digitar | **`Ctrl + K` Command Center** global de qualquer página | 3 → 1 atalho | `mp62-command-center.png` |
| Consultar múltiplas telas | Alternar abas perdendo contexto | **Interactive Workspace (`/workspace`)** com janelas simultâneas `F1–F6` | 4 → 0 trocas | `mp62-interactive-workspace.png` |
| Configurar comunicação do Clan | Template estático único | **Visual Workflow Builder** (`Evento → Condição → Template → Destino`) + mascaramento | 6 → 2 passos | `mp62-clan-workflow-builder.png` |
| Consultar notificações | Aba escondida no fim do Companion | **Sino global no cabeçalho** com contador, agrupamento e arquivamento | 3 → 1 clique | `mp62-notification-bell.png` |
| Recipes Crafter (`/side` e `/`) | Layout V3 1920×1080 zero-scroll | **100% preservado (0% diff visual)** | Preservado | `mp62-side-preserved.png` |

## Correções realizadas a partir da inspeção visual real
1. Smart Farm Visual alterado para abrir no escopo `Minha CP` por padrão (evitando tela vazia no projeto Cokes 100% coberto).
2. Alinhado `clanId` inicial do Workflow Builder para `clan-kaos-pilot` para exibir fluxos iniciais imediatamente ao Líder do Clan Piloto.
3. Reposicionado minimapa do Smart Craft Canvas para o canto inferior direito sem sobrepor nós.

---

## Auditoria UX & Interaction Governance — Antes vs Depois (2026-12-13)

> Fontes verificáveis: `data-engine/reports/ux-audit-before.json` vs `data-engine/reports/ux-audit-after.json` (Playwright real sobre `http://127.0.0.1:4173`, viewports `1920×1080`, `1366×768`, `768×1024`, `390×844`, 5 perfis e 4 idiomas).

| Fluxo / Dimensão Auditada | ANTES (Medido Real) | DEPOIS (Medido Real) | Ganho Verificado | Evidência Visual |
|---|---|---|---|---|
| **Cabeçalho fora do `/side`** | 20 controles planos (15 links misturados; `Skills` cortado no mobile `390px`) | **Navegação por Intenção** (`Portal`, `Consultar ▾`, `Planejar ▾`, `Executar ▾`, `Acompanhar ▾`, `Administrar` só admin) = **9 controles** (10 autenticado) | `-55%` densidade no topo · `0` cortes no mobile · acesso direto a `/graph` e `/raids` | `before-portal-1920.png` → `after-portal-intent-nav-1920.png` · `before-portal-mobile.png` → `after-portal-mobile.png` |
| **Persistência de Sessão no Reload** | Recarregar `/clan` deslogava o usuário (cookie `HttpOnly` não hidratado) | `GET /api/auth/me` + `POST /api/auth/logout` mantendo sessão real entre rotas e F5 | **Bloqueio eliminado** (`sessionPersistedAcrossReload: true`) | `before-clan-leader-1920.png` → `after-clan-webhook-studio-1920.png` |
| **Comunicação Discord / Clan (`/clan`)** | Tela vazia após purga Zero Mock; sem preview de embed ou JSON Discohook | **KAOS Webhook Studio** (4 passos, entidades reais C6, prévia instantânea Discord, limites oficiais por campo, Discohook JSON import/export, confirmação explícita, 0 envios simulados) | **Bloqueio eliminado** (`3 cliques` até prévia real C6 · `841 chars` JSON Discohook) | `before-clan-leader-1920.png` → `after-clan-webhook-studio-1920.png` |
| **Craft Workshop (`/workshop`)** | Estoque e preços fictícios (`Animal Bone: 120`, `220 a/un`) + controles avançados todos abertos | **Estado limpo Zero Mock** + **Modo Simples** padrão + botão `Sincronizar Meu Estoque` + `Opções Avançadas` sob demanda | `0` valores inventados · foco imediato na ação principal | `before-workshop-1920.png` → `after-workshop-simple-zero-mock-1920.png` |
| **Pesquisa Inteligente (`/search`)** | `0` ações contextuais diretas nos cards; botão `/admin` exposto ao público | **`42` ações diretas visíveis** para `"Cokes"` (`Abrir`, `Planejar Craft`, `Grafo`, `Ver no Mapa`), contexto preservado em `sessionStorage`, `/admin` removido | `2 → 1 clique` até ação contextual · `0` exposição admin pública | `after-search-contextual-actions-1920.png` |
| **Jargão Técnico na UI Pública** | `"mock"` em `/craft/market`; `"server/kaos-server.mjs"` no modal de login | **0 rotas públicas com jargão técnico** | `100%` linguagem clara ao jogador | `ux-audit-after.json` (`publicRoutesWithJargon: []`) |
| **Recipes Crafter (`/side` e `/`)** | Layout V3 aprovado `1920×1080` zero-scroll | **100% preservado** (`0%` diff visual, `43` receitas, zero-scroll) | Regressão zero | `kaos-recipe-tracker.png` |

### Inventário Rastreável por Perfil (Quality Gate — Seção 11)
| Perfil | Fluxo Verificado | Pré-condição / Dados | Resultado Real | Status |
|---|---|---|---|---|
| **Visitante** | Portal → `Consultar ▾` (teclado + `Esc`) → Busca `"Cokes"` → Ação contextual → 4 idiomas (`pt-BR/en-US/ru-RU/es-ES`) | Sem login; 0 overflow em 4 viewports | 45/45 E2E ativos PASS · `0` violações `axe-core` WCAG 2.2 AA | **APROVADO** |
| **Visitante** | Recipes Crafter `/side` e `/` | 43 receitas locais | Zero-scroll `1920×1080` + `0%` regressão visual | **APROVADO** |
| **Jogador** | Craft Workshop Modo Simples → `+ Adicionar Receita` → `Opções Avançadas` | Estado inicial vazio (Zero Mock) | Grafo/Lista/Desfazer/JSON operacionais sem inventar preços | **APROVADO** |
| **Membro / CP Líder** | Acesso a `/clan` (somente leitura em webhooks) + isolamento multitenant | Sessão autenticada via `/api/auth/local-eval-session` | Bloqueio de escrita em comunicação oficial (`403` backend + aviso claro na UI) | **APROVADO** |
| **Líder do Clan** | Login → Reload `/clan` → Ativar perfil → Webhook Studio (Entidade Real Raid Boss + Discohook JSON + validação limites + confirmação) | Sessão HMAC `HttpOnly` validada em `/api/auth/me` | Sessão preservada, prévia real gerada, erros inline nos limites oficiais; envio real externo depende de credencial autorizada | **APROVADO** *(envio Discord externo aguarda credencial autorizada)* |
| **Administrador** | Menu `Administrar` exclusivo do admin → `/admin` (API Control Center, Map Manager, Fórmulas & Gatekeepers) | Sessão `admin` | Visível apenas para `admin`; `401/403` para demais perfis no backend | **APROVADO** |

### Limitações Declaradas dos Testes Automatizados
- Testes automatizados (Vitest, Node Test, Playwright e `axe-core`) validam integridade funcional, acessibilidade programática WCAG 2.2 AA, responsividade, permissões e zero regressão visual, **mas não substituem avaliação humana contínua de clareza editorial, ergonomia prolongada de jogo e testes de campo com jogadores reais em servidor ativo**.

Relacionados: [[Regras para Agentes KAOS]] · [[PROJECT-RULES]] · [[DECISIONS]] · [[Referencias Visuais]] · [[TEST-REPORT]]
