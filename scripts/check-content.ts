// bun run check: content rules that the build does not enforce by itself.
// - every place, entity and work has text in both languages; every fact and piece of evidence names a work and
//   quotes at most 40 words of it (quotations stay short; full texts are never shipped);
// - positions are in range: earth places on the globe, Dreamlands places on the sheet;
// - only works first published in 1930 or earlier are listed (docs/licensing.md);
// - nothing under public/ or src/generated holds a story file.
import { readdirSync, readFileSync } from 'node:fs'

const problems: string[] = []
const works = JSON.parse(readFileSync('content/works.json', 'utf8')) as { id: string; published: string }[]
for (const w of works) if (Number(w.published.slice(0, 4)) > 1930) problems.push(`work ${w.id} published ${w.published}: after 1930`)
const workIds = new Set(works.map(w => w.id))
const places = JSON.parse(readFileSync('content/places.json', 'utf8')).places as { id: string; plane: string; point?: [number, number]; evidence: { work: string; quote: string }[] }[]
const entities = JSON.parse(readFileSync('content/entities.json', 'utf8')).entities as { id: string }[]
const words = (s: string) => s.trim().split(/\s+/).length
for (const p of places) {
  if (p.point) {
    const [x, y] = p.point
    if (p.plane === 'earth' && !(x >= -180 && x <= 180 && y >= -90 && y <= 90)) problems.push(`${p.id}: point off the globe`)
    if (p.plane === 'dream' && !(x >= -100 && x <= 70 && y >= -70 && y <= 75)) problems.push(`${p.id}: point off the Dreamlands sheet`)
  }
  for (const e of p.evidence) { if (!workIds.has(e.work)) problems.push(`${p.id}: unknown work ${e.work}`); if (words(e.quote) > 40) problems.push(`${p.id}: quote over 40 words`) }
}
for (const id of [...places.map(p => p.id), ...entities.map(e => e.id)]) {
  let entry: { summary: { en: string; zh?: string }; body: { en: string; zh?: string }; facts: { work: string; quote: string; en: string; zh?: string }[] }
  try { entry = JSON.parse(readFileSync(`content/entries/${id}.json`, 'utf8')) } catch { problems.push(`${id}: no entry text`); continue }
  if (!entry.summary.zh || !entry.body.zh) problems.push(`${id}: missing Chinese`)
  for (const f of entry.facts) {
    if (!workIds.has(f.work)) problems.push(`${id}: fact names unknown work ${f.work}`)
    if (words(f.quote) > 40) problems.push(`${id}: fact quote over 40 words`)
    if (!f.zh) problems.push(`${id}: fact without Chinese`)
  }
}
const synopses = JSON.parse(readFileSync('content/synopses.json', 'utf8')) as Record<string, { body: { zh?: string } }>
for (const w of works) if (!synopses[w.id]?.body.zh) problems.push(`work ${w.id}: no bilingual synopsis`)
const shipped = [...readdirSync('public', { recursive: true }), ...readdirSync('src/generated')].map(String)
if (shipped.some(f => /\.txt$/.test(f))) problems.push('a text file is shipped under public/ or src/generated')
if (problems.length) { console.error(problems.join('\n')); process.exit(1) }
console.log(`content check: ${places.length} places, ${entities.length} entities, ${works.length} works fine`)
