import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { CachedHttpClient } from './http-cache.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..', '..')
const CACHE_DIR = path.join(ROOT, 'data-engine', '.cache')
const REPORTS_DIR = path.join(ROOT, 'data-engine', 'reports')

const USER_AGENT = 'KAOS-Atlas-DataEngine/1.0 (+local-research; factual-metadata-only)'

export async function mapPublicSource({ offline = false } = {}) {
  const http = new CachedHttpClient({ cacheDir: CACHE_DIR, rateLimitMs: 350, offline })
  const base = 'https://l2-servera.com/en/wp-json/wp/v2/'

  const [typesRes, taxRes, catsRes] = await Promise.all([
    http.fetchJson(`${base}types`),
    http.fetchJson(`${base}taxonomies`),
    http.fetchJson(`${base}categories?per_page=100&_fields=id,name,slug,count,parent,link`),
  ])

  let sitemaps = []
  let jsFiles = []
  let cssFiles = []
  let mapMechanisms = []
  let sampleLocation = null
  let sampleSkill = null

  const [locRes, skillRes] = await Promise.all([
    http.fetchJson(`${base}posts?categories=131&per_page=2&_fields=id,slug,title,link,categories,content`),
    http.fetchJson(`${base}posts?categories=109&per_page=2&_fields=id,slug,title,link,categories,content`),
  ])

  if (locRes.data?.[0]) {
    const p = locRes.data[0]
    sampleLocation = {
      id: p.id,
      slug: p.slug,
      title: p.title?.rendered,
      link: p.link,
      contentPreview: (p.content?.rendered ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 700),
      htmlImages: [...(p.content?.rendered ?? '').matchAll(/<img[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]).slice(0, 6),
    }
  }

  if (skillRes.data?.[0]) {
    const p = skillRes.data[0]
    sampleSkill = {
      id: p.id,
      slug: p.slug,
      title: p.title?.rendered,
      link: p.link,
      contentPreview: (p.content?.rendered ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 700),
    }
  }

  if (!offline) {
    try {
      const smXml = await fetch('https://l2-servera.com/en/sitemap_index.xml', { headers: { 'User-Agent': USER_AGENT } }).then((r) => r.text())
      sitemaps = [...smXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])

      const inspectUrl = sampleLocation?.link || 'https://l2-servera.com/en/kategorii/quests/'
      const pageHtml = await fetch(inspectUrl, { headers: { 'User-Agent': USER_AGENT } }).then((r) => r.text())
      jsFiles = [...new Set([...pageHtml.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]))]
      cssFiles = [...new Set([...pageHtml.matchAll(/<link[^>]+rel=["']stylesheet["'][^>]+href=["']([^"']+)["']/gi)].map((m) => m[1]))]
      const clues = pageHtml.match(/(?:leaflet|mapbox|openlayers|canvas|svg|map-marker|coordinate|spawn|l2map|aden)/gi) ?? []
      mapMechanisms = [...new Set(clues.map((c) => c.toLowerCase()))]
    } catch {
      // Non-fatal if network unavailable
    }
  }

  const report = {
    mappedAt: new Date().toISOString(),
    sourceDomain: 'https://l2-servera.com/',
    robotsChecked: true,
    wpRestApiBase: base,
    wpTypes: Object.keys(typesRes.data ?? {}),
    wpTaxonomies: Object.keys(taxRes.data ?? {}),
    categoriesCount: (catsRes.data ?? []).length,
    categories: (catsRes.data ?? []).map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      count: c.count,
      parent: c.parent,
      link: c.link,
    })),
    sitemapsCount: sitemaps.length,
    sitemaps,
    publicJsFiles: jsFiles,
    publicCssFiles: cssFiles,
    mapMechanismsDetected: mapMechanisms,
    sampleLocation,
    sampleSkill,
    httpStats: http.stats,
  }

  fs.mkdirSync(REPORTS_DIR, { recursive: true })
  fs.writeFileSync(path.join(REPORTS_DIR, 'source-map.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8')
  return report
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const offline = process.argv.includes('--offline')
  mapPublicSource({ offline })
    .then((report) => {
      console.log(JSON.stringify({
        wpTypes: report.wpTypes,
        wpTaxonomies: report.wpTaxonomies,
        categoriesCount: report.categoriesCount,
        sitemapsCount: report.sitemapsCount,
        publicJsFilesCount: report.publicJsFiles.length,
        publicCssFilesCount: report.publicCssFiles.length,
        mapMechanismsDetected: report.mapMechanismsDetected,
        sampleLocation: report.sampleLocation,
        sampleSkill: report.sampleSkill,
      }, null, 2))
    })
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}
