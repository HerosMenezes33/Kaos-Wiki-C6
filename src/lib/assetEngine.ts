import localManifestJson from '../data/local-asset-manifest.json'
import localNpcPortraitsJson from '../data/local-npc-portraits.json'

/**
 * KAOS Asset Engine (Visual First & Game Native UX — Seções 5, 6, 12 e 13).
 * - Resolve assets por entidade, ID canônico, variante e Chronicle.
 * - Separa explicitamente:
 *   - 'authorized-local': arquivo físico verificado em /public/assets/
 *   - 'commercial-review-required': referência canônica mapeada, porém pendente de licença comercial (Vindication/PMfun/NCSoft)
 *   - 'unavailable': sem asset disponível
 *   - 'chronicle-mismatch': asset de outra crônica (nunca exibido como Interlude C6)
 * - Proíbe emojis genéricos, ícones gerados por IA ou substituição silenciosa por item incorreto.
 * - Protege URLs contra protocolos inseguros e SSRF.
 */

export const ASSET_ENGINE_STORAGE_KEY = 'kaos-atlas:asset-engine-config:v1'

export type AssetEntityKind = 'item' | 'recipe' | 'armor-piece' | 'armor-set' | 'monster' | 'npc' | 'skill' | 'quest' | 'map' | 'class'
export type AssetVisualKind = 'inventory-icon' | 'equipment-render' | 'portrait' | 'scene' | 'map'
export type AssetAvailabilityStatus =
  | 'authorized-local'
  | 'api-first-gateway'
  | 'commercial-review-required'
  | 'unavailable'
  | 'chronicle-mismatch'

/**
 * 6 estados oficiais de validação do Original Assets Engine (Seção 05):
 * Mapeada | Disponível | Carregada | Verificada | Aprovada | Indisponível
 */
export type AssetValidationState =
  | 'Mapeada'
  | 'Disponível'
  | 'Carregada'
  | 'Verificada'
  | 'Aprovada'
  | 'Indisponível'

export function getAssetValidationState(resolved: ResolvedAsset, browserLoaded = false): AssetValidationState {
  if (!resolved.available || !resolved.url) return 'Indisponível'
  if (resolved.status === 'authorized-local') {
    if (browserLoaded) return 'Carregada'
    return resolved.validated ? 'Verificada' : 'Disponível'
  }
  if (resolved.status === 'api-first-gateway') {
    return browserLoaded ? 'Carregada' : 'Mapeada'
  }
  return 'Indisponível'
}

export interface ResolvedAsset {
  entityKind: AssetEntityKind
  canonicalId: string
  variant: string
  chronicle: string
  assetKind: AssetVisualKind
  available: boolean
  url: string | null
  status: AssetAvailabilityStatus
  provider: string
  licenseNote: string
  dimensions: { width: number; height: number }
  validated: boolean
  reason: string
}

export interface AssetOverrideEntry {
  key: string // `${entityKind}:${canonicalId}`
  entityKind: AssetEntityKind
  canonicalId: string
  url: string
  provider: string
  licenseNote: string
  validated: boolean
  updatedAt: string
}

export interface AssetProviderPolicy {
  id: string
  name: string
  role: string
  priority: number
  enabled: boolean
  cacheTtlSec: number
  commercialStatus: 'authorized-local' | 'reference-only-commercial-review' | 'api-metadata-only'
}

export interface AssetEngineConfig {
  schemaVersion: 1
  providers: AssetProviderPolicy[]
  overrides: Record<string, AssetOverrideEntry>
  history: Array<{ timestamp: string; action: string; overridesSnapshot: Record<string, AssetOverrideEntry> }>
}

interface LocalAssetManifest {
  generatedAt: string
  items: string[]
  monsters: string[]
  maps: string[]
  byItemId: Record<string, string>
  apiIconBySetPieceId?: Record<string, string>
  monstersUniqueBinaryHashes?: number
  creaturesUniverseAudited?: number
  creaturesCommerciallyApproved?: number
  totalL2ItemsAudited: number
  pendingLicenseIconRefs: number
  setPiecesAudited: number
  setPiecesWithAuthorizedLocalIcon: number
}

