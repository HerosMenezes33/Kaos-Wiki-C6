import { useMemo, useState } from 'react'
import { ShareTriggerButton } from '../../components/ShareTriggerButton'
import { GradeBadge } from '../../components/visual/KaosVisualKit'
import {
  AUGMENT_COST_RULES_C6,
  calculateAugmentationCost,
  filterAugmentationSkills,
  INTERLUDE_LIFE_STONES,
  LIFE_STONE_LEVELS_C6,
  type AugmentSkillC6,
  type AugmentSkillKind,
  type AugmentWeaponGrade,
  type LifeStoneTier,
} from '../../lib/augmentationEngineC6'
import { useI18n } from '../../lib/i18nContext'

interface AugmentationToolProps {
  onNavigate: (to: string) => void
}

export function AugmentationTool({ onNavigate }: AugmentationToolProps) {
  const { locale } = useI18n()
  const lang = locale.startsWith('en') ? 'en' : locale.startsWith('ru') ? 'ru' : locale.startsWith('es') ? 'es' : 'pt'

  const [weaponGrade, setWeaponGrade] = useState<AugmentWeaponGrade>('S')
  const [stoneTier, setStoneTier] = useState<LifeStoneTier>('top')
  const [stoneLevel, setStoneLevel] = useState<number>(76)
  const [attempts, setAttempts] = useState<number>(10)
  const [lsPriceStr, setLsPriceStr] = useState<string>('')
  const [gemPriceStr, setGemPriceStr] = useState<string>('')
  const [includeRemoval, setIncludeRemoval] = useState<boolean>(true)

  const [kindFilter, setKindFilter] = useState<AugmentSkillKind | 'all'>('all')
  const [catFilter, setCatFilter] = useState<AugmentSkillC6['category'] | 'all'>('all')
  const [query, setQuery] = useState<string>('')

  const activeStone = useMemo(
    () =>
      INTERLUDE_LIFE_STONES.find((s) => s.tier === stoneTier && s.level === stoneLevel) ??
      INTERLUDE_LIFE_STONES[INTERLUDE_LIFE_STONES.length - 1],
    [stoneTier, stoneLevel],
  )

  const costResult = useMemo(
    () =>
      calculateAugmentationCost({
        weaponGrade,
        attempts,
        lifeStonePriceAdena: lsPriceStr.trim() ? Number(lsPriceStr) : null,
        gemstonePriceAdena: gemPriceStr.trim() ? Number(gemPriceStr) : null,
        includeRemovalFee: includeRemoval,
      }),
    [weaponGrade, attempts, lsPriceStr, gemPriceStr, includeRemoval],
  )

  const filteredSkills = useMemo(
    () =>
      filterAugmentationSkills({
        kind: kindFilter,
        category: catFilter,
        lifeStoneLevel: stoneLevel,
        query,
      }),
    [kindFilter, catFilter, stoneLevel, query],
  )

  const pickSummary = (s: AugmentSkillC6) =>
    lang === 'en' ? s.effectSummaryEn : lang === 'ru' ? s.effectSummaryRu : lang === 'es' ? s.effectSummaryEs : s.effectSummaryPt

  return (
    <div className="companion-page" id="catalogo">
      <section className="companion-banner">
        <div>
          <span className="eyebrow">L2T-004 · AUGMENTATION ENGINE · LINEAGE II INTERLUDE C6</span>
          <h2>
            {lang === 'en'
              ? 'Weapon Augmentation C6 — Life Stones, Costs & Item Skills'
              : lang === 'ru'
                ? 'Аугментация оружия C6 — Life Stones, стоимость и умения'
                : lang === 'es'
                  ? 'Augmentation de Armas C6 — Life Stones, Costos y Skills'
                  : 'Augmentation de Armas C6 — Life Stones, Custos & Item Skills'}
          </h2>
          <p>
            {lang === 'en'
              ? 'Verified Interlude C6 Life Stone tiers (Lv.46–76), Gemstone requirements, and Active/Passive/Chance Item Skills. Exact per-skill RNG sub-table chances are transparently marked as server-dependent (never fabricated).'
              : lang === 'ru'
                ? 'Проверенные Life Stone C6 (ур. 46–76), расход Gemstone и каталог умений Active/Passive/Chance. Точные шансы выпадения честно указаны как зависящие от сервера.'
                : lang === 'es'
                  ? 'Life Stones C6 verificadas (Nv. 46–76), Gemstones requeridas y catálogo Active/Passive/Chance. Las probabilidades RNG internas nunca se fabrican.'
                  : 'Life Stones oficiais Interlude C6 (Nv. 46–76), Gemstones exigidas e catálogo de Item Skills (Active, Passive, Chance e +1 Stat). Probabilidades internas de RNG nunca são fabricadas.'}
          </p>
        </div>
        <div className="companion-banner-actions">
          <button type="button" className="pill is-active" onClick={() => onNavigate('/simulator')}>
            Build Forge (/simulator)
          </button>
          <button type="button" className="pill" onClick={() => onNavigate('/special-abilities')}>
            Special Abilities
          </button>
          <button type="button" className="pill" onClick={() => onNavigate('/encyclopedia')}>
            Enciclopédia C6
          </button>
        </div>
      </section>

      <div className="companion-grid">
        <section className="l2-window-box">
          <span className="eyebrow">PLANEJADOR DE CUSTO · ZERO PREÇOS INVENTADOS</span>
          <h3>Life Stone &amp; Gemstones por Tentativa</h3>
          <div className="form-grid-2">
            <label className="kaos-field">
              <span>Grade da Arma</span>
              <select value={weaponGrade} onChange={(e) => setWeaponGrade(e.target.value as AugmentWeaponGrade)}>
                <option value="S">S-Grade (25 Gemstone C)</option>
                <option value="A">A-Grade (20 Gemstone C)</option>
                <option value="B">B-Grade (30 Gemstone D)</option>
                <option value="C">C-Grade (20 Gemstone D)</option>
              </select>
            </label>
            <label className="kaos-field">
              <span>Categoria da Life Stone</span>
              <select value={stoneTier} onChange={(e) => setStoneTier(e.target.value as LifeStoneTier)}>
                <option value="regular">Regular Life Stone</option>
                <option value="mid">Mid-Grade Life Stone</option>
                <option value="high">High-Grade Life Stone</option>
                <option value="top">Top-Grade Life Stone</option>
              </select>
            </label>
            <label className="kaos-field">
              <span>Nível da Life Stone</span>
              <select value={stoneLevel} onChange={(e) => setStoneLevel(Number(e.target.value))}>
                {LIFE_STONE_LEVELS_C6.map((lv) => (
                  <option key={lv} value={lv}>Level {lv}</option>
                ))}
              </select>
            </label>
            <label className="kaos-field">
              <span>Quantidade de Tentativas</span>
              <input
                type="number"
                min={1}
                max={10000}
                value={attempts}
                onChange={(e) => setAttempts(Math.max(1, Number(e.target.value) || 1))}
              />
            </label>
            <label className="kaos-field">
              <span>Preço unitário Life Stone (Adena — opcional)</span>
              <input
                type="number"
                min={0}
                placeholder="Informe o preço do seu servidor"
                value={lsPriceStr}
                onChange={(e) => setLsPriceStr(e.target.value)}
              />
            </label>
            <label className="kaos-field">
              <span>Preço unitário {costResult.rule.gemstoneName} (Adena — opcional)</span>
              <input
                type="number"
                min={0}
                placeholder="Informe o preço do seu servidor"
                value={gemPriceStr}
                onChange={(e) => setGemPriceStr(e.target.value)}
              />
            </label>
          </div>
          <label className="kaos-field checkbox-inline" style={{ marginTop: 8 }}>
            <input type="checkbox" checked={includeRemoval} onChange={(e) => setIncludeRemoval(e.target.checked)} />
            <span>Incluir taxa de remoção no Blacksmith entre tentativas ({AUGMENT_COST_RULES_C6[weaponGrade].removalAdenaEstimate.toLocaleString('pt-BR')} Adena/remoção)</span>
          </label>
        </section>

        <section className="l2-window-box">
          <div className="window-head-row">
            <div>
              <span className="eyebrow">ITEM #{activeStone.itemId} · {activeStone.glowPossible ? 'BRILHO HABILITADO' : 'SEM BRILHO'}</span>
              <h3>{activeStone.name}</h3>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <GradeBadge grade={weaponGrade} />
              <ShareTriggerButton
                compact
                context={{
                  entityType: 'augmentation',
                  entityId: `${weaponGrade.toLowerCase()}-${activeStone.itemId}`,
                  title: `Augmentation C6: ${activeStone.name} (${weaponGrade}-Grade)`,
                  description: `${costResult.totalLifeStones}× ${activeStone.name} + ${costResult.totalGemstones}× ${costResult.rule.gemstoneName}`,
                  canonicalPath: '/augmentation',
                  grade: weaponGrade,
                  highlights: [
                    `Life Stones: ${costResult.totalLifeStones}×`,
                    `${costResult.rule.gemstoneName}: ${costResult.totalGemstones}×`,
                    `Remoções: ${costResult.totalRemovalAdena.toLocaleString('pt-BR')} Adena`,
                  ],
                  state: { weaponGrade, stoneId: activeStone.itemId, includeRemoval },
                }}
              />
            </div>
          </div>
          <p className="window-note">{activeStone.skillPoolLabel}</p>
          <dl className="meta-grid" style={{ marginTop: 10 }}>
            <div><dt>Life Stones</dt><dd>{costResult.totalLifeStones.toLocaleString('pt-BR')}×</dd></div>
            <div><dt>{costResult.rule.gemstoneName}</dt><dd>{costResult.totalGemstones.toLocaleString('pt-BR')}×</dd></div>
            <div><dt>Remoções (Adena)</dt><dd>{costResult.totalRemovalAdena.toLocaleString('pt-BR')}</dd></div>
            <div>
              <dt>Custo Total Estimado</dt>
              <dd>{costResult.totalEstimatedAdena !== null ? `${costResult.totalEstimatedAdena.toLocaleString('pt-BR')} Adena` : 'Aguardando preços'}</dd>
            </div>
          </dl>
          <p className="window-note" style={{ marginTop: 8 }}>
            {costResult.missingPriceReason ?? costResult.rule.notes}
          </p>
        </section>
      </div>

      <section className="l2-window-box" style={{ marginTop: 12 }}>
        <div className="window-head-row" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div>
            <span className="eyebrow">CATÁLOGO DE ITEM SKILLS INTERLUDE C6 · CLASSIFICAÇÃO DE RNG TRANSPARENTE</span>
            <h3>Skills de Augmentation Elegíveis para Nv. {stoneLevel} ({filteredSkills.length})</h3>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <select aria-label="Tipo de skill" value={kindFilter} onChange={(e) => setKindFilter(e.target.value as AugmentSkillKind | 'all')}>
              <option value="all">Todos os tipos</option>
              <option value="active">Active</option>
              <option value="passive">Passive</option>
              <option value="chance">Chance</option>
              <option value="stat">Base Stat (+1)</option>
            </select>
            <select aria-label="Categoria" value={catFilter} onChange={(e) => setCatFilter(e.target.value as AugmentSkillC6['category'] | 'all')}>
              <option value="all">Todas categorias</option>
              <option value="pvp">PvP / Olympiad</option>
              <option value="fighter">Fighter</option>
              <option value="mage">Mage</option>
              <option value="pve">PvE</option>
              <option value="utility">Utilidade</option>
              <option value="stat">Atributos (+1)</option>
            </select>
            <input
              type="search"
              placeholder="Filtrar skill (ex: Wild Magic, Might, Celestial)…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="kaos-item-table-wrap" style={{ marginTop: 10 }}>
          <table className="kaos-item-table">
            <thead>
              <tr>
                <th>Item Skill</th>
                <th>Tipo</th>
                <th>Nv. Mín. LS</th>
                <th>Efeito Interlude C6</th>
                <th>Probabilidade RNG</th>
              </tr>
            </thead>
            <tbody>
              {filteredSkills.map((sk) => (
                <tr key={sk.id}>
                  <td><strong>{sk.name}</strong></td>
                  <td><span className="mini-tag gold">{sk.kind.toUpperCase()}</span></td>
                  <td className="is-num">Lv. {sk.minLifeStoneLevel}+</td>
                  <td>{pickSummary(sk)}</td>
                  <td><span className="mini-tag" title="Probabilidades exatas variam por tabela PTS/L2J do servidor — nunca inventamos taxas">N/D · Server-specific</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
