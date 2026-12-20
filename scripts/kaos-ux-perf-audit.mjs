/**
 * KAOS Wiki — Phase 1 Reproducible Browser UX Performance Audit (Mission 3)
 * Collects real Chromium Playwright telemetry across key routes (3 cold runs + 1 warm run):
 * TTFB, FCP, LCP, CLS, Load, Long Tasks, Transfer Bytes, Request Count, Duplicate Base URLs,
 * JS Heap, Console/Page Errors, and Broken Images.
 */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire('D:/Projetos/KAOS-Atlas/package.json');
const { chromium } = require('playwright');

const OUT_DIR = 'D:\\Obsidian\\Kaos\\KAOS-Atlas\\mission3-perf';
fs.mkdirSync(OUT_DIR, { recursive: true });
const LABEL = process.argv[2] || 'baseline';

const ROUTES = [
  { id: 'portal', url: 'http://127.0.0.1:4173/' },
  { id: 'encyclopedia', url: 'http://127.0.0.1:4173/encyclopedia' },
  { id: 'quests', url: 'http://127.0.0.1:4173/quests' },
  { id: 'mechanics', url: 'http://127.0.0.1:4173/mechanics' },
  { id: 'sets', url: 'http://127.0.0.1:4173/sets' },
  { id: 'skills', url: 'http://127.0.0.1:4173/skills' },
  { id: 'luxury', url: 'http://127.0.0.1:4173/luxury' },
  { id: 'seven-signs', url: 'http://127.0.0.1:4173/seven-signs' },
  { id: 'clan-hall', url: 'http://127.0.0.1:4173/clan-hall' },
  { id: 'sobre', url: 'http://127.0.0.1:4173/sobre' },
  { id: 'side', url: 'http://127.0.0.1:4173/side' },
];

const gitHead = execSync('git rev-parse --short HEAD', { cwd: 'D:\\Projetos\\KAOS-Atlas' }).toString().trim();
const browser = await chromium.launch({ headless: true });
const browserVersion = browser.version();

async function measureOnce(context, url) {
  const page = await context.newPage();
  const reqs = [];
  const errs = [];

  await page.addInitScript(() => {
    window.__kaosPerf = { lcp: 0, cls: 0, longTasks: 0, longTaskMs: 0 };
    try {
      new PerformanceObserver((list) => {
        const entries = list.getEntries();
        if (entries.length) window.__kaosPerf.lcp = Math.round(entries[entries.length - 1].startTime);
      }).observe({ type: 'largest-contentful-paint', buffered: true });
    } catch {}
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (!e.hadRecentInput) window.__kaosPerf.cls += e.value;
        }
      }).observe({ type: 'layout-shift', buffered: true });
    } catch {}
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          window.__kaosPerf.longTasks += 1;
          window.__kaosPerf.longTaskMs += Math.round(e.duration);
        }
      }).observe({ type: 'longtask', buffered: true });
    } catch {}
  });

  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('response', async (res) => {
    try {
      const headers = res.headers();
      const cl = Number(headers['content-length'] || 0);
      reqs.push({ url: res.url(), status: res.status(), bytes: cl, type: res.request().resourceType() });
    } catch {}
  });

  const resp = await page.goto(url, { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(1500);

  const metrics = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const fcpEntry = performance.getEntriesByName('first-contentful-paint')[0];
    const imgs = Array.from(document.querySelectorAll('img'));
    const broken = imgs.filter((i) => i.complete && i.naturalWidth === 0).length;
    const heapMB = performance.memory ? Math.round((performance.memory.usedJSHeapSize / 1048576) * 10) / 10 : null;
    return {
      ttfbMs: nav ? Math.round(nav.responseStart - nav.requestStart) : 0,
      fcpMs: fcpEntry ? Math.round(fcpEntry.startTime) : 0,
      lcpMs: window.__kaosPerf?.lcp || 0,
      cls: Math.round((window.__kaosPerf?.cls || 0) * 10000) / 10000,
      loadMs: nav ? Math.round(nav.loadEventEnd - nav.startTime) : 0,
      longTasks: window.__kaosPerf?.longTasks || 0,
      longTaskMs: window.__kaosPerf?.longTaskMs || 0,
      heapMB,
      imgCount: imgs.length,
      brokenImgs: broken,
    };
  });

  // Detect duplicate base URLs with different query strings (e.g. ?v=v13 vs ?v=retro2)
  const byBase = new Map();
  for (const r of reqs) {
    const base = r.url.split('?')[0];
    if (!byBase.has(base)) byBase.set(base, new Set());
    byBase.get(base).add(r.url);
  }
  const duplicateQueryUrls = [];
  for (const [base, set] of byBase.entries()) {
    if (set.size > 1) duplicateQueryUrls.push({ base, variants: Array.from(set) });
  }

  const totalBytes = reqs.reduce((a, b) => a + b.bytes, 0);
  await page.close();
  return {
    status: resp ? resp.status() : 0,
    ...metrics,
    requests: reqs.length,
    transferKB: Math.round(totalBytes / 1024),
    duplicateQueryUrls,
    pageErrors: errs.length,
  };
}

