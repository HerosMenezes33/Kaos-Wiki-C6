#!/usr/bin/env node
/**
 * KAOS Visual Fidelity — Captura de personagens 3D C6 via L2ModelViewer3D
 * Renderiza personagens Interlude C6 em 4 níveis de jornada (1ª/2ª/3ª Classe, Noblesse)
 * usando o L2ModelViewer3D local + Playwright (offscreen WebGL capture).
 *
 * Pipeline integrado:
 *   1. Renderizar personagem 3D em tela transparente (PNG via canvas toDataURL)
 *   2. Salvar original em originals-backup/ com SHA-256
 *   3. Compor com background de localização C6 via kaos-visual.ps1 (replace-background)
 *   4. Otimizar WebP via kaos-visual.ps1 (preset card)
 *   5. Registrar no ASSET-REGISTRY.json
 *
 * Uso:
 *   node scripts/render-characters.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { chromium } from 'playwright';

const ROOT = 'D:\\Projetos\\KAOS-Atlas';
const BASE_URL = 'http://127.0.0.1:4173';
const BACKUP_DIR = `${ROOT}/data-engine/visual-engine/originals-backup`;
const OUTPUT_DIR = `${ROOT}/public/assets/portal2`;

fs.mkdirSync(BACKUP_DIR, { recursive: true });
fs.mkdirSync(OUTPUT_DIR, { recursive: true });

const CHARACTERS = [
  {
    id: 'journey-class-1',
    title: '1ª Classe',
    level: 'Lv. 20',
    raceKey: 'MFighter',
    label: 'Human Fighter (M)',
    scenario: 'talking-island-village.webp',
    // IDs de armadura C6 que existem no manifesto MFighter (NG-grade)
    armorIds: [23, 28, 35],
    weaponId: null,
    description: 'Guerreiro iniciante, armadura de couro leve NG-grade, Talking Island',
  },
  {
    id: 'journey-class-2',
    title: '2ª Classe',
    level: 'Lv. 40',
    raceKey: 'MFighter',
    label: 'Human Fighter (M)',
    scenario: 'giran-castle-town.webp',
    // Itens de grade intermediária disponíveis no manifesto
    armorIds: [347, 376, 381],
    weaponId: null,
    description: 'Aventureiro intermediário, armadura B-grade, Giran',
  },
  {
    id: 'journey-class-3',
    title: '3ª Classe',
    level: 'Lv. 76',
    raceKey: 'MFighter',
    label: 'Human Fighter (M)',
    scenario: 'execution-grounds.webp',
    // Itens de grade alta disponíveis no manifesto
    armorIds: [9030, 9031, 9034],
    weaponId: null,
    description: 'Personagem épico, armadura S-grade, Ol Mahum',
  },
  {
    id: 'journey-noblesse',
    title: 'Noblesse',
    level: 'Subclass 75',
    raceKey: 'MFighter',
    label: 'Human Fighter (M)',
    scenario: 'giran-castle-town.webp',
    armorIds: [9030, 9031, 9034],
    weaponId: null,
    description: 'Personagem nobre, armadura divina S-grade, Catedral de Aden',
  },
];

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

async function renderCharacter(character) {
  console.log(`\\n╔══════════════════════════════════════════════════╗`);
  console.log(`║  Renderizando: ${character.title} (${character.level}) ║`);
  console.log(`╚══════════════════════════════════════════════════╝`);
  console.log(`  Raça: ${character.raceKey} (${character.label})`);
  console.log(`  Armaduras: ${character.armorIds.join(', ') || '—'}`);
  console.log(`  Arma: ${character.weaponId || '—'}`);
  console.log(`  Cenário: ${character.scenario}`);

  const browser = await chromium.launch({
    headless: true,
    args: ['--enable-webgl', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-gpu-sandbox', '--disable-features=IsolateOrigins,site-per-process'],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: 1024, height: 768 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') console.log(`    [browser-err] ${msg.text()}`);
    });

    const qs = new URLSearchParams();
    if (character.armorIds && character.armorIds.length) qs.set('armorIds', character.armorIds.join(','));
    if (character.weaponId) qs.set('weaponId', String(character.weaponId));

    const url = `${BASE_URL}/embed/character/${character.raceKey}?${qs.toString()}&theme=dark&lang=pt-BR&interactive=1&layout=full`;
    console.log(`  URL: ${url}`);

    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });

    // Aguardar o viewer 3D ficar pronto (até 45s)
    let status = null;
    for (let i = 0; i < 45; i++) {
      status = await page.locator('[data-testid="kaos-3d-viewer"]').getAttribute('data-3d-status').catch(() => null);
      if (status === 'ready') break;
      if (status === 'error' || status === 'webgl-error') break;
      await new Promise((r) => setTimeout(r, 1000));
    }

    console.log(`  Viewer status: ${status || 'timeout'}`);

    if (status !== 'ready') {
      console.log('    ⚠ Viewer não ficou pronto, tentando capturar mesmo assim...');
    }

    await page.waitForTimeout(2000);

    // Extrair o canvas WebGL como PNG transparente
    // O canvas está dentro de .l2-viewer-3d-canvas_host
    const canvasDataUrl = await page.evaluate(() => {
      const host = document.querySelector('.l2-viewer-3d-canvas_host');
      const c = host ? host.querySelector('canvas') : document.querySelector('canvas');
      if (!c) return null;
      try { return c.toDataURL('image/png'); } catch { return null; }
    });

    let buf = null;
    if (canvasDataUrl && canvasDataUrl.startsWith('data:image/png;base64,')) {
      buf = Buffer.from(canvasDataUrl.slice('data:image/png;base64,'.length), 'base64');
    }

    // Fallback: CDP screenshot
    if (!buf || buf.length < 3000) {
      const cdp = await context.newCDPSession(page);
      const box = await page.locator('.l2-viewer-3d-canvas_host').boundingBox().catch(() => null);
      const params = { format: 'png' };
      if (box) params.clip = { x: Math.max(0, box.x), y: Math.max(0, box.y), width: box.width, height: box.height, scale: 2 };
      const { data } = await cdp.send('Page.captureScreenshot', params);
      buf = Buffer.from(data, 'base64');
      await cdp.detach();
    }

    if (!buf || buf.length < 3000) {
      console.log(`  ✗ Falha ao capturar canvas para ${character.id}`);
      await browser.close();
      return null;
    }

    // Salvar original não destrutivo no backup
    const originalPath = path.join(BACKUP_DIR, `char-${character.id}-c6-original.png`);
    fs.writeFileSync(originalPath, buf);
    const sha = sha256(buf);
    console.log(`  ✓ Personagem 3D capturado: ${buf.length} bytes, SHA-256: ${sha.substring(0, 16)}...`);
    console.log(`  Original salvo: ${originalPath}`);

    await browser.close();
    return { buf, originalPath, sha };
  } catch (err) {
    console.log(`  ✗ Erro ao renderizar ${character.id}: ${err.message}`);
    await browser.close().catch(() => {});
    return null;
  }
}

async function main() {
  console.log('╔══════════════════════════════════════════════════╗');
  console.log('║  KAOS Visual Fidelity — Captura de Personagens C6 ║');
  console.log('╚══════════════════════════════════════════════════╝');

  const results = {};

  for (const char of CHARACTERS) {
    const result = await renderCharacter(char);
    if (result) results[char.id] = result;
  }

  console.log('\\n╔══════════════════════════════════════════════════╗');
  console.log('║  CAPTURA DE PERSONAGENS CONCLUÍDA                ║');
  console.log(`║  Sucesso: ${Object.keys(results).length}/${CHARACTERS.length}                 ║`);
  console.log('╚══════════════════════════════════════════════════╝');

  const indexPath = path.join(OUTPUT_DIR, '.capture-index.json');
  fs.writeFileSync(indexPath, JSON.stringify(results, null, 2));
}

main().catch((err) => {
  console.error('Erro fatal:', err);
  process.exit(1);
});
