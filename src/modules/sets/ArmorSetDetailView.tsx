import { useMemo, useState } from 'react'
import { ContextualMapModal } from '../../components/ContextualMapModal'
import { PlayerPlanActionButton } from '../../components/PlayerPlanActionButton'
import { KaosItemCell, KaosItemTable } from '../../components/tables/KaosItemTableKit'
import {
  EquipmentSlot,
  GradeBadge,
  EnhancedArmorIcon,
  ItemIcon,
  RichAttributeText,
  StatComparison,
  type PieceOwnershipState,
  type StatComparisonRow,
} from '../../components/visual/KaosVisualKit'
import { useKaosIdentity } from '../../lib/identityContext'
import { fetchPlayerHubState, updatePlayerCharacter } from '../../lib/playerHubClient'
import { calcArmorEnchantBonus } from '../../lib/formulaEngine'
import { buildRoute } from '../../lib/router'
import { useToast } from '../../lib/toastContext'
import { allArmorSets, compareArmorSets, computeSetPDefTotal, getArmorSetBySlug } from '../../services/setsData'
import type { ArmorSetPiece, ArmorSetRecord } from '../../types/sets'
import { isPenaltyBonus, pickRepresentativePiece } from './ArmorSetCard'
import type { SetsCopy } from './setsI18n'

export type SetDetailTab = 'overview' | 'equipment' | 'craft' | 'enchant' | 'compare' | 'farm'

export interface PieceProgressMap {
  enchants: Record<string, number>
  ownership: Record<string, PieceOwnershipState>
}

export interface ArmorSetDetailViewProps {
  set: ArmorSetRecord
  initialTab: SetDetailTab
  initialCompareSlug?: string
  copy: SetsCopy
  pieceProgress: PieceProgressMap
  onUpdateEnchant: (pieceKey: string, nextVal: number) => void
  onUpdateOwnership: (pieceKey: string, nextOwn: PieceOwnershipState) => void
  onBackToCatalog: () => void
  onSelectSet: (slug: string, tab?: SetDetailTab) => void
  onNavigate: (to: string) => void
}

