import pkg from '../package.json'

// package.json is the single source of truth for versioning, avoiding stale Vercel env vars
const rawVersion = pkg.version || process.env.NEXT_PUBLIC_VERSION || '0.5.0'

export const APP_VERSION = rawVersion.startsWith('v')
  ? rawVersion
  : `v${rawVersion}`


