/**
 * KAOS Atlas Live API Client (KAOS 9.0 — API First & Data Completeness First).
 * Conecta todos os módulos do frontend à KAOS API v1 (`/api/v1/interlude/*`) e
 * ao Gateway API First (`/api/gateway/interlude/*`), desbloqueando os 9.206 itens,
 * 3.150 monstros, 29.531 drops/spoils, 40.878 spawns e 2.651 skills (15.308 níveis),
 * com cache em memória, timeout e fallback transparente quando offline.
 */

export interface KaosApiCounts {
  items: number
  npcs: number
  monsters: number
  monstersCommon?: number
  raidBosses: number
  npcsNonMonster?: number
  dropsAndSpoils: number
  spawns: number
  skillLevels: number
  uniqueSkills: number
  playableSkills?: number
  playableSkillsWithIcons?: number
  recipes: number
  crafterCuratedRecipes?: number
  crafterCuratedSpawns?: number
  quests: number
  questsAcisSql?: number
  questsTotalSteps?: number
  questsVerifiedGuides?: number
  questsPartialGuides?: number
  questsArchivedIncompatible?: number
  classes: number
  armorSets: number
  armorSetsPmfun?: number
  armorSetPieces?: number
  mechanicsArticles?: number
  mechanicsCompatibleC6?: number
  calculatorsCount?: number
  hennas: number
  locations: number
  regions: number
  conflicts: number
  localMonsterPortraits?: number
}

export interface ApiItemRow {
  id: number
  slug: string
  name: string
  type: string
  grade: string
  weight: number | null
  price: number | null
  material: string | null
  bodypart: string | null
  p_atk: number | null
  m_atk: number | null
  p_def: number | null
  m_def: number | null
  icon_name: string | null
  icon_file: string | null
}

export interface ApiItemDetail {
  item: ApiItemRow
  droppedBy: Array<{ npc_id: number; npc_name: string; min_count: number; max_count: number; chance_pct: number }>
  spoiledBy: Array<{ npc_id: number; npc_name: string; min_count: number; max_count: number; chance_pct: number }>
  recipes: Array<{
    id: number
    recipe_item_id: number
    recipe_item_name: string
    product_item_id: number
    product_name: string
    product_grade?: string
    product_count?: number
    success_rate: number
    craft_level?: number
    mp_consume?: number
    is_dwarven?: number
    ingredients?: Array<{ itemId: number; name: string; count: number; icon_name?: string | null; icon_file?: string | null }>
  }>
  usedInRecipes?: Array<{
    id: number
    recipe_item_id: number
    recipe_item_name: string
    product_item_id: number
    product_name: string
    product_grade: string
    success_rate: number
    quantity: number
  }>
  provenance?: {
    itemId: number
    chronicle: string
    source: string
    tables: string[]
  }
}

export interface ApiRecipeSummary {
  id: number
  recipe_item_id: number
  recipe_item_name: string
  product_item_id: number
  product_name: string
  product_grade: string
  product_count: number
  success_rate: number
  craft_level: number
  mp_consume: number
  is_dwarven: number
  icon_file: string | null
  source: string
  ingredients: Array<{ itemId: number; name: string; count: number }>
}

export interface ApiRecipeDetail {
  recipe: ApiRecipeSummary & {
    product_icon_file?: string | null
    product_p_atk?: number | null
    product_m_atk?: number | null
    product_p_def?: number | null
  }
  ingredients: Array<{
    itemId: number
    name: string
    count: number
    type: string
    grade: string
    icon_file: string | null
    price: number | null
    isRecipeScroll: boolean
    isCraftable: boolean
    subRecipeId: number | null
    subRecipeItemId: number | null
    subRecipeSuccessRate: number | null
    dropCount: number
    spoilCount: number
    topSource: { method: 'Drop' | 'Spoil'; npcId: number; npcName: string; chancePct: number } | null
  }>
  intermediateRecipes: Array<{
    recipeId: number
    recipeItemId: number
    recipeItemName: string
    productItemId: number
    productName: string
    productCount: number
    successRate: number
    craftLevel: number
    totalNeeded: number
    craftsNeeded: number
    ingredients: Array<{ itemId: number; name: string; countPerCraft: number; icon_file: string | null }>
  }>
  baseMaterials: Array<{
    itemId: number
    name: string
    count: number
    grade: string
    icon_file: string | null
    isRecipeScroll: boolean
    dropCount: number
    spoilCount: number
    topSource: { method: 'Drop' | 'Spoil'; npcId: number; npcName: string; chancePct: number } | null
  }>
  recipeObtainment: {
    droppedBy: Array<{ npc_id: number; npc_name: string; chance_pct: number }>
    spoiledBy: Array<{ npc_id: number; npc_name: string; chance_pct: number }>
    dropCount: number
    spoilCount: number
  }
  provenance: {
    recipeId: number
    recipeItemId: number
    productItemId: number
    chronicle: string
    source: string
    tables: string[]
  }
}

