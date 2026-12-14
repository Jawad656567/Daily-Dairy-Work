import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, extname } from 'node:path'
import { createDiaryApi } from './diary.js'
import { createAccountApi } from './accounts.js'
const root = resolve('dist')
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
}
export function createDiaryServer(env, request) {
  const api = createDiaryApi(env, request)
  const accounts = createAccountApi(env)
  const server = createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    )
    if (req.url === '/api/diary') return api(req, res)
    if (req.url.startsWith('/api/account')) return accounts.handle(req, res)
    try {
      const path = new URL('http://localhost' + req.url).pathname
      const file = path === '/' ? '/index.html' : path
      if (!/^\/(?:assets\/)?[\w.-]+$/.test(file) || !mime[extname(file)] || req.method !== 'GET')
        throw new Error()
      const body = await readFile(root + file)
      res.writeHead(200, {
        'Content-Type': mime[extname(file)],
        'Cache-Control': file.startsWith('/assets/') ? 'public,max-age=31536000,immutable' : 'no-cache',
      })
      res.end(body)
    } catch {
      res.writeHead(404)
      res.end('Not found')
    }
  })
  server.on('close', accounts.close)
  return server
}
