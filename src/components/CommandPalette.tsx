import { useEffect, useMemo, useRef, useState } from 'react'
import { canAccessPrivateArea, type AuthSession } from '../lib/authRbac'
import { loadCompanionState } from '../lib/companionStorage'
import { smartSearch } from '../lib/smartSearch'

export interface CommandEntry {
  id: string
  category: string
  title: string
  subtitle: string
  route: string
  isPrivate?: boolean
}

const STATIC_COMMANDS: CommandEntry[] = [
  { id: 'cmd-portal', category: 'Navegação', title: 'Portal Principal', subtitle: 'Início, destaques e categorias', route: '/portal' },
  { id: 'cmd-side', category: 'Ferramenta', title: 'Recipes Crafter (/side)', subtitle: '43 receitas C6 · Drop/Spoil e mapa Aden', route: '/side' },
  { id: 'cmd-workshop', category: 'Ferramenta', title: 'Smart Craft Canvas', subtitle: 'Grafo interativo de multirreceitas e custos', route: '/workshop' },
  { id: 'cmd-farm', category: 'Ferramenta', title: 'Smart Farm Visual', subtitle: 'Materiais faltantes, monstros e rotas', route: '/farm' },
  { id: 'cmd-workspace', category: 'Ferramenta', title: 'Interactive Workspace', subtitle: 'Janelas múltiplas estilo Lineage II', route: '/workspace' },
  { id: 'cmd-sim', category: 'Ferramenta', title: 'Character Simulator', subtitle: 'Comparar equipamentos e bônus C6', route: '/simulator' },
  { id: 'cmd-map', category: 'Mapa', title: 'Interactive World Map', subtitle: 'Camadas verificadas de Aden', route: '/map' },
  { id: 'cmd-sets', category: 'Database', title: 'Armor Sets C6', subtitle: '46 sets por Grade e tipo', route: '/sets' },
  { id: 'cmd-quests', category: 'Database', title: 'Quest Atlas', subtitle: '265 quests com checklist de etapas', route: '/quests' },
  { id: 'cmd-skills', category: 'Database', title: 'Skill & Class Atlas', subtitle: '621 skills e 89 classes C6', route: '/skills' },
  { id: 'cmd-monsters', category: 'Database', title: 'Monster Atlas', subtitle: 'Bestiário, Drop e Spoil', route: '/monsters' },
  { id: 'cmd-items', category: 'Database', title: 'Item Atlas', subtitle: '1.259 itens e receitas', route: '/items' },
  { id: 'cmd-mechanics', category: 'Enciclopédia', title: 'Game Mechanics', subtitle: 'Artigos, tabelas e fórmulas C6', route: '/mechanics' },
  { id: 'cmd-servers', category: 'Comunidade', title: 'Servidores Interlude', subtitle: 'Diretório de servidores', route: '/servers' },
]

/**
 * Constrói resultados do Command Center aplicando permissões RBAC ANTES de consultar dados privados (Sec. 24).
 */
