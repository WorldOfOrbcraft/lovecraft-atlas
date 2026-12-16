// Loads the map's binary assets (stored gzip-9 by storeCompressed in the build, plain in dev; fetchBytes reads both):
//   newengland.bin  real towns, counties and states (US Census, measured) as one arc topology with levels of detail
//   context.bin     neighbouring states and provinces, lakes and rivers (Natural Earth, measured)
//   world.bin       the world's land (Natural Earth, measured)
//   fiction.bin     the site's outlines of the stories' country and its Dreamlands sheet (illustrative)
//   lines.bin       the site's rivers and roads of both (illustrative)
import { decodeRecordLayers, decodeRecords, decodeRegionTopology, type DecodedRegions, type RecordGeometry, type RegionLayer } from '@dajiaohuang/orbcraft/content'
import { fetchBytes } from '@dajiaohuang/orbcraft/data/bytes'
import type { LineString } from 'geojson'
import type { L } from '../i18n'
import newEnglandUrl from '../generated/newengland.bin?url'
import contextUrl from '../generated/context.bin?url'
import essexWaterUrl from '../generated/essex-water.bin?url'
import worldUrl from '../generated/world.bin?url'
import fictionUrl from '../generated/fiction.bin?url'
import linesUrl from '../generated/lines.bin?url'

const bytes = (url: string) => fetchBytes(url, { maximumEncodedBytes: 4 * 1024 * 1024, maximumBytes: 8 * 1024 * 1024 })
const once = <T>(load: () => Promise<T>) => { let p: Promise<T> | null = null; return () => (p ??= load()) }

export interface ContextRecord { geometry: RecordGeometry; kind: 'neighbour' | 'lake' | 'river' | 'land' | 'essex-water'; name?: L; rank?: number }
export interface LineRecord { geometry: LineString; id: string; plane: 'earth' | 'dream'; kind: 'river' | 'road'; minZoom?: number; name: L }

export const loadNewEngland = once(async (): Promise<DecodedRegions> => decodeRegionTopology(new Uint8Array(await bytes(newEnglandUrl))))
export const loadContext = once(async () => decodeRecords<ContextRecord>(await bytes(contextUrl)))
export const loadEssexWater = once(async () => decodeRecords<ContextRecord>(await bytes(essexWaterUrl)))
export const loadWorld = once(async () => decodeRecords<ContextRecord>(await bytes(worldUrl)))
export const loadFiction = once(async (): Promise<{ earth: RegionLayer; dream: RegionLayer }> => {
  const layers = decodeRecordLayers(await bytes(fictionUrl))
  const earth = layers.find(l => l.id === 'fiction'), dream = layers.find(l => l.id === 'dream')
  if (!earth || !dream) throw Error('fiction.bin: layers missing')
  return { earth, dream }
})
export const loadLines = once(async () => decodeRecords<LineRecord>(await bytes(linesUrl)))
