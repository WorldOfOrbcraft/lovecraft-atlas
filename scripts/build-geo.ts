// Builds the real geography of the atlas from public-domain sources in data/raw (not committed; see
// docs/licensing.md and scripts/fetch-geo.sh) into src/generated:
//   newengland.bin  orbcraft.regions topology: the towns of the six New England states (US Census 1:500k county
//                   subdivisions, 2024, read with orbcraft's /data/shapefile) and the counties and states dissolved from them, so all three levels share
//                   one set of arcs; with levels of detail (rankRegionTopology). Measured data.
//   context.bin     orbcraft.records/v1: neighbouring states and provinces, lakes and rivers of the region
//                   (Natural Earth 1:10m) and the world's land (Natural Earth 1:50m) for the globe. Measured data.
// The sources are read, never modified; simplification is display-only and happens on copies.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import type { FeatureCollection, Geometry, MultiPolygon, Polygon, Position } from 'geojson'
import {
  buildRegionTopology, checkRegionTopology, interiorPoint, type RecordGeometry, dissolveTopologyLayer, encodeRecords, encodeRegionTopology,
  rankRegionTopology, topologyStats, type Region, type RegionLayer,
} from '@dajiaohuang/orbcraft/content'
import { roundingGuardWith } from '@dajiaohuang/orbcraft/content/repair'
import { rewindForD3 } from '@dajiaohuang/orbcraft'
import { readShapefile } from '@dajiaohuang/orbcraft/data/shapefile'

const RAW = 'data/raw'
const OUT = 'src/generated'
const verify = process.argv.includes('--check')
if (!verify) mkdirSync(OUT, { recursive: true })
function output(path: string, bytes: Uint8Array | string) {
  if (!verify) writeFileSync(path, bytes)
  else if (!Buffer.from(typeof bytes === 'string' ? new TextEncoder().encode(bytes) : bytes).equals(readFileSync(path))) {
    throw Error(`${path} differs from committed data`)
  }
}

const STATES: Record<string, { code: string; en: string; zh: string }> = {
  '09': { code: 'CT', en: 'Connecticut', zh: '康涅狄格州' },
  '23': { code: 'ME', en: 'Maine', zh: '缅因州' },
  '25': { code: 'MA', en: 'Massachusetts', zh: '马萨诸塞州' },
  '33': { code: 'NH', en: 'New Hampshire', zh: '新罕布什尔州' },
  '44': { code: 'RI', en: 'Rhode Island', zh: '罗得岛州' },
  '50': { code: 'VT', en: 'Vermont', zh: '佛蒙特州' },
}

const round = (v: number) => Math.round(v * 1e5) / 1e5
function roundGeometry<T extends Geometry>(g: T): T {
  const ring = (r: Position[]) => {
    const out: Position[] = []
    for (const p of r) {
      const q = [round(p[0]!), round(p[1]!)]
      const last = out[out.length - 1]
      if (!last || last[0] !== q[0] || last[1] !== q[1]) out.push(q)
    }
    return out
  }
  if (g.type === 'Polygon') return { ...g, coordinates: g.coordinates.map(ring) }
  if (g.type === 'MultiPolygon') return { ...g, coordinates: g.coordinates.map(p => p.map(ring)) }
  if (g.type === 'LineString') return { ...g, coordinates: ring(g.coordinates) }
  if (g.type === 'MultiLineString') return { ...g, coordinates: g.coordinates.map(ring) }
  return g
}

// Chinese names of counties from Natural Earth admin-2 (NAME_ZH), matched by FIPS.
const ne2 = JSON.parse(await Bun.file(`${RAW}/ne_10m_admin_2_counties.geojson`).text()) as FeatureCollection
const countyZh = new Map<string, string>()
for (const f of ne2.features) {
  const p = f.properties as Record<string, string | null>
  if (p.FIPS && p.NAME_ZH) countyZh.set(p.FIPS.replace(/^US/, ''), p.NAME_ZH)
}

