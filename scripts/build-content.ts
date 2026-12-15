// Builds what the site delivers from content/*.json and content/entries/*.json:
//   src/generated/index.json   names, summaries, positions and the timeline (loaded by every page)
//   src/generated/search.json  Orbcraft search index (orbcraft.search/v1), loaded by the search page
//   public/data/e/<id>.json     one entry's body, facts with quotes, placement note (loaded on demand)
//   public/data/lovecraft-atlas.pack.json  the whole content as an Orbcraft content pack (download)
// The pack is validated (validateContentPack) and audited (auditContentPack); bun run check fails on problems.
// Statements keep three natures apart: scientific (real geography), editorial (what a story says, with a quote)
// and illustrative (the site's placements and its Dreamlands sheet).
import { mkdirSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import {
  CONTENT_PACK_FORMAT, auditContentPack, buildSearchIndex, earthFrame, serializeContentPack, validateContentPack,
  type Claim, type ClaimLink, type ContentEntity, type ContentEvent, type ContentPack, type Placement, type RelativeTime, type SearchDocument, type SourceRecord, type WorldFrame,
} from '@dajiaohuang/orbcraft/content'
import { registry } from './lib/profile'

interface L { en: string; zh?: string }
interface Work { id: string; en: string; zh: string; written: string; published: string; venue: string; text: string }
interface Evidence { work: string; quote: string }
interface Place {
  id: string; plane: 'earth' | 'dream'; layer: 'real' | 'fictional'; type: string; rank?: number; name: L; point?: [number, number]
  census?: string; basis: 'stated' | 'derived' | 'assumed' | 'unplaced'; source?: string; works: string[]; evidence: Evidence[]; note: L
}
interface Entity { id: string; type: string; name: L; works: string[]; places: string[] }
interface EventIn {
  id: string; title: L; kind: string; plane: 'earth' | 'dream'; places: string[]; work: string; quote: string; note?: L; basis?: 'historical'
  when: { older?: number; younger?: number; date?: string; agoOlder?: number; agoYounger?: number; present?: number; approx?: boolean; open?: boolean; label?: L }
}
interface EntryText { id: string; summary: L; body: L; facts: (L & Evidence)[] }

const read = async <T>(path: string): Promise<T> => JSON.parse(await Bun.file(path).text()) as T
const works = await read<Work[]>('content/works.json')
const places = (await read<{ places: Place[] }>('content/places.json')).places
const entities = (await read<{ entities: Entity[] }>('content/entities.json')).entities
const events = (await read<{ events: EventIn[] }>('content/events.json')).events
const census = await read<Record<string, [number, number]>>('content/census-points.json')
const synopses = existsSync('content/synopses.json') ? await read<Record<string, { summary: L; body: L }>>('content/synopses.json') : {}
const texts = new Map<string, EntryText>()
for (const f of readdirSync('content/entries').filter(f => f.endsWith('.json'))) { const e = await read<EntryText>(`content/entries/${f}`); texts.set(e.id, e) }

const problems: string[] = []
const workIds = new Set(works.map(w => w.id))
const placeIds = new Set(places.map(p => p.id))
const allIds = new Set([...placeIds, ...entities.map(e => e.id), ...works.map(w => `work-${w.id}`)])
if (allIds.size !== places.length + entities.length + works.length) problems.push('duplicate ids')
for (const p of places) {
  if (p.census) { const c = census[p.census]; if (!c) problems.push(`${p.id}: no census point for ${p.census}`); else p.point = c }
  if (p.basis !== 'unplaced' && !p.point) problems.push(`${p.id}: no point`)
  for (const w of [...p.works, ...p.evidence.map(e => e.work)]) if (!workIds.has(w)) problems.push(`${p.id}: unknown work ${w}`)
  if (!p.name.zh || !p.note.zh) problems.push(`${p.id}: missing Chinese`)
}
for (const e of entities) {
  for (const w of e.works) if (!workIds.has(w)) problems.push(`${e.id}: unknown work ${w}`)
  for (const p of e.places) if (!placeIds.has(p)) problems.push(`${e.id}: unknown place ${p}`)
}
for (const ev of events) for (const p of ev.places) if (!placeIds.has(p)) problems.push(`${ev.id}: unknown place ${p}`)

// Years before 1950 for Orbcraft's time axis.
// "Ten thousand years before the story": kept as said (orbcraft.model relative time), anchored on the story's present;
// the stored bounds above are its reading (the amount give or take half the stated range).
function relative(when: EventIn['when']): { relative?: RelativeTime } {
  // An open older end ("when the world was young") is the same reading with its far end open (openFar, 0.20.0):
  // the stored older bound is then the latest known limit, as the interval's openOlder says.
  if (when.agoOlder === undefined) return {}
  const younger = when.agoYounger ?? when.agoOlder
  return { relative: { anchor: { value: bp(when.present!) }, direction: 'before', amount: (when.agoOlder + younger) / 2, approx: when.approx ? 'about' : 'exact', tolerance: (when.agoOlder - younger) / 2, ...(when.open ? { openFar: true } : {}), ...(when.label ? { wording: when.label } : {}) } }
}
const bp = (year: number) => 1950 - year
function interval(when: EventIn['when']): { older: number; younger: number } {
  if (when.agoOlder !== undefined) return { older: bp(when.present! - when.agoOlder), younger: bp(when.present! - (when.agoYounger ?? when.agoOlder)) }
  return { older: bp(when.older!), younger: bp(when.younger ?? when.older!) }
}

// Content pack.
const P = 'lovecraft-atlas'
const ref = (type: string, id: string) => `${P}:${type}:${id}`
const sources: SourceRecord[] = [
  ...works.map(w => ({ id: `work-${w.id}`, title: w.en, authors: 'H. P. Lovecraft', year: Number(w.published.slice(0, 4)), url: w.text, publisher: w.venue, license: 'Public domain in the United States (first published 1930 or earlier)', accessed: '2026-12-11' })),
  { id: 'src-census-cb', title: 'Cartographic Boundary Files 2024, 1:500,000: states, counties, county subdivisions', authors: 'US Census Bureau', year: 2024, url: 'https://www.census.gov/geographies/mapping-files/time-series/geo/cartographic-boundary.html', license: 'US Government work, public domain (17 U.S.C. § 105)', accessed: '2026-12-11' },
  { id: 'src-natural-earth', title: 'Natural Earth 1:10m and 1:50m vector data', authors: 'Natural Earth', url: 'https://www.naturalearthdata.com/', license: 'Public domain', accessed: '2026-12-11' },
  { id: 'src-site', title: 'Lovecraft atlas: placements and the Dreamlands sheet', authors: 'lovecraft-atlas', year: 2026, license: 'Site content' },
]
const claims: Claim[] = []
// `quote` is the passage of the story a fact rests on (at most 40 words, scripts/check-content.ts).
const claim = (id: string, subject: string, statement: L, nature: Claim['nature'], sourceId: string, quote?: string, confidence: Claim['confidence'] = 'high'): string => {
  const link: ClaimLink = { sourceId, relation: 'supports', ...(quote ? { quote } : {}) }
  claims.push({ id, subject, statement, nature, confidence, links: [link] })
  return id
}
// A claim whose statement is the story's own words (English only by nature: not a missing translation).
const quoted = (id: string, subject: string, quote: string, nature: Claim['nature'], sourceId: string): string => {
  claims.push({ id, subject, statement: { en: `“${quote}”` }, nature, confidence: 'high', verbatim: true, links: [{ sourceId, relation: 'supports' }] })
  return id
}
// How a position was arrived at (orbcraft.model placements): real places are measured (US Census, Natural Earth);
// a story place is stated by the text, inferred from its directions, or the site's own choice (schematic).
const PLACEMENT: Record<Place['basis'], Placement['basis']> = { stated: 'stated', derived: 'inferred', assumed: 'schematic', unplaced: 'unverified' }
const packEntities: ContentEntity[] = []
for (const p of places) {
  const ids: string[] = []
  p.evidence.forEach((e, i) => ids.push(quoted(`c-${p.id}-q${i}`, ref('place', p.id), e.quote, 'editorial', `work-${e.work}`)))
  if (p.layer === 'fictional' || p.basis === 'assumed') ids.push(claim(`c-${p.id}-placement`, ref('place', p.id), p.note, 'illustrative', 'src-site', undefined, p.basis === 'stated' ? 'high' : p.basis === 'derived' ? 'medium' : 'low'))
  else ids.push(claim(`c-${p.id}-geo`, ref('place', p.id), { en: `Position from ${p.source ?? 'US Census town polygon'}`, zh: `坐标来源：${p.source ?? '美国人口普查镇界多边形'}` }, 'scientific', p.census ? 'src-census-cb' : 'src-natural-earth'))
  for (const f of texts.get(p.id)?.facts ?? []) ids.push(claim(`c-${p.id}-f${ids.length}`, ref('place', p.id), { en: f.en, zh: f.zh }, 'editorial', `work-${f.work}`, f.quote))
  const t = texts.get(p.id)
  packEntities.push({
    id: p.id, ref: ref('place', p.id), type: 'place', name: p.name, summary: t?.summary, body: t?.body,
    ...(p.point ? { places: [{
      kind: 'place' as const, position: p.point, frame: p.plane === 'earth' ? earthFrame.id : 'dreamlands', claims: ids.slice(-1),
      placement: { basis: p.layer === 'real' ? 'measured' : PLACEMENT[p.basis], note: p.note, claims: ids.slice(-1) },
    }] } : {}),
    attributes: { kind: p.type, plane: p.plane, layer: p.layer, basis: p.basis, works: p.works.join(' ') }, claims: ids,
  })
}
for (const e of entities) {
  const t = texts.get(e.id)
  const ids = (t?.facts ?? []).map((f, i) => claim(`c-${e.id}-f${i}`, ref(e.type, e.id), { en: f.en, zh: f.zh }, 'editorial', `work-${f.work}`, f.quote))
  packEntities.push({ id: e.id, ref: ref(e.type, e.id), type: e.type, name: e.name, summary: t?.summary, body: t?.body, attributes: { works: e.works.join(' '), places: e.places.join(' ') }, claims: ids })
}
for (const w of works) {
  const s = synopses[w.id]
  packEntities.push({ id: `work-${w.id}`, ref: ref('work', w.id), type: 'work', name: { en: w.en, zh: w.zh }, summary: s?.summary, body: s?.body, attributes: { published: w.published, venue: w.venue, text: w.text }, claims: [claim(`c-work-${w.id}`, ref('work', w.id), { en: `First published ${w.published}, ${w.venue}`, zh: `首次发表：${w.published}，${w.venue}` }, 'scientific', `work-${w.id}`)] })
}
const packEvents: ContentEvent[] = events.map(ev => {
  const span = interval(ev.when)
  return {
    id: ev.id, ref: ref('event', ev.id), kind: ev.kind, title: ev.title, summary: ev.note,
    time: { ...span, basis: ev.basis ?? 'fictional', qualifier: ev.when.approx ? 'approximate' : undefined, openOlder: ev.when.open || undefined, ...(ev.when.date ? { dates: [ev.when.date] } : {}), ...relative(ev.when) } as ContentEvent['time'],
    claims: [quoted(`c-ev-${ev.id}`, ref('event', ev.id), ev.quote, ev.basis === 'historical' ? 'scientific' : 'editorial', `work-${ev.work}`)],
  }
})
const dreamFrame: WorldFrame = { id: 'dreamlands', label: { en: 'The Dreamlands sheet', zh: '梦境平面图' }, shape: 'plane', extent: [-100, -70, 70, 75], metric: false, nature: 'editorial' }
const pack: ContentPack = {
  format: CONTENT_PACK_FORMAT, id: P, version: '0.1.0', producer: P, generatedAt: '2026-12-11T00:00:00Z',
  license: 'Stories: US public domain. Geography: public domain (US Census, Natural Earth). Site text and placements: the site’s own.',
  title: { en: 'Atlas of the early Lovecraft', zh: '早期洛夫克拉夫特图集' },
  frames: [earthFrame, dreamFrame], sources, claims, entities: packEntities, events: packEvents,
}
// Validated and audited with a closed registry: the core and model profiles (placements, quotations) and the site's
// vocabulary (scripts/lib/profile.ts).
for (const p of validateContentPack(pack, { registry })) problems.push(`pack: ${JSON.stringify(p)}`)
const audit = auditContentPack(pack, { maxIssuesPerCode: 5, registry })
mkdirSync('public/data', { recursive: true })
writeFileSync('public/data/lovecraft-atlas.pack.json', serializeContentPack(pack))

// Index for the pages.
const short = (l?: L) => l ? { en: l.en, ...(l.zh ? { zh: l.zh } : {}) } : undefined
const index = {
  works: works.map(w => ({ id: w.id, en: w.en, zh: w.zh, published: w.published, venue: w.venue, text: w.text, summary: short(synopses[w.id]?.summary) })),
  items: [
    ...places.map(p => ({ id: p.id, kind: 'place', type: p.type, name: p.name, summary: short(texts.get(p.id)?.summary), plane: p.plane, layer: p.layer, basis: p.basis, point: p.point, rank: p.rank ?? 3, works: p.works })),
    ...entities.map(e => ({ id: e.id, kind: e.type, type: e.type, name: e.name, summary: short(texts.get(e.id)?.summary), works: e.works, places: e.places })),
  ],
  events: events.map(ev => ({ id: ev.id, title: ev.title, kind: ev.kind, plane: ev.plane, places: ev.places, work: ev.work, quote: ev.quote, note: ev.note, label: ev.when.label, date: ev.when.date, approx: !!ev.when.approx, basis: ev.basis ?? 'fictional', ...interval(ev.when) })),
}
mkdirSync('src/generated', { recursive: true })
writeFileSync('src/generated/index.json', JSON.stringify(index))

// Entry files.
rmSync('public/data/e', { recursive: true, force: true })
mkdirSync('public/data/e', { recursive: true })
for (const p of places) {
  const t = texts.get(p.id)
  writeFileSync(`public/data/e/${p.id}.json`, JSON.stringify({ body: t?.body, facts: t?.facts ?? [], evidence: p.evidence, note: p.note, source: p.source ?? (p.census ? 'US Census town polygon (interior point)' : undefined) }))
}
for (const e of entities) { const t = texts.get(e.id); writeFileSync(`public/data/e/${e.id}.json`, JSON.stringify({ body: t?.body, facts: t?.facts ?? [] })) }
for (const w of works) writeFileSync(`public/data/e/work-${w.id}.json`, JSON.stringify({ body: synopses[w.id]?.body, facts: [] }))

// Search.
const documents: SearchDocument[] = [
  ...index.items.map(i => ({ ref: i.id, kind: i.kind, fields: { name: [i.name.en, i.name.zh ?? ''], summary: [i.summary?.en ?? '', i.summary?.zh ?? ''], body: [texts.get(i.id)?.body.en ?? '', texts.get(i.id)?.body.zh ?? ''] } })),
  ...works.map(w => ({ ref: `work-${w.id}`, kind: 'work', fields: { name: [w.en, w.zh], summary: [synopses[w.id]?.summary.en ?? '', synopses[w.id]?.summary.zh ?? ''], body: [synopses[w.id]?.body.en ?? '', synopses[w.id]?.body.zh ?? ''] } })),
]
writeFileSync('src/generated/search.json', JSON.stringify(buildSearchIndex(documents)))

const missing = [...places.map(p => p.id), ...entities.map(e => e.id)].filter(id => !texts.has(id))
const zhBodies = [...texts.values()].filter(t => t.body.zh).length
console.log(`places ${places.length}, entities ${entities.length}, works ${works.length}, events ${events.length}; entries with text ${texts.size} (Chinese body ${zhBodies}); synopses ${Object.keys(synopses).length}; claims ${claims.length}`)
console.log(`audit: ${JSON.stringify(audit.issueCounts)}`)
if (missing.length) console.log(`without text yet (${missing.length}): ${missing.join(', ')}`)
if (problems.length) { console.error(problems.join('\n')); process.exit(1) }
