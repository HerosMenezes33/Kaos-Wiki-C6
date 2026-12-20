import { useState } from 'react'
import { useKaosIdentity } from '../lib/identityContext'
import {
  addServerFavorite,
  createPlayerCraftProject,
  createPlayerGoal,
  upsertPlayerInventory,
  upsertPlayerQuest,
} from '../lib/playerHubClient'
import { useToast } from '../lib/toastContext'

export type PlayerPlanAction =
  | { kind: 'craft'; recipeKey: string; targetName: string; grade?: string; quantity?: number; successRatePct?: number }
  | { kind: 'inventory'; itemName: string; itemId?: number | null; icon?: string; quantity?: number }
  | { kind: 'quest'; questSlug: string; questTitle: string }
  | { kind: 'goal'; goalType: 'set' | 'recipe' | 'quest' | 'farm' | 'raid' | 'equipment' | 'skill'; title: string; targetSlug?: string }
  | { kind: 'favorite'; entityType: string; entityId: string; label: string }

interface PlayerPlanActionButtonProps {
  action: PlayerPlanAction
  label: string
  className?: string
  compact?: boolean
}

export function PlayerPlanActionButton({ action, label, className = 'detail-action secondary', compact = false }: PlayerPlanActionButtonProps) {
  const { user, requestAuth } = useKaosIdentity()
  const { pushToast } = useToast()
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  const handleClick = async () => {
    if (!user) {
      requestAuth(`salvar "${label}" no seu Player Hub`)
      return
    }
    setBusy(true)
    try {
      if (action.kind === 'craft') {
        await createPlayerCraftProject({
          recipeKey: action.recipeKey,
          targetName: action.targetName,
          grade: action.grade ?? 'NG',
          quantity: action.quantity ?? 1,
          successRatePct: action.successRatePct ?? 100,
        })
        pushToast(`Projeto "${action.targetName}" salvo no servidor (Player Hub).`)
      } else if (action.kind === 'inventory') {
        await upsertPlayerInventory({
          itemName: action.itemName,
          itemId: action.itemId ?? null,
          icon: action.icon ?? '',
          quantity: action.quantity ?? 1,
          mode: 'delta',
        })
        pushToast(`+${action.quantity ?? 1} ${action.itemName} confirmado no inventário do Player Hub.`)
      } else if (action.kind === 'quest') {
        await upsertPlayerQuest({
          questSlug: action.questSlug,
          questTitle: action.questTitle,
          status: 'in_progress',
        })
        pushToast(`Quest "${action.questTitle}" adicionada ao seu planejamento no servidor.`)
      } else if (action.kind === 'goal') {
        await createPlayerGoal({
          type: action.goalType,
          title: action.title,
          targetSlug: action.targetSlug ?? '',
          priority: 'media',
        })
        pushToast(`Objetivo "${action.title}" salvo na sua conta.`)
      } else if (action.kind === 'favorite') {
        await addServerFavorite({
          entityType: action.entityType,
          entityId: action.entityId,
          label: action.label,
        })
        pushToast(`"${action.label}" adicionado aos seus favoritos persistidos.`)
      }
      setDone(true)
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Falha ao salvar no servidor.', { tone: 'warning' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      onClick={() => void handleClick()}
      style={compact ? { padding: '5px 10px', fontSize: 12 } : undefined}
    >
      {busy ? 'Salvando…' : done ? `✓ ${label}` : label}
    </button>
  )
}
