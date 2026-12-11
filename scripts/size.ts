// First-screen budget: the Brotli size of the scripts and stylesheets the map page (the home page) loads before its
// first frame: the entry chunk, its static imports, and the map page's chunk with its imports (from Vite's manifest-free
// output: index.html's module script and modulepreloads, plus the MapPage chunk). Budget 160 KB.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { brotliCompressSync, constants } from 'node:zlib'

const html = readFileSync('dist/index.html', 'utf8')
const dir = statSync('dist/assets-br', { throwIfNoEntry: false }) ? 'dist/assets-identity' : 'dist/assets'
const names = new Set<string>()
for (const m of html.matchAll(/(?:src|href)="\/assets\/([^"]+\.(?:js|css))"/g)) names.add(m[1]!)
const all = readdirSync(dir)
const map = all.find(f => /^MapPage-.*\.js$/.test(f))
if (map) names.add(map)
// Static imports of the chunks taken so far.
let grew = true
while (grew) {
  grew = false
  for (const name of [...names]) {
    if (!name.endsWith('.js')) continue
    const code = readFileSync(`${dir}/${name}`, 'utf8')
    for (const m of code.matchAll(/(?:^|[;\n}])\s*import\s*(?:[^'"()]*?from\s*)?["']\.\/([^"']+\.js)["']/g)) if (!names.has(m[1]!)) { names.add(m[1]!); grew = true }
  }
}
let total = 0
for (const name of [...names].sort()) {
  const bytes = readFileSync(`${dir}/${name}`)
  const br = brotliCompressSync(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length
  total += br
  console.log(`${name.padEnd(40)} ${String(bytes.length).padStart(8)} B  br ${String(br).padStart(7)} B`)
}
console.log(`first screen (map page): ${total} B Brotli; budget 163840 B`)
if (total > 163840) { console.error('over budget'); process.exit(1) }
