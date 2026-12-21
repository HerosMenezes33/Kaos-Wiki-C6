import { encyclopediaTab } from './modules/portal2/routes'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import databaseJson from './data/atlas.json'
import { AtlasHeroHeader } from './components/AtlasHeroHeader'
import { DetailPanel } from './components/DetailPanel'
import { GlobalNavigationHeader } from './components/GlobalNavigationHeader'
import { RecipePanel } from './components/RecipePanel'
import { GlobalFooter } from './components/GlobalFooter'
import { SmartScrollTopButton } from './components/SmartScrollTopButton'
import { GlobalCommentSection } from './components/forms'
import { KaosIdentityProvider } from './lib/identityContext'
import { RecipeModalProvider } from './components/tables/RecipeDetailModal'
import { ToastHost } from './components/ToastHost'
import {
  buildGoogleOidcAuthorizeUrl,
  loadAuthSession,
  VISITOR_SESSION,
  type AuthSession,
  type UserRole,
} from './lib/authRbac'
import { filterRecipes, groupByGrade, type Filters } from './lib/catalog'
import { buildDiscordAuthorizeUrl } from './lib/discordAuth'
import { useI18n } from './lib/i18nContext'
import { buildRoute, useRouter, type ModuleId } from './lib/router'
import { applyRouteSeo } from './lib/seo'
import { smartSearch } from './lib/smartSearch'
import {
  classifyItemRolePt,
  fetchApiItems,
  fetchApiMonsters,
  fetchApiSkills,
} from './lib/kaosApiClient'
import { exportCollected, importCollected, loadCollected, saveCollected } from './lib/storage'
import {
  applyThemeToDocument,
  loadThemePreference,
  saveThemePreference,
  type ThemePreference,
} from './lib/theme'
import {
  fetchAuthProvidersStatus,
  fetchCurrentGoogleUser,
  type AuthProvidersStatus,
  type GoogleUserProfile,
} from './lib/googleAuth'
import { SEVEN_SIGNS_DATA } from './modules/knowledge/sevenSignsData'
import { OLYMPIAD_HERO_DATA } from './modules/knowledge/olympiadHeroData'
import { CLAN_HALL_DATA } from './modules/knowledge/clanHallData'
import type { AtlasDatabase, Grade, Method, Recipe } from './types'
import './site-chrome.css'

const CommandPalette = lazy(() => import('./components/CommandPalette').then((m) => ({ default: m.CommandPalette })))
const KaosAuthModal = lazy(() => import('./components/KaosAuthModal').then((m) => ({ default: m.KaosAuthModal })))
const CommunityFeedHub = lazy(() => import('./modules/community/CommunityFeedHub').then((m) => ({ default: m.CommunityFeedHub })))
const UserProfileHub = lazy(() => import('./modules/profile/UserProfileHub').then((m) => ({ default: m.UserProfileHub })))
const PortalHome = lazy(() => import('./modules/portal/PortalHome').then((module) => ({ default: module.PortalHome })))
const PortalTwo = lazy(() => import('./modules/portal2/PortalTwo'))
const PlayerHubV2 = lazy(() => import('./modules/companion/PlayerHubV2').then((m) => ({ default: m.PlayerHubV2 })))
const CraftAtlas = lazy(() => import('./modules/craft/CraftAtlas').then((m) => ({ default: m.CraftAtlas })))
const UnifiedEncyclopedia = lazy(() => import('./modules/encyclopedia/UnifiedEncyclopedia').then((m) => ({ default: m.UnifiedEncyclopedia })))
const FarmAtlas = lazy(() => import('./modules/farm/FarmAtlas').then((m) => ({ default: m.FarmAtlas })))
const KnowledgeGraph = lazy(() => import('./modules/graph/KnowledgeGraph').then((m) => ({ default: m.KnowledgeGraph })))
const LuxuryShop = lazy(() => import('./modules/luxury/LuxuryShop').then((m) => ({ default: m.LuxuryShop })))
const GameMechanicsAtlas = lazy(() => import('./modules/mechanics/GameMechanicsAtlas').then((m) => ({ default: m.GameMechanicsAtlas })))
const KnowledgePillarPage = lazy(() => import('./modules/knowledge/KnowledgePillarPage').then((m) => ({ default: m.KnowledgePillarPage })))
const QuestAtlas = lazy(() => import('./modules/quests/QuestAtlas').then((m) => ({ default: m.QuestAtlas })))
const ServersDirectory = lazy(() => import('./modules/servers/ServersDirectory').then((m) => ({ default: m.ServersDirectory })))
const ArmorSetsAtlas = lazy(() => import('./modules/sets/ArmorSetsAtlas').then((m) => ({ default: m.ArmorSetsAtlas })))
const WeaponSpecialAbilitiesAtlas = lazy(() => import('./modules/weapons/WeaponSpecialAbilitiesAtlas').then((m) => ({ default: m.WeaponSpecialAbilitiesAtlas })))
const CharacterSimulator = lazy(() => import('./modules/simulator/CharacterSimulator').then((m) => ({ default: m.CharacterSimulator })))
const SkillAtlas = lazy(() => import('./modules/skills/SkillAtlas').then((m) => ({ default: m.SkillAtlas })))
const CraftWorkshop = lazy(() => import('./modules/workshop/CraftWorkshop').then((m) => ({ default: m.CraftWorkshop })))
const InteractiveWorkspace = lazy(() => import('./modules/workspace/InteractiveWorkspace').then((m) => ({ default: m.InteractiveWorkspace })))
const WorldAtlas = lazy(() => import('./modules/world/WorldAtlas').then((m) => ({ default: m.WorldAtlas })))
const AugmentationTool = lazy(() => import('./modules/tools/AugmentationTool').then((m) => ({ default: m.AugmentationTool })))
const MobComparatorTool = lazy(() => import('./modules/tools/MobComparatorTool').then((m) => ({ default: m.MobComparatorTool })))
const MessageStudioTool = lazy(() => import('./modules/tools/MessageStudioTool').then((m) => ({ default: m.MessageStudioTool })))
const TeleportCostTool = lazy(() => import('./modules/tools/TeleportCostTool').then((m) => ({ default: m.TeleportCostTool })))
const TierListTool = lazy(() => import('./modules/tools/TierListTool').then((m) => ({ default: m.TierListTool })))
const XpCurveTool = lazy(() => import('./modules/tools/XpCurveTool').then((m) => ({ default: m.XpCurveTool })))
const AboutInstitutionalPage = lazy(() => import('./modules/institutional/AboutInstitutionalPage').then((m) => ({ default: m.AboutInstitutionalPage })))
const EmbedWidgetView = lazy(() => import('./modules/embed/EmbedWidgetView').then((m) => ({ default: m.EmbedWidgetView })))

