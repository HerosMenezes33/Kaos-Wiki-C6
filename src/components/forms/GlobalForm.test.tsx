import { describe, expect, it } from 'vitest'
import { sanitizePlainText, validateLength, validateRequired, validateSafeUrl } from './GlobalFormValidation'

describe('KAOS Global Form Validation utilities', () => {
  it('strips HTML tags and control characters from plain text inputs', () => {
    const clean = sanitizePlainText('  <script>alert(1)</script>Hello <b>Interlude</b>\u0007  ')
    expect(clean).toBe('alert(1)Hello Interlude')
  })

  it('validates required and bounded length constraints cleanly', () => {
    expect(validateRequired('   ', 'Obrigatório')).toEqual({ valid: false, message: 'Obrigatório' })
    expect(validateRequired('Aden', 'Obrigatório')).toEqual({ valid: true })
    expect(validateLength('ab', 3, 100, 'Curto', 'Longo')).toEqual({ valid: false, message: 'Curto' })
    expect(validateLength('abcdef', 3, 5, 'Curto', 'Longo')).toEqual({ valid: false, message: 'Longo' })
    expect(validateLength('abcd', 3, 5, 'Curto', 'Longo')).toEqual({ valid: true })
  })

  it('allows only safe http/https URLs and blocks javascript: schemes', () => {
    expect(validateSafeUrl('https://kaos.wiki/portal', 'URL inválida')).toEqual({ valid: true })
    expect(validateSafeUrl('javascript:alert(1)', 'URL inválida')).toEqual({
      valid: false,
      message: 'URL inválida',
    })
    expect(validateSafeUrl('', 'URL inválida')).toEqual({ valid: true })
  })
})
