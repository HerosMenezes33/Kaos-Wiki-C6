import { useMemo, useState } from 'react'
import {
  calculateCraftPlan,
  computeUnreservedInventory,
  type SmartCraftState,
} from '../../lib/smartCraftEngine'
import { useToast } from '../../lib/toastContext'

interface L2InventoryGridProps {
  craftState: SmartCraftState
  onAdjustStock: (materialName: string, delta: number) => void
  onNavigate: (to: string) => void
}

export interface InventorySlotEntry {
  name: string
  total: number
  available: number
  reserved: number
  committed: number
  missing: number
  status: 'disponivel' | 'reservado' | 'faltante'
}

export function computeInventorySlots(craftState: SmartCraftState): InventorySlotEntry[] {
  const free = computeUnreservedInventory(craftState.inventory, craftState.projects)
  const reservedMap: Record<string, number> = {}
  const missingMap: Record<string, number> = {}

  for (const proj of craftState.projects) {
    if (proj.status !== 'ativo') continue
    for (const [mat, qty] of Object.entries(proj.reservedMaterials)) {
      reservedMap[mat] = (reservedMap[mat] ?? 0) + Math.max(0, qty)
    }
    const plan = calculateCraftPlan(proj, craftState)
    for (const line of plan.materials) {
      if (line.missing > 0) {
        missingMap[line.name] = (missingMap[line.name] ?? 0) + line.missing
      }
    }
  }

  const allNames = new Set<string>([
    ...Object.keys(craftState.inventory),
    ...Object.keys(reservedMap),
    ...Object.keys(missingMap),
  ])

  return [...allNames].map((name) => {
    const total = Math.max(0, craftState.inventory[name] ?? 0)
    const reserved = Math.min(total, reservedMap[name] ?? 0)
    const available = Math.max(0, free[name] ?? Math.max(0, total - reserved))
    const missing = missingMap[name] ?? 0
    const status: InventorySlotEntry['status'] =
      missing > 0 ? 'faltante' : reserved > 0 ? 'reservado' : 'disponivel'
    return {
      name,
      total,
      available,
      reserved,
      committed: reserved,
      missing,
      status,
    }
  })
}

