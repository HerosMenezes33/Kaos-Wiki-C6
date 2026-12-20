import { useEffect, useRef, useState } from 'react'
import { GLOBAL_NAVIGATION, navigationText } from '../config/globalNavigation'
import type { AuthSession } from '../lib/authRbac'
import type { GoogleUserProfile } from '../lib/googleAuth'
import type { LocaleCode } from '../lib/i18n'
import type { ThemePreference } from '../lib/theme'
import { GlobalDropdownMenu } from './GlobalDropdownMenu'
import { GlobalNavigationIcon } from './GlobalNavigationIcon'
import { HeaderFlags } from './HeaderFlags'
import { NotificationBell } from './NotificationBell'

export interface GlobalHeaderSearchHit {
  id: string
  kind: string
  title: string
  subtitle: string
  route: string
}

interface GlobalNavigationHeaderProps {
  currentModule: string
  locale: LocaleCode
  onLocaleChange: (locale: LocaleCode) => void
  theme: ThemePreference
  themeTooltip: string
  onCycleTheme: () => void
  searchQuery: string
  onSearchQueryChange: (query: string) => void
  searchHits: GlobalHeaderSearchHit[]
  searchLoading: boolean
  googleUser: GoogleUserProfile | null
  session: AuthSession
  onNavigate: (to: string) => void
  onOpenCommand: () => void
  onOpenLogin: () => void
  onGoogleLogout: () => void
  onSessionLogout: () => void
}

type HeaderOverlay = `nav:${string}` | 'language' | 'profile' | 'search' | null

const UI_COPY = {
  pt: { search: 'Pesquisar classes, itens, quests…', searchAll: 'Ver todos os resultados', noResults: 'Nenhum resultado local.', loading: 'Pesquisando…', menu: 'Abrir navegação', close: 'Fechar navegação', login: 'Login', profile: 'Menu do perfil', myProfile: 'Meu perfil', myPlan: 'Meu plano', members: 'Membros', settings: 'Configurações', logout: 'Sair', profileDesc: 'Perfil público e privacidade', planDesc: 'Personagens, progresso e planejamento', membersDesc: 'Membros, CPs e organização do clã', settingsDesc: 'Preferências, notificações e conta', logoutDesc: 'Encerrar sessão neste navegador' },
  en: { search: 'Search classes, items, quests…', searchAll: 'View all results', noResults: 'No local results.', loading: 'Searching…', menu: 'Open navigation', close: 'Close navigation', login: 'Login', profile: 'Profile menu', myProfile: 'My profile', myPlan: 'My plan', members: 'Members', settings: 'Settings', logout: 'Sign out', profileDesc: 'Public profile and privacy', planDesc: 'Characters, progress and planning', membersDesc: 'Members, parties and clan organization', settingsDesc: 'Preferences, notifications and account', logoutDesc: 'End this browser session' },
  ru: { search: 'Поиск классов, предметов, квестов…', searchAll: 'Все результаты', noResults: 'Локальных результатов нет.', loading: 'Поиск…', menu: 'Открыть навигацию', close: 'Закрыть навигацию', login: 'Войти', profile: 'Меню профиля', myProfile: 'Мой профиль', myPlan: 'Мой план', members: 'Участники', settings: 'Настройки', logout: 'Выйти', profileDesc: 'Публичный профиль и приватность', planDesc: 'Персонажи, прогресс и планы', membersDesc: 'Участники, группы и организация клана', settingsDesc: 'Настройки, уведомления и аккаунт', logoutDesc: 'Завершить сеанс в браузере' },
  es: { search: 'Buscar clases, objetos, quests…', searchAll: 'Ver todos los resultados', noResults: 'Sin resultados locales.', loading: 'Buscando…', menu: 'Abrir navegación', close: 'Cerrar navegación', login: 'Login', profile: 'Menú del perfil', myProfile: 'Mi perfil', myPlan: 'Mi plan', members: 'Miembros', settings: 'Configuración', logout: 'Salir', profileDesc: 'Perfil público y privacidad', planDesc: 'Personajes, progreso y planificación', membersDesc: 'Miembros, CPs y organización del clan', settingsDesc: 'Preferencias, notificaciones y cuenta', logoutDesc: 'Cerrar la sesión de este navegador' },
}

function copyFor(locale: string) {
  if (locale.startsWith('en')) return UI_COPY.en
  if (locale.startsWith('ru')) return UI_COPY.ru
  if (locale.startsWith('es')) return UI_COPY.es
  return UI_COPY.pt
}

