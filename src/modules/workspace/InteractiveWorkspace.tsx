import { useEffect, useMemo, useRef, useState } from 'react'
import { KaosInteractiveMap } from '../../components/KaosInteractiveMap'
import { L2EquipmentSlots } from '../../components/native/L2EquipmentSlots'
import { L2InventoryGrid } from '../../components/native/L2InventoryGrid'
import { GradeBadge } from '../../components/visual/KaosVisualKit'
import type { AuthSession } from '../../lib/authRbac'
import {
  DEFAULT_COMPANION_STATE,
  loadCompanionState,
  saveCompanionState,
  type CharacterProfile,
  type PrivateCompanionState,
} from '../../lib/companionStorage'
import { useKaosIdentity } from '../../lib/identityContext'
import {
  fetchPlayerHubState,
  subscribePlayerHub,
  updatePlayerCharacter,
  upsertPlayerInventory,
  type PlayerHubServerState,
} from '../../lib/playerHubClient'
import {
  calculateCraftPlan,
  loadSmartCraftState,
  registerObtainedMaterial,
  saveSmartCraftState,
  type SmartCraftState,
} from '../../lib/smartCraftEngine'
import { buildSmartFarmRecommendations } from '../../lib/smartFarmEngine'
import { useToast } from '../../lib/toastContext'
import { allMonsters } from '../../services/platformData'

const WORKSPACE_STORAGE_KEY = 'kaos-atlas:workspace-layout:v1'

export type WorkspaceWindowId = 'equipment' | 'inventory' | 'craft' | 'farm' | 'map' | 'monster'

export interface WorkspaceWindowState {
  id: WorkspaceWindowId
  title: string
  shortcut: string
  open: boolean
  minimized: boolean
  x: number
  y: number
  w: number
  h: number
  z: number
}

const DEFAULT_WINDOWS: WorkspaceWindowState[] = [
  { id: 'inventory', title: 'Inventário', shortcut: 'F1', open: true, minimized: false, x: 16, y: 16, w: 540, h: 420, z: 2 },
  { id: 'farm', title: 'Smart Farm', shortcut: 'F2', open: true, minimized: false, x: 576, y: 16, w: 460, h: 420, z: 3 },
  { id: 'map', title: 'World Map', shortcut: 'F3', open: true, minimized: false, x: 1054, y: 16, w: 360, h: 420, z: 4 },
  { id: 'equipment', title: 'Equipamentos', shortcut: 'F4', open: false, minimized: false, x: 40, y: 60, w: 680, h: 460, z: 5 },
  { id: 'craft', title: 'Smart Craft', shortcut: 'F5', open: false, minimized: false, x: 140, y: 90, w: 520, h: 380, z: 6 },
  { id: 'monster', title: 'Bestiário Rápido', shortcut: 'F6', open: false, minimized: false, x: 240, y: 120, w: 460, h: 380, z: 7 },
]

function loadWorkspaceWindows(): WorkspaceWindowState[] {
  try {
    const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY)
    if (!raw) return DEFAULT_WINDOWS
    const parsed = JSON.parse(raw) as WorkspaceWindowState[]
    if (!Array.isArray(parsed) || parsed.length !== DEFAULT_WINDOWS.length) return DEFAULT_WINDOWS
    return parsed
  } catch {
    return DEFAULT_WINDOWS
  }
}

interface InteractiveWorkspaceProps {
  session?: AuthSession
  onNavigate: (to: string) => void
}

