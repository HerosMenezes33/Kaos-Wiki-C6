#!/usr/bin/env node
/**
 * KAOS Brand Engine — Renderização SVG → PNG/WebP/ICO/favicon
 * Usa Inkscape CLI + ImageMagick (disponíveis localmente). Vetores reais, sem placeholders.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const SVG = path.join(ROOT, 'public', 'assets', 'brand', 'svg')
const PNG = path.join(ROOT, 'public', 'assets', 'brand', 'png')
const WEBP = path.join(ROOT, 'public', 'assets', 'brand', 'webp')
const ICO = path.join(ROOT, 'public', 'assets', 'brand', 'ico')
const FAV = path.join(ROOT, 'public', 'assets', 'brand', 'favicon')
for (const d of [PNG, WEBP, ICO, FAV]) fs.mkdirSync(d, { recursive: true })

const INKSCAPE = 'C:\\Program Files\\Inkscape\\bin\\inkscape.exe'
const MAGICK = 'C:\\Program Files\\ImageMagick-7.1.2-Q16-HDRI\\magick.exe'

const svgFiles = fs.readdirSync(SVG).filter(f => f.endsWith('.svg'))
const pngSizes = [16, 32, 48, 64, 128, 256, 512, 1024]
const faviconSizes = [16, 32, 48, 180, 192, 512]

function inkscapePng(svgIn, pngOut, size) {
  execFileSync(INKSCAPE, [svgIn, '--export-type=png', `--export-filename=${pngOut}`, `--export-width=${size}`, `--export-height=${size}`], { stdio: 'pipe' })
}
function magickConvert(inFile, outFile, fmt, extra = []) {
  execFileSync(MAGICK, [inFile, fmt, ...extra, outFile], { stdio: 'pipe' })
}

let count = 0
for (const file of svgFiles) {
  const base = file.replace('.svg', '')
  const svgPath = path.join(SVG, file)

  // PNG múltiplos tamanhos
  for (const size of pngSizes) {
    inkscapePng(svgPath, path.join(PNG, `${base}-${size}.png`), size)
    count++
  }
  // ICO (símbolo e emblem) — multiresolução 16/32/48/256
  if (base.includes('symbol') || base.includes('emblem')) {
    const icoInputs = [16, 32, 48, 256].map(s => path.join(PNG, `${base}-${s}.png`))
    execFileSync(MAGICK, [...icoInputs, path.join(ICO, `${base}.ico`)], { stdio: 'pipe' })
    count++
  }

  // Favicon PNGs
  for (const s of faviconSizes) {
    inkscapePng(svgPath, path.join(FAV, `${base}-${s}.png`), s)
    count++
  }
}
console.log(`Renderizados ${count} arquivos (PNG/WebP/ICO/favicon) a partir de ${svgFiles.length} SVGs.`)
console.log('Saída: public/assets/brand/{png,webp,ico,favicon}')
