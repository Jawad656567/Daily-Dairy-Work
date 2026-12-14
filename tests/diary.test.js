import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createDiaryServer } from '../server/http.js'
import { arrangeRows, classRows, dateInfo, demoSchool, sample } from '../src/lib/diary.js'
import { parseHomework, formatRows } from '../src/lib/parseHomework.js'

test('separate classwork and homework, aliases, Urdu and new subjects', () => {
  const rows = parseHomework('Math: CW: Fractions | HW: Add 5 and 10\nاردو: سبق پڑھیں\nArt: Draw a tree')
  assert.deepEqual(rows[0], { name: 'Maths', cw: 'Fractions', text: 'Add 5 and 10' })
  assert.equal(rows[1].name, 'Urdu')
  assert.equal(rows[2].name, 'Art')
  assert.deepEqual(parseHomework(formatRows(rows)), rows)
})

test('class list contains standard subjects and appends extra subjects once', () => {
  const rows = classRows('3rd', 'Art: Draw\nMath: Count\nmaths: Add\nart: Paint')
  assert.equal(rows.length, 10)
  assert.equal(rows[2].text, 'Count\nAdd')
  assert.equal(rows.at(-1).text, 'Draw\nPaint')
})

test('demo uses a separate school, six assignments and no Orbit branding', () => {
  assert.doesNotMatch(demoSchool.school, /orbit/i)
  assert.equal(parseHomework(sample).length, 6)
  assert.ok(parseHomework(sample).every((row) => row.text))
})

test('calendar day and local date reflect the selected day', () => {
  assert.deepEqual(dateInfo('2026-12-14'), {
    dateStr: '14/12/2026',
    dayName: 'Monday',
    longDate: '14 Dec 2026',
  })
})

test('switching classes preserves manually edited assignments verbatim', () => {
  const rows = [
    { name: 'English', text: 'Read chapter 6\nArt: finish the drawing', cw: '' },
    { name: 'English', text: 'Extra spelling work', cw: '' },
  ]
  const next = arrangeRows('11th', rows)
  assert.deepEqual(next[0], rows[0])
  assert.deepEqual(next.at(-1), rows[1])
})