export function GlobalNavigationHeader({
  currentModule,
  locale,
  onLocaleChange,
  theme,
  themeTooltip,
  onCycleTheme,
  searchQuery,
  onSearchQueryChange,
  searchHits,
  searchLoading,
  googleUser,
  session,
  onNavigate,
  onOpenCommand,
  onOpenLogin,
  onGoogleLogout,
  onSessionLogout,
}: GlobalNavigationHeaderProps) {
  const copy = copyFor(locale)
  const headerRef = useRef<HTMLElement>(null)
  const [openOverlay, setOpenOverlay] = useState<HeaderOverlay>(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [searchIndex, setSearchIndex] = useState(0)

  const closeOverlays = () => setOpenOverlay(null)
  const navigate = (to: string) => {
    closeOverlays()
    setMobileOpen(false)
    onNavigate(to)
  }

  useEffect(() => setSearchIndex(0), [searchQuery])

  useEffect(() => {
    if (!openOverlay && !mobileOpen) return
    const onPointerDown = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        closeOverlays()
        setMobileOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      const activeTrigger = headerRef.current?.querySelector<HTMLButtonElement>('[aria-expanded="true"]')
      closeOverlays()
      setMobileOpen(false)
      activeTrigger?.focus()
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [mobileOpen, openOverlay])

  const openMenu = (id: string, focusFirst = false) => {
    const overlay: HeaderOverlay = `nav:${id}`
    setOpenOverlay((current) => (current === overlay ? null : overlay))
    if (focusFirst) {
      window.requestAnimationFrame(() => {
        headerRef.current?.querySelector<HTMLButtonElement>(`[data-dropdown-id="${id}"] button[role="menuitem"]`)?.focus()
      })
    }
  }

  const isAuthenticated = Boolean(googleUser || session.authenticated)
  const displayName = googleUser?.publicNickname || session.displayName || copy.login
  const initial = displayName.trim().slice(0, 1).toUpperCase()

  return (
    <header ref={headerRef} className="site-header kaos-site-header" data-global-navigation="v2">
      <a className="skip-link" href="#conteudo-principal">Pular para o conteúdo</a>
      <a
        className="kaos-site-brand"
        href="/"
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
          event.preventDefault()
          navigate('/')
        }}
      >
        <span
          className="kaos-site-mark"
          aria-hidden="true"
          style={{
            background: 'transparent',
            border: 'none',
            boxShadow: 'none',
            width: 38,
            height: 38,
            padding: 0,
          }}
        >
          <img
            src="/assets/brand/kaos-wiki/logos/kaos-ii-logo-128.webp?v=kaosii2"
            alt=""
            width={38}
            height={38}
            loading="eager"
            decoding="async"
            style={{ width: 38, height: 38, objectFit: 'contain', display: 'block', filter: 'drop-shadow(0 2px 5px rgba(0,0,0,0.6))' }}
          />
        </span>
        <span className="kaos-site-brand-label"><strong>KAOS WIKI</strong><small>LINEAGE II — INTERLUDE C6</small></span>
        <span className="sr-only"> — Página inicial</span>
      </a>

      <form
        className="kaos-header-inline-search"
        role="search"
        onSubmit={(event) => {
          event.preventDefault()
          const picked = searchHits[searchIndex] ?? searchHits[0]
          if (picked) navigate(picked.route)
          else if (searchQuery.trim()) navigate(`/search/${encodeURIComponent(searchQuery.trim())}`)
          else onOpenCommand()
        }}
      >
        <GlobalNavigationIcon icon="wiki" size={15} />
        <label className="sr-only" htmlFor="kaos-global-header-search">{copy.search}</label>
        <input
          id="kaos-global-header-search"
          type="search"
          autoComplete="off"
          placeholder={copy.search}
          value={searchQuery}
          onFocus={() => setOpenOverlay('search')}
          onChange={(event) => {
            onSearchQueryChange(event.target.value)
            setOpenOverlay('search')
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              closeOverlays()
            } else if (event.key === 'ArrowDown' && searchHits.length) {
              event.preventDefault()
              setOpenOverlay('search')
              setSearchIndex((index) => (index + 1) % searchHits.length)
            } else if (event.key === 'ArrowUp' && searchHits.length) {
              event.preventDefault()
              setOpenOverlay('search')
              setSearchIndex((index) => (index - 1 + searchHits.length) % searchHits.length)
            }
          }}
          data-testid="global-header-search-input"
        />
        {openOverlay === 'search' && searchQuery.trim().length >= 2 && (
          <div className="kaos-header-search-dropdown" role="listbox" data-testid="global-header-search-results">
            {searchHits.length ? (
              <>
                <div className="kaos-header-search-list">
                  {searchHits.map((hit, index) => (
                    <button
                      key={hit.id}
                      type="button"
                      role="option"
                      aria-selected={index === searchIndex}
                      className={`kaos-header-search-item${index === searchIndex ? ' is-active' : ''}`}
                      onMouseEnter={() => setSearchIndex(index)}
                      onClick={() => navigate(hit.route)}
                    >
                      <span className="kaos-header-search-kind">{hit.kind}</span>
                      <span className="kaos-header-search-main"><strong>{hit.title}</strong><small>{hit.subtitle}</small></span>
                    </button>
                  ))}
                </div>
                <button type="button" className="kaos-header-search-all" onClick={() => navigate(`/search/${encodeURIComponent(searchQuery.trim())}`)}>{copy.searchAll}</button>
              </>
            ) : <div className="kaos-header-search-empty">{searchLoading ? copy.loading : copy.noResults}</div>}
          </div>
        )}
      </form>

      <button
        type="button"
        className="kaos-mobile-nav-toggle"
        aria-label={mobileOpen ? copy.close : copy.menu}
        aria-expanded={mobileOpen}
        aria-controls="kaos-global-navigation"
        onClick={() => {
          closeOverlays()
          setMobileOpen((open) => !open)
        }}
      >
        <GlobalNavigationIcon icon={mobileOpen ? 'close' : 'menu'} size={20} />
      </button>

      <nav id="kaos-global-navigation" className={`intent-nav kaos-global-nav${mobileOpen ? ' is-mobile-open' : ''}`} aria-label="Navegação principal do KAOS WIKI">
        {GLOBAL_NAVIGATION.map((group) => {
          const overlay = `nav:${group.id}` as HeaderOverlay
          const open = openOverlay === overlay
          const active = group.items.some((item) => item.activeModules.includes(currentModule))
          return (
            <div className="intent-group" key={group.id}>
              <button
                type="button"
                className={`intent-trigger${active || open ? ' is-active' : ''}`}
                aria-expanded={open}
                aria-haspopup="menu"
                onClick={() => openMenu(group.id)}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowDown') {
                    event.preventDefault()
                    openMenu(group.id, true)
                  }
                }}
              >
                {navigationText(group.label, locale)}
                <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true" className="intent-caret" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M2.5 4.5 6 8l3.5-3.5" /></svg>
              </button>
              {open && (
                <GlobalDropdownMenu
                  dropdownId={group.id}
                  ariaLabel={navigationText(group.label, locale)}
                  align={group.align}
                  lockTooltip=""
                  onClose={closeOverlays}
                  items={group.items.map((item) => ({
                    id: item.id,
                    label: navigationText(item.label, locale),
                    desc: navigationText(item.description, locale),
                    icon: <GlobalNavigationIcon icon={item.icon} />,
                    active: item.activeModules.includes(currentModule),
                    onSelect: () => navigate(item.href),
                  }))}
                />
              )}
            </div>
          )
        })}
      </nav>

      <div className="global-header-controls">
        <button type="button" className="pill cmd-trigger-pill" aria-keyshortcuts="Control+K Meta+K" onClick={onOpenCommand}>Buscar <kbd aria-hidden="true">Ctrl+K</kbd></button>
        {isAuthenticated && <NotificationBell onNavigate={navigate} />}
        <HeaderFlags locale={locale} onSelect={onLocaleChange} open={openOverlay === 'language'} onOpenChange={(open) => setOpenOverlay(open ? 'language' : null)} />
        <button type="button" className="kaos-theme-toggle" aria-label={themeTooltip} title={themeTooltip} onClick={onCycleTheme}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {theme === 'light' ? <><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6" /></> : <path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a6.8 6.8 0 0 0 11 11Z" />}
          </svg>
        </button>
        {isAuthenticated ? (
          <div className="intent-group kaos-account-wrap">
            <button type="button" className="kaos-account-trigger" aria-label={copy.profile} aria-expanded={openOverlay === 'profile'} aria-haspopup="menu" onClick={() => setOpenOverlay(openOverlay === 'profile' ? null : 'profile')}>
              {googleUser?.avatarUrl ? <img src={googleUser.avatarUrl} alt="" width="24" height="24" /> : <span aria-hidden="true" className="kaos-account-initial">{initial}</span>}
              <span className="kaos-account-name">{displayName}</span>
              <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true" className="intent-caret" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M2.5 4.5 6 8l3.5-3.5" /></svg>
            </button>
            {openOverlay === 'profile' && (
              <GlobalDropdownMenu
                dropdownId="profile"
                ariaLabel={copy.profile}
                align="end"
                lockTooltip=""
                onClose={closeOverlays}
                items={[
                  { id: 'profile', label: copy.myProfile, desc: copy.profileDesc, icon: <GlobalNavigationIcon icon="user" />, onSelect: () => navigate('/profile') },
                  { id: 'plan', label: copy.myPlan, desc: copy.planDesc, icon: <GlobalNavigationIcon icon="workshop" />, onSelect: () => navigate('/companion') },
                  { id: 'members', label: copy.members, desc: copy.membersDesc, icon: <GlobalNavigationIcon icon="community" />, onSelect: () => navigate('/companion/cp') },
                  { id: 'settings', label: copy.settings, desc: copy.settingsDesc, icon: <GlobalNavigationIcon icon="mechanics" />, onSelect: () => navigate('/profile/settings') },
                  { id: 'logout', label: copy.logout, desc: copy.logoutDesc, icon: <GlobalNavigationIcon icon="close" />, onSelect: () => googleUser ? onGoogleLogout() : onSessionLogout() },
                ]}
              />
            )}
          </div>
        ) : (
          <button type="button" className="kaos-login-button" onClick={onOpenLogin}>
            <GlobalNavigationIcon icon="user" size={17} />
            <span>{copy.login}</span>
          </button>
        )}
      </div>
    </header>
  )
}
