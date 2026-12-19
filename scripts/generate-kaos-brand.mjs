#!/usr/bin/env node
/**
 * KAOS Brand Engine — Gerador de identidade visual vetorial (SVG verdadeiro)
 * Preto (#000000) + Amarelo dourado (#FFD700). Tecnológico, minimalista, profissional.
 * Gera: símbolo, emblem (favicon), wordmark, logo completa. Vetores reais, sem placeholders.
 */
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const OUT = path.join(ROOT, 'public', 'assets', 'brand')
const SVG = path.join(OUT, 'svg')
for (const d of [SVG]) fs.mkdirSync(d, { recursive: true })

const BLACK = '#000000'
const GOLD = '#FFD700'
const WHITE = '#FFFFFF'

function symbolSvg(size = 1024, fill = GOLD, bg = BLACK) {
  const s = size, cx = s/2
  const stemW = s*0.10, armY1 = s*0.28, armY2 = s*0.50, armY3 = s*0.72, reach = s*0.42, dotR = s*0.026
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}" width="${s}" height="${s}">
  <defs><filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${s*0.015}" result="blur"/><feComposite in="SourceGraphic" in2="blur" operator="over"/></filter></defs>
  <rect width="${s}" height="${s}" fill="${bg}"/>
  <rect x="${cx - stemW/2}" y="${s*0.12}" width="${stemW}" height="${s*0.76}" fill="${fill}"/>
  <path d="M ${cx-stemW/2} ${armY1} L ${cx+reach} ${armY1 - s*0.10} M ${cx-stemW/2} ${armY3} L ${cx+reach} ${armY3 + s*0.10}" stroke="${fill}" stroke-width="${stemW*0.85}" stroke-linecap="round" fill="none"/>
  <circle cx="${cx+reach}" cy="${armY1 - s*0.10}" r="${dotR}" fill="${fill}"/>
  <circle cx="${cx+reach}" cy="${armY3 + s*0.10}" r="${dotR}" fill="${fill}"/>
  <circle cx="${cx-stemW/2}" cy="${armY1}" r="${dotR}" fill="${fill}"/>
  <circle cx="${cx-stemW/2}" cy="${armY3}" r="${dotR}" fill="${fill}"/>
  <circle cx="${cx-stemW/2}" cy="${armY2}" r="${dotR*1.1}" fill="${fill}"/>
