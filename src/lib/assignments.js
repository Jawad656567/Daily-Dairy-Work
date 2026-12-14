import { blankRow, hasWork, normalize, subjectName } from './parseHomework.js'

export const maxHomeworkLength = 16000

// API responses cross two boundaries (provider to server, server to browser).
// Reject the entire result if any row is unusable so the original notes remain intact.
export function readAssignments(rows) {
  if (!Array.isArray(rows) || !rows.length || rows.length > 100) return null
  const assignments = new Map()
  for (const row of rows) {
    if (!row || !['name', 'cw', 'text'].every((key) => typeof row[key] === 'string')) return null
    const name = subjectName(row.name)
    if (!name || name.length > 80 || !hasWork(row)) return null
    const key = normalize(name) || name
    const current = assignments.get(key) ?? blankRow(name)
    for (const field of ['cw', 'text']) {
      current[field] = [current[field], row[field].trim()].filter(Boolean).join('\n')
    }
    assignments.set(key, current)
  }
  return [...assignments.values()]
}
