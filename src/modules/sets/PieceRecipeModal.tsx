import { useEffect, useRef, useState } from 'react'
import { GradeBadge, ItemIcon } from '../../components/visual/KaosVisualKit'
import { buildRoute } from '../../lib/router'
import { useToast } from '../../lib/toastContext'
import type { ArmorPieceRecipe, ArmorSetPiece, ArmorSetRecord } from '../../types/sets'

export interface PieceRecipeModalProps {
  open: boolean
  set: ArmorSetRecord | null
  piece: ArmorSetPiece | null
  onClose: () => void
  onPlanSetCraft: (set: ArmorSetRecord) => void
  onNavigate: (to: string) => void
}

export function PieceRecipeModal({
  open,
  set,
  piece,
  onClose,
  onPlanSetCraft,
  onNavigate,
}: PieceRecipeModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const { pushToast } = useToast()
  const [selectedIdx, setSelectedIdx] = useState(0)

  const recipes: ArmorPieceRecipe[] = piece?.recipes ?? []
  const activeRecipe = recipes[Math.min(selectedIdx, Math.max(0, recipes.length - 1))] ?? null

  useEffect(() => {
    setSelectedIdx(0)
  }, [piece?.itemId, piece?.name])

  useEffect(() => {
    const el = dialogRef.current
    if (!el) return
    if (open && piece && activeRecipe) {
      if (!el.open) el.showModal()
    } else if (el.open) {
      el.close()
    }
  }, [open, piece, activeRecipe])

  if (!open || !set || !piece || !activeRecipe) {
    return <dialog ref={dialogRef} className="kaos-recipe-dialog" aria-hidden="true" />
  }

  const go = (href: string) => {
    onClose()
    onNavigate(href)
  }

  const addToCraftPlan = () => {
    try {
      const key = 'kaos-atlas:craft-plan-queue:v1'
      const raw = window.localStorage.getItem(key)
      const prev: Array<{ recipeItemId: number; recipeName: string; setSlug: string; addedAt: string }> = raw ? JSON.parse(raw) : []
      if (!prev.some((x) => x.recipeItemId === activeRecipe.recipeItemId)) {
        prev.push({
          recipeItemId: activeRecipe.recipeItemId,
          recipeName: activeRecipe.recipeName,
          setSlug: set.slug,
          addedAt: new Date().toISOString(),
        })
        window.localStorage.setItem(key, JSON.stringify(prev))
      }
    } catch {
      // ignore storage errors
    }
    pushToast(`${activeRecipe.recipeName} adicionado ao planejamento de fabricação.`, {
      tone: 'success',
      actionLabel: 'Planejar Set',
      route: buildRoute('sets', set.slug),
    })
    onClose()
    onPlanSetCraft(set)
  }

  return (
    <dialog
      ref={dialogRef}
      className="kaos-recipe-dialog"
      aria-labelledby="kaos-recipe-dialog-title"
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
          <ItemIcon
            entityKind="recipe"
            canonicalId={activeRecipe.recipeItemId}
            iconKey={activeRecipe.iconFile}
            name={activeRecipe.recipeName}
            size={40}
          />
          <div>
            <div className="kaos-setcard-meta">
              <GradeBadge grade={set.grade} compact />
              <span className="kaos-recipe-chance-pill">{activeRecipe.successRate}%</span>
              <span className="kaos-recipe-meta-sub">Craft Lv.{activeRecipe.craftLevel} · MP {activeRecipe.mpConsume}</span>
            </div>
            <h2 id="kaos-recipe-dialog-title">{activeRecipe.recipeName}</h2>
            <p className="kaos-recipe-meta-sub">
              Produz: <strong>{activeRecipe.productCount}× {activeRecipe.productName}</strong> ({piece.slot})
            </p>
          </div>
        </div>
        <button type="button" className="kaos-footer-action" onClick={onClose} aria-label="Fechar pop-up da receita">
          Fechar
        </button>
      </div>

      {recipes.length > 1 && (
        <div className="kaos-recipe-switcher" role="group" aria-label="Opções de receita disponíveis">
          <span>Opções de receita ({recipes.length}):</span>
          <div className="kaos-recipe-switcher-btns">
            {recipes.map((r, idx) => (
              <button
                key={r.recipeItemId}
                type="button"
                className={`kaos-set-btn ${idx === selectedIdx ? 'is-primary' : ''}`}
                aria-pressed={idx === selectedIdx}
                onClick={() => setSelectedIdx(idx)}
              >
                {r.successRate}% · #{r.recipeItemId}
              </button>
            ))}
          </div>
        </div>
      )}

      {activeRecipe.successRate < 100 && (
        <p className="kaos-recipe-prob-note">
          Receita probabilística ({activeRecipe.successRate}%): o consumo listado corresponde a 1 tentativa e não garante sucesso na primeira fabricação.
        </p>
      )}

      <div className="kaos-recipe-dialog-section">
        <h3>Materiais necessários ({activeRecipe.ingredients.length})</h3>
        <ul className="kaos-recipe-mat-list">
          {activeRecipe.ingredients.map((ing) => (
            <li key={ing.itemId}>
              <a
                href={buildRoute('items', String(ing.itemId))}
                onClick={(e) => {
                  e.preventDefault()
                  go(buildRoute('items', String(ing.itemId)))
                }}
              >
                <ItemIcon entityKind="item" canonicalId={ing.itemId} iconKey={ing.iconFile} name={ing.name} size={22} decorative />
                <span>{ing.name}</span>
              </a>
              <strong>×{ing.count.toLocaleString('pt-BR')}</strong>
            </li>
          ))}
        </ul>
      </div>

      {activeRecipe.dropSources.length > 0 && (
        <div className="kaos-recipe-dialog-section">
          <h3>Obtenção da receita (Drop / Spoil C6)</h3>
          <ul className="kaos-recipe-drop-list">
            {activeRecipe.dropSources.slice(0, 5).map((ds, i) => (
              <li key={`${ds.npcId}:${ds.kind}:${i}`}>
                <a
                  href={buildRoute('monsters', String(ds.npcId))}
                  onClick={(e) => {
                    e.preventDefault()
                    go(buildRoute('monsters', String(ds.npcId)))
                  }}
                >
                  {ds.npcName} {ds.npcLevel ? `(Lv.${ds.npcLevel})` : ''}
                </a>
                <span>
                  {ds.kind === 'spoil' ? 'Spoil' : 'Drop'} · <strong>{ds.chancePct}%</strong>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="kaos-recipe-dialog-actions" role="group" aria-label="Ações integradas da receita">
        <button type="button" className="kaos-set-btn is-primary" onClick={addToCraftPlan}>
          Adicionar ao planejamento de fabricação
        </button>
        <button type="button" className="kaos-set-btn" onClick={() => go('/side')}>
          Abrir no Recipes Crafter
        </button>
        <button type="button" className="kaos-set-btn" onClick={() => go('/workshop')}>
          Craft Workshop
        </button>
        <button type="button" className="kaos-set-btn" onClick={() => go('/workshop')}>
          Árvore de Craft
        </button>
        <button type="button" className="kaos-set-btn" onClick={() => go('/farm')}>
          Drop/Spoil no Smart Farm
        </button>
      </div>
    </dialog>
  )
}
