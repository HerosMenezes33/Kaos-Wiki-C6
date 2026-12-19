import { ShareTriggerButton } from '../../components/ShareTriggerButton'
import { RecipePercentIcon } from '../../components/tables/KaosItemTableKit'
import {
  AcquisitionMethodBadge,
  EnhancedArmorIcon,
  ClanReputationAmount,
  GradeBadge,
  ItemIcon,
  RichAttributeText,
} from '../../components/visual/KaosVisualKit'
import { useI18n } from '../../lib/i18nContext'
import { buildRoute } from '../../lib/router'
import { computeSetPDefTotal } from '../../services/setsData'
import type { ArmorSetPiece, ArmorSetRecord } from '../../types/sets'
import type { SetsCopy } from './setsI18n'

export interface ArmorSetCardProps {
  set: ArmorSetRecord
  copy: SetsCopy
  onViewDetails: (set: ArmorSetRecord) => void
  onCompare: (set: ArmorSetRecord) => void
  onPlanCraft: (set: ArmorSetRecord) => void
  onInspectAcquisition?: (set: ArmorSetRecord) => void
  onInspectPieceRecipe?: (set: ArmorSetRecord, piece: ArmorSetPiece) => void
  onZoomSetImage?: (set: ArmorSetRecord) => void
  onNavigate: (to: string) => void
}

export function isPenaltyBonus(text: string): boolean {
  if (/(probability|chance|resistance|penalty|damage|consumption)\s*[-+]/i.test(text) && !/evasion\s*-/i.test(text)) {
    return false
  }
  return /\b(STR|DEX|CON|INT|WIT|MEN|Evasion|P\.?\s*Atk|M\.?\s*Atk|P\.?\s*Def|M\.?\s*Def|Speed|HP|MP)\s*-\d+/i.test(text)
}

export function pickRepresentativePiece(set: ArmorSetRecord): ArmorSetPiece | undefined {
  return (
    set.pieces.find((p) => p.slot.toLowerCase().includes('peito') || p.slot.toLowerCase().includes('full')) ??
    set.pieces.find((p) => p.slot.toLowerCase().includes('cabe')) ??
    set.pieces[0]
  )
}

const ARMOR_MASTERY_META: Record<
  'Heavy' | 'Light' | 'Robe',
  { skillName: string; skillIds: string; iconSrc: string; desc: string }
> = {
  Heavy: {
    skillName: 'Heavy Armor Mastery',
    skillIds: 'IDs 231/232 (conforme classe C6)',
    iconSrc: '/assets/skills/skill0231.png',
    desc: 'Skill passiva de domínio de Heavy Armor (distinta de Grade Expertise). Clique para ver detalhes em Skills.',
  },
  Light: {
    skillName: 'Light Armor Mastery',
    skillIds: 'IDs 227/233/236 (conforme classe C6)',
    iconSrc: '/assets/skills/skill0227.png',
    desc: 'Skill passiva de domínio de Light Armor (distinta de Grade Expertise). Clique para ver detalhes em Skills.',
  },
  Robe: {
    skillName: 'Robe Mastery',
    skillIds: 'IDs 234/235 (conforme classe C6)',
    iconSrc: '/assets/skills/skill0234.png',
    desc: 'Skill passiva de domínio de Robe (distinta de Grade Expertise). Clique para ver detalhes em Skills.',
  },
}

