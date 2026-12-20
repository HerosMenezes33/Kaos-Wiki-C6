import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { resolveShortLang, type ShortLang } from '../../lib/heroAndPortalI18n'
import { calculateXpJourney } from '../../lib/xpCurveC6'
import { compareTeleportRoutes, INTERLUDE_TELEPORT_NODES } from '../../lib/teleportPlanner'
import { fetchShareSnapshot, resolveGradeColorInt, type PersistedShareSnapshot } from '../../lib/shareEmbedEngine'

const L2ModelViewer3D = lazy(() =>
  import('../../components/visual/L2ModelViewer3D').then((m) => ({ default: m.L2ModelViewer3D })),
)

interface EmbedWidgetViewProps {
  entityType: string
  entityOrShareId: string
}

const EMBED_COPY: Record<
  ShortLang,
  {
    loading: string
    unavailable: string
    fromLevel: string
    toLevel: string
    xpRate: string
    xpRemaining: string
    origin: string
    destination: string
    cheapestCost: string
    hops: string
    footerPrivacy: string
    loading3d: string
  }
> = {
  pt: {
    loading: 'Carregando widget verificado…',
    unavailable: 'Widget indisponível',
    fromLevel: 'Nível Atual',
    toLevel: 'Nível Alvo',
    xpRate: 'Rate XP (×)',
    xpRemaining: 'XP Restante C6',
    origin: 'Origem',
    destination: 'Destino',
    cheapestCost: 'Menor custo',
    hops: 'saltos',
    footerPrivacy: 'Zero cookies privados · Público',
    loading3d: 'Carregando modelo 3D…',
  },
  en: {
    loading: 'Loading verified widget…',
    unavailable: 'Widget unavailable',
    fromLevel: 'Current Level',
    toLevel: 'Target Level',
    xpRate: 'XP Rate (×)',
    xpRemaining: 'Remaining XP C6',
    origin: 'Origin',
    destination: 'Destination',
    cheapestCost: 'Lowest cost',
    hops: 'hops',
    footerPrivacy: 'Zero private cookies · Public',
    loading3d: 'Loading 3D model…',
  },
  ru: {
    loading: 'Загрузка проверенного виджета…',
    unavailable: 'Виджет недоступен',
    fromLevel: 'Текущий ур.',
    toLevel: 'Целевой ур.',
    xpRate: 'Рейт XP (×)',
    xpRemaining: 'Осталось XP C6',
    origin: 'Откуда',
    destination: 'Куда',
    cheapestCost: 'Мин. стоимость',
    hops: 'переходов',
    footerPrivacy: 'Без приватных cookie · Публичный',
    loading3d: 'Загрузка 3D-модели…',
  },
  es: {
    loading: 'Cargando widget verificado…',
    unavailable: 'Widget no disponible',
    fromLevel: 'Nivel Actual',
    toLevel: 'Nivel Objetivo',
    xpRate: 'Rate XP (×)',
    xpRemaining: 'XP Restante C6',
    origin: 'Origen',
    destination: 'Destino',
    cheapestCost: 'Menor costo',
    hops: 'saltos',
    footerPrivacy: 'Cero cookies privadas · Público',
    loading3d: 'Cargando modelo 3D…',
  },
}

