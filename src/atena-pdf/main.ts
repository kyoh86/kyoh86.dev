import fontkit from '@pdf-lib/fontkit'
import { layout, sizes, zipDigits, type Address, type Page, type Settings } from './layout.ts'

const form = document.querySelector<HTMLFormElement>('#editor')!
const save = document.querySelector<HTMLButtonElement>('#save')!
const printButton = document.querySelector<HTMLButtonElement>('#print')!
const printSheet = document.querySelector<HTMLElement>('#print-sheet')!
const printStyle = document.createElement('style')
printStyle.media = 'print'
document.head.append(printStyle)
const loading = document.querySelector<HTMLElement>('#loading')!
const error = document.querySelector<HTMLElement>('#error')!
const sheet = document.querySelector<HTMLElement>('.sheet')!
const paper = document.querySelector<HTMLElement>('.paper')!
const output = document.querySelector<SVGSVGElement>('#output')!
const zoom = document.querySelector<HTMLDialogElement>('#zoom')!
let font: fontkit.Font
let current: Page | undefined
let submitted = false

function field(name: string) {
  return form.elements.namedItem(name) as HTMLInputElement
}

function address(from: boolean, placeholders = false): Address {
  function read(key: string) {
    const input = field(from ? 'from' + key[0].toUpperCase() + key.slice(1) : key)
    return placeholders ? input.placeholder : input.value.trim()
  }
  return { zip: read('zip'), address: read('address'), building: read('building'), company: read('company'), name: read('name') }
}

function settings(): Settings {
  const sender = address(true)
  return {
    recipient: address(false),
    sender: Object.values(sender).some(Boolean) ? sender : undefined,
    size: field('size').value as Settings['size'],
    direction: field('direction').value as Settings['direction'],
    frame: field('frame').value as Settings['frame'],
    honorific: field('honorific').value,
    kanji: field('kanji').checked,
    x: Number(field('x').value), y: Number(field('y').value),
  }
}

function setPaperSize(size: Settings['size']) {
  const { name, width, height } = sizes[size]
  sheet.style.setProperty('--ratio', String(width / height))
  sheet.querySelector('.width span')!.textContent = width + ' mm'
  sheet.querySelector('.height span')!.textContent = height + ' mm'
  paper.classList.toggle('naga3', size === 'naga3')
  document.querySelector('#paper-name')!.textContent = name
  output.setAttribute('viewBox', '0 0 ' + width + ' ' + height)
  printStyle.textContent = `@page { size: ${width}mm ${height}mm; margin: 0 }
    #print-sheet { width: ${width}mm; height: ${height}mm }`
}

function render(page: Page, example: boolean) {
  paper.querySelector('img')!.hidden = !example
  document.querySelector<HTMLElement>('#example')!.hidden = !example
  const fragment = document.createDocumentFragment()
  const ns = 'http://www.w3.org/2000/svg'
  for (const { x, y, width, height, stroke } of page.frames) {
    const path = document.createElementNS(ns, 'path')
    path.setAttribute('d', 'M' + x + ' ' + y + 'h' + width + (height ? 'v' + height + 'h-' + width + 'z' : ''))
    path.setAttribute('stroke-width', String(stroke))
    path.setAttribute('stroke', '#ef422e')
    path.setAttribute('fill', 'none')
    fragment.append(path)
  }
  for (const { path, x, y, scale } of page.outlines) {
    const glyph = document.createElementNS(ns, 'path')
    glyph.setAttribute('d', path)
    glyph.setAttribute('transform', 'translate(' + x + ' ' + y + ') scale(' + scale + ' ' + -scale + ')')
    fragment.append(glyph)
  }
  output.replaceChildren(fragment)
}

function validate(config: Settings) {
  const { recipient, sender } = config
  if (recipient.zip && !/^\d{7}$/.test(zipDigits(recipient.zip))) return ['zip', '宛先の郵便番号は7桁で入力してください。']
  if (!recipient.address) return ['address', '宛先の住所を入力してください。']
  if (!recipient.name && !recipient.company) return ['name', '宛先の氏名または会社名を入力してください。']
  if (sender?.zip && !/^\d{7}$/.test(zipDigits(sender.zip))) return ['fromZip', '差出人の郵便番号は7桁で入力してください。']
  for (const axis of ['x', 'y']) {
    if (!field(axis).value || !field(axis).validity.valid) return [axis, '印刷位置は−5〜5 mmの範囲で、0.5 mm刻みで入力してください。']
  }
}

