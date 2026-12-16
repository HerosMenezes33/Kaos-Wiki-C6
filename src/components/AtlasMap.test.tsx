import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AtlasMap } from './AtlasMap'
import type { Recipe } from '../types'

const recipe: Recipe = {
  key: 'cokes', name: 'Cokes', grade: 'D', category: 'Materiais', method: 'Spoil',
  monsterId: 20312, monster: 'Rakeclaw Imp Hunter', slug: 'rakeclaw-imp-hunter', icon: 'etc_oil_pot_black_i00',
}

describe('mapa', () => {
  it('controla zoom e reset', async () => {
    const user = userEvent.setup()
    render(<AtlasMap recipe={recipe} />)
    const plus = screen.getByRole('button', { name: 'Aumentar zoom' })
    await user.click(plus)
    expect(screen.getByLabelText('Nível de zoom')).toHaveTextContent('150%')
    await user.click(screen.getByRole('button', { name: 'Mostrar visão geral' }))
    expect(screen.getByLabelText('Nível de zoom')).toHaveTextContent('100%')
    expect(screen.getByRole('button', { name: 'Diminuir zoom' })).toBeDisabled()
  })

  it('trata falha de recurso e movimento do mapa', () => {
    render(<AtlasMap recipe={recipe} />)
    fireEvent.error(screen.getByAltText('Mapa mundial de Aden'))
    expect(screen.getByRole('alert')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar zoom' }))
    const viewport = screen.getByLabelText('Localização de Rakeclaw Imp Hunter').querySelector('.atlas-view')!
    fireEvent.pointerDown(viewport, { pointerId: 1, clientX: 50, clientY: 50 })
    fireEvent.pointerMove(viewport, { pointerId: 1, clientX: 60, clientY: 60 })
    fireEvent.pointerUp(viewport, { pointerId: 1 })
  })

  it('aumenta o zoom ao clicar diretamente no mapa', () => {
    render(<AtlasMap recipe={recipe} />)
    const viewport = screen.getByRole('button', { name: /Mapa de Rakeclaw Imp Hunter/ })
    vi.spyOn(viewport, 'getBoundingClientRect').mockReturnValue({
      x: 0, y: 0, top: 0, left: 0, right: 400, bottom: 600, width: 400, height: 600, toJSON: () => ({}),
    })
    fireEvent.click(viewport, { clientX: 100, clientY: 150 })
    expect(screen.getByLabelText('Nível de zoom')).toHaveTextContent('200%')
    fireEvent.contextMenu(viewport, { clientX: 100, clientY: 150 })
    expect(screen.getByLabelText('Nível de zoom')).toHaveTextContent('100%')
  })

  it('controla zoom pelo scroll do mouse', () => {
    render(<AtlasMap recipe={recipe} />)
    const viewport = screen.getByRole('button', { name: /Mapa de Rakeclaw Imp Hunter/ })
    vi.spyOn(viewport, 'getBoundingClientRect').mockReturnValue({
      x: 0, y: 0, top: 0, left: 0, right: 400, bottom: 600, width: 400, height: 600, toJSON: () => ({}),
    })
    fireEvent.wheel(viewport, { deltaY: -100, clientX: 200, clientY: 300 })
    expect(screen.getByLabelText('Nível de zoom')).toHaveTextContent('150%')
    fireEvent.wheel(viewport, { deltaY: 100, clientX: 200, clientY: 300 })
    expect(screen.getByLabelText('Nível de zoom')).toHaveTextContent('100%')
  })

  it('solicita tela cheia', async () => {
    const requestFullscreen = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(HTMLElement.prototype, 'requestFullscreen', { configurable: true, value: requestFullscreen })
    render(<AtlasMap recipe={recipe} />)
    await userEvent.click(screen.getByRole('button', { name: 'Tela cheia' }))
    expect(requestFullscreen).toHaveBeenCalledOnce()
  })
})
