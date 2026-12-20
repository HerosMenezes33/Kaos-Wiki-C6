import { useCallback, useEffect, useMemo, useState } from 'react'
import { GradeBadge } from '../../components/visual/KaosVisualKit'
import type { GoogleUserProfile } from '../../lib/googleAuth'
import { useI18n } from '../../lib/i18nContext'
import {
  acceptServerClanInvite,
  clearLocalDrafts,
  createPlayerCharacter,
  createPlayerCraftProject,
  createPlayerGoal,
  createServerClan,
  createServerClanCp,
  createServerClanInvite,
  deletePlayerCharacter,
  deletePlayerCraftProject,
  deletePlayerGoal,
  deletePlayerQuest,
  detectLocalDrafts,
  fetchPlayerHubState,
  markAllServerNotificationsRead,
  migrateLocalDraftsToServer,
  PLAYER_HUB_EVENT,
  removeServerClanMember,
  setActivePlayerCharacter,
  updatePlayerCharacter,
  updatePlayerCraftProject,
  updatePlayerGoal,
  updateServerClanMember,
  upsertPlayerInventory,
  upsertPlayerQuest,
  type LocalDraftSummary,
  type PlayerHubServerState,
  type ServerCharacter,
  type ServerGoal,
} from '../../lib/playerHubClient'
import { calculateCraftPlan, type SmartCraftState } from '../../lib/smartCraftEngine'
import { buildSmartFarmRecommendations } from '../../lib/smartFarmEngine'
import { atlasDatabase, platformBundle } from '../../services/platformData'
import { allArmorSets } from '../../services/setsData'
import './player-hub-v2.css'

export type PlayerHubTab = 'overview' | 'character' | 'inventory' | 'craft' | 'quests' | 'goals' | 'members'

interface PlayerHubV2Props {
  user: GoogleUserProfile | null
  initialTab?: string
  onRequestAuth: (reason: string) => void
  onNavigate: (to: string) => void
}

const C6_CLASSES = [
  'Adventurer', 'Arcana Lord', 'Archmage', 'Bishop', 'Cardinal', 'Dreadnought', 'Duelist',
  'Elemental Master', 'Eva Saint', 'Eva Templar', 'Fortune Seeker', 'Ghost Hunter', 'Ghost Sentinel',
  'Grand Khavatari', 'Hell Knight', 'Hierophant', 'Maestro', 'Moonlight Sentinel', 'Mystic Muse',
  'Phoenix Knight', 'Sagittarius', 'Shillien Saint', 'Shillien Templar', 'Soultaker', 'Spectral Dancer',
  'Spectral Master', 'Storm Screamer', 'Sword Muse', 'Titan', 'Wind Rider', 'Dominator', 'Doomcryer',
  'Warsmith', 'Bounty Hunter', 'Prophet', 'Bladedancer', 'Swordsinger', 'Overlord', 'Warcryer',
  'Spellsinger', 'Spellhowler', 'Sorcerer', 'Necromancer', 'Hawkeye', 'Silver Ranger', 'Phantom Ranger',
  'Destroyer', 'Tyrant', 'Gladiator', 'Warlord', 'Paladin', 'Dark Avenger', 'Treasure Hunter',
]

const COPY = {
  pt: {
    guestEyebrow: 'PLAYER HUB 2.0 · ÁREA AUTENTICADA PERSISTENTE',
    guestTitle: 'Gerencie personagens, equipamentos, craft, farm e clã no Neon',
    guestDesc: 'Toda a enciclopédia continua 100% aberta para visitantes. Entre com Discord ou Google para salvar seus personagens, inventário, projetos de craft, quests e Constant Parties em qualquer navegador.',
    guestCta: 'Entrar com Discord ou Google',
    tabs: { overview: 'Visão Geral', character: 'Personagens & Equip.', inventory: 'Inventário', craft: 'Craft & Farm', quests: 'Quests & Skills', goals: 'Objetivos', members: 'Membros (Clã & CP)' },
    onboardingTitle: 'Cadastre seu primeiro personagem Interlude C6',
    onboardingDesc: 'Nenhum dado fictício é pré-carregado. Crie seu personagem principal para habilitar planejamento de sets, skills, quests e recomendações de farm.',
    noChar: 'Nenhum personagem cadastrado',
    synced: 'Persistido no servidor',
    loading: 'Carregando dados confirmados do servidor…',
  },
  en: {
    guestEyebrow: 'PLAYER HUB 2.0 · PERSISTENT AUTHENTICATED WORKSPACE',
    guestTitle: 'Manage characters, gear, crafting, farming & clans on Neon',
    guestDesc: 'The encyclopedia stays 100% open to guests. Sign in with Discord or Google to sync your characters, inventory, craft projects, quests and Constant Parties across browsers.',
    guestCta: 'Sign in with Discord or Google',
    tabs: { overview: 'Overview', character: 'Characters & Gear', inventory: 'Inventory', craft: 'Craft & Farm', quests: 'Quests & Skills', goals: 'Goals', members: 'Members (Clan & CP)' },
    onboardingTitle: 'Create your first Interlude C6 character',
    onboardingDesc: 'No mock data is preloaded. Register your main character to track armor sets, skills, quests and real farm targets.',
    noChar: 'No character yet',
    synced: 'Persisted on server',
    loading: 'Loading confirmed server state…',
  },
  ru: {
    guestEyebrow: 'PLAYER HUB 2.0 · ПЕРСИСТЕНТНЫЙ КАБИНЕТ ИГРОКА',
    guestTitle: 'Управляйте персонажами, экипировкой, крафтом и кланом в Neon',
    guestDesc: 'База знаний открыта для всех гостей. Войдите через Discord или Google, чтобы сохранять персонажей, инвентарь, крафт, квесты и CP в облаке.',
    guestCta: 'Войти через Discord или Google',
    tabs: { overview: 'Обзор', character: 'Персонажи и Экип.', inventory: 'Инвентарь', craft: 'Крафт и Фарм', quests: 'Квесты и Скилы', goals: 'Цели', members: 'Участники (Клан / CP)' },
    onboardingTitle: 'Создайте первого персонажа Interlude C6',
    onboardingDesc: 'Фиктивные данные не загружаются. Создайте персонажа для отслеживания сетов, умений, квестов и фарма.',
    noChar: 'Персонаж не создан',
    synced: 'Сохранено на сервере',
    loading: 'Загрузка данных с сервера…',
  },
  es: {
    guestEyebrow: 'PLAYER HUB 2.0 · ÁREA AUTENTICADA PERSISTENTE',
    guestTitle: 'Gestiona personajes, equipo, craft, farm y clanes en Neon',
    guestDesc: 'La enciclopedia sigue 100% abierta para visitantes. Inicia sesión con Discord o Google para guardar tus personajes, inventario, craft, quests y CPs en cualquier navegador.',
    guestCta: 'Entrar con Discord o Google',
    tabs: { overview: 'Resumen', character: 'Personajes y Equipo', inventory: 'Inventario', craft: 'Craft y Farm', quests: 'Quests y Skills', goals: 'Objetivos', members: 'Miembros (Clan y CP)' },
    onboardingTitle: 'Registra tu primer personaje Interlude C6',
    onboardingDesc: 'Sin datos ficticios. Crea tu personaje principal para planificar sets, skills, quests y recomendaciones de farm.',
    noChar: 'Sin personaje registrado',
    synced: 'Guardado en el servidor',
    loading: 'Cargando datos confirmados del servidor…',
  },
}

function resolveTab(slug?: string): PlayerHubTab {
  if (slug === 'cp' || slug === 'members' || slug === 'clan') return 'members'
  if (slug === 'character' || slug === 'equipment') return 'character'
  if (slug === 'inventory') return 'inventory'
  if (slug === 'craft' || slug === 'farm') return 'craft'
  if (slug === 'quests' || slug === 'skills') return 'quests'
  if (slug === 'goals') return 'goals'
  return 'overview'
}

