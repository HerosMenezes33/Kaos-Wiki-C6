import assert from 'node:assert/strict'
import test from 'node:test'
import { createPublicFeedStore, sanitizeCoverImage } from './public-feed-store.mjs'

test('sanitizeCoverImage aceita apenas assets locais e mídia pública da Wiki (zero hotlinks)', () => {
  assert.equal(sanitizeCoverImage('/assets/portal2/news-01.webp'), '/assets/portal2/news-01.webp')
  assert.equal(sanitizeCoverImage('/api/v1/public/media/abc.webp'), '/api/v1/public/media/abc.webp')
  assert.equal(sanitizeCoverImage('https://evil.example/cover.png'), '')
  assert.equal(sanitizeCoverImage('javascript:alert(1)'), '')
  assert.equal(sanitizeCoverImage(''), '')
})

test('createPublicFeedStore retorna null de forma segura sem DATABASE_URL', () => {
  assert.equal(createPublicFeedStore(''), null)
})
