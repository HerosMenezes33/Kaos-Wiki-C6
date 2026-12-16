import { decodeHtml, slugify, stripHtml } from './l2-servera-quests.mjs'

export function parseL2ServeraLocationPost(post, fetchedAt) {
  const nameEn = decodeHtml(post.title?.rendered ?? post.slug ?? '')
  const plain = stripHtml(post.content?.rendered ?? '')
  const head = plain.slice(0, 1600)

  let minLevel = null
  let maxLevel = null
  const lvlMatch = head.match(/(\d{1,2})\s*[–—-]\s*(\d{1,2})\s*Levels?/i) ?? head.match(/Levels?\s*:?\s*(\d{1,2})\s*[–—-]\s*(\d{1,2})/i)
  if (lvlMatch) {
    const a = Number(lvlMatch[1])
    const b = Number(lvlMatch[2])
    if (a >= 1 && b >= a && b <= 85) {
      minLevel = a
      maxLevel = b
    }
  }

  let locationType = 'zone'
  if (/town|village|city|wharf|harbor|castle/i.test(nameEn)) locationType = 'settlement'
  else if (/catacomb|necropolis|rift|dungeon|cave|lair|tomb|cruma|tower|instance/i.test(`${nameEn} ${head.slice(0, 300)}`)) locationType = 'dungeon'

  const mobsMatch = head.match(/(\d{1,4})\s+Monsters?\b/i)
  const raidsMatch = head.match(/(\d{1,3})\s+Raid\s+boss/i)

  return {
    sourcePostId: post.id,
    slug: slugify(nameEn) || post.slug,
    nameEn,
    namePt: nameEn,
    locationType,
    minLevel,
    maxLevel,
    monstersCount: mobsMatch ? Number(mobsMatch[1]) : null,
    raidBossesCount: raidsMatch ? Number(raidsMatch[1]) : null,
    chronicle: 'Interlude',
    sourceId: 'l2-servera',
    sourceUrl: post.link || `https://l2-servera.com/en/kategorii/wiki/locations/${post.slug}/`,
    fetchedAt,
  }
}
