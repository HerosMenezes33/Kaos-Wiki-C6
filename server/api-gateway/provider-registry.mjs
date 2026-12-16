import fs from 'node:fs'
import path from 'node:path'

/**
 * KAOS API Provider Registry — Configuração persistente e substituível em runtime
 * sem precisar reconstruir a aplicação.
 */

const CONFIG_PATH = path.resolve('database', 'api-providers.json')

export const DEFAULT_API_PROVIDERS = [
  {
    id: 'l2api-remote',
    name: 'L2API Public REST (Interlude C6 / aCis)',
    kind: 'data-api',
    adapter: 'l2api',
    enabled: true,
    priority: 1,
    baseUrl: 'https://l2api.dev/api/interlude',
    healthUrl: 'https://l2api.dev/api/openapi.json',
    chronicle: 'Interlude C6',
    cacheTtlSec: 600,
    timeoutMs: 3500,
    rateLimitPerMin: 45,
    license: 'MIT (esquema comunitário; dados derivados de aCis)',
    commercialRights: 'authorized-structured-data',
    status: 'configurado',
    notes: 'Fonte API First prioritária para consultas sob demanda; fallback automático para SQLite local em caso de indisponibilidade/offline.',
  },
  {
    id: 'l2tools-public-api',
    name: 'L2Tools Public OpenAPI 3.1 (Interlude C6 — NPCs, Soul Crystal & XP)',
    kind: 'data-api',
    adapter: 'l2tools',
    enabled: true,
    priority: 2,
    baseUrl: 'https://l2tools.org/api/v1/interlude',
    healthUrl: 'https://l2tools.org/openapi.json',
    chronicle: 'Interlude C6',
    cacheTtlSec: 900,
    timeoutMs: 4000,
    rateLimitPerMin: 30,
    license: 'API pública read-only documentada (OpenAPI 3.1 / robots.txt Allow /api/v1/); limite oficial 10 req/s',
    commercialRights: 'authorized-public-readonly-api',
    status: 'configurado',
    notes: 'Provedor independente para validação cruzada de NPCs, Soul Crystal (npcId) e curva de XP Interlude C6 sem baixar datasets massivos.',
  },
  {
    id: 'kaos-local-sqlite',
    name: 'KAOS Atlas Local SQLite (Próprio & Fallback)',
    kind: 'data-api',
    adapter: 'kaos-sqlite',
    enabled: true,
    priority: 3,
    baseUrl: 'local://sqlite/kaos-atlas',
    healthUrl: 'local://sqlite/kaos-atlas',
    chronicle: 'Interlude C6',
    cacheTtlSec: 120,
    timeoutMs: 500,
    rateLimitPerMin: 600,
    license: 'Próprio KAOS Atlas + datasets consolidados',
    commercialRights: 'project-owned-and-verified',
    status: 'operacional',
    notes: 'Armazena permanentemente dados exclusivos do projeto, dados de usuários, validações cruzadas e garante operação 100% offline.',
  },
  {
    id: 'vindication-assets',
    name: 'Vindication Database (Referência Visual Prioritária)',
    kind: 'asset-reference',
    adapter: 'reference-only',
    enabled: false,
    priority: 3,
    baseUrl: 'https://db.vindication.gr/pt/vindicationx4',
    healthUrl: 'https://db.vindication.gr/pt/vindicationx4/',
    chronicle: 'Interlude C6',
    cacheTtlSec: 3600,
    timeoutMs: 4000,
    rateLimitPerMin: 15,
    license: 'Referência pública; revisão de direitos comerciais obrigatória antes de uso em produção',
    commercialRights: 'commercial-review-required',
    status: 'desativado',
    notes: 'Prioridade #1 para pesquisa visual de ícones originais; desativada para carregamento externo automático até confirmação comercial.',
  },
  {
    id: 'pmfun-sets',
    name: 'PMfun Interlude (Validação Cruzada de Sets)',
    kind: 'cross-validation',
    adapter: 'reference-only',
    enabled: true,
    priority: 4,
    baseUrl: 'https://lineage.pmfun.com/list/set',
    healthUrl: 'https://lineage.pmfun.com/list/set',
    chronicle: 'Interlude C6',
    cacheTtlSec: 86400,
    timeoutMs: 4500,
    rateLimitPerMin: 10,
    license: 'Referência factual para validação cruzada',
    commercialRights: 'factual-cross-validation-only',
    status: 'configurado',
    notes: 'Utilizada exclusivamente para validação cruzada de bônus de Armor Sets sem sobrescrever a database.',
  },
  {
    id: 'linengine-reference',
    name: 'LinEngine Info (Validação Cruzada)',
    kind: 'cross-validation',
    adapter: 'reference-only',
    enabled: false,
    priority: 5,
    baseUrl: 'https://info.linengine.com',
    healthUrl: 'https://info.linengine.com/',
    chronicle: 'Interlude C6',
    cacheTtlSec: 86400,
    timeoutMs: 3500,
    rateLimitPerMin: 10,
    license: 'Referência factual',
    commercialRights: 'factual-cross-validation-only',
    status: 'indisponivel',
    notes: 'DNS ENOTFOUND registrado na auditoria; mantido desativado até voltar a responder.',
  },
]

export function loadApiProviders() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'))
      if (Array.isArray(parsed) && parsed.length > 0) {
        const existingIds = new Set(parsed.map((p) => p.id))
        const merged = [...parsed]
        for (const def of DEFAULT_API_PROVIDERS) {
          if (!existingIds.has(def.id)) merged.push(structuredClone(def))
        }
        return merged.sort((a, b) => a.priority - b.priority)
      }
    }
  } catch {
    // fallback para defaults
  }
  return structuredClone(DEFAULT_API_PROVIDERS).sort((a, b) => a.priority - b.priority)
}

export function saveApiProviders(providers) {
  const sorted = [...providers].sort((a, b) => a.priority - b.priority)
  fs.mkdirSync(path.dirname(CONFIG_PATH), { recursive: true })
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(sorted, null, 2), 'utf8')
  return sorted
}
