import campus from '../campus.svg'
import crest from '../crest.svg'
import { classLabel, dateInfo, themes } from './diary.js'
import { hasWork } from './parseHomework.js'
import { LAYOUT, cleanTemplate, fillOrbitGrid, minOrbitRow, orbitBodyHeight, orbitColumns } from './orbit.js'

const sans = '"DM Sans Variable", sans-serif'
const serif = 'Georgia, "Times New Roman", serif'
const rtl = /[\u0590-\u08ff\ufb50-\ufeff]/
const images = new Map()

function load(src) {
  if (src.startsWith('data:image/png')) {
    for (const key of images.keys()) {
      if (key !== src && key.startsWith('data:image/png')) images.delete(key)
    }
  }
  if (!images.has(src)) {
    const img = new Image()
    img.src = src
    images.set(
      src,
      img
        .decode()
        .then(() => img)
        .catch((error) => {
          images.delete(src)
          throw error
        }),
    )
  }
  return images.get(src)
}

function wrap(ctx, text, width) {
  const lines = []
  for (const part of text.split('\n')) {
    let line = ''
    for (const word of part.trim().split(/\s+/)) {
      const next = line ? line + ' ' + word : word
      if (ctx.measureText(next).width <= width) {
        line = next
        continue
      }
      if (line) lines.push(line)
      line = ''
      if (ctx.measureText(word).width <= width) line = word
      else
        for (const char of word) {
          if (ctx.measureText(line + char).width > width) {
            lines.push(line)
            line = ''
          }
          line += char
        }
    }
    if (line) lines.push(line)
  }
  return lines
}

function cell(ctx, value, width, size, { urduFont }, bold = false) {
  const urdu = rtl.test(value)
  const face = urduFont === 'naskh' ? '"Noto Naskh Arabic"' : '"Noto Nastaliq Urdu"'
  const font = (bold ? '700 ' : '450 ') + size + 'px "DM Sans Variable", ' + face + ', sans-serif'
  const lineHeight = Math.ceil(size * (urdu ? (urduFont === 'naskh' ? 1.8 : 2.25) : 1.38))
  ctx.font = font
  return { font, lines: wrap(ctx, value, width), lineHeight }
}

function paintCell(ctx, data, x1, x2, y, height, color, center = false) {
  ctx.font = data.font
  ctx.fillStyle = color
  ctx.textBaseline = 'alphabetic'
  const top = y + (height - data.lines.length * data.lineHeight) / 2
  data.lines.forEach((line, i) => {
    const isRTL = rtl.test(line.match(/\p{L}/u)?.[0] || '')
    ctx.direction = isRTL ? 'rtl' : 'ltr'
    ctx.textAlign = center ? 'center' : isRTL ? 'right' : 'left'
    const m = ctx.measureText(line)
    const mid = top + data.lineHeight * (i + 0.5)
    ctx.fillText(
      line,
      center ? (x1 + x2) / 2 : isRTL ? x2 : x1,
      mid + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
      x2 - x1,
    )
  })
}

function headerText(ctx, value, x, y, font, color, width, align = 'left') {
  ctx.font = font
  ctx.fillStyle = color
  ctx.direction = rtl.test(value) ? 'rtl' : 'ltr'
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillText(value, x, y, width)
}