export function ArmorSetDetailView({
  set,
  initialTab,
  initialCompareSlug,
  copy,
  pieceProgress,
  onUpdateEnchant,
  onUpdateOwnership,
  onBackToCatalog,
  onSelectSet,
  onNavigate,
}: ArmorSetDetailViewProps) {
  const { pushToast } = useToast()
  const { user, requestAuth } = useKaosIdentity()
  const [savingCompanion, setSavingCompanion] = useState(false)
  const [tab, setTab] = useState<SetDetailTab>(initialTab)
  const [viewSealed, setViewSealed] = useState<'unsealed' | 'sealed'>('unsealed')
  const [targetEnchant, setTargetEnchant] = useState<number>(6)
  const [compareSlug, setCompareSlug] = useState<string>(
    initialCompareSlug && initialCompareSlug !== set.slug
      ? initialCompareSlug
      : (allArmorSets.find((s) => s.slug !== set.slug && s.grade === set.grade)?.slug ?? 'heavy-blue-wolf-set'),
  )
  const [mapModalOpen, setMapModalOpen] = useState(false)
  const [mapTargetName, setMapTargetName] = useState<string>(set.nameEn)

  // Craft Planner state
  const [includeShieldInCraft, setIncludeShieldInCraft] = useState(false)
  const [deductOwnedInCraft, setDeductOwnedInCraft] = useState(true)
  const [selectedPieceIds, setSelectedPieceIds] = useState<Record<string, boolean>>({})
  const [selectedRecipeIdx, setSelectedRecipeIdx] = useState<Record<string, number>>({})

  const requiredPieces = useMemo(() => set.pieces.filter((p) => !p.isOptional && p.slot !== 'Escudo'), [set])
  const optionalShield = useMemo(() => set.pieces.find((p) => p.isOptional || p.slot === 'Escudo') ?? null, [set])
  const repPiece = pickRepresentativePiece(set)
  const baseArmorPDef = set.totalBasePDef && set.totalBasePDef > 0 ? set.totalBasePDef : computeSetPDefTotal(set, false)
  const totalWeight = set.totalWeight ?? requiredPieces.reduce((s, p) => s + (p.weight ?? 0), 0)
  const shieldPDef = optionalShield ? (optionalShield.sDef ?? Number(optionalShield.pDef || 0)) : null

  const compareTarget = useMemo(
    () =>
      getArmorSetBySlug(compareSlug) ??
      allArmorSets.find((s) => s.slug !== set.slug && s.grade === set.grade) ??
      allArmorSets.find((s) => s.slug !== set.slug) ??
      set,
    [compareSlug, set],
  )

  const comparison = useMemo(() => compareArmorSets(set, compareTarget), [set, compareTarget])

  // Progress stats (optional shield NEVER blocks completion!)
  const progressStats = useMemo(() => {
    let ownedOrEquipped = 0
    let enchantBonusTotal = 0
    let enchantMetCount = 0
    for (const p of requiredPieces) {
      const pKey = `${set.slug}:${p.itemId ?? p.name}`
      const own = pieceProgress.ownership[pKey] ?? 'faltante'
      const ench = pieceProgress.enchants[pKey] ?? 0
      if (own === 'equipado' || own === 'possuido') ownedOrEquipped += 1
      if (ench >= targetEnchant) enchantMetCount += 1
      enchantBonusTotal += calcArmorEnchantBonus(ench)
    }
    const pieceRatio = requiredPieces.length > 0 ? ownedOrEquipped / requiredPieces.length : 0
    const enchantRatio = requiredPieces.length > 0 ? enchantMetCount / requiredPieces.length : 0
    const combinedPct = Math.round((pieceRatio * 0.7 + enchantRatio * 0.3) * 100)
    const isComplete = ownedOrEquipped === requiredPieces.length && enchantMetCount === requiredPieces.length
    return {
      ownedOrEquipped,
      totalPieces: requiredPieces.length,
      missingPieces: requiredPieces.length - ownedOrEquipped,
      enchantBonusTotal,
      enchantMetCount,
      combinedPct: isComplete ? 100 : Math.min(99, combinedPct),
    }
  }, [requiredPieces, pieceProgress, set.slug, targetEnchant])

  // Craft Planner consolidated materials
  const craftPlan = useMemo(() => {
    const candidatePieces: ArmorSetPiece[] = [
      ...requiredPieces,
      ...(includeShieldInCraft && optionalShield ? [optionalShield] : []),
    ]
    const activePieces = candidatePieces.filter((p) => {
      const pKey = `${set.slug}:${p.itemId ?? p.name}`
      const explicit = selectedPieceIds[pKey]
      if (explicit === false) return false
      if (deductOwnedInCraft) {
        const own = pieceProgress.ownership[pKey] ?? 'faltante'
        if (own === 'equipado' || own === 'possuido') return false
      }
      return (p.recipes?.length ?? 0) > 0
    })

    const matMap = new Map<
      number,
      { itemId: number; name: string; count: number; iconFile: string | null; unitPrice: number | null }
    >()
    let hasProbabilistic = false
    let estimatedAdena = 0

    const chosenRecipes = activePieces.map((piece) => {
      const pKey = `${set.slug}:${piece.itemId ?? piece.name}`
      const recipes = piece.recipes ?? []
      const idx = Math.min(selectedRecipeIdx[pKey] ?? 0, Math.max(0, recipes.length - 1))
      const recipe = recipes[idx]
      if (recipe) {
        if (recipe.successRate < 100) hasProbabilistic = true
        for (const ing of recipe.ingredients) {
          const prev = matMap.get(ing.itemId)
          if (prev) {
            prev.count += ing.count
          } else {
            matMap.set(ing.itemId, {
              itemId: ing.itemId,
              name: ing.name,
              count: ing.count,
              iconFile: ing.iconFile,
              unitPrice: ing.price,
            })
          }
          if (ing.price && ing.price > 0) estimatedAdena += ing.price * ing.count
        }
      }
      return { piece, recipe, allRecipes: recipes, pKey, idx }
    })

    const materials = [...matMap.values()].sort((a, b) => b.count - a.count)
    return {
      candidatePieces,
      chosenRecipes,
      materials,
      hasProbabilistic,
      estimatedAdena,
    }
  }, [requiredPieces, optionalShield, includeShieldInCraft, deductOwnedInCraft, selectedPieceIds, selectedRecipeIdx, pieceProgress, set.slug])

  // Consolidated Farm & Drop/Spoil sources for all pieces + recipes
  const farmRows = useMemo(() => {
    const rows: Array<{
      targetType: 'Peça' | 'Recipe'
      targetId: number
      targetName: string
      npcId: number
      npcName: string
      npcLevel: number | null
      isRaidBoss: boolean
      kind: 'drop' | 'spoil'
      chancePct: number
    }> = []
    const seen = new Set<string>()
    for (const p of set.pieces) {
      for (const ds of p.dropSources ?? []) {
        const key = `p:${p.itemId}:${ds.npcId}:${ds.kind}`
        if (!seen.has(key)) {
          seen.add(key)
          rows.push({
            targetType: 'Peça',
            targetId: p.itemId ?? 0,
            targetName: p.name,
            npcId: ds.npcId,
            npcName: ds.npcName,
            npcLevel: ds.npcLevel,
            isRaidBoss: ds.isRaidBoss,
            kind: ds.kind,
            chancePct: ds.chancePct,
          })
        }
      }
      for (const rec of p.recipes ?? []) {
        for (const ds of rec.dropSources ?? []) {
          const key = `r:${rec.recipeItemId}:${ds.npcId}:${ds.kind}`
          if (!seen.has(key)) {
            seen.add(key)
            rows.push({
              targetType: 'Recipe',
              targetId: rec.recipeItemId,
              targetName: rec.recipeName,
              npcId: ds.npcId,
              npcName: ds.npcName,
              npcLevel: ds.npcLevel,
              isRaidBoss: ds.isRaidBoss,
              kind: ds.kind,
              chancePct: ds.chancePct,
            })
          }
        }
      }
    }
    return rows.sort((a, b) => b.chancePct - a.chancePct).slice(0, 40)
  }, [set])

  const compareBasePDef =
    compareTarget.totalBasePDef && compareTarget.totalBasePDef > 0
      ? compareTarget.totalBasePDef
      : computeSetPDefTotal(compareTarget, false)
  const compareWeight = compareTarget.totalWeight ?? 0

  const compareRows: StatComparisonRow[] = useMemo(() => {
    const deltaPDef = baseArmorPDef > 0 && compareBasePDef > 0 ? baseArmorPDef - compareBasePDef : null
    const deltaWeight = totalWeight > 0 && compareWeight > 0 ? totalWeight - compareWeight : null
    const leftRecipes = set.pieces.reduce((s, p) => s + (p.recipes?.length ?? 0), 0)
    const rightRecipes = compareTarget.pieces.reduce((s, p) => s + (p.recipes?.length ?? 0), 0)
    return [
      {
        label: copy.pDefBase,
        currentValue: baseArmorPDef > 0 ? `${baseArmorPDef}` : copy.compareUnavailable,
        desiredValue: compareBasePDef > 0 ? `${compareBasePDef}` : copy.compareUnavailable,
        deltaText: deltaPDef === null ? copy.compareUnavailable : deltaPDef > 0 ? `+${deltaPDef}` : `${deltaPDef}`,
        direction: deltaPDef === null ? 'unavailable' : deltaPDef > 0 ? 'positive' : deltaPDef < 0 ? 'negative' : 'neutral',
      },
      {
        label: copy.totalWeight,
        currentValue: totalWeight > 0 ? `${totalWeight.toLocaleString('pt-BR')}` : copy.compareUnavailable,
        desiredValue: compareWeight > 0 ? `${compareWeight.toLocaleString('pt-BR')}` : copy.compareUnavailable,
        deltaText: deltaWeight === null ? copy.compareUnavailable : deltaWeight < 0 ? `${deltaWeight}` : `+${deltaWeight}`,
        direction: deltaWeight === null ? 'unavailable' : deltaWeight < 0 ? 'positive' : deltaWeight > 0 ? 'negative' : 'neutral',
      },
      {
        label: copy.recipesLinked,
        currentValue: `${leftRecipes}`,
        desiredValue: `${rightRecipes}`,
        deltaText: leftRecipes === rightRecipes ? copy.compareEqual : `${leftRecipes - rightRecipes > 0 ? '+' : ''}${leftRecipes - rightRecipes}`,
        direction: leftRecipes === rightRecipes ? 'neutral' : leftRecipes > rightRecipes ? 'positive' : 'negative',
      },
      {
        label: copy.enchant6Bonus,
        currentValue: set.enchantBonuses[0] ?? copy.compareUnavailable,
        desiredValue: compareTarget.enchantBonuses[0] ?? copy.compareUnavailable,
        deltaText: set.enchantBonuses.length > 0 ? '+6 C6' : copy.compareUnavailable,
        direction: set.enchantBonuses.length > 0 ? 'neutral' : 'unavailable',
      },
    ]
  }, [baseArmorPDef, compareBasePDef, totalWeight, compareWeight, set, compareTarget, copy])

  const assignToCompanion = async (kind: 'current' | 'desired') => {
    if (!user) {
      requestAuth(`vincular ${set.nameEn} ao seu personagem no Player Hub`)
      return
    }
    setSavingCompanion(true)
    try {
      const state = await fetchPlayerHubState()
      const active = state.characters.find((c) => c.id === state.profile.activeCharacterId) ?? state.characters[0]
      if (!active) {
        pushToast('Cadastre seu primeiro personagem no Player Hub para vincular este Armor Set.', {
          tone: 'info',
          actionLabel: 'Abrir Player Hub',
          route: '/companion',
        })
        return
      }
      await updatePlayerCharacter(active.id, {
        equipment: {
          ...active.equipment,
          ...(kind === 'current' ? { currentSetSlug: set.slug } : { desiredSetSlug: set.slug }),
        },
      })
      pushToast(`${set.nameEn} salvo no servidor como ${kind === 'current' ? 'Set Atual' : 'Set Desejado'} de ${active.name}.`, {
        tone: 'success',
        actionLabel: 'Player Hub',
        route: '/companion',
      })
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Não foi possível salvar no Player Hub.', { tone: 'warning' })
    } finally {
      setSavingCompanion(false)
    }
  }

  const handleDiscordShare = () => {
    const summary = `**${set.nameEn}** [${set.grade}-Grade · ${set.armorType}] | P.Def Base: ${baseArmorPDef} | Bônus: ${set.setBonuses.join('; ') || '—'} | KAOS Wiki C6`
    navigator.clipboard?.writeText(summary).catch(() => {})
    pushToast('Resumo formatado para Discord copiado para a área de transferência.', {
      tone: 'success',
      actionLabel: 'Discord Center',
      route: '/discord',
    })
  }

  return (
    <section className="kaos-set-detail" id="catalogo" aria-label={set.nameEn}>
      <div className="kaos-set-detail-topbar">
        <button type="button" className="kaos-back-link" onClick={onBackToCatalog}>
          {copy.backToCatalog}
        </button>
        <div className="kaos-set-detail-quick">
          <button type="button" className="kaos-set-btn is-primary" onClick={() => onNavigate(`/simulator?set=${set.slug}`)}>
            {copy.openSimulator}
          </button>
          <button type="button" className="kaos-set-btn" disabled={savingCompanion} onClick={() => void assignToCompanion('current')}>
            {copy.setCurrent}
          </button>
          <button type="button" className="kaos-set-btn" disabled={savingCompanion} onClick={() => void assignToCompanion('desired')}>
            {copy.setDesired}
          </button>
          <PlayerPlanActionButton
            className="kaos-set-btn"
            label="★ Favoritar"
            action={{
              kind: 'favorite',
              entityType: 'set',
              entityId: set.slug,
              label: set.nameEn,
            }}
          />
          <button type="button" className="kaos-set-btn" onClick={handleDiscordShare}>
            {copy.shareDiscord}
          </button>
        </div>
      </div>

      <header className="kaos-set-detail-hero">
        <div className="kaos-set-detail-cover">
          <EnhancedArmorIcon
            canonicalId={repPiece?.itemId ?? set.slug}
            iconKey={repPiece?.iconFile}
            name={set.nameEn}
            size={32}
          />
        </div>
        <div className="kaos-set-detail-identity">
          <div className="kaos-setcard-meta">
            <GradeBadge grade={set.grade} />
            <span className={`kaos-type-chip is-${set.armorType.toLowerCase()}`}>{set.armorType}</span>
            {set.requiredLevel && (
              <span className="kaos-level-chip">
                {copy.requiredLevel} {set.requiredLevel}+
              </span>
            )}
            {set.hasSealedVersion && (
              <div className="kaos-seal-toggle" role="group" aria-label="Seal / Unseal">
                <button
                  type="button"
                  className={viewSealed === 'unsealed' ? 'is-active' : ''}
                  onClick={() => setViewSealed('unsealed')}
                >
                  {copy.sealedStateUnsealed}
                </button>
                <button
                  type="button"
                  className={viewSealed === 'sealed' ? 'is-active' : ''}
                  onClick={() => setViewSealed('sealed')}
                >
                  {copy.sealedStateSealed}
                </button>
              </div>
            )}
          </div>
          <h2>{set.nameEn}</h2>
          <div className="kaos-set-detail-kpis">
            <div>
              <span>{copy.pDefBase}</span>
              <strong>{baseArmorPDef}</strong>
            </div>
            <div>
              <span>{copy.totalWeight}</span>
              <strong>{totalWeight > 0 ? totalWeight.toLocaleString('pt-BR') : '—'}</strong>
            </div>
            <div>
              <span>{copy.piecesCount}</span>
              <strong>
                {progressStats.ownedOrEquipped}/{progressStats.totalPieces} ({progressStats.combinedPct}%)
              </strong>
            </div>
            {shieldPDef !== null && shieldPDef > 0 && (
              <div>
                <span>{copy.optionalShieldTag}</span>
                <strong>S.Def {shieldPDef}</strong>
              </div>
            )}
          </div>
        </div>
      </header>

      <nav className="kaos-detail-tabs" role="tablist" aria-label="Seções do conjunto">
        {(
          [
            ['overview', copy.tabOverview],
            ['equipment', copy.tabEquipment],
            ['craft', copy.tabCraft],
            ['enchant', copy.tabEnchant],
            ['compare', copy.tabCompare],
            ['farm', copy.tabFarm],
          ] as Array<[SetDetailTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`kaos-detail-tab ${tab === id ? 'is-active' : ''}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      {/* TAB 1: VISÃO GERAL */}
      {tab === 'overview' && (
        <div className="kaos-detail-panel" role="tabpanel">
          <div className="kaos-overview-grid">
            <div className="kaos-overview-block">
              <h3>{copy.setBonus}</h3>
              {viewSealed === 'sealed' && set.hasSealedVersion ? (
                <p className="kaos-muted-note">
                  Equipamentos Sealed não concedem o bônus completo do conjunto até serem liberados no Blacksmith of Mammon.
                </p>
              ) : set.setBonuses.length > 0 ? (
                <ul className="kaos-bonus-list">
                  {set.setBonuses.map((b) => (
                    <li key={b} className={isPenaltyBonus(b) ? 'is-penalty' : 'is-gain'}>
                      <RichAttributeText text={b} iconSize={18} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="kaos-muted-note">
                  <RichAttributeText text={set.acisBonusSummary || 'Sem bônus adicionais registrados.'} iconSize={17} />
                </p>
              )}

              {set.shieldBonuses.length > 0 && (
                <>
                  <h4>{copy.shieldBonus}</h4>
                  <ul className="kaos-bonus-list">
                    {set.shieldBonuses.map((b) => (
                      <li key={b}>
                        <RichAttributeText text={b} iconSize={18} />
                      </li>
                    ))}
                  </ul>
                </>
              )}

              {set.enchantBonuses.length > 0 && (
                <>
                  <h4>{copy.enchant6Bonus}</h4>
                  <ul className="kaos-bonus-list">
                    {set.enchantBonuses.map((b) => (
                      <li key={b}>
                        <RichAttributeText text={b} iconSize={18} />
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>

            <div className="kaos-overview-block">
              <h3>Integrações KAOS Atlas</h3>
              <div className="kaos-integration-grid">
                <button type="button" className="kaos-set-btn" onClick={() => setTab('craft')}>
                  {copy.planCraft}
                </button>
                <button type="button" className="kaos-set-btn" onClick={() => onNavigate('/workshop')}>
                  {copy.openWorkshop}
                </button>
                <button type="button" className="kaos-set-btn" onClick={() => onNavigate('/luxury')}>
                  {copy.openLuxury}
                </button>
                <button type="button" className="kaos-set-btn" onClick={() => onNavigate('/market')}>
                  {copy.openMarket}
                </button>
                <button type="button" className="kaos-set-btn" onClick={() => onNavigate('/mechanics')}>
                  {copy.openMammon}
                </button>
                <button type="button" className="kaos-set-btn" onClick={() => onNavigate('/clan')}>
                  {copy.openClan}
                </button>
                <button
                  type="button"
                  className="kaos-set-btn"
                  onClick={() => {
                    setMapTargetName(set.nameEn)
                    setMapModalOpen(true)
                  }}
                >
                  {copy.openMapPopup}
                </button>
              </div>
            </div>
          </div>

          <details className="kaos-tech-details">
            <summary>{copy.techDetailsTitle}</summary>
            <div className="kaos-tech-body">
              <p>
                <strong>Set ID:</strong> {set.id} {set.l2SetId ? `· aCis #${set.l2SetId}` : ''}{' '}
                {set.bonusSkillRef ? `· Skill #${set.bonusSkillRef}` : ''}
              </p>
              <p>
                <strong>Fontes verificadas:</strong> {(set.sources ?? [set.sourceId]).join(' · ')}
              </p>
              <ul>
                {set.pieces.map((p) => (
                  <li key={`${set.slug}:tech:${p.itemId ?? p.name}`}>
                    #{p.itemId ?? '—'} · {p.name} · Slot: {p.slot} ({p.bodypart ?? '—'}) · {p.isOptional ? `S.Def ${p.sDef ?? p.pDef}` : `P.Def ${p.pDef}`}
                    {p.weight ? ` · Weight ${p.weight}` : ''}
                    {p.unsealFee ? ` · Unseal Mammon: ${p.unsealFee}` : ''}
                  </li>
                ))}
              </ul>
            </div>
          </details>
        </div>
      )}

      {/* TAB 2: EQUIPAMENTOS & GERENCIAMENTO */}
      {tab === 'equipment' && (
        <div className="kaos-detail-panel" role="tabpanel">
          <div className="kaos-equip-grid">
            {set.pieces.map((piece) => {
              const pKey = `${set.slug}:${piece.itemId ?? piece.name}`
              const own = pieceProgress.ownership[pKey] ?? 'faltante'
              const ench = pieceProgress.enchants[pKey] ?? 0
              const isShield = Boolean(piece.isOptional || piece.slot === 'Escudo')
              return (
                <EquipmentSlot
                  key={pKey}
                  slotLabel={piece.slot}
                  slotTag={piece.slot.slice(0, 2).toUpperCase()}
                  pieceName={piece.name}
                  itemId={piece.itemId}
                  iconKey={piece.iconFile}
                  pDef={isShield ? (piece.sDef ?? Number(piece.pDef || 0)) : Number(piece.pDef || 0)}
                  enchant={ench}
                  ownership={own}
                  sealed={set.hasSealedVersion && viewSealed === 'sealed'}
                  unsealFee={piece.unsealFee}
                  optional={isShield}
                  onEnchantChange={(val) => onUpdateEnchant(pKey, val)}
                  onOwnershipChange={(nextOwn) => onUpdateOwnership(pKey, nextOwn)}
                  onSelect={() => onNavigate(piece.itemId ? buildRoute('items', String(piece.itemId)) : '/items')}
                />
              )
            })}
          </div>
        </div>
      )}

      {/* TAB 3: RECIPES & CRAFT (PLANEJAR CRAFT DO SET) */}
      {tab === 'craft' && (
        <div className="kaos-detail-panel" role="tabpanel">
          <div className="kaos-craft-header">
            <h3>{copy.craftPlannerTitle}</h3>
            <div className="kaos-craft-toggles">
              {optionalShield && (
                <label className="kaos-check-pill">
                  <input
                    type="checkbox"
                    checked={includeShieldInCraft}
                    onChange={(e) => setIncludeShieldInCraft(e.target.checked)}
                  />
                  <span>{copy.craftIncludeShield}</span>
                </label>
              )}
              <label className="kaos-check-pill">
                <input
                  type="checkbox"
                  checked={deductOwnedInCraft}
                  onChange={(e) => setDeductOwnedInCraft(e.target.checked)}
                />
                <span>{copy.craftDeductOwned}</span>
              </label>
            </div>
          </div>

          <p className="kaos-muted-note">
            {craftPlan.hasProbabilistic ? copy.craftProbabilisticNote : copy.craftDeterministicNote}
          </p>

          {craftPlan.candidatePieces.every((p) => (p.recipes?.length ?? 0) === 0) ? (
            <p className="kaos-muted-note">{copy.craftNoRecipes}</p>
          ) : (
            <>
              <div className="kaos-craft-pieces">
                {craftPlan.candidatePieces.map((piece) => {
                  const pKey = `${set.slug}:${piece.itemId ?? piece.name}`
                  const recipes = piece.recipes ?? []
                  const isSelected = selectedPieceIds[pKey] !== false
                  const own = pieceProgress.ownership[pKey] ?? 'faltante'
                  const deducted = deductOwnedInCraft && (own === 'equipado' || own === 'possuido')
                  const idx = Math.min(selectedRecipeIdx[pKey] ?? 0, Math.max(0, recipes.length - 1))
                  const activeRec = recipes[idx]
                  return (
                    <div key={pKey} className={`kaos-craft-piece-row ${deducted || !isSelected ? 'is-muted' : ''}`}>
                      <label className="kaos-craft-piece-check">
                        <input
                          type="checkbox"
                          checked={isSelected && !deducted}
                          disabled={deducted || recipes.length === 0}
                          onChange={(e) =>
                            setSelectedPieceIds((prev) => ({ ...prev, [pKey]: e.target.checked }))
                          }
                        />
                        <ItemIcon
                          entityKind="armor-piece"
                          canonicalId={piece.itemId ?? piece.name}
                          iconKey={piece.iconFile}
                          name={piece.name}
                          size={28}
                          decorative
                        />
                        <div>
                          <strong>{piece.name}</strong>
                          <small>
                            {piece.slot}
                            {deducted ? ' · Já possuída/equipada' : ''}
                          </small>
                        </div>
                      </label>

                      <div className="kaos-craft-piece-recipe">
                        {recipes.length === 0 ? (
                          <span className="kaos-muted-note">Não fabricável (drop/loja)</span>
                        ) : (
                          <>
                            {recipes.length > 1 ? (
                              <select
                                aria-label={`Recipe para ${piece.name}`}
                                value={idx}
                                onChange={(e) =>
                                  setSelectedRecipeIdx((prev) => ({ ...prev, [pKey]: Number(e.target.value) }))
                                }
                              >
                                {recipes.map((r, rIdx) => (
                                  <option key={r.recipeItemId} value={rIdx}>
                                    {r.recipeName} ({r.successRate}%)
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="kaos-recipe-label">
                                {activeRec.recipeName} · <strong>{activeRec.successRate}%</strong> · Lv.{activeRec.craftLevel}
                              </span>
                            )}
                            <div className="kaos-craft-piece-links">
                              <button type="button" className="kaos-mini-link" onClick={() => onNavigate('/side')}>
                                Recipes Crafter
                              </button>
                              <button
                                type="button"
                                className="kaos-mini-link"
                                onClick={() => onNavigate(buildRoute('items', String(activeRec.recipeItemId)))}
                              >
                                Item #{activeRec.recipeItemId}
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>

              {craftPlan.materials.length > 0 && (
                <div className="kaos-craft-materials">
                  <div className="kaos-craft-mat-head">
                    <h4>
                      {copy.craftMaterialsTitle} ({craftPlan.materials.length})
                    </h4>
                    <div className="kaos-craft-mat-actions">
                      <button type="button" className="kaos-set-btn is-primary" onClick={() => onNavigate('/workshop')}>
                        Abrir no Craft Workshop
                      </button>
                      <button type="button" className="kaos-set-btn" onClick={() => onNavigate('/farm')}>
                        Planejar no Smart Farm
                      </button>
                    </div>
                  </div>
                  <KaosItemTable className="kaos-ed-scroll" ariaLabel="Materiais consolidados do Armor Set">
                    <thead>
                      <tr>
                        <th>Material</th>
                        <th className="is-num">Qtd.</th>
                        <th>Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {craftPlan.materials.map((m) => (
                        <tr key={m.itemId}>
                          <td>
                            <KaosItemCell
                              itemId={m.itemId}
                              name={m.name}
                              iconKey={m.iconFile}
                              iconSize={24}
                              recipeIconSize={18}
                              onOpenItem={() => onNavigate(buildRoute('items', String(m.itemId)))}
                            />
                          </td>
                          <td className="is-num">
                            <strong>{m.count.toLocaleString('pt-BR')}</strong>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="kaos-mini-link"
                              onClick={() => onNavigate('/farm')}
                            >
                              Smart Farm
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </KaosItemTable>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 4: ENCHANT */}
      {tab === 'enchant' && (
        <div className="kaos-detail-panel" role="tabpanel">
          <p className="kaos-muted-note">{copy.enchantNote}</p>
          <div className="kaos-enchant-controls">
            <label>
              {copy.enchantTargetLabel}: <strong>+{targetEnchant}</strong>
              <input
                type="range"
                min={0}
                max={16}
                value={targetEnchant}
                onChange={(e) => setTargetEnchant(Number(e.target.value))}
              />
            </label>
            <button type="button" className="kaos-set-btn is-primary" onClick={() => onNavigate(`/simulator?set=${set.slug}`)}>
              {copy.openSimulator}
            </button>
          </div>
          <div className="kaos-set-detail-kpis">
            <div>
              <span>{copy.enchantBaseLabel}</span>
              <strong>{baseArmorPDef}</strong>
            </div>
            <div>
              <span>{copy.enchantBonusLabel} (+{targetEnchant})</span>
              <strong>+{calcArmorEnchantBonus(targetEnchant) * requiredPieces.length} P.Def</strong>
            </div>
            <div>
              <span>Configurado nas peças</span>
              <strong>+{progressStats.enchantBonusTotal} P.Def</strong>
            </div>
            {shieldPDef !== null && shieldPDef > 0 && (
              <div>
                <span>Escudo Opcional (separado)</span>
                <strong>S.Def {shieldPDef}</strong>
              </div>
            )}
          </div>
          {set.enchantBonuses.length > 0 && (
            <div className="kaos-overview-block" style={{ marginTop: 14 }}>
              <h4>{copy.enchant6Bonus}</h4>
              <p className="kaos-muted-note">
                Condição C6: todas as {requiredPieces.length} peças obrigatórias em +6 ou superior ({progressStats.enchantMetCount}/{requiredPieces.length} atingidas).
              </p>
              <ul className="kaos-bonus-list">
                {set.enchantBonuses.map((b) => (
                  <li key={b}>
                    <RichAttributeText text={b} iconSize={18} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: COMPARADOR (SOB DEMANDA) */}
      {tab === 'compare' && (
        <div className="kaos-detail-panel" role="tabpanel">
          <div className="kaos-compare-bar">
            <h3>{copy.compareTitle}</h3>
            <label className="kaos-compare-select">
              <span>{copy.compareSelectLabel}</span>
              <select value={compareTarget.slug} onChange={(e) => setCompareSlug(e.target.value)}>
                {allArmorSets
                  .filter((s) => s.slug !== set.slug)
                  .map((s) => (
                    <option key={s.slug} value={s.slug}>
                      [{s.grade} · {s.armorType}] {s.nameEn}
                    </option>
                  ))}
              </select>
            </label>
          </div>

          <StatComparison rows={compareRows} />

          <div className="kaos-compare-bonuses">
            <div>
              <h4>Exclusivos de {set.nameEn}</h4>
              <ul>
                {comparison.onlyLeftBonuses.length > 0 ? (
                  comparison.onlyLeftBonuses.map((b) => (
                    <li key={b} className="is-gain">
                      <RichAttributeText text={b} iconSize={17} />
                    </li>
                  ))
                ) : (
                  <li className="kaos-muted-note">—</li>
                )}
              </ul>
            </div>
            <div>
              <h4>Exclusivos de {compareTarget.nameEn}</h4>
              <ul>
                {comparison.onlyRightBonuses.length > 0 ? (
                  comparison.onlyRightBonuses.map((b) => (
                    <li key={b} className="is-loss">
                      <RichAttributeText text={b} iconSize={17} />
                    </li>
                  ))
                ) : (
                  <li className="kaos-muted-note">—</li>
                )}
              </ul>
            </div>
          </div>

          <div className="kaos-compare-footer">
            <button type="button" className="kaos-set-btn is-primary" onClick={() => onNavigate(`/simulator?set=${set.slug}`)}>
              Simular {set.nameEn}
            </button>
            <button type="button" className="kaos-set-btn" onClick={() => onSelectSet(compareTarget.slug, 'overview')}>
              Abrir {compareTarget.nameEn}
            </button>
          </div>
        </div>
      )}

      {/* TAB 6: FARM & OBTENÇÃO */}
      {tab === 'farm' && (
        <div className="kaos-detail-panel" role="tabpanel">
          <div className="kaos-craft-mat-head">
            <h3>{copy.farmTitle}</h3>
            <div className="kaos-craft-mat-actions">
              <button type="button" className="kaos-set-btn" onClick={() => onNavigate('/farm')}>
                Smart Farm
              </button>
              <button type="button" className="kaos-set-btn" onClick={() => onNavigate('/quests')}>
                Wiki de Quests
              </button>
              <button
                type="button"
                className="kaos-set-btn"
                onClick={() => {
                  setMapTargetName(set.nameEn)
                  setMapModalOpen(true)
                }}
              >
                {copy.openMapPopup}
              </button>
            </div>
          </div>

          {farmRows.length === 0 ? (
            <p className="kaos-muted-note">{copy.farmNoDrops}</p>
          ) : (
            <div className="kaos-ed-scroll">
              <table className="kaos-ed-table">
                <thead>
                  <tr>
                    <th>Tipo</th>
                    <th>Alvo</th>
                    <th>Monstro</th>
                    <th>Nv.</th>
                    <th>Método</th>
                    <th>Chance</th>
                  </tr>
                </thead>
                <tbody>
                  {farmRows.map((r, idx) => (
                    <tr key={`${r.targetId}:${r.npcId}:${r.kind}:${idx}`}>
                      <td>{r.targetType}</td>
                      <td>
                        <a
                          href={buildRoute('items', String(r.targetId))}
                          onClick={(e) => {
                            e.preventDefault()
                            onNavigate(buildRoute('items', String(r.targetId)))
                          }}
                        >
                          {r.targetName}
                        </a>
                      </td>
                      <td>
                        <a
                          href={buildRoute('monsters', String(r.npcId))}
                          onClick={(e) => {
                            e.preventDefault()
                            onNavigate(buildRoute('monsters', String(r.npcId)))
                          }}
                        >
                          {r.npcName}
                        </a>
                      </td>
                      <td>{r.npcLevel ?? '—'}</td>
                      <td>{r.kind === 'spoil' ? 'Spoil' : 'Drop'}</td>
                      <td>{r.chancePct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <ContextualMapModal
        open={mapModalOpen}
        title={`Mapa de Obtenção — ${mapTargetName}`}
        subtitle={`Locais de farm e obtenção relacionados a ${set.nameEn} (Interlude C6)`}
        layers={['monsters', 'drop', 'spoil', 'recipes']}
        fullMapHref="/map"
        onClose={() => setMapModalOpen(false)}
        onNavigate={onNavigate}
      />
    </section>
  )
}
