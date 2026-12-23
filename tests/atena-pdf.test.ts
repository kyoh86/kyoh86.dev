import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import fontkit from '@pdf-lib/fontkit'
import { PDFDocument } from 'pdf-lib'
import { layout, verticalText, zipDigits, type Settings } from '../src/atena-pdf/layout.ts'
import { makePDF } from '../src/atena-pdf/pdf.ts'

const font = fontkit.create(readFileSync('public/atena-pdf/fonts/SourceHanSerifJP-Regular.otf'))
const recipient = {
  zip: '〒１００－０００５', address: '東京都千代田区丸の内1-2-3',
  building: '第一ハイツ３０１号室', company: '株式会社あおば企画', name: '𠮷田 髙﨑',
}
const defaults: Settings = {
  size: 'kaku2', direction: 'vertical', frame: 'print',
  x: 0, y: 0, kanji: true, honorific: '様', recipient,
}

test('全角数字とハイフンを含む郵便番号を正規化する', () => {
  assert.equal(zipDigits(recipient.zip), '1000005')
  assert.equal(zipDigits('123 4567'), '1234567')
  assert.notEqual(zipDigits('123x4567'), '1234567')
})

test('縦書きの住所では長音と番地の区切りを区別する', () => {
  assert.equal(verticalText('ｺｰﾎﾟ1-20（３０１）', true), 'コーポ一―二〇（三〇一）')
  assert.equal(verticalText('1-2-3', false), '1―2―3')
  const page = layout(font, { ...defaults, recipient: { ...recipient, address: 'コーポ' } })
  assert.ok(page.outlines.some(o => o.path === font.layout('ー', ['vert']).glyphs[0].path.toSVG()))
})

for (const [size, width, height, top, right] of [
  ['kaku2', 240, 332, 18, 18],
  ['naga3', 120, 235, 12, 8],
  ['a4', 210, 297, 18, 18],
] as const) {
  test(size + ' の郵便番号は枠内に揃い、印刷済みの枠を省略しても位置が変わらない', () => {
    const page = layout(font, { ...defaults, size })
    assert.equal(page.frames.length, 8)
    const cell = page.frames[6]
    assert.ok(Math.abs(cell.x + cell.width - cell.stroke / 2 - (width - right)) < 1e-6)
    assert.ok(Math.abs(cell.y + cell.stroke / 2 - top) < 1e-6)
    const existing = layout(font, { ...defaults, size, frame: 'existing' })
    assert.deepEqual(existing.frames, [])
    assert.deepEqual(existing.outlines, page.outlines)
    const plain = layout(font, { ...defaults, size, frame: 'none' })
    assert.deepEqual(plain.frames, [])
    assert.equal(plain.outlines.length, page.outlines.length + 1)
  })

  for (const direction of ['vertical', 'horizontal'] as const) {
    test(size + ' ' + direction + ' のPDFは実寸1ページで宛名と差出人が収まる', async () => {
      const page = layout(font, { ...defaults, size, direction, sender: recipient, x: 5, y: -5 })
      assert.deepEqual(page.warnings, [])
      assert.ok(page.outlines.length > 65)
      for (const g of page.outlines) {
        assert.ok(g.x > 0 && g.x < width && g.y > 0 && g.y < height)
        assert.ok(g.path && g.scale > 0)
      }
      const pdf = await PDFDocument.load(await makePDF(page))
      assert.equal(pdf.getPageCount(), 1)
      const box = pdf.getPage(0).getSize()
      assert.ok(Math.abs(box.width * 25.4 / 72 - width) < 0.001)
      assert.ok(Math.abs(box.height * 25.4 / 72 - height) < 0.001)
    })
  }
}

test('会社名だけの場合に敬称を一度だけ付ける', () => {
  const page = layout(font, { ...defaults, honorific: '御中', recipient: { ...recipient, name: '' } })
  const end = page.outlines.slice(-2)
  assert.deepEqual(end.map(g => g.path), font.layout('御中').glyphs.map(g => g.path.toSVG()))
  assert.equal(page.outlines.filter(g => g.path === end[0].path).length, 1)
})

test('未収録文字や小さすぎる文字を黙って出力しない', async () => {
  for (const name of ['山田😀', '山'.repeat(70)]) {
    const page = layout(font, { ...defaults, recipient: { ...recipient, name } })
    assert.ok(page.warnings.length)
    await assert.rejects(makePDF(page))
  }
})
