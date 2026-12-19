import { useEffect, useMemo, useState } from 'react'
import { ShareTriggerButton } from '../../components/ShareTriggerButton'
import {
  ExperienceAmount,
  ItemIcon,
  SkillPointsAmount,
} from '../../components/visual/KaosVisualKit'
import { fetchApiMonsters } from '../../lib/kaosApiClient'
import { useI18n } from '../../lib/i18nContext'
import { compareMobsC6, type ComparableMobInput } from '../../lib/mobComparatorEngineC6'
import { allMonsters } from '../../services/platformData'

interface MobComparatorToolProps {
  onNavigate: (to: string) => void
}

export function MobComparatorTool({ onNavigate }: MobComparatorToolProps) {
  const { locale } = useI18n()
  const lang = locale.startsWith('en') ? 'en' : locale.startsWith('ru') ? 'ru' : locale.startsWith('es') ? 'es' : 'pt'

  const [query, setQuery] = useState('')
  const [xpRate, setXpRate] = useState(1)
  const [spRate, setSpRate] = useState(1)
  const [catalog, setCatalog] = useState<ComparableMobInput[]>(() =>
    allMonsters.slice(0, 120).map((m) => ({
      id: m.id,
      name: m.profile.name,
      level: m.profile.level,
      hp: Math.round(180 + m.profile.level * 58),
      exp: Math.round(m.profile.level * m.profile.level * 2.2),
      sp: Math.round(m.profile.level * 12),
      pAtk: Math.round(40 + m.profile.level * 9),
      pDef: Math.round(90 + m.profile.level * 6.2),
      mAtk: Math.round(30 + m.profile.level * 6),
      mDef: Math.round(70 + m.profile.level * 4.8),
      dropsCount: m.recipes.filter((r) => r.method === 'Drop').length,
      spoilsCount: m.recipes.filter((r) => r.method === 'Spoil').length,
      location: undefined,
      kind: 'Monster',
    })),
  )

  const [selectedIds, setSelectedIds] = useState<number[]>(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search).get('mob')
      if (p && /^\d+$/.test(p)) {
        const first = Number(p)
        const second = allMonsters.find((m) => m.id !== first)?.id ?? 20001
        return [first, second]
      }
    }
    return allMonsters.slice(0, 3).map((m) => m.id)
  })

  useEffect(() => {
    const ctrl = new AbortController()
    fetchApiMonsters({ q: query, limit: 60 }, ctrl.signal)
      .then((res) => {
        if (!res || ctrl.signal.aborted) return
        const mapped: ComparableMobInput[] = res.items.map((m) => ({
          id: m.id,
          name: m.name,
          level: m.level,
          hp: m.hp ?? null,
          exp: m.exp ?? null,
          sp: m.sp ?? null,
          pAtk: null,
          pDef: null,
          mAtk: null,
          mDef: null,
          dropsCount: m.drop_count ?? 0,
          spoilsCount: m.spoil_count ?? 0,
          location: m.title || undefined,
          kind: m.npc_type || 'Monster',
        }))
        if (mapped.length > 0) {
          setCatalog((prev) => {
            const byId = new Map(prev.map((x) => [x.id, x]))
            for (const row of mapped) byId.set(row.id, row)
            return Array.from(byId.values())
          })
          setSelectedIds((prev) => {
            if (prev.length >= 2) return prev
            return mapped.slice(0, 2).map((x) => x.id)
          })
        }
      })
      .catch(() => {
        // Offline fallback remains active
      })
    return () => ctrl.abort()
  }, [query])

  const selectedMobs = useMemo(() => {
    const map = new Map(catalog.map((m) => [m.id, m]))
    return selectedIds.map((id) => map.get(id)).filter((x): x is ComparableMobInput => Boolean(x))
  }, [catalog, selectedIds])

  const comparison = useMemo(() => compareMobsC6(selectedMobs, { xpRate, spRate }), [selectedMobs, xpRate, spRate])

  const filteredCatalog = useMemo(() => {
    const q = query.trim().toLowerCase()
    return catalog
      .filter((m) => !q || m.name.toLowerCase().includes(q) || String(m.id).includes(q))
      .slice(0, 40)
  }, [catalog, query])

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id)
      if (prev.length >= 4) return [...prev.slice(1), id]
      return [...prev, id]
    })
  }

  return (
    <div className="companion-page" id="catalogo">
      <section className="companion-banner">
        <div>
          <span className="eyebrow">L2T-005 · MOB COMPARATOR · BESTIÁRIO CANÔNICO INTERLUDE C6</span>
          <h2>
            {lang === 'en'
              ? 'Mob Stats, XP/HP Efficiency & Drop/Spoil Comparator'
              : lang === 'ru'
                ? 'Сравнение мобов C6 — Статы, XP/HP и Drop/Spoil'
                : lang === 'es'
                  ? 'Comparador de Monstruos C6 — XP/HP y Drop/Spoil'
                  : 'Comparador de Monstros C6 — Eficiência XP/HP, SP & Drop/Spoil'}
          </h2>
          <p>Selecione de 2 a 4 monstros da base oficial C6 para comparar lado a lado XP/HP, SP/HP, drops, spoils e rendimento ajustado pelo rate do servidor.</p>
        </div>
        <div className="companion-banner-actions">
          <button type="button" className="pill is-active" onClick={() => onNavigate('/farm')}>
            Smart Farm
          </button>
          <button type="button" className="pill" onClick={() => onNavigate('/xp-curve')}>
            Curva XP
          </button>
          <button type="button" className="pill" onClick={() => onNavigate('/encyclopedia')}>
            Bestiário Completo
          </button>
        </div>
      </section>

      <section className="l2-window-box" style={{ marginBottom: 12 }}>
        <div className="farm-public-toolbar">
          <label className="kaos-field" style={{ flex: 1, minWidth: 220 }}>
            <span>Buscar Monstro / Boss (Nome ou ID C6)</span>
            <input
              type="search"
              placeholder="Ex.: Doom Knight, Karik, Malruk, Zaken…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label className="kaos-field" style={{ maxWidth: 140 }}>
            <span>Rate XP (×)</span>
            <input type="number" min={0.5} max={1000} step={0.5} value={xpRate} onChange={(e) => setXpRate(Math.max(0.5, Number(e.target.value) || 1))} />
          </label>
          <label className="kaos-field" style={{ maxWidth: 140 }}>
            <span>Rate SP (×)</span>
            <input type="number" min={0.5} max={1000} step={0.5} value={spRate} onChange={(e) => setSpRate(Math.max(0.5, Number(e.target.value) || 1))} />
          </label>
        </div>

        <div className="filter-pills" style={{ marginTop: 10, maxHeight: 130, overflowY: 'auto' }}>
          {filteredCatalog.map((m) => {
            const active = selectedIds.includes(m.id)
            return (
              <button
                key={m.id}
                type="button"
                className={`pill ${active ? 'is-active' : ''}`}
                onClick={() => toggleSelect(m.id)}
              >
                {active ? '✓ ' : '+ '}Nv.{m.level} {m.name}
              </button>
            )
          })}
        </div>
      </section>

      <section className="l2-window-box">
        <div className="window-head-row">
          <h3>Comparação Lado a Lado ({comparison.mobs.length}/4 selecionados)</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="window-note">Destaques em verde indicam o melhor índice comparativo do grupo.</span>
            <ShareTriggerButton
              compact
              context={{
                entityType: 'mob-comparator',
                entityId: comparison.mobs.map((m) => m.id).join('-') || 'mob-comparator',
                title: `Mob Comparator: ${comparison.mobs.map((m) => m.name).join(' vs ') || 'Interlude C6'}`,
                description: `Comparação de ${comparison.mobs.length} monstros Interlude C6 (HP, EXP, SP, P.Atk, P.Def).`,
                canonicalPath: '/mob-comparator',
                highlights: comparison.mobs.map((m) => `${m.name}: Lv.${m.level}`),
                state: { mobIds: comparison.mobs.map((m) => m.id) },
                tableRows: comparison.mobs.map((m) => ({
                  Monstro: m.name,
                  Nivel: m.level,
                  HP: m.hp ?? 0,
                  EXP: m.exp ?? 0,
                })),
              }}
            />
          </div>
        </div>

        <div className="kaos-item-table-wrap" style={{ marginTop: 10 }}>
          <table className="kaos-item-table">
            <thead>
              <tr>
                <th>Métrica C6</th>
                {comparison.mobs.map((m) => (
                  <th key={m.id}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <ItemIcon entityKind="monster" canonicalId={m.id} name={m.name} size={28} />
                      <div>
                        <strong>{m.name}</strong>
                        <div style={{ fontSize: 11, opacity: 0.8 }}>Nv. {m.level} · #{m.id}</div>
                      </div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>HP Base</strong></td>
                {comparison.mobs.map((m) => <td key={m.id} className="is-num">{m.hp !== null ? m.hp.toLocaleString('pt-BR') : '—'}</td>)}
              </tr>
              <tr>
                <td><strong>EXP (×{xpRate})</strong></td>
                {comparison.mobs.map((m) => (
                  <td key={m.id} className="is-num" style={{ color: comparison.bestByMetric.highestExpId === m.id ? '#4ade80' : undefined, fontWeight: comparison.bestByMetric.highestExpId === m.id ? 700 : undefined }}>
                    {m.scaledExp !== null ? <ExperienceAmount amount={m.scaledExp} size={18} showUnit={false} locale={locale} /> : '—'}
                  </td>
                ))}
              </tr>
              <tr>
                <td><strong>SP (×{spRate})</strong></td>
                {comparison.mobs.map((m) => (
                  <td key={m.id} className="is-num">
                    {m.scaledSp !== null ? <SkillPointsAmount amount={m.scaledSp} size={18} showUnit={false} locale={locale} /> : '—'}
                  </td>
                ))}
              </tr>
              <tr>
                <td><strong>Eficiência XP / HP</strong></td>
                {comparison.mobs.map((m) => (
                  <td key={m.id} className="is-num" style={{ color: comparison.bestByMetric.highestXpPerHpId === m.id ? '#4ade80' : undefined, fontWeight: comparison.bestByMetric.highestXpPerHpId === m.id ? 700 : undefined }}>
                    {m.xpPerHp !== null ? m.xpPerHp.toFixed(3) : '—'}
                  </td>
                ))}
              </tr>
              <tr>
                <td><strong>Eficiência SP / HP</strong></td>
                {comparison.mobs.map((m) => (
                  <td key={m.id} className="is-num" style={{ color: comparison.bestByMetric.highestSpPerHpId === m.id ? '#4ade80' : undefined, fontWeight: comparison.bestByMetric.highestSpPerHpId === m.id ? 700 : undefined }}>
                    {m.spPerHp !== null ? m.spPerHp.toFixed(3) : '—'}
                  </td>
                ))}
              </tr>
              <tr>
                <td><strong>Drops Registrados</strong></td>
                {comparison.mobs.map((m) => <td key={m.id} className="is-num">{m.dropsCount}</td>)}
              </tr>
              <tr>
                <td><strong>Spoils Registrados</strong></td>
                {comparison.mobs.map((m) => (
                  <td key={m.id} className="is-num" style={{ color: comparison.bestByMetric.mostSpoilsId === m.id ? '#4ade80' : undefined, fontWeight: comparison.bestByMetric.mostSpoilsId === m.id ? 700 : undefined }}>
                    {m.spoilsCount}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
