// Pixel layout measured from the template image (865 x 604).
export const LAYOUT = {
  rows: [212, 250, 283, 323, 356, 391, 424, 457, 490, 525, 558, 591], // 11 rows
  cols: [24, 112, 491, 843], // table edges: subject | class work | home work
  classBox: [492, 24, 839, 83],
  dayBox: [492, 87, 649, 130],
  dateBox: [653, 87, 839, 130],
}
// Template copy with grid lines + old subject labels removed (watermark kept), so the body can be
// stretched without distorting the lines. Lines are redrawn afterwards at their new positions.
const mkCanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
let cached
export function cleanBody(img) {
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
  cached = { body: c, lineColor }
  return cached
}