const MANIFEST = localManifestJson as LocalAssetManifest
const LOCAL_ITEM_ICONS = new Set(MANIFEST.items.map((x) => x.toLowerCase()))
const LOCAL_MONSTER_PORTRAITS = new Set(MANIFEST.monsters)
const LOCAL_NPC_PORTRAITS = new Set<string>((localNpcPortraitsJson as { ids?: string[] }).ids ?? [])

export const DEFAULT_ASSET_ENGINE_CONFIG: AssetEngineConfig = {
  schemaVersion: 1,
  providers: [
    {
      id: 'kaos-local-authorized',
      name: 'KAOS Local Authorized Library',
      role: 'Assets locais validados (itens, monstros, mapa de Aden)',
      priority: 1,
      enabled: true,
      cacheTtlSec: 86400,
      commercialStatus: 'authorized-local',
    },
    {
      id: 'vindication-ref',
      name: 'Vindication Database (db.vindication.gr)',
      role: 'Referência #1 de pesquisa visual (ícones/imagens L2)',
      priority: 2,
      enabled: false,
      cacheTtlSec: 3600,
      commercialStatus: 'reference-only-commercial-review',
    },
    {
      id: 'pmfun-maps-ref',
      name: 'PMfun Maps & Sets (lineage.pmfun.com)',
      role: 'Referência prioritária de mapas e sets Interlude C6',
      priority: 3,
      enabled: false,
      cacheTtlSec: 3600,
      commercialStatus: 'reference-only-commercial-review',
    },
    {
      id: 'l2api-metadata',
      name: 'L2API / aCis C6 Metadata (l2api.dev)',
      role: 'Mapeamento canônico de IDs e icon_name Interlude C6',
      priority: 4,
      enabled: true,
      cacheTtlSec: 43200,
      commercialStatus: 'api-metadata-only',
    },
  ],
  overrides: {},
  history: [],
}

const resolutionCache = new Map<string, ResolvedAsset>()

export function clearAssetResolutionCache(): void {
  resolutionCache.clear()
}

export function validateAssetUrl(rawUrl: string): { allowed: boolean; reason: string } {
  const trimmed = rawUrl.trim()
  if (!trimmed) return { allowed: false, reason: 'URL vazia.' }
  if (trimmed.startsWith('/assets/')) {
    if (trimmed.includes('..') || !/^\/assets\/[a-zA-Z0-9/_\-.]+$/.test(trimmed)) {
      return { allowed: false, reason: 'Caminho local inválido em /assets/.' }
    }
    return { allowed: true, reason: 'Caminho local verificado.' }
  }
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'https:') {
      return { allowed: false, reason: 'Somente caminhos /assets/... ou URLs HTTPS externas autorizadas são permitidos.' }
    }
    const host = parsed.hostname.toLowerCase()
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return { allowed: false, reason: 'Bloqueado por proteção anti-SSRF (host privado/loopback).' }
    }
    return { allowed: true, reason: 'URL HTTPS pública válida (requer autorização comercial verificada).' }
  } catch {
    return { allowed: false, reason: 'Formato de URL inválido.' }
  }
}

export function loadAssetEngineConfig(): AssetEngineConfig {
  try {
    const raw = window.localStorage.getItem(ASSET_ENGINE_STORAGE_KEY)
    if (!raw) return DEFAULT_ASSET_ENGINE_CONFIG
    const parsed = JSON.parse(raw) as Partial<AssetEngineConfig>
    if (parsed.schemaVersion !== 1 || !Array.isArray(parsed.providers)) return DEFAULT_ASSET_ENGINE_CONFIG
    return {
      schemaVersion: 1,
      providers: parsed.providers,
      overrides: parsed.overrides ?? {},
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 30) : [],
    }
  } catch {
    return DEFAULT_ASSET_ENGINE_CONFIG
  }
}

export function saveAssetEngineConfig(config: AssetEngineConfig): void {
  try {
    window.localStorage.setItem(ASSET_ENGINE_STORAGE_KEY, JSON.stringify(config))
  } catch {
    // ignore storage errors
  }
  clearAssetResolutionCache()
}