function orbitHeader(ctx, img, doc, cols) {
  const { template, lineColor } = cleanTemplate(img)
  const header = doc.style.showClasswork ? img : template
  const top = LAYOUT.rows[0] + 1
  ctx.drawImage(header, 20, 0, 825, top, 20, 0, 825, top)
  const bodyHeight = img.height - top
  ctx.drawImage(template, 0, top, img.width, bodyHeight, 0, top, img.width, bodyHeight)
  const { dateStr, dayName } = dateInfo(doc.date)
  const labels = ['Diary ' + classLabel(doc.cls, doc.section), 'Day: ' + dayName, 'Date: ' + dateStr]
  ;[LAYOUT.classBox, LAYOUT.dayBox, LAYOUT.dateBox].forEach(([x, y, r, b], i) => {
    ctx.fillStyle = '#d7dde5'
    ctx.fillRect(x, y, r - x, b - y)
    headerText(
      ctx,
      labels[i],
      (x + r) / 2,
      (y + b) / 2,
      (i ? 'bold 16px ' : '30px ') + serif,
      '#151515',
      r - x - 6,
      'center',
    )
  })
  ctx.fillStyle = lineColor
  for (const x of cols) ctx.fillRect(x, top, 1, LAYOUT.rows.at(-1) - top + 1)
}

// Subject pictograms are drawn as vectors at export resolution.
const symbols = {
  English: ['#366bb1', 'M2 5Q7 3 12 6Q17 3 22 5V20Q17 18 12 21Q7 18 2 20ZM12 6V21'],
  Maths: ['#8654b3', 'M3 6H11M7 2V10M15 6H22M4 14L10 20M4 20L10 14M15 15H22M15 19H22'],
  Urdu: ['#d0782f', 'M4 20L7 14L17 4Q19 2 21 5L10 17ZM15 6L19 9M3 22H20'],
  Science: ['#11857b', 'M9 3H15M10 3V10L4 19Q3 21 6 21H18Q21 21 20 19L14 10V3M8 14H16'],
  Computer: ['#3b77ae', 'M2 4H22V17H2ZM12 17V21M7 21H17'],
  Islamiat: ['#288964', 'M20 15A9 9 0 1 1 9 4A8 8 0 0 0 20 15ZM18 3V9M15 6H21'],
}
function icon(ctx, name, x, y) {
  const [color, path] = symbols[name] || ['#5e7290', 'M5 3H19V21H5ZM9 8H15M9 12H15M9 16H12']
  ctx.save()
  ctx.translate(x, y)
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.stroke(new Path2D(path))
  ctx.restore()
}

function drawLogo(ctx, image, x, y, width, height) {
  const scale = Math.min(width / image.width, height / image.height)
  const w = image.width * scale,
    h = image.height * scale
  ctx.drawImage(image, x + (width - w) / 2, y + (height - h) / 2, w, h)
}

function schoolLayout(ctx, style, badge) {
  const { school, campus, session, motto, address, phone, email, website } = style
  const illustrated = style.template === 'campus'
  const width = illustrated ? (badge ? 400 : 468) : badge ? 712 : 802
  const subtitle = [campus, session && 'Session ' + session].filter(Boolean).join('  •  ')
  const name = cell(ctx, school, width, rtl.test(school) ? 23 : 27, style, true)
  if (!rtl.test(school)) {
    name.font = 'bold ' + (illustrated ? 26 : 31) + 'px ' + serif
    ctx.font = name.font
    name.lines = wrap(ctx, school, width)
  }
  const lines = [name, cell(ctx, subtitle, width, 17, style), cell(ctx, motto, width, 16, style)]
  const contact = [address, [phone, email, website].filter(Boolean).join('   •   ')]
    .filter(Boolean)
    .join('\n')
  const footer = cell(ctx, contact, 810, 16, style)
  const blockHeight = lines.reduce((total, line) => total + line.lineHeight * line.lines.length, 0)
  let textWidth = 0
  for (const line of lines) {
    ctx.font = line.font
    for (const text of line.lines) textWidth = Math.max(textWidth, ctx.measureText(text).width)
  }
  return {
    lines,
    textWidth,
    blockHeight,
    footer,
    top: (illustrated ? 290 : 266) + Math.max(0, blockHeight - 72),
    footerHeight: contact ? 22 + footer.lines.length * footer.lineHeight : 0,
  }
}

