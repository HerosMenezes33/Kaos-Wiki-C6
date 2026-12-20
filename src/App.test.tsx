import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'

describe('KAOS Atlas', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/side')
  })

  it('busca e abre o plano de coleta', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.type(screen.getByRole('searchbox'), 'Windsus')
    expect(screen.getByText('1/43')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Mithril Alloy/ }))
    expect(await screen.findByRole('heading', { name: 'Mapa de spawn' }, { timeout: 5000 })).toBeInTheDocument()
    expect(screen.getAllByText('Windsus')).not.toHaveLength(0)
    expect(screen.getByText('Nível 39')).toBeInTheDocument()
    expect(screen.queryByText('HP')).not.toBeInTheDocument()
    expect(screen.queryByText('Exp')).not.toBeInTheDocument()
  })

  it('exibe todas as categorias e os 43 recipes simultaneamente', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Materiais' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Shots' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Blacksmith' })).toBeInTheDocument()
    expect(screen.getAllByRole('checkbox')).toHaveLength(43)
  })

  it('persiste o checklist', async () => {
    const user = userEvent.setup()
    const view = render(<App />)
    await user.click(screen.getByRole('checkbox', { name: 'Marcar Cokes' }))
    expect(await screen.findByRole('button', { name: 'Marcar como pendente' }, { timeout: 5000 })).toBeInTheDocument()
    view.unmount()
    render(<App />)
    expect(screen.getByRole('checkbox', { name: 'Marcar Cokes' })).toBeChecked()
  })

  it('filtra rapidamente por método e grade usando pills', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: /^S$/ }))
    expect(screen.getByText('3/43')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Limpar' }))
    expect(screen.getByText('43/43')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Blacksmith' }))
    expect(screen.getByText('3/43')).toBeInTheDocument()
  })

  it('navega entre módulos pelo cabeçalho por intenção e retorna ao Recipe Atlas', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('link', { name: 'Quests' }))
    expect(await screen.findByRole('heading', { name: /Quests Interlude C6/i }, { timeout: 8000 })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Ferramentas/ }))
    await user.click(screen.getByRole('menuitem', { name: /Soul Crystal & Market/ }))
    expect(await screen.findByRole('heading', { name: 'Selecione o Item para Craft' }, { timeout: 8000 })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Ferramentas/ }))
    await user.click(screen.getByRole('menuitem', { name: /Recipes Crafter/ }))
    expect(screen.getByRole('heading', { name: 'Materiais' })).toBeInTheDocument()
  }, 15_000)
})