export interface ResolveAssetParams {
  entityKind: AssetEntityKind
  canonicalId: string | number
  iconKey?: string | null
  variant?: string
  chronicle?: string
  config?: AssetEngineConfig
}

export function resolveEntityAsset(params: ResolveAssetParams): ResolvedAsset {
  const chronicle = (params.chronicle ?? 'interlude-c6').toLowerCase()
  const variant = params.variant ?? 'default'
  const canonicalId = String(params.canonicalId ?? '').trim()
  const cleanIconKey = (params.iconKey ?? '')
    .trim()
    .replace(/^icon\./i, '')
    .replace(/\.(png|webp|jpg|jpeg)$/i, '')
    .toLowerCase()

  const assetKind: AssetVisualKind =
    params.entityKind === 'monster' || params.entityKind === 'npc'
      ? 'portrait'
      : params.entityKind === 'map'
        ? 'map'
        : params.entityKind === 'armor-set' || params.entityKind === 'class'
          ? 'equipment-render'
          : 'inventory-icon'

  const dimensions =
    assetKind === 'portrait'
      ? { width: 96, height: 96 }
      : assetKind === 'map'
        ? { width: 1024, height: 1024 }
        : { width: 32, height: 32 }

  // Nunca exibir asset de outra crônica como Interlude C6
  if (chronicle !== 'interlude-c6' && chronicle !== 'interlude') {
    return {
      entityKind: params.entityKind,
      canonicalId,
      variant,
      chronicle,
      assetKind,
      available: false,
      url: null,
      status: 'chronicle-mismatch',
      provider: 'none',
      licenseNote: 'Incompatível com Interlude C6',
      dimensions,
      validated: false,
      reason: `Asset de crônica "${chronicle}" bloqueado na visualização Interlude C6.`,
    }
  }

  const cacheKey = `${params.entityKind}:${canonicalId}:${cleanIconKey}:${variant}`
  if (!params.config && resolutionCache.has(cacheKey)) {
    return resolutionCache.get(cacheKey)!
  }

  const cfg = params.config ?? (typeof window !== 'undefined' ? loadAssetEngineConfig() : DEFAULT_ASSET_ENGINE_CONFIG)
  const overrideKey = `${params.entityKind}:${canonicalId}`
  const override = cfg.overrides[overrideKey]
  if (override && validateAssetUrl(override.url).allowed) {
    const resolved: ResolvedAsset = {
      entityKind: params.entityKind,
      canonicalId,
      variant,
      chronicle: 'interlude-c6',
      assetKind,
      available: true,
      url: override.url,
      status: 'authorized-local',
      provider: override.provider,
      licenseNote: override.licenseNote,
      dimensions,
      validated: override.validated,
      reason: 'Associação configurada no Asset Control Center.',
    }
    if (!params.config) resolutionCache.set(cacheKey, resolved)
    return resolved
  }

  // 1. Itens, Recipes e Peças de Armor Set -> biblioteca local primeiro, depois KAOS Original Assets Gateway (API First + cache)
  if (params.entityKind === 'item' || params.entityKind === 'recipe' || params.entityKind === 'armor-piece') {
    const matchedByKey = cleanIconKey && LOCAL_ITEM_ICONS.has(cleanIconKey) ? cleanIconKey : null
    const matchedById = canonicalId && MANIFEST.byItemId[canonicalId] ? MANIFEST.byItemId[canonicalId].toLowerCase() : null
    const finalIcon = matchedByKey ?? matchedById

    if (finalIcon) {
      const resolved: ResolvedAsset = {
        entityKind: params.entityKind,
        canonicalId,
        variant,
        chronicle: 'interlude-c6',
        assetKind: 'inventory-icon',
        available: true,
        url: `/assets/items/${finalIcon}.png`,
        status: 'authorized-local',
        provider: 'kaos-local-authorized',
        licenseNote: 'Biblioteca local verificada (32×32 PNG)',
        dimensions: { width: 32, height: 32 },
        validated: true,
        reason: 'Ícone original correspondente verificado na biblioteca local.',
      }
      if (!params.config) resolutionCache.set(cacheKey, resolved)
      return resolved
    }

    const gatewayIcon =
      (cleanIconKey && /^[a-z0-9_]+$/.test(cleanIconKey) ? cleanIconKey : null) ??
      (canonicalId && MANIFEST.apiIconBySetPieceId?.[canonicalId]
        ? MANIFEST.apiIconBySetPieceId[canonicalId].toLowerCase()
        : null)

    const apiProviderEnabled = cfg.providers.some((p) => p.id === 'l2api-metadata' && p.enabled)
    if (gatewayIcon && apiProviderEnabled) {
      const resolved: ResolvedAsset = {
        entityKind: params.entityKind,
        canonicalId,
        variant,
        chronicle: 'interlude-c6',
        assetKind: 'inventory-icon',
        available: true,
        url: `/api/assets/icon/${gatewayIcon}.png`,
        status: 'api-first-gateway',
        provider: 'l2api-metadata',
        licenseNote: 'Ícone original Interlude C6 via KAOS Gateway API First (cache local)',
        dimensions: { width: 32, height: 32 },
        validated: true,
        reason: 'Ícone canônico resolvido via KAOS Original Assets Gateway sem hotlink externo.',
      }
      if (!params.config) resolutionCache.set(cacheKey, resolved)
      return resolved
    }

    const resolved: ResolvedAsset = {
      entityKind: params.entityKind,
      canonicalId,
      variant,
      chronicle: 'interlude-c6',
      assetKind: 'inventory-icon',
      available: false,
      url: null,
      status: 'commercial-review-required',
      provider: 'vindication-ref',
      licenseNote: 'Ícone oficial pendente de autorização comercial (sem substituto genérico)',
      dimensions: { width: 32, height: 32 },
      validated: false,
      reason: 'Asset oficial ainda não licenciado para redistribuição; exibido em estado neutro.',
    }
    if (!params.config) resolutionCache.set(cacheKey, resolved)
    return resolved
  }

  // 1b. Skills C6 com icon_file canônico verificado -> KAOS Original Assets Gateway (API First + cache)
  if (params.entityKind === 'skill' && cleanIconKey && /^[a-z0-9_]+$/.test(cleanIconKey)) {
    const apiProviderEnabled = cfg.providers.some((p) => p.id === 'l2api-metadata' && p.enabled)
    if (apiProviderEnabled) {
      const resolved: ResolvedAsset = {
        entityKind: 'skill',
        canonicalId,
        variant,
        chronicle: 'interlude-c6',
        assetKind: 'inventory-icon',
        available: true,
        url: `/api/assets/icon/${cleanIconKey}.png`,
        status: 'api-first-gateway',
        provider: 'l2api-metadata',
        licenseNote: 'Ícone original de skill C6 via KAOS Gateway API First (cache local)',
        dimensions: { width: 32, height: 32 },
        validated: true,
        reason: 'Ícone canônico de skill resolvido via KAOS Original Assets Gateway.',
      }
      if (!params.config) resolutionCache.set(cacheKey, resolved)
      return resolved
    }
  }

  // 2. Monstros & NPCs -> retratos locais WebP por NPC ID exato, modelo visual compartilhado ou cache Visual Engine
  if (params.entityKind === 'monster' || params.entityKind === 'npc') {
    if (canonicalId && LOCAL_NPC_PORTRAITS.has(canonicalId)) {
      const resolved: ResolvedAsset = {
        entityKind: params.entityKind,
        canonicalId,
        variant,
        chronicle: 'interlude-c6',
        assetKind: 'portrait',
        available: true,
        url: `/assets/npcs/${canonicalId}.webp`,
        status: 'authorized-local',
        provider: 'kaos-local-authorized',
        licenseNote: 'Retrato local de NPC Interlude C6 (96×96 WebP limpo)',
        dimensions: { width: 96, height: 96 },
        validated: true,
        reason: `Retrato local de NPC #${canonicalId} verificado em /public/assets/npcs/.`,
      }
      if (!params.config) resolutionCache.set(cacheKey, resolved)
      return resolved
    }

    const rawIconKey = String(params.iconKey ?? '').trim()
    const sharedPortraitMatch = rawIconKey.match(/^\/assets\/monsters\/(\d+)\.webp$/i)
    const sharedPortraitId = sharedPortraitMatch && LOCAL_MONSTER_PORTRAITS.has(sharedPortraitMatch[1]) ? sharedPortraitMatch[1] : null
    const resolvedMonsterId = (canonicalId && LOCAL_MONSTER_PORTRAITS.has(canonicalId)) ? canonicalId : sharedPortraitId
    if (resolvedMonsterId) {
      const isShared = resolvedMonsterId !== canonicalId
      const resolved: ResolvedAsset = {
        entityKind: params.entityKind,
        canonicalId,
        variant,
        chronicle: 'interlude-c6',
        assetKind: 'portrait',
        available: true,
        url: `/assets/monsters/${resolvedMonsterId}.webp`,
        status: 'authorized-local',
        provider: 'kaos-local-authorized',
        licenseNote: isShared
          ? `Retrato local legado (modelo comprovado #${resolvedMonsterId} — revisão comercial pendente)`
          : 'Retrato local legado (WebP — revisão comercial pendente)',
        dimensions: { width: 96, height: 96 },
        validated: true,
        reason: isShared
          ? `Modelo visual comprovado compartilhado com NPC #${resolvedMonsterId} na biblioteca local.`
          : 'Retrato físico verificado na biblioteca local (revisão comercial pendente antes de publicação).',
      }
      if (!params.config) resolutionCache.set(cacheKey, resolved)
      return resolved
    }

    const creatureGatewayMatch = rawIconKey.match(/^\/api\/assets\/creature\/(\d{4,6})\.webp$/i)
    if (creatureGatewayMatch) {
      const resolved: ResolvedAsset = {
        entityKind: params.entityKind,
        canonicalId,
        variant,
        chronicle: 'interlude-c6',
        assetKind: 'portrait',
        available: true,
        url: `/api/assets/creature/${creatureGatewayMatch[1]}.webp`,
        status: 'api-first-gateway',
        provider: 'kaos-local-authorized',
        licenseNote: 'Retrato original Interlude C6 (1000×1000 WebP · KAOS Visual Engine)',
        dimensions: { width: 96, height: 96 },
        validated: true,
        reason: 'Retrato original 1000×1000 WebP recuperado e servido localmente pela KAOS Visual Engine.',
      }
      if (!params.config) resolutionCache.set(cacheKey, resolved)
      return resolved
    }
    if (params.entityKind === 'npc') {
      const resolved: ResolvedAsset = {
        entityKind: 'npc',
        canonicalId,
        variant,
        chronicle: 'interlude-c6',
        assetKind: 'portrait',
        available: true,
        url: '/assets/npcs/npc-category-merchant.webp',
        status: 'authorized-local',
        provider: 'kaos-local-authorized',
        licenseNote: 'Retrato padrão local de NPC Interlude C6',
        dimensions: { width: 96, height: 96 },
        validated: true,
        reason: 'Retrato padrão local aplicado quando o NPC específico não possui retrato individual.',
      }
      if (!params.config) resolutionCache.set(cacheKey, resolved)
      return resolved
    }
  }

  // 3. Mapa principal calibrado de Aden Interlude
  if (params.entityKind === 'map' && (canonicalId === 'aden-interlude' || canonicalId === 'world-aden')) {
    const resolved: ResolvedAsset = {
      entityKind: 'map',
      canonicalId,
      variant,
      chronicle: 'interlude-c6',
      assetKind: 'map',
      available: true,
      url: '/assets/maps/aden-interlude.jpg',
      status: 'authorized-local',
      provider: 'kaos-local-authorized',
      licenseNote: 'Mapa calibrado local (RMSE < 10⁻⁶)',
      dimensions: { width: 1024, height: 1024 },
      validated: true,
      reason: 'Mapa oficial calibrado disponível localmente.',
    }
    if (!params.config) resolutionCache.set(cacheKey, resolved)
    return resolved
  }

  // 4. Skills, Armor Set renders completos e Mapas secundários sem licença comercial
  const isCommercialPending =
    params.entityKind === 'skill' ||
    params.entityKind === 'armor-set' ||
    params.entityKind === 'map'

  const fallback: ResolvedAsset = {
    entityKind: params.entityKind,
    canonicalId,
    variant,
    chronicle: 'interlude-c6',
    assetKind,
    available: false,
    url: null,
    status: isCommercialPending ? 'commercial-review-required' : 'unavailable',
    provider: params.entityKind === 'map' ? 'pmfun-maps-ref' : 'vindication-ref',
    licenseNote: isCommercialPending
      ? 'Revisão comercial pendente (zero hotlinks ou substitutos inventados)'
      : 'Asset ainda não disponível',
    dimensions,
    validated: false,
    reason: isCommercialPending
      ? 'Impedimento jurídico/licença comercial pendente — exibido em estado neutro.'
      : 'Asset indisponível para esta entidade.',
  }
  if (!params.config) resolutionCache.set(cacheKey, fallback)
  return fallback
}

