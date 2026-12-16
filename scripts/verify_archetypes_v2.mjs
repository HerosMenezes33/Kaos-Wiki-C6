import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'

const BASE_URL = 'http://127.0.0.1:4173'
const OUT_DIR = 'D:/KAOS-Research/L2Tools-Engineering/screenshots/entity-viewer-v2'
fs.mkdirSync(OUT_DIR, { recursive: true })

async function run() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--enable-webgl', '--ignore-gpu-blocklist', '--no-sandbox'],
  })

  try {
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } })
    const page = await context.newPage()
    const cdp = await context.newCDPSession(page)
    const snap = async (filename) => {
      console.log('SNAP ->', filename)
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' })
      fs.writeFileSync(path.join(OUT_DIR, filename), Buffer.from(data, 'base64'))
    }

    const results = []
    const modal = page.locator('[data-testid="kaos-entity-viewer-v2"]')

    // 1. Test ALL 13 archetypes via direct canonical routes /items/:id and /monsters/:id
    const tests = [
      { label: 'Draconic Bow (Weapon SA + 3D)', url: '/items/7575', expect3d: true },
      { label: 'Short Sword (Weapon No-SA + 3D)', url: '/items/1', expect3d: true },
      { label: 'Imperial Crusader Breastplate (Armor 3D)', url: '/items/6373', expect3d: true },
      { label: 'Sealed Tallum Plate Armor (Sealed Armor)', url: '/items/5297', expect3d: false },
      { label: 'Necklace of Valakas (Boss Jewelry)', url: '/items/6657', expect3d: false },
      { label: 'Mithril Alloy (Material)', url: '/items/1885', expect3d: false },
      { label: 'Recipe: Draconic Bow 60% (Recipe)', url: '/items/7580', expect3d: false },
      { label: 'Soulshot: S-Grade (Consumable)', url: '/items/1467', expect3d: false },
      { label: 'Valakas (Grand Boss)', url: '/monsters/29028', expect3d: false, shot: 'after-grandboss-valakas-1920.png' },
      { label: 'Queen Ant (Grand Boss / Boss)', url: '/monsters/29001', expect3d: false },
      { label: 'Taurin (NPC Warehouse)', url: '/monsters/30086', expect3d: false },
      { label: 'Gremlin (Monster)', url: '/monsters/20001', expect3d: false },
      { label: 'Invalid Entity Graceful Error (#9999999)', url: '/items/9999999', expectError: true },
    ]
    for (const t of tests) {
      console.log('TEST ->', t.url)
      await page.goto(`${BASE_URL}${t.url}`, { waitUntil: 'domcontentloaded' })
      await page.locator('.kaos-ev2-title, .kaos-enc-modal-state.is-error').first().waitFor({ state: 'visible', timeout: 12000 }).catch(() => {})
      await page.waitForTimeout(450)
      const visible = await modal.isVisible().catch(() => false)
      let status3d = 'none'
      if (t.expect3d && visible) {
        await page.waitForFunction(() => {
          const s = document.querySelector('[data-testid="kaos-3d-viewer"]')
          return s && s.getAttribute('data-3d-status') !== 'loading'
        }, { timeout: 15000 }).catch(() => {})
        await page.waitForTimeout(700)
        status3d = (await page.locator('[data-testid="kaos-3d-viewer"]').getAttribute('data-3d-status').catch(() => 'none')) || 'none'
      }
      const title = await page.locator('.kaos-ev2-title').innerText().catch(() => '')
      const errorText = await page.locator('.kaos-enc-modal-state.is-error').innerText().catch(() => '')
      const tabs = await page.locator('.kaos-ev2-tabs button').count()
      const theme = await modal.getAttribute('data-entity-theme').catch(() => '')
      if (t.shot && visible) {
        await snap(t.shot)
      }
      results.push({
        label: t.label,
        url: t.url,
        visible,
        title,
        theme,
        tabs,
        status3d,
        errorText: errorText || null,
        ok: t.expectError ? Boolean(visible && errorText) : Boolean(visible && title && tabs >= 3 && (!t.expect3d || status3d === 'ready')),
      })
    }

    // 3. Re-capture EN-US + Light Mode Draconic Bow after flow-step contrast fix
    await page.goto(`${BASE_URL}/items/7575`, { waitUntil: 'domcontentloaded' })
    await page.evaluate(() => {
      localStorage.setItem('kaos_locale', 'en-US')
      localStorage.setItem('kaos_theme', 'light')
      document.documentElement.setAttribute('data-theme', 'light')
    })
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.locator('.kaos-ev2-title').waitFor({ state: 'visible', timeout: 12000 }).catch(() => {})
    await page.waitForFunction(() => {
      const s = document.querySelector('[data-testid="kaos-3d-viewer"]')
      return s && s.getAttribute('data-3d-status') === 'ready'
    }, { timeout: 15000 }).catch(() => {})
    await page.waitForTimeout(800)
    await snap('after-draconic-bow-en-light-1920.png')

    fs.writeFileSync(path.join(OUT_DIR, 'archetypes-report.json'), JSON.stringify(results, null, 2))
    console.log(JSON.stringify(results, null, 2))
  } finally {
    await browser.close()
  }
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