export function InteractiveWorkspace({ session, onNavigate }: InteractiveWorkspaceProps) {
  const { pushToast } = useToast()
  const { user } = useKaosIdentity()
  const [windows, setWindows] = useState<WorkspaceWindowState[]>(loadWorkspaceWindows)
  const [dockedMode, setDockedMode] = useState(true)
  const [fullscreen, setFullscreen] = useState(false)
  const [companion, setCompanion] = useState<PrivateCompanionState>(() => (user ? DEFAULT_COMPANION_STATE : loadCompanionState()))
  const [craftState, setCraftState] = useState<SmartCraftState>(() =>
    user
      ? { schemaVersion: 1, cpStockMode: 'individual', projects: [], inventory: {} }
      : loadSmartCraftState(),
  )
  const [selectedMonsterId, setSelectedMonsterId] = useState<number>(allMonsters[0].id)
  const draggingRef = useRef<{ id: WorkspaceWindowId; offsetX: number; offsetY: number } | null>(null)
  const stageRef = useRef<HTMLDivElement>(null)

  const hydrateFromServer = (hub: PlayerHubServerState) => {
    const mappedChars: CharacterProfile[] = hub.characters.map((ch) => ({
      id: ch.id,
      name: ch.name,
      roleType: ch.roleType,
      className: ch.className,
      level: ch.level,
      subclass: ch.subclass || '',
      noblesse: ch.noblesse,
      availability: ch.availability || '',
      equipment: {
        currentSetSlug: ch.equipment?.currentSetSlug || '',
        desiredSetSlug: ch.equipment?.desiredSetSlug || '',
        currentEnchant: ch.equipment?.currentEnchant ?? 0,
        desiredEnchant: ch.equipment?.desiredEnchant ?? 6,
        obtainedPieceIds: ch.equipment?.obtainedPieceIds ?? [],
        currentWeapon: ch.equipment?.currentWeapon ?? '',
        desiredWeapon: ch.equipment?.desiredWeapon ?? '',
      },
      pendingRecipeKeys: [],
      pendingQuestSlugs: [],
      voluntarySurplus: [],
    }))
    const active = hub.characters.find((c) => c.id === hub.profile.activeCharacterId) ?? hub.characters[0]
    setCompanion({
      ...DEFAULT_COMPANION_STATE,
      activeCharacterId: active?.id ?? '',
      characters: mappedChars,
    })
    setCraftState({
      schemaVersion: 1,
      cpStockMode: 'individual',
      projects: hub.craftProjects.map((p) => ({
        id: p.id,
        recipeKey: p.recipeKey,
        targetName: p.targetName,
        grade: p.grade,
        quantity: p.quantity,
        yieldPerCraft: p.yieldPerCraft || 1,
        successRatePct: p.successRatePct,
        scope: p.scope === 'cp-shared' ? 'cp-shared' : 'individual',
        ownerName: p.ownerName || active?.name || user?.publicNickname || 'Conta KAOS',
        reservedMaterials: p.reservedMaterials ?? {},
        completedCount: p.completedCount ?? 0,
        attempts: p.attempts ?? [],
        status: p.status === 'concluido' ? 'concluido' : 'ativo',
        createdAt: new Date().toISOString(),
      })),
      inventory: hub.inventory ?? {},
    })
  }

  useEffect(() => {
    if (!user) return
    let alive = true
    const sync = () => {
      void fetchPlayerHubState()
        .then((hub) => {
          if (alive) hydrateFromServer(hub)
        })
        .catch(() => {
          // keep empty state on error rather than leaking localStorage
        })
    }
    sync()
    const unsub = subscribePlayerHub(sync)
    return () => {
      alive = false
      unsub()
    }
  }, [user?.id])

  const activeChar = companion.characters.find((c) => c.id === companion.activeCharacterId) ?? companion.characters[0] ?? null
  const activeMonster = allMonsters.find((m) => m.id === selectedMonsterId) ?? allMonsters[0]

  const craftPlans = useMemo(
    () => craftState.projects.filter((p) => p.status === 'ativo').map((p) => calculateCraftPlan(p, craftState)),
    [craftState],
  )
  const farmRecs = useMemo(
    () => buildSmartFarmRecommendations(craftState, activeChar?.level ?? 52, { includeCpShared: true }).slice(0, 6),
    [craftState, activeChar],
  )

  const persistWindows = (updater: (prev: WorkspaceWindowState[]) => WorkspaceWindowState[]) => {
    setWindows((prev) => {
      const next = updater(prev)
      try {
        window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(next))
      } catch {
        // ignore
      }
      return next
    })
  }

  const focusWindow = (id: WorkspaceWindowId) => {
    persistWindows((prev) => {
      const maxZ = Math.max(...prev.map((w) => w.z), 1)
      return prev.map((w) => (w.id === id ? { ...w, z: maxZ + 1 } : w))
    })
  }

  const toggleWindow = (id: WorkspaceWindowId) => {
    persistWindows((prev) => {
      const maxZ = Math.max(...prev.map((w) => w.z), 1)
      return prev.map((w) =>
        w.id === id
          ? { ...w, open: w.open && !w.minimized ? false : true, minimized: false, z: maxZ + 1 }
          : w,
      )
    })
  }

  const minimizeWindow = (id: WorkspaceWindowId) => {
    persistWindows((prev) => prev.map((w) => (w.id === id ? { ...w, minimized: !w.minimized } : w)))
  }

  const closeWindow = (id: WorkspaceWindowId) => {
    persistWindows((prev) => prev.map((w) => (w.id === id ? { ...w, open: false, minimized: false } : w)))
  }

  const resetLayout = () => {
    persistWindows(() => DEFAULT_WINDOWS)
    setDockedMode(true)
    pushToast('Layout padrão do Interactive Workspace restaurado.', { tone: 'info' })
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mapKey: Record<string, WorkspaceWindowId> = {
        F1: 'inventory',
        F2: 'farm',
        F3: 'map',
        F4: 'equipment',
        F5: 'craft',
        F6: 'monster',
      }
      if (mapKey[e.key]) {
        e.preventDefault()
        toggleWindow(mapKey[e.key])
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const onDragStart = (id: WorkspaceWindowId, event: React.MouseEvent) => {
    if (dockedMode) return
    const targetWin = windows.find((w) => w.id === id)
    if (!targetWin) return
    focusWindow(id)
    draggingRef.current = {
      id,
      offsetX: event.clientX - targetWin.x,
      offsetY: event.clientY - targetWin.y,
    }
  }

  const onStageMouseMove = (event: React.MouseEvent) => {
    if (!draggingRef.current || dockedMode) return
    const { id, offsetX, offsetY } = draggingRef.current
    const x = Math.max(0, event.clientX - offsetX)
    const y = Math.max(0, event.clientY - offsetY)
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, x, y } : w)))
  }

  const onStageMouseUp = () => {
    if (!draggingRef.current) return
    draggingRef.current = null
    try {
      window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(windows))
    } catch {
      // ignore
    }
  }

  const adjustStock = async (name: string, delta: number) => {
    if (user) {
      try {
        await upsertPlayerInventory({ itemName: name, quantity: delta, mode: 'delta' })
        const hub = await fetchPlayerHubState()
        hydrateFromServer(hub)
        pushToast(`${delta > 0 ? `+${delta}` : delta} ${name} confirmado no inventário do servidor.`)
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Falha ao atualizar inventário no servidor.', { tone: 'warning' })
      }
      return
    }
    if (delta > 0) {
      setCraftState(registerObtainedMaterial(craftState, name, delta, activeChar?.name ?? 'Visitante'))
      return
    }
    const next = {
      ...craftState,
      inventory: { ...craftState.inventory, [name]: Math.max(0, (craftState.inventory[name] ?? 0) + delta) },
    }
    saveSmartCraftState(next)
    setCraftState(next)
  }

  const renderWindowBody = (id: WorkspaceWindowId) => {
    switch (id) {
      case 'inventory':
        return <L2InventoryGrid craftState={craftState} onAdjustStock={adjustStock} onNavigate={onNavigate} />
      case 'equipment':
        if (!activeChar) {
          return (
            <div className="opportunity-list">
              <p className="window-note">Nenhum personagem cadastrado ainda. Crie seu personagem no Player Hub para gerenciar slots de equipamentos.</p>
              <button type="button" className="detail-action" onClick={() => onNavigate('/companion/character')}>
                Cadastrar Personagem
              </button>
            </div>
          )
        }
        return (
          <L2EquipmentSlots
            equipment={activeChar.equipment}
            onChangeEquipment={(patch) => {
              const nextEquip = { ...activeChar.equipment, ...patch }
              if (user) {
                void updatePlayerCharacter(activeChar.id, {
                  equipment: nextEquip,
                })
                  .then(() => fetchPlayerHubState())
                  .then((hub) => {
                    hydrateFromServer(hub)
                    pushToast('Equipamento atualizado no servidor.', { tone: 'success' })
                  })
                  .catch((err) => {
                    pushToast(err instanceof Error ? err.message : 'Falha ao salvar equipamento.', { tone: 'warning' })
                  })
                return
              }
              const next = {
                ...companion,
                characters: companion.characters.map((c) =>
                  c.id === activeChar.id ? { ...c, equipment: nextEquip } : c,
                ),
              }
              setCompanion(next)
              saveCompanionState(next)
            }}
            onTogglePieceObtained={(itemId) => {
              if (itemId === null) return
              const cur = new Set(activeChar.equipment.obtainedPieceIds)
              if (cur.has(itemId)) cur.delete(itemId)
              else cur.add(itemId)
              const nextEquip = { ...activeChar.equipment, obtainedPieceIds: [...cur] }
              if (user) {
                void updatePlayerCharacter(activeChar.id, { equipment: nextEquip })
                  .then(() => fetchPlayerHubState())
                  .then((hub) => hydrateFromServer(hub))
                  .catch((err) => {
                    pushToast(err instanceof Error ? err.message : 'Falha ao atualizar peça.', { tone: 'warning' })
                  })
                return
              }
              const next = {
                ...companion,
                characters: companion.characters.map((c) =>
                  c.id === activeChar.id ? { ...c, equipment: nextEquip } : c,
                ),
              }
              setCompanion(next)
              saveCompanionState(next)
            }}
            onNavigate={onNavigate}
          />
        )
      case 'craft':
        return (
          <div className="opportunity-list">
            {craftPlans.map((p) => (
              <article key={p.project.id} className="opportunity-card">
                <div className="opp-head">
                  <GradeBadge grade={p.project.grade} compact />
                  <strong>{p.project.targetName}</strong>
                  <small>{p.readinessPct}% pronto</small>
                </div>
                <p>{p.costPerAttemptNote}</p>
              </article>
            ))}
            <button type="button" className="detail-action ghost" onClick={() => onNavigate('/workshop')}>
              Abrir Smart Craft Canvas completo →
            </button>
          </div>
        )
      case 'farm':
        return (
          <div className="opportunity-list">
            {farmRecs.map((rec) => (
              <article key={rec.monsterId} className="opportunity-card">
                <div className="opp-head">
                  <img src={rec.monsterImage} alt="" width="24" height="24" className="mob-thumb" loading="lazy" />
                  <strong>{rec.monsterName} (Nv.{rec.monsterLevel})</strong>
                  <button
                    type="button"
                    className="pill"
                    onClick={() => {
                      setSelectedMonsterId(rec.monsterId)
                      pushToast(`${rec.monsterName} focado no Mapa e Bestiário.`, { tone: 'info' })
                    }}
                  >
                    Ver no Mapa
                  </button>
                </div>
                <div className="filter-pills">
                  {rec.matchedNeeds.slice(0, 2).map((n) => (
                    <button
                      key={`${n.materialName}-${n.method}`}
                      type="button"
                      className="pill is-active"
                      onClick={() => {
                        void adjustStock(n.materialName, 5)
                      }}
                    >
                      +5 {n.materialName} ({n.method} {n.verifiedChance})
                    </button>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )
      case 'map':
        return (
          <div className="workspace-map-box">
            <div className="window-head-row">
              <strong>{activeMonster.profile.name} (Nv.{activeMonster.profile.level})</strong>
              <select
                aria-label="Selecionar monstro no mapa do Workspace"
                value={activeMonster.id}
                onChange={(e) => setSelectedMonsterId(Number(e.target.value))}
              >
                {allMonsters.map((m) => (
                  <option key={m.id} value={m.id}>{m.profile.name} (Nv.{m.profile.level})</option>
                ))}
              </select>
            </div>
            <div className="farm-mini-map">
              <KaosInteractiveMap
                session={session}
                initialEntitySlug={activeMonster.slug}
                initialLayers={['monsters', 'cities', 'drop', 'spoil']}
                compact
                onNavigate={onNavigate}
              />
            </div>
          </div>
        )
      case 'monster':
        return (
          <div className="opportunity-list">
            <div className="opp-head">
              <img src={`/assets/monsters/${activeMonster.id}.webp`} alt={activeMonster.profile.name} width="44" height="44" className="mob-thumb" />
              <div>
                <strong>{activeMonster.profile.name}</strong>
                <small>Nível {activeMonster.profile.level} · {activeMonster.profile.spoil.length} spoils · {activeMonster.profile.drop.length} drops</small>
              </div>
            </div>
            <p className="window-note">
              Spoils principais: {activeMonster.profile.spoil.slice(0, 4).map((s) => `${s.item} (${s.chance})`).join(', ') || 'Nenhum'}
            </p>
            <button type="button" className="detail-action ghost" onClick={() => onNavigate(`/monsters/${activeMonster.slug}`)}>
              Abrir ficha completa →
            </button>
          </div>
        )
    }
  }

  return (
    <div className={`workspace-root ${fullscreen ? 'is-fullscreen' : ''}`} id="catalogo">
      <header className="workspace-topbar">
        <div>
          <span className="eyebrow">KAOS INTERACTIVE WORKSPACE · MULTI-JANELAS ESTILO LINEAGE II</span>
          <h2>Área de Trabalho Interativa ({activeChar ? activeChar.name : 'Sem personagem'})</h2>
        </div>
        <div className="filter-pills">
          <button type="button" className={`pill ${dockedMode ? 'is-active' : ''}`} onClick={() => setDockedMode(true)}>
            Encaixado (Grade)
          </button>
          <button type="button" className={`pill ${!dockedMode ? 'is-active' : ''}`} onClick={() => setDockedMode(false)}>
            Janelas Livres (Arrastar)
          </button>
          <button type="button" className={`pill ${fullscreen ? 'is-active' : ''}`} onClick={() => setFullscreen((v) => !v)}>
            {fullscreen ? 'Sair Tela Cheia' : 'Tela Cheia'}
          </button>
          <button type="button" className="pill" onClick={resetLayout}>
            Restaurar Layout
          </button>
          <button type="button" className="pill" onClick={() => onNavigate('/companion')}>
            Voltar ao Player Hub
          </button>
        </div>
      </header>

      <div
        ref={stageRef}
        className={`workspace-stage ${dockedMode ? 'is-docked' : 'is-floating'}`}
        onMouseMove={onStageMouseMove}
        onMouseUp={onStageMouseUp}
        onMouseLeave={onStageMouseUp}
      >
        {windows
          .filter((w) => w.open)
          .map((win) => (
            <section
              key={win.id}
              aria-label={`Janela ${win.title}`}
              className={`workspace-window ${win.minimized ? 'is-minimized' : ''}`}
              style={
                dockedMode
                  ? undefined
                  : {
                      left: win.x,
                      top: win.y,
                      width: win.w,
                      minHeight: win.minimized ? 42 : win.h,
                      zIndex: win.z,
                    }
              }
              onMouseDown={() => focusWindow(win.id)}
            >
              <header
                className="workspace-win-head"
                onMouseDown={(e) => onDragStart(win.id, e)}
              >
                <div className="workspace-win-title">
                  <span className="hit-kind">{win.shortcut}</span>
                  <strong>{win.title}</strong>
                </div>
                <div className="workspace-win-controls">
                  <button type="button" className="pill" aria-label={`Minimizar ${win.title}`} onClick={() => minimizeWindow(win.id)}>
                    {win.minimized ? '□' : '—'}
                  </button>
                  <button type="button" className="pill" aria-label={`Fechar ${win.title}`} onClick={() => closeWindow(win.id)}>
                    ×
                  </button>
                </div>
              </header>
              {!win.minimized && (
                <div className="workspace-win-body" tabIndex={0} role="region" aria-label={`Conteúdo de ${win.title}`}>
                  {renderWindowBody(win.id)}
                </div>
              )}
            </section>
          ))}
      </div>

      {/* L2 SHORTCUT BAR */}
      <footer className="l2-shortcut-bar" aria-label="Barra de atalhos do Workspace">
        {windows.map((win) => (
          <button
            key={win.id}
            type="button"
            className={`l2-shortcut-slot ${win.open && !win.minimized ? 'is-open' : ''}`}
            aria-pressed={win.open && !win.minimized}
            onClick={() => toggleWindow(win.id)}
          >
            <span className="l2-shortcut-key">{win.shortcut}</span>
            <strong>{win.title}</strong>
          </button>
        ))}
      </footer>
    </div>
  )
}
