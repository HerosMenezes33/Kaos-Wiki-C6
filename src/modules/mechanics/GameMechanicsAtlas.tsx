import { useEffect, useMemo, useState } from 'react'
import { ShareTriggerButton } from '../../components/ShareTriggerButton'
import { KaosStickyFilterBar } from '../../components/tables/KaosStickyFilterBar'
import { ItemRecipeIcons } from '../../components/tables/KaosItemTableKit'
import { GradeBadge, ItemIcon, RichAttributeText } from '../../components/visual/KaosVisualKit'
import mechanicsJson from '../../data/mechanics.json'
import mechanicsEditorialCatalogJson from '../../data/mechanics-editorial-catalog.json'
import mechanicsArticleIconsJson from '../../data/mechanics-article-icons.json'
import mechanicsI18nMetaJson from '../../data/mechanics-i18n-meta.json'
import mechanicsRichJson from '../../data/mechanics-editorial-rich.json'
import { getMechanicsSemanticEntities, type SemanticVisualEntity } from '../../data/portalSemanticMedia'
import { resolveShortLang, type ShortLang } from '../../lib/heroAndPortalI18n'
import { useI18n } from '../../lib/i18nContext'
import { calcCombatShotsC6, calcEnchantC6, calcPartyExpC6, type EnchantItemType, type ShotMode } from '../../lib/mechanicsMath'
import { buildRoute } from '../../lib/router'
import '../knowledge/knowledge-pillar.css'

const MECHANICS_THEMATIC_BANNERS = [
  { id: 'enchant', query: 'enchant', img: '/assets/knowledge-banners/sec-mech-enchant.webp?v=v13', alt: 'Enchant System Interlude C6' },
  { id: 'augmentation', query: 'augment', img: '/assets/knowledge-banners/sec-mech-augmentation.webp?v=v13', alt: 'Augmentation Interlude C6' },
  { id: 'craft', query: 'craft', img: '/assets/knowledge-banners/sec-mech-craft.webp?v=v13', alt: 'Craft & Recipes Interlude C6' },
  { id: 'combat', query: 'pvp', img: '/assets/knowledge-banners/sec-mech-combat.webp?v=v13', alt: 'Combat System Interlude C6' },
] as const

interface RichCellEntity {
  kind: 'item' | 'npc'
  id: number
  name: string
  grade?: string
  icon?: string | null
  qtyText?: string | null
}

interface RichTableCell {
  text: string
  entities: RichCellEntity[]
}

interface RichTable {
  id: string
  title: string
  headers: string[]
  rows: RichTableCell[][]
  rowCount: number
  entitiesResolved: number
  collapsible?: boolean
}

interface RichSection {
  id: string
  title: string
  paragraphs: string[]
  lists: string[][]
  tables: RichTable[]
  images: Array<{ src: string; alt: string }>
}

interface RichArticleRecord {
  slug: string
  sourcePostId: number
  summaryChips: string[]
  introBlocks: string[]
  sections: RichSection[]
  merchantGroups: Array<{ location: string; npcs: Array<{ id: number | null; name: string }> }>
  readMore: Array<{ slug: string; label: string }>
  stats: {
    sectionsCount: number
    tablesCount: number
    rowsTotal: number
    entitiesResolved: number
    merchantCount: number
    imagesMigrated: number
    imagesMissing: number
  }
}

const richEditorialBySlugDefault = (mechanicsRichJson as unknown as { bySlug: Record<string, RichArticleRecord> }).bySlug
const articleIconsBySlug = (mechanicsArticleIconsJson as unknown as { bySlug: Record<string, SemanticVisualEntity[]> }).bySlug
const mechanicsI18nMeta = mechanicsI18nMetaJson as unknown as {
  topics: Record<string, Record<ShortLang, string>>
  bySlug: Record<string, { title: Record<ShortLang, string>; excerpt: Record<ShortLang, string>; topic: Record<ShortLang, string> }>
}

const MECH_UI_COPY: Record<
  ShortLang,
  {
    searchPlaceholder: string
    allLabel: string
    partialLabel: string
    generalLabel: string
    allTopics: string
    calculatorsBtn: string
    backToCatalog: string
    originalRef: string
    tocTitle: string
    tocOverview: string
    tocMerchants: string
    tocReadMore: string
    tocRelated: string
    aboutGuide: string
    categoryLabel: string
    chronicleLabel: string
    openCalcBtn: string
    submitSuggestion: string
    relatedIn: string
    readGuide: string
    catalogEyebrow: string
    catalogTitle: string
    prev: string
    next: string
    prevPage: string
    nextPage: string
    pageLabel: string
    ofLabel: string
    articlesLabel: string
    emptyCatalog: string
    sideGuideEyebrow: string
    sideGuideTitle: string
    sideCatsEyebrow: string
    sideCatsTitle: string
    allTopicsSide: string
    statusLabel: string
  }
