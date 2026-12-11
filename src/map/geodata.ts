// Loads the map's binary assets (gzipped by the build scripts; Vite only hashes them):
//   newengland.bin  real towns, counties and states (US Census, measured) as one arc topology with levels of detail
//   context.bin     neighbouring states and provinces, lakes and rivers (Natural Earth, measured)
//   world.bin       the world's land (Natural Earth, measured)
//   fiction.bin     the site's outlines of the stories' country and its Dreamlands sheet (illustrative)
//   lines.bin       the site's rivers and roads of both (illustrative)
import { decodeRecordLayers, decodeRecords, decodeRegionTopology, type DecodedRegions, type RecordGeometry, type RegionLayer } from '@dajiaohuang/orbcraft/content'
import { readMaybeGzip } from '@dajiaohuang/orbcraft/data/stream'
import type { LineString } from 'geojson'
import type { L } from '../i18n'
import newEnglandUrl from '../generated/newengland.bin?url'
import contextUrl from '../generated/context.bin?url'
import worldUrl from '../generated/world.bin?url'
import fictionUrl from '../generated/fiction.bin?url'
import linesUrl from '../generated/lines.bin?url'

async function bytes(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url)
  if (!response.ok) throw Error(`${url}: HTTP ${response.status}`)
  return readMaybeGzip(response.body, { maximumEncodedBytes: 8 << 20, maximumBytes: 32 << 20 })
}
const once = <T>(load: () => Promise<T>) => { let p: Promise<T> | null = null; return () => (p ??= load()) }

export interface ContextRecord { geometry: RecordGeometry; kind: 'neighbour' | 'lake' | 'river' | 'land'; name?: L; rank?: number }
export interface LineRecord { geometry: LineString; id: string; plane: 'earth' | 'dream'; kind: 'river' | 'road'; name: L }

export const loadNewEngland = once(async (): Promise<DecodedRegions> => decodeRegionTopology(new Uint8Array(await bytes(newEnglandUrl))))
export const loadContext = once(async () => decodeRecords<ContextRecord>(await bytes(contextUrl)))
export const loadWorld = once(async () => decodeRecords<ContextRecord>(await bytes(worldUrl)))
export const loadFiction = once(async (): Promise<{ earth: RegionLayer; dream: RegionLayer }> => {
  const layers = decodeRecordLayers(await bytes(fictionUrl))
  const earth = layers.find(l => l.id === 'fiction'), dream = layers.find(l => l.id === 'dream')
  if (!earth || !dream) throw Error('fiction.bin: layers missing')
  return { earth, dream }
})
export const loadLines = once(async () => decodeRecords<LineRecord>(await bytes(linesUrl)))
