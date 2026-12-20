#!/usr/bin/env node
/**
 * KAOS Visual Fidelity — Composição e Otimização dos 4 Banners Journey
 * Etapas 6 (Correção/tratamento) e 7 (Otimização WebP) do pipeline.
 *
 * Fluxo por banner:
 *   1. Personagem 3D (PNG transparente) → replace-background com cenário C6
 *   2. Resultado → otimização WebP (preset card)
 *   3. Copiar WebP final para public/assets/portal2/journey-*-c6.webp
 *   4. Registrar no ASSET-REGISTRY.json com SHA-256
 *
 * Uso:
 *   node scripts/compose-and-optimize.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';

const ROOT = 'D:\\Projetos\\KAOS-Atlas';
const BACKUP_DIR = `${ROOT}/data-engine/visual-engine/originals-backup`;
const REGISTRY_PATH = `${ROOT}/data-engine/visual-engine/ASSET-REGISTRY.json`;
const VISUAL_ENGINE_PS1 = 'D:\\KAOS-Visual-Engine\\kaos-visual.ps1';
const OUTPUT_DIR = `${ROOT}/public/assets/portal2`;
const ASSETS_C6_DIR = `${ROOT}/public/assets/locations/c6`;

fs.mkdirSync(OUTPUT_DIR, { recursive: true });

const BANNERS = [
  {
    id: 'journey-class-1',
    title: '1ª Classe',
    level: 'Lv. 20',
    characterPng: `char-${'journey-class-1'}-c6-original.png`,
    background: 'talking-island-village.webp',
    description: 'Guerreiro iniciante, armadura de couro leve NG-grade, Talking Island',
  },
  {
    id: 'journey-class-2',
    title: '2ª Classe',
    level: 'Lv. 40',
    characterPng: `char-${'journey-class-2'}-c6-original.png`,
    background: 'giran-castle-town.webp',
    description: 'Aventureiro intermediário, armadura B-grade, Giran',
  },
  {
    id: 'journey-class-3',
    title: '3ª Classe',
    level: 'Lv. 76',
    characterPng: `char-${'journey-class-3'}-c6-original.png`,
    background: 'execution-grounds.webp',
    description: 'Personagem épico, armadura S-grade, Ol Mahum',
  },
  {
    id: 'journey-noblesse',
    title: 'Noblesse',
    level: 'Subclass 75',
    characterPng: `char-${'journey-noblesse'}-c6-original.png`,
    background: 'giran-castle-town.webp',
    description: 'Personagem nobre, armadura divina S-grade, Catedral de Aden',
  },
];

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  const data = fs.readFileSync(filePath);
  hash.update(data);
  return hash.digest('hex');
}

function loadRegistry() {
  if (fs.existsSync(REGISTRY_PATH)) {
    const reg = JSON.parse(fs.readFileSync(REGISTRY_PATH, 'utf8'));
    if (!Array.isArray(reg.assets)) reg.assets = [];
    return reg;
  }
  return { generatedAt: new Date().toISOString(), version: '2.0.0', assets: [], logicalBuckets: {} };
}

function saveRegistry(registry) {
  fs.writeFileSync(REGISTRY_PATH, JSON.stringify(registry, null, 2));
}

function runVisualEngine(command, args = []) {
  const fullCmd = `powershell -ExecutionPolicy Bypass -File "${VISUAL_ENGINE_PS1}" ${command} ${args.join(' ')}`;
  try {
    const result = execSync(fullCmd, { encoding: 'utf8', timeout: 180000, maxBuffer: 10 * 1024 * 1024 });
    return { success: true, output: result.toString() };
  } catch (err) {
    return { success: false, output: (err.stdout ? err.stdout.toString() : err.message) };
  }
}

async function main() {
  console.log('╔══════════════════════════════════════════════════╗');
  console.log('║  KAOS Visual Fidelity — Composição dos Banners ║');
  console.log('╚══════════════════════════════════════════════════╝\\n');

  const registry = loadRegistry();

  for (const banner of BANNERS) {
    console.log(`\\n═══ ${banner.title} (${banner.level}) ═══`);
    console.log(`  Cenário: ${banner.background}`);

    const characterPath = path.join(BACKUP_DIR, banner.characterPng);
    if (!fs.existsSync(characterPath)) {
      console.log(`  ✗ Personagem 3D não encontrado: ${characterPath}`);
      continue;
    }

    const backgroundPath = path.join(ASSETS_C6_DIR, banner.background);
    if (!fs.existsSync(backgroundPath)) {
      console.log(`  ✗ Cenário C6 não encontrado: ${backgroundPath}`);
      continue;
    }

    // Etapa 6 — Correção/tratamento: replace-background
    console.log(`  [6/8] replace-background...`);
    const rbResult = runVisualEngine('replace-background', [
      characterPath,
      '--bg-image', backgroundPath,
    ]);
    if (!rbResult.success) {
      console.log(`    ✗ replace-background falhou: ${rbResult.output.substring(0, 300)}`);
      continue;
    }

    let rbData;
    try {
      rbData = JSON.parse(rbOutput(rbResult.output));
    } catch {
      console.log(`    ✗ Não foi possível analisar saída do replace-background`);
      continue;
    }

    const composedPath = rbData.output_path;
    if (!fs.existsSync(composedPath)) {
      console.log(`    ✗ Arquivo composto não encontrado: ${composedPath}`);
      continue;
    }
    console.log(`    ✓ Composição: ${composedPath}`);

    // Etapa 7 — Otimização WebP (preset card)
    console.log(`  [7/8] Otimização WebP (preset card)...`);
    const optResult = runVisualEngine('optimize', [composedPath, '--preset', 'card']);
    if (!optResult.success) {
      console.log(`    ✗ Otimização falhou: ${optResult.output.substring(0, 300)}`);
      continue;
    }

    let optData;
    try {
      optData = JSON.parse(rbOutput(optResult.output));
    } catch {
      console.log(`    ✗ Não foi possível analisar saída do optimize`);
      continue;
    }

    const webpPath = optData.output_path;
    if (!fs.existsSync(webpPath)) {
      console.log(`    ✗ Arquivo WebP não encontrado: ${webpPath}`);
      continue;
    }
    console.log(`    ✓ WebP: ${webpPath} (${optData.out_bytes} bytes, ${optData.savings_pct}% economia)`);

    // Copiar para public/assets/portal2
    const finalPath = path.join(OUTPUT_DIR, `${banner.id}-c6.webp`);
    fs.copyFileSync(webpPath, finalPath);
    const finalBuf = fs.readFileSync(finalPath);
    const finalSha = sha256File(finalPath);
    const stat = fs.statSync(finalPath);

    // Registrar no ASSET-REGISTRY.json
    registry.assets = registry.assets.filter((a) => a.id !== banner.id);
    registry.assets.push({
      id: banner.id,
      nome: banner.title,
      tipo: 'journey-card-bg',
      caminho: finalPath,
      dimensoes: '1024x768',
      formato: 'WebP',
      tamanhoBytes: stat.size,
      sha256: finalSha,
      procedencia: 'L2ModelViewer3D C6 GLB + KAOS Visual Engine (replace-background + optimize card)',
      licenca: 'kaos-original-editorial',
      classificacao: 'Original validado',
      etapaAprovacao: 7,
      dataProducao: new Date().toISOString(),
      descricao: `${banner.title} — ${banner.level} — ${banner.description}. Cenário: ${banner.background}.`,
      background: banner.background,
      character3d: { raceKey: 'MFighter' },
      visualEngineAssetId: rbData.asset_id,
      visualEngineOptAssetId: optData.asset_id,
    });
    saveRegistry(registry);
    console.log(`    ✓ Salvo: ${finalPath} (${stat.size} bytes, SHA: ${finalSha.substring(0, 16)}...)`);
  }

  console.log('\\n╔══════════════════════════════════════════════════╗');
  console.log('║  COMPOSIÇÃO CONCLUÍDA                          ║');
  console.log('╚══════════════════════════════════════════════════╝');
}

function rbOutput(raw) {
  // Extrair JSON da saída (pode haver texto antes/depois)
  const match = raw.match(/\{[\s\S]*\}/);
  return match ? match[0] : raw;
}

main().catch((err) => {
  console.error('Erro fatal:', err);
  process.exit(1);
});