const database = databaseJson as AtlasDatabase
const initialFilters: Filters = { query: '', method: '', status: '', grade: '' }
const monsterLevels = Object.fromEntries(Object.entries(database.monsters).map(([id, monster]) => [id, monster.level]))

const materialGrades: Grade[] = ['D', 'C', 'B']
const shotGrades: Grade[] = ['D', 'C', 'B', 'A', 'S']
const smithGrades: Grade[] = ['B']

const methodOptions: Array<{ value: '' | Method; label: string; tone?: string }> = [
  { value: '', label: 'Todos' },
  { value: 'Spoil', label: 'Spoil', tone: 'spoil' },
  { value: 'Drop', label: 'Drop', tone: 'drop' },
  { value: 'Blacksmith', label: 'Blacksmith', tone: 'blacksmith' },
]

const statusOptions: Array<{ value: '' | 'pending' | 'done'; label: string }> = [
  { value: '', label: 'Todos' },
  { value: 'pending', label: 'Pendentes' },
  { value: 'done', label: 'Coletadas' },
]

const gradeOptions: Grade[] = ['D', 'C', 'B', 'A', 'S']

const navModules: Array<{ id: ModuleId; label: string; href: string }> = [
  { id: 'portal', label: 'Portal', href: '/' },
  { id: 'search', label: 'Busca', href: '/search' },
  { id: 'recipes', label: 'Recipes', href: '/side' },
  { id: 'quests', label: 'Quests', href: '/quests' },
  { id: 'sets', label: 'Sets', href: '/sets' },
  { id: 'monsters', label: 'Monstros', href: '/monsters' },
  { id: 'items', label: 'Itens', href: '/items' },
  { id: 'skills', label: 'Skills', href: '/skills' },
  { id: 'mechanics', label: 'Mecânicas', href: '/mechanics' },
  { id: 'craft', label: 'Craft', href: '/craft' },
  { id: 'workshop', label: 'Workshop', href: '/workshop' },
  { id: 'simulator', label: 'Simulador', href: '/simulator' },
  { id: 'farm', label: 'Farm', href: '/farm' },
  { id: 'map', label: 'Mapa', href: '/map' },
  { id: 'servers', label: 'Servidores', href: '/servers' },
]