export interface ApiSkillClassLink {
  classId: number
  className: string
  race: string
  professionLevel: number
  minPlayerLevel: number
  maxSkillLevel: number
}

export type ApiSkillCategory = 'player' | 'raid_boss' | 'monster' | 'npc' | 'item' | 'equipment' | 'event' | 'all'
export type ApiSkillDescriptionSource = 'official_verified' | 'structured_derived' | 'missing'

export interface ApiSkillNpcConsumer {
  id: number
  name: string
  level: number
  npcType: string
  isRaidBoss: boolean
  isMonster: boolean
  skillLevel: number
  portraitFile: string | null
}

export interface ApiRelatedSkill {
  skillId: number
  name: string
  category: ApiSkillCategory
  subCategory: string
  operateType: string
  iconFile: string | null
  maxLevel: number
  relationReason: string
}

export interface ApiSkillDetail {
  skillId: number
  name: string
  category?: ApiSkillCategory
  subCategory?: string
  isPlayable?: boolean
  usedByRaidBoss?: boolean
  minPlayerLevel?: number | null
  classes?: ApiSkillClassLink[]
  usedByNpcs?: ApiSkillNpcConsumer[]
  usedByNpcsTotal?: number
  relatedSkills?: ApiRelatedSkill[]
  chronicle?: string
  operateType: string
  iconFile?: string | null
  description: string | null
  descriptionSource?: ApiSkillDescriptionSource
  structuredSummaryPt?: string | null
  maxLevel: number
  levels: ApiSkillLevelRow[]
}

export interface ApiMonsterRow {
  id: number
  name: string
  title?: string | null
  npc_type?: string
  level: number
  hp: number | null
  mp: number | null
  exp: number | null
  sp: number | null
  p_atk: number | null
  m_atk: number | null
  p_def: number | null
  m_def: number | null
  atk_spd?: number | null
  aggro?: number | null
  aggro_range?: number | null
  is_monster?: number
  is_raid_boss: number
  drop_count?: number
  spoil_count?: number
  spawn_count?: number
  portrait_file?: string | null
  portrait_shared_from?: number | null
  race?: string | null
  hp_multiplier?: string | null
  ai_clan?: string | null
}

export interface ApiNpcEnriched {
  str: number | null
  int: number | null
  dex: number | null
  wit: number | null
  con: number | null
  men: number | null
  walkSpd: number | null
  runSpd: number | null
  crit: number | null
  hpRegen: number | null
  mpRegen: number | null
  aiClan: string | null
  aiSeedable: boolean
  race: string | null
  hpMultiplier: string | null
  resistances: Array<{ skillId: number; level: number; name: string; description: string }>
  vulnerabilities: Array<{ skillId: number; level: number; name: string; description: string }>
  skills: Array<{ skillId: number; level: number; name: string }>
  portraitFile: string | null
  portraitSharedFrom: number | null
}

export interface ApiCreatureModelMetadata {
  npcId: number
  entityBucket: 'monster' | 'raid_boss' | 'npc' | string
  idTemplate: number | null
  modelId: string | null
  npcClass: string | null
  mesh: string | null
  textures: string[]
  variantKey: string | null
  scale: number
  radius: number | null
  height: number | null
  rHand: number | null
  lHand: number | null
  portraitFile: string | null
  portraitThumbFile: string | null
  portraitCanonicalNpcId: number | null
  portraitSha256: string | null
  portraitDimensions: { width: number; height: number } | null
  modelIdentificationStatus: string
  assetRecoveryStatus: string
  licenseStatus: string
  sharingProof: string
  source: string
}

export interface ApiCreatureCoveragePayload {
  ok: boolean
  creatureCoverage: {
    generatedAt: string
    chronicle: string
    status: string
    honestyPolicy: string
    entities: { total: number; monstersCommon: number; raidBosses: number; npcsNonMonster: number }
    models: {
      totalUniqueModelsCatalogWide: number | null
      modelsIdentifiedFromClientNpcgrp: number
      uniqueModelsIdentifiedFromClientNpcgrp: number
      texturesIdentifiedFromClientNpcgrp: number
      entitiesUnidentifiedNeedingClientNpcgrp: number
      legacyLocalPhysicalFiles: number
      legacyLocalUniqueVisualHashes: number
      duplicateBinaryGroupsCount: number
      nameSimilarityGuessesActive: number
    }
    pipelineStages: {
      entitiesTotal: number
      modelsIdentified: number
      texturesIdentified: number
      physicalFilesRecoveredOnDisk: number
      corruptedPhysicalFiles: number
      portraitsProducedWebp: number
      entitiesMappedToPhysicalPortrait: number
      verifiedCanonicalIdCorrespondence: number
      commerciallyApprovedLicensed: number
      legacyLocalPendingCommercialReview: number
      licenseBlockedExternalSources: number
      entitiesStillWithoutImages: number
      physicalPortraitCoveragePct: number
      monstersCommonPortraitCoveragePct: number
      commercialLicenseCoveragePct: number
    }
    blockersAndOwnerChecklist: {
      isBlockedFor100Pct: boolean
      exactBlockers: string[]
      whatOwnerMustSupplyToUnlock100Pct: string[]
    }
  } | null
}

