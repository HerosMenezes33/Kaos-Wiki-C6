import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import test from 'node:test'
import { createFormsRouter } from './forms-router.mjs'

function request(method, body = null, headers = {}) {
  const req = Readable.from(body === null ? [] : [Buffer.from(JSON.stringify(body))])
  req.method = method
  req.headers = { 'user-agent': 'forms-test', ...headers }
  req.socket = { remoteAddress: '127.0.0.1' }
  return req
}

function response() {
  return {
    status: 0,
    headers: {},
    chunks: [],
    writeHead(status, headers) { this.status = status; this.headers = headers },
    end(chunk = '') { this.chunks.push(Buffer.from(chunk)) },
    json() { return JSON.parse(Buffer.concat(this.chunks).toString('utf8')) },
  }
}

function mockStore() {
  const created = []
  return {
    created,
    async rateLimit() { return { allowed: true, retryAfter: 600 } },
    async getIdempotent() { return null },
    async saveIdempotent() {},
    async create(input) {
      created.push(input)
      return { id: `id-${created.length}`, status: input.type === 'community' ? 'pending' : 'new', created_at: '2026-12-20T00:00:00.000Z' }
    },
    async publicApproved() { return [{ id: 'approved-1', status: 'approved' }] },
    async metrics() { return { contact: { new: 1 } } },
    async list() { return [{ id: 'private-1', email_masked: 'u***@example.com' }] },
    async update() { return { id: 'private-1', status: 'resolved' } },
  }
}

test('endpoint legado separa feedback institucional da comunidade pública', async () => {
  const store = mockStore()
  const router = createFormsRouter({ store })
  const req = request('POST', { kind: 'feedback', title: 'Sugestão', description: 'Mensagem' })
  const res = response()
  await router(req, res, '/api/v1/public/contributions', new URL('http://localhost/api/v1/public/contributions'), '127.0.0.1')
  assert.equal(res.status, 201)
  assert.equal(store.created[0].type, 'feedback')
  assert.equal(res.json().type, 'feedback')
})

test('contribuição comunitária permanece pending e listagem retorna somente aprovadas do store', async () => {
  const store = mockStore()
  const router = createFormsRouter({ store })
  const postRes = response()
  await router(
    request('POST', { kind: 'screenshot', title: 'Imagem', description: 'Descrição' }),
    postRes,
    '/api/v1/public/contributions',
    new URL('http://localhost/api/v1/public/contributions'),
    '127.0.0.1',
  )
  assert.equal(postRes.json().status, 'pending')
  assert.equal(store.created[0].type, 'community')
  const getRes = response()
  await router(request('GET'), getRes, '/api/v1/public/contributions', new URL('http://localhost/api/v1/public/contributions'), '127.0.0.1')
  assert.deepEqual(getRes.json().items, [{ id: 'approved-1', status: 'approved' }])
})

test('admin exige autorização RBAC antes de consultar inbox', async () => {
  const store = mockStore()
  let permission = ''
  const router = createFormsRouter({
    store,
    authorizeAdmin(_req, _res, required) {
      permission = required
      return { user: { id: 1, role: 'moderator', permissions: ['forms:read'] } }
    },
  })
  const res = response()
  await router(
    request('GET'),
    res,
    '/api/admin/forms',
    new URL('http://localhost/api/admin/forms?type=contact'),
    '127.0.0.1',
  )
  assert.equal(permission, 'forms:read')
  assert.equal(res.status, 200)
  assert.equal(res.json().items[0].email_masked, 'u***@example.com')
})

test('capabilities não expõe configuração sensível', async () => {
  const router = createFormsRouter({ store: mockStore() })
  const res = response()
  await router(request('GET'), res, '/api/v1/public/forms/capabilities', new URL('http://localhost/api/v1/public/forms/capabilities'))
  const payload = res.json()
  assert.equal(payload.persistence, 'neon')
  assert.equal(JSON.stringify(payload).includes('DATABASE_URL'), false)
})

test('falha interna em GET /api/v1/public/contributions retorna 503 seguro sem vazar detalhes do banco', async () => {
  const failingStore = {
    ...mockStore(),
    async publicApproved() {
      throw new Error('NeonDbError: relation "community_submissions" does not exist at parse_relation.c')
    },
  }
  const router = createFormsRouter({ store: failingStore })
  const res = response()
  await router(
    request('GET'),
    res,
    '/api/v1/public/contributions',
    new URL('http://localhost/api/v1/public/contributions'),
    '127.0.0.1',
  )
  assert.equal(res.status, 503)
  const payload = res.json()
  assert.equal(payload.ok, false)
  assert.equal(payload.code, 'contributions_unavailable')
  assert.equal(JSON.stringify(payload).includes('community_submissions'), false)
  assert.equal(JSON.stringify(payload).includes('NeonDbError'), false)
})
