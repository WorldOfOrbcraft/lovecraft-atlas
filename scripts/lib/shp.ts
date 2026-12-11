// Minimal reader for the polygon shapefiles of the US Census cartographic boundary files (shape type 5) and their
// dBASE tables. Only what the build needs: rings grouped into polygons (outer rings clockwise in the file, holes
// anticlockwise) and the attribute columns as strings. Rings are returned anticlockwise outside, clockwise inside
// (RFC 7946); the source files are not modified.
import type { MultiPolygon, Polygon, Position } from 'geojson'

export interface ShapeRecord { geometry: Polygon | MultiPolygon | null; properties: Record<string, string> }

function area(ring: Position[]): number {
  let s = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) s += (ring[j]![0]! - ring[i]![0]!) * (ring[j]![1]! + ring[i]![1]!)
  return s / 2 // negative when clockwise in x-right, y-up coordinates
}
function inside(p: Position, ring: Position[]): boolean {
  let c = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i] as [number, number], [xj, yj] = ring[j] as [number, number]
    if ((yi > p[1]!) !== (yj > p[1]!) && p[0]! < ((xj - xi) * (p[1]! - yi)) / (yj - yi) + xi) c = !c
  }
  return c
}

function readShapes(buffer: ArrayBuffer): (Polygon | MultiPolygon | null)[] {
  const view = new DataView(buffer)
  const out: (Polygon | MultiPolygon | null)[] = []
  let at = 100
  while (at < buffer.byteLength) {
    const length = view.getInt32(at + 4, false) * 2
    const start = at + 8
    const type = view.getInt32(start, true)
    if (type === 0) { out.push(null); at = start + length; continue }
    if (type !== 5) throw Error(`shape type ${type} not supported`)
    const parts = view.getInt32(start + 36, true), points = view.getInt32(start + 40, true)
    const indexAt = start + 44, pointAt = indexAt + parts * 4
    const rings: Position[][] = []
    for (let p = 0; p < parts; p++) {
      const from = view.getInt32(indexAt + p * 4, true)
      const to = p + 1 < parts ? view.getInt32(indexAt + (p + 1) * 4, true) : points
      const ring: Position[] = []
      for (let i = from; i < to; i++) ring.push([view.getFloat64(pointAt + i * 16, true), view.getFloat64(pointAt + i * 16 + 8, true)])
      rings.push(ring)
    }
    const outers: Position[][][] = [], holes: Position[][] = []
    for (const ring of rings) (area(ring) < 0 ? outers.push([ring.slice().reverse()]) : holes.push(ring.slice().reverse()))
    for (const hole of holes) {
      const owner = outers.find(poly => inside(hole[0]!, poly[0]!)) ?? outers[0]
      if (owner) owner.push(hole)
    }
    out.push(outers.length === 1 ? { type: 'Polygon', coordinates: outers[0]! } : { type: 'MultiPolygon', coordinates: outers })
    at = start + length
  }
  return out
}

function readTable(buffer: ArrayBuffer): Record<string, string>[] {
  const view = new DataView(buffer)
  const count = view.getUint32(4, true), headerLength = view.getUint16(8, true), recordLength = view.getUint16(10, true)
  const fields: { name: string; length: number }[] = []
  const decoder = new TextDecoder('utf-8')
  for (let at = 32; view.getUint8(at) !== 0x0d; at += 32) {
    const name = decoder.decode(new Uint8Array(buffer, at, 11)).replace(/\0.*$/, '')
    fields.push({ name, length: view.getUint8(at + 16) })
  }
  const rows: Record<string, string>[] = []
  for (let r = 0; r < count; r++) {
    let at = headerLength + r * recordLength + 1
    const row: Record<string, string> = {}
    for (const field of fields) { row[field.name] = decoder.decode(new Uint8Array(buffer, at, field.length)).trim(); at += field.length }
    rows.push(row)
  }
  return rows
}

export async function readShapefile(base: string): Promise<ShapeRecord[]> {
  const shapes = readShapes(await Bun.file(base + '.shp').arrayBuffer())
  const table = readTable(await Bun.file(base + '.dbf').arrayBuffer())
  if (shapes.length !== table.length) throw Error(`${base}: ${shapes.length} shapes, ${table.length} rows`)
  return shapes.map((geometry, i) => ({ geometry, properties: table[i]! }))
}