export interface ApiMonsterDetail {
  npc: ApiMonsterRow
  enriched?: ApiNpcEnriched | null
  creatureModel?: ApiCreatureModelMetadata | null
  drops: Array<{
    item_id: number
    item_name: string
    min_count: number
    max_count: number
    chance_pct: number
    kind: string
    icon_name?: string | null
    icon_file?: string | null
    item_type?: string | null
    item_grade?: string | null
    linked_recipe_id?: number | null
    linked_recipe_name?: string | null
  }>
  spoils: Array<{
    item_id: number
    item_name: string
    min_count: number
    max_count: number
    chance_pct: number
    kind: string
    icon_name?: string | null
    icon_file?: string | null
    item_type?: string | null
    item_grade?: string | null
    linked_recipe_id?: number | null
    linked_recipe_name?: string | null
  }>
  spawnsCount: number
  spawns: Array<{ x: number; y: number; z: number; respawn_delay: number }>
  relatedQuests?: Array<{ id: number; slug: string; name: string; minLevel: number | null; role: string }>
  provenance?: { npcId: number; chronicle: string; source: string; tables: string[] }
}

export interface ApiSkillSummary {
  skill_id: number
  name: string
  category?: ApiSkillCategory
  sub_category?: string
  is_playable?: number
  used_by_raid_boss?: number
  description_source?: ApiSkillDescriptionSource
  structured_summary_pt?: string | null
  min_player_level?: number | null
  classes?: ApiSkillClassLink[]
  chronicle?: string
  max_level: number
  min_magic_level: number | null
  mp_consume: number | null
  cast_range: number | null
  hit_time: number | null
  reuse_delay: number | null
  power: number | null
  skill_type: string | null
  operate_type: 'OP_ACTIVE' | 'OP_PASSIVE' | 'OP_TOGGLE' | string
  is_magic: number | null
  target: string | null
  icon_file: string | null
  description: string | null
}

export interface ApiSkillLevelRow {
  skill_id: number
  level: number
  name: string
  operate_type: string
  magic_level: number | null
  mp_consume: number | null
  cast_range: number | null
  hit_time: number | null
  reuse_delay: number | null
  power: number | null
  skill_type: string | null
  target: string | null
  description: string | null
}

const memCache = new Map<string, { at: number; data: unknown }>()
const CACHE_TTL_MS = 60_000

async function fetchJsonCached<T>(url: string, signal?: AbortSignal): Promise<T | null> {
  const hit = memCache.get(url)
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
    return hit.data as T
  }
  try {
    const resp = await fetch(url, { signal })
    if (!resp.ok) return null
    const json = (await resp.json()) as T
    memCache.set(url, { at: Date.now(), data: json })
    return json
  } catch {
    return null
  }
}

export async function fetchKaosApiCounts(signal?: AbortSignal): Promise<KaosApiCounts | null> {
  const res = await fetchJsonCached<{ ok?: boolean; counts?: KaosApiCounts }>('/api/v1/interlude', signal)
  return res?.ok && res.counts ? res.counts : null
}

export async function fetchApiItems(
  params: { q?: string; grade?: string; type?: string; limit?: number; offset?: number },
  signal?: AbortSignal,
): Promise<{ total: number; items: ApiItemRow[] } | null> {
  const qs = new URLSearchParams()
  if (params.q) qs.set('q', params.q)
  if (params.grade) qs.set('grade', params.grade)
  if (params.type) qs.set('type', params.type)
  qs.set('limit', String(params.limit ?? 24))
  qs.set('offset', String(params.offset ?? 0))
  const res = await fetchJsonCached<{ ok?: boolean; total?: number; items?: ApiItemRow[] }>(
    `/api/v1/interlude/items?${qs.toString()}`,
    signal,
  )
  return res?.ok && Array.isArray(res.items) ? { total: res.total ?? res.items.length, items: res.items } : null
}

export async function fetchApiItemDetail(idOrSlug: number | string, signal?: AbortSignal): Promise<ApiItemDetail | null> {
  const res = await fetchJsonCached<{ ok?: boolean } & ApiItemDetail>(
    `/api/v1/interlude/items/${encodeURIComponent(String(idOrSlug))}`,
    signal,
  )
  return res?.ok && res.item ? res : null
}

