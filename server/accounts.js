import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { promisify } from 'node:util'
import sqlite from 'node-sqlite3-wasm'
import { schoolFields, themes } from '../src/lib/diary.js'

const deriveKey = promisify(scrypt)
const tokenHash = (token) => createHash('sha256').update(token).digest('hex')
const cookieName = 'diary_session'

function openDatabase(filename) {
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true, mode: 0o700 })
  const db = new sqlite.Database(filename)
  db.exec(`
    CREATE TABLE IF NOT EXISTS accounts (
      username TEXT PRIMARY KEY, salt TEXT NOT NULL, password_hash TEXT NOT NULL, profile TEXT
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY, username TEXT NOT NULL REFERENCES accounts(username), expires INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires);
  `)
  return db
}

function readProfile(value) {
  if (
    !value ||
    typeof value.signatures !== 'boolean' ||
    typeof value.theme !== 'string' ||
    !Object.hasOwn(themes, value.theme)
  )
    return null
  const { logo, theme, signatures } = value
  if (typeof logo !== 'string' || logo.length > 800000) return null
  if (logo && logo !== 'none') {
    if (!/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(logo)) return null
    const png = Buffer.from(logo.slice(22), 'base64')
    if (png.length < 33 || png.toString('ascii', 12, 16) !== 'IHDR') return null
    for (const offset of [16, 20]) {
      const size = png.readUInt32BE(offset)
      if (size < 1 || size > 360) return null
    }
  }
  const profile = { logo, theme, signatures }
  for (const { key, maxLength, required } of schoolFields) {
    const field = value[key]
    if (typeof field !== 'string' || field.length > maxLength || (required && !field.trim())) return null
    profile[key] = field.trim()
  }
  return profile
}

async function readBody(req, limit) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) return null
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    return null
  }
}

export function createAccountApi(env = process.env) {
  let db
  const attempts = new Map()
  let active = 0

  function currentAccount(hash) {
    const row = db.get(
      'SELECT username, profile, expires FROM sessions JOIN accounts USING (username) WHERE token_hash = ? AND expires > ?',
      [hash, Date.now()],
    )
    return row && { username: row.username, profile: JSON.parse(row.profile), expires: row.expires }
  }

  async function handle(req, res) {
    function send(status, data) {
      res.writeHead(status, { 'Cache-Control': 'no-store', 'Content-Type': 'application/json' })
      res.end(JSON.stringify(typeof data === 'string' ? { error: data } : data))
    }
    const { host, origin, cookie = '' } = req.headers
    const sameOrigin = origin === 'https://' + host || origin === 'http://' + host
    const read = req.method === 'GET' && req.url === '/api/account'
    if (
      (origin && !sameOrigin) ||
      (!read && (!sameOrigin || req.headers['content-type']?.split(';')[0] !== 'application/json'))
    ) {
      return send(403, 'Open the diary on its own site and try again.')
    }
    const token = cookie
      .split(/;\s*/)
      .find((item) => item.startsWith(cookieName + '='))
      ?.slice(cookieName.length + 1)
    const hash = token ? tokenHash(token) : null
    function setCookie(value, maxAge) {
      const secure = origin === 'https://' + host || req.socket.encrypted
      res.setHeader(
        'Set-Cookie',
        cookieName +
          '=' +
          value +
          '; Path=/api/account; HttpOnly; SameSite=Strict' +
          (secure ? '; Secure' : '') +
          (maxAge == null ? '' : '; Max-Age=' + maxAge),
      )
    }
    try {
      if (read && !hash) return send(200, { account: null })
      db ??= openDatabase(env.SCHOOL_DATABASE || '.school-data/diary-accounts.sqlite')
      if (read) return send(200, { account: currentAccount(hash) })
      if (req.method !== 'POST') return send(405, 'Unsupported method.')
      if (req.url === '/api/account/logout') {
        db.run('DELETE FROM sessions WHERE token_hash = ?', hash)
        setCookie('', 0)
        return send(200, { account: null })
      }

      const creating = req.url === '/api/account/register'
      const saving = req.url === '/api/account/school'
      if (!creating && !saving && req.url !== '/api/account/login') return send(404, 'Unknown action.')
      const body = await readBody(req, creating || saving ? 820000 : 4096)
      if (!body || typeof body.username !== 'string') return send(400, 'Check the submitted details.')
      const profile = saving || (creating && body.profile != null) ? readProfile(body.profile) : null
      if (saving) {
        const account = hash && currentAccount(hash)
        // Never use a client-supplied name as the target. An old tab may have a different user.
        if (!account || body.username !== account.username)
          return send(401, 'Sign in again to save your school.')
        if (!profile) return send(400, 'Check the school details and logo.')
        db.run('UPDATE accounts SET profile = ? WHERE username = ?', [
          JSON.stringify(profile),
          account.username,
        ])
        return send(200, { account: { ...account, profile } })
      }

      const username = body.username.trim().normalize('NFKC').toLowerCase()
      const { password } = body
      if (!/^[\p{L}\p{M}\p{N}._-]{3,40}$/u.test(username)) {
        return send(
          400,
          'Choose a username of 3–40 letters or numbers. Dots, underscores and hyphens are allowed.',
        )
      }
      if (typeof password !== 'string' || password.length > 128 || password.trim().length < 12)
        return send(400, 'Use a password with 12–128 characters.')
      if (creating && body.profile != null && !profile) return send(400, 'Check the school details and logo.')
      const address = req.socket.remoteAddress
      const now = Date.now()
      for (const [ip, entry] of attempts) if (entry.until <= now) attempts.delete(ip)
      const entry = attempts.get(address) ?? { count: 0, until: now + 60000 }
      if (entry.count >= 20 || active >= 4) return send(429, 'Please wait a minute and try again.')
      entry.count++
      attempts.set(address, entry)

      const user = db.get('SELECT salt, password_hash FROM accounts WHERE username = ?', username)
      const salt = user?.salt ?? randomBytes(16).toString('hex')
      let key
      active++
      try {
        key = await deriveKey(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 })
      } finally {
        active--
      }
      if (creating) {
        const result = db.run(
          'INSERT OR IGNORE INTO accounts (username, salt, password_hash, profile) VALUES (?, ?, ?, ?)',
          [username, salt, key.toString('hex'), JSON.stringify(profile)],
        )
        if (!result.changes) return send(409, 'Username already in use. Sign in or choose another username.')
      } else if (!user || !timingSafeEqual(key, Buffer.from(user.password_hash, 'hex'))) {
        return send(401, 'Incorrect username or password.')
      }
      const session = randomBytes(32).toString('hex')
      const duration = body.remember === true ? 30 * 86400 : 12 * 3600
      db.run('DELETE FROM sessions WHERE expires <= ? OR token_hash = ?', [Date.now(), hash])
      db.run('INSERT INTO sessions (token_hash, username, expires) VALUES (?, ?, ?)', [
        tokenHash(session),
        username,
        Date.now() + duration * 1000,
      ])
      setCookie(session, body.remember === true ? duration : null)
      return send(200, { account: currentAccount(tokenHash(session)) })
    } catch {
      return send(500, 'School accounts are temporarily unavailable. Please try again.')
    }
  }
  return { handle, close: () => db?.close() }
}