export function queryCommandPalette(rawQuery: string, session: AuthSession): CommandEntry[] {
  const q = rawQuery.trim().toLowerCase()
  const results: CommandEntry[] = []

  // 1. Comandos rápidos e módulos autorizados
  const baseCommands = [...STATIC_COMMANDS]
  if (canAccessPrivateArea(session)) {
    baseCommands.push(
      { id: 'cmd-hub', category: 'Área Privada', title: 'KAOS Player Hub', subtitle: 'Resumo do personagem, objetivos e farm', route: '/companion', isPrivate: true },
      { id: 'cmd-clan', category: 'Área Privada', title: 'Meu Clan & Comunicação', subtitle: 'CPs, comunicados e automações do líder', route: '/clan', isPrivate: true },
    )
  }

  for (const cmd of baseCommands) {
    if (!q || `${cmd.title} ${cmd.subtitle} ${cmd.category}`.toLowerCase().includes(q)) {
      results.push(cmd)
    }
  }

  // 2. Personagens e Objetivos privados — SOMENTE após validação explícita de autenticação!
  if (canAccessPrivateArea(session)) {
    const companion = loadCompanionState()
    for (const ch of companion.characters) {
      if (!q || `${ch.name} ${ch.className} personagem`.toLowerCase().includes(q)) {
        results.push({
          id: `priv-char-${ch.id}`,
          category: 'Meu Personagem',
          title: `${ch.name} (${ch.className} · Nv.${ch.level})`,
          subtitle: `Equipamento alvo: ${ch.equipment.desiredSetSlug}`,
          route: '/companion/character',
          isPrivate: true,
        })
      }
    }
    for (const goal of companion.goals) {
      if (!q || `${goal.title} objetivo`.toLowerCase().includes(q)) {
        results.push({
          id: `priv-goal-${goal.id}`,
          category: 'Meu Objetivo',
          title: goal.title,
          subtitle: goal.done ? 'Concluído' : `Prioridade ${goal.priority}`,
          route: '/companion/goals',
          isPrivate: true,
        })
      }
    }
  }

  // 3. Integração direta com Smart Search (Database pública)
  if (q.length >= 2) {
    const smart = smartSearch(rawQuery, { limit: 12, includePrivate: false })
    for (const hit of smart.hits) {
      results.push({
        id: `db-${hit.id}`,
        category: hit.kind.toUpperCase(),
        title: hit.title,
        subtitle: hit.subtitle,
        route: hit.route,
      })
    }
  }

  return results.slice(0, 18)
}

interface CommandPaletteProps {
  open: boolean
  session: AuthSession
  onClose: () => void
  onNavigate: (to: string) => void
}

export function CommandPalette({ open, session, onClose, onNavigate }: CommandPaletteProps) {
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const items = useMemo(() => queryCommandPalette(query, session), [query, session])

  useEffect(() => {
    if (open) {
      setQuery('')
      setSelectedIndex(0)
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [open])

  useEffect(() => {
    setSelectedIndex(0)
  }, [query])

  if (!open) return null

  const activate = (entry: CommandEntry) => {
    onNavigate(entry.route)
    onClose()
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      setSelectedIndex((idx) => (items.length === 0 ? 0 : (idx + 1) % items.length))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setSelectedIndex((idx) => (items.length === 0 ? 0 : (idx - 1 + items.length) % items.length))
    } else if (event.key === 'Enter' && items[selectedIndex]) {
      event.preventDefault()
      activate(items[selectedIndex])
    }
  }

  return (
    <div
      className="kaos-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="KAOS Command Center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="kaos-modal-card command-palette-card" onKeyDown={onKeyDown}>
        <div className="command-palette-input-row">
          <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="8.5" cy="8.5" r="5.5" />
            <path d="M13 13l4 4" strokeLinecap="round" />
          </svg>
          <input
            ref={inputRef}
            type="search"
            aria-label="Pesquisar comandos, itens, skills, monstros, quests ou receitas"
            placeholder="Buscar item, skill, quest, monstro, set ou ferramenta… (↑↓ Enter)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="button" className="pill" onClick={onClose} aria-label="Fechar Command Center">
            Esc
          </button>
        </div>

        <div className="command-palette-list" role="listbox" aria-label="Resultados rápidos" tabIndex={0}>
          {items.length === 0 ? (
            <p className="notif-empty">Nenhum resultado para “{query}”.</p>
          ) : (
            items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={idx === selectedIndex}
                className={`command-palette-item ${idx === selectedIndex ? 'is-selected' : ''}`}
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={() => activate(item)}
              >
                <span className="hit-kind">{item.category}</span>
                <span className="command-item-copy">
                  <strong>{item.title}</strong>
                  <small>{item.subtitle}</small>
                </span>
                <span className="command-item-route">{item.route}</span>
              </button>
            ))
          )}
        </div>

        <footer className="command-palette-foot">
          <span>↑↓ navegar · Enter abrir · Esc fechar</span>
          <span>{canAccessPrivateArea(session) ? 'Escopo: Público + Minha Conta' : 'Escopo: Base Pública Interlude C6'}</span>
        </footer>
      </div>
    </div>
  )
}
