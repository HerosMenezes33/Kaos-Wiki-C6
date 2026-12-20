const FORM_TYPES = new Set(['contact', 'feedback', 'bug_report', 'content_correction', 'partnership', 'community'])
const LOCALES = new Set(['pt-BR', 'en', 'es', 'ru'])
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/u

function text(value, max, { required = false } = {}) {
  const cleaned = String(value ?? '')
    .normalize('NFKC')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, max)
  if (required && !cleaned) throw new FormValidationError('required', 'Campo obrigatório ausente.')
  return cleaned
}

function email(value, { required = false } = {}) {
  const cleaned = text(value, 254).toLowerCase()
  if (required && !cleaned) throw new FormValidationError('email_required', 'E-mail obrigatório.')
  if (cleaned && !EMAIL_RE.test(cleaned)) throw new FormValidationError('email_invalid', 'E-mail inválido.')
  return cleaned
}

function safeUrl(value, max = 500) {
  const cleaned = text(value, max)
  if (!cleaned) return ''
  try {
    const parsed = new URL(cleaned)
    if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('protocol')
    parsed.username = ''
    parsed.password = ''
    return parsed.toString().slice(0, max)
  } catch {
    throw new FormValidationError('url_invalid', 'URL inválida.')
  }
}

export class FormValidationError extends Error {
  constructor(code, message, field = null) {
    super(message)
    this.name = 'FormValidationError'
    this.code = code
    this.field = field
  }
}

export function normalizeFormPayload(raw, forcedType = null) {
  const body = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const type = text(forcedType || body.type || body.kind, 40, { required: true })
  if (!FORM_TYPES.has(type)) throw new FormValidationError('type_invalid', 'Tipo de formulário inválido.', 'type')

  // Invisible honeypot used by the Global Form System. Humans must leave it empty.
  if (text(body.website, 200)) throw new FormValidationError('spam_detected', 'Envio recusado.')
  const startedAt = Number(body.formStartedAt || 0)
  if (startedAt > 0 && Date.now() - startedAt < 1500) {
    throw new FormValidationError('spam_detected', 'Envio rápido demais.')
  }

  const common = {
    type,
    subject: text(body.subject ?? body.title, 160, { required: true }),
    message: text(body.message ?? body.description, 10000, { required: true }),
    name: text(body.name ?? body.authorName, 100),
    email: email(body.email, { required: type === 'partnership' }),
    locale: LOCALES.has(body.locale) ? body.locale : 'pt-BR',
    sourceUrl: safeUrl(body.sourceUrl || body.pageUrl || ''),
  }

  if (type === 'feedback') {
    return { ...common, category: text(body.category || 'suggestion', 40) }
  }
  if (type === 'bug_report') {
    const severity = ['low', 'medium', 'high', 'critical'].includes(body.severity) ? body.severity : 'medium'
    return {
      ...common,
      severity,
      reproductionSteps: text(body.reproductionSteps, 6000),
      expectedBehavior: text(body.expectedBehavior, 4000),
      actualBehavior: text(body.actualBehavior, 4000),
    }
  }
  if (type === 'content_correction') {
    return {
      ...common,
      entityRef: text(body.entityRef, 300, { required: true }),
      proposedValue: text(body.proposedValue, 10000),
      evidenceUrl: safeUrl(body.evidenceUrl || ''),
    }
  }
  if (type === 'partnership') {
    return {
      ...common,
      organization: text(body.organization, 160, { required: true }),
      websiteUrl: safeUrl(body.websiteUrl || ''),
    }
  }
  if (type === 'community') {
    const allowedKinds = new Set(['photo', 'screenshot', 'video', 'tutorial', 'gallery'])
    return {
      ...common,
      kind: allowedKinds.has(body.kind) ? body.kind : 'screenshot',
      entityRef: text(body.entityRef, 300),
      mediaUpload: body.mediaUpload && typeof body.mediaUpload === 'object' ? body.mediaUpload : null,
      legacyMediaBase64: text(body.mediaBase64, 12 * 1024 * 1024),
      legacyMediaMime: text(body.mediaMime, 100),
    }
  }
  return common
}

export const FORM_TYPE_LIST = Object.freeze([...FORM_TYPES])
