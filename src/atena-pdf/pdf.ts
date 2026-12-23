import { PDFDocument, concatTransformationMatrix, grayscale, rgb } from 'pdf-lib'
import type { Page } from './layout.ts'

const pt = 72 / 25.4

export async function makePDF(model: Page) {
  if (model.warnings.length) throw new Error(model.warnings[0])
  const doc = await PDFDocument.create()
  doc.setTitle('宛名')
  doc.setCreator('宛名PDF')
  const page = doc.addPage([model.width * pt, model.height * pt])
  // Mirror the preview's top-left coordinate system. drawSvgPath reverses the
  // Y axis again locally, as required by the font's unmodified outlines.
  page.pushOperators(concatTransformationMatrix(pt, 0, 0, -pt, 0, model.height * pt))
  const red = rgb(1, 0.18, 0)
  for (const { x, y, width, height, stroke } of model.frames) {
    if (height === 0) {
      page.drawLine({ start: { x, y }, end: { x: x + width, y }, thickness: stroke, color: red })
    } else {
      page.drawRectangle({ x, y, width, height, borderWidth: stroke, borderColor: red })
    }
  }
  for (const { path, x, y, scale } of model.outlines) {
    page.drawSvgPath(path, { x, y, scale, color: grayscale(0) })
  }
  return doc.save()
}
