import { describe, expect, it } from 'vitest'
import { exportCollected, importCollected, loadCollected, saveCollected } from './storage'
import { vi } from 'vitest'

describe('persistência do checklist', () => {
  it('salva e restaura o estado', () => {
    saveCollected({ cokes: true, steel: false })
    expect(loadCollected()).toEqual({ cokes: true, steel: false })
  })

  it('recupera com segurança dados inválidos', () => {
    localStorage.setItem('kaos-atlas:collected:v1', '{inválido')
    expect(loadCollected()).toEqual({})
  })

  it('descarta tipos inesperados', () => {
    localStorage.setItem('kaos-atlas:collected:v1', JSON.stringify({ cokes: true, bad: '<script>', nested: {} }))
    expect(loadCollected()).toEqual({ cokes: true })
  })

  it('exporta um backup em JSON', () => {
    const createObjectURL = vi.fn(() => 'blob:backup')
    const revokeObjectURL = vi.fn()
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectURL })
    exportCollected({ cokes: true })
    expect(createObjectURL).toHaveBeenCalledOnce()
    expect(click).toHaveBeenCalledOnce()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:backup')
  })

  it('restaura apenas chaves conhecidas de um backup compatível', async () => {
    const file = { text: async () => JSON.stringify({ version: 1, collected: { cokes: true, desconhecida: true } }) } as File
    await expect(importCollected(file, new Set(['cokes']))).resolves.toEqual({ cokes: true })
  })
})
