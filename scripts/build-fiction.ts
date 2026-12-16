// Builds the illustrative geometry of the atlas: the site's own outlines of the fictional country of the stories on
// the real New England map, and the site's own Dreamlands sheet (a plane frame). None of it is traced from any
// published map; the outlines start as the coarse rings below and get their detail from Orbcraft's deterministic
// refinement (refineRegionLayer, refineSegment), so the same seed rebuilds the same shapes.
//   src/generated/fiction.bin  orbcraft.records/v1 region layers 'fiction' (earth) and 'dream' (plane)
//   src/generated/lines.bin    orbcraft.records/v1 rivers and roads of both, with their plane
import { readFileSync, writeFileSync } from 'node:fs'
import type { LineString, Polygon, Position } from 'geojson'
import { encodeRecordLayers, encodeRecords, refineRegionLayer, refineSegment, type Region, type RegionLayer } from '@dajiaohuang/orbcraft/content'

const OUT = 'src/generated'
const verify = process.argv.includes('--check')
function output(name: string, bytes: Uint8Array) {
  const path = `${OUT}/${name}`
  if (!verify) writeFileSync(path, bytes)
  else if (!Buffer.from(bytes).equals(readFileSync(path))) throw Error(`${path} differs from committed data`)
}

// A closed ring around (cx, cy): an ellipse with radii rx, ry whose radius wobbles by a deterministic amount.
function blob(cx: number, cy: number, rx: number, ry: number, n: number, seed: number, wobble = 0.22): Position[] {
  const ring: Position[] = []
  let s = seed
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const k = 1 + (rand() - 0.5) * 2 * wobble
    ring.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k])
  }
  ring.push(ring[0]!)
  return ring
}
const poly = (ring: Position[]): Polygon => ({ type: 'Polygon', coordinates: [ring] })
const r6 = (v: number) => Math.round(v * 1e6) / 1e6

function region(id: string, en: string, zh: string, kind: string, geometry: Polygon, attributes: Record<string, string> = {}): Region {
  return { id, ref: id, name: { en, zh }, kind, geometry, attributes: { kind, ...attributes } }
}

// Earth: the country of the stories in Essex and north central Massachusetts (degrees).
const fiction: RegionLayer = {
  id: 'fiction', title: { en: 'Places of the stories (illustrative placement)', zh: '故事中的地方（示意定位）' }, claims: ['site-placement'],
  regions: [
    region('dunwich', 'Dunwich country', '敦威治一带', 'township', poly(blob(-72.37, 42.598, 0.085, 0.06, 14, 11))),
    region('arkham', 'Arkham', '阿卡姆', 'town', poly(blob(-70.985, 42.6, 0.03, 0.02, 12, 23))),
    region('kingsport', 'Kingsport', '金斯波特', 'town', poly(blob(-70.8, 42.578, 0.018, 0.012, 10, 37))),
    region('blasted-heath', 'The blasted heath', '焦枯荒原', 'heath', poly(blob(-71.122, 42.629, 0.012, 0.008, 9, 41, 0.3))),
    region('aylesbury', 'Aylesbury', '艾尔斯伯里', 'town', poly(blob(-72.3, 42.51, 0.022, 0.016, 10, 53))),
  ],
}

