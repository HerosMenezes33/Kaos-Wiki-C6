# KAOS Player Hub & Reestruturação da Área Privada (Master 6.2)

- **Arquivos:** `src/modules/hub/PlayerHub.tsx`, `src/modules/companion/SmartCompanion.tsx`, `src/components/native/L2EquipmentSlots.tsx`, `src/components/native/L2InventoryGrid.tsx`.
- **Remoção de jargão de protótipo (Seção 03):** Eliminadas da interface final referências a `kaos-atlas:private:v1`, `VITE_DISCORD_CLIENT_ID`, `ÁREA PRIVADA ISOLADA (LOCAL)`, `Modo Local Offline` e exportação de backup em destaque no hero. Estados compreensíveis aplicados: `Conectado`, `Sincronizando…`, `Alterações salvas`, `Conexão indisponível`, `Não foi possível sincronizar`.
- **Navegação contextual (Seção 04):** Substituída a barra horizontal única por navegação lateral agrupada: **Início (Player Hub)**, **Meu Personagem**, **Minhas Ferramentas**, **Minha CP**, **Meu Clan** (somente autenticado) e **Minha Conta**.
- **Personalização:** Ordenação dos 6 cards do Player Hub (Equipamentos, Objetivos, Materiais Faltantes, Farm, Crafting, Notificações) com persistência e restauração padrão.
- **Evidências visuais:** `mp62-player-hub.png`, `mp62-equipment-slots.png`, `mp62-inventory-grid.png`, `mp62-mobile-hub.png`.