// Towns: every county subdivision with land. "County subdivisions not defined" (open water) are left out.
const towns: Region[] = []
for (const fips of Object.keys(STATES)) {
  // The Census files are geographic (NAD83 degrees), read as stored; rings come out RFC 7946 (exteriors anticlockwise).
  const base = `${RAW}/census/cb_2024_${fips}_cousub_500k`
  const file = readShapefile({ shp: readFileSync(`${base}.shp`), dbf: readFileSync(`${base}.dbf`), cpg: readFileSync(`${base}.cpg`, 'utf8'), prj: readFileSync(`${base}.prj`, 'utf8') }, { values: 'text' })
  if (file.projection?.kind !== 'geographic' || file.orphanHoles) throw Error(`${base}: ${file.projection?.kind} coordinates, ${file.orphanHoles} orphan holes`)
  for (const record of file.features) {
    const p = record.properties as Record<string, string>
    if (!record.geometry || p.COUSUBFP === '00000' || Number(p.ALAND) === 0) continue
    towns.push({
      id: `t${p.GEOID}`,
      name: { en: p.NAME! },
      parent: `c${p.STATEFP}${p.COUNTYFP}`,
      kind: 'land',
      geometry: roundGeometry(record.geometry as Polygon | MultiPolygon),
      attributes: { level: 'town', lsad: p.NAMELSAD!, county: p.NAMELSADCO!, state: p.STUSPS! },
    })
  }
}
towns.sort((a, b) => a.id.localeCompare(b.id))
const townLayer: RegionLayer = {
  id: 'towns', title: { en: 'Towns and cities (US Census 2024)', zh: '镇与市（美国人口普查局 2024）' },
  regions: towns, claims: ['src-census-cb'],
}

const topology = buildRegionTopology([townLayer], { tolerance: 1e-7 })
const counties = dissolveTopologyLayer(topology, 0, {
  group: region => region.parent ?? null,
  describe: (group, members) => {
    const first = members[0]!.attributes as Record<string, string>
    const state = Object.values(STATES).find(s => s.code === first.state)!
    const name = first.county.replace(/ County$/, '')
    const zh = countyZh.get(group.slice(1))
    return { id: group, name: zh ? { en: `${name} County`, zh } : { en: `${name} County` }, parent: `s${group.slice(1, 3)}`, kind: 'land', attributes: { level: 'county', state: state.code } }
  },
})
counties.id = 'counties'
counties.title = { en: 'Counties', zh: '县' }
topology.layers.push(counties)
const states = dissolveTopologyLayer(topology, 1, {
  group: region => region.parent ?? null,
  describe: group => {
    const s = STATES[group.slice(1)]!
    return { id: group, name: { en: s.en, zh: s.zh }, kind: 'land', attributes: { level: 'state', code: s.code } }
  },
})
states.id = 'states'
states.title = { en: 'States', zh: '州' }
topology.layers.push(states)

// Display levels of detail, in degrees (about 50 m, 200 m, 800 m, 3 km).
const tolerances = [0.0005, 0.002, 0.008, 0.03]
const detail = rankRegionTopology(topology, tolerances)
const bytes = encodeRegionTopology(topology, { digits: 5, detail, verify: roundingGuardWith({ parents: 'layer', baseline: true }) })
output(`${OUT}/newengland.bin`, bytes)
const stats = topologyStats(topology)
console.log(`newengland.bin: ${towns.length} towns, ${counties.regions.length} counties, ${states.regions.length} states; ${JSON.stringify(stats)}; ${bytes.length} B`)
console.log('detail', detail.stats.map(s => `${s.tolerance}: ${s.points} pts`).join(', '))

if (process.argv.includes('--check')) {
  const problems = checkRegionTopology(townLayer, { tolerance: 1e-7 })
  const kinds: Record<string, number> = {}
  for (const p of problems) kinds[p.kind] = (kinds[p.kind] ?? 0) + 1
  console.log('town topology problems', kinds, problems.filter(p => p.kind !== "parent").map(p => p.message))
}

// Context records: Natural Earth.
const BOX = [-80.5, 39.5, -65.5, 48.5]
function boxOf(g: Geometry): number[] {
  const b = [Infinity, Infinity, -Infinity, -Infinity]
  const walk = (c: unknown): void => {
    if (typeof (c as number[])[0] === 'number') {
      const [x, y] = c as number[]
      b[0] = Math.min(b[0]!, x!); b[1] = Math.min(b[1]!, y!); b[2] = Math.max(b[2]!, x!); b[3] = Math.max(b[3]!, y!)
    } else for (const d of c as unknown[]) walk(d)
  }
  walk((g as Polygon).coordinates)
  return b
}
const meets = (g: Geometry) => { const b = boxOf(g); return b[0]! <= BOX[2]! && b[2]! >= BOX[0]! && b[1]! <= BOX[3]! && b[3]! >= BOX[1]! }
const read = async (name: string) => (JSON.parse(await Bun.file(`${RAW}/${name}.geojson`).text()) as FeatureCollection).features