export async function fetchApiMonsters(
  params: {
    q?: string
    minLevel?: number
    maxLevel?: number
    hasSpoil?: boolean
    raidOnly?: boolean
    nonMonsterOnly?: boolean
    hasPortrait?: boolean
    material?: string
    sort?: 'level' | 'exp' | 'sp' | 'adena' | 'portrait'
    limit?: number
    offset?: number
  },
  signal?: AbortSignal,
): Promise<{ total: number; items: ApiMonsterRow[] } | null> {
  const qs = new URLSearchParams()
  if (params.q) qs.set('q', params.q)
  if (params.minLevel) qs.set('minLevel', String(params.minLevel))
  if (params.maxLevel) qs.set('maxLevel', String(params.maxLevel))
  if (params.hasSpoil) qs.set('hasSpoil', '1')
  if (params.raidOnly) qs.set('raidOnly', '1')
  if (params.nonMonsterOnly) qs.set('nonMonsterOnly', '1')
  if (params.hasPortrait) qs.set('hasPortrait', '1')
  if (params.material) qs.set('material', params.material)
  if (params.sort) qs.set('sort', params.sort)
  qs.set('limit', String(params.limit ?? 24))
  qs.set('offset', String(params.offset ?? 0))
  const endpoint = params.nonMonsterOnly ? '/api/v1/interlude/npcs' : '/api/v1/interlude/monsters'
  const res = await fetchJsonCached<{ ok?: boolean; total?: number; items?: ApiMonsterRow[] }>(
    `${endpoint}?${qs.toString()}`,
    signal,
  )
  return res?.ok && Array.isArray(res.items) ? { total: res.total ?? res.items.length, items: res.items } : null
}

export async function fetchApiMonsterDetail(idOrSlug: number | string, signal?: AbortSignal): Promise<ApiMonsterDetail | null> {
  const res = await fetchJsonCached<{ ok?: boolean } & ApiMonsterDetail>(
    `/api/v1/interlude/monsters/${encodeURIComponent(String(idOrSlug))}`,
    signal,
  )
  return res?.ok && res.npc ? res : null
}

export async function fetchApiSkills(
  params: {
    q?: string
    operateType?: '' | 'OP_ACTIVE' | 'OP_PASSIVE' | 'OP_TOGGLE'
    category?: ApiSkillCategory
    subCategory?: string
    classId?: number | null
    limit?: number
    offset?: number
  },
  signal?: AbortSignal,
): Promise<{
  total: number
  items: ApiSkillSummary[]
  categoryCounts?: Record<string, number>
  playerSubCategoryCounts?: Record<string, number>
} | null> {
  const qs = new URLSearchParams()
  if (params.q) qs.set('q', params.q)
  if (params.operateType) qs.set('operateType', params.operateType)
  if (params.category && params.category !== 'all') qs.set('category', params.category)
  if (params.subCategory && params.subCategory !== 'all') qs.set('subCategory', params.subCategory)
  if (params.classId !== undefined && params.classId !== null && params.classId >= 0) qs.set('classId', String(params.classId))
  qs.set('limit', String(params.limit ?? 24))
  qs.set('offset', String(params.offset ?? 0))
  const res = await fetchJsonCached<{
    ok?: boolean
    total?: number
    items?: ApiSkillSummary[]
    categoryCounts?: Record<string, number>
    playerSubCategoryCounts?: Record<string, number>
  }>(`/api/v1/interlude/skills?${qs.toString()}`, signal)
  return res?.ok && Array.isArray(res.items)
    ? {
        total: res.total ?? res.items.length,
        items: res.items,
        categoryCounts: res.categoryCounts,
        playerSubCategoryCounts: res.playerSubCategoryCounts,
      }
    : null
}

export async function fetchApiSkillDetail(idOrSlug: number | string, signal?: AbortSignal): Promise<ApiSkillDetail | null> {
  const res = await fetchJsonCached<{ ok?: boolean } & ApiSkillDetail>(
    `/api/v1/interlude/skills/${encodeURIComponent(String(idOrSlug))}`,
    signal,
  )
  return res?.ok && Array.isArray(res.levels) ? res : null
}

export async function fetchApiSkillLevels(skillId: number | string, signal?: AbortSignal): Promise<ApiSkillLevelRow[] | null> {
  const res = await fetchApiSkillDetail(skillId, signal)
  return res ? res.levels : null
}

