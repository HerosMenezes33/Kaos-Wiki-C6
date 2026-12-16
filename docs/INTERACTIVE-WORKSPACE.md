# KAOS Interactive Workspace (Master 6.2)

- **Rota:** `/workspace` (`src/modules/workspace/InteractiveWorkspace.tsx`)
- **Conceito:** Área de trabalho opcional inspirada nas janelas internas do Lineage II Interlude.
- **Janelas simultâneas:** `F1 Inventário`, `F2 Smart Farm`, `F3 World Map`, `F4 Equipamentos`, `F5 Smart Craft`, `F6 Bestiário Rápido`.
- **Recursos implementados:** Modo Encaixado (grade responsiva) e Modo Janelas Livres (arrastar + redimensionar), minimizar, fechar, elevação de foco (z-index), modo tela cheia, barra de atalhos L2 (`F1–F6`), salvamento automático (`kaos-atlas:workspace-layout:v1`) e restauração do layout padrão.
- **Responsividade & Acessibilidade:** Em telas `<= 1100px`, janelas livres degradam automaticamente para painéis empilhados sem perda de funcionalidade; validado com 0 violações `axe-core` nos 4 navegadores.
- **Evidência visual:** `Referencias/Master-6.2/mp62-interactive-workspace.png`.
