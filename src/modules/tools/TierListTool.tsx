import { useState } from 'react'
import { ShareTriggerButton } from '../../components/ShareTriggerButton'
import { useI18n } from '../../lib/i18nContext'
import {
  createEmptyTierPlacement,
  INTERLUDE_3RD_CLASSES_C6,
  moveClassRankStep,
  parseTierListJson,
  setClassTier,
  TIER_LIST_STORAGE_KEY,
  TIER_RANKS,
  type TierContext,
  type TierPlacementMap,
  type TierRank,
} from '../../lib/tierListEngine'
import { useToast } from '../../lib/toastContext'

interface TierListToolProps {
  onNavigate: (to: string) => void
}

const TIER_COLORS: Record<Exclude<TierRank, 'UNRANKED'>, string> = {
  S: '#f59e0b',
  A: '#22c55e',
  B: '#38bdf8',
  C: '#a78bfa',
  D: '#94a3b8',
}

function loadTierState(): { context: TierContext; placements: TierPlacementMap } {
  try {
    const raw = window.localStorage.getItem(TIER_LIST_STORAGE_KEY)
    if (!raw) return { context: 'olympiad', placements: createEmptyTierPlacement() }
    const parsed = parseTierListJson(raw)
    if (parsed.ok) return { context: parsed.context, placements: parsed.placements }
  } catch {
    // ignore
  }
  return { context: 'olympiad', placements: createEmptyTierPlacement() }
}