export async function fetchApiRecipes(
  params: { q?: string; grade?: string; limit?: number; offset?: number },
  signal?: AbortSignal,
): Promise<{ total: number; items: ApiRecipeSummary[] } | null> {
  const qs = new URLSearchParams()
  if (params.q) qs.set('q', params.q)
  if (params.grade) qs.set('grade', params.grade)
  qs.set('limit', String(params.limit ?? 30))
  qs.set('offset', String(params.offset ?? 0))
  const res = await fetchJsonCached<{ ok?: boolean; total?: number; items?: ApiRecipeSummary[] }>(
    `/api/v1/interlude/recipes?${qs.toString()}`,
    signal,
  )
  return res?.ok && Array.isArray(res.items) ? { total: res.total ?? res.items.length, items: res.items } : null
}

export async function fetchApiRecipeDetail(idOrKey: number | string, signal?: AbortSignal): Promise<ApiRecipeDetail | null> {
  const res = await fetchJsonCached<{ ok?: boolean } & ApiRecipeDetail>(
    `/api/v1/interlude/recipes/${encodeURIComponent(String(idOrKey))}`,
    signal,
  )
  return res?.ok && res.recipe ? res : null
}

export function formatOperateTypePt(op: string): 'Ativa' | 'Passiva' | 'Toggle' {
  if (op === 'OP_ACTIVE') return 'Ativa'
  if (op === 'OP_TOGGLE') return 'Toggle'
  return 'Passiva'
}

export interface ApiClassRow {
  id: number
  slug: string
  name: string
  race: string
  type: string
  profession_level: number
  parent_class_id: number | null
  skills_count: number
}

export async function fetchApiClasses(signal?: AbortSignal): Promise<ApiClassRow[] | null> {
  const res = await fetchJsonCached<{ ok?: boolean; items?: ApiClassRow[] }>('/api/v1/interlude/classes', signal)
  return res?.ok && Array.isArray(res.items) ? res.items : null
}

/**
 * Constrói relações pai → filho preservando estritamente id === 0 (Human Fighter → Warrior parent_class_id === 0).
 * Nunca usa teste truthy em parent_class_id!
 */
export function buildClassTransferGraph(classes: ApiClassRow[]): {
  roots: ApiClassRow[]
  childrenByParentId: Map<number, ApiClassRow[]>
} {
  const childrenByParentId = new Map<number, ApiClassRow[]>()
  const roots: ApiClassRow[] = []
  for (const cls of classes) {
    if (cls.parent_class_id === null || cls.parent_class_id === undefined) {
      roots.push(cls)
    } else {
      const list = childrenByParentId.get(cls.parent_class_id) ?? []
      list.push(cls)
      childrenByParentId.set(cls.parent_class_id, list)
    }
  }
  return { roots, childrenByParentId }
}

export function classifyItemRolePt(item: { name: string; type: string; grade?: string | null }): string {
  const n = item.name.toLowerCase()
  if (n.startsWith('recipe:')) return 'Item Receita'
  if (n.includes('compressed package')) return 'Pacote'
  if (n.includes('soulshot') || n.includes('spiritshot')) return 'Consumível (Shot)'
  if (item.type === 'weapon') return 'Arma'
  if (item.type === 'armor') return 'Armadura / Joia'
  if (item.type === 'etcitem') return 'Material / Etc'
  return item.type
}

export type QuestFamilyId = 'starter' | 'class' | 'access' | 'equipment' | 'clan' | 'repeatable' | 'general'
export type QuestGuideStatus = 'verified-playable' | 'partial-gap' | 'local-review-only'

export type QuestEditorialStatus = 'verified-guide' | 'partial-guide' | 'in-validation' | 'incompatible'

export interface ReconciledQuestStep {
  order: number
  actionKind?: string
  title: string
  clientTitleEn: string
  summary: string
  howToReachPt?: string
  whatToDoPt?: string
  nextActionPt?: string
  dialogueHintPt?: string | null
  branchNotePt?: string | null
  completionNpcId: number | null
  completionNpcName: string | null
  completionNpcTitle?: string | null
  completionNpcPortrait?: string | null
  completionNpcCoords?: { x: number; y: number; z?: number } | null
  locations: string[]
  quantities: Array<{ quantity: number; label: string }>
  stepMonsters?: Array<{
    id: number
    name: string
    level: number | null
    isRaidBoss?: boolean
    portrait?: string | null
    localPortrait?: string | null
    coords?: { x: number; y: number; z?: number } | null
  }>
  stepItems?: Array<{
    id: number
    name: string
    icon?: string | null
    quantity?: number | null
  }>
  locationScreenshotStatus?: string
  verifiedFromClient: boolean
}

export interface ReconciledQuestNpc {
  id: number
  name: string
  title: string | null
  isStart?: boolean
  portrait?: string | null
  spawn: { x: number; y: number; z: number; spawnCount: number } | null
}

export interface ReconciledQuestMonster {
  id: number
  monsterId: string
  name: string
  level: number | null
  isRaidBoss: boolean
  localPortrait?: string | null
  spawn: { x: number; y: number; z: number; spawnCount: number } | null
}

