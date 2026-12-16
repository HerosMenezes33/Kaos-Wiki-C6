import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..', '..')
const REPORTS_DIR = path.join(ROOT, 'data-engine', 'reports')

const UA = 'KAOS-Atlas-DataEngine/3.0 (+local-research; factual-metadata-only)'

async function probeUrl(url) {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow' })
    const text = await res.text()
    return {
      url,
      finalUrl: res.url,
      status: res.status,
      contentType: res.headers.get('content-type') || '',
      length: text.length,
      text,
    }
  } catch (err) {
    return { url, status: 0, error: err.message, text: '' }
  }
}

async function run() {
  const [
    vindRobots,
    vindHome,
    pmfunRobots,
    pmfunSets,
    serveraSkillDesc,
  ] = await Promise.all([
    probeUrl('https://db.vindication.gr/robots.txt'),
    probeUrl('https://db.vindication.gr/pt/vindicationx4/'),
    probeUrl('https://lineage.pmfun.com/robots.txt'),
    probeUrl('https://lineage.pmfun.com/list/set'),
    probeUrl('https://l2-servera.com/en/wp-json/wp/v2/posts?categories=112&per_page=3&_fields=id,slug,title,link'),
  ])

  const vindLinks = [...new Set([...vindHome.text.matchAll(/href=["']([^"']+)["']/gi)].map((m) => m[1]))]
    .filter((h) => h.includes('vindication') || h.startsWith('/pt/'))
    .slice(0, 30)
  const vindIcons = [...new Set([...vindHome.text.matchAll(/src=["']([^"']+\.(?:png|webp|jpg|gif))["']/gi)].map((m) => m[1]))].slice(0, 15)

  const pmfunSetRows = (pmfunSets.text.match(/<tr\b/gi) || []).length
  const pmfunSetImages = [...new Set([...pmfunSets.text.matchAll(/src=["']([^"']+\.(?:png|gif|jpg|webp))["']/gi)].map((m) => m[1]))].slice(0, 15)

  const report = {
    auditedAt: new Date().toISOString(),
    sources: {
      vindication: {
        baseUrl: 'https://db.vindication.gr/pt/vindicationx4/',
        robotsStatus: vindRobots.status,
        robotsPreview: vindRobots.text.slice(0, 400),
        homeStatus: vindHome.status,
        homeLength: vindHome.length,
        hasCloudflareChallenge: /cf-browser-verification|just a moment|turnstile/i.test(vindHome.text),
        sampleNavLinks: vindLinks.slice(0, 15),
        sampleImages: vindIcons.slice(0, 10),
      },
      pmfun: {
        baseUrl: 'https://lineage.pmfun.com/list/set',
        robotsStatus: pmfunRobots.status,
        robotsPreview: pmfunRobots.text.slice(0, 400),
        setsStatus: pmfunSets.status,
        setsLength: pmfunSets.length,
        setsTableRowsDetected: pmfunSetRows,
        sampleSetIcons: pmfunSetImages.slice(0, 10),
      },
      l2ServeraSkillDesc: {
        endpoint: 'https://l2-servera.com/en/wp-json/wp/v2/posts?categories=112',
        status: serveraSkillDesc.status,
        sampleLength: serveraSkillDesc.length,
      },
    },
  }

  fs.mkdirSync(REPORTS_DIR, { recursive: true })
  fs.writeFileSync(path.join(REPORTS_DIR, 'mp3-source-audit.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8')
  console.log(JSON.stringify(report, null, 2))
}

run().catch((err) => { console.error(err); process.exit(1) })
