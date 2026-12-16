// The site kit's configuration (@dajiaohuang/orbcraft/site, `orbcraft-site`): vercel.json, precompression, the local
// server, the smoke test and the checks (vercel.json, .vercelignore, docs/licensing.md).
// The .bin assets are stored gzipped by storeCompressed (vite.config.ts) and read by fetchBytes, so only scripts,
// stylesheets and JSON are precompressed. firstScreen is the first screen orbcraft-site size reports: index.html's
// scripts and stylesheets plus the MapPage chunk with its imports, Brotli. No budget since the orbcraft 0.25 round.
import { defineSite } from '@dajiaohuang/orbcraft/site'

export default defineSite({
  routes: ['/', '/entries/arkham', '/works/dunwich', '/search', '/timeline', '/about'],
  firstScreen: { from: 'html', include: ['MapPage'] },
  vercel: {
    buildCommand: 'bun run build:vercel',
    framework: null,
    extensions: ['js', 'css', 'json'],
  },
  smoke: {
    routes: [
      { path: '/?lang=en', name: 'map-earth', text: 'New England', canvas: true },
      { path: '/?focus=arkham&lang=en', name: 'map-arkham', text: 'Arkham', canvas: true },
      { path: '/?focus=kingsport-arrival&lang=en', name: 'map-kingsport-walk', text: 'Walk into Kingsport', canvas: true },
      { path: '/?sheet=dream&lang=zh', name: 'map-dream', text: '梦境平面图', canvas: true },
      { path: '/entries/arkham?lang=en', name: 'entry-arkham', text: 'Placement and evidence' },
      { path: '/entries/celephais?lang=zh', name: 'entry-celephais', text: '塞勒菲斯' },
      { path: '/works/dunwich?lang=en', name: 'work-dunwich', text: 'The Dunwich Horror' },
      { path: '/search?q=Kingsport&lang=en', name: 'search', text: 'Kingsport' },
      { path: '/timeline?lang=zh', name: 'timeline', text: '年表' },
      { path: '/about?lang=en', name: 'about', text: 'Natural Earth' },
    ],
    screenshots: '.local/shots',
  },
})
