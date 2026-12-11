// What scripts/build-content.ts delivers. Three natures of statement are kept apart everywhere: real geography
// (scientific), what a story says (editorial, with a quote) and the site's own placements (illustrative).
import indexUrl from '../generated/index.json?url'
import type { L } from '../i18n'

export type Basis = 'stated' | 'derived' | 'assumed' | 'unplaced'
export interface Work { id: string; en: string; zh: string; published: string; venue: string; text: string; summary?: L }
export interface Item {
  id: string; kind: string; type: string; name: L; summary?: L; works: string[]
  plane?: 'earth' | 'dream'; layer?: 'real' | 'fictional'; basis?: Basis; point?: [number, number]; rank?: number; places?: string[]
}
export interface TimelineEvent {
  id: string; title: L; kind: string; plane: 'earth' | 'dream'; places: string[]; work: string; quote: string; note?: L; label?: L
  date?: string; approx: boolean; basis: 'fictional' | 'historical'; older: number; younger: number
}
export interface AtlasIndex { works: Work[]; items: Item[]; events: TimelineEvent[] }
export interface Fact extends L { work: string; quote: string }
export interface EntryDetail { body?: L; facts: Fact[]; evidence?: { work: string; quote: string }[]; note?: L; source?: string }

let index: Promise<AtlasIndex> | null = null
const details = new Map<string, Promise<EntryDetail>>()
async function json<T>(url: string): Promise<T> {
  const response = await fetch(url)
  if (!response.ok) throw Error(`${url}: HTTP ${response.status}`)
  return response.json() as Promise<T>
}
export const loadIndex = () => (index ??= json<AtlasIndex>(indexUrl))
export function loadDetail(id: string): Promise<EntryDetail> {
  let p = details.get(id)
  if (!p) { p = json<EntryDetail>(`/data/e/${encodeURIComponent(id)}.json`); details.set(id, p) }
  return p
}
/** Year label: AD years as given, BP for deep time. */
export function yearOf(bp: number): number { return 1950 - bp }
