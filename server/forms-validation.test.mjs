import assert from 'node:assert/strict'
import test from 'node:test'
import { FormValidationError, normalizeFormPayload } from './forms-validation.mjs'

test('normaliza contato privado e remove caracteres de controle', () => {
  const result = normalizeFormPayload({
    type: 'contact',
    subject: '  Ajuda\u0000 ',
    message: '  Mensagem legítima ',
    email: 'USER@example.com',
    locale: 'pt-BR',
  })
  assert.equal(result.subject, 'Ajuda')
  assert.equal(result.message, 'Mensagem legítima')
  assert.equal(result.email, 'user@example.com')
})

test('parceria exige e-mail e organização', () => {
  assert.throws(
    () => normalizeFormPayload({ type: 'partnership', subject: 'Parceria', message: 'Proposta' }),
    (error) => error instanceof FormValidationError && error.code === 'email_required',
  )
})

test('correção exige referência da entidade e só aceita URL HTTP(S)', () => {
  assert.throws(
    () => normalizeFormPayload({ type: 'content_correction', subject: 'Erro', message: 'Corrigir', entityRef: '' }),
    FormValidationError,
  )
  assert.throws(
    () => normalizeFormPayload({ type: 'content_correction', subject: 'Erro', message: 'Corrigir', entityRef: 'quest:350', evidenceUrl: 'javascript:alert(1)' }),
    (error) => error.code === 'url_invalid',
  )
})

test('honeypot e envio rápido são rejeitados', () => {
  assert.throws(
    () => normalizeFormPayload({ type: 'feedback', subject: 'x', message: 'y', website: 'spam.example' }),
    (error) => error.code === 'spam_detected',
  )
  assert.throws(
    () => normalizeFormPayload({ type: 'feedback', subject: 'x', message: 'y', formStartedAt: Date.now() }),
    (error) => error.code === 'spam_detected',
  )
})
