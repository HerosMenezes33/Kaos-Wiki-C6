import { KaosInteractiveMap } from '../../components/KaosInteractiveMap'
import { KaosContentContainer, KaosContentSection } from '../../components/layout/KaosContentContainer'
import type { AuthSession } from '../../lib/authRbac'
import { useI18n } from '../../lib/i18nContext'
import { mapCatalog } from '../../lib/mapEngine'
import { getNavUiCopy } from '../../lib/navigation/navigationI18n'

interface WorldAtlasProps {
  session?: AuthSession
  selectedSlug?: string
  onNavigate: (to: string) => void
}

export function WorldAtlas({ session, selectedSlug, onNavigate }: WorldAtlasProps) {
  const { locale } = useI18n()
  const navT = getNavUiCopy(locale)

  return (
    <div className="world-map-dominant-page" id="catalogo">
      <header className="world-map-slim-header">
        <div className="world-map-slim-title">
          <h2>{navT.engineTitle} — Aden Interlude C6</h2>
          <span className="world-map-meta-chip">
            {mapCatalog.auditSummary.pmfunInterludeC6}/{mapCatalog.auditSummary.pmfunTotal} mapas C6 · 2D · Terreno 156 tiles · 3D WebGL · GPS A*/Dijkstra
          </span>
        </div>
        <div className="filter-pills">
          <button type="button" className="pill is-active" onClick={() => onNavigate('/craft/teleport')}>
            Teleport Planner
          </button>
          <button type="button" className="pill" onClick={() => onNavigate('/quests/deliver-goods')}>
            Quest GPS Piloto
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

      <KaosContentContainer data-testid="world-map-global-container">
        <KaosContentSection>
          <KaosInteractiveMap session={session} initialEntitySlug={selectedSlug} onNavigate={onNavigate} />
        </KaosContentSection>
      </KaosContentContainer>
    </div>
  )
}
