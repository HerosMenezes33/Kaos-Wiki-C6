import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { RecipePanel } from './RecipePanel'
import type { Recipe } from '../types'

const recipe: Recipe = {
  key: 'cokes', name: 'Cokes', grade: 'D', category: 'Materiais', method: 'Spoil',
  monsterId: 20312, monster: 'Rakeclaw Imp Hunter', slug: 'rakeclaw-imp-hunter', icon: 'etc_oil_pot_black_i00',
}

describe('painel de receitas', () => {
  it('seleciona com teclado e altera checklist sem selecionar a linha', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    const onToggle = vi.fn()
    render(<RecipePanel title="GRADE D" recipes={[recipe]} selectedKey="" collected={{}} monsterLevels={{ '20312': 7 }} onSelect={onSelect} onToggle={onToggle} />)
    const row = screen.getByRole('button', { name: /Cokes/ })
    row.focus()
    await user.keyboard('{Enter}')
    expect(onSelect).toHaveBeenCalledWith(recipe)
    onSelect.mockClear()
    await user.click(screen.getByRole('checkbox', { name: 'Marcar Cokes' }))
    expect(onToggle).toHaveBeenCalledWith(recipe, true)
    expect(onSelect).not.toHaveBeenCalled()
    expect(screen.getByText(/Nv\. 7/)).toBeVisible()
  })

  it('mostra estado vazio', () => {
    render(<RecipePanel title="GRADE S" recipes={[]} selectedKey="" collected={{}} monsterLevels={{}} onSelect={vi.fn()} onToggle={vi.fn()} />)
    expect(screen.getByText('Nenhum item')).toBeVisible()
  })
})
