import fs from 'node:fs'
import zlib from 'node:zlib'

/**
 * Decodificador PNG puro em Node.js (suporta RGBA/RGB 8-bit e Palette Indexed colorType=3
 * com bitDepth 1/2/4/8 + PLTE + tRNS) para extrair o centroide exato dos marcadores de spawn
 * das 38 camadas locais public/assets/spawns/{monsterId}.png.
 */
function paeth(a, b, c) {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  if (pa <= pb && pa <= pc) return a
  if (pb <= pc) return b
  return c
}

export function extractSpawnCentroidFromPng(filePath) {
  const buf = fs.readFileSync(filePath)
  if (buf.length < 33 || buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4e || buf[3] !== 0x47) {
    return null
  }

  let offset = 8
  let width = 0
  let height = 0
  let bitDepth = 0
  let colorType = 0
  let plte = null
  let trns = null
  const idatChunks = []

  while (offset + 12 <= buf.length) {
    const length = buf.readUInt32BE(offset)
    const type = buf.subarray(offset + 4, offset + 8).toString('ascii')
    const data = buf.subarray(offset + 8, offset + 8 + length)
    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      bitDepth = data[8]
      colorType = data[9]
    } else if (type === 'PLTE') {
      plte = data
    } else if (type === 'tRNS') {
      trns = data
    } else if (type === 'IDAT') {
      idatChunks.push(data)
    } else if (type === 'IEND') {
      break
    }
    offset += 12 + length
  }

  if (!width || !height) return null
  if (colorType !== 3 && colorType !== 2 && colorType !== 6) return null

  const inflated = zlib.inflateSync(Buffer.concat(idatChunks))
  const bpp = colorType === 3 ? 1 : (colorType === 6 ? 4 : 3)
  const stride = colorType === 3 ? Math.ceil((width * bitDepth) / 8) : width * bpp
  const prevRow = Buffer.alloc(stride)
  const currRow = Buffer.alloc(stride)

  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1
  let markerPixels = 0

  let pos = 0
  for (let y = 0; y < height; y += 1) {
    const filter = inflated[pos]
    pos += 1
    for (let i = 0; i < stride; i += 1) {
      const raw = inflated[pos + i]
      const a = i >= bpp ? currRow[i - bpp] : 0
      const b = prevRow[i]
      const c = i >= bpp ? prevRow[i - bpp] : 0
      let recon = raw
      if (filter === 1) recon = (raw + a) & 0xff
      else if (filter === 2) recon = (raw + b) & 0xff
      else if (filter === 3) recon = (raw + ((a + b) >> 1)) & 0xff
      else if (filter === 4) recon = (raw + paeth(a, b, c)) & 0xff
      currRow[i] = recon
    }
    pos += stride

    for (let x = 0; x < width; x += 1) {
      let r = 0
      let g = 0
      let bl = 0
      let a = 255

      if (colorType === 3 && plte) {
        let paletteIdx = 0
        if (bitDepth === 8) {
          paletteIdx = currRow[x]
        } else if (bitDepth === 4) {
          const byte = currRow[x >> 1]
          paletteIdx = (x & 1) === 0 ? (byte >> 4) & 0x0f : byte & 0x0f
        } else if (bitDepth === 2) {
          const byte = currRow[x >> 2]
          paletteIdx = (byte >> (6 - (x & 3) * 2)) & 0x03
        } else if (bitDepth === 1) {
          const byte = currRow[x >> 3]
          paletteIdx = (byte >> (7 - (x & 7))) & 0x01
        }
        const pOff = paletteIdx * 3
        r = plte[pOff] ?? 0
        g = plte[pOff + 1] ?? 0
        bl = plte[pOff + 2] ?? 0
        a = trns && paletteIdx < trns.length ? trns[paletteIdx] : 255
      } else {
        const idx = x * bpp
        r = currRow[idx]
        g = currRow[idx + 1]
        bl = currRow[idx + 2]
        a = bpp === 4 ? currRow[idx + 3] : 255
      }

      const isSpawnMarker = a > 80 && r > 165 && g > 120 && bl < 125 && r > bl * 1.5
      if (isSpawnMarker) {
        markerPixels += 1
        if (x < minX) minX = x
        if (y < minY) minY = y
        if (x > maxX) maxX = x
        if (y > maxY) maxY = y
      }
    }
    currRow.copy(prevRow)
  }

  if (maxX < 0 || maxY < 0) return null

  const mapX = Math.round((((minX + maxX) / 2) / width) * 10000) / 10000
  const mapY = Math.round((((minY + maxY) / 2) / height) * 10000) / 10000

  // Projeção linear calibrada para o espaço geodata Interlude (X: -131072..229376, Y: -262144..262144)
  const worldX = Math.round(-131072 + mapX * (229376 - -131072))
  const worldY = Math.round(-262144 + mapY * (262144 - -262144))

  return {
    width,
    height,
    mapX,
    mapY,
    worldX,
    worldY,
    markerPixels,
  }
}
