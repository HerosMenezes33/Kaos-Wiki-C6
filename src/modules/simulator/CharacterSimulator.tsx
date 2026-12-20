import { lazy, Suspense, useMemo, useState } from 'react'
import {
  AttributeBadge,
  AttributeIcon,
  GradeBadge,
  RaceIcon,
  RichAttributeText,
  type BaseAttributeKey,
} from '../../components/visual/KaosVisualKit'
import { L2_CHARACTER_RIGS } from '../../components/visual/L2ModelViewer3D'
import { loadCompanionState } from '../../lib/companionStorage'
import { useKaosIdentity } from '../../lib/identityContext'
import { fetchPlayerHubState } from '../../lib/playerHubClient'

const L2ModelViewer3D = lazy(() =>
  import('../../components/visual/L2ModelViewer3D').then((m) => ({ default: m.L2ModelViewer3D })),
)

const WEAPON_PRESET_TO_ITEM_ID: Record<string, number> = {
  'draconic-bow': 7575,
  'arcana-mace': 6579,
  'forgotten-blade': 6364,
  'angel-slayer': 6367,
  'shining-bow': 6595,
  'saint-spear': 6370,
  'heavens-divider': 6372,
  'basalt-battlehammer': 6365,
  'imperial-staff': 6366,
  'demon-splinter': 6371,
  'soul-bow': 289,
  'sword-of-miracles': 151,
  'tallum-blade': 80,
  'dark-legions-edge': 2500,
  'dragon-slayer': 81,
  'sword-of-valhalla': 148,
  'bow-of-peril': 287,
  'homunkulus-sword': 84,
  'eminence-bow': 286,
}

const TEMPLATE_TO_RIG: Record<string, string> = {
  'human-fighter': 'MFighter',
  'human-mystic': 'MMagic',
  'elf-fighter': 'MElf',
  'elf-mystic': 'FElf',
  'dark-elf-fighter': 'MDarkElf',
  'dark-elf-mystic': 'FDarkElf',
  'orc-fighter': 'MOrc',
  'orc-mystic': 'MShaman',
  'dwarf-fighter': 'MDwarf',
}
import {
  calculateCharacterStats,
  INTERLUDE_ARMOR_PRESETS,
  INTERLUDE_BUFFS,
  INTERLUDE_RACE_TEMPLATES,
  INTERLUDE_WEAPONS,
  loadFormulaConfigStore,
  simulateCombat,
  SPECIAL_ABILITIES,
  type BaseStatsBlock,
  type CharacterBuildInput,
  type DyeEntry,
  type SpecialAbilityId,
} from '../../lib/formulaEngine'
import { PlayerPlanActionButton } from '../../components/PlayerPlanActionButton'
import { ShareTriggerButton } from '../../components/ShareTriggerButton'
import { useI18n } from '../../lib/i18nContext'
import { useToast } from '../../lib/toastContext'
import { allMonsters } from '../../services/platformData'

const SAVED_BUILDS_KEY = 'kaos-atlas:char-builds:v1'

const DEFAULT_BUILD_A: CharacterBuildInput = {
  name: 'Sagittarius S-Grade (Atual)',
  templateId: 'human-fighter',
  className: 'Sagittarius',
  level: 78,
  weaponId: 'draconic-bow',
  weaponEnchant: 4,
  specialAbility: 'focus',
  armorSetId: 'draconic-leather',
  armorEnchant: 3,
  jewelEnchant: 3,
  dyes: [{ plusStat: 'str', minusStat: 'con', plusValue: 4, minusValue: 4 }],
  activeBuffIds: ['might', 'shield', 'wind-walk', 'haste', 'focus', 'death-whisper', 'song-hunter', 'dance-fire'],
}

const DEFAULT_BUILD_B: CharacterBuildInput = {
  name: 'Archmage S-Grade (Alvo)',
  templateId: 'human-mystic',
  className: 'Archmage',
  level: 78,
  weaponId: 'arcana-mace',
  weaponEnchant: 6,
  specialAbility: 'acumen',
  armorSetId: 'major-arcana',
  armorEnchant: 6,
  jewelEnchant: 4,
  dyes: [
    { plusStat: 'wit', minusStat: 'men', plusValue: 4, minusValue: 4 },
    { plusStat: 'int', minusStat: 'men', plusValue: 4, minusValue: 4 },
  ],
  activeBuffIds: ['empower', 'acumen', 'shield', 'wind-walk', 'magic-barrier', 'dance-mystic', 'dance-concentration'],
}

