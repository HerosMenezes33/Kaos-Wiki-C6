import { useMemo, useState } from 'react'
import { L2EquipmentSlots } from '../../components/native/L2EquipmentSlots'
import { L2InventoryGrid } from '../../components/native/L2InventoryGrid'
import type { AuthSession } from '../../lib/authRbac'
import { analyzeCpCollaboration, buildSessionPlan } from '../../lib/collaborationEngine'
import {
  exportCompanionBackup,
  loadCompanionState,
  saveCompanionState,
  type CharacterProfile,
  type CpMember,
  type PersonalGoal,
  type PrivateCompanionState,
  type RaidBossEntry,
} from '../../lib/companionStorage'
import { emitConfirmedEvent } from '../../lib/eventEngine'
import { SUPPORTED_LOCALES, type LocaleCode } from '../../lib/i18n'
import { useI18n } from '../../lib/i18nContext'
import {
  archiveNotification,
  loadNotificationStore,
  markAllNotificationsRead,
  NOTIFICATION_CATEGORIES,
  processEventIntoNotifications,
  toggleMuteNotificationCategory,
  updateNotificationPreferences,
} from '../../lib/notificationEngine'
import {
  calculateCraftPlan,
  consolidateCpCraftNeeds,
  createCraftProject,
  loadSmartCraftState,
  logCraftAttempt,
  registerObtainedMaterial,
  saveSmartCraftState,
} from '../../lib/smartCraftEngine'
import { getSyncStateLabel, useToast } from '../../lib/toastContext'
import { allMonsters, atlasDatabase, platformBundle } from '../../services/platformData'
import { SmartFarmVisual } from '../farm/SmartFarmVisual'
import { PlayerHub } from '../hub/PlayerHub'

interface SmartCompanionProps {
  session: AuthSession
  activeTabSlug?: string
  collectedRecipes: Record<string, boolean>
  onNavigate: (to: string) => void
}

type CompanionSection =
  | 'hub'
  | 'character'
  | 'equipment'
  | 'inventory'
  | 'skills'
  | 'quests'
  | 'goals'
  | 'craft'
  | 'farm'
  | 'session'
  | 'cp'
  | 'raids'
  | 'account'

const VALID_SECTIONS = new Set<CompanionSection>([
  'hub',
  'character',
  'equipment',
  'inventory',
  'skills',
  'quests',
  'goals',
  'craft',
  'farm',
  'session',
  'cp',
  'raids',
  'account',
])

function resolveSection(slug?: string): CompanionSection {
  if (slug === 'notifications') return 'account'
  if (slug && VALID_SECTIONS.has(slug as CompanionSection)) return slug as CompanionSection
  return 'hub'
}

