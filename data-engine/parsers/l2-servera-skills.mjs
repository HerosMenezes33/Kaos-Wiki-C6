import { decodeHtml, slugify, stripHtml } from './l2-servera-quests.mjs'

function inferTierFromSlug(slug = '', title = '') {
  const hay = `${slug} ${title}`.toLowerCase()
  if (/76-80|3rd|third|fortune-seeker|maestro|sagittarius|adventurer|archmage|soultaker|cardinal|hierophant|eva|shillien-saint|storm-screamer|ghost-sentinel|ghost-hunter|wind-rider|moonlight-sentinel|mystic-muse|elemental-master|spectral-master|arcana-lord|phoenix-knight|hell-knight|dreadnought|duelist|titan|grand-khavatari|dominator|doomcryer|sword-muse|spectral-dancer/.test(hay)) return 3
  if (/40-74|2nd|second/.test(hay)) return 2
  if (/20-36|1st|first/.test(hay)) return 1
  return 0
}

function cleanClassName(rawTitle = '') {
  return decodeHtml(rawTitle)
    .replace(/^Умения\s+профессии\s+/i, '')
    .replace(/^Скиллы\s+профессии\s+/i, '')
    .replace(/\s+Profession\s+Skills.*$/i, '')
    .replace(/\s+Skills.*$/i, '')
    .replace(/\s*\(\d+\s*[–—-]\s*\d+\)\s*$/i, '')
    .trim()
}

export function parseL2ServeraSkillClassPost(post, fetchedAt) {
  const rawTitle = post.title?.rendered ?? post.slug ?? ''
  const className = cleanClassName(rawTitle)
  const classSlug = slugify(className) || post.slug
  const tier = inferTierFromSlug(post.slug, rawTitle)
  const html = post.content?.rendered ?? ''

  const skills = []
  const seenSkillIds = new Set()

  // Parse structured table rows containing "ID <num>" from WP skill tables
  const rowRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi
  let currentCharLevel = null
  const chunks = html.split(/(?=<h[234]\b)/i)

  for (const chunk of chunks) {
    const headingMatch = chunk.match(/<h[234]\b[^>]*>([\s\S]*?)<\/h[234]>/i)
    if (headingMatch) {
      const hText = stripHtml(headingMatch[1])
      const lvl = hText.match(/(?:Character\s+)?level\s*:?\s*(\d{1,2})/i)
      if (lvl) currentCharLevel = Number(lvl[1])
    }

    let rowMatch
    while ((rowMatch = rowRegex.exec(chunk)) !== null) {
      const cells = [...rowMatch[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => stripHtml(m[1]))
      if (cells.length < 3) continue
      const firstCell = cells[0]
      const idMatch = firstCell.match(/\bID\s*(\d{1,5})\b/i)
      if (!idMatch) continue

      const gameSkillId = Number(idMatch[1])
      const namePart = firstCell.split(/\blvl\s*\d+/i)[0].split(/\bID\s*\d+/i)[0].trim()
      if (!namePart || namePart.length < 2) continue

      const activeText = (cells[1] ?? '').toLowerCase()
      const skillType = activeText.includes('yes') || activeText.includes('active') ? 'Ativa' : 'Passiva'
      const mpVal = Number((cells[2] ?? '').replace(/[^\d]/g, '')) || 0
      const spVal = Number((cells[3] ?? '').replace(/[^\d]/g, '')) || 0

      const dedupKey = `${classSlug}:${gameSkillId}`
      if (seenSkillIds.has(dedupKey)) continue
      seenSkillIds.add(dedupKey)

      skills.push({
        gameSkillId,
        slug: `${slugify(namePart)}-${gameSkillId}`,
        nameEn: namePart,
        namePt: namePart,
        classSlug,
        className,
        minLevel: currentCharLevel,
        skillType,
        mpCost: mpVal,
        spCost: spVal,
        chronicle: 'Interlude',
        sourceId: 'l2-servera',
        sourceUrl: post.link || `https://l2-servera.com/en/kategorii/wiki/skills/${post.slug}/`,
        fetchedAt,
      })
    }
  }

  return {
    sourcePostId: post.id,
    classRecord: {
      id: `class:${classSlug}`,
      slug: classSlug,
      nameEn: className,
      namePt: className,
      race: 'Interlude',
      tier,
      parentClassId: null,
      archetype: tier === 3 ? '3ª Classe' : tier === 2 ? '2ª Classe' : tier === 1 ? '1ª Classe' : 'Classe Base',
      chronicle: 'Interlude',
      sourceId: 'l2-servera',
      sourceUrl: post.link || `https://l2-servera.com/en/kategorii/wiki/skills/${post.slug}/`,
    },
    skills,
  }
}
