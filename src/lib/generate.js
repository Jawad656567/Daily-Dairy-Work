import { maxHomeworkLength, readAssignments } from './assignments.js'

export async function generateAssignments(cls, text, signal) {
  if (!text.trim() || text.length > maxHomeworkLength) return { source: 'local' }
  try {
    const deadline = AbortSignal.any([signal, AbortSignal.timeout(12000)])
    const endpoint = '/api/diary'
    // Do not submit notes to a static host or a server with no API key.
    const config = await fetch(endpoint, { signal: deadline, cache: 'no-store' })
    if (!config.ok || !config.headers.get('content-type')?.includes('application/json'))
      return { source: 'local' }
    if ((await config.json()).enabled !== true) return { source: 'local' }
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cls, text }),
      signal: deadline,
      redirect: 'error',
    })
    if (response.ok) {
      const rows = readAssignments((await response.json()).rows)
      if (rows) return { source: 'api', rows }
    }
  } catch {
    // Reuse the rows already parsed by the live preview, including manual edits.
  }
  return { source: 'fallback' }
}
