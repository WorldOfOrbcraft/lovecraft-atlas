// Imports the writers' drafts (.local/drafts/*.json, not committed) into content/entries/<id>.json and
// content/synopses.json. Every fact's quote is looked up in the public-domain story text it names
// (.local/texts/<work>.txt, fetched from Wikisource and Project Gutenberg, not committed); a fact whose quote is not
// found word for word (whitespace, quote marks and dashes folded) is left out and listed. Entries for ids that are
// not in content/places.json or content/entities.json are refused.
import { mkdirSync, readdirSync, writeFileSync, existsSync } from 'node:fs'

interface L { en: string; zh?: string }
interface Fact { en: string; zh?: string; work: string; quote: string }
interface Draft { id: string; summary: L; body: L; facts?: Fact[] }

const works = new Set((JSON.parse(await Bun.file('content/works.json').text()) as { id: string }[]).map(w => w.id))
const ids = new Set([
  ...(JSON.parse(await Bun.file('content/places.json').text()).places as { id: string }[]).map(p => p.id),
  ...(JSON.parse(await Bun.file('content/entities.json').text()).entities as { id: string }[]).map(p => p.id),
])
const fold = (s: string) => s.replace(/[_*]/g, '').replace(/[‘’´`]/g, "'").replace(/[“”]/g, '"').replace(/—|–|--/g, '-').replace(/\s+/g, ' ').trim().toLowerCase()
const texts = new Map<string, string>()
async function text(work: string) {
  if (!texts.has(work)) texts.set(work, existsSync(`.local/texts/${work}.txt`) ? fold(await Bun.file(`.local/texts/${work}.txt`).text()) : '')
  return texts.get(work)!
}
const isL = (v: unknown): v is L => !!v && typeof (v as L).en === 'string' && (v as L).en.trim().length > 0

// Corrections found by the fact-check passes (.local/drafts/check-*.json), each reviewed against the text before it
// is applied: a finding listed in REJECTED (by the start of its 'wrong' sentence) was judged a misreading and is
// skipped. A correction whose sentence is no longer in the draft is reported.
const REJECTED = [
  'A lighthouse keeper named Basil Elton boards a phantom white ship', '灯塔看守人巴兹尔·埃尔顿登上了一艘幽灵般的白船',
  'He spends his money on drugs to sleep more', '他花钱买药，好多睡一会儿',
  'The voyage ends in a crash at the basalt pillars.', '航程在西方玄武岩柱处以一场撞击告终。',
  'Kuranes waits here, watching the ships', '库拉尼斯在这里等待，看着那些在梦中载着他去远海的船只',
]
interface Correction { id: string; field: 'summary' | 'body'; lang: 'en' | 'zh'; wrong: string; fix: string }
const corrections: Correction[] = []
for (const file of readdirSync('.local/drafts').filter(f => /^check-.*\.json$/.test(f)).sort()) {
  for (const c of (JSON.parse(await Bun.file(`.local/drafts/${file}`).text()) as { errors: Correction[] }).errors) {
    if (REJECTED.some(r => c.wrong.startsWith(r))) continue
    corrections.push(c)
  }
}
let applied = 0
function correct(id: string, field: 'summary' | 'body', text: L): L {
  const out = { ...text }
  for (const c of corrections) {
    if (c.id !== id || c.field !== field) continue
    const before = out[c.lang]
    if (!before || !before.includes(c.wrong)) continue
    out[c.lang] = before.replace(c.wrong, c.fix).replace(/ {2,}/g, ' ')
    applied++
    ;(c as Correction & { done?: boolean }).done = true
  }
  return out
}

mkdirSync('content/entries', { recursive: true })
const synopsesPath = 'content/synopses.json'
const synopses: Record<string, { summary: L; body: L }> = existsSync(synopsesPath) ? JSON.parse(await Bun.file(synopsesPath).text()) : {}
let entries = 0, kept = 0, dropped = 0
const problems: string[] = []
for (const file of readdirSync('.local/drafts').filter(f => f.endsWith('.json')).sort()) {
  const draft = JSON.parse(await Bun.file(`.local/drafts/${file}`).text()) as { entries?: Draft[]; works?: ({ id: string } & { summary: L; body: L })[] }
  for (const entry of draft.entries ?? []) {
    if (!ids.has(entry.id)) { problems.push(`${file}: unknown id ${entry.id}`); continue }
    if (!isL(entry.summary) || !isL(entry.body)) { problems.push(`${file}: ${entry.id} has no summary or body`); continue }
    const facts: Fact[] = []
    for (const fact of entry.facts ?? []) {
      if (!works.has(fact.work) || !fact.quote || !(await text(fact.work)).includes(fold(fact.quote))) {
        dropped++
        problems.push(`${file}: ${entry.id}: quote not found in ${fact.work}: ${JSON.stringify(fact.quote)?.slice(0, 90)}`)
        continue
      }
      kept++
      facts.push({ en: fact.en, zh: fact.zh, work: fact.work, quote: fact.quote.trim() })
    }
    writeFileSync(`content/entries/${entry.id}.json`, JSON.stringify({ id: entry.id, summary: correct(entry.id, 'summary', entry.summary), body: correct(entry.id, 'body', entry.body), facts, checked: new Date().toISOString().slice(0, 10) }, null, 1) + '\n')
    entries++
  }
  for (const w of draft.works ?? []) {
    if (!works.has(w.id) || !isL(w.summary) || !isL(w.body)) { problems.push(`${file}: bad synopsis ${w.id}`); continue }
    synopses[w.id] = { summary: correct(`work-${w.id}`, 'summary', w.summary), body: correct(`work-${w.id}`, 'body', w.body) }
  }
}
writeFileSync(synopsesPath, JSON.stringify(synopses, null, 1) + '\n')
for (const c of corrections) if (!(c as Correction & { done?: boolean }).done) problems.push(`correction not applied: ${c.id} ${c.field} ${c.lang}: ${c.wrong.slice(0, 60)}`)
console.log(`corrections applied ${applied} of ${corrections.length}`)
console.log(`${entries} entries, ${Object.keys(synopses).length} synopses; facts kept ${kept}, dropped ${dropped}`)
for (const p of problems) console.log('  ' + p)
