import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { createDiaryApi } from './server/diary.js'
import { createAccountApi } from './server/accounts.js'

function installDiaryApi(server) {
  const env = loadEnv(server.config.mode, server.config.envDir, [
    'OPENAI_API_KEY',
    'OPENAI_MODEL',
    'SCHOOL_DATABASE',
  ])
  const api = createDiaryApi(env)
  const accounts = createAccountApi(env)
  server.httpServer?.on('close', accounts.close)
  server.middlewares.use((req, res, next) => {
    if (req.url === '/api/diary') return api(req, res)
    if (req.url.startsWith('/api/account')) return accounts.handle(req, res)
    next()
  })
}

export default defineConfig({
  plugins: [
    react(),
    { name: 'diary-api', configureServer: installDiaryApi, configurePreviewServer: installDiaryApi },
  ],
  server: {
    fs: {
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem}',
        '**/.git/**',
        '**/.school-data/**',
        '**/*.sqlite*',
        '**/.before-diary-only.zip',
      ],
    },
    watch: { ignored: ['**/.school-data/**', '**/*.sqlite*'] },
  },
  base: './',
})