export function PlayerHubV2({ user, initialTab, onRequestAuth, onNavigate }: PlayerHubV2Props) {
  const { locale } = useI18n()
  const lang = locale.startsWith('en') ? 'en' : locale.startsWith('ru') ? 'ru' : locale.startsWith('es') ? 'es' : 'pt'
  const copy = COPY[lang]

  const [tab, setTab] = useState<PlayerHubTab>(() => resolveTab(initialTab))
  const [hub, setHub] = useState<PlayerHubServerState | null>(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean } | null>(null)
  const [localDraft, setLocalDraft] = useState<LocalDraftSummary>(() => detectLocalDrafts())

  // Form states
  const [newCharName, setNewCharName] = useState('')
  const [newCharClass, setNewCharClass] = useState('Sagittarius')
  const [newCharLevel, setNewCharLevel] = useState(40)
  const [newCharRole, setNewCharRole] = useState<'main' | 'box'>('main')
  const [newCharSubclass, setNewCharSubclass] = useState('')
  const [newCharNoblesse, setNewCharNoblesse] = useState(false)

  const [invName, setInvName] = useState('')
  const [invQty, setInvQty] = useState(10)

  const [craftRecipeKey, setCraftRecipeKey] = useState(atlasDatabase.recipes[0]?.key || 'cokes')
  const [craftQty, setCraftQty] = useState(10)
  const [craftRate, setCraftRate] = useState(100)
  const [craftScope, setCraftScope] = useState<'individual' | 'cp-shared'>('individual')

  const [questPickSlug, setQuestPickSlug] = useState(platformBundle.quests[0]?.slug || '')

  const [goalTitle, setGoalTitle] = useState('')
  const [goalType, setGoalType] = useState<ServerGoal['type']>('set')
  const [goalPriority, setGoalPriority] = useState<'alta' | 'media' | 'baixa'>('alta')

  const [clanName, setClanName] = useState('')
  const [clanTag, setClanTag] = useState('')
  const [clanServer, setClanServer] = useState('')
  const [cpNameInput, setCpNameInput] = useState('')
  const [cpScheduleInput, setCpScheduleInput] = useState('20h–23h BRT')
  const [inviteCodeInput, setInviteCodeInput] = useState('')
  const [generatedInvite, setGeneratedInvite] = useState('')

  useEffect(() => {
    setTab(resolveTab(initialTab))
  }, [initialTab])

  const loadHub = useCallback(async () => {
    if (!user) {
      setHub(null)
      return
    }
    setLoading(true)
    try {
      const data = await fetchPlayerHubState()
      setHub(data)
      setLocalDraft(detectLocalDrafts())
    } catch (err) {
      setFeedback({ text: err instanceof Error ? err.message : 'Erro ao carregar dados do servidor.', error: true })
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    void loadHub()
  }, [loadHub])

  useEffect(() => {
    const onUpdated = (e: Event) => {
      const detail = (e as CustomEvent<PlayerHubServerState>).detail
      if (detail?.ok) setHub(detail)
    }
    window.addEventListener(PLAYER_HUB_EVENT, onUpdated)
    return () => window.removeEventListener(PLAYER_HUB_EVENT, onUpdated)
  }, [])

  const runServerMutation = async (fn: () => Promise<{ state?: PlayerHubServerState }>, successMsg: string) => {
    setBusy(true)
    setFeedback(null)
    try {
      const res = await fn()
      if (res.state) setHub(res.state)
      setFeedback({ text: successMsg })
    } catch (err) {
      setFeedback({ text: err instanceof Error ? err.message : 'Erro ao persistir no servidor.', error: true })
    } finally {
      setBusy(false)
    }
  }

  const activeChar: ServerCharacter | null = useMemo(() => {
    if (!hub || hub.characters.length === 0) return null
    return hub.characters.find((c) => c.id === hub.profile.activeCharacterId) ?? hub.characters[0] ?? null
  }, [hub])

  const smartCraftAdapter: SmartCraftState = useMemo(
    () => ({
      schemaVersion: 1,
      cpStockMode: 'hibrido',
      inventory: hub?.inventory ?? {},
      projects: (hub?.craftProjects ?? []).map((p) => ({
        id: p.id,
        recipeKey: p.recipeKey,
        targetName: p.targetName,
        grade: p.grade,
        quantity: p.quantity,
        yieldPerCraft: p.yieldPerCraft,
        successRatePct: p.successRatePct,
        scope: p.scope,
        ownerName: p.ownerName,
        reservedMaterials: p.reservedMaterials,
        completedCount: p.completedCount,
        attempts: p.attempts,
        status: p.status,
      })),
    }),
    [hub],
  )

  const craftPlans = useMemo(
    () => smartCraftAdapter.projects.filter((p) => p.status === 'ativo').map((p) => calculateCraftPlan(p, smartCraftAdapter)),
    [smartCraftAdapter],
  )

  const missingMaterials = useMemo(() => {
    const agg = new Map<string, number>()
    for (const plan of craftPlans) {
      for (const m of plan.materials) {
        if (m.missing > 0) agg.set(m.name, (agg.get(m.name) ?? 0) + m.missing)
      }
    }
    return [...agg.entries()].map(([name, missing]) => ({ name, missing })).sort((a, b) => b.missing - a.missing)
  }, [craftPlans])

  const farmRecommendations = useMemo(() => {
    if (!activeChar || missingMaterials.length === 0) return []
    return buildSmartFarmRecommendations(smartCraftAdapter, activeChar.level, { includeCpShared: true }).slice(0, 6)
  }, [smartCraftAdapter, activeChar, missingMaterials.length])

  const knownMaterials = useMemo(() => {
    const set = new Set<string>()
    for (const r of atlasDatabase.recipes) {
      set.add(r.name)
    }
    for (const m of Object.values(atlasDatabase.monsters)) {
      for (const d of m.drop || []) set.add(d.item)
      for (const s of m.spoil || []) set.add(s.item)
    }
    return [...set].sort()
  }, [])

  const charSkills = useMemo(() => {
    if (!activeChar) return []
    const cls = activeChar.className.toLowerCase()
    return platformBundle.skills.filter((s) => s.classNames.some((c) => c.toLowerCase().includes(cls))).slice(0, 24)
  }, [activeChar])

  const currentSet = useMemo(
    () => (activeChar?.equipment.currentSetSlug ? allArmorSets.find((s) => s.slug === activeChar.equipment.currentSetSlug) : null),
    [activeChar],
  )
  const desiredSet = useMemo(
    () => (activeChar?.equipment.desiredSetSlug ? allArmorSets.find((s) => s.slug === activeChar.equipment.desiredSetSlug) : null),
    [activeChar],
  )

  if (!user) {
    return (
      <div className="ph2-shell" id="catalogo">
        <section className="ph2-card" style={{ maxWidth: 680, margin: '24px auto', textAlign: 'center', padding: 28 }}>
          <span className="ph2-eyebrow">{copy.guestEyebrow}</span>
          <h1 style={{ margin: '6px 0' }}>{copy.guestTitle}</h1>
          <p className="muted" style={{ margin: '0 auto 14px', maxWidth: 560 }}>{copy.guestDesc}</p>
          <div className="ph2-btn-row" style={{ justifyContent: 'center' }}>
            <button type="button" className="detail-action" onClick={() => onRequestAuth('acessar o Player Hub 2.0')}>
              {copy.guestCta}
            </button>
            <button type="button" className="detail-action secondary" onClick={() => onNavigate('/encyclopedia')}>
              Explorar Enciclopédia C6
            </button>
          </div>
        </section>
      </div>
    )
  }

  const showMigrationBanner = Boolean(hub && !hub.profile.localMigratedAt && localDraft.hasData)

  const handleCreateCharacter = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newCharName.trim()) return
    await runServerMutation(
      () =>
        createPlayerCharacter({
          name: newCharName.trim(),
          roleType: newCharRole,
          className: newCharClass,
          level: newCharLevel,
          subclass: newCharSubclass.trim(),
          noblesse: newCharNoblesse,
        }),
      `Personagem "${newCharName.trim()}" salvo permanentemente no servidor.`,
    )
    setNewCharName('')
    setNewCharSubclass('')
  }

  const handleAddInventory = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!invName.trim()) return
    await runServerMutation(
      () => upsertPlayerInventory({ itemName: invName.trim(), quantity: invQty, mode: 'delta' }),
      `+${invQty} ${invName.trim()} confirmado no inventário do servidor.`,
    )
    setInvName('')
  }

  const handleAddCraftProject = async (e: React.FormEvent) => {
    e.preventDefault()
    const rec = atlasDatabase.recipes.find((r) => r.key === craftRecipeKey)
    if (!rec) return
    await runServerMutation(
      () =>
        createPlayerCraftProject({
          characterId: activeChar?.id || '',
          recipeKey: rec.key,
          targetName: rec.name,
          grade: rec.grade,
          quantity: craftQty,
          yieldPerCraft: 1,
          successRatePct: craftRate,
          scope: craftScope,
          ownerName: activeChar?.name || user.publicNickname,
        }),
      `Projeto de craft "${rec.name} ×${craftQty}" salvo no servidor.`,
    )
  }

  const handleAddGoal = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!goalTitle.trim()) return
    await runServerMutation(
      () =>
        createPlayerGoal({
          characterId: activeChar?.id || '',
          type: goalType,
          title: goalTitle.trim(),
          priority: goalPriority,
        }),
      `Objetivo "${goalTitle.trim()}" persistido no servidor.`,
    )
    setGoalTitle('')
  }

  return (
    <div className="ph2-shell" id="catalogo" data-player-hub="v2">
      {/* Compact Retro Topbar (replaces oversized hero banner) */}
      <header className="ph2-topbar">
        <div className="ph2-identity">
          <div className="ph2-avatar" aria-hidden="true">
            {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : (activeChar?.name || user.publicNickname).slice(0, 2).toUpperCase()}
          </div>
          <div className="ph2-identity-meta">
            <h1>
              {activeChar ? `${activeChar.name} · ${activeChar.className} (Nv.${activeChar.level})` : `Player Hub · ${user.publicNickname}`}
            </h1>
            <div className="ph2-badges">
              <span className="ph2-badge is-sync">
                ● {copy.synced} ({hub?.storage === 'neon-postgres' ? 'Neon PostgreSQL' : hub?.storage || '…'})
              </span>
              {activeChar?.noblesse && <span className="ph2-badge">★ Noblesse</span>}
              {activeChar?.subclass && <span className="ph2-badge">Sub: {activeChar.subclass}</span>}
              {hub && hub.clans.length > 0 && (
                <span className="ph2-badge">
                  [{hub.clans[0].tag}] {hub.clans[0].name} · {hub.clans[0].myRole}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="ph2-topbar-controls">
          {hub && hub.characters.length > 0 && (
            <select
              aria-label="Selecionar personagem ativo"
              className="ph2-select"
              value={activeChar?.id || ''}
              disabled={busy}
              onChange={(e) =>
                void runServerMutation(
                  () => setActivePlayerCharacter(e.target.value),
                  'Personagem ativo atualizado no servidor.',
                )
              }
            >
              {hub.characters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.className} (Nv.{c.level}) [{c.roleType.toUpperCase()}]
                </option>
              ))}
            </select>
          )}
          <button type="button" className="detail-action secondary" onClick={() => onNavigate('/workshop')}>
            Craft Workshop
          </button>
          <button type="button" className="detail-action secondary" onClick={() => onNavigate('/workspace')}>
            Workspace
          </button>
        </div>
      </header>

      {/* Voluntary Local Migration Banner (NEVER auto-migrates) */}
      {showMigrationBanner && (
        <aside className="ph2-banner-migrate" role="region" aria-label="Migração voluntária de dados locais">
          <div>
            <strong>Rascunho local detectado neste navegador:</strong>{' '}
            {localDraft.charactersCount} personagem(ns), {localDraft.inventoryCount} item(ns) no inventário, {localDraft.craftProjectsCount} projeto(s) de craft e {localDraft.goalsCount} objetivo(s). Deseja importar voluntariamente para sua conta <strong>{user.publicNickname}</strong>?
          </div>
          <div className="ph2-btn-row">
            <button
              type="button"
              className="detail-action"
              disabled={busy}
              onClick={() =>
                void runServerMutation(async () => {
                  const res = await migrateLocalDraftsToServer(localDraft)
                  clearLocalDrafts()
                  setLocalDraft(detectLocalDrafts())
                  return res
                }, 'Dados locais migrados com sucesso e confirmados no servidor.')
              }
            >
              Importar para minha conta
            </button>
            <button
              type="button"
              className="detail-action secondary"
              onClick={() => {
                clearLocalDrafts()
                setLocalDraft(detectLocalDrafts())
              }}
            >
              Descartar rascunho local
            </button>
          </div>
        </aside>
      )}

      {/* Navigation Tabs */}
      <nav className="ph2-tabs" aria-label="Seções do Player Hub 2.0">
        {(['overview', 'character', 'inventory', 'craft', 'quests', 'goals', 'members'] as PlayerHubTab[]).map((tKey) => (
          <button
            key={tKey}
            type="button"
            className={`ph2-tab ${tab === tKey ? 'is-active' : ''}`}
            onClick={() => {
              setTab(tKey)
              const target = tKey === 'overview' ? '/companion' : tKey === 'members' ? '/companion/cp' : `/companion/${tKey}`
              window.history.replaceState({}, '', target)
            }}
          >
            {copy.tabs[tKey]}
            {tKey === 'members' && hub && hub.clans.length > 0 ? ` (${hub.clans[0].members.length})` : ''}
            {tKey === 'goals' && hub ? ` (${hub.goals.filter((g) => !g.done).length})` : ''}
          </button>
        ))}
      </nav>

      {/* Real Server Confirmation / Error Feedback */}
      {feedback && (
        <div role="status" className={`ph2-status-bar ${feedback.error ? 'is-error' : ''}`}>
          {feedback.text}
        </div>
      )}

      {loading && !hub ? (
        <section className="ph2-card"><p className="muted">{copy.loading}</p></section>
      ) : null}

      {/* === TAB 1: OVERVIEW === */}
      {hub && tab === 'overview' && (
        <>
          {!activeChar && (
            <section className="ph2-card">
              <div className="ph2-card-head">
                <div>
                  <span className="ph2-eyebrow">PRIMEIRO ACESSO</span>
                  <h2>{copy.onboardingTitle}</h2>
                </div>
              </div>
              <p className="muted" style={{ margin: 0 }}>{copy.onboardingDesc}</p>
              <form onSubmit={(e) => void handleCreateCharacter(e)}>
                <div className="ph2-form-row">
                  <label className="ph2-field">
                    Nome do Personagem
                    <input value={newCharName} onChange={(e) => setNewCharName(e.target.value)} maxLength={40} placeholder="Ex.: KaosArcher" required />
                  </label>
                  <label className="ph2-field">
                    Classe Interlude C6
                    <select value={newCharClass} onChange={(e) => setNewCharClass(e.target.value)}>
                      {C6_CLASSES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </label>
                  <label className="ph2-field">
                    Nível (1–80)
                    <input type="number" min={1} max={80} value={newCharLevel} onChange={(e) => setNewCharLevel(Number(e.target.value))} />
                  </label>
                  <label className="ph2-field">
                    Tipo
                    <select value={newCharRole} onChange={(e) => setNewCharRole(e.target.value as 'main' | 'box')}>
                      <option value="main">Main</option>
                      <option value="box">Box / Alt</option>
                    </select>
                  </label>
                </div>
                <div className="ph2-btn-row" style={{ marginTop: 12 }}>
                  <button type="submit" className="detail-action" disabled={busy}>
                    {busy ? 'Salvando no servidor…' : 'Criar Primeiro Personagem'}
                  </button>
                </div>
              </form>
            </section>
          )}

          <div className="ph2-grid">
            {/* Equipment Summary */}
            <article className="ph2-card">
              <div className="ph2-card-head">
                <div>
                  <span className="ph2-eyebrow">EQUIPAMENTOS C6</span>
                  <h3>Atual vs Desejado</h3>
                </div>
                <button type="button" className="link-chip" onClick={() => setTab('character')}>Editar →</button>
              </div>
              {activeChar && (currentSet || desiredSet || activeChar.equipment.currentWeapon || activeChar.equipment.desiredWeapon) ? (
                <ul className="ph2-list">
                  <li className="ph2-list-item">
                    <div className="ph2-item-main">
                      {currentSet && <GradeBadge grade={currentSet.grade} compact />}
                      <div>
                        <strong>Atual: {currentSet ? `${currentSet.nameEn} +${activeChar.equipment.currentEnchant}` : 'Set não definido'}</strong>
                        <div className="muted" style={{ fontSize: 12 }}>Arma: {activeChar.equipment.currentWeapon || 'Não definida'}</div>
                      </div>
                    </div>
                  </li>
                  <li className="ph2-list-item">
                    <div className="ph2-item-main">
                      {desiredSet && <GradeBadge grade={desiredSet.grade} compact />}
                      <div>
                        <strong>Meta: {desiredSet ? `${desiredSet.nameEn} +${activeChar.equipment.desiredEnchant}` : 'Meta não definida'}</strong>
                        <div className="muted" style={{ fontSize: 12 }}>Arma meta: {activeChar.equipment.desiredWeapon || 'Não definida'}</div>
                      </div>
                    </div>
                  </li>
                </ul>
              ) : (
                <div className="ph2-empty">
                  <span>Nenhum equipamento configurado para o personagem ativo.</span>
                  <div className="ph2-btn-row">
                    <button type="button" className="link-chip" onClick={() => setTab('character')}>Configurar Equipamentos</button>
                    <button type="button" className="link-chip" onClick={() => onNavigate('/sets')}>Explorar Sets C6</button>
                    <button type="button" className="link-chip" onClick={() => onNavigate('/simulator')}>Simulador</button>
                  </div>
                </div>
              )}
            </article>

            {/* Active Craft Projects */}
            <article className="ph2-card">
              <div className="ph2-card-head">
                <div>
                  <span className="ph2-eyebrow">PROJETOS DE CRAFT</span>
                  <h3>Ativos ({craftPlans.length})</h3>
                </div>
                <button type="button" className="link-chip" onClick={() => setTab('craft')}>Gerenciar →</button>
              </div>
              {craftPlans.length === 0 ? (
                <div className="ph2-empty">
                  <span>Nenhum projeto de craft ativo. Adicione uma recipe para calcular materiais faltantes reais.</span>
                  <div className="ph2-btn-row">
                    <button type="button" className="link-chip" onClick={() => setTab('craft')}>+ Novo Projeto</button>
                    <button type="button" className="link-chip" onClick={() => onNavigate('/workshop')}>Craft Workshop</button>
                  </div>
                </div>
              ) : (
                <ul className="ph2-list">
                  {craftPlans.slice(0, 4).map((p) => (
                    <li key={p.project.id} className="ph2-list-item" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <GradeBadge grade={p.project.grade} compact />
                          <strong>{p.project.targetName} ×{p.project.quantity}</strong>
                        </span>
                        <span className="ph2-badge">{p.readinessPct}% pronto</span>
                      </div>
                      <div className="ph2-progress-bar"><span style={{ width: `${p.readinessPct}%` }} /></div>
                    </li>
                  ))}
                </ul>
              )}
            </article>

            {/* Missing Materials */}
            <article className="ph2-card">
              <div className="ph2-card-head">
                <div>
                  <span className="ph2-eyebrow">MATERIAIS FALTANTES</span>
                  <h3>Balanço com Inventário ({hub.inventoryItems.length} itens)</h3>
                </div>
                <button type="button" className="link-chip" onClick={() => setTab('inventory')}>Inventário →</button>
              </div>
              {craftPlans.length === 0 ? (
                <div className="ph2-empty">Sem projetos de craft ativos para calcular pendências de materiais.</div>
              ) : missingMaterials.length === 0 ? (
                <div className="ph2-empty">Seu estoque atual cobre 100% dos materiais necessários nos projetos ativos.</div>
              ) : (
                <ul className="ph2-list">
                  {missingMaterials.slice(0, 6).map((m) => (
                    <li key={m.name} className="ph2-list-item">
                      <span>{m.name}</span>
                      <strong style={{ color: '#f2a65a' }}>−{m.missing}</strong>
                    </li>
                  ))}
                </ul>
              )}
            </article>

            {/* Smart Farm Recommendations (ONLY when real missing materials exist) */}
            <article className="ph2-card">
              <div className="ph2-card-head">
                <div>
                  <span className="ph2-eyebrow">SMART FARM C6</span>
                  <h3>Alvos Recomendados</h3>
                </div>
                <button type="button" className="link-chip" onClick={() => setTab('craft')}>Ver Todos →</button>
              </div>
              {farmRecommendations.length === 0 ? (
                <div className="ph2-empty">
                  <span>Nenhuma recomendação calculada ainda — cadastre um personagem e adicione projetos de craft com materiais faltantes para receber alvos verificados.</span>
                  <button type="button" className="link-chip" style={{ alignSelf: 'flex-start' }} onClick={() => onNavigate('/farm')}>Abrir Smart Farm</button>
                </div>
              ) : (
                <ul className="ph2-list">
                  {farmRecommendations.slice(0, 4).map((spot) => (
                    <li key={spot.monsterId} className="ph2-list-item">
                      <div className="ph2-item-main">
                        <img src={spot.monsterImage} alt="" className="ph2-l2-icon" loading="lazy" />
                        <div>
                          <strong>{spot.monsterName} (Nv.{spot.monsterLevel})</strong>
                          <div className="muted" style={{ fontSize: 11.5 }}>{spot.matchedNeeds.slice(0, 2).map((n) => `${n.materialName} (${n.method} ${n.verifiedChance})`).join(' · ')}</div>
                        </div>
                      </div>
                      <button type="button" className="link-chip" onClick={() => onNavigate(spot.mapRoute)}>Mapa</button>
                    </li>
                  ))}
                </ul>
              )}
            </article>

            {/* Goals */}
            <article className="ph2-card">
              <div className="ph2-card-head">
                <div>
                  <span className="ph2-eyebrow">OBJETIVOS</span>
                  <h3>Pendentes ({hub.goals.filter((g) => !g.done).length})</h3>
                </div>
                <button type="button" className="link-chip" onClick={() => setTab('goals')}>Objetivos →</button>
              </div>
              {hub.goals.filter((g) => !g.done).length === 0 ? (
                <div className="ph2-empty">Nenhum objetivo pendente. Crie metas na aba Objetivos ou diretamente pela Enciclopédia.</div>
              ) : (
                <ul className="ph2-list">
                  {hub.goals.filter((g) => !g.done).slice(0, 4).map((g) => (
                    <li key={g.id} className="ph2-list-item">
                      <span className="ph2-badge">{g.type}</span>
                      <strong style={{ flex: 1 }}>{g.title}</strong>
                      <button
                        type="button"
                        className="link-chip"
                        disabled={busy}
                        onClick={() => void runServerMutation(() => updatePlayerGoal(g.id, { done: true }), `Objetivo "${g.title}" concluído.`)}
                      >
                        Concluir
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </article>

            {/* Server Notifications */}
            <article className="ph2-card">
              <div className="ph2-card-head">
                <div>
                  <span className="ph2-eyebrow">ATIVIDADE &amp; NOTIFICAÇÕES</span>
                  <h3>Não lidas ({hub.notifications.filter((n) => !n.read).length})</h3>
                </div>
                {hub.notifications.some((n) => !n.read) && (
                  <button
                    type="button"
                    className="link-chip"
                    disabled={busy}
                    onClick={() => void runServerMutation(() => markAllServerNotificationsRead(), 'Notificações marcadas como lidas.')}
                  >
                    Marcar lidas
                  </button>
                )}
              </div>
              {hub.notifications.length === 0 ? (
                <div className="ph2-empty">Nenhuma notificação registrada na sua conta ainda.</div>
              ) : (
                <ul className="ph2-list">
                  {hub.notifications.slice(0, 4).map((n) => (
                    <li key={n.id} className="ph2-list-item" style={{ opacity: n.read ? 0.65 : 1 }}>
                      <div className="ph2-item-main">
                        <span className="ph2-badge">{n.category}</span>
                        <div>
                          <strong>{n.title}</strong>
                          {n.message && <div className="muted" style={{ fontSize: 12 }}>{n.message}</div>}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          </div>
        </>
      )}

      {/* === TAB 2: CHARACTERS & EQUIPMENT === */}
      {hub && tab === 'character' && (
        <div className="ph2-grid-2">
          <section className="ph2-card">
            <div className="ph2-card-head">
              <div>
                <span className="ph2-eyebrow">MEUS PERSONAGENS ({hub.characters.length})</span>
                <h2>Cadastrar Personagem</h2>
              </div>
            </div>
            <form onSubmit={(e) => void handleCreateCharacter(e)}>
              <div className="ph2-form-row">
                <label className="ph2-field">
                  Nome
                  <input value={newCharName} onChange={(e) => setNewCharName(e.target.value)} maxLength={40} placeholder="Ex.: KaosTank" required />
                </label>
                <label className="ph2-field">
                  Classe C6
                  <select value={newCharClass} onChange={(e) => setNewCharClass(e.target.value)}>
                    {C6_CLASSES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label className="ph2-field">
                  Nível
                  <input type="number" min={1} max={80} value={newCharLevel} onChange={(e) => setNewCharLevel(Number(e.target.value))} />
                </label>
                <label className="ph2-field">
                  Subclass (opcional)
                  <input value={newCharSubclass} onChange={(e) => setNewCharSubclass(e.target.value)} maxLength={60} placeholder="Ex.: Bishop" />
                </label>
              </div>
              <div className="ph2-btn-row" style={{ marginTop: 10 }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                  <input type="checkbox" checked={newCharNoblesse} onChange={(e) => setNewCharNoblesse(e.target.checked)} />
                  Noblesse
                </label>
                <select className="ph2-select" value={newCharRole} onChange={(e) => setNewCharRole(e.target.value as 'main' | 'box')}>
                  <option value="main">Main</option>
                  <option value="box">Box</option>
                </select>
                <button type="submit" className="detail-action" disabled={busy}>
                  {busy ? 'Salvando…' : '+ Adicionar Personagem'}
                </button>
              </div>
            </form>

            {hub.characters.length > 0 && (
              <ul className="ph2-list" style={{ marginTop: 10 }}>
                {hub.characters.map((c) => (
                  <li key={c.id} className="ph2-list-item">
                    <div className="ph2-item-main">
                      <span className="ph2-badge">{c.roleType.toUpperCase()}</span>
                      <div>
                        <strong>{c.name}</strong> — {c.className} (Nv.{c.level})
                        {c.subclass ? ` · Sub: ${c.subclass}` : ''}
                        {c.noblesse ? ' · ★ Noblesse' : ''}
                      </div>
                    </div>
                    <div className="ph2-btn-row">
                      {activeChar?.id !== c.id && (
                        <button type="button" className="link-chip" disabled={busy} onClick={() => void runServerMutation(() => setActivePlayerCharacter(c.id), `Personagem ativo: ${c.name}`)}>
                          Ativar
                        </button>
                      )}
                      <button
                        type="button"
                        className="link-chip"
                        disabled={busy}
                        onClick={() => {
                          if (window.confirm(`Remover o personagem ${c.name} da sua conta?`)) {
                            void runServerMutation(() => deletePlayerCharacter(c.id), `Personagem ${c.name} removido.`)
                          }
                        }}
                      >
                        Remover
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="ph2-card">
            <div className="ph2-card-head">
              <div>
                <span className="ph2-eyebrow">PLANEJAMENTO DE EQUIPAMENTOS</span>
                <h2>{activeChar ? `Equipamentos de ${activeChar.name}` : 'Selecione ou crie um personagem'}</h2>
              </div>
              <button type="button" className="link-chip" onClick={() => onNavigate('/sets')}>Catálogo Sets →</button>
            </div>
            {!activeChar ? (
              <div className="ph2-empty">Crie um personagem ao lado para salvar equipamentos atuais e metas no servidor.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="ph2-form-row">
                  <label className="ph2-field">
                    Set Atual (Interlude C6)
                    <select
                      value={activeChar.equipment.currentSetSlug}
                      disabled={busy}
                      onChange={(e) =>
                        void runServerMutation(
                          () => updatePlayerCharacter(activeChar.id, { equipment: { currentSetSlug: e.target.value } }),
                          'Set atual confirmado no servidor.',
                        )
                      }
                    >
                      <option value="">— Nenhum set definido —</option>
                      {allArmorSets.map((s) => <option key={s.slug} value={s.slug}>[{s.grade}] {s.nameEn}</option>)}
                    </select>
                  </label>
                  <label className="ph2-field">
                    Enchant Atual (+0 a +16)
                    <input
                      type="number"
                      min={0}
                      max={16}
                      value={activeChar.equipment.currentEnchant}
                      disabled={busy}
                      onChange={(e) =>
                        void runServerMutation(
                          () => updatePlayerCharacter(activeChar.id, { equipment: { currentEnchant: Number(e.target.value) } }),
                          'Enchant atual salvo.',
                        )
                      }
                    />
                  </label>
                </div>
                <div className="ph2-form-row">
                  <label className="ph2-field">
                    Set Desejado (Meta C6)
                    <select
                      value={activeChar.equipment.desiredSetSlug}
                      disabled={busy}
                      onChange={(e) =>
                        void runServerMutation(
                          () => updatePlayerCharacter(activeChar.id, { equipment: { desiredSetSlug: e.target.value } }),
                          'Set desejado confirmado no servidor.',
                        )
                      }
                    >
                      <option value="">— Nenhuma meta definida —</option>
                      {allArmorSets.map((s) => <option key={s.slug} value={s.slug}>[{s.grade}] {s.nameEn}</option>)}
                    </select>
                  </label>
                  <label className="ph2-field">
                    Enchant Desejado (+0 a +16)
                    <input
                      type="number"
                      min={0}
                      max={16}
                      value={activeChar.equipment.desiredEnchant}
                      disabled={busy}
                      onChange={(e) =>
                        void runServerMutation(
                          () => updatePlayerCharacter(activeChar.id, { equipment: { desiredEnchant: Number(e.target.value) } }),
                          'Enchant meta salvo.',
                        )
                      }
                    />
                  </label>
                </div>
                <div className="ph2-form-row">
                  <label className="ph2-field">
                    Arma Atual
                    <input
                      defaultValue={activeChar.equipment.currentWeapon}
                      key={`cw-${activeChar.id}-${activeChar.equipment.currentWeapon}`}
                      placeholder="Ex.: Draconic Bow Focus +4"
                      onBlur={(e) => {
                        if (e.target.value !== activeChar.equipment.currentWeapon) {
                          void runServerMutation(
                            () => updatePlayerCharacter(activeChar.id, { equipment: { currentWeapon: e.target.value } }),
                            'Arma atual salva no servidor.',
                          )
                        }
                      }}
                    />
                  </label>
                  <label className="ph2-field">
                    Arma Desejada (Meta)
                    <input
                      defaultValue={activeChar.equipment.desiredWeapon}
                      key={`dw-${activeChar.id}-${activeChar.equipment.desiredWeapon}`}
                      placeholder="Ex.: Draconic Bow Focus +7"
                      onBlur={(e) => {
                        if (e.target.value !== activeChar.equipment.desiredWeapon) {
                          void runServerMutation(
                            () => updatePlayerCharacter(activeChar.id, { equipment: { desiredWeapon: e.target.value } }),
                            'Arma desejada salva no servidor.',
                          )
                        }
                      }}
                    />
                  </label>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* === TAB 3: INVENTORY === */}
      {hub && tab === 'inventory' && (
        <section className="ph2-card">
          <div className="ph2-card-head">
            <div>
              <span className="ph2-eyebrow">INVENTÁRIO PERSISTENTE ({hub.inventoryItems.length} ITENS)</span>
              <h2>Materiais &amp; Estoque Real</h2>
            </div>
            <button type="button" className="link-chip" onClick={() => onNavigate('/encyclopedia')}>Abrir Enciclopédia →</button>
          </div>
          <form onSubmit={(e) => void handleAddInventory(e)}>
            <div className="ph2-form-row">
              <label className="ph2-field">
                Material ou Item C6
                <input
                  list="kaos-c6-materials"
                  value={invName}
                  onChange={(e) => setInvName(e.target.value)}
                  placeholder="Ex.: Animal Bone, Coal, Varnish, Mithril Ore…"
                  required
                />
                <datalist id="kaos-c6-materials">
                  {knownMaterials.slice(0, 300).map((m) => <option key={m} value={m} />)}
                </datalist>
              </label>
              <label className="ph2-field">
                Quantidade a adicionar
                <input type="number" min={1} max={1000000} value={invQty} onChange={(e) => setInvQty(Number(e.target.value))} />
              </label>
            </div>
            <div className="ph2-btn-row" style={{ marginTop: 10 }}>
              <button type="submit" className="detail-action" disabled={busy}>{busy ? 'Salvando…' : '+ Adicionar ao Inventário'}</button>
            </div>
          </form>

          {hub.inventoryItems.length === 0 ? (
            <div className="ph2-empty">Seu inventário está vazio. Adicione materiais acima ou diretamente pela Enciclopédia para descontar automaticamente nos projetos de craft.</div>
          ) : (
            <ul className="ph2-list">
              {hub.inventoryItems.map((it) => (
                <li key={it.itemKey} className="ph2-list-item">
                  <div className="ph2-item-main">
                    {it.icon && <img src={it.icon} alt="" className="ph2-l2-icon" loading="lazy" />}
                    <strong>{it.itemName}</strong>
                    <span className="ph2-badge">×{it.quantity}</span>
                  </div>
                  <div className="ph2-btn-row">
                    <button type="button" className="link-chip" disabled={busy} onClick={() => void runServerMutation(() => upsertPlayerInventory({ itemKey: it.itemKey, itemName: it.itemName, quantity: 10, mode: 'delta' }), `+10 ${it.itemName} salvo.`)}>+10</button>
                    <button type="button" className="link-chip" disabled={busy} onClick={() => void runServerMutation(() => upsertPlayerInventory({ itemKey: it.itemKey, itemName: it.itemName, quantity: -10, mode: 'delta' }), `-10 ${it.itemName} salvo.`)}>-10</button>
                    <button type="button" className="link-chip" disabled={busy} onClick={() => void runServerMutation(() => upsertPlayerInventory({ itemKey: it.itemKey, itemName: it.itemName, quantity: 0, mode: 'set' }), `${it.itemName} removido do estoque.`)}>Zerar</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* === TAB 4: CRAFT & SMART FARM === */}
      {hub && tab === 'craft' && (
        <div className="ph2-grid-2">
          <section className="ph2-card">
            <div className="ph2-card-head">
              <div>
                <span className="ph2-eyebrow">SMART CRAFT PERSISTENTE</span>
                <h2>Novo Projeto de Craft</h2>
              </div>
              <button type="button" className="link-chip" onClick={() => onNavigate('/workshop')}>Workshop Completo →</button>
            </div>
            <form onSubmit={(e) => void handleAddCraftProject(e)}>
              <div className="ph2-form-row">
                <label className="ph2-field">
                  Recipe Interlude C6
                  <select value={craftRecipeKey} onChange={(e) => setCraftRecipeKey(e.target.value)}>
                    {atlasDatabase.recipes.map((r) => (
                      <option key={r.key} value={r.key}>[{r.grade}] {r.name}</option>
                    ))}
                  </select>
                </label>
                <label className="ph2-field">
                  Quantidade
                  <input type="number" min={1} max={10000} value={craftQty} onChange={(e) => setCraftQty(Number(e.target.value))} />
                </label>
                <label className="ph2-field">
                  Taxa (%)
                  <select value={craftRate} onChange={(e) => setCraftRate(Number(e.target.value))}>
                    <option value={100}>100%</option>
                    <option value={60}>60%</option>
                  </select>
                </label>
                <label className="ph2-field">
                  Escopo
                  <select value={craftScope} onChange={(e) => setCraftScope(e.target.value as 'individual' | 'cp-shared')}>
                    <option value="individual">Individual</option>
                    <option value="cp-shared">Compartilhado CP</option>
                  </select>
                </label>
              </div>
              <div className="ph2-btn-row" style={{ marginTop: 10 }}>
                <button type="submit" className="detail-action" disabled={busy}>{busy ? 'Salvando…' : '+ Criar Projeto de Craft'}</button>
              </div>
            </form>

            {hub.craftProjects.length === 0 ? (
              <div className="ph2-empty">Nenhum projeto de craft salvo na sua conta ainda.</div>
            ) : (
              <ul className="ph2-list">
                {hub.craftProjects.map((proj) => {
                  const plan = calculateCraftPlan(proj, smartCraftAdapter)
                  return (
                    <li key={proj.id} className="ph2-list-item" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <GradeBadge grade={proj.grade} compact />
                          <strong>{proj.targetName} ({proj.completedCount}/{proj.quantity})</strong>
                          <span className="ph2-badge">{proj.status} · {plan.readinessPct}%</span>
                        </span>
                        <div className="ph2-btn-row">
                          {proj.status === 'ativo' && (
                            <button
                              type="button"
                              className="link-chip"
                              disabled={busy}
                              onClick={() => void runServerMutation(() => updatePlayerCraftProject(proj.id, { completedCount: proj.completedCount + proj.yieldPerCraft }), `Progresso de ${proj.targetName} salvo.`)}
                            >
                              +1 Craft
                            </button>
                          )}
                          <button
                            type="button"
                            className="link-chip"
                            disabled={busy}
                            onClick={() => void runServerMutation(() => deletePlayerCraftProject(proj.id), `Projeto ${proj.targetName} removido.`)}
                          >
                            Excluir
                          </button>
                        </div>
                      </div>
                      <div className="ph2-progress-bar"><span style={{ width: `${plan.readinessPct}%` }} /></div>
                      {plan.materials.filter((m) => m.missing > 0).length > 0 && (
                        <div className="muted" style={{ fontSize: 12 }}>
                          Faltam: {plan.materials.filter((m) => m.missing > 0).slice(0, 5).map((m) => `${m.name} (−${m.missing})`).join(', ')}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section className="ph2-card">
            <div className="ph2-card-head">
              <div>
                <span className="ph2-eyebrow">SMART FARM ENGINE C6</span>
                <h2>Recomendações Baseadas em Pendências Reais</h2>
              </div>
              <button type="button" className="link-chip" onClick={() => onNavigate('/farm')}>Smart Farm →</button>
            </div>
            {farmRecommendations.length === 0 ? (
              <div className="ph2-empty">
                Sem recomendações disponíveis: adicione um personagem ativo e pelo menos um projeto de craft com materiais faltantes para calcular alvos reais de Drop/Spoil.
              </div>
            ) : (
              <ul className="ph2-list">
                {farmRecommendations.map((spot) => (
                  <li key={spot.monsterId} className="ph2-list-item">
                    <div className="ph2-item-main">
                      <img src={spot.monsterImage} alt="" className="ph2-l2-icon" loading="lazy" />
                      <div>
                        <strong>{spot.monsterName} (Nv.{spot.monsterLevel})</strong>
                        <div className="muted" style={{ fontSize: 12 }}>{spot.explanation}</div>
                      </div>
                    </div>
                    <div className="ph2-btn-row">
                      <button type="button" className="link-chip" onClick={() => onNavigate(spot.monsterRoute)}>Mob</button>
                      <button type="button" className="link-chip" onClick={() => onNavigate(spot.mapRoute)}>Mapa</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* === TAB 5: QUESTS & SKILLS === */}
      {hub && tab === 'quests' && (
        <div className="ph2-grid-2">
          <section className="ph2-card">
            <div className="ph2-card-head">
              <div>
                <span className="ph2-eyebrow">PROGRESSO DE QUESTS ({hub.quests.length})</span>
                <h2>Quests do Personagem</h2>
              </div>
              <button type="button" className="link-chip" onClick={() => onNavigate('/quests')}>Atlas de Quests →</button>
            </div>
            <div className="ph2-form-row">
              <label className="ph2-field">
                Adicionar Quest Interlude C6
                <select value={questPickSlug} onChange={(e) => setQuestPickSlug(e.target.value)}>
                  {platformBundle.quests.slice(0, 120).map((q) => (
                    <option key={q.slug} value={q.slug}>Nv.{q.minLevel} — {q.nameEn}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="ph2-btn-row">
              <button
                type="button"
                className="detail-action"
                disabled={busy || !questPickSlug}
                onClick={() => {
                  const q = platformBundle.quests.find((x) => x.slug === questPickSlug)
                  if (!q) return
                  void runServerMutation(
                    () => upsertPlayerQuest({ characterId: activeChar?.id || '', questSlug: q.slug, questTitle: q.nameEn, status: 'in_progress' }),
                    `Quest "${q.nameEn}" salva no seu progresso.`,
                  )
                }}
              >
                + Acompanhar Quest
              </button>
            </div>
            {hub.quests.length === 0 ? (
              <div className="ph2-empty">Nenhuma quest acompanhada ainda. Adicione aqui ou diretamente pelo Atlas de Quests.</div>
            ) : (
              <ul className="ph2-list">
                {hub.quests.map((q) => (
                  <li key={`${q.characterId}:${q.questSlug}`} className="ph2-list-item">
                    <div className="ph2-item-main">
                      <span className={`ph2-badge ${q.status === 'completed' ? 'is-sync' : ''}`}>{q.status}</span>
                      <strong>{q.questTitle}</strong>
                    </div>
                    <div className="ph2-btn-row">
                      <button type="button" className="link-chip" onClick={() => onNavigate(`/quests/${q.questSlug}`)}>Guia</button>
                      {q.status !== 'completed' && (
                        <button
                          type="button"
                          className="link-chip"
                          disabled={busy}
                          onClick={() => void runServerMutation(() => upsertPlayerQuest({ characterId: q.characterId, questSlug: q.questSlug, questTitle: q.questTitle, status: 'completed' }), `Quest "${q.questTitle}" concluída.`)}
                        >
                          Concluir
                        </button>
                      )}
                      <button type="button" className="link-chip" disabled={busy} onClick={() => void runServerMutation(() => deletePlayerQuest(q.questSlug), 'Quest removida.')}>Remover</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="ph2-card">
            <div className="ph2-card-head">
              <div>
                <span className="ph2-eyebrow">SKILLS &amp; SUBCLASSES C6</span>
                <h2>{activeChar ? `Skills de ${activeChar.className}` : 'Skills da Classe'}</h2>
              </div>
              <button type="button" className="link-chip" onClick={() => onNavigate('/skills')}>Classes &amp; Skills →</button>
            </div>
            {!activeChar ? (
              <div className="ph2-empty">Cadastre um personagem para visualizar as skills oficiais da classe.</div>
            ) : charSkills.length === 0 ? (
              <div className="ph2-empty">Nenhuma skill específica filtrada para "{activeChar.className}". Explore o catálogo completo em Classes &amp; Skills.</div>
            ) : (
              <ul className="ph2-list">
                {charSkills.slice(0, 12).map((sk) => (
                  <li key={sk.id} className="ph2-list-item">
                    <div className="ph2-item-main">
                      <div>
                        <strong>{sk.name}</strong>
                        <div className="muted" style={{ fontSize: 12 }}>Nv. {sk.minLevel || 1} · {sk.skillType || 'Skill'} · MP {sk.mpCost}</div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* === TAB 6: GOALS === */}
      {hub && tab === 'goals' && (
        <section className="ph2-card">
          <div className="ph2-card-head">
            <div>
              <span className="ph2-eyebrow">OBJETIVOS &amp; PROGRESSO</span>
              <h2>Metas do Jogador ({hub.goals.length})</h2>
            </div>
          </div>
          <form onSubmit={(e) => void handleAddGoal(e)}>
            <div className="ph2-form-row">
              <label className="ph2-field">
                Título do Objetivo
                <input value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} maxLength={140} placeholder="Ex.: Completar Draconic Leather Set" required />
              </label>
              <label className="ph2-field">
                Categoria
                <select value={goalType} onChange={(e) => setGoalType(e.target.value as ServerGoal['type'])}>
                  <option value="set">Set / Armadura</option>
                  <option value="equipment">Arma / Joia</option>
                  <option value="recipe">Craft / Recipe</option>
                  <option value="quest">Quest</option>
                  <option value="farm">Farm</option>
                  <option value="raid">Raid / Boss</option>
                  <option value="skill">Skill / Subclass</option>
                </select>
              </label>
              <label className="ph2-field">
                Prioridade
                <select value={goalPriority} onChange={(e) => setGoalPriority(e.target.value as 'alta' | 'media' | 'baixa')}>
                  <option value="alta">Alta</option>
                  <option value="media">Média</option>
                  <option value="baixa">Baixa</option>
                </select>
              </label>
            </div>
            <div className="ph2-btn-row" style={{ marginTop: 10 }}>
              <button type="submit" className="detail-action" disabled={busy}>{busy ? 'Salvando…' : '+ Criar Objetivo'}</button>
            </div>
          </form>

          {hub.goals.length === 0 ? (
            <div className="ph2-empty">Nenhum objetivo cadastrado ainda.</div>
          ) : (
            <ul className="ph2-list">
              {hub.goals.map((g) => (
                <li key={g.id} className="ph2-list-item" style={{ opacity: g.done ? 0.65 : 1 }}>
                  <div className="ph2-item-main">
                    <span className="ph2-badge">{g.type}</span>
                    <span className="ph2-badge">{g.priority}</span>
                    <strong style={{ textDecoration: g.done ? 'line-through' : 'none' }}>{g.title}</strong>
                  </div>
                  <div className="ph2-btn-row">
                    <button
                      type="button"
                      className="link-chip"
                      disabled={busy}
                      onClick={() => void runServerMutation(() => updatePlayerGoal(g.id, { done: !g.done }), g.done ? 'Objetivo reaberto.' : 'Objetivo concluído!')}
                    >
                      {g.done ? 'Reabrir' : 'Concluir'}
                    </button>
                    <button type="button" className="link-chip" disabled={busy} onClick={() => void runServerMutation(() => deletePlayerGoal(g.id), 'Objetivo removido.')}>
                      Excluir
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* === TAB 7: MEMBERS (CLANS, CPs, INVITES & SERVER-VALIDATED HIERARCHY) === */}
      {hub && tab === 'members' && (
        <div className="ph2-grid-2">
          <section className="ph2-card">
            <div className="ph2-card-head">
              <div>
                <span className="ph2-eyebrow">HIERARQUIA: CLAN LEADER &gt; CP LEADER &gt; MEMBROS</span>
                <h2>Clãs &amp; Constant Parties</h2>
              </div>
            </div>

            {hub.clans.length === 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="ph2-empty">
                  Você ainda não participa de nenhum Clã. Funde seu Clã abaixo (você será o <strong>Clan Leader</strong>) ou aceite um convite por código.
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (!clanName.trim()) return
                    void runServerMutation(
                      () =>
                        createServerClan({
                          name: clanName.trim(),
                          tag: clanTag.trim(),
                          serverName: clanServer.trim(),
                          characterName: activeChar?.name || user.publicNickname,
                          className: activeChar?.className || '',
                        }),
                      `Clã "${clanName.trim()}" criado e persistido no servidor.`,
                    )
                    setClanName('')
                    setClanTag('')
                  }}
                >
                  <div className="ph2-form-row">
                    <label className="ph2-field">
                      Nome do Clã
                      <input value={clanName} onChange={(e) => setClanName(e.target.value)} maxLength={60} placeholder="Ex.: Ordem de Aden" required />
                    </label>
                    <label className="ph2-field">
                      Tag
                      <input value={clanTag} onChange={(e) => setClanTag(e.target.value)} maxLength={10} placeholder="ADEN" />
                    </label>
                    <label className="ph2-field">
                      Servidor
                      <input value={clanServer} onChange={(e) => setClanServer(e.target.value)} maxLength={60} placeholder="Interlude x4" />
                    </label>
                  </div>
                  <div className="ph2-btn-row" style={{ marginTop: 10 }}>
                    <button type="submit" className="detail-action" disabled={busy}>+ Fundar Clã</button>
                  </div>
                </form>
              </div>
            ) : (
              hub.clans.map((clan) => (
                <div key={clan.id} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div className="ph2-list-item">
                    <div>
                      <strong>[{clan.tag}] {clan.name}</strong> {clan.serverName ? `· ${clan.serverName}` : ''}
                      <div className="muted" style={{ fontSize: 12 }}>Seu cargo validado no servidor: <strong>{clan.myRole}</strong> · {clan.members.length} membro(s) · {clan.cps.length} CP(s)</div>
                    </div>
                  </div>

                  {/* Create CP — Clan Leader only (validated server-side) */}
                  {clan.myRole === 'clan_leader' && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault()
                        if (!cpNameInput.trim()) return
                        void runServerMutation(
                          () => createServerClanCp(clan.id, { name: cpNameInput.trim(), schedule: cpScheduleInput.trim() }),
                          `Constant Party "${cpNameInput.trim()}" criada no servidor.`,
                        )
                        setCpNameInput('')
                      }}
                    >
                      <div className="ph2-form-row">
                        <label className="ph2-field">
                          Nova Constant Party (CP)
                          <input value={cpNameInput} onChange={(e) => setCpNameInput(e.target.value)} placeholder="Ex.: Mage CP Alpha" required />
                        </label>
                        <label className="ph2-field">
                          Horário
                          <input value={cpScheduleInput} onChange={(e) => setCpScheduleInput(e.target.value)} placeholder="20h–23h BRT" />
                        </label>
                      </div>
                      <div className="ph2-btn-row" style={{ marginTop: 8 }}>
                        <button type="submit" className="detail-action" disabled={busy}>+ Criar CP</button>
                      </div>
                    </form>
                  )}

                  {/* Generate Invite — Clan Leader or CP Leader */}
                  {(clan.myRole === 'clan_leader' || clan.myRole === 'cp_leader') && (
                    <div className="ph2-btn-row">
                      <button
                        type="button"
                        className="detail-action secondary"
                        disabled={busy}
                        onClick={() =>
                          void runServerMutation(async () => {
                            const res = await createServerClanInvite(clan.id, { cpId: clan.cps[0]?.id, roleGrant: 'member', maxUses: 10 })
                            setGeneratedInvite(res.code)
                            return res
                          }, 'Código de convite gerado e salvo no servidor.')
                        }
                      >
                        Gerar Código de Convite
                      </button>
                      {generatedInvite && <span className="ph2-badge is-sync">Convite: {generatedInvite}</span>}
                    </div>
                  )}

                  {/* Members List */}
                  <ul className="ph2-list">
                    {clan.members.map((m) => (
                      <li key={m.userId} className="ph2-list-item">
                        <div className="ph2-item-main">
                          <span className="ph2-badge">{m.role}</span>
                          <div>
                            <strong>{m.characterName || m.publicNickname}</strong>
                            <div className="muted" style={{ fontSize: 12 }}>
                              {m.publicNickname}{m.className ? ` · ${m.className}` : ''}
                            </div>
                          </div>
                        </div>
                        {clan.myRole === 'clan_leader' && m.userId !== user.id && (
                          <div className="ph2-btn-row">
                            <button
                              type="button"
                              className="link-chip"
                              disabled={busy}
                              onClick={() =>
                                void runServerMutation(
                                  () => updateServerClanMember(clan.id, m.userId, { role: m.role === 'cp_leader' ? 'member' : 'cp_leader' }),
                                  'Cargo atualizado no servidor.',
                                )
                              }
                            >
                              {m.role === 'cp_leader' ? 'Tornar Membro' : 'Promover a CP Leader'}
                            </button>
                            <button
                              type="button"
                              className="link-chip"
                              disabled={busy}
                              onClick={() => void runServerMutation(() => removeServerClanMember(clan.id, m.userId), 'Membro removido.')}
                            >
                              Remover
                            </button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </section>

          <section className="ph2-card">
            <div className="ph2-card-head">
              <div>
                <span className="ph2-eyebrow">CONVITES DE CLÃ &amp; CP</span>
                <h2>Entrar com Código de Convite</h2>
              </div>
            </div>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              Recebeu um código de convite de um Clan Leader ou CP Leader? Informe abaixo para vincular sua conta ao clã/CP.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (!inviteCodeInput.trim()) return
                void runServerMutation(
                  () =>
                    acceptServerClanInvite({
                      code: inviteCodeInput.trim(),
                      characterName: activeChar?.name || user.publicNickname,
                      className: activeChar?.className || '',
                    }),
                  'Convite aceito! Você agora faz parte do clã.',
                )
                setInviteCodeInput('')
              }}
            >
              <label className="ph2-field">
                Código do Convite
                <input value={inviteCodeInput} onChange={(e) => setInviteCodeInput(e.target.value)} placeholder="Ex.: KAOS-A1B2C3D4" required />
              </label>
              <div className="ph2-btn-row" style={{ marginTop: 10 }}>
                <button type="submit" className="detail-action" disabled={busy}>Aceitar Convite</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}
