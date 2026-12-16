# KAOS Global Interaction Engine (Master 6.2)

- **Arquivos:** `src/lib/interactionEngine.ts`, `src/components/EntityActionMenu.tsx`, `src/components/CommandPalette.tsx`.
- **Padrão unificado:** Favoritos (`kaos-atlas:favorites:v1`), adição direta aos Objetivos do Personagem, envio de receitas ao Smart Craft Canvas, consulta de localização no Mapa/Smart Farm e payload de Drag & Drop (`application/x-kaos-entity`).
- **Acessibilidade obrigatória (Seções 07 & 32):** Nenhuma ação depende exclusivamente de hover ou botão direito; todas as ações estão expostas no botão explícito `Ações ▾` (teclado/toque) e no **KAOS Command Center (`Ctrl + K`)**.
- **Segurança no `Ctrl + K`:** `queryCommandPalette()` valida `canAccessPrivateArea(session)` **antes** de consultar personagens e objetivos privados; visitantes nunca recuperam registros privados (comprovado em `src/lib/master62.test.ts`).
- **Evidência visual:** `Referencias/Master-6.2/mp62-command-center.png`.
