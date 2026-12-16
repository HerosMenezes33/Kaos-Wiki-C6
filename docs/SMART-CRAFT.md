# Smart Craft — Individual & CP

- **Implementação:** `src/lib/smartCraftEngine.ts` + aba **Smart Craft** em `/companion/craft` + módulo público `/craft`.
- **Recursos consolidados:**
  - Expansão recursiva completa de componentes intermediários e materiais base (`expandCraftTree`).
  - **Reserva de materiais sem dupla contabilização (`computeUnreservedInventory`):** materiais reservados em um projeto ativo são descontados automaticamente dos demais projetos.
  - **Separação custo por tentativa vs estimativa probabilística:** exibe custo fixo por tentativa e média probabilística com aviso explícito de que probabilidade não é garantia de sucesso.
  - Fila de projetos individuais e compartilhados com a CP (`scope: 'individual' | 'cp-shared'`), registro de sucesso/falha com consumo confirmado e integração automática com [[EVENT-ENGINE]] e [[SMART-FARM]].
  - **Smart Craft CP:** consolida apenas projetos explicitamente compartilhados, mantendo modelo de estoque flexível (`individual | híbrido | coletivo`).

Relacionados: [[SMART-FARM]] · [[CP-SYSTEM]] · [[EVENT-ENGINE]]
