import { useMemo, useState } from 'react'
import { GradeBadge } from '../../components/visual/KaosVisualKit'
import type { AuthSession } from '../../lib/authRbac'
import type { CharacterProfile, PrivateCompanionState } from '../../lib/companionStorage'
import { loadNotificationStore } from '../../lib/notificationEngine'
import { calculateCraftPlan, type SmartCraftState } from '../../lib/smartCraftEngine'
import { buildSmartFarmRecommendations } from '../../lib/smartFarmEngine'
import { getSyncStateLabel, useToast } from '../../lib/toastContext'
import { allArmorSets } from '../../services/setsData'

const HUB_LAYOUT_KEY = 'kaos-atlas:hub-layout:v1'

export type HubWidgetId = 'equipment' | 'goals' | 'missing' | 'farm' | 'crafting' | 'notifications'

const DEFAULT_WIDGET_ORDER: HubWidgetId[] = [
  'equipment',
  'goals',
  'missing',
  'farm',
  'crafting',
  'notifications',
]

function loadWidgetOrder(): HubWidgetId[] {
  try {
    const raw = window.localStorage.getItem(HUB_LAYOUT_KEY)
    if (!raw) return DEFAULT_WIDGET_ORDER
    const parsed = JSON.parse(raw) as HubWidgetId[]
    if (Array.isArray(parsed) && parsed.length === DEFAULT_WIDGET_ORDER.length) return parsed
    return DEFAULT_WIDGET_ORDER
  } catch {
    return DEFAULT_WIDGET_ORDER
  }
}

interface PlayerHubProps {
  session: AuthSession
  state: PrivateCompanionState
  activeChar: CharacterProfile | null
  craftState: SmartCraftState
  onSelectSection: (section: string) => void
  onNavigate: (to: string) => void
}