function median(arr) {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

const routeSummaries = [];
for (const r of ROUTES) {
  const coldRuns = [];
  for (let i = 0; i < 3; i++) {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    coldRuns.push(await measureOnce(ctx, r.url));
    await ctx.close();
  }
  // Warm run (reusing context cache)
  const warmCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  await measureOnce(warmCtx, r.url);
  const warm = await measureOnce(warmCtx, r.url);
  await warmCtx.close();

  const summary = {
    id: r.id,
    url: r.url,
    coldMedian: {
      ttfbMs: median(coldRuns.map((x) => x.ttfbMs)),
      fcpMs: median(coldRuns.map((x) => x.fcpMs)),
      lcpMs: median(coldRuns.map((x) => x.lcpMs)),
      cls: median(coldRuns.map((x) => x.cls)),
      loadMs: median(coldRuns.map((x) => x.loadMs)),
      longTasks: median(coldRuns.map((x) => x.longTasks)),
      longTaskMs: median(coldRuns.map((x) => x.longTaskMs)),
      requests: median(coldRuns.map((x) => x.requests)),
      transferKB: median(coldRuns.map((x) => x.transferKB)),
      heapMB: median(coldRuns.map((x) => x.heapMB ?? 0)),
      brokenImgs: Math.max(...coldRuns.map((x) => x.brokenImgs)),
      pageErrors: Math.max(...coldRuns.map((x) => x.pageErrors)),
    },
    warm: {
      loadMs: warm.loadMs,
      lcpMs: warm.lcpMs,
      requests: warm.requests,
      transferKB: warm.transferKB,
    },
    duplicateQueryUrls: coldRuns[0].duplicateQueryUrls,
  };
  routeSummaries.push(summary);
  console.log(`[${r.id}] coldMed: load=${summary.coldMedian.loadMs}ms lcp=${summary.coldMedian.lcpMs}ms cls=${summary.coldMedian.cls} lt=${summary.coldMedian.longTasks}(${summary.coldMedian.longTaskMs}ms) req=${summary.coldMedian.requests} KB=${summary.coldMedian.transferKB} dup=${summary.duplicateQueryUrls.length} broken=${summary.coldMedian.brokenImgs}`);
}

await browser.close();
const report = {
  label: LABEL,
  generatedAt: new Date().toISOString(),
  gitHead,
  nodeVersion: process.version,
  browserVersion,
  viewport: '1920x1080',
  runsPerRoute: 3,
  routes: routeSummaries,
};
const outFile = path.join(OUT_DIR, `perf-${LABEL}.json`);
fs.writeFileSync(outFile, JSON.stringify(report, null, 2));
console.log(`PERF_AUDIT_SAVED=${outFile}`);
