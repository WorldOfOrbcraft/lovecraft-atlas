// Serves dist/ for local measurement as Vercel would after precompression: /assets/* from assets-br with
// Content-Encoding: br when the client accepts it, unhashed files no-cache, other paths fall back to index.html.
// Usage: bun scripts/serve.ts [port]
const port = Number(Bun.argv[2] ?? 47391)
const root = 'dist'
Bun.serve({
  port,
  async fetch(request) {
    const url = new URL(request.url)
    let path = decodeURIComponent(url.pathname)
    const br = /\bbr\b/.test(request.headers.get('accept-encoding') ?? '')
    if (path.startsWith('/assets/') && /\.(js|css|json)$/.test(path)) {
      const name = path.slice(8)
      const file = Bun.file(`${root}/assets-${br ? 'br' : 'identity'}/${name}`)
      if (await file.exists()) {
        const type = name.endsWith('.js') ? 'text/javascript' : name.endsWith('.css') ? 'text/css' : 'application/json'
        return new Response(file, { headers: { 'content-type': type, 'cache-control': 'public, max-age=31536000, immutable', ...(br ? { 'content-encoding': 'br' } : {}), vary: 'Accept-Encoding' } })
      }
    }
    let file = Bun.file(root + path)
    if (path === '/' || !(await file.exists())) { file = Bun.file(`${root}/index.html`); path = '/index.html' }
    return new Response(file, { headers: { 'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' } })
  },
})
console.log(`serving ${root} on http://localhost:${port}`)
