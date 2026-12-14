// Pixel layout measured from the template image (865 x 604).
export const LAYOUT = {
  rows: [212, 250, 283, 323, 356, 391, 424, 457, 490, 525, 558, 591], // 11 rows
  cols: [24, 112, 491, 843], // table edges: subject | class work | home work
  classBox: [492, 24, 839, 83],
  dayBox: [492, 87, 649, 130],
  dateBox: [653, 87, 839, 130],
}
export function orbitColumns(withCW) {
  const [left, subjectEnd, , right] = LAYOUT.cols
  return withCW ? LAYOUT.cols : [left, subjectEnd, right]
}

const rowHeights = LAYOUT.rows.slice(1).map((y, i) => y - LAYOUT.rows[i])
export const minOrbitRow = Math.min(...rowHeights)
export const orbitBodyHeight = LAYOUT.rows.at(-1) - LAYOUT.rows[0]

// Empty lines belong to the artwork only. Taller assignments can use their space.
export function fillOrbitGrid(items) {
  let remaining = orbitBodyHeight - items.reduce((sum, item) => sum + item.height, 0)
  while (remaining >= minOrbitRow && items.length < rowHeights.length) {
    items.push({ height: minOrbitRow })
    remaining -= minOrbitRow
  }
  const originalGrid =
    items.length === rowHeights.length && items.every((item, i) => item.height <= rowHeights[i])
  items.forEach((item, i) => {
    if (originalGrid) item.height = rowHeights[i]
    else {
      const extra = Math.round(remaining / (items.length - i))
      item.height += extra
      remaining -= extra
    }
  })
}

// Keep the watermark and remove the printed grid and subject names before drawing the user's rows.
const mkCanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
let cached
export function cleanTemplate(img) {
  if (cached) return cached
  const { rows, cols } = LAYOUT
  const W = img.width, H = img.height, top = rows[0] + 1
  const c = mkCanvas(W, H), x = c.getContext('2d')
  x.drawImage(img, 0, 0)
  const lineData = x.getImageData(300, rows[1], 1, 1).data
  const lineColor = lineData[0] + lineData[1] + lineData[2] > 300 ? '#000' : `rgb(${lineData[0]},${lineData[1]},${lineData[2]})`
  const snap = (src) => { const s = mkCanvas(W, H); s.getContext('2d').drawImage(src, 0, 0); return s }
  let s = snap(c)
  for (const xx of cols) x.drawImage(s, xx - 3, top, 1, H - top, xx - 1, top, 3, H - top)
  s = snap(c)
  for (const y of rows.slice(1)) x.drawImage(s, 0, y - 3, W, 1, 0, y - 1, W, 3)
  x.fillStyle = '#fff'
  x.fillRect(cols[0] + 1, top, cols[1] - cols[0] - 1, H - top)
  x.fillRect(844, top, 21, H - top)
  x.fillRect(0, H - 9, W, 9)

  // The headings are part of the image. Merge the cells using their original background
  // and re-center the printed HOME WORK and TOPIC labels for the homework-only header.
  function mergeHeading(left, y, height, labelX, width) {
    const right = cols.at(-1)
    x.drawImage(img, 510, y, 1, height, left + 1, y, right - left - 1, height)
    const labelLeft = Math.round((left + right - width) / 2)
    x.drawImage(img, labelX, y, width, height, labelLeft, y, width, height)
  }
  mergeHeading(cols[0], 145, 37, 580, 174)
  mergeHeading(cols[1], 183, 29, 624, 86)
  cached = { template: c, lineColor }
  return cached
}