> = {
  pt: {
    searchPlaceholder: 'Buscar mecânica, fórmula, enchant, PvP, Raid Boss…',
    allLabel: 'Todos',
    partialLabel: 'Parcial',
    generalLabel: 'Guias Gerais',
    allTopics: 'Todos tópicos',
    calculatorsBtn: 'Calculadoras C6',
    backToCatalog: '← Voltar ao Catálogo de Mecânicas',
    originalRef: 'Referência original (EN):',
    tocTitle: 'Sumário do Guia',
    tocOverview: 'Visão Geral & Compatibilidade',
    tocMerchants: 'NPCs & Comerciantes',
    tocReadMore: 'Leia também',
    tocRelated: 'Entidades Relacionadas',
    aboutGuide: 'Sobre este Guia',
    categoryLabel: 'Categoria',
    chronicleLabel: 'Crônica',
    openCalcBtn: 'Abrir Calculadoras C6',
    submitSuggestion: 'Enviar sugestão / contribuição',
    relatedIn: 'Artigos Relacionados em',
    readGuide: 'Ler guia →',
    catalogEyebrow: 'MECÂNICAS DO JOGO · CATÁLOGO EDITORIAL INTERLUDE C6',
    catalogTitle: 'Mecânicas do Jogo',
    prev: '‹ Anterior',
    next: 'Próxima ›',
    prevPage: '‹ Página Anterior',
    nextPage: 'Próxima Página ›',
    pageLabel: 'Página',
    ofLabel: 'de',
    articlesLabel: 'artigos',
    emptyCatalog: 'Nenhum artigo encontrado para os filtros aplicados.',
    sideGuideEyebrow: 'GUIA DO JOGO',
    sideGuideTitle: 'Crônicas Interlude C6',
    sideCatsEyebrow: 'CATEGORIAS',
    sideCatsTitle: 'Tópicos Editoriais',
    allTopicsSide: 'Todos os tópicos',
    statusLabel: 'Status Interlude C6:',
  },
  en: {
    searchPlaceholder: 'Search mechanic, formula, enchant, PvP, Raid Boss…',
    allLabel: 'All',
    partialLabel: 'Partial',
    generalLabel: 'General Guides',
    allTopics: 'All topics',
    calculatorsBtn: 'C6 Calculators',
    backToCatalog: '← Back to Mechanics Catalog',
    originalRef: 'Original reference (EN):',
    tocTitle: 'Table of Contents',
    tocOverview: 'Overview & Compatibility',
    tocMerchants: 'NPCs & Merchants',
    tocReadMore: 'Read also',
    tocRelated: 'Related Entities',
    aboutGuide: 'About this Guide',
    categoryLabel: 'Category',
    chronicleLabel: 'Chronicle',
    openCalcBtn: 'Open C6 Calculators',
    submitSuggestion: 'Submit suggestion / contribution',
    relatedIn: 'Related Articles in',
    readGuide: 'Read guide →',
    catalogEyebrow: 'GAME MECHANICS · INTERLUDE C6 EDITORIAL CATALOG',
    catalogTitle: 'Game Mechanics',
    prev: '‹ Previous',
    next: 'Next ›',
    prevPage: '‹ Previous Page',
    nextPage: 'Next Page ›',
    pageLabel: 'Page',
    ofLabel: 'of',
    articlesLabel: 'articles',
    emptyCatalog: 'No articles found for the applied filters.',
    sideGuideEyebrow: 'GAME GUIDE',
    sideGuideTitle: 'Interlude C6 Chronicles',
    sideCatsEyebrow: 'CATEGORIES',
    sideCatsTitle: 'Editorial Topics',
    allTopicsSide: 'All topics',
    statusLabel: 'Interlude C6 Status:',
  },
  ru: {
    searchPlaceholder: 'Поиск механики, формулы, заточки, PvP, Рейд Босса…',
    allLabel: 'Все',
    partialLabel: 'Частично',
    generalLabel: 'Общие гайды',
    allTopics: 'Все темы',
    calculatorsBtn: 'Калькуляторы C6',
    backToCatalog: '← Назад в каталог механик',
    originalRef: 'Оригинальное название (EN):',
    tocTitle: 'Содержание гайда',
    tocOverview: 'Обзор и совместимость',
    tocMerchants: 'NPC и торговцы',
    tocReadMore: 'Читайте также',
    tocRelated: 'Связанные сущности',
    aboutGuide: 'О гайде',
    categoryLabel: 'Категория',
    chronicleLabel: 'Хроники',
    openCalcBtn: 'Открыть калькуляторы C6',
    submitSuggestion: 'Предложить правку / вклад',
    relatedIn: 'Похожие статьи в',
    readGuide: 'Читать гайд →',
    catalogEyebrow: 'МЕХАНИКИ ИГРЫ · РЕДАКЦИОННЫЙ КАТАЛОГ INTERLUDE C6',
    catalogTitle: 'Механики игры',
    prev: '‹ Назад',
    next: 'Далее ›',
    prevPage: '‹ Предыдущая',
    nextPage: 'Следующая ›',
    pageLabel: 'Стр.',
    ofLabel: 'из',
    articlesLabel: 'статей',
    emptyCatalog: 'Статьи по заданным фильтрам не найдены.',
    sideGuideEyebrow: 'БАЗА ЗНАНИЙ',
    sideGuideTitle: 'Хроники Interlude C6',
    sideCatsEyebrow: 'КАТЕГОРИИ',
    sideCatsTitle: 'Разделы гайдов',
    allTopicsSide: 'Все темы',
    statusLabel: 'Статус Interlude C6:',
  },
  es: {
    searchPlaceholder: 'Buscar mecánica, fórmula, enchant, PvP, Raid Boss…',
    allLabel: 'Todos',
    partialLabel: 'Parcial',
    generalLabel: 'Guías Generales',
    allTopics: 'Todos los temas',
    calculatorsBtn: 'Calculadoras C6',
    backToCatalog: '← Volver al Catálogo de Mecánicas',
    originalRef: 'Referencia original (EN):',
    tocTitle: 'Índice de la Guía',
    tocOverview: 'Descripción y Compatibilidad',
    tocMerchants: 'NPCs y Comerciantes',
    tocReadMore: 'Leer también',
    tocRelated: 'Entidades Relacionadas',
    aboutGuide: 'Sobre esta Guía',
    categoryLabel: 'Categoría',
    chronicleLabel: 'Crónica',
    openCalcBtn: 'Abrir Calculadoras C6',
    submitSuggestion: 'Enviar sugerencia / contribución',
    relatedIn: 'Artículos Relacionados en',
    readGuide: 'Leer guía →',
    catalogEyebrow: 'MECÁNICAS DE JUEGO · CATÁLOGO EDITORIAL INTERLUDE C6',
    catalogTitle: 'Mecánicas del Juego',
    prev: '‹ Anterior',
    next: 'Siguiente ›',
    prevPage: '‹ Página Anterior',
    nextPage: 'Página Siguiente ›',
    pageLabel: 'Página',
    ofLabel: 'de',
    articlesLabel: 'artículos',
    emptyCatalog: 'No se encontraron artículos para los filtros aplicados.',
    sideGuideEyebrow: 'GUÍA DEL JUEGO',
    sideGuideTitle: 'Crónicas Interlude C6',
    sideCatsEyebrow: 'CATEGORÍAS',
    sideCatsTitle: 'Temas Editoriales',
    allTopicsSide: 'Todos los temas',
    statusLabel: 'Estado Interlude C6:',
  },
}

const richLocaleCache: Partial<Record<ShortLang, Record<string, RichArticleRecord>>> = {
  pt: richEditorialBySlugDefault,
}

function getContextualArticleIcons(art: MechanicsArticle): SemanticVisualEntity[] {
  const matched = articleIconsBySlug[art.slug]
  if (matched && matched.length > 0) return matched
  return getMechanicsSemanticEntities(art.topic)
}

interface MechanicsTable {
  index: number
  caption: string | null
  headers: string[]
  rows: string[][]
}

interface MechanicsFormula {
  index: number
  expression: string
  contextPt: string
  validated: boolean
  validationMethod: string
  calculatorId: string | null
}

interface MechanicsArticle {
  id: string
  sourcePostId: number
  slug: string
  titleEn: string
  titlePt: string
  topic: string
  interludeCompatibility: 'interlude-c6' | 'partial-interlude' | 'other-chronicle' | 'custom-server' | 'needs-validation'
  compatibilityReason: string
  summaryPt: string
  sections: string[]
  requirements: string[]
  tables: MechanicsTable[]
  formulas: MechanicsFormula[]
  internalLinks: Array<{ label: string; localRoute: string }>
  externalImagesCount: number
  localImagePath: string
  chronicle: string
  sourceId: string
  sourceUrl: string
  fetchedAt: string
}

interface MechanicsBundle {
  schemaVersion: number
  chronicle: string
  generatedAt: string
  audit: {
    pagesDiscovered: number
    articlesFound: number
    articlesProcessed: number
    interludeCompatible: number
    formulasIdentified: number
    formulasValidated: number
    tablesExtracted: number
    pendingRecords: number
    processingCoveragePct: number
    interludeConfirmedPct: number
    formulaValidationPct: number
  }
  articles: MechanicsArticle[]
}

interface EditorialCatalogEntry {
  slug: string
  catalogOrder: number
  coverUrl: string
  coverSource: 'l2servera-card-cover' | 'l2servera-article-body' | 'l2servera-default-blog-pic'
  originalUrl: string
  naturalWidth: number
  naturalHeight: number
  aspectRatio: number
  sha256: string
  excerpt: string
}

interface EditorialCatalogManifest {
  schemaVersion: number
  source: string
  stats: {
    total: number
    l2servera_card_cover: number
    l2servera_article_body: number
    l2servera_default_blog_pic: number
    unique_cover_files: number
  }
  bySlug: Record<string, EditorialCatalogEntry>
}

const bundle = mechanicsJson as MechanicsBundle
const editorialCatalog = mechanicsEditorialCatalogJson as EditorialCatalogManifest
const PAGE_SIZE = 12