function schoolHeader(ctx, doc, art, badge, cols, layout) {
  const { template, theme } = doc.style
  const [, color, tint] = themes[theme]
  const isCampus = template === 'campus'
  const { longDate, dayName } = dateInfo(doc.date)
  const title = doc.style.showClasswork ? 'Daily Diary' : 'Homework Diary'
  const { top, lines, blockHeight, textWidth } = layout
  const h = top - 122
  const center = isCampus ? h - 112 : h - 95
  const midY = center - Math.max(0, blockHeight - 72) / 2
  const left = isCampus ? (badge ? 107 : 40) : badge ? 110 : 40
  const right = isCampus ? 508 : 860
  if (isCampus) {
    ctx.fillStyle = tint
    ctx.fillRect(0, 0, 900, h)
    ctx.drawImage(art, 494, h - 164, 406, 164)
    headerText(ctx, title, 39, h - 43, 'bold 46px ' + serif, color, 448)
  } else {
    headerText(ctx, title, 450, h - 31, 'bold 27px ' + serif, '#273648', 480, 'center')
    ctx.fillStyle = color
    for (const x of [40, 600]) ctx.fillRect(x, h - 32, 260, 1)
  }
  if (badge) drawLogo(ctx, badge, isCampus ? 38 : 450 - textWidth / 2 - 45, midY - 32, 55, 64)
  let y = midY - blockHeight / 2
  lines.forEach((line, i) => {
    const height = line.lines.length * line.lineHeight
    paintCell(ctx, line, left, right, y, height, i ? '#395758' : isCampus ? '#183b39' : color, !isCampus)
    y += height
  })
  ctx.fillStyle = color
  ctx.fillRect(0, h, 900, 3)
  const meta = [
    ['Class', doc.cls + (doc.section.trim() ? ' – ' + doc.section.trim() : '')],
    ['Day', dayName],
    ['Date', longDate],
  ]
  meta.forEach(([label, value], i) => {
    const x = [40, 327, 625][i]
    headerText(ctx, label + ':', x, h + 41, '500 19px ' + sans, '#58616b', 62)
    headerText(ctx, value, x + [61, 50, 57][i], h + 41, '700 19px ' + sans, '#1c2e39', 171)
  })
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.roundRect(40, top - 46, 820, 46, [8, 8, 0, 0])
  ctx.fill()
  const headers = cols.length === 4 ? ['Subject', 'Classwork', 'Homework'] : ['Subject', 'Homework']
  headers.forEach((label, i) =>
    headerText(ctx, label, cols[i] + 19, top - 22, '700 18px ' + sans, '#fff', 160),
  )
}

