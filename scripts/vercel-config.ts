// Writes vercel.json: the Brotli rewrites for dist/assets (vercelBrotliRoutes, hashed files: immutable), no-cache for
// every unhashed file (the page, the entry files under /data), and the single-page fallback.
import { vercelBrotliRoutes } from '@dajiaohuang/orbcraft/bundler'

const brotli = vercelBrotliRoutes({ path: '/assets', extensions: ['js', 'css', 'json'] })
const config = {
  $schema: 'https://openapi.vercel.sh/vercel.json',
  buildCommand: 'bun run build:vercel',
  installCommand: 'bun install --frozen-lockfile',
  outputDirectory: 'dist',
  rewrites: [...brotli.rewrites, { source: '/((?!assets|assets-br|assets-identity|data/).*)', destination: '/index.html' }],
  headers: [
    ...brotli.headers,
    { source: '/assets/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
    { source: '/data/(.*)', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
    { source: '/', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
    { source: '/index.html', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
  ],
}
await Bun.write('vercel.json', JSON.stringify(config, null, 2) + '\n')
console.log('vercel.json written')
