// Smoke test of a production build (bun run build:vercel first): serves dist/ like Vercel (scripts/serve.ts), opens
// each kind of page in the local Chrome at desktop and phone sizes, fails on page errors, failed requests, a blank
// map canvas or missing text, and writes screenshots to .local/shots.
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'

const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const port = Number(process.env.PORT ?? 47391)
const server = Bun.spawn([process.execPath, 'scripts/serve.ts', String(port)], { stdout: 'ignore', stderr: 'inherit' })
await Bun.sleep(600)
mkdirSync('.local/shots', { recursive: true })
const problems: string[] = []
const browser = await chromium.launch({ executablePath: CHROME, headless: true })
try {
  const pages: [string, string, string | null][] = [
    ['/?lang=en', 'map-earth', 'New England'],
    ['/?focus=arkham&lang=en', 'map-arkham', 'Arkham'],
    ['/?sheet=dream&lang=zh', 'map-dream', '梦境平面图'],
    ['/entries/arkham?lang=en', 'entry-arkham', 'Placement and evidence'],
    ['/entries/celephais?lang=zh', 'entry-celephais', '塞勒菲斯'],
    ['/works/dunwich?lang=en', 'work-dunwich', 'The Dunwich Horror'],
    ['/search?q=Kingsport&lang=en', 'search', 'Kingsport'],
    ['/timeline?lang=zh', 'timeline', '年表'],
    ['/about?lang=en', 'about', 'Natural Earth'],
  ]
  for (const size of [{ width: 1366, height: 820, name: 'desktop' }, { width: 390, height: 844, name: 'phone' }]) {
    const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.name === 'phone' ? 2 : 1 })
    for (const [path, name, text] of pages) {
      const page = await context.newPage()
      page.on('pageerror', e => problems.push(`${size.name} ${path}: page error ${e.message}`))
      page.on('console', m => { if (m.type() === 'error') problems.push(`${size.name} ${path}: console ${m.text()}`) })
      page.on('requestfailed', r => problems.push(`${size.name} ${path}: request failed ${r.url()}`))
      page.on('response', r => { if (r.status() >= 400) problems.push(`${size.name} ${path}: HTTP ${r.status()} ${r.url()}`) })
      await page.goto(`http://localhost:${port}${path}`, { waitUntil: 'networkidle' })
      await page.waitForTimeout(path.startsWith('/?') ? 1500 : 300)
      if (text && !(await page.getByText(text, { exact: false }).first().isVisible().catch(() => false))) problems.push(`${size.name} ${path}: text "${text}" not visible`)
      if (path.startsWith('/?')) {
        const colours = await page.evaluate(() => {
          const c = document.querySelector('canvas')!
          const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
          const seen = new Set<number>()
          for (let i = 0; i < d.length; i += 4 * 97) seen.add((d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!)
          return seen.size
        })
        if (colours < 12) problems.push(`${size.name} ${path}: map looks blank (${colours} colours)`)
      }
      await page.screenshot({ path: `.local/shots/${size.name}-${name}.png` })
      await page.close()
    }
    await context.close()
  }
} finally {
  await browser.close()
  server.kill()
}
if (problems.length) { console.error(problems.join('\n')); process.exit(1) }
console.log('smoke: all pages fine')
