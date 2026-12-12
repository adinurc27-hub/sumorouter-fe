// Runs after `vite build`: adds what each static host needs to serve the SPA
// and to proxy the backend, so /api and /v1 stay on the dashboard's own origin
// (the backend's CORS allows one origin, and Google sign-in returns to PUBLIC_URL).
//
//   BACKEND_URL=https://api.example.com npm run build
//
// The host is detected from the variables each platform sets during its build:
//   Netlify           NETLIFY=true   -> dist/_redirects (proxy + SPA fallback)
//   Vercel            VERCEL=1       -> .vercel/output (Build Output API: proxy + SPA fallback)
//   Cloudflare Pages  CF_PAGES=1     -> nothing here: functions/ proxies at runtime, and
//                                       Pages serves index.html for unknown paths by itself
//   anything else                    -> dist/_redirects and dist/404.html (GitHub Pages,
//                                       Surge, Render static sites, ...)
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'

const DIST = 'dist'
// A local .env fills in what the shell or the platform did not set.
if (existsSync('.env')) process.loadEnvFile('.env')
const env = process.env
const platform = env.NETLIFY === 'true' ? 'netlify' : env.VERCEL ? 'vercel' : env.CF_PAGES ? 'cloudflare' : 'static'

const raw = (env.BACKEND_URL ?? '').trim().replace(/\/+$/, '')
let backend = ''
if (raw) {
  try {
    const u = new URL(raw)
    if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('not http(s)')
    backend = u.origin + u.pathname.replace(/\/+$/, '')
  } catch {
    console.error(`[hosting] BACKEND_URL is not a valid http(s) URL: ${raw}`)
    process.exit(1)
  }
}

if (!existsSync(`${DIST}/index.html`)) {
  console.error('[hosting] dist/index.html not found; run vite build first')
  process.exit(1)
}

const log = (msg) => console.log(`[hosting] ${platform}: ${msg}`)
if (!backend && platform !== 'cloudflare') {
  console.warn('[hosting] BACKEND_URL is not set: /api and /v1 will not reach a backend (SPA fallback only).')
}

/** Netlify-style rules: proxy first, then every other path to index.html. */
function redirectsFile() {
  const lines = []
  if (backend) {
    lines.push(`/api/*  ${backend}/api/:splat  200!`)
    lines.push(`/v1/*   ${backend}/v1/:splat   200!`)
  }
  lines.push('/*      /index.html            200')
  return lines.join('\n') + '\n'
}

if (platform === 'netlify' || platform === 'static') {
  writeFileSync(`${DIST}/_redirects`, redirectsFile())
  log(`wrote ${DIST}/_redirects`)
}

if (platform === 'static') {
  // GitHub Pages and similar hosts serve 404.html for unknown paths.
  cpSync(`${DIST}/index.html`, `${DIST}/404.html`)
  log(`wrote ${DIST}/404.html`)
}

if (platform === 'vercel') {
  const out = '.vercel/output'
  rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })
  cpSync(DIST, `${out}/static`, { recursive: true })
  const routes = [
    ...(backend
      ? [
          { src: '^/api/(.*)$', dest: `${backend}/api/$1` },
          { src: '^/v1/(.*)$', dest: `${backend}/v1/$1` },
        ]
      : []),
    {
      src: '^/assets/(.*)$',
      headers: { 'Cache-Control': 'public, max-age=31536000, immutable' },
      continue: true,
    },
    { handle: 'filesystem' },
    // A missing hashed asset is a 404, never index.html served as a script.
    { src: '^/assets/.*$', status: 404 },
    { src: '^/(.*)$', dest: '/index.html' },
  ]
  writeFileSync(`${out}/config.json`, JSON.stringify({ version: 3, routes }, null, 2) + '\n')
  log(`wrote ${out} (Build Output API)`)
}

if (platform === 'cloudflare') {
  log('using functions/ for /api and /v1 (set BACKEND_URL in the Pages project settings)')
}

