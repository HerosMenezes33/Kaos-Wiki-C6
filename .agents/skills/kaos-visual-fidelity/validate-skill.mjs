#!/usr/bin/env node
/**
 * Validação da skill kaos-visual-fidelity
 * Verifica instalação, espelhamento, dependências e estrutura de arquivos
 */

import fs from 'node:fs';
import path from 'node:path';

const CANONICAL = 'D:\\Projetos\\Skills\\KAOS-Visual-Fidelity';
const MIRROR = 'D:\\Projetos\\KAOS-Atlas\\.agents\\skills\\kaos-visual-fidelity';
const VISUAL_ENGINE_PS1 = 'D:\\KAOS-Visual-Engine\\kaos-visual.ps1';

let passed = 0;
let failed = 0;

function check(condition, message) {
  if (condition) {
    console.log(`  ✓ ${message}`);
    passed++;
  } else {
    console.log(`  ✗ ${message}`);
    failed++;
  }
}

console.log('╔══════════════════════════════════════════════════╗');
console.log('║  Validação da Skill: kaos-visual-fidelity v1.0.0 ║');
console.log('╚══════════════════════════════════════════════════╝\n');

// 1. Estrutura de diretórios
console.log('1. Estrutura de diretórios:');
check(fs.existsSync(`${CANONICAL}/SKILL.md`), 'SKILL.md no caminho canônico');
check(fs.existsSync(`${MIRROR}/SKILL.md`), 'SKILL.md espelhado no projeto');
check(fs.existsSync(`${CANONICAL}/scripts/kaos-visual-fidelity-pipeline.mjs`), 'Script de pipeline presente');
check(fs.existsSync(`${CANONICAL}/presets/journey-card.json`), 'Preset journey-card presente');
check(fs.existsSync(`${CANONICAL}/presets/banner-468x90.json`), 'Preset banner-468x90 presente');
check(fs.existsSync(`${CANONICAL}/tests/validate-skill.mjs`), 'Script de validação presente');

// 2. Conteúdo do SKILL.md
console.log('\n2. Conteúdo do SKILL.md:');
const skillContent = fs.readFileSync(`${CANONICAL}/SKILL.md`, 'utf8');
check(skillContent.includes('name: kaos-visual-fidelity'), 'Nome da skill correto');
check(skillContent.includes('version: 1.0.0'), 'Versão 1.0.0 declarada');
check(skillContent.includes('Pipeline de Produção Visual — 8 Etapas'), 'Pipeline de 8 etapas documentado');
check(skillContent.includes('Proibições absolutas'), 'Anti-AI-Slop documentado');
check(skillContent.includes('Lineage2AI'), 'Referência Lineage2AI citada');
check(skillContent.includes('Interlude C6'), 'Foco em Interlude C6');
check(skillContent.includes('kaos-visual.ps1'), 'Integração com Visual Engine');
check(skillContent.includes('WebP'), 'Otimização WebP especificada');

// 3. Espelhamento
console.log('\n3. Espelhamento (canônico ↔ projeto):');
const canonicalContent = fs.readFileSync(`${CANONICAL}/SKILL.md`, 'utf8');
const mirrorContent = fs.readFileSync(`${MIRROR}/SKILL.md`, 'utf8');
check(canonicalContent === mirrorContent, 'SKILL.md idêntico em canônico e mirror');

// 4. Registro no SKILLS-INVENTORY.json
console.log('\n4. Registro no SKILLS-INVENTORY.json:');
const inventoryPath = 'D:\\Projetos\\Skills\\SKILLS-INVENTORY.json';
if (fs.existsSync(inventoryPath)) {
  const inventory = JSON.parse(fs.readFileSync(inventoryPath, 'utf8'));
  const skillEntry = inventory.proprietarySkills?.find((s) => s.id === 'kaos-visual-fidelity');
  check(!!skillEntry, 'kaos-visual-fidelity registrado no SKILLS-INVENTORY.json');
  if (skillEntry) {
    check(skillEntry.version === '1.0.0', 'Versão 1.0.0 no inventário');
    check(skillEntry.canonicalPath === CANONICAL, 'Caminho canônico correto no inventário');
  }
} else {
  console.log('  ⚠ SKILLS-INVENTORY.json não encontrado — pular verificação');
}

// 5. Visual Engine disponível
console.log('\n5. KAOS Visual Engine:');
check(fs.existsSync(VISUAL_ENGINE_PS1), 'kaos-visual.ps1 disponível');

console.log(`\n═══════════════════════════════════════════════════════`);
console.log(`Resultado: ${passed} aprovado(s), ${failed} falhado(s)`);
if (failed > 0) {
  process.exit(1);
} else {
  console.log('✓ Skill kaos-visual-fidelity válida e pronta para uso.');
}