export interface ReconciledQuestItem {
  id: number
  name: string
  type: string
  grade: string | null
  icon: string | null
}

export interface ReconciledQuestReward {
  itemId: string | null
  gameItemId: number | null
  name: string
  quantity: number | null
  type: string
  grade?: string | null
  itemType?: string | null
  rewardKind?: 'guaranteed' | 'random' | 'selectable' | 'unlock'
  guaranteed: boolean
  icon: string | null
  note?: string | null
  source: string
}

export interface ReconciledQuestEditorialMeta {
  stepsTotal: number
  stepsWithVerifiedCoords: number
  locationScreenshotsAvailable: number
  locationScreenshotsPending: number
  screenshotGapNote?: string
}

export interface ReconciledQuestDivergence {
  field: string
  acisValue: unknown
  l2ServeraValue: unknown
  note: string
}

export type QuestVisualType = 'class_transfer' | 'special' | 'material' | 'normal'
export type RaceEligibilityStatus = 'universal' | 'specific' | 'unknown'

export interface ReconciledQuestSummary {
  id: number
  questId: string
  slug: string
  name: string
  nameEn: string
  family: QuestFamilyId
  familyLabelPt: string
  category: string
  questType?: QuestVisualType
  classTransferStage?: 1 | 2 | 3 | null
  minLevel: number | null
  maxLevel: number | null
  repeatable: boolean
  raceRestriction: string
  eligibleRaces?: string[]
  eligibleClasses?: string[]
  raceEligibilityStatus?: RaceEligibilityStatus
  classEligibilityStatus?: RaceEligibilityStatus
  classificationSource?: string | null
  classificationVerified?: boolean
  classRestrictions?: number[]
  classRestrictionLabel?: string
  startingNpc: string | null
  startingNpcId: number | null
  startingNpcPortrait?: string | null
  startingLocation: string | null
  startingCoords?: { x: number; y: number; z?: number } | null
  stepsCount: number
  monstersCount: number
  rewardsCount: number
  rewards: ReconciledQuestReward[]
  rewardSummaryText?: string | null
  rewardsVerified?: boolean
  guideStatus: QuestGuideStatus
  editorialStatus?: QuestEditorialStatus
  editorialMeta?: ReconciledQuestEditorialMeta | null
  reconciliationStatus: 'triple-confirmed' | 'l2-servera-and-client' | 'local-acis-only-review'
  divergencesCount: number
  gaps: string[]
  sourceUrl: string
}

export interface ReconciledQuestDetail {
  id: string
  legacySlugId: string
  gameQuestId: number
  slug: string
  nameEn: string
  namePt: string
  family: QuestFamilyId
  familyLabelPt: string
  category: string
  questType?: QuestVisualType
  classTransferStage?: 1 | 2 | 3 | null
  minLevel: number | null
  maxLevel: number | null
  repeatable: boolean
  raceRestriction: string
  eligibleRaces?: string[]
  eligibleClasses?: string[]
  raceEligibilityStatus?: RaceEligibilityStatus
  classEligibilityStatus?: RaceEligibilityStatus
  classificationSource?: string | null
  classificationVerified?: boolean
  classRestrictions: number[]
  startingNpc: string | null
  startingNpcId: number | null
  startingNpcs: ReconciledQuestNpc[]
  startingLocation: string | null
  startingCoords: { x: number; y: number; z: number } | null
  objectivePt?: string
  summaryPt: string
  requirements: string[]
  requirementsVerified: boolean
  decisionsAndBranches?: string[]
  steps: ReconciledQuestStep[]
  involvedNpcs: ReconciledQuestNpc[]
  monsters: ReconciledQuestMonster[]
  questItems: ReconciledQuestItem[]
  rewards: ReconciledQuestReward[]
  rewardSummaryText: string | null
  rewardsVerified: boolean
  relatedTools: Array<{ label: string; route: string }>
  reconciliationStatus: 'triple-confirmed' | 'l2-servera-and-client' | 'local-acis-only-review'
  guideStatus: QuestGuideStatus
  editorialStatus?: QuestEditorialStatus
  editorialMeta?: ReconciledQuestEditorialMeta | null
  sources: string[]
  divergences: ReconciledQuestDivergence[]
  gaps: string[]
  sourceId: string
  sourceUrl: string
  chronicle: string
}

export interface ReconciledQuestsBundle {
  schemaVersion: number
  chronicle: string
  summary: {
    totalReconciledIds: number
    tripleConfirmed: number
    l2ServeraAndClientOnly: number
    localAcisAndClientOnly: number
    totalRealSteps: number
    guideStatusCounts: Record<QuestGuideStatus, number>
  }
  quests: ReconciledQuestDetail[]
}

let cachedOfflineQuestsBundle: ReconciledQuestsBundle | null = null