function showError(message?: string) {
  error.hidden = !message
  error.textContent = message || ''
}

function refresh(focus = false) {
  if (!font) return
  current = undefined
  form.querySelector('[aria-invalid]')?.removeAttribute('aria-invalid')
  const config = settings()
  if (sheet.dataset.size !== config.size) {
    setPaperSize(config.size)
    sheet.dataset.size = config.size
  }
  const invalid = validate(config)
  const example = !Object.values(config.recipient).some(Boolean) && !config.sender
  if (example) config.recipient = address(false, true)
  try {
    const page = layout(font, config)
    render(page, example)
    if (submitted && invalid) {
      const [key, message] = invalid
      const input = field(key)
      input.setAttribute('aria-invalid', 'true')
      showError(message)
      if (focus) {
        const details = input.closest('details')
        if (details) details.open = true
        input.focus()
        input.setCustomValidity(message)
        input.reportValidity()
        input.setCustomValidity('')
      }
      return
    }
    showError(page.warnings[0])
    if (!invalid && !page.warnings.length && !example) current = page
  } catch {
    output.replaceChildren()
    showError('プレビューを作成できませんでした。入力した文字をご確認ください。')
  }
}

// Also handle the browser's own print command. Only copy validated address
// paths, never the sample, preview decorations, or form fields.
window.addEventListener('beforeprint', () => {
  refresh()
  printSheet.replaceChildren()
  if (!current) return
  const copy = output.cloneNode(true) as SVGSVGElement
  copy.removeAttribute('id')
  printSheet.append(copy)
})
window.addEventListener('afterprint', () => printSheet.replaceChildren())

form.addEventListener('input', () => refresh())
form.addEventListener('submit', async event => {
  event.preventDefault()
  submitted = true
  refresh(true)
  if (!current) return
  if (event.submitter === printButton) {
    window.print()
    return
  }
  const page = current
  const size = field('size').value
  save.disabled = true
  save.querySelector('span')!.textContent = 'PDFを作成中…'
  try {
    const { makePDF } = await import('./pdf.ts')
    const bytes = await makePDF(page)
    const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'atena-' + size + '.pdf'
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch {
    showError('PDFを作成できませんでした。通信環境を確認してもう一度お試しください。')
  } finally {
    save.disabled = false
    save.querySelector('span')!.textContent = 'PDFを保存'
  }
})

function clearAddress(from: boolean) {
  for (const key of Object.keys(address(from))) {
    field(from ? 'from' + key[0].toUpperCase() + key.slice(1) : key).value = ''
  }
  if (!from) field('honorific').value = '様'
  submitted = false
  refresh()
  field(from ? 'fromZip' : 'zip').focus()
}

document.querySelector('#clear')!.addEventListener('click', () => clearAddress(false))
document.querySelector('#clear-from')!.addEventListener('click', () => clearAddress(true))
document.querySelector('#show-help')!.addEventListener('click', () => {
  document.querySelector<HTMLDialogElement>('#help-dialog')!.showModal()
})
document.querySelector('#enlarge')!.addEventListener('click', () => {
  const copy = paper.cloneNode(true) as HTMLElement
  copy.querySelector('svg')!.removeAttribute('id')
  zoom.querySelector('#zoom-content')!.replaceChildren(copy)
  zoom.showModal()
  zoom.scrollTo(0, 0)
})
zoom.addEventListener('close', () => zoom.querySelector('#zoom-content')!.replaceChildren())
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.querySelector('.close')!.addEventListener('click', () => dialog.close())
  dialog.addEventListener('click', event => {
    if (event.target === dialog && !dialog.matches(':hover')) dialog.close()
  })
}

async function load() {
  try {
    const response = await fetch('/atena-pdf/fonts/SourceHanSerifJP-Regular.otf')
    if (!response.ok) throw new Error()
    font = fontkit.create(new Uint8Array(await response.arrayBuffer()))
    loading.hidden = true
    save.disabled = false
    printButton.disabled = false
    refresh()
  } catch {
    loading.textContent = '読み込みに失敗しました'
    showError('源ノ明朝を読み込めませんでした。ネットワークの接続を確認し、再読み込みしてください。')
  }
}
void load()