interface ContextRecord { geometry: RecordGeometry; kind: string; name?: { en: string; zh?: string }; rank?: number }
const context: ContextRecord[] = []
const NEIGHBOURS = new Set(['US-NY', 'US-NJ', 'US-PA', 'CA-QC', 'CA-NB', 'CA-NS', 'CA-PE', 'CA-ON'])
for (const f of await read('ne_10m_admin_1_states_provinces')) {
  const p = f.properties as Record<string, string>
  if (!NEIGHBOURS.has(p.iso_3166_2!) || !f.geometry) continue
  context.push({ geometry: roundGeometry(f.geometry) as RecordGeometry, kind: 'neighbour', name: { en: p.name!, zh: p.name_zh || undefined } })
}
for (const name of ['ne_10m_lakes', 'ne_10m_lakes_north_america']) {
  for (const f of await read(name)) {
    if (!f.geometry || !meets(f.geometry)) continue
    const p = f.properties as Record<string, string | number | null>
    context.push({ geometry: roundGeometry(f.geometry) as RecordGeometry, kind: 'lake', name: p.name ? { en: String(p.name), zh: (p.name_zh as string) || undefined } : undefined, rank: Number(p.scalerank ?? 9) })
  }
}
const seenRiver = new Set<string>()
for (const name of ['ne_10m_rivers_lake_centerlines', 'ne_10m_rivers_north_america']) {
  for (const f of await read(name)) {
    if (!f.geometry || !meets(f.geometry)) continue
    const p = f.properties as Record<string, string | number | null>
    const key = JSON.stringify(boxOf(f.geometry).map(v => v.toFixed(2)))
    if (seenRiver.has(key)) continue
    seenRiver.add(key)
    context.push({ geometry: roundGeometry(f.geometry) as RecordGeometry, kind: 'river', name: p.name ? { en: String(p.name), zh: (p.name_zh as string) || undefined } : undefined, rank: Number(p.scalerank ?? 9) })
  }
}
// Essex County's detailed modern water polygons across the fictional coast and its inland approaches.
const waterBase = `${RAW}/census/tl_2024_25009_areawater`
const essexWater = readShapefile({
  shp: readFileSync(`${waterBase}.shp`), dbf: readFileSync(`${waterBase}.dbf`),
  cpg: readFileSync(`${waterBase}.cpg`, 'utf8'), prj: readFileSync(`${waterBase}.prj`, 'utf8'),
}, { values: 'text' })
if (essexWater.projection?.kind !== 'geographic' || essexWater.orphanHoles) throw Error('Invalid Essex hydrography geometry')
const waterRecords: ContextRecord[] = []
const waterTypes = new Set(['H2030', 'H2040', 'H2051'])
for (const { geometry, properties } of essexWater.features) {
  if (!geometry || (geometry.type !== 'Polygon' && geometry.type !== 'MultiPolygon')) continue
  const { MTFCC, FULLNAME } = properties as Record<string, string>
  if (!waterTypes.has(MTFCC!)) continue
  const [west, south, east, north] = boxOf(geometry)
  if (east! < -71.05 || west! > -70.73 || north! < 42.47 || south! > 42.69) continue
  waterRecords.push({ kind: 'essex-water', geometry: rewindForD3(roundGeometry(geometry)), ...(FULLNAME ? { name: { en: FULLNAME } } : {}) })
}
const regional = context.length
const world: ContextRecord[] = []
for (const f of await read('ne_50m_land')) if (f.geometry) world.push({ geometry: roundGeometry(f.geometry) as RecordGeometry, kind: 'land', rank: Number((f.properties as Record<string, number>).scalerank ?? 0) })
const contextBytes = encodeRecords(context, { digits: 4 })
output(`${OUT}/context.bin`, contextBytes)
console.log(`context.bin: ${regional} regional records (${context.filter(c => c.kind === 'lake').length} lakes, ${context.filter(c => c.kind === 'river').length} rivers); ${contextBytes.length} B`)
const waterBytes = encodeRecords(waterRecords, { digits: 5 })
output(`${OUT}/essex-water.bin`, waterBytes)
console.log(`essex-water.bin: ${waterRecords.length} water polygons; ${waterBytes.length} B`)
// The world's land at about 1 km (two decimal places), for the globe and the sea sites of the stories.
const worldBytes = encodeRecords(world, { digits: 2 })
output(`${OUT}/world.bin`, worldBytes)
console.log(`world.bin: ${world.length} land polygons; ${worldBytes.length} B`)

// Interior points of the US Census town polygons that real places of the stories name (content/places.json 'census').
const census: Record<string, [number, number]> = {}
const wanted = new Set((JSON.parse(await Bun.file('content/places.json').text()).places as { census?: string }[]).map(p => p.census).filter(Boolean))
for (const town of towns) if (wanted.has(town.name.en) && town.attributes?.state === 'MA') {
  const geometry = town.geometry
  const rings = geometry.type === 'Polygon' ? geometry.coordinates : geometry.coordinates.reduce((a, b) => (b[0]!.length > a[0]!.length ? b : a))
  const point = interiorPoint(rings)
  if (point) census[town.name.en] = [round(point[0]!), round(point[1]!)]
}
output('content/census-points.json', JSON.stringify(census, null, 1) + '\n')
console.log('census points', census)

export type { MultiPolygon }