export async function loadOfflineQuestsBundle(): Promise<ReconciledQuestsBundle> {
  if (!cachedOfflineQuestsBundle) {
    const mod = await import('../data/quests-reconciled.json')
    cachedOfflineQuestsBundle = (mod.default ?? mod) as unknown as ReconciledQuestsBundle
  }
  return cachedOfflineQuestsBundle
}

export async function fetchApiQuests(
  params?: {
    q?: string
    family?: string
    questType?: QuestVisualType
    race?: string
    guideStatus?: string
    editorialStatus?: string
    reward?: string
    rewardKind?: string
    repeatable?: boolean
    limit?: number
    offset?: number
  },
  signal?: AbortSignal,
): Promise<{ total: number; catalogTotal: number; items: ReconciledQuestSummary[]; offlineFallback: boolean; error?: string | null }> {
  const qs = new URLSearchParams()
  if (params?.q) qs.set('q', params.q)
  if (params?.family) qs.set('family', params.family)
  if (params?.questType) qs.set('questType', params.questType)
  if (params?.race) qs.set('race', params.race)
  if (params?.guideStatus) qs.set('guideStatus', params.guideStatus)
  if (params?.editorialStatus) qs.set('editorialStatus', params.editorialStatus)
  if (params?.reward) qs.set('reward', params.reward)
  if (params?.rewardKind) qs.set('rewardKind', params.rewardKind)
  if (params?.repeatable) qs.set('repeatable', 'true')
  qs.set('limit', String(params?.limit ?? 400))
  qs.set('offset', String(params?.offset ?? 0))

  const res = await fetchJsonCached<{
    ok?: boolean
    total?: number
    catalogTotal?: number
    items?: ReconciledQuestSummary[]
  }>(`/api/v1/interlude/quests?${qs.toString()}`, signal)

  if (res?.ok && Array.isArray(res.items) && (res.items.length === 0 || 'rewards' in res.items[0])) {
    return {
      total: res.total ?? res.items.length,
      catalogTotal: res.catalogTotal ?? res.items.length,
      items: res.items,
      offlineFallback: false,
      error: null,
    }
  }

  // Fallback 100% offline usando o bundle reconciliado lazy-loaded
  try {
    const bundle = await loadOfflineQuestsBundle()
    const items: ReconciledQuestSummary[] = bundle.quests.map((quest) => ({
      id: quest.gameQuestId,
      questId: quest.id,
      slug: quest.slug,
      name: quest.nameEn,
      nameEn: quest.nameEn,
      family: quest.family,
      familyLabelPt: quest.familyLabelPt,
      category: quest.category,
      questType: quest.questType ?? 'normal',
      classTransferStage: quest.classTransferStage ?? null,
      minLevel: quest.minLevel,
      maxLevel: quest.maxLevel,
      repeatable: quest.repeatable,
      raceRestriction: quest.raceRestriction,
      eligibleRaces: quest.eligibleRaces ?? [],
      eligibleClasses: quest.eligibleClasses ?? [],
      raceEligibilityStatus: quest.raceEligibilityStatus ?? 'unknown',
      classEligibilityStatus: quest.classEligibilityStatus ?? 'unknown',
      classificationSource: quest.classificationSource ?? null,
      classificationVerified: Boolean(quest.classificationVerified),
      classRestrictions: quest.classRestrictions ?? [],
      classRestrictionLabel: (quest as { classRestrictionLabel?: string }).classRestrictionLabel ?? 'Todas',
      startingNpc: quest.startingNpc,
      startingNpcId: quest.startingNpcId,
      startingNpcPortrait: quest.startingNpcs?.[0]?.portrait ?? null,
      startingLocation: quest.startingLocation,
      startingCoords: quest.startingCoords ?? null,
      stepsCount: quest.steps.length,
      monstersCount: quest.monsters.length,
      rewardsCount: quest.rewards.length,
      rewards: quest.rewards || [],
      rewardSummaryText: quest.rewardSummaryText ?? null,
      rewardsVerified: Boolean(quest.rewardsVerified),
      guideStatus: quest.guideStatus,
      editorialStatus: quest.editorialStatus ?? 'partial-guide',
      editorialMeta: quest.editorialMeta ?? null,
      reconciliationStatus: quest.reconciliationStatus,
      divergencesCount: quest.divergences.length,
      gaps: quest.gaps,
      sourceUrl: quest.sourceUrl,
    }))
    return { total: items.length, catalogTotal: items.length, items, offlineFallback: true, error: null }
  } catch (err) {
    return {
      total: 0,
      catalogTotal: 0,
      items: [],
      offlineFallback: true,
      error: err instanceof Error ? err.message : 'Falha ao carregar o catálogo de quests Interlude C6.',
    }
  }
}

