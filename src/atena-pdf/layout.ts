import type { Font } from '@pdf-lib/fontkit'

const largePostal = { inset: 18, width: 10, height: 13.5, offsets: [0, 12, 24, 37, 49, 61, 73] }

export const sizes = {
  kaku2: {
    name: '角形2号', width: 240, height: 332,
    postal: largePostal,
  },
  naga3: {
    name: '長形3号', width: 120, height: 235,
    postal: { inset: 8, width: 5.7, height: 8, offsets: [0, 7, 14, 21.6, 28.4, 35.2, 42] },
  },
  a4: {
    name: 'A4用紙', width: 210, height: 297,
    postal: largePostal,
  },
}

export interface Address {
  zip: string
  address: string
  building: string
  company: string
  name: string
}
export interface Settings {
  size: keyof typeof sizes
  direction: 'vertical' | 'horizontal'
  frame: 'print' | 'existing' | 'none'
  honorific: string
  kanji: boolean
  x: number
  y: number
  recipient: Address
  sender?: Address
}

// All coordinates are in millimetres from the upper left. Only glyph paths are
// in font units, with their origin on the baseline and positive Y pointing up.
export interface Outline { path: string; x: number; y: number; scale: number }
export interface Frame { x: number; y: number; width: number; height: number; stroke: number }
export interface Page {
  width: number
  height: number
  outlines: Outline[]
  frames: Frame[]
  warnings: string[]
}

export function zipDigits(value: string) {
  return value.normalize('NFKC').replace(/[〒\s‐‑−ー―-]/gu, '')
}

export function verticalText(value: string, kanji: boolean) {
  const normalized = value
    .replace(/[ｦ-ﾟ]+/gu, part => part.normalize('NFKC'))
    .replace(/[-‐−－]/gu, '―')
    .replace(/[()[\]]/gu, c => String.fromCodePoint(c.charCodeAt(0) + 0xfee0))
  if (!kanji) return normalized
  return normalized.replace(/[0-9０-９]/gu, c => '〇一二三四五六七八九'[Number(c.normalize('NFKC'))])
}

export function layout(font: Font, settings: Settings): Page {
  const { width, height, postal } = sizes[settings.size]
  const { x, y, recipient, sender, honorific, frame } = settings
  const large = settings.size !== 'naga3'
  const page: Page = { width, height, outlines: [], frames: [], warnings: [] }
  const missing = new Set<string>()
  const em = font.unitsPerEm

  // Use the font's vertical alternates for punctuation, kana and long vowels.
  function line(value: string, cx: number, cy: number, size: number, limit: number,
                vertical = false, align: 'start' | 'center' = 'start', tracking = 0.04) {
    if (!value) return
    const text = value.normalize('NFC')
    const run = font.layout(text, vertical ? ['vert'] : [])
    if (run.glyphs.some(glyph => !glyph.id)) {
      for (const char of text) {
        if (!font.hasGlyphForCodePoint(char.codePointAt(0)!)) missing.add(char)
      }
      if (!missing.size) page.warnings.push('源ノ明朝で表示できない文字があります。')
    }
    const steps = run.positions.map(p => vertical ? 1 : p.xAdvance / em)
    const length = steps.reduce((sum, step) => sum + step, 0) + tracking * (steps.length - 1)
    const actual = Math.min(size, limit / length)
    if (actual < 3) page.warnings.push('文字が小さくなりすぎます。住所を2行に分けるか、入力を短くしてください。')
    let cursor = align === 'center' ? -length / 2 : 0
    run.glyphs.forEach((glyph, i) => {
      const pos = run.positions[i]
      const path = glyph.path.toSVG()
      if (path && glyph.id) {
        page.outlines.push({
          path,
          x: x + cx + actual * (vertical ? -glyph.advanceWidth / em / 2 : cursor + pos.xOffset / em),
          y: y + cy + actual * (0.38 + (vertical ? cursor + 0.5 : -pos.yOffset / em)),
          scale: actual / em,
        })
      }
      cursor += steps[i] + tracking
    })
  }

  // Japan Post measures the cells from the inside edge of the printed line.
  const digits = zipDigits(recipient.zip)
  const left = width - postal.inset - postal.width - postal.offsets[6]
  const top = large ? 18 : 12
  const center = top + postal.height / 2
  if (frame === 'none') {
    if (digits) line(digits.replace(/^(\d{3})(?=\d)/, '$1-'), width * 0.76, center,
      large ? 9 : 6, width * 0.4, false, 'center', 0.1)
  } else {
    postal.offsets.forEach((offset, i) => {
      const stroke = large ? (i < 3 ? 0.7 : 0.4) : (i < 3 ? 0.5 : 0.3)
      if (frame === 'print') {
        page.frames.push({
          x: left + offset + x - stroke / 2, y: top + y - stroke / 2,
          width: postal.width + stroke, height: postal.height + stroke, stroke,
        })
      }
      line(digits[i], left + offset + postal.width / 2, center, large ? 10 : 6, postal.width, false, 'center')
    })
    if (frame === 'print') {
      page.frames.push({
        x: left + postal.offsets[2] + postal.width + x, y: center + y,
        width: postal.offsets[3] - postal.offsets[2] - postal.width,
        height: 0, stroke: large ? 0.7 : 0.5,
      })
    }
  }

  const { address, building, company, name } = recipient
  const main = (name || company) ? [name || company, honorific].filter(Boolean).join('　') : ''
  const org = name ? company : ''
  const nameSize = large ? 15 : 10.5
  const addressSize = large ? 8.6 : 6
  if (settings.direction === 'vertical') {
    const end = height * (sender ? 0.75 : 0.91)
    const start = height * 0.175
    const second = start + addressSize * 2
    const labelTop = height * 0.32
    const nameX = width * (org ? 0.456 : 0.49)
    line(verticalText(address, settings.kanji), width * 0.844, start, addressSize, end - start, true)
    line(verticalText(building, settings.kanji), width * 0.747, second, addressSize * 0.91, end - second, true)
    line(verticalText(org, false), width * 0.596, height * 0.262, addressSize * 1.09, end - height * 0.262, true)
    line(verticalText(main, false), nameX, labelTop, nameSize, end - labelTop, true, 'start', 0.13)
  } else {
    const left = width * 0.115
    const limit = width - left * 2
    const top = height * 0.31
    line(address, left, top, addressSize, limit)
    line(building, left + addressSize, top + addressSize * 1.65, addressSize * 0.9, limit - addressSize)
    line(org, left, height * 0.46, addressSize * 1.05, limit)
    line(main, width / 2, height * (org ? 0.566 : 0.518), nameSize, limit, false, 'center', 0.1)
  }

  if (sender) {
    const size = large ? 5.2 : 4
    const senderZip = zipDigits(sender.zip).replace(/^(\d{3})(?=\d)/, '$1-')
    const lines = [senderZip && '〒' + senderZip, sender.address, sender.building, sender.company, sender.name].filter(Boolean)
    lines.forEach((s, i) => line(s, width * 0.085,
      height * 0.925 - (lines.length - 1 - i) * size * 1.48,
      i === lines.length - 1 ? size * 1.15 : size, width * 0.82))
  }
  if (missing.size) page.warnings.push('源ノ明朝で表示できない文字があります（' + [...missing].join('、') + '）。')
  return page
}