const COMPAT_LABELS: Record<MechanicsArticle['interludeCompatibility'], { label: string; tone: string }> = {
  'interlude-c6': { label: 'Interlude C6', tone: 'spoil' },
  'partial-interlude': { label: 'Parcial C6', tone: 'gold' },
  'needs-validation': { label: 'Guia C6', tone: 'gold' },
  'other-chronicle': { label: 'Outra Crônica', tone: 'drop' },
  'custom-server': { label: 'Custom', tone: 'drop' },
}

const TOPIC_ACCENT: Record<string, string> = {
  'Enchant, Craft & Equipamentos': '#c89b5a',
  'Combate & Fórmulas': '#5ea8f0',
  'Farm, Spoil & Drop': '#48ab9c',
  'Clãs, Sieges & Olimpíadas': '#d97757',
  'Classes, Skills & Buffs': '#9b7be8',
  'Progressão, Quests & Subclass': '#53b883',
  'Economia & Comércio': '#d4a648',
  'Mundo & Localizações': '#4da6c8',
}

function getEditorialEntry(slug: string): EditorialCatalogEntry | undefined {
  return editorialCatalog.bySlug[slug]
}

function getArticleCover(slug: string): string {
  return getEditorialEntry(slug)?.coverUrl ?? '/assets/hero-banners/hero-mechanics.webp'
}

function getArticleCoverDimensions(slug: string): { width: number; height: number } {
  const entry = getEditorialEntry(slug)
  if (entry && entry.naturalWidth > 0 && entry.naturalHeight > 0) {
    return { width: entry.naturalWidth, height: entry.naturalHeight }
  }
  return { width: 640, height: 360 }
}

function getCleanCardTitle(art: MechanicsArticle): string {
  const raw = (art.titlePt || art.titleEn || '').trim()
  const prefix = `${art.topic}:`
  if (raw.toLocaleLowerCase('pt-BR').startsWith(prefix.toLocaleLowerCase('pt-BR'))) {
    const stripped = raw.slice(prefix.length).trim()
    if (stripped.length >= 4) return stripped
  }
  return raw
}

function getCleanCardExcerpt(art: MechanicsArticle): string {
  const entry = getEditorialEntry(art.slug)
  const rawPt = (art.summaryPt || '').trim()
  const isRoboticSummary =
    /documentação técnica de|inclui \d+ tabela\(s\)|expressão\(ões\) numérica\(s\) extraída\(s\)|validada\(s\) em c6|guia em .+ abordando/i.test(rawPt)
  if (!isRoboticSummary && rawPt.length >= 24) {
    return rawPt
  }
  if (entry?.excerpt && entry.excerpt.length >= 16) {
    return entry.excerpt
  }
  return rawPt.replace(/\s*\d+\s+expressão\(ões\).*$/i, '').trim() || art.titlePt
}

function getTopicAccent(topic: string): string {
  return TOPIC_ACCENT[topic] ?? '#5ea8f0'
}

const ORDERED_ARTICLES: MechanicsArticle[] = [...bundle.articles].sort((a, b) => {
  const oa = getEditorialEntry(a.slug)?.catalogOrder ?? 9999
  const ob = getEditorialEntry(b.slug)?.catalogOrder ?? 9999
  if (oa !== ob) return oa - ob
  return a.titlePt.localeCompare(b.titlePt, 'pt-BR')
})

interface GameMechanicsAtlasProps {
  selectedSlug?: string
  onNavigate: (to: string) => void
}

function isRealMathFormula(expression: string): boolean {
  const s = String(expression || '').trim()
  if (!s) return false
  // Expressões curtas como "MP +21", "Poison 60%", "Hold 40%", "STR +2" são atributos/bônus/efeitos, NÃO fórmulas matemáticas
  if (/^(?:[A-Za-zÀ-ÿ.\s]{1,24})\s*[+-]?\s*\d+(?:[.,]\d+)?\s*%?$/i.test(s)) return false
  return /[=×÷*/()]|\b(min|max|sqrt|floor|ceil|base|chance|damage|dmg|rate)\b/i.test(s)
}

