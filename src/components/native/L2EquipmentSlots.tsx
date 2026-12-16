import { useMemo, useState } from 'react'
import { GradeBadge } from '../visual/KaosVisualKit'
import type { CharacterEquipmentPlan } from '../../lib/companionStorage'
import { KAOS_DND_MIME, parseDragEntity } from '../../lib/interactionEngine'
import { useToast } from '../../lib/toastContext'
import { allArmorSets } from '../../services/setsData'
import type { ArmorSetPiece } from '../../types/sets'

interface L2EquipmentSlotsProps {
  equipment: CharacterEquipmentPlan
  onChangeEquipment: (patch: Partial<CharacterEquipmentPlan>) => void
  onTogglePieceObtained: (itemId: number | null) => void
  onSendMissingToGoals?: (missingNames: string[]) => void
  onNavigate: (to: string) => void
}

const WEAPON_SAS = ['Nenhuma (Padrão)', 'Acumen', 'Focus', 'Health', 'Haste', 'Empower', 'Guidance', 'Critical Stun']

const SLOT_ORDER: Array<{ key: string; label: string; badge: string }> = [
  { key: 'Helmet', label: 'Elmo', badge: 'HLM' },
  { key: 'Upper', label: 'Peitoral', badge: 'CHT' },
  { key: 'Lower', label: 'Calça', badge: 'LEG' },
  { key: 'Gloves', label: 'Luvas', badge: 'GLV' },
  { key: 'Boots', label: 'Botas', badge: 'BTS' },
  { key: 'Shield', label: 'Escudo', badge: 'SHD' },
]

function matchSlotPiece(pieces: ArmorSetPiece[], slotKey: string): ArmorSetPiece | undefined {
  const lower = slotKey.toLowerCase()
  return pieces.find((p) => {
    const s = (p.slot ?? '').toLowerCase()
    const n = p.name.toLowerCase()
    if (lower === 'upper') return s.includes('upper') || s.includes('full') || s.includes('chest') || n.includes('breastplate') || n.includes('tunic') || n.includes('leather') || n.includes('plate armor')
    if (lower === 'lower') return s.includes('lower') || n.includes('gaiters') || n.includes('stockings') || n.includes('leggings')
    if (lower === 'helmet') return s.includes('head') || s.includes('helm') || n.includes('helmet') || n.includes('circlet')
    if (lower === 'gloves') return s.includes('glove') || n.includes('gloves') || n.includes('gauntlet')
    if (lower === 'boots') return s.includes('boot') || n.includes('boots')
    if (lower === 'shield') return s.includes('shield') || n.includes('shield')
    return false
  })
}