export function EmbedWidgetView({ entityType, entityOrShareId }: EmbedWidgetViewProps) {
  const qs = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams()
  const layout = qs.get('layout') || 'card'
  const themeParam = qs.get('theme') || 'dark'
  const langParam = qs.get('lang') || 'pt-BR'
  const showImages = qs.get('img') !== '0'
  const interactive = qs.get('interactive') !== '0'
  const compact = qs.get('compact') === '1' || layout === 'compact'
  const t = EMBED_COPY[resolveShortLang(langParam)]

  const [snapshot, setSnapshot] = useState<PersistedShareSnapshot | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(entityOrShareId.startsWith('sh_'))

  // Interactive widget mini-states (for standalone interactive calculators inside iframes!)
  const [xpFrom, setXpFrom] = useState(40)
  const [xpTo, setXpTo] = useState(76)
  const [xpRate, setXpRate] = useState(1)
  const [tpFrom, setTpFrom] = useState('giran')
  const [tpTo, setTpTo] = useState('goddard')

  const xpResult = useMemo(
    () => calculateXpJourney({ fromLevel: xpFrom, fromPct: 0, toLevel: xpTo, serverXpRate: xpRate, xpPerMob: 10000, killsPerMinute: 4 }),
    [xpFrom, xpTo, xpRate],
  )
  const tpResult = useMemo(() => compareTeleportRoutes(tpFrom, tpTo, { playerLevel: 76 }), [tpFrom, tpTo])

  useEffect(() => {
    const resolved =
      themeParam === 'light'
        ? 'light'
        : themeParam === 'auto' && typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: light)').matches
          ? 'light'
          : 'dark'
    document.documentElement.setAttribute('data-theme', resolved)
    document.documentElement.lang = langParam
  }, [themeParam, langParam])

  useEffect(() => {
    if (!entityOrShareId.startsWith('sh_')) return
    let active = true
    setLoading(true)
    fetchShareSnapshot(entityOrShareId, true)
      .then((snap) => {
        if (active) {
          setSnapshot(snap)
          // Hydrate interactive widget defaults from snapshot state when available
          const st = snap.state || {}
          if (typeof st.fromLevel === 'number') setXpFrom(st.fromLevel)
          if (typeof st.toLevel === 'number') setXpTo(st.toLevel)
          if (typeof st.rate === 'number') setXpRate(st.rate)
          if (typeof st.origin === 'string') setTpFrom(st.origin)
          if (typeof st.destination === 'string') setTpTo(st.destination)
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : t.unavailable)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [entityOrShareId])

  const effectiveType = snapshot?.entityType || entityType
  const gradeHex = `#${resolveGradeColorInt(snapshot?.grade).toString(16).padStart(6, '0')}`
  const stateEntries = useMemo(() => {
    if (!snapshot?.state) return []
    return Object.entries(snapshot.state)
      .filter(([, v]) => typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean')
      .slice(0, layout === 'detailed' || layout === 'full' ? 10 : 4)
  }, [snapshot?.state, layout])

  const fullHref = snapshot
    ? `${snapshot.canonicalPath}${snapshot.canonicalPath.includes('?') ? '&' : '?'}share=${encodeURIComponent(snapshot.shareId)}`
    : effectiveType === 'xp-curve'
      ? '/xp-curve'
      : effectiveType === 'teleport-cost'
        ? '/teleport-cost'
        : effectiveType === 'model'
          ? '/encyclopedia'
          : '/portal'

  return (
    <div
      className={`kaos-embed-shell is-${layout} ${compact ? 'is-compact' : ''}`}
      data-testid="kaos-embed-widget"
      style={{ borderTop: `3px solid ${gradeHex}` }}
    >
      <header className="kaos-embed-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          {showImages && snapshot?.iconPath && (
            <img
              src={snapshot.iconPath}
              alt=""
              width={compact ? 28 : 40}
              height={compact ? 28 : 40}
              style={{ borderRadius: 6, objectFit: 'contain', flexShrink: 0 }}
            />
          )}
          <div style={{ minWidth: 0 }}>
            <span className="eyebrow">
              KAOS WIKI EMBED · INTERLUDE C6 · {(snapshot?.mode || 'live').toUpperCase()}
              {snapshot?.grade ? ` · ${snapshot.grade}-GRADE` : ''}
            </span>
            <h1>{snapshot?.title || `KAOS Wiki — ${effectiveType.toUpperCase()}`}</h1>
          </div>
        </div>
        <a className="kaos-embed-open-link" href={fullHref} target="_blank" rel="noopener noreferrer">
          KAOS Wiki ↗
        </a>
      </header>

      {loading ? (
        <p className="window-note">{t.loading}</p>
      ) : error ? (
        <div className="cp-gap-alert" role="alert">
          <strong>{t.unavailable}:</strong> {error}
        </div>
      ) : (
        <div className="kaos-embed-body">
          {snapshot?.description && !compact && <p className="kaos-embed-desc">{snapshot.description}</p>}

          {snapshot?.highlights && snapshot.highlights.length > 0 && (
            <div className="kaos-embed-highlights">
              {snapshot.highlights.map((h) => (
                <span key={h} className="mini-tag gold">{h}</span>
              ))}
            </div>
          )}

          {!compact && stateEntries.length > 0 && (
            <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8, margin: '10px 0 0' }}>
              {stateEntries.map(([k, v]) => (
                <div key={k} style={{ padding: '6px 9px', borderRadius: 6, background: 'rgba(112,168,224,0.08)', border: '1px solid rgba(112,168,224,0.18)' }}>
                  <dt style={{ fontSize: 10, textTransform: 'uppercase', opacity: 0.72 }}>{k}</dt>
                  <dd style={{ margin: 0, fontSize: 12.5, fontWeight: 700 }}>{String(v)}</dd>
                </div>
              ))}
            </dl>
          )}

          {/* Interactive Calculator Embed: XP Curve */}
          {interactive && effectiveType === 'xp-curve' && (
            <div className="kaos-embed-interactive-box">
              <div className="form-grid-2">
                <label className="kaos-field">
                  <span>{t.fromLevel}</span>
                  <input type="number" min={1} max={80} value={xpFrom} onChange={(e) => setXpFrom(Number(e.target.value) || 1)} />
                </label>
                <label className="kaos-field">
                  <span>{t.toLevel}</span>
                  <input type="number" min={1} max={80} value={xpTo} onChange={(e) => setXpTo(Number(e.target.value) || 80)} />
                </label>
                <label className="kaos-field">
                  <span>{t.xpRate}</span>
                  <input type="number" min={0.5} max={1000} step={0.5} value={xpRate} onChange={(e) => setXpRate(Math.max(0.5, Number(e.target.value) || 1))} />
                </label>
                <div className="kaos-field">
                  <span>{t.xpRemaining}</span>
                  <strong>{xpResult.xpRemainingBase.toLocaleString(langParam)} XP</strong>
                </div>
              </div>
            </div>
          )}

          {/* Interactive Calculator Embed: Teleport Cost */}
          {interactive && effectiveType === 'teleport-cost' && (
            <div className="kaos-embed-interactive-box">
              <div className="form-grid-2">
                <label className="kaos-field">
                  <span>{t.origin}</span>
                  <select value={tpFrom} onChange={(e) => setTpFrom(e.target.value)}>
                    {INTERLUDE_TELEPORT_NODES.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
                  </select>
                </label>
                <label className="kaos-field">
                  <span>{t.destination}</span>
                  <select value={tpTo} onChange={(e) => setTpTo(e.target.value)}>
                    {INTERLUDE_TELEPORT_NODES.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
                  </select>
                </label>
              </div>
              <p style={{ marginTop: 8, fontSize: 13 }}>
                {t.cheapestCost}: <strong>{tpResult.cheapest.totalCostAdena.toLocaleString(langParam)} Adena</strong> ({tpResult.cheapest.hops} {t.hops})
              </p>
            </div>
          )}

          {/* Interactive 3D Model Embed (item) */}
          {interactive && effectiveType === 'model' && /^\d+$/.test(entityOrShareId) && (
            <Suspense fallback={<p className="window-note">{t.loading3d}</p>}>
              <L2ModelViewer3D mode="item" itemId={Number(entityOrShareId)} height={260} />
            </Suspense>
          )}

          {/* Interactive 3D Character Embed (character) */}
          {interactive && effectiveType === 'character' && (
            <Suspense fallback={<p className="window-note">{t.loading3d}</p>}>
              <L2ModelViewer3D
                mode="character"
                raceKey={entityOrShareId}
                armorIds={qs.get('armorIds')?.split(',').filter(Boolean).map(Number) ?? undefined}
                weaponId={qs.get('weaponId') ? Number(qs.get('weaponId')) : undefined}
                height={260}
              />
            </Suspense>
          )}
        </div>
      )}

      <footer className="kaos-embed-foot">
        <span>KAOS Wiki · Lineage II Interlude C6 · {snapshot?.dataVersion || 'interlude-c6-v1'}</span>
        <span>{t.footerPrivacy}</span>
      </footer>
    </div>
  )
}