export function GameMechanicsAtlas({ selectedSlug, onNavigate }: GameMechanicsAtlasProps) {
  const { locale } = useI18n()
  const lang = resolveShortLang(locale)
  const ui = MECH_UI_COPY[lang]
  const [loadedArticles, setLoadedArticles] = useState<{
    lang: ShortLang
    bySlug: Record<string, RichArticleRecord>
  } | null>(null)
  const localizedArticles = loadedArticles?.lang === lang ? loadedArticles.bySlug : richLocaleCache[lang]
  const richBySlug = localizedArticles ?? richEditorialBySlugDefault

  useEffect(() => {
    if (richLocaleCache[lang]) return
    let active = true
    fetch(`/data/mechanics-i18n-${lang}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((payload: { bySlug?: Record<string, RichArticleRecord> } | null) => {
        if (active && payload?.bySlug) {
          richLocaleCache[lang] = payload.bySlug
          setLoadedArticles({ lang, bySlug: payload.bySlug })
        }
      })
      .catch(() => {
        // offline fallback preserves default
      })
    return () => {
      active = false
    }
  }, [lang])

  const getLocalizedTopic = (topicPt: string) => mechanicsI18nMeta.topics[topicPt]?.[lang] ?? topicPt
  const getLocalizedTitle = (art: MechanicsArticle) => mechanicsI18nMeta.bySlug[art.slug]?.title?.[lang] || getCleanCardTitle(art)
  const getLocalizedExcerpt = (art: MechanicsArticle) => mechanicsI18nMeta.bySlug[art.slug]?.excerpt?.[lang] || getCleanCardExcerpt(art)

  const [query, setQuery] = useState('')
  const [compatFilter, setCompatFilter] = useState<string>('')
  const [topicFilter, setTopicFilter] = useState('')
  const [page, setPage] = useState(1)
  const [showCalculators, setShowCalculators] = useState(false)

  // Estado das calculadoras C6 verificadas
  const [enchTarget, setEnchTarget] = useState(6)
  const [enchType, setEnchType] = useState<EnchantItemType>('weapon-fighter')
  const [enchChance, setEnchChance] = useState(66)

  const [basePAtk, setBasePAtk] = useState(500)
  const [baseMAtk, setBaseMAtk] = useState(600)
  const [shotMode, setShotMode] = useState<ShotMode>('soulshot')
  const [isCrit, setIsCrit] = useState(false)

  const [mobExp, setMobExp] = useState(12000)
  const [partySize, setPartySize] = useState(5)
  const [levelGap, setLevelGap] = useState(0)

  const topics = useMemo(() => {
    const counts = new Map<string, number>()
    for (const art of ORDERED_ARTICLES) {
      counts.set(art.topic, (counts.get(art.topic) ?? 0) + 1)
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'))
      .map(([name, count]) => ({ name, count }))
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('pt-BR')
    return ORDERED_ARTICLES.filter((art) => {
      if (compatFilter && art.interludeCompatibility !== compatFilter) return false
      if (topicFilter && art.topic !== topicFilter) return false
      if (q) {
        const excerpt = getCleanCardExcerpt(art)
        const hay = `${art.titlePt} ${art.titleEn} ${art.topic} ${art.summaryPt} ${excerpt}`.toLocaleLowerCase('pt-BR')
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [query, compatFilter, topicFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const activeArticle: MechanicsArticle | null = useMemo(() => {
    if (!selectedSlug) return null
    return ORDERED_ARTICLES.find((a) => a.slug === selectedSlug) ?? null
  }, [selectedSlug])

  const { prevArticle, nextArticle, relatedArticles } = useMemo(() => {
    if (!activeArticle) return { prevArticle: null, nextArticle: null, relatedArticles: [] as MechanicsArticle[] }
    const pool = filtered.some((a) => a.id === activeArticle.id) ? filtered : ORDERED_ARTICLES
    const idx = pool.findIndex((a) => a.id === activeArticle.id)
    const prev = idx > 0 ? pool[idx - 1] : null
    const next = idx >= 0 && idx < pool.length - 1 ? pool[idx + 1] : null
    const related = ORDERED_ARTICLES
      .filter((a) => a.id !== activeArticle.id && a.topic === activeArticle.topic)
      .slice(0, 3)
    return { prevArticle: prev, nextArticle: next, relatedArticles: related }
  }, [activeArticle, filtered])

  const enchantResult = useMemo(() => calcEnchantC6(enchTarget, enchType, enchChance), [enchTarget, enchType, enchChance])
  const combatResult = useMemo(() => calcCombatShotsC6(basePAtk, baseMAtk, shotMode, isCrit), [basePAtk, baseMAtk, shotMode, isCrit])
  const partyResult = useMemo(() => calcPartyExpC6(mobExp, partySize, levelGap), [mobExp, partySize, levelGap])

  const renderCalculators = () => (
    <section className="kaos-ed-calcs" aria-label="Calculadoras Interativas Interlude C6">
      <header className="kaos-ed-section-head">
        <div>
          <span className="eyebrow">FÓRMULAS VERIFICADAS · INTERLUDE C6</span>
          <h2>Calculadoras Interativas de Mecânicas</h2>
        </div>
        <button type="button" className="pill" onClick={() => setShowCalculators(false)}>
          ← Voltar aos Guias
        </button>
      </header>
      <div className="kaos-ed-calcs-grid">
        <section className="subpanel">
          <header><h3>Calculadora de Enchant (Interlude C6)</h3><span>Safe +{enchantResult.safeLimit}</span></header>
          <div className="calc-body">
            <div className="calc-controls">
              <label>Tipo
                <select value={enchType} onChange={(e) => {
                  const t = e.target.value as EnchantItemType
                  setEnchType(t)
                  setEnchChance(t === 'weapon-mage' ? 40 : 66)
                }}>
                  <option value="weapon-fighter">Arma Fighter (Safe +3)</option>
                  <option value="weapon-mage">Arma Mago (Safe +3)</option>
                  <option value="armor">Armadura Peça (Safe +3)</option>
                  <option value="fullbody">Armadura Full-Body (Safe +4)</option>
                  <option value="jewelry">Joia (Safe +3)</option>
                </select>
              </label>
              <label>Alvo (+)
                <input type="number" min={1} max={20} value={enchTarget} onChange={(e) => setEnchTarget(Number(e.target.value) || 1)} />
              </label>
              <label>Chance/passo (%)
                <input type="number" min={1} max={100} value={enchChance} onChange={(e) => setEnchChance(Number(e.target.value) || 1)} />
              </label>
            </div>
            <dl className="meta-grid">
              <div><dt>Passos com risco</dt><dd>{enchantResult.riskySteps}</dd></div>
              <div><dt>Chance acumulada</dt><dd>{enchantResult.cumulativeSuccessPct}%</dd></div>
              <div><dt>Tentativas médias</dt><dd>{Number.isFinite(enchantResult.expectedAttempts) ? `${enchantResult.expectedAttempts}×` : '—'}</dd></div>
              <div><dt>Limite seguro</dt><dd>+{enchantResult.safeLimit}</dd></div>
            </dl>
          </div>
        </section>

        <section className="subpanel">
          <header><h3>Soulshot / Spiritshot &amp; Crítico (C6)</h3><span>Multiplicadores C6</span></header>
          <div className="calc-body">
            <div className="calc-controls">
              <label>P.Atk base
                <input type="number" min={1} value={basePAtk} onChange={(e) => setBasePAtk(Number(e.target.value) || 0)} />
              </label>
              <label>M.Atk base
                <input type="number" min={1} value={baseMAtk} onChange={(e) => setBaseMAtk(Number(e.target.value) || 0)} />
              </label>
              <label>Shot ativo
                <select value={shotMode} onChange={(e) => setShotMode(e.target.value as ShotMode)}>
                  <option value="none">Sem Shot</option>
                  <option value="soulshot">Soulshot (2× P.Atk)</option>
                  <option value="spiritshot">Spiritshot (2× M.Atk / 1.414× dmg)</option>
                  <option value="blessed-spiritshot">Blessed Spiritshot (4× M.Atk / 2× dmg)</option>
                </select>
              </label>
              <label className="calc-check">
                <input className="l2-checkbox" type="checkbox" checked={isCrit} onChange={(e) => setIsCrit(e.target.checked)} />
                Crítico físico (2×)
              </label>
            </div>
            <dl className="meta-grid">
              <div><dt>P.Atk Efetivo</dt><dd>{combatResult.effectivePAtk}</dd></div>
              <div><dt>M.Atk Efetivo</dt><dd>{combatResult.effectiveMAtk}</dd></div>
              <div><dt>Mult. Dano Físico</dt><dd>{combatResult.physicalDamageMult}×</dd></div>
              <div><dt>Mult. Dano Mágico</dt><dd>{combatResult.magicDamageMult}×</dd></div>
            </dl>
          </div>
        </section>

        <section className="subpanel">
          <header><h3>Bônus de Party &amp; Penalidade de Nível</h3><span>+{partyResult.partyBonusPct}% Party</span></header>
          <div className="calc-body">
            <div className="calc-controls">
              <label>EXP do monstro
                <input type="number" min={1} value={mobExp} onChange={(e) => setMobExp(Number(e.target.value) || 0)} />
              </label>
              <label>Tamanho da Party (1–9)
                <input type="number" min={1} max={9} value={partySize} onChange={(e) => setPartySize(Number(e.target.value) || 1)} />
              </label>
              <label>Diferença de nível
                <input type="number" min={0} max={20} value={levelGap} onChange={(e) => setLevelGap(Number(e.target.value) || 0)} />
              </label>
            </div>
            <dl className="meta-grid">
              <div><dt>Bônus Party</dt><dd>+{partyResult.partyBonusPct}%</dd></div>
              <div><dt>Fator Nível</dt><dd>{Math.round(partyResult.levelPenaltyFactor * 100)}%</dd></div>
              <div><dt>EXP Total</dt><dd>{partyResult.totalPartyExp.toLocaleString('pt-BR')}</dd></div>
              <div><dt>EXP por membro</dt><dd>{partyResult.expPerMember.toLocaleString('pt-BR')}</dd></div>
            </dl>
          </div>
        </section>
      </div>
    </section>
  )

  return (
    <div className="kaos-editorial-shell" id="catalogo">
      {!activeArticle && (
        <section className="kp-mech-editorial-top" aria-label="KAOS Wiki — Game Mechanics">
          <nav className="kp-pillar-switcher" aria-label="Conhecimento de Aden">
            <button type="button" className="kp-tab" onClick={() => onNavigate('/seven-signs')}>Seven Signs</button>
            <button type="button" className="kp-tab" onClick={() => onNavigate('/olympiad')}>Olympiad &amp; Hero</button>
            <button type="button" className="kp-tab" onClick={() => onNavigate('/clan-hall')}>Clan &amp; Clan Hall</button>
            <button type="button" className="kp-tab is-active" aria-current="page" onClick={() => onNavigate('/mechanics')}>Mecânicas C6</button>
          </nav>
        </section>
      )}

      {!activeArticle && (
        <KaosStickyFilterBar ariaLabel="Temas de Mecânicas Interlude C6" className="kp-mech-sticky-bar" testId="mechanics-sticky-banners">
          <div className="kp-mech-banners-grid" role="group" aria-label="Temas de Mecânicas Interlude C6">
            {MECHANICS_THEMATIC_BANNERS.map((b) => (
              <button
                key={b.id}
                type="button"
                className={`kp-mech-banner-btn ${query.toLowerCase() === b.query ? 'is-active' : ''}`}
                aria-pressed={query.toLowerCase() === b.query}
                onClick={() => {
                  setQuery((prev) => (prev.toLowerCase() === b.query ? '' : b.query))
                  setTopicFilter('')
                  setShowCalculators(false)
                  setPage(1)
                }}
              >
                <img src={b.img} alt={b.alt} decoding="async" />
              </button>
            ))}
          </div>
        </KaosStickyFilterBar>
      )}

      {/* Barra Editorial de Filtros & Navegação */}
      <form className="toolbar kaos-ed-toolbar" role="search" onSubmit={(e) => e.preventDefault()}>
        <div className="search-field">
          <svg className="search-icon" viewBox="0 0 20 20" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="8.5" cy="8.5" r="5.5" />
            <path d="M13 13l4 4" strokeLinecap="round" />
          </svg>
          <label className="sr-only" htmlFor="mech-search">Buscar mecânica, fórmula ou tabela</label>
          <input
            id="mech-search"
            type="search"
            placeholder={ui.searchPlaceholder}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setPage(1)
              if (activeArticle) onNavigate('/mechanics')
            }}
          />
        </div>

        <div className="filter-pills" role="group" aria-label="Filtrar por compatibilidade Interlude C6">
          {[
            { id: '', label: `${ui.allLabel} (${bundle.audit.articlesProcessed})` },
            { id: 'interlude-c6', label: `Interlude C6 (${bundle.audit.interludeCompatible})` },
            { id: 'partial-interlude', label: ui.partialLabel },
            { id: 'needs-validation', label: ui.generalLabel },
          ].map((opt) => (
            <button
              key={opt.id || 'all'}
              type="button"
              className={`pill ${compatFilter === opt.id ? 'is-active' : ''}`}
              aria-pressed={compatFilter === opt.id}
              onClick={() => {
                setCompatFilter(opt.id)
                setQuery('')
                setPage(1)
                setShowCalculators(false)
                if (activeArticle) onNavigate('/mechanics')
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <label className="sr-only" htmlFor="mech-topic">{ui.categoryLabel}</label>
        <select
          id="mech-topic"
          value={topicFilter}
          onChange={(e) => {
            setTopicFilter(e.target.value)
            setQuery('')
            setPage(1)
            setShowCalculators(false)
            if (activeArticle) onNavigate('/mechanics')
          }}
        >
          <option value="">{ui.allTopics}</option>
          {topics.map((t) => <option key={t.name} value={t.name}>{getLocalizedTopic(t.name)} ({t.count})</option>)}
        </select>

        <button
          type="button"
          className={`pill ${showCalculators ? 'is-active tone-spoil' : ''}`}
          aria-pressed={showCalculators}
          onClick={() => setShowCalculators((prev) => !prev)}
        >
          {ui.calculatorsBtn}
        </button>

        <span className="toolbar-count" aria-live="polite">{filtered.length}/{bundle.articles.length}</span>
      </form>

      {showCalculators ? (
        renderCalculators()
      ) : activeArticle ? (
        /* =====================================================================
           ARTIGO EDITORIAL INDIVIDUAL (Referência estrutural L2Servera:
           g-intro, ez-toc, g-panel, mob-fold, g-scroll/mob-dt, g-note, chips)
           ===================================================================== */
        <div className="kaos-ed-article-wrap">
          <div className="kaos-ed-breadcrumb">
            <button type="button" className="pill" onClick={() => onNavigate('/mechanics')}>
              {ui.backToCatalog}
            </button>
            <span className="kaos-ed-crumb-sep">/</span>
            <button
              type="button"
              className="pill"
              onClick={() => {
                setTopicFilter(activeArticle.topic)
                setQuery('')
                onNavigate('/mechanics')
              }}
            >
              {getLocalizedTopic(activeArticle.topic)}
            </button>
            <span className={`mini-tag ${COMPAT_LABELS[activeArticle.interludeCompatibility].tone}`}>
              {COMPAT_LABELS[activeArticle.interludeCompatibility].label}
            </span>
            <div style={{ marginLeft: 'auto' }}>
              <ShareTriggerButton
                compact
                context={{
                  entityType: 'mechanics',
                  entityId: activeArticle.slug,
                  title: getLocalizedTitle(activeArticle),
                  description: activeArticle.titleEn,
                  canonicalPath: `/mechanics/${activeArticle.slug}`,
                  iconPath: getArticleCover(activeArticle.slug),
                  highlights: [getLocalizedTopic(activeArticle.topic), 'Interlude C6'],
                }}
              />
            </div>
          </div>

          <div className="kaos-ed-reader">
            <article className="kaos-ed-main" data-article-locale={localizedArticles ? lang : "pt"}>
              {/* Capa & Intro Box (g-intro) */}
              <header className="kaos-ed-article-hero">
                <img
                  src={getArticleCover(activeArticle.slug)}
                  alt=""
                  aria-hidden="true"
                  className="kaos-ed-article-cover"
                />
                <div className="kaos-ed-article-cover-scrim" aria-hidden="true" />
                <div className="kaos-ed-article-hero-inner">
                  <div className="kaos-ed-meta-row">
                    <span className="kaos-badge">{getLocalizedTopic(activeArticle.topic)}</span>
                    <span className={`mini-tag ${COMPAT_LABELS[activeArticle.interludeCompatibility].tone}`}>
                      {COMPAT_LABELS[activeArticle.interludeCompatibility].label}
                    </span>
                  </div>
                  <h2 id="ed-intro">{getLocalizedTitle(activeArticle)}</h2>
                  <p className="kaos-ed-en-ref">{ui.originalRef} {activeArticle.titleEn}</p>
                  <div className="portal-showcase-row" style={{ justifyContent: 'flex-start', marginTop: 8 }} data-article-icons={activeArticle.slug}>
                    {getContextualArticleIcons(activeArticle).map((ent) => (
                      <span key={`mech-sem-${activeArticle.slug}-${ent.entityKind}-${ent.canonicalId}`} className="portal-showcase-slot" title={ent.label}>
                        <ItemIcon entityKind={ent.entityKind} canonicalId={ent.canonicalId} iconKey={ent.iconKey} name={ent.label} size={30} />
                      </span>
                    ))}
                  </div>
                </div>
              </header>

              {/* Bloco Introdutório (g-intro) + KPIs reais + Conteúdo Editorial Migrado */}
              {(() => {
                const rich = richBySlug[activeArticle.slug] ?? richEditorialBySlugDefault[activeArticle.slug]
                const renderRichCell = (cell: RichTableCell) => {
                  if (!cell.entities || cell.entities.length === 0) {
                    return cell.text ? <RichAttributeText text={cell.text} iconSize={16} locale={locale} /> : '—'
                  }
                  return (
                    <div className="kaos-ed-cell-entities">
                      {cell.entities.map((ent, ei) =>
                        ent.kind === 'item' ? (
                          <span key={`ent-${ent.id}-${ei}`} className="kaos-ed-cell-entity">
                            <ItemRecipeIcons itemId={ent.id} iconSize={20} />
                            <button
                              type="button"
                              className="kaos-inline-entity-btn"
                              onClick={() => onNavigate(buildRoute('items', String(ent.id)))}
                              title={`Abrir ${ent.name} na Enciclopédia C6`}
                            >
                              <ItemIcon
                                entityKind="item"
                                canonicalId={ent.id}
                                iconKey={ent.icon || undefined}
                                name={ent.name}
                                size={32}
                                decorative
                              />
                              <span>{ent.name}</span>
                            </button>
                            {ent.grade && ent.grade !== 'NG' && <GradeBadge grade={ent.grade} compact />}
                            {ent.qtyText && <strong className="kaos-ed-cell-qty">{ent.qtyText}</strong>}
                          </span>
                        ) : (
                          <button
                            key={`npc-${ent.id}-${ei}`}
                            type="button"
                            className="link-chip"
                            onClick={() => onNavigate(buildRoute('monsters', String(ent.id)))}
                          >
                            {ent.name}
                          </button>
                        ),
                      )}
                    </div>
                  )
                }

                return (
                  <>
                    <section className="kaos-ed-intro">
                      {rich && rich.summaryChips.length > 0 && (
                        <div className="chip-cloud" style={{ marginBottom: 10 }} aria-label="Indicadores verificados do guia">
                          {rich.summaryChips.map((ch) => (
                            <span key={ch} className="mini-tag gold">{ch}</span>
                          ))}
                        </div>
                      )}
                      {rich && rich.introBlocks.length > 0 ? (
                        rich.introBlocks.map((para, i) => (
                          <p key={i} className="kaos-ed-text">
                            <RichAttributeText text={para} iconSize={16} locale={locale} />
                          </p>
                        ))
                      ) : (
                        <p className="kaos-ed-text">
                          <RichAttributeText text={activeArticle.summaryPt} iconSize={16} locale={locale} />
                        </p>
                      )}
                      <div className="kaos-ed-note">
                        <strong>Status Interlude C6:</strong> {activeArticle.compatibilityReason}
                      </div>
                    </section>

                    {rich && rich.sections.length > 0 ? (
                      <>
                        {rich.sections.map((sec) => (
                          <section key={sec.id} className="kaos-ed-panel" id={`ed-${sec.id}`}>
                            <h3 className="kaos-ed-h2">{sec.title}</h3>
                            {sec.paragraphs.map((p, pi) => (
                              <p key={pi} className="kaos-ed-text">
                                <RichAttributeText text={p} iconSize={16} locale={locale} />
                              </p>
                            ))}
                            {sec.lists.map((lst, li) => (
                              <ul key={li} className="kaos-ed-req-list">
                                {lst.map((item, ii) => (
                                  <li key={ii}>
                                    <RichAttributeText text={item} iconSize={16} locale={locale} />
                                  </li>
                                ))}
                              </ul>
                            ))}
                            {sec.images.length > 0 && (
                              <div className="kaos-ed-media-grid">
                                {sec.images.map((im) => (
                                  <figure key={im.src} className="kaos-ed-figure">
                                    <img src={im.src} alt={im.alt} loading="lazy" decoding="async" />
                                    {im.alt && <figcaption>{im.alt}</figcaption>}
                                  </figure>
                                ))}
                              </div>
                            )}
                            {sec.tables.map((tb, ti) => (
                              <details
                                key={tb.id}
                                id={`ed-table-${tb.id}`}
                                className="kaos-ed-fold"
                                open={!tb.collapsible || ti === 0}
                              >
                                <summary className="kaos-ed-foldh">
                                  <span>{tb.title}</span>
                                  <span className="kaos-ed-fold-badge">{tb.rowCount} registro(s)</span>
                                </summary>
                                <div className="kaos-ed-fold-body">
                                  <div className="kaos-enc-table-wrap kaos-item-table-wrap">
                                    <table className="kaos-enc-table kaos-item-table">
                                      {tb.headers.length > 0 && (
                                        <thead>
                                          <tr>{tb.headers.map((h, hi) => <th key={hi} scope="col">{h}</th>)}</tr>
                                        </thead>
                                      )}
                                      <tbody>
                                        {tb.rows.map((row, ri) => (
                                          <tr key={ri}>
                                            {row.map((cell, ci) => (
                                              <td key={ci}>{renderRichCell(cell)}</td>
                                            ))}
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>
                              </details>
                            ))}
                          </section>
                        ))}

                        {rich.merchantGroups.length > 0 && (
                          <section className="kaos-ed-panel" id="ed-merchants">
                            <h3 className="kaos-ed-h2">
                              NPCs &amp; Comerciantes Responsáveis ({rich.stats.merchantCount})
                            </h3>
                            <div className="kaos-ed-merchants-grid">
                              {rich.merchantGroups.map((grp) => (
                                <div key={grp.location} className="kaos-ed-merchant-card">
                                  <strong>{grp.location}</strong>
                                  <div className="chip-cloud" style={{ marginTop: 6 }}>
                                    {grp.npcs.map((npc) =>
                                      npc.id ? (
                                        <button
                                          key={`${grp.location}-${npc.name}`}
                                          type="button"
                                          className="link-chip"
                                          onClick={() => onNavigate(buildRoute('monsters', String(npc.id)))}
                                        >
                                          {npc.name}
                                        </button>
                                      ) : (
                                        <span key={`${grp.location}-${npc.name}`} className="mini-tag">{npc.name}</span>
                                      ),
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </section>
                        )}

                        {rich.readMore.length > 0 && (
                          <section className="kaos-ed-panel" id="ed-read-more">
                            <h3 className="kaos-ed-h2">Leia também</h3>
                            <div className="chip-cloud">
                              {rich.readMore.map((rm) => (
                                <button
                                  key={rm.slug}
                                  type="button"
                                  className="link-chip"
                                  onClick={() => onNavigate(buildRoute('mechanics', rm.slug))}
                                >
                                  {rm.label} →
                                </button>
                              ))}
                            </div>
                          </section>
                        )}
                      </>
                    ) : (
                      <>
                        {activeArticle.sections.length > 0 && (
                          <section className="kaos-ed-panel" id="ed-sections">
                            <h3 className="kaos-ed-h2">Estrutura e Tópicos do Guia ({activeArticle.sections.length})</h3>
                            <ol className="kaos-ed-section-list">
                              {activeArticle.sections.map((sec, idx) => (
                                <li key={idx} id={`ed-sec-${idx}`}>
                                  <span className="kaos-ed-sec-num">{String(idx + 1).padStart(2, '0')}</span>
                                  <span>{sec}</span>
                                </li>
                              ))}
                            </ol>
                          </section>
                        )}

                        {activeArticle.tables.length > 0 && (
                          <section className="kaos-ed-tables-group" id="ed-tables">
                            <h3 className="kaos-ed-h2">Tabelas de Referência ({activeArticle.tables.length})</h3>
                            {activeArticle.tables.map((tb, idx) => (
                              <details key={tb.index} id={`ed-table-${idx}`} className="kaos-ed-fold" open={idx < 2}>
                                <summary className="kaos-ed-foldh">
                                  <span>{tb.caption || `Seção de dados ${idx + 1}`}</span>
                                  <span className="kaos-ed-fold-badge">{tb.rows.length} linha(s)</span>
                                </summary>
                                <div className="kaos-ed-fold-body">
                                  <div className="kaos-ed-scroll">
                                    <table className="kaos-ed-table">
                                      {tb.headers.length > 0 && (
                                        <thead>
                                          <tr>{tb.headers.map((h, i) => <th key={i}>{h}</th>)}</tr>
                                        </thead>
                                      )}
                                      <tbody>
                                        {tb.rows.map((row, rIdx) => (
                                          <tr key={rIdx}>{row.map((cell, cIdx) => <td key={cIdx}>{cell}</td>)}</tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>
                              </details>
                            ))}
                          </section>
                        )}
                      </>
                    )}
                  </>
                )
              })()}

              {/* Requisitos / Observações (g-note) */}
              {activeArticle.requirements.length > 0 && (
                <section className="kaos-ed-panel" id="ed-requirements">
                  <h3 className="kaos-ed-h2">Requisitos &amp; Condições Verificadas</h3>
                  <ul className="kaos-ed-req-list">
                    {activeArticle.requirements.map((req, idx) => (
                      <li key={idx}>{req}</li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Fórmulas Reais vs Atributos/Bônus/Efeitos (classificação honesta C6) */}
              {activeArticle.formulas.length > 0 && (() => {
                const realFormulas = activeArticle.formulas.filter((fm) => isRealMathFormula(fm.expression))
                const statEffects = activeArticle.formulas.filter((fm) => !isRealMathFormula(fm.expression))
                return (
                  <>
                    {realFormulas.length > 0 && (
                      <details className="kaos-ed-fold" id="ed-formulas" open>
                        <summary className="kaos-ed-foldh">
                          <span>Fórmulas Interlude C6 ({realFormulas.length})</span>
                          <span className="kaos-ed-fold-badge">Cálculo C6</span>
                        </summary>
                        <div className="kaos-ed-fold-body">
                          <ul className="compact-links-list">
                            {realFormulas.map((fm) => (
                              <li key={fm.index}>
                                <div>
                                  <code>{fm.expression}</code>
                                  <small className="farm-quest-sub">{fm.contextPt}</small>
                                </div>
                                <span className="entity-badges">
                                  {fm.calculatorId && (
                                    <button type="button" className="link-chip" onClick={() => setShowCalculators(true)}>
                                      Abrir Calculadora
                                    </button>
                                  )}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </details>
                    )}
                    {statEffects.length > 0 && (
                      <details className="kaos-ed-fold" id="ed-effects" open={realFormulas.length === 0}>
                        <summary className="kaos-ed-foldh">
                          <span>Atributos, Bônus &amp; Efeitos ({statEffects.length})</span>
                          <span className="kaos-ed-fold-badge">Referência C6</span>
                        </summary>
                        <div className="kaos-ed-fold-body">
                          <ul className="compact-links-list">
                            {statEffects.map((fm) => (
                              <li key={fm.index}>
                                <div>
                                  <strong>{fm.expression}</strong>
                                  <small className="farm-quest-sub">{fm.contextPt}</small>
                                </div>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </details>
                    )}
                  </>
                )
              })()}

              {/* Links Internos Relacionados (loc-chip / it-link) */}
              {activeArticle.internalLinks.length > 0 && (
                <section className="kaos-ed-panel" id="ed-links">
                  <h3 className="kaos-ed-h2">Entidades Relacionadas no KAOS WIKI ({activeArticle.internalLinks.length})</h3>
                  <div className="chip-cloud">
                    {activeArticle.internalLinks.map((lnk) => (
                      <button key={lnk.localRoute} type="button" className="link-chip" onClick={() => onNavigate(lnk.localRoute)}>
                        {lnk.label}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Ações Editoriais (Compartilhar, Sugerir correção via moderação admin, Referência) */}
              <footer className="provenance-bar">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                  <button
                    type="button"
                    className="link-chip"
                    onClick={() => {
                      navigator.clipboard?.writeText(window.location.href).catch(() => {})
                    }}
                  >
                    Compartilhar guia
                  </button>
                  <button type="button" className="link-chip" onClick={() => onNavigate('/community')}>
                    Sugerir correção / Feedback
                  </button>
                </div>
                <a href={activeArticle.sourceUrl} target="_blank" rel="noreferrer">Referência original ↗</a>
              </footer>

              {/* Navegação Anterior / Próximo */}
              <nav className="kaos-ed-prevnext" aria-label="Navegação entre artigos">
                {prevArticle ? (
                  <button type="button" className="kaos-ed-nav-btn" onClick={() => onNavigate(buildRoute('mechanics', prevArticle.slug))}>
                    <small>← Artigo anterior</small>
                    <strong>{prevArticle.titlePt}</strong>
                  </button>
                ) : <span />}
                {nextArticle ? (
                  <button type="button" className="kaos-ed-nav-btn is-next" onClick={() => onNavigate(buildRoute('mechanics', nextArticle.slug))}>
                    <small>Próximo artigo →</small>
                    <strong>{nextArticle.titlePt}</strong>
                  </button>
                ) : <span />}
              </nav>

              {/* Artigos Relacionados no Mesmo Tópico */}
              {relatedArticles.length > 0 && (
                <section className="kaos-ed-related" aria-label="Artigos relacionados">
                  <h3 className="kaos-ed-h2">Artigos Relacionados em {activeArticle.topic}</h3>
                  <div className="kaos-ed-grid">
                    {relatedArticles.map((rel) => {
                      const dims = getArticleCoverDimensions(rel.slug)
                      return (
                        <article
                          key={rel.id}
                          className="kaos-ed-card"
                          style={{ ['--ed-acc' as string]: getTopicAccent(rel.topic) }}
                        >
                          <button
                            type="button"
                            className="kaos-ed-card-btn"
                            onClick={() => onNavigate(buildRoute('mechanics', rel.slug))}
                          >
                            <div className="kaos-ed-card-media">
                              <img
                                src={getArticleCover(rel.slug)}
                                alt={rel.titlePt}
                                width={dims.width}
                                height={dims.height}
                                loading="lazy"
                                decoding="async"
                              />
                              <div className="kaos-ed-card-cats">
                                <span className="kaos-ed-card-cat">{rel.topic}</span>
                              </div>
                            </div>
                            <div className="kaos-ed-card-body">
                              <h4 className="kaos-ed-card-title">{getCleanCardTitle(rel)}</h4>
                              <p className="kaos-ed-card-desc">{getCleanCardExcerpt(rel)}</p>
                              <div className="kaos-ed-card-foot">
                                <span>{COMPAT_LABELS[rel.interludeCompatibility].label}</span>
                                <strong>Ler guia →</strong>
                              </div>
                            </div>
                          </button>
                        </article>
                      )
                    })}
                  </div>
                </section>
              )}
            </article>

            {/* Sidebar Editorial Fixa — Sumário Navegável (ez-toc) & Indicadores */}
            <aside className="kaos-ed-sidebar" aria-label={ui.tocTitle}>
              <nav className="kaos-ed-toc" aria-label={ui.tocTitle}>
                <h4>{ui.tocTitle}</h4>
                <ul>
                  <li><a href="#ed-intro">{ui.tocOverview}</a></li>
                  {(() => {
                    const rich = richBySlug[activeArticle.slug] ?? richEditorialBySlugDefault[activeArticle.slug]
                    if (rich && rich.sections.length > 0) {
                      return (
                        <>
                          {rich.sections.map((sec) => (
                            <li key={sec.id}>
                              <a href={`#ed-${sec.id}`}>{sec.title}</a>
                              {sec.tables.length > 0 && sec.tables.length <= 20 && (
                                <ul className="kaos-ed-toc-sub">
                                  {sec.tables.map((tb) => (
                                    <li key={tb.id}>
                                      <a href={`#ed-table-${tb.id}`}>{tb.title}</a>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </li>
                          ))}
                          {rich.merchantGroups.length > 0 && (
                            <li><a href="#ed-merchants">{ui.tocMerchants} ({rich.stats.merchantCount})</a></li>
                          )}
                          {rich.readMore.length > 0 && (
                            <li><a href="#ed-read-more">{ui.tocReadMore}</a></li>
                          )}
                        </>
                      )
                    }
                    return (
                      <>
                        {activeArticle.sections.length > 0 && <li><a href="#ed-sections">{ui.tocTitle} ({activeArticle.sections.length})</a></li>}
                        {activeArticle.requirements.length > 0 && <li><a href="#ed-requirements">Requirements ({activeArticle.requirements.length})</a></li>}
                        {activeArticle.formulas.length > 0 && <li><a href="#ed-formulas">Formulas ({activeArticle.formulas.length})</a></li>}
                        {activeArticle.tables.map((tb, idx) => (
                          <li key={tb.index}>
                            <a href={`#ed-table-${idx}`}>{tb.caption || `#${idx + 1}`}</a>
                          </li>
                        ))}
                      </>
                    )
                  })()}
                  {activeArticle.internalLinks.length > 0 && <li><a href="#ed-links">{ui.tocRelated}</a></li>}
                </ul>
              </nav>

              <div className="kaos-ed-stats-box">
                <h4>{ui.aboutGuide}</h4>
                <dl className="kaos-ed-stat-list">
                  <div><dt>{ui.categoryLabel}</dt><dd>{getLocalizedTopic(activeArticle.topic)}</dd></div>
                  <div><dt>{ui.chronicleLabel}</dt><dd>Interlude C6</dd></div>
                </dl>
                <button type="button" className="detail-action" style={{ width: '100%', marginTop: 10 }} onClick={() => setShowCalculators(true)}>
                  {ui.openCalcBtn}
                </button>
                <button type="button" className="link-chip" style={{ width: '100%', marginTop: 6 }} onClick={() => onNavigate('/community')}>
                  {ui.submitSuggestion}
                </button>
              </div>
            </aside>
          </div>
        </div>
      ) : (
        /* =====================================================================
           CATÁLOGO EDITORIAL EM GRID 3 COLUNAS + SIDEBAR CONTEXTUAL
           (KAOS — Editorial Catalog Standard · Fidelidade Estrutural L2Servera)
           ===================================================================== */
        <div className="kaos-ed-catalog-layout">
          <section className="kaos-ed-catalog" aria-label={ui.catalogTitle}>
            <header className="kaos-ed-section-head">
              <div>
                <span className="eyebrow">{ui.catalogEyebrow}</span>
                <h2>{ui.catalogTitle}</h2>
              </div>
              <div className="pager">
                <button type="button" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>{ui.prev}</button>
                <span>{ui.pageLabel} {safePage}/{totalPages}</span>
                <button type="button" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>{ui.next}</button>
              </div>
            </header>

            {pageItems.length === 0 ? (
              <p className="section-empty">{ui.emptyCatalog}</p>
            ) : (
              <div className="kaos-ed-grid">
                {pageItems.map((art, idx) => {
                  const badge = COMPAT_LABELS[art.interludeCompatibility]
                  const dims = getArticleCoverDimensions(art.slug)
                  return (
                    <article
                      key={art.id}
                      className="kaos-ed-card"
                      style={{ ['--ed-acc' as string]: getTopicAccent(art.topic) }}
                    >
                      <button
                        type="button"
                        className="kaos-ed-card-btn"
                        onClick={() => onNavigate(buildRoute('mechanics', art.slug))}
                      >
                        <div className="kaos-ed-card-media">
                          <img
                            src={getArticleCover(art.slug)}
                            alt={getLocalizedTitle(art)}
                            width={dims.width}
                            height={dims.height}
                            loading={idx < 6 ? 'eager' : 'lazy'}
                            decoding="async"
                          />
                          <div className="kaos-ed-card-cats">
                            <span className="kaos-ed-card-cat">{getLocalizedTopic(art.topic)}</span>
                          </div>
                        </div>
                        <div className="kaos-ed-card-body">
                          <h3 className="kaos-ed-card-title">{getLocalizedTitle(art)}</h3>
                          <p className="kaos-ed-card-desc">{getLocalizedExcerpt(art)}</p>
                          <div className="kaos-ed-card-foot">
                            <span className={`kaos-ed-card-badge is-${badge.tone}`}>{badge.label}</span>
                            <strong>{ui.readGuide}</strong>
                          </div>
                        </div>
                      </button>
                    </article>
                  )
                })}
              </div>
            )}

            {totalPages > 1 && (
              <div className="kaos-ed-bottom-pager">
                <button type="button" className="pill" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                  {ui.prevPage}
                </button>
                <span>{ui.pageLabel} {safePage} {ui.ofLabel} {totalPages} ({filtered.length} {ui.articlesLabel})</span>
                <button type="button" className="pill" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
                  {ui.nextPage}
                </button>
              </div>
            )}
          </section>

          <aside className="kaos-ed-catalog-sidebar" aria-label={ui.sideGuideTitle}>
            <div className="kaos-ed-side-card">
              <div className="kaos-ed-side-head">
                <span className="kaos-ed-side-eyebrow">{ui.sideGuideEyebrow}</span>
                <h3>{ui.sideGuideTitle}</h3>
              </div>
              <nav className="kaos-ed-side-links" aria-label={ui.sideGuideTitle}>
                {[
                  { to: '/encyclopedia', title: 'Enciclopédia C6', sub: 'Items, Monsters & NPCs' },
                  { to: '/quests', title: 'Quests Interlude C6', sub: '341 Quests & Guides' },
                  { to: '/sets', title: 'Armor Sets C6', sub: '51 Sets & Recipes' },
                  { to: '/special-abilities', title: 'Weapon Special Abilities', sub: 'Soul Crystals & Dual +4' },
                  { to: '/luxury', title: 'Luxury Shop Giran', sub: 'Crystals & Trades C6' },
                ].map((lnk) => (
                  <button
                    key={lnk.to}
                    type="button"
                    className="kaos-ed-side-link"
                    onClick={() => onNavigate(lnk.to)}
                  >
                    <span>
                      <strong>{lnk.title}</strong>
                      <small>{lnk.sub}</small>
                    </span>
                    <span className="kaos-ed-side-arrow" aria-hidden="true">→</span>
                  </button>
                ))}
              </nav>
            </div>

            <div className="kaos-ed-side-card">
              <div className="kaos-ed-side-head">
                <span className="kaos-ed-side-eyebrow">{ui.sideCatsEyebrow}</span>
                <h3>{ui.sideCatsTitle}</h3>
              </div>
              <div className="kaos-ed-topic-list" role="group" aria-label={ui.sideCatsTitle}>
                <button
                  type="button"
                  className={`kaos-ed-topic-btn ${topicFilter === '' ? 'is-active' : ''}`}
                  onClick={() => {
                    setTopicFilter('')
                    setQuery('')
                    setPage(1)
                  }}
                >
                  <span>{ui.allTopicsSide}</span>
                  <span>{ORDERED_ARTICLES.length}</span>
                </button>
                {topics.map((t) => (
                  <button
                    key={t.name}
                    type="button"
                    className={`kaos-ed-topic-btn ${topicFilter === t.name ? 'is-active' : ''}`}
                    onClick={() => {
                      setTopicFilter(t.name)
                      setQuery('')
                      setPage(1)
                    }}
                  >
                    <span>{getLocalizedTopic(t.name)}</span>
                    <span>{t.count}</span>
                  </button>
                ))}
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