function loadSavedBuilds(): CharacterBuildInput[] {
  try {
    const raw = window.localStorage.getItem(SAVED_BUILDS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? (parsed as CharacterBuildInput[]) : []
  } catch {
    return []
  }
}

export function CharacterSimulator() {
  const { t } = useI18n()
  const { pushToast } = useToast()
  const { user, requestAuth } = useKaosIdentity()
  const formulaCfg = useMemo(() => loadFormulaConfigStore().published.modifiers, [])

  const [tab, setTab] = useState<'builder' | 'compare' | 'combat' | 'viewer3d'>('builder')
  const [buildA, setBuildA] = useState<CharacterBuildInput>(DEFAULT_BUILD_A)
  const [buildB, setBuildB] = useState<CharacterBuildInput>(DEFAULT_BUILD_B)
  const [rigOverride, setRigOverride] = useState<string>('')
  const [weapon3dOverride, setWeapon3dOverride] = useState<number | null>(null)
  const [savedBuilds, setSavedBuilds] = useState<CharacterBuildInput[]>(loadSavedBuilds)
  const [showBreakdown, setShowBreakdown] = useState(true)

  // Combat Simulator controls
  const [combatTargetKind, setCombatTargetKind] = useState<'npc' | 'player'>('npc')
  const [targetMonsterId, setTargetMonsterId] = useState<number>(allMonsters[0]?.id ?? 20001)
  const [attackMode, setAttackMode] = useState<'physical' | 'magical'>('physical')
  const [useShots, setUseShots] = useState(true)
  const [magicSkillPower, setMagicSkillPower] = useState(108)
  const [shotsPerAttack, setShotsPerAttack] = useState(1)

  const resA = useMemo(() => calculateCharacterStats(buildA, formulaCfg), [buildA, formulaCfg])
  const resB = useMemo(() => calculateCharacterStats(buildB, formulaCfg), [buildB, formulaCfg])

  const selectedMonster = useMemo(
    () => allMonsters.find((m) => m.id === targetMonsterId) ?? allMonsters[0],
    [targetMonsterId],
  )

  const combatResult = useMemo(() => {
    const target =
      combatTargetKind === 'player'
        ? {
            name: buildB.name,
            kind: 'player' as const,
            level: buildB.level,
            hp: resB.stats.hp + resB.stats.cp,
            pDef: resB.stats.pDef,
            mDef: resB.stats.mDef,
            evasion: resB.stats.evasion,
          }
        : {
            name: `${selectedMonster.profile.name} (Nv.${selectedMonster.profile.level})`,
            kind: 'npc' as const,
            level: selectedMonster.profile.level,
            // Conservative retail Interlude mob baseline derived from level when raw HP/PDef not in mini-profile
            hp: Math.round(180 + selectedMonster.profile.level * 58),
            pDef: Math.round(90 + selectedMonster.profile.level * 6.2),
            mDef: Math.round(70 + selectedMonster.profile.level * 4.8),
            evasion: Math.round(25 + selectedMonster.profile.level * 1.15),
          }

    return simulateCombat({
      attacker: resA,
      target,
      attackMode,
      useShots,
      magicSkillPower,
      shotsPerAttack,
      modifiers: formulaCfg,
    })
  }, [combatTargetKind, buildB, resB, selectedMonster, resA, attackMode, useShots, magicSkillPower, shotsPerAttack, formulaCfg])

  const importFromCompanion = async () => {
    if (user) {
      try {
        const hub = await fetchPlayerHubState()
        const activeChar = hub.characters.find((c) => c.id === hub.profile.activeCharacterId) ?? hub.characters[0]
        if (!activeChar) {
          pushToast('Nenhum personagem cadastrado na sua conta. Crie um personagem no Player Hub.', {
            tone: 'info',
            actionLabel: 'Abrir Player Hub',
            route: '/companion',
          })
          return
        }
        const matchedTemplate =
          INTERLUDE_RACE_TEMPLATES.find((tpl) => tpl.classes.some((cl) => cl.toLowerCase() === activeChar.className.toLowerCase())) ??
          INTERLUDE_RACE_TEMPLATES[0]
        setBuildA((prev) => ({
          ...prev,
          name: `${activeChar.name} (${activeChar.className})`,
          templateId: matchedTemplate.id,
          className: activeChar.className,
          level: activeChar.level,
          armorEnchant: activeChar.equipment?.currentEnchant ?? 0,
        }))
        pushToast(`Personagem "${activeChar.name}" (Nv.${activeChar.level}) importado do servidor (Player Hub).`, { tone: 'success' })
        return
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Falha ao carregar personagem do servidor.', { tone: 'warning' })
        return
      }
    }
    const comp = loadCompanionState()
    const activeChar = comp.characters.find((c) => c.id === comp.activeCharacterId) ?? comp.characters[0]
    if (!activeChar) {
      requestAuth('importar seu personagem salvo no Player Hub')
      return
    }
    const matchedTemplate =
      INTERLUDE_RACE_TEMPLATES.find((tpl) => tpl.classes.some((cl) => cl.toLowerCase() === activeChar.className.toLowerCase())) ??
      INTERLUDE_RACE_TEMPLATES[8] // Dwarf Fighter fallback for Warsmith
    setBuildA((prev) => ({
      ...prev,
      name: `${activeChar.name} (${activeChar.className})`,
      templateId: matchedTemplate.id,
      className: activeChar.className,
      level: activeChar.level,
      armorEnchant: activeChar.equipment.currentEnchant,
    }))
    pushToast(`Rascunho "${activeChar.name}" (Nv.${activeChar.level}) importado localmente.`, { tone: 'info' })
  }

  const saveCurrentBuild = () => {
    const next = [buildA, ...savedBuilds.filter((b) => b.name !== buildA.name)].slice(0, 10)
    setSavedBuilds(next)
    try {
      window.localStorage.setItem(SAVED_BUILDS_KEY, JSON.stringify(next))
    } catch {
      // ignore
    }
    pushToast(`Configuração "${buildA.name}" salva localmente.`, { tone: 'success' })
  }

  const shareCurrentBuild = async () => {
    try {
      const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(buildA))))
      const url = `${window.location.origin}/simulator#preset=${encoded}`
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(url)
      pushToast('Link compartilhável da configuração copiado (sem dados privados da conta).', { tone: 'info' })
    } catch {
      pushToast('Não foi possível copiar o link neste navegador.', { tone: 'warning' })
    }
  }

  const toggleBuff = (
    build: CharacterBuildInput,
    setBuild: (n: CharacterBuildInput) => void,
    buffId: string,
  ) => {
    const exists = build.activeBuffIds.includes(buffId)
    setBuild({
      ...build,
      activeBuffIds: exists ? build.activeBuffIds.filter((id) => id !== buffId) : [...build.activeBuffIds, buffId],
    })
  }

  const addDyeSlot = (build: CharacterBuildInput, setBuild: (n: CharacterBuildInput) => void) => {
    if (build.dyes.length >= 3) return
    const nextDye: DyeEntry = { plusStat: 'dex', minusStat: 'con', plusValue: 4, minusValue: 4 }
    setBuild({ ...build, dyes: [...build.dyes, nextDye] })
  }

  const renderBuildEditor = (
    title: string,
    build: CharacterBuildInput,
    setBuild: (next: CharacterBuildInput) => void,
    result: ReturnType<typeof calculateCharacterStats>,
  ) => {
    const template = INTERLUDE_RACE_TEMPLATES.find((tpl) => tpl.id === build.templateId) ?? INTERLUDE_RACE_TEMPLATES[0]
    const weapon = INTERLUDE_WEAPONS.find((w) => w.id === build.weaponId) ?? INTERLUDE_WEAPONS[0]
    const armor = INTERLUDE_ARMOR_PRESETS.find((a) => a.id === build.armorSetId) ?? INTERLUDE_ARMOR_PRESETS[0]
    const statOptions: Array<keyof BaseStatsBlock> = ['str', 'dex', 'con', 'int', 'wit', 'men']

    return (
      <section className="l2-window-box">
        <div className="window-head-row">
          <div>
            <span className="eyebrow">{result.profileName} · ENGINE {result.engineVersion}</span>
            <h3>{title}</h3>
          </div>
          <span className="hit-kind" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <RaceIcon race={template.raceLabel} size={18} showLabel={false} />
            Nv. {build.level} · {build.className}
          </span>
        </div>

        {/* RACE, CLASS, LEVEL, GEAR & ENCHANT */}
        <div className="form-grid-2">
          <label className="kaos-field">
            <span>Nome da Configuração</span>
            <input value={build.name} onChange={(e) => setBuild({ ...build, name: e.target.value })} />
          </label>
          <label className="kaos-field">
            <span>Raça & Arquétipo C6</span>
            <select
              value={build.templateId}
              onChange={(e) => {
                const tpl = INTERLUDE_RACE_TEMPLATES.find((x) => x.id === e.target.value) ?? INTERLUDE_RACE_TEMPLATES[0]
                setBuild({ ...build, templateId: tpl.id, className: tpl.classes[0] })
              }}
            >
              {INTERLUDE_RACE_TEMPLATES.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>{tpl.raceLabel} — {tpl.archetypeLabel}</option>
              ))}
            </select>
          </label>
          <label className="kaos-field">
            <span>Classe Interlude</span>
            <select value={build.className} onChange={(e) => setBuild({ ...build, className: e.target.value })}>
              {template.classes.map((cl) => (
                <option key={cl} value={cl}>{cl}</option>
              ))}
            </select>
          </label>
          <label className="kaos-field">
            <span>Nível (1–80)</span>
            <input
              type="number"
              min={1}
              max={80}
              value={build.level}
              onChange={(e) => setBuild({ ...build, level: Math.max(1, Math.min(80, Number(e.target.value) || 1)) })}
            />
          </label>
          <label className="kaos-field">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              Arma (Slot Principal) <GradeBadge grade={weapon.grade} compact />
            </span>
            <select
              value={build.weaponId}
              onChange={(e) => {
                const w = INTERLUDE_WEAPONS.find((x) => x.id === e.target.value) ?? INTERLUDE_WEAPONS[0]
                setBuild({ ...build, weaponId: w.id, specialAbility: w.availableSas[1] ?? 'none' })
              }}
            >
              {INTERLUDE_WEAPONS.map((w) => (
                <option key={w.id} value={w.id}>[{w.grade}] {w.name} (P:{w.pAtk} / M:{w.mAtk})</option>
              ))}
            </select>
          </label>
          <label className="kaos-field">
            <span>Special Ability (SA)</span>
            <select
              value={build.specialAbility}
              onChange={(e) => setBuild({ ...build, specialAbility: e.target.value as SpecialAbilityId })}
            >
              {weapon.availableSas.map((saId) => (
                <option key={saId} value={saId}>{SPECIAL_ABILITIES[saId].label} — {SPECIAL_ABILITIES[saId].summary}</option>
              ))}
            </select>
          </label>
          <label className="kaos-field">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              Armor Set (Slot Armadura) <GradeBadge grade={armor.grade} compact />
            </span>
            <select value={build.armorSetId} onChange={(e) => setBuild({ ...build, armorSetId: e.target.value })}>
              {INTERLUDE_ARMOR_PRESETS.map((a) => (
                <option key={a.id} value={a.id}>[{a.grade}] {a.name} (P.Def {a.basePDef})</option>
              ))}
            </select>
          </label>
          <label className="kaos-field">
            <span>Enchant: Arma / Set / Joias</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
              <input
                type="number"
                min={0}
                max={20}
                aria-label={`Enchant da arma (${title})`}
                value={build.weaponEnchant}
                onChange={(e) => setBuild({ ...build, weaponEnchant: Math.max(0, Math.min(20, Number(e.target.value) || 0)) })}
              />
              <input
                type="number"
                min={0}
                max={16}
                aria-label={`Enchant do set (${title})`}
                value={build.armorEnchant}
                onChange={(e) => setBuild({ ...build, armorEnchant: Math.max(0, Math.min(16, Number(e.target.value) || 0)) })}
              />
              <input
                type="number"
                min={0}
                max={16}
                aria-label={`Enchant das joias (${title})`}
                value={build.jewelEnchant}
                onChange={(e) => setBuild({ ...build, jewelEnchant: Math.max(0, Math.min(16, Number(e.target.value) || 0)) })}
              />
            </div>
          </label>
        </div>

        {/* DYES SIMULATOR (UP TO 3 SLOTS, +5 CAP) */}
        <div className="sim-subblock">
          <div className="window-head-row">
            <strong>Dyes (Teto C6: +{formulaCfg.maxDyeBonusPerStat} por atributo · máx. 3 slots)</strong>
            <button type="button" className="pill" disabled={build.dyes.length >= 3} onClick={() => addDyeSlot(build, setBuild)}>
              + Adicionar Dye
            </button>
          </div>
          {build.dyes.map((dye, idx) => (
            <div key={idx} className="sim-dye-row">
              <span>Slot {idx + 1}:</span>
              <AttributeIcon stat={dye.plusStat.toUpperCase() as BaseAttributeKey} size={20} />
              <span>+</span>
              <select
                aria-label={`Atributo positivo da Dye ${idx + 1}`}
                value={dye.plusStat}
                onChange={(e) => {
                  const next = build.dyes.map((d, i) => (i === idx ? { ...d, plusStat: e.target.value as keyof BaseStatsBlock } : d))
                  setBuild({ ...build, dyes: next })
                }}
              >
                {statOptions.map((s) => <option key={s} value={s}>{s.toUpperCase()}</option>)}
              </select>
              <input
                type="number"
                min={1}
                max={4}
                style={{ inlineSize: 48 }}
                aria-label={`Valor positivo da Dye ${idx + 1}`}
                value={dye.plusValue}
                onChange={(e) => {
                  const v = Math.max(1, Math.min(4, Number(e.target.value) || 1))
                  const next = build.dyes.map((d, i) => (i === idx ? { ...d, plusValue: v } : d))
                  setBuild({ ...build, dyes: next })
                }}
              />
              <span> /</span>
              <AttributeIcon stat={dye.minusStat.toUpperCase() as BaseAttributeKey} size={20} />
              <span>−</span>
              <select
                aria-label={`Atributo negativo da Dye ${idx + 1}`}
                value={dye.minusStat}
                onChange={(e) => {
                  const next = build.dyes.map((d, i) => (i === idx ? { ...d, minusStat: e.target.value as keyof BaseStatsBlock } : d))
                  setBuild({ ...build, dyes: next })
                }}
              >
                {statOptions.map((s) => <option key={s} value={s}>{s.toUpperCase()}</option>)}
              </select>
              <input
                type="number"
                min={1}
                max={5}
                style={{ inlineSize: 48 }}
                aria-label={`Valor negativo da Dye ${idx + 1}`}
                value={dye.minusValue}
                onChange={(e) => {
                  const v = Math.max(1, Math.min(5, Number(e.target.value) || 1))
                  const next = build.dyes.map((d, i) => (i === idx ? { ...d, minusValue: v } : d))
                  setBuild({ ...build, dyes: next })
                }}
              />
              <button
                type="button"
                className="pill"
                onClick={() => setBuild({ ...build, dyes: build.dyes.filter((_, i) => i !== idx) })}
              >
                Remover
              </button>
            </div>
          ))}
          {result.dyeWarnings.map((w) => (
            <p key={w} className="window-note" style={{ color: '#f4d692' }}>⚠ {w}</p>
          ))}
        </div>

        {/* BUFFS, SONGS, DANCES & PASSIVES */}
        <div className="sim-subblock">
          <strong>Buffs, Songs, Dances & Passivas ({build.activeBuffIds.length} ativos)</strong>
          {(['buff', 'song', 'dance', 'passive'] as const).map((cat) => (
            <div key={cat} className="sim-buff-group">
              <small className="eyebrow">{cat.toUpperCase()}</small>
              <div className="filter-pills">
                {INTERLUDE_BUFFS.filter((b) => b.category === cat).map((b) => {
                  const on = build.activeBuffIds.includes(b.id)
                  return (
                    <button
                      key={b.id}
                      type="button"
                      className={`pill ${on ? 'is-active' : ''}`}
                      aria-pressed={on}
                      title={b.summary}
                      onClick={() => toggleBuff(build, setBuild, b.id)}
                    >
                      {b.name}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>

        {/* L2 CLIENT-INSPIRED STATUS WINDOW */}
        <div className="sim-status-window">
          <div className="sim-bars-row">
            <div className="sim-bar cp"><span>CP</span><strong>{result.stats.cp.toLocaleString('pt-BR')}</strong></div>
            <div className="sim-bar hp"><span>HP</span><strong>{result.stats.hp.toLocaleString('pt-BR')}</strong></div>
            <div className="sim-bar mp"><span>MP</span><strong>{result.stats.mp.toLocaleString('pt-BR')}</strong></div>
          </div>

          <div className="sim-base-grid">
            {statOptions.map((k) => {
              const statKey = k.toUpperCase() as BaseAttributeKey
              const baseVal = template.baseStats[k]
              const effVal = result.effectiveStats[k]
              const delta = effVal - baseVal
              return (
                <div key={k} className="sim-base-cell">
                  <AttributeBadge
                    stat={statKey}
                    value={effVal}
                    suffix={delta !== 0 ? `(${delta > 0 ? `+${delta}` : delta})` : undefined}
                    size={22}
                  />
                </div>
              )
            })}
          </div>

          <dl className="meta-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
            <div><dt>P.Atk</dt><dd>{result.stats.pAtk.toLocaleString('pt-BR')}</dd></div>
            <div><dt>M.Atk</dt><dd>{result.stats.mAtk.toLocaleString('pt-BR')}</dd></div>
            <div><dt>P.Def</dt><dd>{result.stats.pDef.toLocaleString('pt-BR')}</dd></div>
            <div><dt>M.Def</dt><dd>{result.stats.mDef.toLocaleString('pt-BR')}</dd></div>
            <div><dt>Atk. Spd</dt><dd>{result.stats.atkSpd}</dd></div>
            <div><dt>Cast. Spd</dt><dd>{result.stats.castSpd}</dd></div>
            <div><dt>Critical</dt><dd>{result.stats.critRate} ({(result.stats.critRate / 10).toFixed(1)}%)</dd></div>
            <div><dt>Acc / Eva</dt><dd>{result.stats.accuracy} / {result.stats.evasion}</dd></div>
            <div><dt>Speed</dt><dd>{result.stats.speed}</dd></div>
          </dl>
        </div>
      </section>
    )
  }

  return (
    <div className="companion-page" id="catalogo">
      <section className="companion-banner">
        <div>
          <span className="eyebrow">KAOS FORMULA ENGINE ({resA.engineVersion}) · SIMULADOR DE PERSONAGEM &amp; COMBATE C6</span>
          <h2>{t('simulator.title')}</h2>
          <p>{t('simulator.subtitle')}</p>
        </div>
        <div className="discord-auth-box">
          <div className="discord-status-line">
            <span className="status-dot is-ready" />
            <strong>Fórmulas Determinísticas Interlude C6 (Rastreáveis)</strong>
          </div>
          <div className="companion-banner-actions">
            <button type="button" className="pill is-active" onClick={() => void importFromCompanion()}>
              Importar Meu Personagem
            </button>
            <button type="button" className="pill" onClick={saveCurrentBuild}>
              Salvar Configuração
            </button>
            <PlayerPlanActionButton
              compact
              className="pill"
              label="+ Salvar no Player Hub"
              action={{
                kind: 'goal',
                goalType: 'equipment',
                title: `Build ${buildA.className} (Lv.${buildA.level})`,
                targetSlug: buildA.armorSetId,
              }}
            />
            <ShareTriggerButton
              compact
              context={{
                entityType: 'build',
                entityId: `build-${buildA.templateId}-lv${buildA.level}`,
                title: `Build C6: ${buildA.className} (Lv.${buildA.level})`,
                description: `P.Atk ${resA.stats.pAtk} · M.Atk ${resA.stats.mAtk} · P.Def ${resA.stats.pDef} · M.Def ${resA.stats.mDef} · HP ${resA.stats.hp}`,
                canonicalPath: '/simulator',
                highlights: [
                  `Classe: ${buildA.className}`,
                  `Level: ${buildA.level}`,
                  `P.Atk: ${resA.stats.pAtk}`,
                  `M.Atk: ${resA.stats.mAtk}`,
                  `P.Def: ${resA.stats.pDef}`,
                  `HP: ${resA.stats.hp}`,
                ],
                state: { buildA },
              }}
            />
          </div>
        </div>
      </section>

      <nav className="companion-tabs" aria-label="Abas do Simulador de Personagem">
        <button type="button" className={`companion-tab ${tab === 'builder' ? 'is-active' : ''}`} aria-pressed={tab === 'builder'} onClick={() => setTab('builder')}>
          Simulador de Personagem
        </button>
        <button type="button" className={`companion-tab ${tab === 'compare' ? 'is-active' : ''}`} aria-pressed={tab === 'compare'} onClick={() => setTab('compare')}>
          Comparar Equipamentos (A vs B)
        </button>
        <button type="button" className={`companion-tab ${tab === 'combat' ? 'is-active' : ''}`} aria-pressed={tab === 'combat'} onClick={() => setTab('combat')}>
          Simulador de Combate (PvE &amp; PvP)
        </button>
        <button type="button" className={`companion-tab ${tab === 'viewer3d' ? 'is-active' : ''}`} aria-pressed={tab === 'viewer3d'} onClick={() => setTab('viewer3d')}>
          Visualização 3D (Interlude C6)
        </button>
      </nav>

      {savedBuilds.length > 0 && (
        <div className="map-layers-bar" role="group" aria-label="Configurações salvas localmente">
          <strong style={{ fontSize: 11.5, marginInlineEnd: 6 }}>Configurações salvas:</strong>
          {savedBuilds.map((sb) => (
            <button key={sb.name} type="button" className="pill" onClick={() => setBuildA(sb)}>
              {sb.name}
            </button>
          ))}
        </div>
      )}

      {tab === 'builder' && (
        <div className="companion-grid">
          {renderBuildEditor('Personagem Principal — Equipamentos & Buffs', buildA, setBuildA, resA)}

          <section className="l2-window-box">
            <div className="window-head-row">
              <div>
                <span className="eyebrow">RASTREABILIDADE DOS CÁLCULOS · FORMULA DISCOVERY</span>
                <h3>Composição Passo a Passo dos Atributos</h3>
              </div>
              <button type="button" className="pill" onClick={() => setShowBreakdown((v) => !v)}>
                {showBreakdown ? 'Recolher' : 'Expandir'}
              </button>
            </div>
            {showBreakdown && (
              <div className="opportunity-list">
                {resA.breakdown.map((b) => (
                  <article key={b.key} className="opportunity-card">
                    <div className="opp-head">
                      <strong>{b.label}: {b.value.toLocaleString('pt-BR')}</strong>
                      <span className="hit-kind">{b.status}</span>
                      <small><code>{b.formulaId}</code></small>
                    </div>
                    <p><code>{b.expression}</code></p>
                    <ul className="bonus-list">
                      {b.steps.map((st) => (
                        <li key={st}>
                          <RichAttributeText text={st} iconSize={16} />
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            )}
            <div className="cp-gap-alert" style={{ marginTop: 10 }}>
              <strong>Fórmulas pendentes de validação PTS:</strong> {resA.pendingFormulasNotice.join(' ')}
            </div>
          </section>
        </div>
      )}

      {tab === 'compare' && (
        <>
          <section className="l2-window-box" style={{ marginBottom: 12 }}>
            <h3>Delta Comparativo (Configuração A → Configuração B)</h3>
            <dl className="meta-grid" style={{ gridTemplateColumns: 'repeat(6, 1fr)' }}>
              {[
                { label: 'HP', a: resA.stats.hp, b: resB.stats.hp },
                { label: 'P.Atk', a: resA.stats.pAtk, b: resB.stats.pAtk },
                { label: 'M.Atk', a: resA.stats.mAtk, b: resB.stats.mAtk },
                { label: 'P.Def', a: resA.stats.pDef, b: resB.stats.pDef },
                { label: 'Atk.Spd', a: resA.stats.atkSpd, b: resB.stats.atkSpd },
                { label: 'Cast.Spd', a: resA.stats.castSpd, b: resB.stats.castSpd },
              ].map((d) => {
                const diff = d.b - d.a
                return (
                  <div key={d.label}>
                    <dt>{d.label}</dt>
                    <dd style={{ color: diff >= 0 ? '#8be2b8' : '#f28482' }}>
                      {diff >= 0 ? `+${diff}` : diff}
                    </dd>
                  </div>
                )
              })}
            </dl>
          </section>

          <div className="companion-grid">
            {renderBuildEditor('Configuração A — Base', buildA, setBuildA, resA)}
            {renderBuildEditor('Configuração B — Comparação', buildB, setBuildB, resB)}
          </div>
        </>
      )}

      {tab === 'combat' && (
        <div className="companion-grid">
          <section className="l2-window-box">
            <span className="eyebrow">SIMULADOR DE COMBATE PROGRESSIVO · INTERLUDE C6</span>
            <h3>Configuração de Combate (Atacante: {buildA.name})</h3>

            <div className="form-grid-2">
              <label className="kaos-field">
                <span>Cenário</span>
                <select value={combatTargetKind} onChange={(e) => setCombatTargetKind(e.target.value as 'npc' | 'player')}>
                  <option value="npc">PvE — Personagem vs Monstro C6</option>
                  <option value="player">PvP — Personagem A vs Personagem B</option>
                </select>
              </label>

              {combatTargetKind === 'npc' && (
                <label className="kaos-field">
                  <span>Monstro Alvo (Database C6)</span>
                  <select value={targetMonsterId} onChange={(e) => setTargetMonsterId(Number(e.target.value))}>
                    {allMonsters.map((m) => (
                      <option key={m.id} value={m.id}>{m.profile.name} (Nv.{m.profile.level})</option>
                    ))}
                  </select>
                </label>
              )}

              <label className="kaos-field">
                <span>Tipo de Dano</span>
                <select value={attackMode} onChange={(e) => setAttackMode(e.target.value as 'physical' | 'magical')}>
                  <option value="physical">Dano Físico (Auto-Attack · 70 × P.Atk / P.Def)</option>
                  <option value="magical">Dano Mágico (Skill · 91 × √M.Atk / M.Def × Power)</option>
                </select>
              </label>

              <label className="kaos-field">
                <span>Shots por Ataque</span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={shotsPerAttack}
                  onChange={(e) => setShotsPerAttack(Math.max(1, Number(e.target.value) || 1))}
                />
              </label>

              {attackMode === 'magical' && (
                <label className="kaos-field">
                  <span>Power da Skill Mágica (ex.: Prominence/Hydro = 108)</span>
                  <input
                    type="number"
                    min={10}
                    max={250}
                    value={magicSkillPower}
                    onChange={(e) => setMagicSkillPower(Math.max(10, Number(e.target.value) || 108))}
                  />
                </label>
              )}

              <label className="kaos-field checkbox-inline">
                <input type="checkbox" checked={useShots} onChange={(e) => setUseShots(e.target.checked)} />
                <span>Ativar {attackMode === 'physical' ? 'Soulshot (2×)' : 'Blessed Spiritshot (4× M.Atk)'}</span>
              </label>
            </div>
          </section>

          <section className="l2-window-box">
            <div className="window-head-row">
              <div>
                <span className="eyebrow">RESULTADO DETERMINÍSTICO · {combatResult.formulaId}</span>
                <h3>Projeção de Dano & Consumo de Recursos</h3>
              </div>
              <span className="hit-kind">{combatResult.status}</span>
            </div>

            <dl className="meta-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
              <div><dt>Hit Normal</dt><dd>{combatResult.normalHit.toLocaleString('pt-BR')}</dd></div>
              <div><dt>Hit Crítico</dt><dd>{combatResult.criticalHit.toLocaleString('pt-BR')}</dd></div>
              <div><dt>Chance Crítico</dt><dd>{combatResult.critChancePct}%</dd></div>
              <div><dt>Precisão (Hit %)</dt><dd>{combatResult.hitChancePct}%</dd></div>
              <div><dt>DPS Estimado</dt><dd>{combatResult.estimatedDps.toLocaleString('pt-BR')}/s</dd></div>
              <div><dt>Tempo p/ Abate (TTK)</dt><dd>{combatResult.estimatedTtkSeconds}s ({combatResult.estimatedHitsToKill} hits)</dd></div>
              <div><dt>Consumo de Shots</dt><dd>{combatResult.shotsConsumedToKill.toLocaleString('pt-BR')} shots</dd></div>
              <div><dt>Ataques / seg</dt><dd>{combatResult.attacksPerSecond}</dd></div>
              <div><dt>Dano Médio / Hit</dt><dd>{combatResult.expectedHit.toLocaleString('pt-BR')}</dd></div>
            </dl>

            <ul className="bonus-list" style={{ marginTop: 10 }}>
              {combatResult.caveats.map((c) => <li key={c}>{c}</li>)}
            </ul>
          </section>
        </div>
      )}

      {tab === 'viewer3d' && (
        <section className="l2-window-box" style={{ marginTop: 8 }}>
          <div className="window-head-row" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div>
              <span className="eyebrow">L2T-014 · CHARACTER 3D VIEWER · 14 RIGS INTERLUDE C6 OFFLINE</span>
              <h3>Inspeção 3D de Personagem &amp; Equipamento</h3>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <label className="kaos-field" style={{ minWidth: 190 }}>
                <span>Rig 3D (Raça / Gênero)</span>
                <select
                  aria-label="Rig 3D do personagem"
                  value={rigOverride || TEMPLATE_TO_RIG[buildA.templateId] || 'MDarkElf'}
                  onChange={(e) => setRigOverride(e.target.value)}
                >
                  {L2_CHARACTER_RIGS.map((r) => (
                    <option key={r.key} value={r.key}>{r.label}</option>
                  ))}
                </select>
              </label>
              <label className="kaos-field" style={{ minWidth: 200 }}>
                <span>Arma 3D Canônica (ID C6)</span>
                <select
                  aria-label="Arma 3D equipada"
                  value={weapon3dOverride ?? WEAPON_PRESET_TO_ITEM_ID[buildA.weaponId] ?? 7575}
                  onChange={(e) => setWeapon3dOverride(Number(e.target.value))}
                >
                  <option value={7575}>Draconic Bow (#7575)</option>
                  <option value={6595}>Shining Bow (#6595)</option>
                  <option value={6579}>Arcana Mace (#6579)</option>
                  <option value={6364}>Forgotten Blade (#6364)</option>
                  <option value={6367}>Angel Slayer (#6367)</option>
                  <option value={6372}>Heaven&apos;s Divider (#6372)</option>
                  <option value={289}>Soul Bow (#289)</option>
                  <option value={80}>Tallum Blade (#80)</option>
                  <option value={84}>Homunkulus&apos;s Sword (#84)</option>
                </select>
              </label>
            </div>
          </div>
          <Suspense fallback={<div className="module-loading">Inicializando motor WebGL Three.js…</div>}>
            <L2ModelViewer3D
              mode="character"
              raceKey={rigOverride || TEMPLATE_TO_RIG[buildA.templateId] || 'MDarkElf'}
              weaponId={weapon3dOverride ?? WEAPON_PRESET_TO_ITEM_ID[buildA.weaponId] ?? 7575}
              title={`${buildA.name} · ${rigOverride || TEMPLATE_TO_RIG[buildA.templateId] || 'MDarkElf'}`}
              height={460}
            />
          </Suspense>
        </section>
      )}
    </div>
  )
}
