import { useEffect, useMemo, useRef, useState } from 'react'
import { useKaosIdentity } from '../lib/identityContext'
import {
  fetchPlayerHubState,
  markServerNotification,
  subscribePlayerHub,
  type ServerNotification,
} from '../lib/playerHubClient'
import {
  archiveNotification,
  loadNotificationStore,
  markAllNotificationsRead,
  markNotificationRead,
  NOTIFICATION_CATEGORIES,
  subscribeNotifications,
  toggleMuteNotificationCategory,
  unarchiveNotification,
  updateNotificationPreferences,
  type InternalNotification,
  type NotificationCategory,
  type NotificationStoreState,
} from '../lib/notificationEngine'
import { useToast } from '../lib/toastContext'

interface NotificationBellProps {
  onNavigate: (to: string) => void
}

export function NotificationBell({ onNavigate }: NotificationBellProps) {
  const { pushToast } = useToast()
  const { user } = useKaosIdentity()
  const [store, setStore] = useState<NotificationStoreState>(loadNotificationStore)
  const [serverNotifications, setServerNotifications] = useState<ServerNotification[]>([])
  const [popoverOpen, setPopoverOpen] = useState(false)
  const [fullCenterOpen, setFullCenterOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<'unread' | 'all' | 'archived' | 'prefs'>('unread')
  const [categoryFilter, setCategoryFilter] = useState<'' | NotificationCategory>('')
  const wrapperRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const unsub = subscribeNotifications((next) => setStore(next))
    return unsub
  }, [])

  useEffect(() => {
    if (!user) {
      setServerNotifications([])
      return
    }
    let alive = true
    const sync = () => {
      void fetchPlayerHubState()
        .then((hub) => {
          if (alive) setServerNotifications(hub.notifications ?? [])
        })
        .catch(() => {
          // silent fallback
        })
    }
    sync()
    const unsub = subscribePlayerHub(sync)
    return () => {
      alive = false
      unsub()
    }
  }, [user?.id])

  useEffect(() => {
    if (!popoverOpen) return
    const onDocClick = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setPopoverOpen(false)
      }
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPopoverOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDocClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [popoverOpen])

  const unifiedInbox = useMemo<InternalNotification[]>(() => {
    if (!user) return store.inbox
    return serverNotifications.map((n) => ({
      id: n.id,
      eventId: n.id,
      type: 'goal_completed',
      category: (NOTIFICATION_CATEGORIES.some((c) => c.id === n.category) ? n.category : 'sistema') as NotificationCategory,
      title: n.title,
      message: n.message,
      route: n.route || '/companion',
      privacy: 'private',
      severity: n.severity === 'important' ? 'important' : n.severity === 'persistent' ? 'persistent' : 'info',
      timestamp: n.createdAt,
      read: n.read,
      archived: n.archived,
      groupCount: 1,
    }))
  }, [user, serverNotifications, store.inbox])

  const unreadItems = useMemo(() => unifiedInbox.filter((n) => !n.read && !n.archived), [unifiedInbox])
  const activeItems = useMemo(() => unifiedInbox.filter((n) => !n.archived), [unifiedInbox])
  const archivedItems = useMemo(() => unifiedInbox.filter((n) => n.archived), [unifiedInbox])

  const filteredCenterItems = useMemo(() => {
    const source = activeTab === 'unread' ? unreadItems : activeTab === 'archived' ? archivedItems : activeItems
    return categoryFilter ? source.filter((n) => n.category === categoryFilter) : source
  }, [activeTab, activeItems, archivedItems, unreadItems, categoryFilter])

  const quickItems = useMemo(() => {
    const source = categoryFilter ? activeItems.filter((n) => n.category === categoryFilter) : activeItems
    return source.slice(0, 6)
  }, [activeItems, categoryFilter])

  const categoryLabel = (cat: NotificationCategory) =>
    NOTIFICATION_CATEGORIES.find((c) => c.id === cat)?.label ?? cat

  const markRead = (id: string) => {
    if (user) {
      void markServerNotification(id, { read: true }).then(() => {
        setServerNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)))
      })
      return
    }
    setStore(markNotificationRead(id))
  }

  const markArchive = (id: string, archived: boolean) => {
    if (user) {
      void markServerNotification(id, { archived }).then(() => {
        setServerNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, archived } : n)))
      })
      return
    }
    setStore(archived ? archiveNotification(id) : unarchiveNotification(id))
  }

  const markAllRead = () => {
    if (user) {
      void Promise.all(
        serverNotifications
          .filter((n) => !n.read && !n.archived)
          .map((n) => markServerNotification(n.id, { read: true })),
      ).then(() => {
        setServerNotifications((prev) => prev.map((n) => (!n.archived ? { ...n, read: true } : n)))
        pushToast('Todas as notificações foram marcadas como lidas no servidor.', { tone: 'info' })
      })
      return
    }
    setStore(markAllNotificationsRead())
    pushToast('Todas as notificações foram marcadas como lidas.', { tone: 'info' })
  }

  const handleOpenItem = (id: string, route: string) => {
    markRead(id)
    setPopoverOpen(false)
    setFullCenterOpen(false)
    onNavigate(route)
  }

  return (
    <div className="notif-bell-wrap" ref={wrapperRef}>
      <button
        type="button"
        className={`pill notif-bell-btn ${unreadItems.length > 0 ? 'has-unread' : ''}`}
        aria-label={`Central de Notificações (${unreadItems.length} não lidas)`}
        aria-expanded={popoverOpen}
        aria-haspopup="dialog"
        onClick={() => setPopoverOpen((v) => !v)}
      >
        <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7">
          <path d="M10 3a4.5 4.5 0 0 0-4.5 4.5v2.6L4 12.5v1h12v-1l-1.5-2.4V7.5A4.5 4.5 0 0 0 10 3Z" />
          <path d="M8.3 15.5a1.9 1.9 0 0 0 3.4 0" strokeLinecap="round" />
        </svg>
        {unreadItems.length > 0 && <span className="notif-badge">{unreadItems.length > 99 ? '99+' : unreadItems.length}</span>}
      </button>

      {popoverOpen && (
        <section className="notif-popover" role="dialog" aria-label="Painel rápido de notificações">
          <header className="notif-popover-head">
            <div>
              <strong>Notificações</strong>
              <small>{unreadItems.length} não lida(s)</small>
            </div>
            <div className="notif-head-actions">
              {unreadItems.length > 0 && (
                <button
                  type="button"
                  className="pill"
                  onClick={() => {
                    markAllRead()
                  }}
                >
                  Ler todas
                </button>
              )}
              <button
                type="button"
                className="pill is-active"
                onClick={() => {
                  setPopoverOpen(false)
                  setFullCenterOpen(true)
                }}
              >
                Central completa
              </button>
            </div>
          </header>

          <div className="notif-cat-strip">
            <button
              type="button"
              className={`pill ${categoryFilter === '' ? 'is-active' : ''}`}
              onClick={() => setCategoryFilter('')}
            >
              Todas
            </button>
            {NOTIFICATION_CATEGORIES.slice(0, 6).map((c) => (
              <button
                key={c.id}
                type="button"
                className={`pill ${categoryFilter === c.id ? 'is-active' : ''}`}
                onClick={() => setCategoryFilter(c.id)}
              >
                {c.label}
              </button>
            ))}
          </div>

          {quickItems.length === 0 ? (
            <p className="notif-empty">Nenhuma notificação pendente nesta categoria.</p>
          ) : (
            <ul className="notif-list">
              {quickItems.map((item) => (
                <li key={item.id} className={`notif-row ${item.read ? 'is-read' : 'is-unread'} sev-${item.severity}`}>
                  <div className="notif-row-meta">
                    <span className="hit-kind">{categoryLabel(item.category)}</span>
                    {item.groupCount > 1 && <span className="mini-tag drop">{item.groupCount}× agrupados</span>}
                    <small>{new Date(item.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</small>
                  </div>
                  <button
                    type="button"
                    className="notif-row-title"
                    onClick={() => handleOpenItem(item.id, item.route)}
                  >
                    {item.title}
                  </button>
                  <p className="notif-row-msg">{item.message}</p>
                  <div className="notif-row-actions">
                    {!item.read && (
                      <button type="button" className="link-chip" onClick={() => markRead(item.id)}>
                        Marcar lida
                      </button>
                    )}
                    <button
                      type="button"
                      className="link-chip"
                      onClick={() => {
                        markArchive(item.id, true)
                        pushToast('Notificação arquivada (histórico preservado).', { tone: 'info' })
                      }}
                    >
                      Arquivar
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {fullCenterOpen && (
        <div
          className="kaos-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="notif-center-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFullCenterOpen(false)
          }}
        >
          <div className="kaos-modal-card notif-center-modal">
            <div className="window-head-row">
              <div>
                <span className="eyebrow">KAOS NOTIFICATION CENTER</span>
                <h2 id="notif-center-title">Central de Notificações</h2>
              </div>
              <button type="button" className="pill" aria-label="Fechar central" onClick={() => setFullCenterOpen(false)}>
                ✕
              </button>
            </div>

            <div className="window-head-row">
              <div className="filter-pills" role="tablist" aria-label="Visualização da central">
                <button type="button" role="tab" aria-selected={activeTab === 'unread'} className={`pill ${activeTab === 'unread' ? 'is-active' : ''}`} onClick={() => setActiveTab('unread')}>
                  Não lidas ({unreadItems.length})
                </button>
                <button type="button" role="tab" aria-selected={activeTab === 'all'} className={`pill ${activeTab === 'all' ? 'is-active' : ''}`} onClick={() => setActiveTab('all')}>
                  Todas ({activeItems.length})
                </button>
                <button type="button" role="tab" aria-selected={activeTab === 'archived'} className={`pill ${activeTab === 'archived' ? 'is-active' : ''}`} onClick={() => setActiveTab('archived')}>
                  Arquivadas ({archivedItems.length})
                </button>
                <button type="button" role="tab" aria-selected={activeTab === 'prefs'} className={`pill ${activeTab === 'prefs' ? 'is-active' : ''}`} onClick={() => setActiveTab('prefs')}>
                  Preferências
                </button>
              </div>
              {unreadItems.length > 0 && activeTab !== 'prefs' && (
                <button
                  type="button"
                  className="pill"
                  onClick={() => {
                    setStore(markAllNotificationsRead())
                    pushToast('Todas marcadas como lidas.', { tone: 'info' })
                  }}
                >
                  Marcar todas como lidas
                </button>
              )}
            </div>

            {activeTab === 'prefs' ? (
              <div className="notif-prefs-pane">
                <div className="form-grid-2">
                  <label className="kaos-field">
                    <span>Frequência e agrupamento</span>
                    <select
                      aria-label="Frequência de notificações"
                      value={store.preferences?.frequency ?? 'grouped'}
                      onChange={(e) => {
                        setStore(
                          updateNotificationPreferences({
                            frequency: e.target.value as 'instant' | 'grouped' | 'important-only',
                          }),
                        )
                        pushToast('Preferência de frequência atualizada.', { tone: 'success' })
                      }}
                    >
                      <option value="grouped">Agrupamento inteligente (Recomendado)</option>
                      <option value="instant">Instantâneas (uma por evento)</option>
                      <option value="important-only">Somente alertas importantes</option>
                    </select>
                  </label>

                  <label className="kaos-field">
                    <span>Horário silencioso pessoal</span>
                    <div className="filter-pills">
                      <button
                        type="button"
                        className={`pill ${store.preferences?.quietHoursEnabled ? 'is-active' : ''}`}
                        onClick={() => {
                          setStore(updateNotificationPreferences({ quietHoursEnabled: !store.preferences?.quietHoursEnabled }))
                          pushToast('Horário silencioso atualizado.', { tone: 'info' })
                        }}
                      >
                        {store.preferences?.quietHoursEnabled
                          ? `Ativo (${store.preferences.quietStartHour}h–${store.preferences.quietEndHour}h)`
                          : 'Desativado'}
                      </button>
                    </div>
                  </label>
                </div>

                <div>
                  <span className="eyebrow">SILENCIAR CATEGORIAS</span>
                  <div className="filter-pills" style={{ marginTop: 6 }}>
                    {NOTIFICATION_CATEGORIES.map((cat) => {
                      const muted = (store.preferences?.mutedCategories ?? []).includes(cat.id)
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          className={`pill ${muted ? 'tone-spoil is-active' : ''}`}
                          aria-pressed={muted}
                          onClick={() => {
                            setStore(toggleMuteNotificationCategory(cat.id))
                            pushToast(muted ? `Categoria ${cat.label} reativada.` : `Categoria ${cat.label} silenciada.`, { tone: 'info' })
                          }}
                        >
                          {muted ? `🔇 ${cat.label}` : cat.label}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="notif-cat-strip">
                  <button type="button" className={`pill ${categoryFilter === '' ? 'is-active' : ''}`} onClick={() => setCategoryFilter('')}>
                    Todas as categorias
                  </button>
                  {NOTIFICATION_CATEGORIES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className={`pill ${categoryFilter === c.id ? 'is-active' : ''}`}
                      onClick={() => setCategoryFilter(c.id)}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>

                <div className="notif-center-scroll" tabIndex={0} role="region" aria-label="Lista completa de notificações">
                  {filteredCenterItems.length === 0 ? (
                    <p className="notif-empty">Nenhum registro encontrado neste filtro.</p>
                  ) : (
                    <ul className="notif-list">
                      {filteredCenterItems.map((item) => (
                        <li key={item.id} className={`notif-row ${item.read ? 'is-read' : 'is-unread'} sev-${item.severity}`}>
                          <div className="notif-row-meta">
                            <span className="hit-kind">{categoryLabel(item.category)}</span>
                            {item.groupCount > 1 && <span className="mini-tag drop">{item.groupCount}× agrupados</span>}
                            <small>{new Date(item.timestamp).toLocaleString('pt-BR')}</small>
                          </div>
                          <button type="button" className="notif-row-title" onClick={() => handleOpenItem(item.id, item.route)}>
                            {item.title}
                          </button>
                          <p className="notif-row-msg">{item.message}</p>
                          <div className="notif-row-actions">
                            <button type="button" className="link-chip" onClick={() => handleOpenItem(item.id, item.route)}>
                              Abrir origem →
                            </button>
                            {!item.read && !item.archived && (
                              <button type="button" className="link-chip" onClick={() => markRead(item.id)}>
                                Marcar lida
                              </button>
                            )}
                            {item.archived ? (
                              <button type="button" className="link-chip" onClick={() => markArchive(item.id, false)}>
                                Restaurar
                              </button>
                            ) : (
                              <button type="button" className="link-chip" onClick={() => markArchive(item.id, true)}>
                                Arquivar
                              </button>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
