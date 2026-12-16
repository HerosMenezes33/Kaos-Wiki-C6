import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useI18n } from '../lib/i18nContext'
import {
  addEntityToGoals,
  isEntityFavorite,
  KAOS_DND_MIME,
  sendRecipeToWorkshop,
  serializeDragEntity,
  toggleEntityFavorite,
  type KaosInteractiveEntity,
} from '../lib/interactionEngine'
import type { ShareContextInput } from '../lib/shareEmbedEngine'
import { useToast } from '../lib/toastContext'

const ShareEmbedModal = lazy(() =>
  import('./ShareEmbedModal').then((m) => ({ default: m.ShareEmbedModal })),
)

interface EntityActionMenuProps {
  entity: KaosInteractiveEntity
  onNavigate: (to: string) => void
  compact?: boolean
}

/**
 * Componente acessível do KAOS Global Interaction Engine.
 * Fornece alternativas por teclado/toque ao botão direito e ao hover (Sec. 07 & 32).
 */
export function EntityActionMenu({ entity, onNavigate, compact = false }: EntityActionMenuProps) {
  const { locale } = useI18n()
  const { pushToast } = useToast()
  const [open, setOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [fav, setFav] = useState(() => isEntityFavorite(entity.id))
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onOutside)
    document.addEventListener('keydown', onEsc)
    return () => {
      document.removeEventListener('mousedown', onOutside)
      document.removeEventListener('keydown', onEsc)
    }
  }, [open])

  return (
    <div
      className="entity-action-wrap"
      ref={menuRef}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(KAOS_DND_MIME, serializeDragEntity(entity))
        e.dataTransfer.effectAllowed = 'copy'
      }}
    >
      <button
        type="button"
        className={`pill entity-menu-trigger ${compact ? 'is-compact' : ''}`}
        aria-label={`Ações para ${entity.name}`}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={(e) => {
          e.stopPropagation()
          setOpen((v) => !v)
        }}
      >
        {compact ? '⋮' : 'Ações ▾'}
      </button>

      {open && (
        <div className="entity-context-menu" role="menu" aria-label={`Menu contextual de ${entity.name}`}>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onNavigate(entity.route)
            }}
          >
            Abrir detalhes completos
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const res = toggleEntityFavorite(entity)
              setFav(res.favorited)
              setOpen(false)
              pushToast(res.favorited ? `${entity.name} adicionado aos favoritos.` : `${entity.name} removido dos favoritos.`, {
                tone: 'info',
              })
            }}
          >
            {fav ? '★ Remover dos favoritos' : '☆ Favoritar'}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              addEntityToGoals(entity)
              setOpen(false)
              pushToast(`Objetivo salvo: ${entity.name}`, { route: '/companion/goals', actionLabel: 'Ver objetivos' })
            }}
          >
            + Adicionar aos objetivos
          </button>
          {entity.recipeKey && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                sendRecipeToWorkshop(entity.recipeKey!, 5)
                setOpen(false)
                pushToast(`Receita adicionada ao Smart Craft Canvas.`, { route: '/workshop', actionLabel: 'Abrir Canvas' })
              }}
            >
              ⚒ Enviar ao Smart Craft
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onNavigate(entity.mapRoute ?? '/farm')
            }}
          >
            {entity.mapRoute ? '🗺 Ver localização no Mapa' : '🎯 Buscar no Smart Farm'}
          </button>
          <button
            type="button"
            role="menuitem"
            data-testid="entity-menu-share"
            onClick={() => {
              setOpen(false)
              setShareOpen(true)
            }}
          >
            ↗ Compartilhar / Embed
          </button>
        </div>
      )}

      {shareOpen && (
        <Suspense fallback={null}>
          <ShareEmbedModal
            open={shareOpen}
            onClose={() => setShareOpen(false)}
            context={{
              entityType:
                entity.kind === 'set'
                  ? 'armor-set'
                  : entity.kind === 'equipment'
                    ? 'item'
                    : entity.kind || 'item',
              entityId: entity.id,
              title: entity.name,
              description: entity.subtitle || `${entity.name} — Lineage II Interlude C6 (KAOS Wiki)`,
              canonicalPath: entity.route,
              locale: locale as ShareContextInput['locale'],
              theme:
                typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'light'
                  ? 'light'
                  : 'dark',
              grade: entity.grade,
              highlights: [entity.grade ? `${entity.grade}-Grade` : 'Interlude C6', entity.subtitle || entity.kind].filter(Boolean),
            }}
          />
        </Suspense>
      )}
    </div>
  )
}
