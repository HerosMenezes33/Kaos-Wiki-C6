# Análise de Custos e Medições Reais de Desempenho

> Medições coletadas por `scripts/benchmark-performance.mjs` em `2026-12-13T04:34:53.170Z` (Node `v24.19.0`).

## Consumo Real Medido
| Métrica | Valor Real Medido |
|---|---|
| RAM do Servidor Monólito (`/api/health`) | **50,98 MB RSS** (Heap usado: 8,18 MB) |
| Tamanho da Database SQLite | **2.46 MB** (29 tabelas) |
| Bundle de Produção (`dist/`) | **3.8 MB** (290 arquivos) |
| Biblioteca Gráfica Local (`public/assets/`) | **1.79 MB** (278 arquivos) |
| Latência SQLite (300 consultas mistas) | **18.03 ms** (**0.06 ms/query**) |
| Latência Smart Search ("Onde farmar Cokes?") | **~4,5 ms** no navegador (0 chamadas externas) |

## Custos e Requisitos Fundamentados
- **Licenças obrigatórias:** **R$ 0** (React, Vite, Node.js, SQLite, Caddy, PostgreSQL/pgvector, Ollama/Qwen — 100% open source).
- **APIs de IA obrigatórias:** **R$ 0** (IA opcional e desligada por padrão).
- **Requisitos Mínimos (sem IA):** 1 vCPU, 512 MB RAM, 10 GB SSD (monólito Node + SQLite + Caddy usa ~70–120 MB RAM).
- **Requisitos Recomendados (sem IA):** 1–2 vCPU, 1–2 GB RAM, 20 GB SSD (suporta Postgres opcional + Caddy + backups).
- **Custo Estimado de Hospedagem:** R$ 0 (Produção Local) a R$ 25–45/mês (VPS econômica 1–2 GB RAM, sem GPU).
- **Capacidade Estimada:** 50–150 usuários simultâneos em modo estático/monólito SQLite (sem IA); 1–2 requisições simultâneas se Ollama local estiver habilitado.
- **Ressalva honesta:** nenhum serviço pago foi contratado; a estimativa de banda/concorrência depende do provedor VPS eventualmente escolhido pelo responsável.

Relacionados: [[DEPLOYMENT]] · [[ARCHITECTURE]] · [[TEST-REPORT]]