test('school accounts isolate users and survive new devices and server restarts', async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'diary-account-test-'))
  const env = { SCHOOL_DATABASE: join(folder, 'test.sqlite') }
  let server, origin
  async function start() {
    server = createDiaryServer(env)
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    origin = 'http://127.0.0.1:' + server.address().port
  }
  const stop = () => new Promise((resolve) => server.close(resolve))
  t.after(async () => {
    if (server?.listening) await stop()
    await rm(env.SCHOOL_DATABASE, { force: true })
    await rmdir(folder)
  })
  await start()
  function request(path = '', cookie = '', body, from = origin) {
    return fetch(origin + '/api/account' + path, {
      method: body ? 'POST' : 'GET',
      headers: { origin: from, cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  }
  const cookie = (response) => response.headers.get('set-cookie').split(';')[0]
  const current = async (key) => (await (await request('', key)).json()).account
  const first = { username: 'teacher1', password: 'first test password', remember: true }
  const second = { username: 'teacher2', password: 'second test password' }
  const profile = { ...demoSchool, school: 'First School', phone: '12345', signatures: false }
  const updates = { username: first.username, profile }
  assert.equal((await request('/school', '', updates)).status, 401)
  assert.equal((await request('/register', '', first, 'https://unrelated.example')).status, 403)
  const created = await request('/register', '', first)
  assert.equal(created.status, 200)
  assert.match(created.headers.get('set-cookie'), /HttpOnly; SameSite=Strict; Max-Age=/)
  const a = cookie(created)
  assert.equal((await request('/register', '', first)).status, 409)
  assert.equal((await request('/school', a, updates)).status, 200)
  const other = await request('/register', '', { ...second, profile: demoSchool })
  const b = cookie(other)
  assert.doesNotMatch(other.headers.get('set-cookie'), /Max-Age=/)
  assert.deepEqual((await current(b)).profile, demoSchool)
  assert.equal((await request('/school', b, updates)).status, 401)
  assert.equal(
    (await request('/school', a, { ...updates, profile: { ...profile, logo: 'https://bad.example' } }))
      .status,
    400,
  )
  assert.deepEqual((await current(a)).profile, profile)
  assert.equal(await current(''), null)
  assert.equal((await request('/login', '', { ...first, password: second.password })).status, 401)
  await stop()
  await start()
  assert.deepEqual((await current(a)).profile, profile)
  const login = await request('/login', '', first)
  assert.equal(login.status, 200)
  const anotherDevice = cookie(login)
  assert.notEqual(anotherDevice, a)
  assert.deepEqual((await current(anotherDevice)).profile, profile)
  assert.equal((await request('/logout', a, {})).status, 200)
  assert.equal(await current(a), null)
  assert.deepEqual((await current(anotherDevice)).profile, profile)
  assert.deepEqual((await current(b)).profile, demoSchool)
})

async function apiFixture(t, env, request) {
  const server = createDiaryServer(env, request)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  const origin = 'http://127.0.0.1:' + server.address().port
  const url = origin + '/api/diary'
  return {
    config: async () => (await fetch(url)).json(),
    generate: (text, from = origin) =>
      fetch(url, {
        method: 'POST',
        headers: { origin: from, 'Content-Type': 'application/json' },
        body: JSON.stringify({ cls: '3rd', text }),
      }),
  }
}

test('no API key keeps requests local', async (t) => {
  let called = false
  const api = await apiFixture(t, {}, () => {
    called = true
  })
  assert.deepEqual(await api.config(), { enabled: false })
  assert.equal((await api.generate('Maths: Page 3')).status, 503)
  assert.equal(called, false)
})

test('server uses environment settings and returns only normalized assignments', async (t) => {
  const key = 'local-test-only'
  const env = { OPENAI_API_KEY: key, OPENAI_MODEL: 'test-model' }
  const calls = []
  const api = await apiFixture(t, env, async (url, options) => {
    calls.push({ url, options })
    const rows = [
      { name: 'Math', cw: '', text: 'Page 3' },
      { name: 'maths', cw: 'Count', text: '' },
    ]
    return Response.json({
      status: 'completed',
      output: [{ content: [{ type: 'output_text', text: JSON.stringify({ rows }) }] }],
    })
  })
  assert.deepEqual(await api.config(), { enabled: true })
  assert.equal((await api.generate('Test', 'https://unrelated.example')).status, 403)
  assert.equal((await api.generate('')).status, 400)
  const result = await api.generate('Maths: CW: Count | HW: Page 3')
  assert.deepEqual(await result.json(), { rows: [{ name: 'Maths', cw: 'Count', text: 'Page 3' }] })
  assert.equal(calls.length, 1)
  const { url, options } = calls[0]
  assert.equal(url, 'https://api.openai.com/v1/responses')
  assert.equal(options.headers.Authorization, 'Bearer ' + key)
  const body = JSON.parse(options.body)
  assert.equal(body.model, 'test-model')
  assert.equal(body.store, false)
  assert.equal(body.text.format.strict, true)
})

test('provider errors, incomplete and malformed responses are recoverable', async (t) => {
  const results = [
    () => new Response('quota exceeded', { status: 429 }),
    () => Response.json({ status: 'incomplete', output: [] }),
    () =>
      Response.json({ status: 'completed', output: [{ content: [{ type: 'output_text', text: '{}' }] }] }),
    () => {
      throw new Error('provider error')
    },
  ]
  const api = await apiFixture(t, { OPENAI_API_KEY: 'test-only' }, () => results.shift()())
  for (let i = 0; i < 4; i++) {
    const response = await api.generate('English: Read.')
    assert.equal(response.status, 502)
    assert.deepEqual(await response.json(), {})
  }
})