export function SmartCompanion({ session, activeTabSlug, collectedRecipes, onNavigate }: SmartCompanionProps) {
  const { locale, setLocale } = useI18n()
  const { pushToast, syncState } = useToast()
  const [state, setState] = useState<PrivateCompanionState>(loadCompanionState)
  const [craftState, setCraftState] = useState(loadSmartCraftState)
  const [notifStore, setNotifStore] = useState(loadNotificationStore)
  const [sessionMinutes, setSessionMinutes] = useState<number>(120)
  const [newGoalTitle, setNewGoalTitle] = useState('')
  const [newGoalType, setNewGoalType] = useState<PersonalGoal['type']>('set')
  const [newCharName, setNewCharName] = useState('')
  const [newCharClass, setNewCharClass] = useState('Bishop')
  const [newMemberName, setNewMemberName] = useState('')
  const [newMemberClass, setNewMemberClass] = useState('Prophet')
  const [newMemberArchetype, setNewMemberArchetype] = useState<CpMember['archetype']>('Buffer')
  const [newBossName, setNewBossName] = useState('')
  const [newBossLevel, setNewBossLevel] = useState(70)
  const [newBossLocation, setNewBossLocation] = useState('')
  const [newCraftKey, setNewCraftKey] = useState('cokes')
  const [newCraftQty, setNewCraftQty] = useState(10)
  const [newCraftRate, setNewCraftRate] = useState(100)
  const [newCraftScope, setNewCraftScope] = useState<'individual' | 'cp-shared'>('individual')

  const section = resolveSection(activeTabSlug)
  const realActiveChar: CharacterProfile | null =
    state.characters.find((c) => c.id === state.activeCharacterId) ?? state.characters[0] ?? null

  const activeChar: CharacterProfile = realActiveChar ?? {
    id: '',
    name: 'Sem personagem',
    roleType: 'main',
    className: 'Warsmith',
    level: 1,
    subclass: '',
    noblesse: false,
    availability: '',
    equipment: {
      currentSetSlug: '',
      currentEnchant: 0,
      desiredSetSlug: '',
      desiredEnchant: 0,
      obtainedPieceIds: [],
      currentWeapon: '',
      desiredWeapon: '',
    },
    pendingRecipeKeys: [],
    pendingQuestSlugs: [],
    voluntarySurplus: [],
  }

  const craftPlans = useMemo(
    () => craftState.projects.map((p) => calculateCraftPlan(p, craftState)),
    [craftState],
  )
  const cpCraftSummary = useMemo(() => consolidateCpCraftNeeds(craftState), [craftState])

  const cpAnalysis = useMemo(
    () => analyzeCpCollaboration(state.cpMembers, atlasDatabase.recipes, allMonsters, platformBundle.quests),
    [state.cpMembers],
  )

  const sessionPlan = useMemo(
    () =>
      buildSessionPlan(
        activeChar,
        state.cpMembers,
        collectedRecipes,
        sessionMinutes,
        atlasDatabase.recipes,
        allMonsters,
        platformBundle.quests,
      ),
    [activeChar, state.cpMembers, collectedRecipes, sessionMinutes],
  )

  const classSkills = useMemo(() => {
    const classLower = activeChar.className.toLowerCase()
    return platformBundle.skills.filter((s) => s.classNames.some((c) => c.toLowerCase().includes(classLower))).slice(0, 18)
  }, [activeChar.className])

  const persist = (updater: (prev: PrivateCompanionState) => PrivateCompanionState) => {
    setState((prev) => {
      const next = updater(prev)
      saveCompanionState(next)
      return next
    })
  }

  const updateActiveChar = (patch: Partial<CharacterProfile>) => {
    persist((prev) => ({
      ...prev,
      characters: prev.characters.map((c) => (c.id === activeChar.id ? { ...c, ...patch } : c)),
    }))
  }

  const updateActiveEquip = (patch: Partial<CharacterProfile['equipment']>) => {
    updateActiveChar({ equipment: { ...activeChar.equipment, ...patch } })
  }

  const togglePieceObtained = (itemId: number | null) => {
    if (itemId === null) return
    const current = new Set(activeChar.equipment.obtainedPieceIds)
    if (current.has(itemId)) current.delete(itemId)
    else current.add(itemId)
    updateActiveEquip({ obtainedPieceIds: [...current] })
  }

  const adjustInventoryStock = (materialName: string, delta: number) => {
    if (delta > 0) {
      const updated = registerObtainedMaterial(craftState, materialName, delta, activeChar.name)
      setCraftState(updated)
      setNotifStore(loadNotificationStore())
      return
    }
    const nextQty = Math.max(0, (craftState.inventory[materialName] ?? 0) + delta)
    const updated = {
      ...craftState,
      inventory: { ...craftState.inventory, [materialName]: nextQty },
    }
    saveSmartCraftState(updated)
    setCraftState(updated)
  }

  const addCharacter = () => {
    const trimmed = newCharName.trim()
    if (!trimmed) return
    const newId = `char-${Date.now()}`
    const created: CharacterProfile = {
      id: newId,
      name: trimmed,
      roleType: 'box',
      className: newCharClass,
      level: 52,
      subclass: '',
      noblesse: false,
      availability: 'Noite',
      equipment: {
        currentSetSlug: 'karmian-set',
        currentEnchant: 0,
        desiredSetSlug: 'avadon-robe-set',
        desiredEnchant: 3,
        obtainedPieceIds: [],
        currentWeapon: 'Homunkulus’s Sword',
        desiredWeapon: 'Valhalla',
      },
      pendingRecipeKeys: ['cokes'],
      pendingQuestSlugs: [],
      voluntarySurplus: [],
    }
    persist((prev) => ({
      ...prev,
      activeCharacterId: newId,
      characters: [...prev.characters, created],
    }))
    setNewCharName('')
    pushToast(`Personagem ${trimmed} criado e ativado.`)
  }

  const addGoal = () => {
    const trimmed = newGoalTitle.trim()
    if (!trimmed) return
    const item: PersonalGoal = {
      id: `goal-${Date.now()}`,
      type: newGoalType,
      title: trimmed,
      priority: 'alta',
      done: false,
    }
    persist((prev) => ({ ...prev, goals: [item, ...prev.goals] }))
    setNewGoalTitle('')
    pushToast(`Objetivo salvo: ${trimmed}`)
  }

  const addMissingPiecesToGoals = (pieceNames: string[]) => {
    persist((prev) => {
      const existingTitles = new Set(prev.goals.map((g) => g.title))
      const created: PersonalGoal[] = pieceNames
        .filter((name) => !existingTitles.has(`Obter ${name}`))
        .map((name, idx) => ({
          id: `goal-eq-${Date.now()}-${idx}`,
          type: 'set',
          title: `Obter ${name}`,
          priority: 'alta',
          done: false,
          notes: 'Integrado a partir dos slots de equipamento desejado.',
        }))
      return { ...prev, goals: [...created, ...prev.goals] }
    })
  }

  const addCpMember = () => {
    const trimmed = newMemberName.trim()
    if (!trimmed) return
    const member: CpMember = {
      id: `cp-${Date.now()}`,
      discordTag: trimmed.toLowerCase(),
      characterName: trimmed,
      className: newMemberClass,
      archetype: newMemberArchetype,
      level: activeChar.level,
      availability: '20:00–23:00',
      desiredSetSlug: 'avadon-robe-set',
      pendingRecipeKeys: ['cokes'],
      pendingQuestSlugs: ['fate-s-whisper'],
      voluntarySurplus: [],
    }
    persist((prev) => ({ ...prev, cpMembers: [...prev.cpMembers, member] }))
    setNewMemberName('')
    pushToast(`${trimmed} adicionado à Constant Party.`)
  }

  const updateBossStatus = (id: string, status: RaidBossEntry['status']) => {
    const target = state.raidBosses.find((rb) => rb.id === id)
    persist((prev) => ({
      ...prev,
      raidBosses: prev.raidBosses.map((rb) =>
        rb.id === id
          ? { ...rb, status, killedAtIso: status === 'morto' ? new Date().toISOString() : rb.killedAtIso }
          : rb,
      ),
    }))
    if (target) {
      const evt = emitConfirmedEvent({
        type: 'raid_boss_updated',
        characterName: activeChar.name,
        entityType: 'raid-boss',
        entityId: target.id,
        title: `Raid Boss ${target.bossName} marcado como "${status}"`,
        changeSummary: `Local: ${target.location} · Janela: ${target.respawnWindowHours}.`,
        route: '/raids',
        privacy: 'cp',
      })
      setNotifStore(processEventIntoNotifications(evt))
      pushToast(`Status de ${target.bossName} atualizado para "${status}".`)
    }
  }

  const addRaidBoss = () => {
    const trimmed = newBossName.trim()
    if (!trimmed) return
    const entry: RaidBossEntry = {
      id: `rb-${Date.now()}`,
      bossName: trimmed,
      level: newBossLevel,
      location: newBossLocation.trim() || 'Localização a informar',
      status: 'desconhecido',
      killedAtIso: '',
      respawnWindowHours: '24h ± 12h',
      priorityForCp: true,
      notes: 'Registrado pela CP.',
    }
    persist((prev) => ({ ...prev, raidBosses: [entry, ...prev.raidBosses] }))
    setNewBossName('')
    setNewBossLocation('')
    pushToast(`Raid Boss ${trimmed} adicionado ao rastreador.`)
  }

  const selectSection = (next: string) => {
    if (next.startsWith('/')) {
      onNavigate(next)
      return
    }
    onNavigate(next === 'hub' ? '/companion' : `/companion/${next}`)
  }

  const navGroups: Array<{
    label: string
    items: Array<{ id: CompanionSection | string; label: string; badge?: string }>
  }> = [
    {
      label: 'Início',
      items: [{ id: 'hub', label: 'Player Hub' }],
    },
    {
      label: 'Meu Personagem',
      items: [
        { id: 'character', label: 'Visão Geral' },
        { id: 'equipment', label: 'Equipamentos' },
        { id: 'inventory', label: 'Inventário' },
        { id: 'skills', label: 'Skills' },
        { id: 'quests', label: 'Quests' },
        { id: 'goals', label: 'Objetivos', badge: String(state.goals.filter((g) => !g.done).length) },
      ],
    },
    {
      label: 'Minhas Ferramentas',
      items: [
        { id: 'craft', label: 'Smart Craft' },
        { id: 'farm', label: 'Smart Farm' },
        { id: 'session', label: 'Session Planner' },
        { id: '/workshop', label: 'Craft Canvas ↗' },
        { id: '/simulator', label: 'Simulador ↗' },
        { id: '/workspace', label: 'Workspace L2 ↗' },
      ],
    },
    {
      label: 'Minha CP',
      items: [
        { id: 'cp', label: 'Integrantes & Sinergia', badge: String(state.cpMembers.length) },
        { id: 'raids', label: 'Raid Bosses' },
      ],
    },
    ...(session.authenticated
      ? [
          {
            label: 'Meu Clan',
            items: [{ id: '/clan', label: 'Painel do Clan ↗' }],
          },
        ]
      : []),
    {
      label: 'Minha Conta',
      items: [{ id: 'account', label: 'Perfil & Preferências' }],
    },
  ]

  return (
    <div className="companion-shell" id="catalogo">
      <aside className="companion-sidebar" aria-label="Navegação da área do jogador">
        <div className="companion-char-switcher">
          <span className="eyebrow">PERSONAGEM ATIVO</span>
          <select
            aria-label="Trocar personagem ativo"
            value={activeChar.id}
            onChange={(e) => {
              persist((p) => ({ ...p, activeCharacterId: e.target.value }))
              pushToast('Personagem ativo alternado.', { tone: 'info' })
            }}
          >
            {state.characters.map((ch) => (
              <option key={ch.id} value={ch.id}>
                {ch.name} · {ch.className} (Nv.{ch.level})
              </option>
            ))}
          </select>
          <span className="sync-pill">{getSyncStateLabel(syncState)}</span>
        </div>

        <nav className="companion-nav-groups" aria-label="Seções do jogador">
          {navGroups.map((group) => (
            <div key={group.label} className="companion-nav-group">
              <span className="companion-group-label">{group.label}</span>
              {group.items.map((item) => {
                const isActive = section === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`companion-nav-btn ${isActive ? 'is-active' : ''}`}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => selectSection(item.id)}
                  >
                    <span>{item.label}</span>
                    {item.badge && Number(item.badge) > 0 && <span className="mini-tag">{item.badge}</span>}
                  </button>
                )
              })}
            </div>
          ))}
        </nav>
      </aside>

      <div className="companion-content">
        {section === 'hub' && (
          <PlayerHub
            session={session}
            state={state}
            activeChar={realActiveChar}
            craftState={craftState}
            onSelectSection={selectSection}
            onNavigate={onNavigate}
          />
        )}

        {section === 'character' && (
          <div className="companion-grid">
            <section className="l2-window-box">
              <div className="window-head-row">
                <div>
                  <span className="eyebrow">CHARACTER STATUS · MEU PERSONAGEM</span>
                  <h2>{activeChar.name} — {activeChar.className}</h2>
                </div>
                <span className="mini-tag drop">Nv. {activeChar.level}</span>
              </div>

              <div className="form-grid-2">
                <label className="kaos-field">
                  <span>Nome</span>
                  <input value={activeChar.name} onChange={(e) => updateActiveChar({ name: e.target.value })} />
                </label>
                <label className="kaos-field">
                  <span>Classe</span>
                  <input value={activeChar.className} onChange={(e) => updateActiveChar({ className: e.target.value })} />
                </label>
                <label className="kaos-field">
                  <span>Nível</span>
                  <input
                    type="number"
                    min={1}
                    max={80}
                    value={activeChar.level}
                    onChange={(e) => updateActiveChar({ level: Math.max(1, Math.min(80, Number(e.target.value) || 1)) })}
                  />
                </label>
                <label className="kaos-field">
                  <span>Subclass</span>
                  <input value={activeChar.subclass} placeholder="Ex.: Hawkeye 75" onChange={(e) => updateActiveChar({ subclass: e.target.value })} />
                </label>
                <label className="kaos-field">
                  <span>Horário de jogo</span>
                  <input value={activeChar.availability} onChange={(e) => updateActiveChar({ availability: e.target.value })} />
                </label>
                <label className="kaos-field">
                  <span>Noblesse</span>
                  <select
                    value={activeChar.noblesse ? 'sim' : 'nao'}
                    onChange={(e) => updateActiveChar({ noblesse: e.target.value === 'sim' })}
                  >
                    <option value="nao">Pendente</option>
                    <option value="sim">Concluído</option>
                  </select>
                </label>
              </div>

              <div className="inline-add-bar">
                <input placeholder="Novo personagem ou box…" value={newCharName} onChange={(e) => setNewCharName(e.target.value)} />
                <input placeholder="Classe" value={newCharClass} onChange={(e) => setNewCharClass(e.target.value)} />
                <button type="button" className="detail-action" onClick={addCharacter}>+ Adicionar Personagem</button>
              </div>
            </section>

            <section className="l2-window-box">
              <span className="eyebrow">PERFIL DO SERVIDOR ATUAL</span>
              <h3>{state.serverProfile.name}</h3>
              <div className="form-grid-2">
                <label className="kaos-field">
                  <span>Nome do Servidor</span>
                  <input
                    value={state.serverProfile.name}
                    onChange={(e) => persist((p) => ({ ...p, serverProfile: { ...p.serverProfile, name: e.target.value } }))}
                  />
                </label>
                <label className="kaos-field">
                  <span>Safe Enchant</span>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={state.serverProfile.safeEnchant}
                    onChange={(e) =>
                      persist((p) => ({ ...p, serverProfile: { ...p.serverProfile, safeEnchant: Number(e.target.value) || 3 } }))
                    }
                  />
                </label>
                <label className="kaos-field">
                  <span>XP Rate (×)</span>
                  <input
                    type="number"
                    min={1}
                    value={state.serverProfile.xpRate}
                    onChange={(e) => persist((p) => ({ ...p, serverProfile: { ...p.serverProfile, xpRate: Number(e.target.value) || 1 } }))}
                  />
                </label>
                <label className="kaos-field">
                  <span>Drop / Spoil Rate (×)</span>
                  <input
                    type="number"
                    min={1}
                    value={state.serverProfile.spoilRate}
                    onChange={(e) => {
                      const v = Number(e.target.value) || 1
                      persist((p) => ({ ...p, serverProfile: { ...p.serverProfile, dropRate: v, spoilRate: v } }))
                    }}
                  />
                </label>
              </div>
            </section>
          </div>
        )}

        {section === 'equipment' && (
          <section className="l2-window-box">
            <L2EquipmentSlots
              equipment={activeChar.equipment}
              onChangeEquipment={updateActiveEquip}
              onTogglePieceObtained={togglePieceObtained}
              onSendMissingToGoals={addMissingPiecesToGoals}
              onNavigate={onNavigate}
            />
          </section>
        )}

        {section === 'inventory' && (
          <section className="l2-window-box">
            <L2InventoryGrid
              craftState={craftState}
              onAdjustStock={adjustInventoryStock}
              onNavigate={onNavigate}
            />
          </section>
        )}

        {section === 'skills' && (
          <section className="l2-window-box">
            <div className="window-head-row">
              <div>
                <span className="eyebrow">SKILL WINDOW · {activeChar.className.toUpperCase()}</span>
                <h2>Habilidades Relacionadas ({classSkills.length})</h2>
              </div>
              <button type="button" className="detail-action ghost" onClick={() => onNavigate('/skills')}>
                Abrir Skill Atlas completo →
              </button>
            </div>
            {classSkills.length === 0 ? (
              <p className="window-note">Explore todas as 621 habilidades catalogadas no Skill Atlas.</p>
            ) : (
              <div className="hub-material-chips">
                {classSkills.map((sk) => (
                  <button key={sk.id} type="button" className="hub-mat-pill" onClick={() => onNavigate(`/skills/${sk.slug}`)}>
                    <span>{sk.name}</span>
                    <strong>{sk.skillType}</strong>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {section === 'quests' && (
          <section className="l2-window-box">
            <div className="window-head-row">
              <div>
                <span className="eyebrow">QUEST JOURNAL · PROGRESSO DO PERSONAGEM</span>
                <h2>Quests Prioritárias</h2>
              </div>
              <button type="button" className="detail-action ghost" onClick={() => onNavigate('/quests')}>
                Abrir Quest Atlas (265) →
              </button>
            </div>
            <div className="opportunity-list">
              {platformBundle.quests
                .filter((q) => activeChar.pendingQuestSlugs.includes(q.slug) || q.category === 'Subclass' || q.category === 'Noblesse')
                .slice(0, 6)
                .map((q) => (
                  <article key={q.id} className="opportunity-card">
                    <div className="opp-head">
                      <span className="hit-kind">{q.category}</span>
                      <strong>{q.nameEn}</strong>
                      <small>{q.minLevel ? `Nv.${q.minLevel}+` : 'Interlude C6'}</small>
                    </div>
                    <button type="button" className="link-chip" onClick={() => onNavigate(`/quests/${q.slug}`)}>
                      Abrir guia da quest →
                    </button>
                  </article>
                ))}
            </div>
          </section>
        )}

        {section === 'goals' && (
          <section className="l2-window-box">
            <span className="eyebrow">OBJETIVOS DO PERSONAGEM</span>
            <h2>Metas em Andamento ({state.goals.filter((g) => !g.done).length})</h2>
            <div className="inline-add-bar">
              <select aria-label="Tipo de objetivo" value={newGoalType} onChange={(e) => setNewGoalType(e.target.value as PersonalGoal['type'])}>
                <option value="set">Set / Equipamento</option>
                <option value="recipe">Recipe / Craft</option>
                <option value="quest">Quest</option>
                <option value="farm">Farm</option>
                <option value="raid">Raid Boss</option>
              </select>
              <input placeholder="Descreva seu próximo objetivo…" value={newGoalTitle} onChange={(e) => setNewGoalTitle(e.target.value)} />
              <button type="button" className="detail-action" onClick={addGoal}>+ Adicionar Objetivo</button>
            </div>
            <ul className="goal-checklist">
              {state.goals.map((g) => (
                <li key={g.id} className={g.done ? 'is-done' : ''}>
                  <label>
                    <input
                      type="checkbox"
                      checked={g.done}
                      onChange={() => {
                        persist((p) => ({ ...p, goals: p.goals.map((x) => (x.id === g.id ? { ...x, done: !x.done } : x)) }))
                        if (!g.done) {
                          const evt = emitConfirmedEvent({
                            type: 'goal_completed',
                            characterName: activeChar.name,
                            entityType: 'goal',
                            entityId: g.id,
                            title: `Objetivo concluído: ${g.title}`,
                            changeSummary: `Categoria ${g.type}.`,
                            route: '/companion/goals',
                            privacy: 'private',
                          })
                          setNotifStore(processEventIntoNotifications(evt))
                          pushToast(`Objetivo concluído: ${g.title}`)
                        }
                      }}
                    />
                    <span className="hit-kind">{g.type}</span>
                    <strong>{g.title}</strong>
                  </label>
                  <button
                    type="button"
                    className="link-chip"
                    onClick={() => persist((p) => ({ ...p, goals: p.goals.filter((x) => x.id !== g.id) }))}
                  >
                    Remover
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {section === 'craft' && (
          <div className="companion-grid">
            <section className="l2-window-box">
              <div className="window-head-row">
                <div>
                  <span className="eyebrow">SMART CRAFT · RESERVAS SEM DUPLA CONTABILIZAÇÃO</span>
                  <h2>Fila de Projetos de Crafting ({craftPlans.length})</h2>
                </div>
                <button type="button" className="detail-action ghost" onClick={() => onNavigate('/workshop')}>
                  Abrir Smart Craft Canvas →
                </button>
              </div>

              <div className="inline-add-bar">
                <select aria-label="Receita para projeto" value={newCraftKey} onChange={(e) => setNewCraftKey(e.target.value)}>
                  {atlasDatabase.recipes
                    .filter((r) => r.category === 'Materiais')
                    .map((r) => (
                      <option key={r.key} value={r.key}>[{r.grade}] {r.name}</option>
                    ))}
                </select>
                <input type="number" min={1} max={500} value={newCraftQty} onChange={(e) => setNewCraftQty(Math.max(1, Number(e.target.value) || 1))} style={{ maxWidth: 80 }} aria-label="Quantidade" />
                <select aria-label="Chance de craft" value={newCraftRate} onChange={(e) => setNewCraftRate(Number(e.target.value))}>
                  <option value={100}>100%</option>
                  <option value={70}>70%</option>
                  <option value={60}>60%</option>
                </select>
                <select aria-label="Escopo do craft" value={newCraftScope} onChange={(e) => setNewCraftScope(e.target.value as 'individual' | 'cp-shared')}>
                  <option value="individual">Individual</option>
                  <option value="cp-shared">CP Compartilhado</option>
                </select>
                <button
                  type="button"
                  className="detail-action"
                  onClick={() => {
                    const updated = createCraftProject(craftState, {
                      recipeKey: newCraftKey,
                      quantity: newCraftQty,
                      successRatePct: newCraftRate,
                      scope: newCraftScope,
                      ownerName: activeChar.name,
                    })
                    setCraftState(updated)
                    setNotifStore(loadNotificationStore())
                    pushToast(`Receita adicionada à fila de craft.`)
                  }}
                >
                  + Criar Projeto
                </button>
              </div>

              <div className="opportunity-list">
                {craftPlans.map((plan) => (
                  <article key={plan.project.id} className="opportunity-card">
                    <div className="opp-head">
                      <span className="hit-kind">{plan.project.scope === 'cp-shared' ? 'CP' : 'INDIVIDUAL'}</span>
                      <strong>{plan.project.targetName} ({plan.project.completedCount}/{plan.project.quantity})</strong>
                      <small>{plan.readinessPct}% pronto</small>
                    </div>
                    <p>{plan.costPerAttemptNote}</p>
                    <div className="sets-action-row">
                      <button
                        type="button"
                        className="pill is-active"
                        onClick={() => {
                          setCraftState(logCraftAttempt(craftState, plan.project.id, true, true))
                          setNotifStore(loadNotificationStore())
                          pushToast(`Sucesso registrado em ${plan.project.targetName}.`)
                        }}
                      >
                        ✓ Registrar Sucesso
                      </button>
                      <button
                        type="button"
                        className="pill"
                        onClick={() => {
                          setCraftState(logCraftAttempt(craftState, plan.project.id, false, true))
                          setNotifStore(loadNotificationStore())
                          pushToast(`Falha registrada em ${plan.project.targetName}.`, { tone: 'warning' })
                        }}
                      >
                        ✕ Registrar Falha
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <section className="l2-window-box">
              <span className="eyebrow">NECESSIDADES CONSOLIDADAS DA CP</span>
              <h3>Materiais Compartilhados ({cpCraftSummary.missingMaterials.length})</h3>
              {cpCraftSummary.missingMaterials.length === 0 ? (
                <p className="window-note">Nenhum material pendente nos projetos compartilhados da CP.</p>
              ) : (
                <table className="kaos-table">
                  <thead>
                    <tr><th>Material</th><th>Faltante</th><th>Projetos</th></tr>
                  </thead>
                  <tbody>
                    {cpCraftSummary.missingMaterials.map((row) => (
                      <tr key={row.name}>
                        <td><strong>{row.name}</strong></td>
                        <td>{row.totalMissing}</td>
                        <td>{row.projects.join(', ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        )}

        {section === 'farm' && (
          <SmartFarmVisual
            characterLevel={activeChar.level}
            characterName={activeChar.name}
            craftStateExternal={craftState}
            onCraftStateChange={(next) => {
              setCraftState(next)
              setNotifStore(loadNotificationStore())
            }}
            onNavigate={onNavigate}
          />
        )}

        {section === 'session' && (
          <section className="l2-window-box">
            <div className="window-head-row">
              <div>
                <span className="eyebrow">SESSION PLANNER · INTELIGÊNCIA DETERMINÍSTICA</span>
                <h2>Plano Determinístico para {sessionMinutes} minutos</h2>
              </div>
              <div className="filter-pills" role="group" aria-label="Duração da sessão">
                {[30, 60, 120, 180].map((m) => (
                  <button key={m} type="button" className={`pill ${sessionMinutes === m ? 'is-active' : ''}`} onClick={() => setSessionMinutes(m)}>
                    {m} min
                  </button>
                ))}
              </div>
            </div>
            <div className="opportunity-list">
              {sessionPlan.map((step) => (
                <article key={step.id} className="opportunity-card">
                  <div className="opp-head">
                    <span className="hit-kind">{step.category}</span>
                    <strong>{step.title}</strong>
                    <small>~{step.slotMinutes} min</small>
                  </div>
                  <p>{step.why}</p>
                  <button type="button" className="link-chip" onClick={() => onNavigate(step.route)}>
                    Abrir módulo →
                  </button>
                </article>
              ))}
            </div>
          </section>
        )}

        {section === 'cp' && (
          <div className="companion-grid">
            <section className="l2-window-box">
              <span className="eyebrow">PARTY WINDOW · {state.cpName}</span>
              <h3>Integrantes da Constant Party ({state.cpMembers.length})</h3>
              <div className="inline-add-bar">
                <input placeholder="Nome do integrante…" value={newMemberName} onChange={(e) => setNewMemberName(e.target.value)} />
                <input placeholder="Classe" value={newMemberClass} onChange={(e) => setNewMemberClass(e.target.value)} />
                <select aria-label="Função na CP" value={newMemberArchetype} onChange={(e) => setNewMemberArchetype(e.target.value as CpMember['archetype'])}>
                  <option value="Tank">Tank</option>
                  <option value="Healer">Healer</option>
                  <option value="Buffer">Buffer</option>
                  <option value="Mage">Mage</option>
                  <option value="Archer">Archer</option>
                  <option value="Melee">Melee</option>
                  <option value="Support">Support</option>
                </select>
                <button type="button" className="detail-action" onClick={addCpMember}>+ Adicionar</button>
              </div>
              <div className="opportunity-list">
                {state.cpMembers.map((m) => (
                  <article key={m.id} className="opportunity-card">
                    <div className="opp-head">
                      <span className="hit-kind">{m.archetype}</span>
                      <strong>{m.characterName} — {m.className} (Nv.{m.level})</strong>
                      <small>{m.availability}</small>
                    </div>
                    <p>Meta: {m.desiredSetSlug} · Excedentes: {m.voluntarySurplus.join(', ') || 'Nenhum'}</p>
                  </article>
                ))}
              </div>
            </section>

            <section className="l2-window-box">
              <span className="eyebrow">INTELIGÊNCIA COLETIVA</span>
              <h2>Oportunidades Cruzadas da CP ({cpAnalysis.opportunities.length})</h2>
              {cpAnalysis.composition.missingCoreRoles.length > 0 && (
                <div className="cp-gap-alert">
                  <strong>Lacunas de composição:</strong> {cpAnalysis.composition.missingCoreRoles.join(', ')}.
                </div>
              )}
              <div className="opportunity-list">
                {cpAnalysis.opportunities.map((opp) => (
                  <article key={opp.id} className="opportunity-card">
                    <div className="opp-head">
                      <span className="hit-kind">{opp.category}</span>
                      <strong>{opp.title}</strong>
                      <small>{opp.membersInvolved.length} beneficiado(s)</small>
                    </div>
                    <p>{opp.reason}</p>
                    {opp.route && (
                      <button type="button" className="link-chip" onClick={() => onNavigate(opp.route!)}>
                        Ver no Atlas →
                      </button>
                    )}
                  </article>
                ))}
              </div>
            </section>
          </div>
        )}

        {section === 'raids' && (
          <section className="l2-window-box">
            <span className="eyebrow">RAID BOSS TRACKER · INTERLUDE C6</span>
            <h2>Acompanhamento de Raid Bosses ({state.raidBosses.length})</h2>
            <div className="inline-add-bar">
              <input placeholder="Nome do Raid Boss…" value={newBossName} onChange={(e) => setNewBossName(e.target.value)} />
              <input type="number" min={20} max={85} value={newBossLevel} onChange={(e) => setNewBossLevel(Number(e.target.value) || 70)} style={{ maxWidth: 80 }} aria-label="Nível do Raid Boss" />
              <input placeholder="Localização (ex.: ToI 8F)" value={newBossLocation} onChange={(e) => setNewBossLocation(e.target.value)} />
              <button type="button" className="detail-action" onClick={addRaidBoss}>+ Adicionar Raid</button>
            </div>
            <div className="opportunity-list">
              {state.raidBosses.map((rb) => (
                <article key={rb.id} className="opportunity-card">
                  <div className="opp-head">
                    <span className="hit-kind">Nv.{rb.level}</span>
                    <strong>{rb.bossName}</strong>
                    <small>{rb.location} · {rb.respawnWindowHours}</small>
                  </div>
                  <p>{rb.notes}</p>
                  <div className="filter-pills">
                    {(['vivo', 'morto', 'janela', 'desconhecido'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        className={`pill ${rb.status === st ? 'is-active' : ''}`}
                        onClick={() => updateBossStatus(rb.id, st)}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {section === 'account' && (
          <div className="companion-grid">
            <section className="l2-window-box">
              <span className="eyebrow">MINHA CONTA · PREFERÊNCIAS</span>
              <h2>Perfil, Idioma e Segurança</h2>
              <div className="form-grid-2">
                <label className="kaos-field">
                  <span>Nome de Exibição</span>
                  <input
                    value={state.localProfileName}
                    onChange={(e) => persist((p) => ({ ...p, localProfileName: e.target.value }))}
                  />
                </label>
                <label className="kaos-field">
                  <span>Idioma da Interface</span>
                  <select aria-label="Idioma da conta" value={locale} onChange={(e) => setLocale(e.target.value as LocaleCode)}>
                    {SUPPORTED_LOCALES.map((loc) => (
                      <option key={loc.code} value={loc.code}>{loc.flag} {loc.nativeName}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="sets-action-row" style={{ marginTop: 12 }}>
                <button
                  type="button"
                  className="detail-action ghost"
                  onClick={() => {
                    exportCompanionBackup(state)
                    pushToast('Cópia dos seus dados pessoais exportada.', { tone: 'info' })
                  }}
                >
                  Baixar cópia pessoal dos meus dados
                </button>
              </div>
            </section>

            <section className="l2-window-box">
              <div className="window-head-row">
                <div>
                  <span className="eyebrow">NOTIFICAÇÕES PESSOAIS</span>
                  <h3>Preferências e Categorias</h3>
                </div>
                <button
                  type="button"
                  className="pill"
                  onClick={() => {
                    setNotifStore(markAllNotificationsRead())
                    pushToast('Notificações marcadas como lidas.', { tone: 'info' })
                  }}
                >
                  Ler todas
                </button>
              </div>
              <label className="kaos-field">
                <span>Agrupamento e Frequência</span>
                <select
                  aria-label="Frequência pessoal de notificações"
                  value={notifStore.preferences?.frequency ?? 'grouped'}
                  onChange={(e) => {
                    setNotifStore(
                      updateNotificationPreferences({
                        frequency: e.target.value as 'instant' | 'grouped' | 'important-only',
                      }),
                    )
                    pushToast('Preferências de notificação salvas.')
                  }}
                >
                  <option value="grouped">Agrupamento inteligente (evita excesso de alertas)</option>
                  <option value="instant">Instantâneas</option>
                  <option value="important-only">Somente alertas importantes</option>
                </select>
              </label>

              <div className="filter-pills" style={{ marginTop: 8 }}>
                {NOTIFICATION_CATEGORIES.map((cat) => {
                  const muted = (notifStore.preferences?.mutedCategories ?? []).includes(cat.id)
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      className={`pill ${muted ? 'tone-spoil is-active' : ''}`}
                      onClick={() => setNotifStore(toggleMuteNotificationCategory(cat.id))}
                    >
                      {muted ? `🔇 ${cat.label}` : cat.label}
                    </button>
                  )
                })}
              </div>

              {notifStore.inbox.filter((n) => !n.archived).slice(0, 4).map((n) => (
                <article key={n.id} className="opportunity-card" style={{ marginTop: 8 }}>
                  <div className="opp-head">
                    <span className="hit-kind">{n.category}</span>
                    <strong>{n.title}</strong>
                  </div>
                  <p>{n.message}</p>
                  <button type="button" className="link-chip" onClick={() => setNotifStore(archiveNotification(n.id))}>
                    Arquivar
                  </button>
                </article>
              ))}
            </section>
          </div>
        )}
      </div>
    </div>
  )
}
