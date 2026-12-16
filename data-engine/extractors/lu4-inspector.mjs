import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const OUT_JSON = 'D:/Projetos/KAOS-Atlas/data-engine/reports/lu4-observed-dom.json'
const SHOT_DIR = 'D:/Obsidian/Kaos/KAOS-Atlas/Referencias/LU4-Reference'
fs.mkdirSync(SHOT_DIR, { recursive: true })

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await context.newPage()

const observedRequests = []
page.on('response', (resp) => {
  const url = resp.url()
  if (url.includes('112312312.xyz')) {
    observedRequests.push({
      url,
      status: resp.status(),
      contentType: resp.headers()['content-type'] ?? '',
    })
  }
})

let lu4Craft = {}
try {
  await page.goto('https://access.112312312.xyz/craft', { waitUntil: 'networkidle', timeout: 20000 })
  await page.waitForTimeout(1200)
  await page.screenshot({ path: path.join(SHOT_DIR, 'lu4-craft-observed.png'), fullPage: false })

  lu4Craft = await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('button, [role="tab"]')].map((el) => el.textContent?.trim()).filter(Boolean).slice(0, 60)
    const links = [...document.querySelectorAll('a[href]')].map((a) => ({ text: a.textContent?.trim(), href: a.getAttribute('href') })).slice(0, 60)
    const inputs = [...document.querySelectorAll('input, select')].map((el) => ({
      tag: el.tagName.toLowerCase(),
      type: el.getAttribute('type'),
      placeholder: el.getAttribute('placeholder'),
    })).slice(0, 40)
    const headings = [...document.querySelectorAll('h1, h2, h3, h4')].map((h) => h.textContent?.trim()).filter(Boolean).slice(0, 30)
    const hasCanvas = document.querySelectorAll('canvas').length
    const hasSvg = document.querySelectorAll('svg').length
    return {
      title: document.title,
      url: window.location.href,
      headings,
      buttons,
      links,
      inputs,
      hasCanvas,
      hasSvg,
      bodyTextSample: document.body.innerText.slice(0, 1500),
    }
  })
} catch (err) {
  lu4Craft = { error: err instanceof Error ? err.message : String(err) }
}

await browser.close()

const result = {
  observedAt: new Date().toISOString(),
  target: 'https://access.112312312.xyz/craft',
  lu4Craft,
  observedRequests: observedRequests.slice(0, 40),
}
fs.writeFileSync(OUT_JSON, `${JSON.stringify(result, null, 2)}\n`, 'utf8')
console.log('LU4 non-destructive inspection saved:', OUT_JSON)
console.log('Title:', lu4Craft.title, '| Buttons:', lu4Craft.buttons?.length, '| Links:', lu4Craft.links?.length, '| Canvas:', lu4Craft.hasCanvas, '| SVG:', lu4Craft.hasSvg)