export async function prepareDiary(doc) {
  const { style } = doc
  const { template, fontSize, theme } = style
  const original = template === 'orbit',
    illustrated = template === 'campus'
  const urdu = style.urduFont === 'naskh' ? 'Noto Naskh Arabic' : 'Noto Nastaliq Urdu'
  const [art, badge] = await Promise.all([
    original ? load(import.meta.env.BASE_URL + 'template.png') : illustrated && load(campus),
    !original && style.logo !== 'none' && load(style.logo || crest),
    document.fonts.load('16px "' + urdu + '"', 'اردو'),
    document.fonts.load('450 16px ' + sans),
    document.fonts.load('700 16px ' + sans),
  ])
  const rows = doc.rows.filter((row) => row.name.trim() || hasWork(row))
  const withCW = style.showClasswork
  const [, color] = themes[theme]
  const cols = original ? orbitColumns(withCW) : withCW ? [40, 247, 536, 860] : [40, 253, 860]
  const width = original ? art.width : 900
  const ctx = document.createElement('canvas').getContext('2d')
  const layout = original ? null : schoolLayout(ctx, style, badge)
  const top = original ? LAYOUT.rows[0] : layout.top
  const pageRoom = original ? orbitBodyHeight : 690
  const rowPadding = original ? 8 : 14
  const maxTextHeight = original ? pageRoom - rowPadding : 435
  const chunks = [[]]
  let used = 0
  for (const row of rows) {
    const name = row.name.trim() || 'Notes'
    const values = withCW ? [name, row.cw, row.text] : [name, row.text]
    const cells = values.map((v, i) => {
      const padding = original ? 6 : 19
      const left = cols[i] + padding + (i === 0 && illustrated ? 35 : 0)
      const right = cols[i + 1] - padding
      const size = original && !i ? 13 : fontSize + (original ? 0 : 3)
      return { ...cell(ctx, v, right - left, size, style, !i), left, right }
    })
    // Keep the subject on each Orbit page when one assignment spans multiple downloads.
    const subjectLines = original ? cells[0].lines.slice() : []
    // Split extremely long cells before laying out pages. No truncation or fixed row limit.
    do {
      const part = cells.map((c) => ({
        ...c,
        lines: c.lines.splice(0, Math.floor(maxTextHeight / c.lineHeight)),
      }))
      if (original && !part[0].lines.length && subjectLines.length * part[0].lineHeight <= maxTextHeight) {
        part[0].lines = subjectLines
      }
      const height = Math.max(
        original ? minOrbitRow : 57,
        ...part.map((c) => c.lines.length * c.lineHeight + rowPadding),
      )
      if (used && (used + height > pageRoom || chunks.at(-1).length === 11)) {
        chunks.push([])
        used = 0
      }
      chunks.at(-1).push({ name, cells: part, height })
      used += height
    } while (cells.some((c) => c.lines.length))
  }
  return chunks.map((items, page) => {
    if (original) fillOrbitGrid(items)
    else while (items.length < 6) items.push({ height: 57 })
    const bottom = top + items.reduce((n, item) => n + item.height, 0)
    const pageNumberSpace = chunks.length > 1 ? 22 : 0
    const height = original
      ? art.height
      : bottom + (style.signatures ? 95 : 42) + layout.footerHeight + pageNumberSpace
    return (canvas) => {
      canvas.width = width * 2
      canvas.height = height * 2
      const g = canvas.getContext('2d')
      g.scale(2, 2)
      g.fillStyle = 'white'
      g.fillRect(0, 0, width, height)
      if (original) orbitHeader(g, art, doc, cols)
      else schoolHeader(g, doc, art, badge, cols, layout)
      let y = top
      items.forEach(({ cells, height: h, name }, i) => {
        if (!original) {
          g.fillStyle = i % 2 ? '#f8fafb' : 'white'
          g.fillRect(40, y, 820, h)
          if (illustrated && cells?.[0].lines.length) icon(g, name, 59, y + h / 2 - 12)
        }
        cells?.forEach((c, j) => {
          paintCell(g, c, c.left, c.right, y, h, j ? '#253341' : '#182f3a', original && j === 0)
        })
        y += h
        g.fillStyle = original ? '#222' : '#c2d0d1'
        g.fillRect(cols[0], y, cols.at(-1) - cols[0] + 1, 1)
      })
      if (!original) {
        g.fillStyle = '#c2d0d1'
        for (const x of cols) g.fillRect(x, top, 1, bottom - top)
        if (style.signatures) {
          for (const [label, x] of [
            ['Teacher’s signature', 40],
            ['Parent’s signature', 544],
          ]) {
            headerText(g, label, x, bottom + 57, '500 16px ' + sans, '#516371', 155)
            g.fillStyle = '#7c9193'
            g.fillRect(x + 158, bottom + 62, 158, 1)
          }
        }
        if (layout.footerHeight) {
          const y = bottom + (style.signatures ? 84 : 24)
          g.fillStyle = '#c2d0d1'
          g.fillRect(40, y, 820, 1)
          paintCell(g, layout.footer, 45, 855, y + 10, layout.footerHeight - 22, color, true)
        }
        if (chunks.length > 1)
          headerText(
            g,
            page + 1 + ' / ' + chunks.length,
            450,
            height - 20,
            '14px ' + sans,
            color,
            80,
            'center',
          )
      }
    }
  })
}
