import { useMemo, useState } from 'react'
import { ShareTriggerButton } from '../../components/ShareTriggerButton'
import { GradeBadge } from '../../components/visual/KaosVisualKit'
import { useI18n } from '../../lib/i18nContext'
import { calculateXpJourney, INTERLUDE_C6_XP_TABLE, LEVEL_80_TOTAL_XP } from '../../lib/xpCurveC6'

interface XpCurveToolProps {
  onNavigate: (to: string) => void
}

export function XpCurveTool({ onNavigate }: XpCurveToolProps) {
  const { locale } = useI18n()
  const lang = locale.startsWith('en') ? 'en' : locale.startsWith('ru') ? 'ru' : locale.startsWith('es') ? 'es' : 'pt'

  const [fromLevel, setFromLevel] = useState(40)
  const [fromPct, setFromPct] = useState(0)
  const [toLevel, setToLevel] = useState(76)
  const [serverXpRate, setServerXpRate] = useState(1)
  const [xpPerMobStr, setXpPerMobStr] = useState('12000')
  const [killsPerMinStr, setKillsPerMinStr] = useState('4')
  const [gradeFilter, setGradeFilter] = useState<'ALL' | 'NG' | 'D' | 'C' | 'B' | 'A' | 'S'>('ALL')

  const journey = useMemo(
    () =>
      calculateXpJourney({
        fromLevel,
        fromPct,
        toLevel,
        serverXpRate,
        xpPerMob: xpPerMobStr.trim() ? Number(xpPerMobStr) : null,
        killsPerMinute: killsPerMinStr.trim() ? Number(killsPerMinStr) : null,
      }),
    [fromLevel, fromPct, toLevel, serverXpRate, xpPerMobStr, killsPerMinStr],
  )

  const tableRows = useMemo(
    () => INTERLUDE_C6_XP_TABLE.filter((r) => gradeFilter === 'ALL' || r.gradeMilestone === gradeFilter),
    [gradeFilter],
  )

  // Offline SVG progression path (log scale for clean visual legibility across 0 -> 4.2B XP)
  const svgPoints = useMemo(() => {
    const maxLog = Math.log10(LEVEL_80_TOTAL_XP + 1)
    return INTERLUDE_C6_XP_TABLE.map((r, i) => {
      const x = 36 + (i / 79) * 644
      const y = 160 - (Math.log10(r.totalXp + 1) / maxLog) * 140
      return `${x.toFixed(1)},${y.toFixed(1)}`
    }).join(' ')
  }, [])

  return (
    <div className="companion-page" id="catalogo">
      <section className="companion-banner">
        <div>
          <span className="eyebrow">L2T-012 · XP CURVE ENGINE · TABELA RETAIL INTERLUDE C6 VERIFICADA (NV. 1–80)</span>
          <h2>
            {lang === 'en'
              ? 'Interlude C6 XP Curve & Leveling Calculator'
              : lang === 'ru'
                ? 'Таблица опыта (XP Curve) и калькулятор прокачки Interlude C6'
                : lang === 'es'
                  ? 'Curva de XP y Calculadora de Progresión Interlude C6'
                  : 'Curva de XP & Calculadora de Evolução (Interlude C6)'}
          </h2>
          <p>Tabela oficial verificada de experiência cumulativa Interlude C6 (Nv. 1 até Nv. 80 = 4.200.000.000 XP), com cálculo de abates e tempo estimado integrados ao Smart Farm.</p>
        </div>
        <div className="companion-banner-actions">
          <button type="button" className="pill is-active" onClick={() => onNavigate('/farm')}>
            Smart Farm Spots
          </button>
          <button type="button" className="pill" onClick={() => onNavigate('/mob-comparator')}>
            Mob Comparator
          </button>
          <button type="button" className="pill" onClick={() => onNavigate('/simulator')}>
            Build Forge
          </button>
          <ShareTriggerButton
            compact
            context={{
              entityType: 'xp-curve',
              entityId: `lv${fromLevel}-to-${toLevel}-x${serverXpRate}`,
              title: `XP Curve C6: Lv.${fromLevel} → Lv.${toLevel} (x${serverXpRate})`,
              description: `XP restante: ${journey.xpRemainingBase.toLocaleString('pt-BR')} XP · Rate x${serverXpRate}`,
              canonicalPath: '/xp-curve',
              highlights: [
                `De: Lv.${fromLevel} (${fromPct}%)`,
                `Para: Lv.${toLevel}`,
                `Rate: x${serverXpRate}`,
                `XP Restante: ${journey.xpRemainingBase.toLocaleString('pt-BR')}`,
              ],
              state: { fromLevel, fromPct, toLevel, rate: serverXpRate },
            }}
          />
        </div>
      </section>

      <div className="companion-grid">
        <section className="l2-window-box">
          <h3>Calculadora de Jornada (Nível A → Nível B)</h3>
          <div className="form-grid-2">
            <label className="kaos-field">
              <span>Nível Atual (1–80)</span>
              <input type="number" min={1} max={80} value={fromLevel} onChange={(e) => setFromLevel(Number(e.target.value) || 1)} />
            </label>
            <label className="kaos-field">
              <span>Progresso Atual (%)</span>
              <input type="number" min={0} max={99.99} step={1} value={fromPct} onChange={(e) => setFromPct(Number(e.target.value) || 0)} />
            </label>
            <label className="kaos-field">
              <span>Nível Alvo (1–80)</span>
              <input type="number" min={1} max={80} value={toLevel} onChange={(e) => setToLevel(Number(e.target.value) || 80)} />
            </label>
            <label className="kaos-field">
              <span>Rate XP do Servidor (×)</span>
              <input type="number" min={0.5} max={1000} step={0.5} value={serverXpRate} onChange={(e) => setServerXpRate(Math.max(0.5, Number(e.target.value) || 1))} />
            </label>
            <label className="kaos-field">
              <span>XP Base do Mob (x1 — opcional)</span>
              <input type="number" min={0} value={xpPerMobStr} onChange={(e) => setXpPerMobStr(e.target.value)} />
            </label>
            <label className="kaos-field">
              <span>Abates / minuto (opcional)</span>
              <input type="number" min={0} step={0.5} value={killsPerMinStr} onChange={(e) => setKillsPerMinStr(e.target.value)} />
            </label>
          </div>

          <dl className="meta-grid" style={{ marginTop: 12 }}>
            <div><dt>XP Restante</dt><dd>{journey.xpRemainingBase.toLocaleString('pt-BR')}</dd></div>
            <div><dt>XP Efetiva / Mob</dt><dd>{journey.effectiveXpPerMob !== null ? journey.effectiveXpPerMob.toLocaleString('pt-BR') : '—'}</dd></div>
            <div><dt>Mobs Estimados</dt><dd>{journey.mobsNeeded !== null ? journey.mobsNeeded.toLocaleString('pt-BR') : '—'}</dd></div>
            <div>
              <dt>Tempo Estimado</dt>
              <dd>
                {journey.estimatedMinutes !== null
                  ? `${Math.floor(journey.estimatedMinutes / 60)}h ${journey.estimatedMinutes % 60}m`
                  : '—'}
              </dd>
            </div>
          </dl>

          {journey.milestonesCrossed.length > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
              {journey.milestonesCrossed.map((m) => (
                <span key={m.level} className="mini-tag gold">
                  Nv. {m.level}: {m.label}
                </span>
              ))}
            </div>
          )}
        </section>

        <section className="l2-window-box">
          <span className="eyebrow">CURVA LOGARÍTMICA INTERLUDE C6 · 100% OFFLINE SVG</span>
          <h3>Progressão Acumulada (Lv. 1 → Lv. 80)</h3>
          <svg viewBox="0 0 700 185" style={{ width: '100%', height: 210, marginTop: 8 }} role="img" aria-label="Curva logarítmica de XP Interlude C6 níveis 1 a 80">
            <rect x="0" y="0" width="700" height="185" rx="10" fill="rgba(15,23,42,0.55)" />
            <polyline fill="none" stroke="#f59e0b" strokeWidth="3" points={svgPoints} />
            {[1, 20, 40, 52, 61, 76, 80].map((lv) => {
              const x = 36 + ((lv - 1) / 79) * 644
              return (
                <g key={lv}>
                  <line x1={x} y1="16" x2={x} y2="164" stroke="rgba(148,163,184,0.18)" strokeDasharray="3 3" />
                  <text x={x} y="178" textAnchor="middle" fill="#94a3b8" fontSize="11">Lv.{lv}</text>
                </g>
              )
            })}
          </svg>
          <p className="window-note">
            Progresso da jornada em relação ao Lv. 80: <strong>{journey.pctOfLevel80Current}%</strong> → <strong>{journey.pctOfLevel80Target}%</strong>.
          </p>
        </section>
      </div>

      <section className="l2-window-box" style={{ marginTop: 12 }}>
        <div className="window-head-row" style={{ flexWrap: 'wrap', gap: 8 }}>
          <h3>Tabela Completa de Experiência Interlude C6 ({tableRows.length} níveis)</h3>
          <div className="filter-pills">
            {(['ALL', 'NG', 'D', 'C', 'B', 'A', 'S'] as const).map((g) => (
              <button key={g} type="button" className={`pill ${gradeFilter === g ? 'is-active' : ''}`} onClick={() => setGradeFilter(g)}>
                {g === 'ALL' ? 'Todos' : g}
              </button>
            ))}
          </div>
        </div>
        <div className="kaos-item-table-wrap" style={{ marginTop: 10, maxHeight: 460, overflowY: 'auto' }}>
          <table className="kaos-item-table">
            <thead>
              <tr>
                <th>Nível</th>
                <th>Grade</th>
                <th className="is-num">XP Acumulada</th>
                <th className="is-num">XP p/ Próximo Nível</th>
                <th className="is-num">% do Lv. 80</th>
                <th>Marco Interlude C6</th>
              </tr>
            </thead>
            <tbody>
              {tableRows.map((r) => (
                <tr key={r.level}>
                  <td><strong>Lv. {r.level}</strong></td>
                  <td><GradeBadge grade={r.gradeMilestone === 'NG' ? 'No-Grade' : r.gradeMilestone} compact /></td>
                  <td className="is-num">{r.totalXp.toLocaleString('pt-BR')}</td>
                  <td className="is-num">{r.xpToNext.toLocaleString('pt-BR')}</td>
                  <td className="is-num">{r.pctOfLevel80.toFixed(2)}%</td>
                  <td>{r.professionMilestone ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
