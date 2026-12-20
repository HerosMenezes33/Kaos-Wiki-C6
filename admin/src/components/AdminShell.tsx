import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { KaosAdminIcon, type KaosAdminIconName } from './KaosAdminIcons'
import type { AdminCopy, AdminLang, AdminTab, AdminTheme } from '../lib/adminI18n'

export interface AdminNavItem {
  id: AdminTab
  icon: KaosAdminIconName
  group: keyof AdminCopy['groups']
  badge?: number
  requiredPerm?: string
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { id: 'dashboard', icon: 'dashboard', group: 'overview' },
  { id: 'operations', icon: 'monitoring', group: 'overview' },
  { id: 'site', icon: 'pages', group: 'site' },
  { id: 'supporters', icon: 'supporters', group: 'site' },
  { id: 'share', icon: 'share', group: 'site' },
  { id: 'cms', icon: 'cms', group: 'content' },
  { id: 'wiki', icon: 'wiki', group: 'content' },
  { id: 'media', icon: 'media', group: 'content' },
  { id: 'moderation', icon: 'moderation', group: 'community' },
  { id: 'users', icon: 'users', group: 'community' },
  { id: 'backups', icon: 'backups', group: 'system' },
  { id: 'audit', icon: 'audit', group: 'system' },
  { id: 'settings', icon: 'settings', group: 'system' },
]

interface AdminShellProps {
  tab: AdminTab
  onSelectTab: (tab: AdminTab) => void
  lang: AdminLang
  onSwitchLang: (lang: AdminLang) => void
  theme: AdminTheme
  onToggleTheme: () => void
  copy: AdminCopy
  user: { username: string; displayName: string; role: string; permissions: string[] } | null
  pendingCount: number
  onLogout: () => void
  onRefresh: () => void
  children: ReactNode
}

const GROUP_ORDER: Array<keyof AdminCopy['groups']> = ['overview', 'site', 'content', 'community', 'system']