export function ArmorSetCard({
  set,
  copy,
  onViewDetails,
  onCompare,
  onPlanCraft,
  onInspectAcquisition,
  onInspectPieceRecipe,
  onZoomSetImage,
  onNavigate,
}: ArmorSetCardProps) {
  const { locale } = useI18n()
  const repPiece = pickRepresentativePiece(set)
  const requiredPieces = set.pieces.filter((p) => !p.isOptional && p.slot !== 'Escudo')
  const optionalShield = set.pieces.find((p) => p.isOptional || p.slot === 'Escudo') ?? null
  const basePDef = set.totalBasePDef && set.totalBasePDef > 0 ? set.totalBasePDef : computeSetPDefTotal(set, false)
  const totalWeight = set.totalWeight ?? requiredPieces.reduce((sum, p) => sum + (p.weight ?? 0), 0)
  const recipeCount = set.pieces.reduce((sum, p) => sum + (p.recipes?.length ?? 0), 0)
  const isCraftable = recipeCount > 0 && set.isCraftable !== false
  const acq = set.acquisition

  const handlePieceRecipe = (piece: ArmorSetPiece) => {
    if (onInspectPieceRecipe) {
      onInspectPieceRecipe(set, piece)
    } else {
      onPlanCraft(set)
    }
  }

  return (
    <article className={`kaos-setcard is-type-${set.armorType.toLowerCase()}`} data-grade={set.grade} data-type={set.armorType}>
      <header className="kaos-setcard-head">
        <div className="kaos-setcard-titlewrap">
          <h3 className="kaos-setcard-title">
            <a
              href={buildRoute('sets', set.slug)}
              onClick={(e) => {
                e.preventDefault()
                onViewDetails(set)
              }}
            >
              {set.nameEn}
            </a>
          </h3>
          <div className="kaos-setcard-meta">
            <GradeBadge grade={set.grade} size={24} />
            {(() => {
              const mastery = ARMOR_MASTERY_META[set.armorType as 'Heavy' | 'Light' | 'Robe']
              return mastery ? (
                <button
                  type="button"
                  className={`kaos-setcard-mastery-btn kaos-type-chip is-${set.armorType.toLowerCase()}`}
                  title={`${mastery.skillName} · ${mastery.skillIds} — ${mastery.desc}`}
                  onClick={() => onNavigate(`/skills?q=${encodeURIComponent(mastery.skillName)}`)}
                >
                  <img src={mastery.iconSrc} alt="" aria-hidden="true" width={24} height={24} decoding="async" />
                  <span>{set.armorType}</span>
                </button>
              ) : (
                <span className={`kaos-type-chip is-${set.armorType.toLowerCase()}`}>{set.armorType}</span>
              )
            })()}
            <span className="kaos-setcard-pieces-meta">
              {requiredPieces.length} {copy.piecesCount}
              {optionalShield ? ` ${copy.optionalShieldTag}` : ''}
            </span>
          </div>
        </div>
        <button
          type="button"
          className="kaos-setcard-cover"
          title={`Ampliar visual de ${set.nameEn}`}
          aria-label={`Ampliar imagem de ${set.nameEn}`}
          onClick={() => (onZoomSetImage ? onZoomSetImage(set) : onViewDetails(set))}
        >
          <EnhancedArmorIcon
            canonicalId={repPiece?.itemId ?? set.slug}
            iconKey={repPiece?.iconFile}
            name={set.nameEn}
            size={64}
            decorative
          />
        </button>
      </header>

      {/* P.Def, Peso e Recipes (ou CRP / método de obtenção) em uma única linha compacta */}
      <div className="kaos-setcard-stats-inline">
        <span className="kaos-stat-inline">
          <small>{copy.pDefBase}</small>
          <strong>{basePDef > 0 ? basePDef : '—'}</strong>
        </span>
        <span className="kaos-stat-dot" aria-hidden="true">·</span>
        <span className="kaos-stat-inline">
          <small>{copy.totalWeight}</small>
          <strong>{totalWeight > 0 ? totalWeight.toLocaleString(locale) : '—'}</strong>
        </span>
        {recipeCount > 0 ? (
          <>
            <span className="kaos-stat-dot" aria-hidden="true">·</span>
            <span className="kaos-stat-inline is-craft">
              <strong>
                {recipeCount} {copy.recipesLinked}
              </strong>
            </span>
          </>
        ) : acq?.totalCrp ? (
          <>
            <span className="kaos-stat-dot" aria-hidden="true">·</span>
            <ClanReputationAmount amount={acq.totalCrp} size={18} locale={locale} />
          </>
        ) : acq ? (
          <>
            <span className="kaos-stat-dot" aria-hidden="true">·</span>
            <AcquisitionMethodBadge method={acq.method} locale={locale} />
          </>
        ) : null}
      </div>

      {/* Equipamentos compactos em linha única com ícone de receita interativo (porcentagem incorporada ao PNG) */}
      <ul className="kaos-setcard-pieces">
        {set.pieces.map((piece) => {
          const sortedRecipes = [...(piece.recipes ?? [])].sort((a, b) =>
            b.successRate !== a.successRate ? b.successRate - a.successRate : a.recipeItemId - b.recipeItemId,
          )
          const primaryRecipe = sortedRecipes[0] ?? null
          const isShield = Boolean(piece.isOptional || piece.slot === 'Escudo')
          const itemHref = piece.itemId ? buildRoute('items', String(piece.itemId)) : '/items'
          return (
            <li
              key={`${set.slug}:${piece.itemId ?? piece.name}`}
              className={`kaos-setcard-piece ${isShield ? 'is-optional' : ''}`}
            >
              {/* 1. Ícones originais das receitas com porcentagem incorporada (100% primeiro, 60% depois) */}
              {primaryRecipe ? (
                <div className="kaos-piece-recipe-wrap" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  {sortedRecipes.map((rec) => (
                    <div key={rec.recipeItemId} className="kaos-piece-recipe-item">
                      <button
                        type="button"
                        className="kaos-piece-recipe-btn"
                        aria-label={`${rec.recipeName} (${rec.successRate}% · Craft Lv.${rec.craftLevel})`}
                        onClick={() => handlePieceRecipe(piece)}
                      >
                        <RecipePercentIcon
                          recipeItemId={rec.recipeItemId}
                          recipeName={rec.recipeName}
                          iconFile={rec.iconFile}
                          successRate={rec.successRate}
                          size={34}
                        />
                      </button>
                      <div className="kaos-recipe-tooltip" role="tooltip">
                        <div className="kaos-recipe-tooltip-head">
                          <RecipePercentIcon
                            recipeItemId={rec.recipeItemId}
                            recipeName={rec.recipeName}
                            iconFile={rec.iconFile}
                            successRate={rec.successRate}
                            size={28}
                          />
                          <div>
                            <strong>{rec.recipeName}</strong>
                            <span>
                              {rec.successRate}% · Craft Lv.{rec.craftLevel}
                            </span>
                          </div>
                        </div>
                        {rec.ingredients.length > 0 && (
                          <ul className="kaos-recipe-tooltip-mats">
                            {rec.ingredients.slice(0, 6).map((ing) => (
                              <li key={ing.itemId}>
                                <ItemIcon
                                  entityKind="item"
                                  canonicalId={ing.itemId}
                                  iconKey={ing.iconFile}
                                  name={ing.name}
                                  size={16}
                                  decorative
                                />
                                <span className="kaos-tt-mat-name">{ing.name}</span>
                                <strong>×{ing.count.toLocaleString('pt-BR')}</strong>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}

              {/* 2. Ícone original + Nome do equipamento (clicáveis para Wiki de Itens C6) */}
              <a
                className="kaos-piece-link"
                href={itemHref}
                title={`${piece.name} · ${piece.slot}${piece.weight ? ` · ${piece.weight.toLocaleString('pt-BR')} wt` : ''}`}
                onClick={(e) => {
                  e.preventDefault()
                  onNavigate(itemHref)
                }}
              >
                <ItemIcon
                  entityKind="armor-piece"
                  canonicalId={piece.itemId ?? piece.name}
                  iconKey={piece.iconFile}
                  name={piece.name}
                  size={40}
                  decorative
                />
                <span className="kaos-piece-name">{piece.name}</span>
                <span className="sr-only"> ({piece.slot})</span>
              </a>

              {/* 3. Símbolo da Grade + P.Def/S.Def */}
              <div className="kaos-piece-right">
                <GradeBadge grade={set.grade} compact />
                <span className="kaos-piece-pdef" title={isShield ? 'Shield Defense' : 'Physical Defense'}>
                  {isShield ? 'S' : 'P'} <strong>{piece.sDef ?? piece.pDef}</strong>
                </span>
              </div>
            </li>
          )
        })}
      </ul>

      {/* Bônus e penalidades compactos — SEMPRE abaixo das peças (Seção 09) */}
      <div className="kaos-setcard-bonuses" data-position="below-pieces">
        {set.setBonuses.length > 0 && (
          <div className="kaos-bonus-line is-primary">
            <span className="kaos-bonus-label">{copy.setBonus}:</span>
            <span className="kaos-bonus-values">
              {set.setBonuses.map((b) => (
                <span key={b} className={isPenaltyBonus(b) ? 'is-penalty' : 'is-gain'}>
                  <RichAttributeText text={b} iconSize={17} locale={locale} />
                </span>
              ))}
            </span>
          </div>
        )}
        {set.shieldBonuses.length > 0 && (
          <div className="kaos-bonus-line is-shield">
            <span className="kaos-bonus-label">{copy.shieldBonus}:</span>
            <span className="kaos-bonus-values">
              {set.shieldBonuses.map((b) => (
                <span key={b}>
                  <RichAttributeText text={b} iconSize={17} locale={locale} />
                </span>
              ))}
            </span>
          </div>
        )}
        {set.enchantBonuses.length > 0 && (
          <div className="kaos-bonus-line is-enchant">
            <span className="kaos-bonus-label">{copy.enchant6Bonus}:</span>
            <span className="kaos-bonus-values">
              {set.enchantBonuses.map((b) => (
                <span key={b}>
                  <RichAttributeText text={b} iconSize={17} locale={locale} />
                </span>
              ))}
            </span>
          </div>
        )}
      </div>

      <footer className="kaos-setcard-actions">
        <button type="button" className="kaos-set-btn is-primary" onClick={() => onViewDetails(set)}>
          {copy.viewDetails}
        </button>
        <button type="button" className="kaos-set-btn" onClick={() => onCompare(set)}>
          {copy.compare}
        </button>
        {isCraftable ? (
          <button type="button" className="kaos-set-btn" onClick={() => onPlanCraft(set)}>
            {copy.planCraft}
          </button>
        ) : (
          <button
            type="button"
            className="kaos-set-btn is-obtain"
            data-testid={`set-how-to-obtain-${set.slug}`}
            onClick={() => (onInspectAcquisition ? onInspectAcquisition(set) : onViewDetails(set))}
          >
            {copy.howToObtain}
          </button>
        )}
        <ShareTriggerButton
          compact
          context={{
            entityType: 'armor-set',
            entityId: set.slug,
            title: set.nameEn,
            description: `${set.nameEn} (${set.grade}-Grade · ${set.armorType}) · P.Def ${basePDef} · ${set.setBonuses.join(' | ')}`,
            canonicalPath: `/sets/${set.slug}`,
            grade: set.grade,
            iconPath: repPiece?.iconFile ? `/api/assets/icon/${repPiece.iconFile}` : undefined,
            highlights: [
              `Grade: ${set.grade}`,
              `Tipo: ${set.armorType}`,
              `P.Def: ${basePDef}`,
              ...set.setBonuses.slice(0, 3),
            ],
          }}
        />
      </footer>
    </article>
  )
}
