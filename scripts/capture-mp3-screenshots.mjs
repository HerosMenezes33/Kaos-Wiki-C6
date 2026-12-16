import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const OUT_DIR = 'D:/Obsidian/Kaos/KAOS-Atlas/Referencias'
fs.mkdirSync(OUT_DIR, { recursive: true })

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } })
const page = await context.newPage()

const shots = [
  { route: '/side', file: 'mp3-recipes-side-1920.png', fullPage: false },
  { route: '/portal', file: 'mp61-portal-1920.png', fullPage: false },
  { route: '/workshop', file: 'mp61-workshop-graph-1920.png', fullPage: false },
  { route: '/simulator', file: 'mp61-simulator-1920.png', fullPage: false },
  { route: '/servers', file: 'mp61-servers-1920.png', fullPage: false },
  { route: '/clan', file: 'mp61-clan-locked-1920.png', fullPage: false },
  { route: '/search/Onde%20farmar%20Cokes%3F', file: 'mp4-search-1920.png', fullPage: false },
  { route: '/sets', file: 'mp3-sets-1920.png', fullPage: false },
  { route: '/companion/craft', file: 'mp4-companion-craft-1920.png', fullPage: false },
  { route: '/companion/farm', file: 'mp4-companion-farm-1920.png', fullPage: false },
  { route: '/admin', file: 'mp4-admin-1920.png', fullPage: false },
]

for (const s of shots) {
  await page.goto(`http://127.0.0.1:4173${s.route}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(300)
  await page.screenshot({ path: path.join(OUT_DIR, s.file), fullPage: s.fullPage })
  console.log('Captured:', s.file)
}

const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } })
const mPage = await mobileCtx.newPage()
await mPage.goto('http://127.0.0.1:4173/portal', { waitUntil: 'networkidle' })
await mPage.waitForTimeout(300)
await mPage.screenshot({ path: path.join(OUT_DIR, 'mp3-portal-mobile.png'), fullPage: false })
console.log('Captured: mp3-portal-mobile.png')

await browser.close()
