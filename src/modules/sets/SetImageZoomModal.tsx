import { useEffect, useRef } from 'react'
import { EnhancedArmorIcon, GradeBadge, ItemIcon } from '../../components/visual/KaosVisualKit'
import type { ArmorSetRecord } from '../../types/sets'
import { pickRepresentativePiece } from './ArmorSetCard'

export interface SetImageZoomModalProps {
  open: boolean
  set: ArmorSetRecord | null
  onClose: () => void
}

export function SetImageZoomModal({ open, set, onClose }: SetImageZoomModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const el = dialogRef.current
    if (!el) return
    if (open && set) {
      if (!el.open) el.showModal()
    } else if (el.open) {
      el.close()
    }
  }, [open, set])

  if (!open || !set) {
    return <dialog ref={dialogRef} className="kaos-zoom-dialog" aria-hidden="true" />
  }

  const rep = pickRepresentativePiece(set)

  return (
    <dialog
      ref={dialogRef}
      className="kaos-zoom-dialog"
      aria-labelledby="kaos-zoom-dialog-title"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose()
      }}
    >
      <div className="kaos-recipe-dialog-head">
        <div className="kaos-recipe-dialog-titlewrap">
          <div className="kaos-zoom-hero-icon">
            <EnhancedArmorIcon
              canonicalId={rep?.itemId ?? set.slug}
              iconKey={rep?.iconFile}
              name={set.nameEn}
              size={64}
            />
          </div>
          <div>
            <div className="kaos-setcard-meta">
              <GradeBadge grade={set.grade} compact />
              <span className={`kaos-type-chip is-${set.armorType.toLowerCase()}`}>{set.armorType}</span>
              <span className="kaos-recipe-meta-sub">Interlude C6 · ícone original restaurado em escala 2× pixel-perfect</span>
            </div>
            <h2 id="kaos-zoom-dialog-title">{set.nameEn}</h2>
          </div>
        </div>
        <button type="button" className="kaos-footer-action" onClick={onClose} aria-label="Fechar ampliação">
          Fechar
        </button>
      </div>

      <div className="kaos-zoom-pieces-grid">
        {set.pieces.map((p) => (
          <div key={`${set.slug}:zoom:${p.itemId ?? p.name}`} className="kaos-zoom-piece-card">
            <div className="kaos-zoom-piece-icon">
              <ItemIcon
                entityKind="armor-piece"
                canonicalId={p.itemId ?? p.name}
                iconKey={p.iconFile}
                name={p.name}
                size={64}
              />
            </div>
            <strong>{p.name}</strong>
            <span>
              {p.slot} · {p.isOptional ? `S.Def ${p.sDef ?? p.pDef}` : `P.Def ${p.pDef}`}
            </span>
          </div>
        ))}
      </div>
    </dialog>
  )
}