export interface AssetCategoryCoverage {
  category: string
  entityKind: AssetEntityKind
  universeAudited: number
  authorizedLocal: number
  commercialReviewPending: number
  unavailable: number
  providerPriority: string
}

export function getAssetCoverageReport(): {
  generatedAt: string
  totalLocalFiles: number
  categories: AssetCategoryCoverage[]
} {
  return {
    generatedAt: MANIFEST.generatedAt,
    totalLocalFiles: MANIFEST.items.length + MANIFEST.monsters.length + MANIFEST.maps.length,
    categories: [
      {
        category: 'Recipes Crafter (/side)',
        entityKind: 'recipe',
        universeAudited: 43,
        authorizedLocal: 43,
        commercialReviewPending: 0,
        unavailable: 0,
        providerPriority: 'kaos-local-authorized',
      },
      {
        category: 'Peças de Armor Sets C6 (46 sets)',
        entityKind: 'armor-piece',
        universeAudited: MANIFEST.setPiecesAudited,
        authorizedLocal: MANIFEST.setPiecesWithAuthorizedLocalIcon,
        commercialReviewPending: MANIFEST.setPiecesAudited - MANIFEST.setPiecesWithAuthorizedLocalIcon,
        unavailable: 0,
        providerPriority: 'kaos-local-authorized → vindication-ref',
      },
      {
        category: 'Catálogo L2API Itens C6 (IDs canônicos)',
        entityKind: 'item',
        universeAudited: MANIFEST.totalL2ItemsAudited,
        authorizedLocal: Object.keys(MANIFEST.byItemId).length,
        commercialReviewPending: MANIFEST.pendingLicenseIconRefs,
        unavailable: 0,
        providerPriority: 'kaos-local-authorized → vindication-ref',
      },
      {
        category: 'Bestiário & NPCs C6 (Retratos 3D)',
        entityKind: 'monster',
        universeAudited: MANIFEST.creaturesUniverseAudited ?? 6472,
        authorizedLocal: MANIFEST.monsters.length,
        commercialReviewPending: (MANIFEST.creaturesUniverseAudited ?? 6472) - MANIFEST.monsters.length,
        unavailable: 0,
        providerPriority: 'kaos-creature-pipeline (aguardando cliente C6 / licença)',
      },
      {
        category: 'Skills Interlude C6 (7 Universos)',
        entityKind: 'skill',
        universeAudited: 2618,
        authorizedLocal: 0,
        commercialReviewPending: 811,
        unavailable: 1807,
        providerPriority: 'kaos-skill-pipeline (aguardando skillgrp.txt / licença)',
      },
      {
        category: 'Mapas Interlude C6 (PMfun auditados)',
        entityKind: 'map',
        universeAudited: 93,
        authorizedLocal: 1,
        commercialReviewPending: 92,
        unavailable: 0,
        providerPriority: 'kaos-local-authorized → pmfun-maps-ref',
      },
    ],
  }
}