export function TierListTool({ onNavigate }: TierListToolProps) {
  const { locale } = useI18n()
  const { pushToast } = useToast()
  const lang = locale.startsWith('en') ? 'en' : locale.startsWith('ru') ? 'ru' : locale.startsWith('es') ? 'es' : 'pt'

  const initial = loadTierState()
  const [context, setContext] = useState<TierContext>(initial.context)
  const [placements, setPlacements] = useState<TierPlacementMap>(initial.placements)
  const [dragClassId, setDragClassId] = useState<string | null>(null)

  const save = (nextPlacements: TierPlacementMap, nextCtx = context) => {
    setPlacements(nextPlacements)
    setContext(nextCtx)
    try {
      window.localStorage.setItem(TIER_LIST_STORAGE_KEY, JSON.stringify({ context: nextCtx, placements: nextPlacements }))
    } catch {
      // ignore
    }
  }

  const exportJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify({ chronicle: 'Interlude C6', subjective: true, context, placements }, null, 2))
      pushToast('Tier List JSON copiada para a área de transferência.', { tone: 'success' })
    } catch {
      pushToast('Não foi possível copiar JSON.', { tone: 'warning' })
    }
  }

  const renderClassChip = (c: (typeof INTERLUDE_3RD_CLASSES_C6)[number]) => (
    <div
      key={c.id}
      draggable
      onDragStart={() => setDragClassId(c.id)}
      onDragEnd={() => setDragClassId(null)}
      className="kaos-tier-chip"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '5px 8px',
        borderRadius: 8,
        border: '1px solid rgba(148,163,184,0.28)',
        background: 'rgba(15,23,42,0.72)',
        cursor: 'grab',
      }}
    >
      <img src={c.icon} alt="" width={22} height={22} style={{ borderRadius: 4 }} />
      <span style={{ fontSize: 12.5, fontWeight: 600 }}>{c.name}</span>
      <button
        type="button"
        className="mini-tag is-clickable"
        aria-label={`Subir tier de ${c.name}`}
        onClick={() => save(moveClassRankStep(placements, c.id, -1))}
      >
        ↑
      </button>
      <button
        type="button"
        className="mini-tag is-clickable"
        aria-label={`Descer tier de ${c.name}`}
        onClick={() => save(moveClassRankStep(placements, c.id, 1))}
      >
        ↓
      </button>
    </div>
  )

  return (
    <div className="companion-page" id="catalogo">
      <section className="companion-banner">
        <div>
          <span className="eyebrow">L2T-011 · CLASS TIER LIST MAKER · FERRAMENTA OPINATIVA / SUBJETIVA</span>
          <h2>
            {lang === 'en'
              ? 'Interlude C6 Class Tier List Builder (31 3rd Professions)'
              : lang === 'ru'
                ? 'Конструктор Tier List классов Interlude C6 (31 профессия)'
                : lang === 'es'
                  ? 'Constructor de Tier List de Clases Interlude C6'
                  : 'Construtor de Tier List de Classes — Interlude C6 (31 Profissões)'}
          </h2>
          <p>Aviso de transparência: esta ferramenta representa classificações subjetivas/opinativas do jogador (não é fórmula matemática objetiva). Suporta arrastar e soltar e controles completos via teclado (↑/↓).</p>
        </div>
        <div className="companion-banner-actions">
          <button type="button" className="pill is-active" onClick={exportJson}>
            Exportar JSON
          </button>
          <button type="button" className="pill" onClick={() => save(createEmptyTierPlacement())}>
            Limpar Tiers
          </button>
          <button type="button" className="pill" onClick={() => onNavigate('/skills')}>
            Árvore de Classes
          </button>
          <ShareTriggerButton
            compact
            context={{
              entityType: 'tier-list',
              entityId: 'class-tier-list-c6',
              title: 'Interlude C6 Class Tier List (31 3rd Professions)',
              description: 'Configuração personalizada da Tier List de 3ª Profissão Interlude C6.',
              canonicalPath: '/tier-list',
              highlights: [`Classes ranqueadas: ${Object.values(placements).filter((t) => t !== 'UNRANKED').length}/31`],
              state: { placements },
            }}
          />
        </div>
      </section>

      <section className="l2-window-box" style={{ marginBottom: 12 }}>
        <div className="filter-pills" role="group" aria-label="Contexto da Tier List">
          {([
            ['olympiad', 'Olympiad 1v1'],
            ['mass-pvp', 'Mass PvP'],
            ['solo-pve', 'Solo PvE'],
            ['party-farm', 'Party Farm'],
            ['siege', 'Siege / Castle'],
          ] as const).map(([id, label]) => (
            <button key={id} type="button" className={`pill ${context === id ? 'is-active' : ''}`} onClick={() => save(placements, id)}>
              {label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
          {TIER_RANKS.map((rank) => {
            if (rank === 'UNRANKED') return null
            const items = INTERLUDE_3RD_CLASSES_C6.filter((c) => placements[c.id] === rank)
            return (
              <div
                key={rank}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragClassId) {
                    save(setClassTier(placements, dragClassId, rank))
                    setDragClassId(null)
                  }
                }}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '64px 1fr',
                  minHeight: 56,
                  border: '1px solid rgba(148,163,184,0.22)',
                  borderRadius: 10,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: 20,
                    fontWeight: 800,
                    color: '#0b0f17',
                    background: TIER_COLORS[rank],
                  }}
                >
                  {rank}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, padding: 8, alignItems: 'center' }}>
                  {items.length === 0 ? (
                    <span className="window-note">Arraste classes para o Tier {rank} ou use os botões ↑ / ↓ abaixo.</span>
                  ) : (
                    items.map(renderClassChip)
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      <section
        className="l2-window-box"
        onDragOver={(e) => e.preventDefault()}
        onDrop={() => {
          if (dragClassId) {
            save(setClassTier(placements, dragClassId, 'UNRANKED'))
            setDragClassId(null)
          }
        }}
      >
        <h3>Pool de Classes Não Classificadas ({INTERLUDE_3RD_CLASSES_C6.filter((c) => placements[c.id] === 'UNRANKED').length})</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
          {INTERLUDE_3RD_CLASSES_C6.filter((c) => placements[c.id] === 'UNRANKED').map(renderClassChip)}
        </div>
      </section>
    </div>
  )
}
