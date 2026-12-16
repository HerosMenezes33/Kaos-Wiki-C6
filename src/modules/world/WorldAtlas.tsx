import { KaosInteractiveMap } from '../../components/KaosInteractiveMap'
import type { AuthSession } from '../../lib/authRbac'
import { mapCatalog } from '../../lib/mapEngine'

interface WorldAtlasProps {
  session?: AuthSession
  selectedSlug?: string
  onNavigate: (to: string) => void
}

export function WorldAtlas({ session, selectedSlug, onNavigate }: WorldAtlasProps) {
  return (
    <div className="world-map-dominant-page" id="catalogo">
      <header className="world-map-slim-header">
        <div className="world-map-slim-title">
          <h2>Mapa Interativo de Aden & Andares de Dungeons</h2>
          <span className="world-map-meta-chip">
            {mapCatalog.auditSummary.pmfunInterludeC6}/{mapCatalog.auditSummary.pmfunTotal} mapas Interlude C6 · {mapCatalog.regions.length} regiões · {mapCatalog.multiFloorDungeons.length} dungeons
          </span>
        </div>
        <div className="filter-pills">
          <button type="button" className="pill is-active" onClick={() => onNavigate('/craft/teleport')}>
            Teleport Planner
          </button>
          <button type="button" className="pill" onClick={() => onNavigate('/raids')}>
            Raid Boss Center
          </button>
          <button type="button" className="pill" onClick={() => onNavigate('/farm')}>
            Smart Farm
          </button>
          <button type="button" className="pill" onClick={() => onNavigate('/graph')}>
            Knowledge Graph
          </button>
        </div>
      </header>

      <KaosInteractiveMap session={session} initialEntitySlug={selectedSlug} onNavigate={onNavigate} />
    </div>
  )
}