// The Dreamlands sheet: plane units, x east and y north. Lands, seas and islands as the site arranges them.
const dream: RegionLayer = {
  id: 'dream', frame: 'dreamlands', title: { en: 'The Dreamlands sheet (illustrative)', zh: '梦境平面图（示意）' }, claims: ['site-dream-sheet'],
  regions: [
    region('heartland', 'The middle lands', '中部之地', 'land', poly([[-55, 14], [-50, 24], [-38, 31], [-20, 33], [-2, 34], [14, 31], [26, 26], [28, 14], [27, 0], [24, -12], [14, -18], [0, -19], [-14, -18], [-30, -14], [-44, -10], [-54, -4], [-56, 4], [-55, 14]]), { unnamed: 'yes' }),
    region('lomar', 'Lomar', '洛玛', 'land', poly([[-44, 42], [-38, 52], [-26, 58], [-10, 59], [2, 54], [4, 44], [-6, 39], [-22, 38], [-36, 38], [-44, 42]])),
    region('zobna', 'Zobna', '佐布纳', 'land', poly(blob(-20, 65, 14, 5, 12, 71))),
    region('mnar', 'Mnar', '姆纳尔', 'land', poly([[33, 2], [36, 14], [44, 19], [56, 18], [64, 12], [66, 2], [60, -6], [48, -8], [38, -6], [33, 2]])),
    region('mnar-lake', 'The still lake', '静湖', 'water', poly(blob(56, 4, 4, 2.6, 12, 83))),
    region('ooth-nargai', 'Ooth-Nargai', '乌斯-纳尔盖', 'valley', poly([[-54, 0], [-50, 10], [-42, 13], [-38, 8], [-41, 1], [-48, -3], [-54, 0]])),
    region('tanarian-hills', 'Tanarian Hills', '塔纳利亚丘陵', 'hills', poly(blob(-32, 9, 5, 7, 11, 97))),
    region('kled', 'Kled', '克莱德', 'jungle', poly(blob(18, -8, 7, 5, 12, 101))),
    region('cerenarian-sea', 'Cerenarian Sea', '塞勒纳利亚海', 'sea', poly([[-58, -14], [-56, 4], [-55, 14], [-62, 22], [-80, 20], [-88, 6], [-86, -10], [-72, -18], [-58, -14]])),
    region('zar', 'Zar', '扎尔', 'island', poly(blob(-10, -30, 5, 3, 10, 113))),
    region('thalarion', 'Thalarion', '塔拉里昂', 'island', poly(blob(-24, -38, 4, 2.5, 10, 127))),
    region('xura', 'Xura', '苏拉', 'island', poly(blob(-38, -44, 4.5, 2.6, 10, 131))),
    region('sona-nyl', 'Sona-Nyl', '索纳-尼尔', 'island', poly(blob(-52, -50, 5.5, 3.2, 11, 137))),
    region('cathuria', 'Cathuria', '卡苏利亚', 'island', poly(blob(-82, -57, 7, 4, 12, 149))),
  ],
}
for (const layer of [fiction, dream]) for (const r of layer.regions) {
  const g = r.geometry as Polygon
  g.coordinates = g.coordinates.map(ring => ring.map(([x, y]) => [r6(x!), r6(y!)]))
}

const earthRefined = refineRegionLayer(fiction, { maxSegment: 0.002, roughness: 0.28, seed: 'lovecraft-earth' })
const dreamRefined = refineRegionLayer(dream, { maxSegment: 0.6, roughness: 0.3, seed: 'lovecraft-dream' })
const round = (layer: RegionLayer, f: number): RegionLayer => ({
  ...layer,
  regions: layer.regions.map(r => ({ ...r, geometry: { type: 'Polygon', coordinates: (r.geometry as Polygon).coordinates.map(ring => ring.map(([x, y]) => [Math.round(x! * f) / f, Math.round(y! * f) / f])) } })),
})
const regions = encodeRecordLayers([round(earthRefined.layer, 1e5), round(dreamRefined.layer, 1e3)])
output('fiction.bin', regions)
console.log(`fiction.bin: earth ${earthRefined.stats.verticesBefore} → ${earthRefined.stats.verticesAfter} vertices, dream ${dreamRefined.stats.verticesBefore} → ${dreamRefined.stats.verticesAfter}; ${regions.length} B`)