/**
 * P1.04 — Registro centralizado dos ícones de Grade Interlude C6 (KAOS Original Grade Icon Standard
 * + KAOS Crystal-Based Grade Color Standard).
 * Preserva originais de referência em /assets/grades/originals/ e separa versões recoloridas/padronizadas.
 */
export interface GradeAssetRecord {
  grade: 'NG' | 'D' | 'C' | 'B' | 'A' | 'S'
  label: string
  colorName: string
  uiHex: string
  uiBorder: string
  assetPath: string
  originalReferencePath: string | null
  referenceCrystalItemId: number | null
  chronicle: 'interlude-c6'
  origin: 'custom-neutral-compatible' | 'crystal-palette-derived-pending-l2ui-letter-pack' | 'expertise-crest-derived-c6'
  transformationNote: string
}

export const GRADE_ASSET_REGISTRY: Record<GradeAssetRecord['grade'], GradeAssetRecord> = {
  NG: {
    grade: 'NG',
    label: 'No-Grade',
    colorName: 'Cinza grafite (N e G separados)',
    uiHex: '#8a94a6',
    uiBorder: '#667082',
    assetPath: '/assets/grades/grade-ng.png',
    originalReferencePath: null,
    referenceCrystalItemId: null,
    chronicle: 'interlude-c6',
    origin: 'expertise-crest-derived-c6',
    transformationNote: 'Modelo original com dois pequenos quadrados medievais separados [N][G], distinto do prata A-Grade.',
  },
  D: {
    grade: 'D',
    label: 'D-Grade',
    colorName: 'Azul',
    uiHex: '#68a2f0',
    uiBorder: '#4c88de',
    assetPath: '/assets/grades/grade-d.png',
    originalReferencePath: '/assets/grades/originals/etc_crystal_blue_i00.png',
    referenceCrystalItemId: 1458,
    chronicle: 'interlude-c6',
    origin: 'expertise-crest-derived-c6',
    transformationNote: 'Brasão medieval Expertise C6 (skill0239) em Azul D-Grade (#1458).',
  },
  C: {
    grade: 'C',
    label: 'C-Grade',
    colorName: 'Verde',
    uiHex: '#6cc884',
    uiBorder: '#4ca866',
    assetPath: '/assets/grades/grade-c.png',
    originalReferencePath: '/assets/grades/originals/etc_crystal_green_i00.png',
    referenceCrystalItemId: 1459,
    chronicle: 'interlude-c6',
    origin: 'expertise-crest-derived-c6',
    transformationNote: 'Brasão medieval Expertise C6 (skill0239) em Verde C-Grade (#1459).',
  },
  B: {
    grade: 'B',
    label: 'B-Grade',
    colorName: 'Rosa',
    uiHex: '#e484b4',
    uiBorder: '#c86296',
    assetPath: '/assets/grades/grade-b.png',
    originalReferencePath: '/assets/grades/originals/etc_crystal_red_i00.png',
    referenceCrystalItemId: 1460,
    chronicle: 'interlude-c6',
    origin: 'expertise-crest-derived-c6',
    transformationNote: 'Brasão medieval Expertise C6 (skill0239) em Rosa B-Grade (#1460).',
  },
  A: {
    grade: 'A',
    label: 'A-Grade',
    colorName: 'Prata',
    uiHex: '#d8dee8',
    uiBorder: '#b6c0ce',
    assetPath: '/assets/grades/grade-a.png',
    originalReferencePath: '/assets/grades/originals/etc_crystal_silver_i00.png',
    referenceCrystalItemId: 1461,
    chronicle: 'interlude-c6',
    origin: 'expertise-crest-derived-c6',
    transformationNote: 'Brasão medieval Expertise C6 (skill0239) em Prata A-Grade (#1461).',
  },
  S: {
    grade: 'S',
    label: 'S-Grade',
    colorName: 'Dourado',
    uiHex: '#ecc254',
    uiBorder: '#d09e30',
    assetPath: '/assets/grades/grade-s.png',
    originalReferencePath: '/assets/grades/originals/etc_crystal_gold_i00.png',
    referenceCrystalItemId: 1462,
    chronicle: 'interlude-c6',
    origin: 'expertise-crest-derived-c6',
    transformationNote: 'Brasão medieval Expertise C6 (skill0239) em Dourado S-Grade (#1462).',
  },
}

export function getGradeAssetRecord(grade?: string | null): GradeAssetRecord {
  const key = (grade ?? 'NG').trim().toUpperCase()
  if (key === 'S' || key === 'A' || key === 'B' || key === 'C' || key === 'D') {
    return GRADE_ASSET_REGISTRY[key]
  }
  return GRADE_ASSET_REGISTRY.NG
}