export default function App() {
  const { locale, setLocale, t } = useI18n()
  const { route, navigate } = useRouter()

  useEffect(() => {
    applyRouteSeo(route, locale)
  }, [route, locale])
  const [filters, setFilters] = useState(initialFilters)
  const [collected, setCollected] = useState(loadCollected)
  const [session, setSession] = useState<AuthSession>(loadAuthSession)
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [contextualAuthReason, setContextualAuthReason] = useState('')
  const [googleUser, setGoogleUser] = useState<GoogleUserProfile | null>(null)
  const [authProvidersStatus, setAuthProvidersStatus] = useState<AuthProvidersStatus | null>(null)
  const [commandOpen, setCommandOpen] = useState(false)
  const [authError, setAuthError] = useState('')
  const [themePref, setThemePref] = useState<ThemePreference>(loadThemePreference)

  useEffect(() => {
    applyThemeToDocument(themePref)
    saveThemePreference(themePref)
    if (themePref !== 'auto' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-color-scheme: light)')
    const onChange = () => applyThemeToDocument('auto')
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [themePref])

  const cycleTheme = () => {
    setThemePref((cur) => (cur === 'dark' ? 'light' : cur === 'light' ? 'auto' : 'dark'))
  }
  const themeLabel = themePref === 'dark' ? 'Escuro' : themePref === 'light' ? 'Claro' : 'Automático'
  const lockTooltip =
    locale.startsWith('en')
      ? 'Sign-in required'
      : locale.startsWith('ru')
        ? 'Требуется вход'
        : locale.startsWith('es')
          ? 'Requiere inicio de sesión'
          : 'Requer autenticação'

  const themeTooltip =
    locale.startsWith('en')
      ? `Theme: ${themePref === 'dark' ? 'Dark' : themePref === 'light' ? 'Light' : 'Auto'} — Switch theme`
      : locale.startsWith('ru')
        ? `Тема: ${themePref === 'dark' ? 'Тёмная' : themePref === 'light' ? 'Светлая' : 'Авто'} — Переключить тему`
        : locale.startsWith('es')
          ? `Tema: ${themePref === 'dark' ? 'Oscuro' : themePref === 'light' ? 'Claro' : 'Automático'} — Cambiar tema`
          : `Tema: ${themeLabel} — Alternar tema`
  const [headerSearchQuery, setHeaderSearchQuery] = useState('')
  const [headerApiHits, setHeaderApiHits] = useState<Array<{ id: string; kind: string; title: string; subtitle: string; route: string }>>([])
  const [headerSearchLoading, setHeaderSearchLoading] = useState(false)

  useEffect(() => {
    const trimmed = headerSearchQuery.trim()
    if (trimmed.length < 2) {
      setHeaderApiHits([])
      setHeaderSearchLoading(false)
      return
    }
    const ctrl = new AbortController()
    const timer = window.setTimeout(async () => {
      setHeaderSearchLoading(true)
      try {
        const [itRes, mobRes, skRes] = await Promise.all([
          fetchApiItems({ q: trimmed, limit: 12 }, ctrl.signal).catch(() => null),
          fetchApiMonsters({ q: trimmed, limit: 6 }, ctrl.signal).catch(() => null),
          fetchApiSkills({ q: trimmed, category: 'all', limit: 6 }, ctrl.signal).catch(() => null),
        ])
        if (ctrl.signal.aborted) return
        const next: Array<{ id: string; kind: string; title: string; subtitle: string; route: string }> = []
        for (const it of itRes?.items ?? []) {
          next.push({
            id: `api-item-${it.id}`,
            kind: classifyItemRolePt(it),
            title: it.name,
            subtitle: [it.grade && it.grade !== 'NONE' ? `Grade ${it.grade}` : null, `ID ${it.id}`].filter(Boolean).join(' · '),
            route: `/items/${it.id}`,
          })
        }
        for (const mob of mobRes?.items ?? []) {
          const isBoss = mob.npc_type === 'L2RaidBoss' || mob.npc_type === 'L2GrandBoss'
          next.push({
            id: `api-mob-${mob.id}`,
            kind: isBoss ? 'Raid Boss' : 'Monstro',
            title: mob.name,
            subtitle: `Lv.${mob.level ?? '?'} · ID ${mob.id}`,
            route: `/monsters/${mob.id}`,
          })
        }
        for (const sk of skRes?.items ?? []) {
          next.push({
            id: `api-skill-${sk.skill_id}`,
            kind: 'Skill',
            title: sk.name,
            subtitle: `ID ${sk.skill_id}`,
            route: `/skills?skillId=${sk.skill_id}`,
          })
        }
        setHeaderApiHits(next)
      } finally {
        if (!ctrl.signal.aborted) setHeaderSearchLoading(false)
      }
    }, 120)
    return () => {
      window.clearTimeout(timer)
      ctrl.abort()
    }
  }, [headerSearchQuery])

  const headerSearchHits = useMemo(() => {
    const trimmed = headerSearchQuery.trim()
    if (trimmed.length < 2) return []
    const localHits = smartSearch(trimmed, { limit: 14, includePrivate: false }).hits.map((h) => ({
      id: h.id,
      kind: String(h.kind),
      title: h.title,
      subtitle: h.subtitle,
      route: h.route,
    }))
    const merged = [...headerApiHits]
    for (const hit of localHits) {
      if (!merged.some((m) => m.title.toLowerCase() === hit.title.toLowerCase())) {
        merged.push(hit)
      }
    }
    return merged.slice(0, 24)
  }, [headerSearchQuery, headerApiHits])

  // Hidrata sessão autenticada do cookie HttpOnly do backend ao recarregar a página
  useEffect(() => {
    let active = true
    fetch('/api/auth/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { ok?: boolean; session?: AuthSession | null } | null) => {
        if (active && data?.ok && data.session?.authenticated) {
          setSession(data.session)
        }
      })
      .catch(() => {
        // Modo offline/estático permanece como visitante
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    void fetchCurrentGoogleUser().then(setGoogleUser)
    void fetchAuthProvidersStatus().then(setAuthProvidersStatus)
    try {
      const params = new URLSearchParams(window.location.search)
      const oauthErr = params.get('auth_error')
      if (oauthErr) {
        const msg =
          oauthErr === 'access_denied'
            ? 'Autenticação cancelada. Nenhum dado foi compartilhado — tente novamente quando desejar.'
            : `Não foi possível concluir a autenticação (${oauthErr}). Tente novamente.`
        setAuthError(msg)
        setAuthModalOpen(true)
        params.delete('auth_error')
        const cleanQuery = params.toString()
        const cleanUrl = `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}${window.location.hash}`
        window.history.replaceState({}, '', cleanUrl)
      }
    } catch {
      // ignore URL parsing issues
    }
  }, [])

  const openContextualGoogleAuth = (reason = '') => {
    setContextualAuthReason(reason)
    setAuthModalOpen(true)
  }

  const handleGoogleLogout = async () => {
    try {
      await fetch('/api/auth/google/logout', { method: 'POST', credentials: 'include' })
    } catch {
      // ignore offline
    }
    setGoogleUser(null)
  }

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
    } catch {
      // ignore offline
    }
    setSession(VISITOR_SESSION)
  }

  const requestLocalEvalSession = async (role: Exclude<UserRole, 'visitor'>) => {
    setAuthError('')
    try {
      const resp = await fetch('/api/auth/local-eval-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      })
      if (!resp.ok) {
        setAuthError(`Serviço de autenticação indisponível no momento (código ${resp.status}).`)
        return
      }
      const data = (await resp.json()) as { ok?: boolean; session?: AuthSession; error?: string }
      if (!data.ok || !data.session) {
        setAuthError(data.error ?? 'Não foi possível iniciar a sessão.')
        return
      }
      setSession(data.session)
      setAuthModalOpen(false)
    } catch {
      setAuthError('Conexão com o serviço de autenticação indisponível neste modo offline.')
    }
  }
  const [selectedKey, setSelectedKey] = useState(() => {
    if (route.module === 'recipes' && route.slug) {
      const match = database.recipes.find((r) => r.key === route.slug)
      if (match) return match.key
    }
    return database.recipes[0].key
  })
  const importInput = useRef<HTMLInputElement>(null)
  const searchInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (route.module === 'recipes' && route.slug) {
      const match = database.recipes.find((r) => r.key === route.slug)
      if (match) setSelectedKey(match.key)
    }
  }, [route.module, route.slug])

  useEffect(() => {
    if (route.pathname === '/portal' || route.pathname === '/portal-2') {
      navigate('/', { replace: true })
    }
  }, [navigate, route.pathname])

  useEffect(() => {
    const titles: Record<string, string> = {
      portal: 'KAOS Atlas | Portal Oficial',
      wiki: 'KAOS WIKI | Lineage II — Interlude C6',
      search: 'KAOS WIKI | Smart Search & Knowledge Engine',
      recipes: 'KAOS WIKI | Recipe Tracker',
      quests: 'KAOS WIKI | Quest Atlas',
      sets: 'KAOS WIKI | Armor Sets C6',
      monsters: 'KAOS WIKI | Bestiário Interlude C6',
      items: 'KAOS WIKI | Catálogo de Itens C6',
      luxury: 'KAOS WIKI | Luxury Shop de Giran C6',
      craft: 'KAOS WIKI | Teleport · Soul Crystal · Market',
      workshop: 'KAOS WIKI | Craft Workshop & Grafo C6',
      simulator: 'KAOS WIKI | Character Simulator C6',
      farm: 'KAOS WIKI | Smart Farm C6',
      skills: 'KAOS WIKI | Skills & Classes C6',
      mechanics: 'KAOS WIKI | Mecânicas & Guias C6',
      map: 'KAOS WIKI | Mapa de Aden C6',
      graph: 'KAOS WIKI | Knowledge Graph C6',
      raids: 'KAOS WIKI | Raid Boss Center C6',
      servers: 'KAOS WIKI | Servidores Interlude C6',
      community: 'KAOS WIKI | Feed, Patch Notes & Contribuições',
      profile: 'KAOS WIKI | Meu Perfil & Privacidade LGPD',
      companion: 'KAOS WIKI | Clan Tools · Player Hub & CP',
      workspace: 'KAOS WIKI | Workspace',
      clan: 'KAOS WIKI | Clan Tools · Discord Center',
      admin: 'KAOS WIKI | Área Administrativa Isolada',
      'not-found': 'KAOS WIKI | Página não encontrada',
    }
    document.title = titles[route.module] ?? 'KAOS WIKI | Lineage II — Interlude C6'
  }, [route.module])

  const selected = database.recipes.find((recipe) => recipe.key === selectedKey) ?? database.recipes[0]
  const selectedMonster = selected.monsterId ? database.monsters[String(selected.monsterId)] : undefined
  const collectedCount = database.recipes.filter((recipe) => collected[recipe.key]).length
  const pendingCount = database.recipes.length - collectedCount
  const progress = Math.round((collectedCount / database.recipes.length) * 100)
  const filtered = useMemo(() => filterRecipes(database.recipes, filters, collected), [filters, collected])
  const hasActiveFilters = Boolean(filters.query || filters.method || filters.status || filters.grade)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setCommandOpen((v) => !v)
        return
      }
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return
      event.preventDefault()
      searchInput.current?.focus()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const updateCollected = (recipe: Recipe, checked: boolean) => {
    setCollected((current) => {
      const next = { ...current, [recipe.key]: checked }
      saveCollected(next)
      return next
    })
  }

  const selectRecipe = (recipe: Recipe) => {
    setSelectedKey(recipe.key)
    if (route.pathname !== '/') {
      navigate(buildRoute('recipes', recipe.key))
    }
    if (window.innerWidth <= 1100) requestAnimationFrame(() => {
      const detail = document.getElementById('detalhes')
      if (detail && 'scrollIntoView' in detail) detail.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const resetFilters = () => setFilters(initialFilters)

  const handleNavClick = (event: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    navigate(href)
  }

  if (route.module === 'embed') {
    const [embedType = 'portal', embedId = 'overview'] = (route.slug || 'portal/overview').split('/')
    return (
      <Suspense fallback={<div className="kaos-route-loading">Carregando widget KAOS…</div>}>
        <EmbedWidgetView entityType={embedType} entityOrShareId={embedId} />
      </Suspense>
    )
  }

  const COMMENTABLE_MODULES = new Set([
    'quests',
    'mechanics',
    'sets',
    'encyclopedia',
    'items',
    'monsters',
    'raids',
    'npcs',
    'special-abilities',
    'skills',
    'luxury',
    'craft',
    'workshop',
    'farm',
    'simulator',
    'augmentation',
    'mob-comparator',
    'msg-editor',
    'teleport-cost',
    'tier-list',
    'xp-curve',
  ])
  const showContextualComments = COMMENTABLE_MODULES.has(route.module)
  const contextualCommentRef = route.slug ? `${route.module}:${route.slug}` : route.module

  return (
    <KaosIdentityProvider user={googleUser} onRequestAuth={openContextualGoogleAuth}>
      <RecipeModalProvider onNavigate={navigate}>
      {route.module === 'recipes' ? (
        <header className="site-header">
          <a className="skip-link" href="#conteudo-principal">Pular para o conteúdo</a>
          <div className="header-identity">
            <div className="brand-crest" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path d="M12 2L20 6.5V12.5C20 17.2 16.5 20.6 12 22C7.5 20.6 4 17.2 4 12.5V6.5L12 2Z" />
                <path d="M12 6.5L15.5 12L12 17.5L8.5 12L12 6.5Z" fill="currentColor" fillOpacity="0.22" />
              </svg>
            </div>
            <div className="brand">LINEAGE II <span>/ KAOS</span></div>
            <div className="header-title">
              <h1>KAOS Atlas</h1>
              <span>Crônica Interlude · Database</span>
            </div>
          </div>
          <nav className="module-nav" aria-label="Módulos do KAOS Atlas">
            {navModules.map((mod) => {
              const active = route.module === mod.id
              return (
                <a
                  key={mod.id}
                  href={mod.href}
                  className={active ? 'is-active' : undefined}
                  aria-current={active ? 'page' : undefined}
                  onClick={(event) => handleNavClick(event, mod.href)}
                >
                  {mod.label}
                </a>
              )
            })}
            <a href="/#kaos-contato">Contato e patrocínio</a>
          </nav>
          <section className="progress-strip" aria-label="Resumo da coleção">
            <div className="stat-tile"><span>Total</span><strong>{database.recipes.length}</strong></div>
            <div className="stat-tile complete"><span>Coletadas</span><strong>{collectedCount}</strong></div>
            <div className="stat-tile pending"><span>Pendentes</span><strong>{pendingCount}</strong></div>
            <div className="progress-inline">
              <span className="progress-label">Progresso</span>
              <strong>{progress}%</strong>
              <div className="meter" role="progressbar" aria-label="Progresso da coleção" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
                <span style={{ width: `${progress}%` }} />
              </div>
            </div>
          </section>
        </header>
      ) : (
        <GlobalNavigationHeader
          currentModule={route.module}
          locale={locale}
          onLocaleChange={setLocale}
          theme={themePref}
          themeTooltip={themeTooltip}
          onCycleTheme={cycleTheme}
          searchQuery={headerSearchQuery}
          onSearchQueryChange={setHeaderSearchQuery}
          searchHits={headerSearchHits}
          searchLoading={headerSearchLoading}
          googleUser={googleUser}
          session={session}
          onNavigate={navigate}
          onOpenCommand={() => setCommandOpen(true)}
          onOpenLogin={() => openContextualGoogleAuth('acessar sua conta KAOS')}
          onGoogleLogout={() => void handleGoogleLogout()}
          onSessionLogout={() => void handleLogout()}
        />
      )}

      {authModalOpen && (
        <Suspense fallback={null}>
          <KaosAuthModal
            open={authModalOpen}
            reason={contextualAuthReason}
            authError={authError}
            providersStatus={authProvidersStatus}
            onClose={() => setAuthModalOpen(false)}
          />
        </Suspense>
      )}

      {route.module !== 'portal' &&
        route.module !== 'wiki' &&
        route.module !== 'sets' &&
        route.module !== 'special-abilities' &&
        route.module !== 'quests' &&
        route.module !== 'skills' &&
        route.module !== 'servers' &&
        route.module !== 'encyclopedia' &&
        route.module !== 'items' &&
        route.module !== 'monsters' &&
        route.module !== 'raids' &&
        route.module !== 'luxury' &&
        route.module !== 'community' &&
        route.module !== 'search' &&
        route.module !== 'companion' &&
        route.module !== 'profile' &&
        route.module !== 'clan' &&
        route.module !== 'workspace' && (
          <AtlasHeroHeader moduleId={route.module} onNavigate={navigate} />
        )}

      <main
        className={`dashboard-main ${route.module !== 'recipes' ? 'is-editorial' : ''}`}
        id="conteudo-principal"
        tabIndex={-1}
      >
        <Suspense
          fallback={
            <div className="kaos-route-loading" role="status" aria-live="polite" style={{ minHeight: '62vh', display: 'grid', placeItems: 'center', opacity: 0.72, fontSize: '0.92rem' }}>
              Carregando módulo KAOS Wiki…
            </div>
          }
        >
        {route.module === 'wiki' && <PortalHome onNavigate={navigate} />}
        {route.module === 'portal' && (
          <PortalTwo onNavigate={navigate} query={headerSearchQuery} setQuery={setHeaderSearchQuery}
            hits={headerSearchHits} loading={headerSearchLoading} />
        )}

        {(route.module === 'encyclopedia' ||
          route.module === 'items' ||
          route.module === 'monsters' ||
          route.module === 'raids' ||
          route.module === 'search') && (
          <UnifiedEncyclopedia
            initialTab={
              route.module === 'monsters'
                ? 'monsters'
                : route.module === 'raids'
                  ? 'raid-bosses'
                  : route.module === 'encyclopedia' && route.slug === 'npcs-all'
                    ? 'npcs-all'
                    : route.module === 'encyclopedia'
                      ? encyclopediaTab(route.slug)
                      : 'weapons'
            }
            initialQuery={route.module === 'search' ? (route.slug ?? '') : ''}
            initialEntity={
              route.module === 'items' && route.slug
                ? { kind: 'item', id: route.slug }
                : route.module === 'monsters' && route.slug
                  ? { kind: 'npc', id: route.slug }
                  : null
            }
            onNavigate={navigate}
          />
        )}

        {route.module === 'recipes' && (
          <>
            <form className="toolbar" role="search" onSubmit={(event) => event.preventDefault()}>
              <div className="search-field">
                <svg className="search-icon" viewBox="0 0 20 20" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <circle cx="8.5" cy="8.5" r="5.5" />
                  <path d="M13 13l4 4" strokeLinecap="round" />
                </svg>
                <label className="sr-only" htmlFor="search">Buscar recipe ou monstro</label>
                <input
                  ref={searchInput}
                  id="search"
                  type="search"
                  placeholder="Buscar recipe, monstro ou grade… (/)"
                  value={filters.query}
                  onChange={(event) => setFilters({ ...filters, query: event.target.value })}
                />
              </div>

              <div className="filter-pills" role="group" aria-label="Filtrar por método">
                {methodOptions.map((option) => (
                  <button
                    key={option.label}
                    type="button"
                    className={`pill ${option.tone ? `tone-${option.tone}` : ''} ${filters.method === option.value ? 'is-active' : ''}`}
                    aria-pressed={filters.method === option.value}
                    onClick={() => setFilters({ ...filters, method: option.value })}
                  >
                    {option.label}
                  </button>
                ))}
              </div>

              <div className="filter-pills" role="group" aria-label="Filtrar por status">
                {statusOptions.map((option) => (
                  <button
                    key={option.label}
                    type="button"
                    className={`pill ${filters.status === option.value ? 'is-active' : ''}`}
                    aria-pressed={filters.status === option.value}
                    onClick={() => setFilters({ ...filters, status: option.value })}
                  >
                    {option.label}
                  </button>
                ))}
              </div>

              <div className="filter-pills grade-pills" role="group" aria-label="Filtrar por grade">
                {gradeOptions.map((grade) => {
                  const active = filters.grade === grade
                  return (
                    <button
                      key={grade}
                      type="button"
                      className={`pill grade-pill grade-${grade.toLowerCase()} ${active ? 'is-active' : ''}`}
                      aria-pressed={active}
                      title={`Grade ${grade}`}
                      onClick={() => setFilters({ ...filters, grade: active ? '' : grade })}
                    >
                      {grade}
                    </button>
                  )
                })}
              </div>

              <button type="button" className="btn-clear" onClick={resetFilters} disabled={!hasActiveFilters}>Limpar</button>
              <span className="toolbar-count" aria-live="polite">{filtered.length}/{database.recipes.length}</span>

              <div className="toolbar-actions">
                <button type="button" onClick={() => exportCollected(collected)} title="Exportar backup em JSON">Exportar</button>
                <button type="button" onClick={() => importInput.current?.click()} title="Restaurar backup de checklist">Restaurar</button>
                <input ref={importInput} className="sr-only" type="file" accept="application/json,.json" aria-label="Arquivo de backup do checklist" onChange={async (event) => {
                  const file = event.target.files?.[0]
                  if (!file) return
                  try {
                    const restored = await importCollected(file, new Set(database.recipes.map((recipe) => recipe.key)))
                    setCollected(restored)
                    saveCollected(restored)
                  } catch {
                    window.alert('O arquivo selecionado não é um backup válido do KAOS Atlas.')
                  } finally {
                    event.target.value = ''
                  }
                }} />
                <button type="button" className="btn-danger" disabled={collectedCount === 0} onClick={() => {
                  if (window.confirm('Limpar todo o checklist salvo neste navegador?')) {
                    setCollected({})
                    saveCollected({})
                  }
                }}>Zerar</button>
              </div>
            </form>

            <div className="dashboard-workspace">
              <section id="catalogo" className="catalog-all" aria-label="Catálogo completo de recipes" tabIndex={-1}>
                {(() => {
                  const materialRecipes = filtered.filter((recipe) => recipe.category === 'Materiais')
                  const shotRecipes = filtered.filter((recipe) => recipe.category === 'Shots')
                  const smithRecipes = filtered.filter((recipe) => recipe.category === 'Blacksmith')

                  const materialDone = materialRecipes.filter((recipe) => collected[recipe.key]).length
                  const shotDone = shotRecipes.filter((recipe) => collected[recipe.key]).length
                  const smithDone = smithRecipes.filter((recipe) => collected[recipe.key]).length

                  const materialGroups = groupByGrade(materialRecipes, materialGrades).filter(({ recipes: gradeRecipes }) => gradeRecipes.length > 0)
                  const materialHasGradeB = materialGroups.some(({ grade }) => grade === 'B')
                  const shotGroups = groupByGrade(shotRecipes, shotGrades).filter(({ recipes: gradeRecipes }) => gradeRecipes.length > 0)
                  const smithGroups = groupByGrade(smithRecipes, smithGrades).filter(({ recipes: gradeRecipes }) => gradeRecipes.length > 0)

                  const renderSmithSection = (embedded: boolean) => (
                    <section
                      className={`recipe-section smith-section ${embedded ? 'smith-embedded' : ''}`}
                      aria-labelledby="section-Blacksmith"
                    >
                      <header>
                        <h2 id="section-Blacksmith">Blacksmith</h2>
                        <span className="section-meta" title={`${smithDone} coletadas de ${smithRecipes.length}`}>
                          {smithDone > 0 ? `${smithDone}/` : ''}{smithRecipes.length}
                        </span>
                      </header>
                      {smithRecipes.length === 0 ? <p className="section-empty">Nenhum resultado para os filtros atuais</p> : (
                        <div className="grid smith">
                          {smithGroups.map(({ grade, recipes: gradeRecipes }) => (
                            <RecipePanel
                              key={grade}
                              title={`GRADE ${grade}`}
                              grade={grade}
                              recipes={gradeRecipes}
                              selectedKey={selectedKey}
                              collected={collected}
                              monsterLevels={monsterLevels}
                              onSelect={selectRecipe}
                              onToggle={updateCollected}
                            />
                          ))}
                        </div>
                      )}
                    </section>
                  )

                  return (
                    <>
                      <section className="recipe-section materials-section" aria-labelledby="section-Materiais">
                        <header>
                          <h2 id="section-Materiais">Materiais</h2>
                          <span className="section-meta" title={`${materialDone} coletadas de ${materialRecipes.length}`}>
                            {materialDone > 0 ? `${materialDone}/` : ''}{materialRecipes.length}
                          </span>
                        </header>
                        {materialRecipes.length === 0 ? <p className="section-empty">Nenhum resultado para os filtros atuais</p> : (
                          <div className="grid materials">
                            {materialGroups.map(({ grade, recipes: gradeRecipes }) => (
                              grade === 'B' ? (
                                <div className="materials-b-stack" key={grade}>
                                  <RecipePanel
                                    title={`GRADE ${grade}`}
                                    grade={grade}
                                    recipes={gradeRecipes}
                                    selectedKey={selectedKey}
                                    collected={collected}
                                    monsterLevels={monsterLevels}
                                    onSelect={selectRecipe}
                                    onToggle={updateCollected}
                                  />
                                  {renderSmithSection(true)}
                                </div>
                              ) : (
                                <RecipePanel
                                  key={grade}
                                  title={`GRADE ${grade}`}
                                  grade={grade}
                                  recipes={gradeRecipes}
                                  selectedKey={selectedKey}
                                  collected={collected}
                                  monsterLevels={monsterLevels}
                                  onSelect={selectRecipe}
                                  onToggle={updateCollected}
                                />
                              )
                            ))}
                          </div>
                        )}
                      </section>

                      <section className="recipe-section shots-section" aria-labelledby="section-Shots">
                        <header>
                          <h2 id="section-Shots">Shots</h2>
                          <span className="section-meta" title={`${shotDone} coletadas de ${shotRecipes.length}`}>
                            {shotDone > 0 ? `${shotDone}/` : ''}{shotRecipes.length}
                          </span>
                        </header>
                        {shotRecipes.length === 0 ? <p className="section-empty">Nenhum resultado para os filtros atuais</p> : (
                          <div className="grid shots">
                            {shotGroups.map(({ grade, recipes: gradeRecipes }) => (
                              <RecipePanel
                                key={grade}
                                title={`GRADE ${grade}`}
                                grade={grade}
                                recipes={gradeRecipes}
                                selectedKey={selectedKey}
                                collected={collected}
                                monsterLevels={monsterLevels}
                                onSelect={selectRecipe}
                                onToggle={updateCollected}
                              />
                            ))}
                          </div>
                        )}
                      </section>

                      {!materialHasGradeB && renderSmithSection(false)}
                    </>
                  )
                })()}
              </section>

              <DetailPanel
                recipe={selected}
                collected={Boolean(collected[selected.key])}
                monster={selectedMonster}
                onToggle={(checked) => updateCollected(selected, checked)}
                onNavigate={navigate}
              />
            </div>
          </>
        )}

        {route.module === 'quests' && <QuestAtlas selectedSlug={route.slug} onNavigate={navigate} />}
        {route.module === 'sets' && <ArmorSetsAtlas selectedSlug={route.slug} onNavigate={navigate} />}
        {route.module === 'special-abilities' && <WeaponSpecialAbilitiesAtlas onNavigate={navigate} />}
        {route.module === 'luxury' && <LuxuryShop onNavigate={navigate} />}
        {route.module === 'craft' && <CraftAtlas selectedSlug={route.slug} onNavigate={navigate} />}
        {route.module === 'workshop' && <CraftWorkshop selectedSlug={route.slug} onNavigate={navigate} />}
        {route.module === 'simulator' && <CharacterSimulator />}
        {route.module === 'farm' && <FarmAtlas collected={collected} onNavigate={navigate} />}
        {route.module === 'augmentation' && <AugmentationTool onNavigate={navigate} />}
        {route.module === 'mob-comparator' && <MobComparatorTool onNavigate={navigate} />}
        {route.module === 'msg-editor' && <MessageStudioTool onNavigate={navigate} />}
        {route.module === 'teleport-cost' && <TeleportCostTool onNavigate={navigate} />}
        {route.module === 'tier-list' && <TierListTool onNavigate={navigate} />}
        {route.module === 'xp-curve' && <XpCurveTool onNavigate={navigate} />}
        {route.module === 'skills' && <SkillAtlas selectedSlug={route.slug} onNavigate={navigate} />}
        {route.module === 'mechanics' && <GameMechanicsAtlas selectedSlug={route.slug} onNavigate={navigate} />}
        {route.module === 'seven-signs' && <KnowledgePillarPage config={SEVEN_SIGNS_DATA} onNavigate={navigate} />}
        {route.module === 'olympiad' && <KnowledgePillarPage config={OLYMPIAD_HERO_DATA} onNavigate={navigate} />}
        {route.module === 'clan-hall' && <KnowledgePillarPage config={CLAN_HALL_DATA} onNavigate={navigate} />}
        {route.module === 'map' && <WorldAtlas session={session} selectedSlug={route.slug} onNavigate={navigate} />}
        {route.module === 'graph' && <KnowledgeGraph initialSeed={route.slug} onNavigate={navigate} />}
        {route.module === 'servers' && <ServersDirectory selectedSlug={route.slug} onNavigate={navigate} />}
        {route.module === 'community' && (
          <CommunityFeedHub key={route.slug} initialKind={route.slug} googleUser={googleUser} onRequestGoogleAuth={openContextualGoogleAuth} />
        )}
        {route.module === 'profile' && (
          <UserProfileHub
            user={googleUser}
            initialTab={route.slug}
            onUserUpdated={setGoogleUser}
            onRequestGoogleAuth={openContextualGoogleAuth}
            onNavigate={navigate}
          />
        )}
        {route.module === 'companion' && (
          <PlayerHubV2
            user={googleUser}
            initialTab={route.slug}
            onRequestAuth={openContextualGoogleAuth}
            onNavigate={navigate}
          />
        )}
        {route.module === 'workspace' && <InteractiveWorkspace session={session} onNavigate={navigate} />}
        {route.module === 'clan' && (
          <PlayerHubV2
            user={googleUser}
            initialTab="members"
            onRequestAuth={openContextualGoogleAuth}
            onNavigate={navigate}
          />
        )}
        {route.module === 'about' && (
          <AboutInstitutionalPage initialSection={route.slug} onNavigate={navigate} />
        )}
        {route.module === 'admin' && (
          <section className="not-found-panel" id="catalogo" aria-label="Separação administrativa">
            <span className="eyebrow">ARQUITETURA ADMINISTRATIVA INDEPENDENTE</span>
            <h2>Painel Administrativo Isolado por Subdomínio</h2>
            <p>
              Por política permanente de segurança, o painel administrativo do KAOS Atlas não faz parte do site público
              e opera exclusivamente na aplicação administrativa independente com autenticação própria e 2FA obrigatório.
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 12 }}>
              <button type="button" className="detail-action" onClick={() => navigate('/')}>
                Voltar ao Portal Público
              </button>
              <button type="button" className="detail-action" onClick={() => navigate('/community')}>
                Feed &amp; Contribuições Comunitárias
              </button>
            </div>
          </section>
        )}

        {route.module === 'not-found' && (
          <section className="not-found-panel" id="catalogo">
            <span className="eyebrow">ROTA NÃO ENCONTRADA · 404</span>
            <h2>Registro não encontrado em {route.pathname}</h2>
            <p>O endereço solicitado não corresponde a nenhum módulo ou entidade do KAOS Atlas.</p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 12 }}>
              <button type="button" className="detail-action" onClick={() => navigate('/')}>
                Ir para o Portal
              </button>
              <button type="button" className="detail-action" onClick={() => navigate('/side')}>
                Voltar para o Recipe Atlas
              </button>
            </div>
          </section>
        )}
        </Suspense>
        {showContextualComments && (
          <div className="kaos-comments-shell">
            <GlobalCommentSection entityRef={contextualCommentRef} />
          </div>
        )}
      </main>
      {route.module !== 'recipes' && route.module !== 'admin' && <GlobalFooter onNavigate={navigate} />}
      <SmartScrollTopButton />
      <ToastHost onNavigate={navigate} />
      {commandOpen && (
        <Suspense fallback={null}>
          <CommandPalette open={commandOpen} session={session} onClose={() => setCommandOpen(false)} onNavigate={navigate} />
        </Suspense>
      )}
      </RecipeModalProvider>
    </KaosIdentityProvider>
  )
}
