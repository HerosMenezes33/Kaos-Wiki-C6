import { allMonsters, atlasDatabase, expandCraftTree, getItemByName, getItemDetail, platformBundle } from '../services/platformData'
import { analyzeCpCollaboration } from './collaborationEngine'
import { normalizeSearchText, smartSearch, type SearchHit } from './smartSearch'
import type { PrivateCompanionState } from './companionStorage'

export type KnowledgeRouteType =
  | 'exact-id'
  | 'textual'
  | 'fuzzy'
  | 'synonym'
  | 'structured'
  | 'logical-sets'
  | 'smart-farm'
  | 'smart-craft'
  | 'cp-collective'
  | 'rag-optional'

export interface KnowledgeEvidence {
  label: string
  detail: string
  route: string
  source: string
}

export interface KnowledgeAnswer {
  query: string
  route: KnowledgeRouteType
  routeLabel: string
  aiUsed: boolean
  headline: string
  summary: string
  evidences: KnowledgeEvidence[]
  hits: SearchHit[]
  didYouMean: string | null
  limitations: string[]
  durationMs: number
}

const ROUTE_LABELS: Record<KnowledgeRouteType, string> = {
  'exact-id': 'Busca Exata por ID',
  textual: 'Busca Textual Direta',
  fuzzy: 'Busca Aproximada / Correção Ortográfica',
  synonym: 'Sinônimos e Abreviações L2',
  structured: 'Consulta Estruturada',
  'logical-sets': 'Motor Lógico de Atributos/Sets',
  'smart-farm': 'Database + Smart Farm',
  'smart-craft': 'Database + Smart Craft',
  'cp-collective': 'Motor Coletivo da CP',
  'rag-optional': 'RAG Fundamentado (IA Opcional)',
}

/**
 * KAOS Knowledge Engine — Separação estrita entre:
 * 1) Motor de Busca (smartSearch.ts)
 * 2) Motor Lógico Determinístico (este módulo)
 * 3) Motor de IA Opcional (aiAdapter.ts — nunca invocado em buscas simples)
 */
