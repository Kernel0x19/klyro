import { execFileSync } from 'node:child_process'
import { defineConfig } from '@playwright/test'

const withSupabase = process.env.KLYRO_TEST_SUPABASE === '1'
const baseURL = 'http://127.0.0.1:3107'
const backend = 'http://127.0.0.1:54321'
let anon = 'guest-test'
let admin = ''
if (withSupabase) {
  const output = execFileSync('packages/web/node_modules/.bin/supabase', ['status', '-o', 'env'], {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
  })
  const settings = new Map(output.trim().split('\n').map((line) => {
    const [key, ...value] = line.split('=')
    return [key, value.join('=').replace(/^"|"$/g, '')]
  }))
  if (settings.get('API_URL')?.replace('localhost', '127.0.0.1') !== backend) {
    throw new Error('Integration tests require the isolated local Supabase stack on port 54321.')
  }
  anon = settings.get('ANON_KEY') ?? ''
  admin = settings.get('SERVICE_ROLE_KEY') ?? ''
  if (!anon || !admin) throw new Error('The local Supabase API keys are unavailable.')
  process.env.KLYRO_E2E_ANON = anon
  process.env.KLYRO_E2E_ADMIN = admin
}

export default defineConfig({
  testDir: './e2e',
  timeout: 45000,
  workers: 1,
  use: {
    baseURL,
    ...(process.env.KLYRO_BROWSER_PATH ? { launchOptions: { executablePath: process.env.KLYRO_BROWSER_PATH } } : {}),
  },
  webServer: {
    command: 'pnpm --filter @klyro/core build && pnpm --filter @klyro/web dev --port 3107 --hostname 127.0.0.1',
    url: baseURL,
    timeout: 120000,
    env: {
      SUPABASE_URL: backend, NEXT_PUBLIC_SUPABASE_URL: backend,
      SUPABASE_ANON_KEY: anon, NEXT_PUBLIC_SUPABASE_ANON_KEY: anon,
      SUPABASE_SERVICE_ROLE_KEY: admin, RESEND_API_KEY: '',
    },
  },
})
