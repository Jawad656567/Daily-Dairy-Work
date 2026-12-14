import { SUBJECTS } from '../config/subjects.js'

export const normalize = (t) =>
  t
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/gu, '')
    .replace(/[’'\x60´.\-_\s*]+/g, '')

const lookup = new Map()
for (const s of SUBJECTS) {
  for (const a of [s.name, ...s.aliases]) lookup.set(normalize(a), s.name)
}

export const subjectName = (label) => lookup.get(normalize(label)) || label.trim()
export const blankRow = (name = '') => ({ name, cw: '', text: '' })
export const hasWork = (row) => Boolean(row.cw.trim() || row.text.trim())

const field = /^(c\s*\/?\s*w|class\s*work|h\s*\/?\s*w|home\s*work)\b\s*[:：\-–—]?\s*/i
const nextField = /\s*(?:\|\s*|\s+(?=(?:c\s*\/?\s*w|h\s*\/?\s*w|class\s*work|home\s*work)\s*[:：]))/i
const separator = /^(.{1,60}?)(?:\s*[:：]\s*|\s+[–—-]\s*|\s*[–—]\s*)(.*)$/u
const continuation = /^(?:pg|page|chapter|ch|lesson|unit|exercise|ex|test|topic|q|سبق|صفحہ|سوال)\b$/iu

function splitSubject(line) {
  const m = line.match(separator)
  if (m) {
    const label = m[1].replace(/[*_]/g, '').trim()
    const known = lookup.get(normalize(label))
    if (known) return [known, m[2]]
    if (
      label &&
      /\p{L}/u.test(label) &&
      !continuation.test(label) &&
      label.split(/\s+/).length <= 4 &&
      !/^\d/.test(label) &&
      !field.test(label)
    ) {
      return [label, m[2]]
    }
  }
  const tokens = line.split(/\s+/)
  for (let n = Math.min(tokens.length, 3); n > 0; n--) {
    const name = lookup.get(normalize(tokens.slice(0, n).join(' ')))
    if (name)
      return [
        name,
        tokens
          .slice(n)
          .join(' ')
          .replace(/^[-:]\s*/, ''),
      ]
  }
  const dash = line.match(/^([^-]+)-(.+)$/)
  if (dash && lookup.has(normalize(dash[1]))) return [subjectName(dash[1]), dash[2]]
  return ['', line]
}

export function parseHomework(text) {
  const rows = new Map()
  let current,
    defaultKey = 'text',
    activeKey = defaultKey
  for (const raw of text.split(/\r\n?|\n/)) {
    let line = raw
      .trim()
      .replace(/^(?:[-•▪*]\s+|\d+[.)]\s+)/u, '')
      .replace(/\*([^*]+)\*/g, '$1')
    if (!line) continue
    const prefix = line.match(field)
    if (prefix) {
      line = line.slice(prefix[0].length)
      activeKey = /^c/i.test(prefix[1]) ? 'cw' : 'text'
      if (!line) {
        defaultKey = activeKey
        current = null
        continue
      }
    }
    let [name, body] = splitSubject(line)
    if (name || !current) {
      name ||= 'Notes'
      const id = normalize(name) || name
      if (!rows.has(id)) rows.set(id, blankRow(name))
      current = rows.get(id)
      if (!prefix) activeKey = defaultKey
    }
    for (const piece of body.split(nextField)) {
      const marker = piece.trim().match(field)
      if (marker) activeKey = /^c/i.test(marker[1]) ? 'cw' : 'text'
      const value = piece.trim().replace(field, '').trim()
      if (value) current[activeKey] += (current[activeKey] ? '\n' : '') + value
    }
  }
  return [...rows.values()]
}

export function formatRows(rows) {
  return rows
    .filter((r) => r.name.trim() || hasWork(r))
    .map(({ name, cw, text }) => {
      const parts = cw.trim() ? ['CW: ' + cw, ...(text.trim() ? ['HW: ' + text] : [])] : [text]
      return (name.trim() || 'Notes') + ': ' + parts.join(' | ')
    })
    .join('\n')
}