export async function fetchApiQuestDetail(
  idOrSlug: string | number,
  signal?: AbortSignal,
): Promise<{ quest: ReconciledQuestDetail | null; offlineFallback: boolean }> {
  const key = String(idOrSlug).trim()
  const res = await fetchJsonCached<{ ok?: boolean; quest?: ReconciledQuestDetail }>(
    `/api/v1/interlude/quests/${encodeURIComponent(key)}`,
    signal,
  )
  if (res?.ok && res.quest && Array.isArray(res.quest.steps)) {
    return { quest: res.quest, offlineFallback: false }
  }
  const bundle = await loadOfflineQuestsBundle()
  const found = /^\d+$/.test(key)
    ? bundle.quests.find((q) => q.gameQuestId === Number(key)) ?? null
    : bundle.quests.find((q) => q.slug.toLowerCase() === key.toLowerCase() || q.id === key || q.legacySlugId === key) ?? null
  return { quest: found, offlineFallback: true }
}

export interface ApiSkillUniverseStats {
  skillIdIdentified: number
  iconRefIdentified: number
  iconSharedFromSkillgrp: number
  physicalFilePresent: number
  physicalFileValidMagicAndDimensions: number
  canonicalCorrespondenceVerified: number
  commerciallyApprovedLicensed: number
  missingIconRef: number
  descriptions: {
    officialVerified: number
    structuredDerived: number
    missing: number
  }
}

export interface ApiSkillsCoveragePayload {
  ok: boolean
  skillsCoverage: {
    generatedAt: string
    chronicle: string
    status: string
    honestyPolicy: string
    universes: Record<string, ApiSkillUniverseStats>
    classificationAudit: {
      raidBossExclusiveSkills: number
      literalNoneDescriptionRowsCleaned: number
      unprovenSharedIconsReverted: number
      encodingAnomalies: { cyrillicAnomalies: number; mojibakeAnomalies: number }
    }
    blockersAndOwnerChecklist: {
      isBlockedFor100Pct: boolean
      exactBlockers: string[]
      whatOwnerMustSupplyToUnlock100Pct: string[]
    }
  } | null
}

const TARGET_PT_MAP: Record<string, string> = {
  TARGET_ONE: 'Alvo Único',
  TARGET_SELF: 'Próprio',
  TARGET_AURA: 'Área ao Redor',
  TARGET_AREA: 'Área no Alvo',
  TARGET_PARTY: 'Grupo (Party)',
  TARGET_CLAN: 'Clã',
  TARGET_PET: 'Pet / Summon',
  TARGET_UNDEAD: 'Morto-Vivo',
  TARGET_OWNER_PET: 'Dono do Pet',
  TARGET_FRONT_AREA: 'Área Frontal',
  TARGET_NONE: 'Sem Alvo',
  TARGET_CORPSE_MOB: 'Cadáver (Monstro)',
  TARGET_ALLY: 'Aliança',
  TARGET_AURA_UNDEAD: 'Mortos-Vivos ao Redor',
  TARGET_AREA_CORPSE_MOB: 'Cadáveres em Área',
  TARGET_UNLOCKABLE: 'Baú / Porta',
  TARGET_CORPSE_PLAYER: 'Jogador Abatido',
  TARGET_ENEMY_SUMMON: 'Summon Inimigo',
  TARGET_AREA_SUMMON: 'Área do Summon',
  TARGET_PARTY_MEMBER: 'Membro do Grupo',
  TARGET_CORPSE: 'Cadáver',
  TARGET_GROUND: 'Solo',
  TARGET_CORPSE_ALLY: 'Aliado Abatido',
  TARGET_FRONT_AURA: 'Aura Frontal',
  TARGET_BEHIND_AURA: 'Aura Traseira',
  TARGET_PARTY_OTHER: 'Outros do Grupo',
  TARGET_HOLY: 'Artefato (Siege)',
  TARGET_CORPSE_PET: 'Pet Abatido',
}

export function formatTargetPt(raw?: string | null): string {
  if (!raw) return '—'
  const key = String(raw).trim().toUpperCase()
  return TARGET_PT_MAP[key] ?? 'Outro'
}

export async function fetchApiCreatureCoverage(
  signal?: AbortSignal,
): Promise<ApiCreatureCoveragePayload | null> {
  const res = await fetchJsonCached<ApiCreatureCoveragePayload>(
    '/api/v1/interlude/creatures/coverage',
    signal,
  )
  return res?.ok ? res : null
}

export async function fetchApiSkillsCoverage(
  signal?: AbortSignal,
): Promise<ApiSkillsCoveragePayload | null> {
  const res = await fetchJsonCached<ApiSkillsCoveragePayload>(
    '/api/v1/interlude/skills/coverage',
    signal,
  )
  return res?.ok ? res : null
}