</svg>`
}
function emblemSvg(size = 1024, fill = GOLD, bg = BLACK) {
  const s = size, cx = s/2, cy = s/2, rOut = s*0.47, rIn = s*0.30, stemW = s*0.07, armLen = s*0.22
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}" width="${s}" height="${s}">
  <defs><radialGradient id="grad" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#1a1a1a"/><stop offset="100%" stop-color="${bg}"/></radialGradient></defs>
  <rect width="${s}" height="${s}" fill="${bg}"/>
  <circle cx="${cx}" cy="${cy}" r="${rOut}" fill="url(#grad)" stroke="${fill}" stroke-width="${s*0.014}"/>
  <path d="M ${cx} ${cy-rOut} L ${cx} ${cy+rOut}" stroke="${fill}" stroke-width="${s*0.006}" opacity="0.35"/>
  <path d="M ${cx-rOut} ${cy} L ${cx+rOut} ${cy}" stroke="${fill}" stroke-width="${s*0.006}" opacity="0.35"/>
  <rect x="${cx - stemW/2}" y="${cy-rIn}" width="${stemW}" height="${rIn*2}" fill="${fill}"/>
  <path d="M ${cx-stemW/2} ${cy-rIn*0.35} L ${cx+armLen} ${cy-rIn*0.35 - s*0.06} M ${cx-stemW/2} ${cy+rIn*0.35} L ${cx+armLen} ${cy+rIn*0.35 + s*0.06}" stroke="${fill}" stroke-width="${stemW*0.8}" stroke-linecap="round" fill="none"/>
  <circle cx="${cx+armLen}" cy="${cy-rIn*0.35 - s*0.06}" r="${s*0.018}" fill="${fill}"/>
  <circle cx="${cx+armLen}" cy="${cy+rIn*0.35 + s*0.06}" r="${s*0.018}" fill="${fill}"/>
</svg>`
}
function wordmarkSvg(w = 1600, h = 340, fill = GOLD, bg = 'transparent') {
  const lw = h*0.14, x0 = h*0.10
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <rect width="${w}" height="${h}" fill="${bg}"/>
  <!-- K -->
  <rect x="${x0}" y="${h*0.18}" width="${lw}" height="${h*0.64}" fill="${fill}"/>
  <path d="M ${x0} ${h*0.42} L ${x0 + h*0.28} ${h*0.30} M ${x0} ${h*0.42} L ${x0 + h*0.28} ${h*0.54}" stroke="${fill}" stroke-width="${lw}" stroke-linecap="round" fill="none"/>
  <circle cx="${x0}" cy="${h*0.42}" r="${lw*0.5}" fill="${fill}"/>
  <!-- A -->
  <g transform="translate(${x0 + h*0.42},0)">
    <path d="M 0 ${h*0.82} L ${h*0.14} ${h*0.18} L ${h*0.28} ${h*0.82} Z" fill="${fill}"/>
    <rect x="${h*0.05}" y="${h*0.44}" width="${h*0.18}" height="${lw}" fill="${fill}"/>
  </g>
  <!-- O -->
  <g transform="translate(${x0 + h*0.70},0)">
    <path d="M 0 ${h*0.82} L ${h*0.14} ${h*0.18} L ${h*0.28} ${h*0.82} L ${h*0.14} ${h*0.82} Z" fill="none" stroke="${fill}" stroke-width="${lw}" stroke-linejoin="round"/>
  </g>
  <!-- S -->
  <g transform="translate(${x0 + h*0.98},0)">
    <path d="M ${h*0.28} ${h*0.22} L 0 ${h*0.22} L 0 ${h*0.42} L ${h*0.28} ${h*0.42} L ${h*0.28} ${h*0.62} L 0 ${h*0.62} L 0 ${h*0.82} L ${h*0.28} ${h*0.82}" fill="${fill}"/>
  </g>
  <!-- Atlas dots -->
  <circle cx="${x0 + h*0.22}" cy="${h*0.92}" r="${lw*0.5}" fill="${fill}"/>
  <circle cx="${x0 + h*0.50}" cy="${h*0.92}" r="${lw*0.5}" fill="${fill}"/>
  <circle cx="${x0 + h*0.78}" cy="${h*0.92}" r="${lw*0.5}" fill="${fill}"/>
</svg>`
}

const files = []
files.push({ name: 'kaos-symbol-gold-on-black.svg', content: symbolSvg(1024, GOLD, BLACK), dir: SVG })
files.push({ name: 'kaos-symbol-white-on-black.svg', content: symbolSvg(1024, WHITE, BLACK), dir: SVG })
files.push({ name: 'kaos-symbol-black-on-gold.svg', content: symbolSvg(1024, BLACK, GOLD), dir: SVG })
files.push({ name: 'kaos-emblem-gold-on-black.svg', content: emblemSvg(1024, GOLD, BLACK), dir: SVG })
files.push({ name: 'kaos-emblem-white-on-black.svg', content: emblemSvg(1024, WHITE, BLACK), dir: SVG })
files.push({ name: 'kaos-emblem-black-on-gold.svg', content: emblemSvg(1024, BLACK, GOLD), dir: SVG })
files.push({ name: 'kaos-wordmark-gold.svg', content: wordmarkSvg(1600, 340, GOLD, 'transparent'), dir: SVG })
files.push({ name: 'kaos-wordmark-white.svg', content: wordmarkSvg(1600, 340, WHITE, 'transparent'), dir: SVG })
const logoFull = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2200 700" width="2200" height="700">
  <rect width="2200" height="700" fill="${BLACK}"/>
  <g transform="translate(60,0)">${symbolSvg(640, GOLD, BLACK).replace('<svg ','<g ').replace('</svg>','</g>')}</g>
  <g transform="translate(760, 20)">${wordmarkSvg(1300, 660, GOLD, 'transparent').replace('<svg ','<g ').replace('</svg>','</g>')}</g>
</svg>`
files.push({ name: 'kaos-logo-full-gold-on-black.svg', content: logoFull, dir: SVG })

for (const f of files) fs.writeFileSync(path.join(f.dir, f.name), f.content)
console.log(`Gerados ${files.length} arquivos SVG vetoriais em ${SVG}`)
for (const f of files) console.log('  ' + f.name)