export function AdminShell({
  tab,
  onSelectTab,
  lang,
  onSwitchLang,
  theme,
  onToggleTheme,
  copy,
  user,
  pendingCount,
  onLogout,
  onRefresh,
  children,
}: AdminShellProps) {
  const [collapsed, setCollapsed] = useState(false)
  const [cmdOpen, setCmdOpen] = useState(false)
  const [cmdQuery, setCmdQuery] = useState('')

  const isLocalDev =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCmdOpen((prev) => !prev)
        setCmdQuery('')
      } else if (e.key === 'Escape' && cmdOpen) {
        setCmdOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [cmdOpen])

  const currentItem = ADMIN_NAV_ITEMS.find((i) => i.id === tab) ?? ADMIN_NAV_ITEMS[0]

  const cmdItems = useMemo(() => {
    const q = cmdQuery.trim().toLowerCase()
    const navEntries = ADMIN_NAV_ITEMS.map((item) => ({
      id: `nav:${item.id}`,
      label: copy.tabs[item.id],
      hint: copy.groups[item.group],
      icon: item.icon,
      run: () => {
        onSelectTab(item.id)
        setCmdOpen(false)
      },
    }))
    const actionEntries = [
      {
        id: 'act:theme',
        label: theme === 'dark' ? 'Alternar para Tema Claro' : 'Alternar para Tema Escuro',
        hint: 'Aparência',
        icon: (theme === 'dark' ? 'sun' : 'moon') as KaosAdminIconName,
        run: () => {
          onToggleTheme()
          setCmdOpen(false)
        },
      },
      {
        id: 'act:refresh',
        label: 'Recarregar dados operacionais',
        hint: 'Ação rápida',
        icon: 'refresh' as KaosAdminIconName,
        run: () => {
          onRefresh()
          setCmdOpen(false)
        },
      },
    ]
    const all = [...navEntries, ...actionEntries]
    if (!q) return all
    return all.filter((x) => x.label.toLowerCase().includes(q) || x.hint.toLowerCase().includes(q))
  }, [cmdQuery, copy, onSelectTab, onToggleTheme, onRefresh, theme])

  const initials = (user?.displayName || user?.username || 'KA').slice(0, 2).toUpperCase()

  return (
    <div className={`adm-shell ${collapsed ? 'is-collapsed' : ''}`} data-testid="admin-shell-v2">
      <aside className="adm-sidebar" aria-label="Menu administrativo">
        <div className="adm-sidebar-head">
          <div className="adm-brand">
            <div className="adm-brand-mark" style={{ width: 44, height: 44, background: 'transparent', borderColor: 'rgba(217, 182, 107, 0.52)', padding: 2 }}>
              <img
                src="/assets/brand/kaos-wiki/logos/kaos-ii-logo-128.webp"
                alt="KAOS"
                width={40}
                height={40}
                style={{ width: 40, height: 40, objectFit: 'contain', display: 'block' }}
              />
            </div>
            <div className="adm-brand-text">
              <h1>KAOS ADMIN</h1>
              <small>Control Center V2</small>
            </div>
          </div>
          <button
            type="button"
            className="adm-icon-btn"
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? 'Expandir sidebar' : 'Recolher sidebar'}
            aria-label={collapsed ? 'Expandir sidebar' : 'Recolher sidebar'}
          >
            <KaosAdminIcon name={collapsed ? 'chevron-right' : 'chevron-left'} size={16} />
          </button>
        </div>

        <nav className="adm-nav-groups" aria-label="Navegação principal">
          {GROUP_ORDER.map((groupKey) => {
            const items = ADMIN_NAV_ITEMS.filter((it) => it.group === groupKey)
            return (
              <div key={groupKey}>
                <div className="adm-nav-group-label">{copy.groups[groupKey]}</div>
                <div className="adm-nav">
                  {items.map((item) => {
                    const badgeVal = item.id === 'moderation' ? pendingCount : 0
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`adm-nav-${item.id}`}
                        className={`adm-nav-btn ${tab === item.id ? 'is-active' : ''}`}
                        onClick={() => onSelectTab(item.id)}
                        title={copy.tabs[item.id]}
                      >
                        <KaosAdminIcon name={item.icon} size={17} />
                        <span className="adm-nav-label">{copy.tabs[item.id]}</span>
                        {badgeVal > 0 && (
                          <span className="adm-badge pending adm-nav-badge">{badgeVal}</span>
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </nav>

        <div className="adm-sidebar-foot">
          <div className="adm-sidebar-user">
            <div className="adm-avatar">{initials}</div>
            <div className="adm-sidebar-user-meta">
              <strong>{user?.displayName || user?.username}</strong>
              <span>{user?.role || 'admin'} · 2FA</span>
            </div>
          </div>
          <button type="button" className="adm-btn danger" style={{ width: '100%' }} onClick={onLogout}>
            <KaosAdminIcon name="logout" size={15} />
            {!collapsed && <span>{copy.logout}</span>}
          </button>
        </div>
      </aside>

      <div className="adm-content-col">
        <header className="adm-topbar">
          <div className="adm-topbar-left">
            <nav className="adm-breadcrumbs" aria-label="Breadcrumb">
              <span>KAOS Admin</span>
              <span>/</span>
              <span>{copy.groups[currentItem.group]}</span>
              <span>/</span>
              <strong>{copy.tabs[tab]}</strong>
            </nav>
          </div>

          <div className="adm-topbar-right">
            <button
              type="button"
              className="adm-search-trigger"
              data-testid="adm-command-trigger"
              onClick={() => {
                setCmdOpen(true)
                setCmdQuery('')
              }}
            >
              <KaosAdminIcon name="search" size={15} />
              <span className="adm-search-text">{copy.searchPlaceholder}</span>
              <span className="adm-kbd">Ctrl+K</span>
            </button>

            <span className={`adm-env-pill ${isLocalDev ? '' : 'is-prod'}`}>
              {isLocalDev ? copy.envDev : copy.envProd}
            </span>

            <div className="adm-lang-group" role="group" aria-label="Idioma do painel">
              {(['pt', 'en', 'ru', 'es'] as const).map((lc) => (
                <button
                  key={lc}
                  type="button"
                  className={`adm-lang-btn ${lang === lc ? 'is-active' : ''}`}
                  aria-pressed={lang === lc}
                  onClick={() => onSwitchLang(lc)}
                >
                  {lc.toUpperCase()}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="adm-icon-btn"
              data-testid="adm-theme-toggle"
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Tema Claro' : 'Tema Escuro'}
              aria-label={theme === 'dark' ? 'Tema Claro' : 'Tema Escuro'}
            >
              <KaosAdminIcon name={theme === 'dark' ? 'sun' : 'moon'} size={16} />
            </button>

            <button
              type="button"
              className="adm-icon-btn"
              onClick={() => onSelectTab('moderation')}
              title={`Pendências: ${pendingCount}`}
              aria-label={`Pendências: ${pendingCount}`}
            >
              <KaosAdminIcon name="bell" size={16} />
              {pendingCount > 0 && <span className="adm-dot" />}
            </button>

            <button
              type="button"
              className="adm-icon-btn"
              onClick={onRefresh}
              title="Atualizar dados"
              aria-label="Atualizar dados"
            >
              <KaosAdminIcon name="refresh" size={16} />
            </button>
          </div>
        </header>

        <main className="adm-main">
          <div className="adm-page-header">
            <div>
              <h2>{copy.titles[tab]}</h2>
              <p>{copy.descriptions[tab]}</p>
            </div>
            <div className="adm-row">
              <a
                href={isLocalDev ? 'http://localhost:4173/portal-2' : '/portal-2'}
                target="_blank"
                rel="noreferrer"
                className="adm-btn sm"
              >
                <KaosAdminIcon name="external" size={14} />
                <span>Abrir Site Público</span>
              </a>
            </div>
          </div>
          {children}
        </main>
      </div>

      {cmdOpen && (
        <div
          className="adm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Command Palette"
          onClick={() => setCmdOpen(false)}
        >
          <div className="adm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520 }}>
            <div className="adm-row" style={{ marginBottom: 10 }}>
              <KaosAdminIcon name="command" size={18} style={{ color: 'var(--adm-gold)' }} />
              <strong style={{ fontSize: 14 }}>Command Palette · KAOS Admin</strong>
              <span className="adm-kbd" style={{ marginLeft: 'auto' }}>ESC</span>
            </div>
            <input
              autoFocus
              value={cmdQuery}
              onChange={(e) => setCmdQuery(e.target.value)}
              placeholder="Digite o nome de um módulo ou ação…"
              data-testid="adm-command-input"
            />
            <div className="adm-cmd-list">
              {cmdItems.map((item) => (
                <button key={item.id} type="button" className="adm-cmd-item" onClick={item.run}>
                  <span className="adm-row">
                    <KaosAdminIcon name={item.icon} size={16} />
                    <span>{item.label}</span>
                  </span>
                  <small style={{ color: 'var(--adm-muted)' }}>{item.hint}</small>
                </button>
              ))}
              {cmdItems.length === 0 && (
                <div className="adm-empty" style={{ padding: 16 }}>
                  Nenhum resultado encontrado.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
