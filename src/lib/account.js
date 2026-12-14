export async function accountRequest(action = '', body) {
  let response
  try {
    response = await fetch('/api/account' + action, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: JSON.stringify(body),
      cache: 'no-store',
      mode: 'same-origin',
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    })
    if (!response.headers.get('content-type')?.includes('application/json')) throw new Error()
  } catch {
    throw new Error('Could not reach school accounts. Check your connection and try again.')
  }
  const data = await response.json()
  if (!response.ok) {
    const error = new Error(data.error || 'Please try again.')
    error.status = response.status
    throw error
  }
  return data.account
}