export function resolveKnowledgeQuery(
  rawQuery: string,
  options: { includePrivate?: boolean; privateState?: PrivateCompanionState | null } = {},
): KnowledgeAnswer {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now()
  const norm = normalizeSearchText(rawQuery)
  const limitations: string[] = []

  if (!norm) {
    return {
      query: rawQuery,
      route: 'textual',
      routeLabel: ROUTE_LABELS.textual,
      aiUsed: false,
      headline: 'Digite uma consulta para pesquisar no KAOS Atlas',
      summary: 'Pesquise por nome, ID, Grade, atributos de sets, locais de farm, árvore de craft ou mecânicas C6.',
      evidences: [],
      hits: [],
      didYouMean: null,
      limitations: [],
      durationMs: 0,
    }
  }

  // 1. Intenção: Necessidades / Atividades da CP (exige contexto privado autorizado!)
  if (/\b(minha cp|nossa cp|necessidades da cp|melhor atividade para.*cp)\b/.test(norm)) {
    if (!options.includePrivate || !options.privateState) {
      const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now()
      return {
        query: rawQuery,
        route: 'cp-collective',
        routeLabel: ROUTE_LABELS['cp-collective'],
        aiUsed: false,
        headline: 'Consulta privada da CP protegida por controle de acesso',
        summary: 'Dados pessoais e objetivos da Constant Party não são expostos em consultas públicas. Ative o modo autorizado no Smart Companion para cruzar dados da sua CP.',
        evidences: [{ label: 'Abrir Minha CP', detail: 'Área privada isolada (kaos-atlas:private:v1)', route: '/companion/cp', source: 'KAOS Privacy Guard' }],
        hits: [],
        didYouMean: null,
        limitations: ['Acesso a dados privados bloqueado em modo visitante/público (Regra de Segurança #31).'],
        durationMs: Number((t1 - t0).toFixed(2)),
      }
    }

    const cp = analyzeCpCollaboration(options.privateState.cpMembers, atlasDatabase.recipes, allMonsters, platformBundle.quests)
    const evidences: KnowledgeEvidence[] = cp.opportunities.slice(0, 5).map((opp) => ({
      label: opp.title,
      detail: opp.reason,
      route: opp.route ?? '/companion/cp',
      source: 'Motor Determinístico CP',
    }))
    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now()
    return {
      query: rawQuery,
      route: 'cp-collective',
      routeLabel: ROUTE_LABELS['cp-collective'],
      aiUsed: false,
      headline: `${cp.opportunities.length} oportunidade(s) coletivas identificadas para ${options.privateState.cpName}`,
      summary: `Composição atual: ${cp.composition.totalMembers} integrantes (Lv. ${cp.composition.minLevel}–${cp.composition.maxLevel}).${cp.composition.missingCoreRoles.length ? ` Papéis sugeridos: ${cp.composition.missingCoreRoles.join(', ')}.` : ''}`,
      evidences,
      hits: [],
      didYouMean: null,
      limitations: ['Baseado exclusivamente nos objetivos voluntariamente registrados na CP local.'],
      durationMs: Number((t1 - t0).toFixed(2)),
    }
  }

  // 2. Intenção: Smart Farm ("onde farmar X", "quem dropa X", "onde spoilar X")
  const farmMatch = norm.match(/^(?:onde\s+(?:farmar|dropar|spoilar|pegar|conseguir)|quem\s+(?:dropa|spoila))\s+(.+)$/)
  if (farmMatch) {
    const targetTerm = farmMatch[1].replace(/\?+$/, '').trim()
    const item = getItemByName(targetTerm)
    const recipe = atlasDatabase.recipes.find((r) => normalizeSearchText(r.name) === targetTerm || r.key === targetTerm)
    const searchRes = smartSearch(targetTerm, { limit: 12 })
    const evidences: KnowledgeEvidence[] = []

    if (recipe && recipe.monsterId) {
      const mob = atlasDatabase.monsters[String(recipe.monsterId)]
      evidences.push({
        label: `Recipe ${recipe.name} (${recipe.method})`,
        detail: `${mob ? `${mob.name} (Lv. ${mob.level})` : recipe.monster ?? 'Monstro'} · Chance recipe: ${recipe.recipeChance ? `${recipe.recipeChance}%` : 'ver ficha'}`,
        route: `/recipes/${recipe.key}`,
        source: 'KAOS Recipe Database C6',
      })
    }

    if (item) {
      const detail = getItemDetail(item)
      for (const orig of detail.origins.slice(0, 6)) {
        evidences.push({
          label: `${orig.monsterName} (Lv. ${orig.monsterLevel})`,
          detail: `${orig.method} de ${item.name} · Chance verificada: ${orig.chance}`,
          route: `/monsters/${orig.monsterSlug}`,
          source: 'KAOS Monster Drop/Spoil C6',
        })
      }
    }

    if (evidences.length === 0) {
      limitations.push(`Nenhum monstro com Drop/Spoil verificado encontrado para "${targetTerm}" na base atual.`)
    }

    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now()
    return {
      query: rawQuery,
      route: 'smart-farm',
      routeLabel: ROUTE_LABELS['smart-farm'],
      aiUsed: false,
      headline: evidences.length
        ? `${evidences.length} origem(ns) verificada(s) de farm para ${item?.name ?? recipe?.name ?? targetTerm}`
        : `Sem registro de farm verificado para "${targetTerm}"`,
      summary: evidences.length
        ? 'Resultados ordenados diretamente da base canônica Interlude C6 (sem taxas inventadas).'
        : 'Não inventamos monstros ou chances ausentes. Tente pesquisar o item no Smart Farm ou catálogo de Monstros.',
      evidences,
      hits: searchRes.hits,
      didYouMean: searchRes.didYouMean,
      limitations,
      durationMs: Number((t1 - t0).toFixed(2)),
    }
  }

  // 3. Intenção: Smart Craft ("materiais para X", "como craftar X", "receita de X")
  const craftMatch = norm.match(/^(?:materiais\s+para|como\s+craftar|craft\s+de|ingredientes\s+de)\s+(.+)$/)
  if (craftMatch) {
    const targetTerm = craftMatch[1].replace(/\?+$/, '').trim()
    const recipe = atlasDatabase.recipes.find(
      (r) => normalizeSearchText(r.name).includes(targetTerm) || r.key === targetTerm.replace(/\s+/g, '-'),
    )
    const searchRes = smartSearch(targetTerm, { limit: 10 })

    if (recipe) {
      const tree = expandCraftTree(recipe.key, 1)
      const evidences: KnowledgeEvidence[] = tree.baseMaterials.slice(0, 8).map((mat) => ({
        label: `${mat.quantity}× ${mat.name}`,
        detail: 'Material base calculado recursivamente na árvore C6',
        route: mat.item ? `/items/${mat.item.slug}` : `/craft/${recipe.key}`,
        source: 'KAOS Smart Craft Engine',
      }))
      if (evidences.length === 0) {
        limitations.push(`A recipe ${recipe.name} ainda não possui lista de ingredientes verificada na database.`)
      }
      const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now()
      return {
        query: rawQuery,
        route: 'smart-craft',
        routeLabel: ROUTE_LABELS['smart-craft'],
        aiUsed: false,
        headline: `Árvore de Crafting C6 para ${recipe.name} (Grade ${recipe.grade})`,
        summary: evidences.length
          ? `${tree.direct.length} ingrediente(s) direto(s), ${tree.subRecipes.length} sub-recipe(s) intermediária(s) e ${tree.baseMaterials.length} material(is) base.`
          : `Recipe localizada (${recipe.method}), porém fórmula de ingredientes ainda pendente de verificação.`,
        evidences,
        hits: searchRes.hits,
        didYouMean: null,
        limitations,
        durationMs: Number((t1 - t0).toFixed(2)),
      }
    }
  }

  // 4. Busca Global (Exata / Estruturada / Sinônimos / Aproximada / Lógica de Sets)
  const searchRes = smartSearch(rawQuery, {
    includePrivate: options.includePrivate,
    privateState: options.privateState,
    limit: 24,
  })

  let route: KnowledgeRouteType = 'textual'
  if (searchRes.primaryStrategy === 'exact-id') route = 'exact-id'
  else if (searchRes.primaryStrategy === 'fuzzy') route = 'fuzzy'
  else if (searchRes.primaryStrategy === 'synonym') route = 'synonym'
  else if (searchRes.primaryStrategy === 'structured') {
    route = /\b(casting|cast|atk|str|wit|speed|bonus)\b/.test(norm) ? 'logical-sets' : 'structured'
  } else if (/^(como|por que|qual|explica|diferenca|funciona)\b/.test(norm)) {
    route = 'rag-optional'
    limitations.push('IA generativa opcional desativada ou não solicitada: apresentando evidências recuperadas diretamente da database local.')
  }

  const evidences: KnowledgeEvidence[] = searchRes.hits.slice(0, 6).map((hit) => ({
    label: `[${hit.kind}] ${hit.title}`,
    detail: hit.subtitle,
    route: hit.route,
    source: 'KAOS Local Database C6',
  }))

  if (searchRes.totalMatches === 0) {
    limitations.push('Nenhum registro correspondente na database local Interlude C6. Nenhuma informação foi inventada.')
  }

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now()
  return {
    query: rawQuery,
    route,
    routeLabel: ROUTE_LABELS[route],
    aiUsed: false,
    headline: searchRes.totalMatches
      ? `${searchRes.totalMatches} registro(s) encontrado(s) para "${rawQuery}"`
      : `Nenhum registro encontrado para "${rawQuery}"`,
    summary: searchRes.didYouMean
      ? `Correção ortográfica aplicada automaticamente: exibindo resultados para "${searchRes.didYouMean}".`
      : searchRes.expandedQuery
        ? `Sinônimo/abreviação L2 reconhecido: "${searchRes.expandedQuery}".`
        : searchRes.totalMatches
          ? `Resolvido localmente em ${searchRes.durationMs}ms via ${ROUTE_LABELS[route]} sem acionar IA generativa.`
          : 'Tente buscar por nome parcial, ID numérico, Grade (ex: "Armaduras Grade A") ou abreviação (ex: "BW", "DC", "SSD").',
    evidences,
    hits: searchRes.hits,
    didYouMean: searchRes.didYouMean,
    limitations,
    durationMs: Number((t1 - t0).toFixed(2)),
  }
}
