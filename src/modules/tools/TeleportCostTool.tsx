import { ShareTriggerButton } from '../../components/ShareTriggerButton'
import { PlannersHub } from './PlannersHub'

interface TeleportCostToolProps {
  onNavigate: (to: string) => void
}

export function TeleportCostTool({ onNavigate }: TeleportCostToolProps) {
  return (
    <div className="companion-page" id="catalogo">
      <section className="companion-banner">
        <div>
          <span className="eyebrow">L2T-010 · TELEPORT COST CALCULATOR · GATEKEEPERS INTERLUDE C6</span>
          <h2>Calculadora de Teleporte &amp; Menor Custo em Adena (C6)</h2>
          <p>Busca determinística em grafo (Dijkstra) comparando menor custo em Adena vs menor número de saltos com regra oficial de teleporte gratuito até Nv. 40 e visualização em mapa popup.</p>
        </div>
        <div className="companion-banner-actions">
          <button type="button" className="pill is-active" onClick={() => onNavigate('/farm')}>
            Smart Farm
          </button>
          <button type="button" className="pill" onClick={() => onNavigate('/map')}>
            Mapa de Aden
          </button>
          <button type="button" className="pill" onClick={() => onNavigate('/craft/shots')}>
            SS Craft Cost
          </button>
          <ShareTriggerButton
            compact
            context={{
              entityType: 'teleport-cost',
              entityId: 'teleport-planner',
              title: 'Teleport Cost Planner — Interlude C6',
              description: 'Rotas determinísticas (Dijkstra) comparando menor custo em Adena vs saltos entre Gatekeepers C6.',
              canonicalPath: '/teleport-cost',
              highlights: ['Dijkstra C6', 'Grátis até Lv. 40', 'Gatekeepers Aden'],
            }}
          />
        </div>
      </section>

      <PlannersHub mode="teleport" onNavigate={onNavigate} />
    </div>
  )
}