// Lines: rivers and the Aylesbury pike, refined the same way.
function line(points: Position[], maxSegment: number, roughness: number, seed: string, f: number): LineString {
  const out: Position[] = [points[0]!]
  for (let i = 1; i < points.length; i++) {
    out.push(...refineSegment(points[i - 1]!, points[i]!, { maxSegment, roughness, seed, key: `${seed}:${i}` }))
    out.push(points[i]!)
  }
  return { type: 'LineString', coordinates: out.map(([x, y]) => [Math.round(x! * f) / f, Math.round(y! * f) / f]) }
}
interface LineRecord { geometry: LineString; id: string; plane: 'earth' | 'dream'; kind: 'river' | 'road'; minZoom?: number; name: { en: string; zh: string } }
const lines: LineRecord[] = [
  { id: 'miskatonic', plane: 'earth', kind: 'river', name: { en: 'Miskatonic River', zh: '米斯卡托尼克河' }, geometry: line([[-72.44, 42.66], [-72.37, 42.625], [-72.2, 42.66], [-71.9, 42.7], [-71.6, 42.665], [-71.35, 42.645], [-71.12, 42.648], [-71.03, 42.61], [-70.985, 42.598], [-70.9, 42.59], [-70.83, 42.58], [-70.79, 42.569], [-70.765, 42.562]], 0.004, 0.3, 'miskatonic', 1e5) },
  { id: 'aylesbury-pike', plane: 'earth', kind: 'road', name: { en: 'Aylesbury pike', zh: '艾尔斯伯里大路' }, geometry: line([[-72.2, 42.45], [-72.3, 42.51], [-72.31, 42.535], [-72.34, 42.57], [-72.36, 42.6]], 0.004, 0.15, 'pike', 1e5) },
  { id: 'skai', plane: 'dream', kind: 'river', name: { en: 'Skai', zh: '斯凯河' }, geometry: line([[-2, 30], [-8, 22], [-12, 14], [-14, 4], [-14, -6], [-11, -18.5]], 0.5, 0.3, 'skai', 1e3) },
  { id: 'oukranos', plane: 'dream', kind: 'river', name: { en: 'Oukranos', zh: '奥克拉诺斯河' }, geometry: line([[24, 18], [18, 12], [12, 7], [8, 2], [6, -8], [4, -18.8]], 0.5, 0.3, 'oukranos', 1e3) },
  { id: 'naraxa', plane: 'dream', kind: 'river', name: { en: 'Naraxa', zh: '纳拉克萨河' }, geometry: line([[-40, 10], [-44, 6], [-48, 4], [-53, 2]], 0.4, 0.3, 'naraxa', 1e3) },
  { id: 'river-ai', plane: 'dream', kind: 'river', name: { en: 'Ai', zh: '艾河' }, geometry: line([[47, 16], [42, 12], [38, 9], [35, 6], [33.5, 2]], 0.4, 0.3, 'ai', 1e3) },
]
// The text fixes waypoint order, leaving the waypoints' coordinates and intervening streets illustrative.
const places = JSON.parse(readFileSync('content/places.json', 'utf8')).places as {
  id: string; name: LineRecord['name']; point?: Position
}[]
const placeById = new Map(places.map(place => [place.id, place]))
function addWalk(id: string, waypoints: string[]) {
  const route = placeById.get(id)
  if (!route) throw Error(`Missing route entry: ${id}`)
  const coordinates = waypoints.map(waypoint => {
    const point = placeById.get(waypoint)?.point
    if (!point) throw Error(`Missing route waypoint: ${waypoint}`)
    return point
  })
  lines.push({ id, plane: 'earth', kind: 'road', minZoom: 9.5, name: route.name, geometry: { type: 'LineString', coordinates } })
}
addWalk('kingsport-arrival', ['kingsport-road-crest', 'kingsport-back-street', 'kingsport-circle-court', 'kingsport-market-house', 'kingsport-green-lane', 'kingsport-ancestral-house'])
addWalk('kingsport-procession', ['kingsport-ancestral-house', 'kingsport-procession', 'central-hill'])
const lineBytes = encodeRecords(lines)
output('lines.bin', lineBytes)
console.log(`lines.bin: ${lines.length} lines, ${lines.reduce((s, l) => s + l.geometry.coordinates.length, 0)} points; ${lineBytes.length} B`)