export function L2EquipmentSlots({
  equipment,
  onChangeEquipment,
  onTogglePieceObtained,
  onSendMissingToGoals,
  onNavigate,
}: L2EquipmentSlotsProps) {
  const { pushToast } = useToast()
  const [selectedSa, setSelectedSa] = useState(WEAPON_SAS[0])
  const [pickerTarget, setPickerTarget] = useState<'current' | 'desired' | null>(null)
  const [pickerQuery, setPickerQuery] = useState('')
  const [dragOverSide, setDragOverSide] = useState<'current' | 'desired' | null>(null)

  const currentSet = useMemo(
    () => allArmorSets.find((s) => s.slug === equipment.currentSetSlug) ?? allArmorSets[0],
    [equipment.currentSetSlug],
  )
  const desiredSet = useMemo(
    () => allArmorSets.find((s) => s.slug === equipment.desiredSetSlug) ?? allArmorSets[0],
    [equipment.desiredSetSlug],
  )

  const obtainedSet = useMemo(() => new Set(equipment.obtainedPieceIds), [equipment.obtainedPieceIds])

  const filteredSets = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase()
    return allArmorSets
      .filter((s) => !q || `${s.nameEn} ${s.grade} ${s.armorType}`.toLowerCase().includes(q))
      .slice(0, 16)
  }, [pickerQuery])

  const missingDesiredPieces = useMemo(
    () => desiredSet.pieces.filter((p) => p.itemId !== null && !obtainedSet.has(p.itemId)),
    [desiredSet, obtainedSet],
  )

  const handleDropSet = (side: 'current' | 'desired', event: React.DragEvent) => {
    event.preventDefault()
    setDragOverSide(null)
    const raw = event.dataTransfer.getData(KAOS_DND_MIME)
    if (!raw) return
    const entity = parseDragEntity(raw)
    if (entity && entity.kind === 'set') {
      const found = allArmorSets.find((s) => s.slug === entity.id)
      if (found) {
        onChangeEquipment(side === 'current' ? { currentSetSlug: found.slug } : { desiredSetSlug: found.slug })
        pushToast(`Equipamento ${side === 'current' ? 'atual' : 'desejado'} atualizado para ${found.nameEn}.`)
      }
    }
  }

  const renderPaperdoll = (side: 'current' | 'desired') => {
    const setObj = side === 'current' ? currentSet : desiredSet
    const enchant = side === 'current' ? equipment.currentEnchant : equipment.desiredEnchant
    const weapon = side === 'current' ? equipment.currentWeapon : equipment.desiredWeapon

    return (
      <div
        className={`l2-paperdoll-panel ${dragOverSide === side ? 'is-dragover' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setDragOverSide(side)
        }}
        onDragLeave={() => setDragOverSide(null)}
        onDrop={(e) => handleDropSet(side, e)}
      >
        <header className="l2-paperdoll-head">
          <div>
            <span className="eyebrow">{side === 'current' ? 'EQUIPAMENTO ATUAL' : 'EQUIPAMENTO DESEJADO (META)'}</span>
            <h4 style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <GradeBadge grade={setObj.grade} compact />
              <span>{setObj.nameEn} {enchant > 0 ? `+${enchant}` : ''}</span>
            </h4>
          </div>
          <button
            type="button"
            className="pill is-active"
            onClick={() => {
              setPickerTarget(side)
              setPickerQuery('')
            }}
          >
            Trocar Set
          </button>
        </header>

        <div className="l2-slot-grid" role="group" aria-label={`Slots de ${side === 'current' ? 'equipamento atual' : 'equipamento desejado'}`}>
          {SLOT_ORDER.map((slot) => {
            const piece = matchSlotPiece(setObj.pieces, slot.key)
            const isObtained = piece?.itemId ? obtainedSet.has(piece.itemId) : side === 'current'
            return (
              <button
                key={slot.key}
                type="button"
                className={`l2-equip-slot ${piece ? (side === 'desired' ? (isObtained ? 'is-owned' : 'is-missing') : 'is-equipped') : 'is-empty'}`}
                title={piece ? `${piece.name}${piece.itemId ? ` (ID ${piece.itemId})` : ''}` : `Slot ${slot.label} vazio neste set`}
                onClick={() => {
                  if (side === 'desired' && piece?.itemId) {
                    onTogglePieceObtained(piece.itemId)
                    pushToast(
                      isObtained ? `${piece.name} marcada como pendente.` : `${piece.name} marcada como obtida.`,
                      { tone: 'success' },
                    )
                  } else {
                    setPickerTarget(side)
                  }
                }}
              >
                <span className="l2-slot-code">{slot.badge}</span>
                <span className="l2-slot-label">{slot.label}</span>
                <strong className="l2-slot-piece">{piece ? piece.name : '—'}</strong>
                {side === 'desired' && piece && (
                  <span className={`l2-slot-state ${isObtained ? 'ok' : 'miss'}`}>
                    {isObtained ? '✓ Obtida' : '✕ Faltante'}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        <div className="l2-weapon-row">
          <label className="kaos-field">
            <span>Arma ({side === 'current' ? 'Atual' : 'Alvo'})</span>
            <input
              aria-label={`Arma ${side === 'current' ? 'atual' : 'desejada'}`}
              value={weapon}
              onChange={(e) =>
                onChangeEquipment(side === 'current' ? { currentWeapon: e.target.value } : { desiredWeapon: e.target.value })
              }
            />
          </label>
          <label className="kaos-field">
            <span>Enchant (+0 a +16)</span>
            <input
              type="number"
              min={0}
              max={16}
              aria-label={`Enchant ${side === 'current' ? 'atual' : 'desejado'}`}
              value={enchant}
              onChange={(e) => {
                const v = Math.max(0, Math.min(16, Number(e.target.value) || 0))
                onChangeEquipment(side === 'current' ? { currentEnchant: v } : { desiredEnchant: v })
                pushToast(`Enchant atualizado para +${v}.`, { tone: 'info' })
              }}
            />
          </label>
          {side === 'desired' && (
            <label className="kaos-field">
              <span>Special Ability (SA)</span>
              <select aria-label="Special Ability da arma" value={selectedSa} onChange={(e) => setSelectedSa(e.target.value)}>
                {WEAPON_SAS.map((sa) => (
                  <option key={sa} value={sa}>{sa}</option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className="l2-bonus-box">
          <span className="eyebrow">BÔNUS VERIFICADOS (INTERLUDE C6)</span>
          {setObj.setBonuses.length > 0 ? (
            <ul>
              {setObj.setBonuses.slice(0, 4).map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          ) : (
            <p className="window-note">Nenhum bônus adicional catalogado para este conjunto.</p>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="l2-equipment-window">
      <div className="equipment-dual-layout">
        {renderPaperdoll('current')}
        {renderPaperdoll('desired')}
      </div>

      <div className="l2-equipment-footer">
        <div>
          <strong>
            {missingDesiredPieces.length === 0
              ? `Todas as peças de ${desiredSet.nameEn} já estão marcadas como obtidas.`
              : `Faltam ${missingDesiredPieces.length} peça(s) para completar ${desiredSet.nameEn}: ${missingDesiredPieces.map((p) => p.name).join(', ')}`}
          </strong>
          <small>Clique em qualquer slot da coluna Desejado para marcar/desmarcar peça obtida.</small>
        </div>
        <div className="sets-action-row">
          {missingDesiredPieces.length > 0 && onSendMissingToGoals && (
            <button
              type="button"
              className="detail-action"
              onClick={() => {
                onSendMissingToGoals(missingDesiredPieces.map((p) => p.name))
                pushToast(`${missingDesiredPieces.length} peça(s) faltante(s) adicionada(s) aos objetivos.`, {
                  route: '/companion/goals',
                  actionLabel: 'Ver objetivos',
                })
              }}
            >
              + Integrar peças faltantes aos Objetivos
            </button>
          )}
          <button type="button" className="detail-action ghost" onClick={() => onNavigate(`/sets/${desiredSet.slug}`)}>
            Consultar ficha completa do Set →
          </button>
        </div>
      </div>

      {pickerTarget && (
        <div
          className="kaos-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Selecionar Armor Set da Database"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPickerTarget(null)
          }}
        >
          <div className="kaos-modal-card">
            <div className="window-head-row">
              <div>
                <span className="eyebrow">SELETOR DE EQUIPAMENTOS · DATABASE INTERLUDE C6</span>
                <h3>Escolher Set {pickerTarget === 'current' ? 'Atual' : 'Desejado'}</h3>
              </div>
              <button type="button" className="pill" onClick={() => setPickerTarget(null)}>✕</button>
            </div>
            <input
              type="search"
              aria-label="Filtrar Armor Sets"
              placeholder="Buscar por nome, Grade (D, C, B, A, S) ou tipo (Heavy, Light, Robe)…"
              value={pickerQuery}
              onChange={(e) => setPickerQuery(e.target.value)}
            />
            <div className="l2-picker-list" tabIndex={0} role="region" aria-label="Lista de Armor Sets">
              {filteredSets.map((s) => (
                <button
                  key={s.slug}
                  type="button"
                  className="l2-picker-row"
                  onClick={() => {
                    onChangeEquipment(pickerTarget === 'current' ? { currentSetSlug: s.slug } : { desiredSetSlug: s.slug })
                    setPickerTarget(null)
                    pushToast(`Equipamento ${pickerTarget === 'current' ? 'atual' : 'desejado'} definido: ${s.nameEn}.`)
                  }}
                >
                  <GradeBadge grade={s.grade} compact />
                  <span>
                    <strong>{s.nameEn}</strong>
                    <small>{s.armorType} · {s.pieces.length} peças · {s.setBonuses[0] ?? 'Bônus C6'}</small>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