export function PlayerHub({
  session,
  state,
  activeChar,
  craftState,
  onSelectSection,
  onNavigate,
}: PlayerHubProps) {
  const { syncState, pushToast } = useToast()
  const [widgetOrder, setWidgetOrder] = useState<HubWidgetId[]>(loadWidgetOrder)
  const [customizeMode, setCustomizeMode] = useState(false)

  const currentSet = useMemo(
    () => (activeChar ? allArmorSets.find((s) => s.slug === activeChar.equipment.currentSetSlug) : undefined),
    [activeChar],
  )
  const desiredSet = useMemo(
    () => (activeChar ? allArmorSets.find((s) => s.slug === activeChar.equipment.desiredSetSlug) : undefined),
    [activeChar],
  )

  const craftPlans = useMemo(
    () => craftState.projects.filter((p) => p.status === 'ativo').map((p) => calculateCraftPlan(p, craftState)),
    [craftState],
  )

  const missingMaterials = useMemo(() => {
    const agg = new Map<string, number>()
    for (const plan of craftPlans) {
      for (const m of plan.materials) {
        if (m.missing > 0) agg.set(m.name, (agg.get(m.name) ?? 0) + m.missing)
      }
    }
    return [...agg.entries()]
      .map(([name, missing]) => ({ name, missing }))
      .sort((a, b) => b.missing - a.missing)
      .slice(0, 6)
  }, [craftPlans])

  const topFarmSpots = useMemo(
    () => buildSmartFarmRecommendations(craftState, activeChar?.level ?? 52, { includeCpShared: true }).slice(0, 3),
    [craftState, activeChar],
  )

  const pendingGoals = useMemo(() => state.goals.filter((g) => !g.done).slice(0, 4), [state.goals])
  const unreadNotifications = useMemo(
    () => loadNotificationStore().inbox.filter((n) => !n.read && !n.archived).slice(0, 4),
    [],
  )

  const moveWidget = (id: HubWidgetId, direction: -1 | 1) => {
    setWidgetOrder((prev) => {
      const idx = prev.indexOf(id)
      const target = idx + direction
      if (idx < 0 || target < 0 || target >= prev.length) return prev
      const copy = [...prev]
      const [item] = copy.splice(idx, 1)
      copy.splice(target, 0, item)
      try {
        window.localStorage.setItem(HUB_LAYOUT_KEY, JSON.stringify(copy))
      } catch {
        // ignore
      }
      return copy
    })
  }

  const resetLayout = () => {
    setWidgetOrder(DEFAULT_WIDGET_ORDER)
    try {
      window.localStorage.setItem(HUB_LAYOUT_KEY, JSON.stringify(DEFAULT_WIDGET_ORDER))
    } catch {
      // ignore
    }
    pushToast('Organização padrão do Player Hub restaurada.', { tone: 'info' })
  }

  const renderWidget = (id: HubWidgetId) => {
    const moveControls = customizeMode ? (
      <div className="hub-widget-order-btns">
        <button type="button" className="pill" aria-label="Mover módulo para cima" onClick={() => moveWidget(id, -1)}>↑</button>
        <button type="button" className="pill" aria-label="Mover módulo para baixo" onClick={() => moveWidget(id, 1)}>↓</button>
      </div>
    ) : null

    switch (id) {
      case 'equipment':
        return (
          <article key={id} className="hub-card">
            <header className="hub-card-head">
              <div>
                <span className="eyebrow">EQUIPAMENTOS</span>
                <h3>Atual vs Desejado</h3>
              </div>
              {moveControls ?? (
                <button type="button" className="link-chip" onClick={() => onSelectSection('equipment')}>
                  Abrir Slots →
                </button>
              )}
            </header>
            {activeChar && currentSet && desiredSet ? (
              <div className="hub-equip-compare">
                <div>
                  <small>Atual</small>
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <GradeBadge grade={currentSet.grade} compact />
                    <span>{currentSet.nameEn} +{activeChar.equipment.currentEnchant}</span>
                  </strong>
                  <span>{activeChar.equipment.currentWeapon || 'Arma não definida'}</span>
                </div>
                <span className="hub-arrow" aria-hidden="true">→</span>
                <div>
                  <small>Meta</small>
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <GradeBadge grade={desiredSet.grade} compact />
                    <span>{desiredSet.nameEn} +{activeChar.equipment.desiredEnchant}</span>
                  </strong>
                  <span>{activeChar.equipment.desiredWeapon || 'Meta não definida'}</span>
                </div>
              </div>
            ) : (
              <p className="window-note">Nenhum personagem cadastrado ainda. Cadastre seu personagem para configurar equipamentos atuais e desejados.</p>
            )}
          </article>
        )

      case 'goals':
        return (
          <article key={id} className="hub-card">
            <header className="hub-card-head">
              <div>
                <span className="eyebrow">OBJETIVOS PRIORITÁRIOS</span>
                <h3>Em andamento ({pendingGoals.length})</h3>
              </div>
              {moveControls ?? (
                <button type="button" className="link-chip" onClick={() => onSelectSection('goals')}>
                  Gerenciar →
                </button>
              )}
            </header>
            {pendingGoals.length === 0 ? (
              <p className="window-note">Nenhum objetivo pendente no momento.</p>
            ) : (
              <ul className="hub-compact-list">
                {pendingGoals.map((g) => (
                  <li key={g.id}>
                    <span className="hit-kind">{g.type}</span>
                    <strong>{g.title}</strong>
                    <span className={`mini-tag ${g.priority === 'alta' ? 'spoil' : 'drop'}`}>{g.priority}</span>
                  </li>
                ))}
              </ul>
            )}
          </article>
        )

      case 'missing':
        return (
          <article key={id} className="hub-card">
            <header className="hub-card-head">
              <div>
                <span className="eyebrow">MATERIAIS FALTANTES</span>
                <h3>Pendências de Estoque</h3>
              </div>
              {moveControls ?? (
                <button type="button" className="link-chip" onClick={() => onSelectSection('inventory')}>
                  Inventário →
                </button>
              )}
            </header>
            {missingMaterials.length === 0 ? (
              <p className="window-note">Estoque atual cobre os projetos de craft ativos.</p>
            ) : (
              <div className="hub-material-chips">
                {missingMaterials.map((m) => (
                  <button
                    key={m.name}
                    type="button"
                    className="hub-mat-pill"
                    onClick={() => onSelectSection('farm')}
                  >
                    <span>{m.name}</span>
                    <strong>−{m.missing}</strong>
                  </button>
                ))}
              </div>
            )}
          </article>
        )

      case 'farm':
        return (
          <article key={id} className="hub-card">
            <header className="hub-card-head">
              <div>
                <span className="eyebrow">OPORTUNIDADES DE FARM</span>
                <h3>Alvos Recomendados</h3>
              </div>
              {moveControls ?? (
                <button type="button" className="link-chip" onClick={() => onSelectSection('farm')}>
                  Smart Farm →
                </button>
              )}
            </header>
            {topFarmSpots.length === 0 ? (
              <p className="window-note">Adicione projetos de craft para receber sugestões automáticas de farm.</p>
            ) : (
              <ul className="hub-compact-list">
                {topFarmSpots.map((spot) => (
                  <li key={spot.monsterId}>
                    <img src={spot.monsterImage} alt="" width="24" height="24" className="mob-thumb" loading="lazy" />
                    <strong>{spot.monsterName} (Nv.{spot.monsterLevel})</strong>
                    <button type="button" className="link-chip" onClick={() => onNavigate(spot.mapRoute)}>
                      Mapa
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </article>
        )

      case 'crafting':
        return (
          <article key={id} className="hub-card">
            <header className="hub-card-head">
              <div>
                <span className="eyebrow">CRAFTING EM ANDAMENTO</span>
                <h3>Projetos Ativos ({craftPlans.length})</h3>
              </div>
              {moveControls ?? (
                <button type="button" className="link-chip" onClick={() => onNavigate('/workshop')}>
                  Smart Craft →
                </button>
              )}
            </header>
            <ul className="hub-compact-list">
              {craftPlans.slice(0, 3).map((plan) => (
                <li key={plan.project.id}>
                  <GradeBadge grade={plan.project.grade} compact />
                  <strong>{plan.project.targetName}</strong>
                  <span className="mini-tag drop">{plan.readinessPct}% pronto</span>
                </li>
              ))}
            </ul>
          </article>
        )

      case 'notifications':
        return (
          <article key={id} className="hub-card">
            <header className="hub-card-head">
              <div>
                <span className="eyebrow">ATIVIDADE RECENTE</span>
                <h3>Notificações ({unreadNotifications.length} não lidas)</h3>
              </div>
              {moveControls ?? (
                <button type="button" className="link-chip" onClick={() => onSelectSection('account')}>
                  Preferências →
                </button>
              )}
            </header>
            {unreadNotifications.length === 0 ? (
              <p className="window-note">Tudo em dia. Nenhuma notificação não lida.</p>
            ) : (
              <ul className="hub-compact-list">
                {unreadNotifications.map((n) => (
                  <li key={n.id}>
                    <span className="hit-kind">{n.category}</span>
                    <strong>{n.title}</strong>
                  </li>
                ))}
              </ul>
            )}
          </article>
        )
    }
  }

  return (
    <div className="player-hub">
      <section className="player-hub-hero">
        <div className="player-hub-identity">
          <div className="player-avatar-crest" aria-hidden="true">
            {activeChar ? activeChar.name.slice(0, 2).toUpperCase() : 'L2'}
          </div>
          <div>
            <div className="player-hub-badges">
              <span className="hit-kind">{activeChar ? (activeChar.roleType === 'main' ? 'MAIN' : 'BOX') : 'SEM PERSONAGEM'}</span>
              {activeChar && <span className="mini-tag drop">Nv. {activeChar.level}</span>}
              <span className="mini-tag">{state.serverProfile.name}</span>
              <span className="sync-pill">{getSyncStateLabel(syncState)}</span>
            </div>
            <h2>{activeChar ? `${activeChar.name} — ${activeChar.className}` : 'Player Hub — Nenhum Personagem Cadastrado'}</h2>
            <p>
              {activeChar ? (
                <>
                  CP: <strong>{state.cpName || 'Sem CP vinculada'}</strong>
                  {session.authenticated && session.clanId ? ` · Clan: ${session.clanId.toUpperCase()}` : ''}
                  {activeChar.subclass ? ` · Subclass: ${activeChar.subclass}` : ''}
                  {activeChar.noblesse ? ' · ★ Noblesse' : ''}
                </>
              ) : (
                'Estado limpo sem dados fictícios. Cadastre seu primeiro personagem na aba Meu Personagem para salvar equipamentos, objetivos e projetos.'
              )}
            </p>
          </div>
        </div>

        <div className="player-hub-actions">
          <button type="button" className="detail-action" onClick={() => onNavigate('/workspace')}>
            Abrir Interactive Workspace
          </button>
          <button type="button" className="detail-action secondary" onClick={() => onNavigate('/workshop')}>
            Smart Craft Canvas
          </button>
          <button
            type="button"
            className={`pill ${customizeMode ? 'is-active' : ''}`}
            onClick={() => setCustomizeMode((v) => !v)}
          >
            {customizeMode ? 'Concluir personalização' : 'Personalizar Hub'}
          </button>
          {customizeMode && (
            <button type="button" className="pill" onClick={resetLayout}>
              Restaurar padrão
            </button>
          )}
        </div>
      </section>

      <div className="player-hub-grid">{widgetOrder.map((id) => renderWidget(id))}</div>
    </div>
  )
}
