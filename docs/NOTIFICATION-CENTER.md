# KAOS Notification Center & 3 Níveis de Feedback (Master 6.2)

- **Arquivos:** `src/lib/toastContext.tsx`, `src/components/ToastHost.tsx`, `src/lib/notificationEngine.ts`, `src/components/NotificationBell.tsx`.
- **3 Níveis distintos (Seção 17):**
  1. **Feedback instantâneo:** Toasts discretos fixos no canto inferior direito (`ToastHost`) sem deslocar o conteúdo da página, com pausa ao focar/passar o mouse e ação rápida opcional.
  2. **Notificações persistentes:** Sino global no cabeçalho para usuários autenticados com contador em tempo real, painel rápido e Central Completa (abas Não lidas, Todas, Arquivadas e Preferências).
  3. **Alertas importantes:** Classificação `important` para Raid Bosses, falhas de sincronização e eventos críticos.
- **9 Categorias:** Pessoal, Equipamentos, Crafting, Farm, Objetivos, CP, Clan, Comunicação, Sistema.
- **Agrupamento inteligente & Auditoria (Seção 18):** Múltiplos eventos `material_obtained` em janela de 30 min são consolidados em um único card resumo (`groupCount`). Arquivar uma notificação pessoal **nunca** remove o evento da trilha de auditoria em `eventEngine.ts`.
- **Evidência visual:** `Referencias/Master-6.2/mp62-notification-bell.png`.