export function L2InventoryGrid({ craftState, onAdjustStock, onNavigate }: L2InventoryGridProps) {
  const { pushToast } = useToast()
  const [query, setQuery] = useState('')
  const [filterStatus, setFilterStatus] = useState<'all' | 'disponivel' | 'reservado' | 'faltante'>('all')
  const [sortBy, setSortBy] = useState<'name' | 'total' | 'missing'>('missing')
  const [selectedNames, setSelectedNames] = useState<string[]>([])
  const [inspectedName, setInspectedName] = useState<string | null>(null)

  const slots = useMemo(() => computeInventorySlots(craftState), [craftState])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return slots
      .filter((s) => (!q || s.name.toLowerCase().includes(q)) && (filterStatus === 'all' || s.status === filterStatus))
      .sort((a, b) => {
        if (sortBy === 'missing') return b.missing - a.missing || b.total - a.total
        if (sortBy === 'total') return b.total - a.total || a.name.localeCompare(b.name)
        return a.name.localeCompare(b.name)
      })
  }, [slots, query, filterStatus, sortBy])

  const inspected = filtered.find((s) => s.name === inspectedName) ?? filtered[0] ?? null

  const toggleSelect = (name: string) => {
    setSelectedNames((prev) => (prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]))
  }

  return (
    <div className="l2-inventory-window">
      <div className="window-head-row">
        <div>
          <span className="eyebrow">INVENTÁRIO VISUAL · ESTOQUE DISPONÍVEL, RESERVADO E FALTANTE</span>
          <h3>Grade de Materiais ({slots.length} slots ativos)</h3>
        </div>
        <div className="cp-summary-chips">
          <span className="inv-legend-ok">✓ Disponível</span>
          <span className="inv-legend-res">◆ Reservado</span>
          <span className="inv-legend-miss">✕ Faltante</span>
        </div>
      </div>

      <div className="l2-inv-toolbar">
        <input
          type="search"
          aria-label="Buscar material no inventário"
          placeholder="Buscar material no inventário…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="filter-pills" role="group" aria-label="Filtrar inventário por estado">
          {([
            ['all', 'Todos'],
            ['disponivel', 'Disponível'],
            ['reservado', 'Reservado'],
            ['faltante', 'Faltante'],
          ] as const).map(([val, label]) => (
            <button
              key={val}
              type="button"
              className={`pill ${filterStatus === val ? 'is-active' : ''}`}
              onClick={() => setFilterStatus(val)}
            >
              {label}
            </button>
          ))}
        </div>
        <select aria-label="Ordenar inventário" value={sortBy} onChange={(e) => setSortBy(e.target.value as 'name' | 'total' | 'missing')}>
          <option value="missing">Priorizar faltantes</option>
          <option value="total">Maior estoque</option>
          <option value="name">Ordem alfabética</option>
        </select>
      </div>

      {selectedNames.length > 0 && (
        <div className="l2-inv-bulk-bar">
          <span>{selectedNames.length} slot(s) selecionado(s)</span>
          <button
            type="button"
            className="pill is-active"
            onClick={() => {
              for (const n of selectedNames) onAdjustStock(n, 10)
              pushToast(`+10 adicionados em ${selectedNames.length} material(is) selecionado(s).`)
              setSelectedNames([])
            }}
          >
            +10 em lote
          </button>
          <button type="button" className="pill" onClick={() => setSelectedNames([])}>
            Limpar seleção
          </button>
        </div>
      )}

      <div className="l2-inv-layout">
        <div className="l2-inv-grid" role="list" aria-label="Grade de slots do inventário">
          {filtered.map((slot) => {
            const isSelected = selectedNames.includes(slot.name)
            const isInspected = inspected?.name === slot.name
            const initials = slot.name
              .split(/\s+/)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase() ?? '')
              .join('')

            return (
              <div
                key={slot.name}
                role="listitem"
                className={`l2-inv-slot status-${slot.status} ${isInspected ? 'is-inspected' : ''} ${isSelected ? 'is-multi' : ''}`}
              >
                <button
                  type="button"
                  className="l2-inv-slot-main"
                  onClick={() => setInspectedName(slot.name)}
                  title={`${slot.name}: ${slot.total} total, ${slot.available} livre, ${slot.reserved} reservado, ${slot.missing} faltante`}
                >
                  <span className="l2-inv-emblem" aria-hidden="true">{initials}</span>
                  <span className="l2-inv-qty">{slot.total}</span>
                  <span className="l2-inv-name">{slot.name}</span>
                  {slot.missing > 0 ? (
                    <span className="l2-inv-tag miss">−{slot.missing}</span>
                  ) : slot.reserved > 0 ? (
                    <span className="l2-inv-tag res">{slot.reserved} res.</span>
                  ) : (
                    <span className="l2-inv-tag ok">{slot.available} livre</span>
                  )}
                </button>
                <input
                  type="checkbox"
                  className="l2-inv-check"
                  aria-label={`Selecionar ${slot.name}`}
                  checked={isSelected}
                  onChange={() => toggleSelect(slot.name)}
                />
              </div>
            )
          })}
        </div>

        {inspected && (
          <aside className="l2-inv-inspector" aria-live="polite">
            <span className="eyebrow">DETALHE DO SLOT</span>
            <h4>{inspected.name}</h4>
            <dl className="l2-inv-metrics">
              <div><dt>Estoque Total</dt><dd>{inspected.total}</dd></div>
              <div><dt>Disponível (Livre)</dt><dd>{inspected.available}</dd></div>
              <div><dt>Reservado / Comprometido</dt><dd>{inspected.reserved}</dd></div>
              <div><dt>Faltante nos Planos</dt><dd>{inspected.missing}</dd></div>
            </dl>
            <p className="window-note">Planejamentos de craft e farm nunca consomem materiais automaticamente sem confirmação.</p>
            <div className="filter-pills">
              <button
                type="button"
                className="pill is-active"
                onClick={() => {
                  onAdjustStock(inspected.name, 1)
                  pushToast(`+1 ${inspected.name} registrado no inventário.`)
                }}
              >
                +1
              </button>
              <button
                type="button"
                className="pill is-active"
                onClick={() => {
                  onAdjustStock(inspected.name, 10)
                  pushToast(`+10 ${inspected.name} registrados no inventário.`)
                }}
              >
                +10
              </button>
              <button
                type="button"
                className="pill"
                disabled={inspected.total === 0}
                onClick={() => {
                  onAdjustStock(inspected.name, -1)
                  pushToast(`−1 ${inspected.name} ajustado no inventário.`, { tone: 'info' })
                }}
              >
                −1
              </button>
            </div>
            <div className="sets-action-row" style={{ marginTop: 8 }}>
              <button type="button" className="detail-action ghost" onClick={() => onNavigate('/farm')}>
                Localizar no Smart Farm →
              </button>
            </div>
          </aside>
        )}
      </div>
    </div>
  )
}
