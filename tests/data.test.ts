import type { ContextRecord } from '../src/map/geodata'
import { geoArea } from 'd3-geo'
// Tests of what the build delivers: the geodata decode to what they claim, search and the timeline work in both
// languages, and the three natures of statement stay apart.
import { describe, expect, test } from 'bun:test'
import { registry } from '../scripts/lib/profile'
import { readFileSync } from 'node:fs'
import { checkRegionTopology, createTimeIndex, decodeRecordLayers, decodeRecords, decodeRegionTopology, searchContent, topologyToLayers, validateContentPack, parseContentPack, type SearchIndex } from '@dajiaohuang/orbcraft/content'

const bin = (name: string) => new Uint8Array(readFileSync(`src/generated/${name}`))
const index = JSON.parse(readFileSync('src/generated/index.json', 'utf8'))

describe('real geography', () => {
  const { topology, detail } = decodeRegionTopology(bin('newengland.bin'))
  const layers = topologyToLayers(topology)
  test('towns, counties and states share one topology', () => {
    expect(layers.map(l => l.id)).toEqual(['towns', 'counties', 'states'])
    expect(layers[0]!.regions.length).toBe(1602)
    expect(layers[1]!.regions.length).toBe(68)
    expect(layers[2]!.regions.map(r => r.name.en).sort()).toEqual(['Connecticut', 'Maine', 'Massachusetts', 'New Hampshire', 'Rhode Island', 'Vermont'])
    expect(detail?.tolerances.length).toBeGreaterThanOrEqual(4)
  })
  test('the dissolved states have no overlaps between them', () => {
    expect(checkRegionTopology(layers[2]!, { tolerance: 1e-7 }).filter(p => p.kind === 'overlap')).toEqual([])
  })
  test('context and world records decode', () => {
    const context = decodeRecords(bin('context.bin')) as unknown as { kind: string }[]
    expect(context.filter(r => r.kind === 'lake').length).toBeGreaterThan(10)
    expect(decodeRecords(bin('world.bin')).length).toBeGreaterThan(1000)
  })
})

describe('illustrative geometry', () => {
  test('fiction.bin holds the earth outlines and the Dreamlands sheet', () => {
    const layers = decodeRecordLayers(bin('fiction.bin'))
    expect(layers.map(l => l.id)).toEqual(['fiction', 'dream'])
    expect(layers[1]!.frame).toBe('dreamlands')
    const points = (c: unknown): [number, number][] => typeof (c as unknown[])[0] === 'number' ? [c as [number, number]] : (c as unknown[]).flatMap(points)
    for (const region of layers[1]!.regions) for (const [x, y] of points(region.geometry.coordinates))
      expect(x >= -100 && x <= 70 && y >= -70 && y <= 75).toBe(true)
  })
  test('every region of the earth layer is tied to a place entry', () => {
    const ids = new Set(index.items.map((i: { id: string }) => i.id))
    for (const region of decodeRecordLayers(bin('fiction.bin'))[0]!.regions) expect(ids.has(region.ref)).toBe(true)
  })
})

describe('content', () => {
  test('fictional places are never marked as measured, real places never as inferred', () => {
    for (const item of index.items.filter((i: { kind: string }) => i.kind === 'place')) {
      if (item.layer === 'real') expect(item.basis).toBe('stated')
      if (item.plane === 'dream') expect(item.layer).toBe('fictional')
    }
  })
  test('the pack validates', () => {
    const pack = parseContentPack(readFileSync('public/data/lovecraft-atlas.pack.json', 'utf8'))
    expect(validateContentPack(pack)).toEqual([])
    const natures = new Set(pack.claims.map(c => c.nature))
    expect([...natures].sort()).toEqual(['editorial', 'illustrative', 'scientific'])
  })
  test('the pack validates with the model profile and the site vocabulary, and every position says how it was placed', () => {
    const pack = parseContentPack(readFileSync('public/data/lovecraft-atlas.pack.json', 'utf8'))
    expect(validateContentPack(pack, { registry })).toEqual([])
    const basisOf: Record<string, string> = { stated: 'stated', derived: 'inferred', assumed: 'schematic' }
    for (const entity of pack.entities ?? []) for (const place of entity.places ?? []) {
      const layer = entity.attributes?.layer, basis = String(entity.attributes?.basis)
      expect(place.placement?.basis).toBe(layer === 'real' ? 'measured' : basisOf[basis])
      if (entity.attributes?.plane === 'dream') expect(place.placement?.basis).not.toBe('measured')
    }
  })
  test('search finds places in English and Chinese', () => {
    const search = JSON.parse(readFileSync('src/generated/search.json', 'utf8')) as SearchIndex
    expect(searchContent(search, 'Arkham')[0]?.ref).toBe('arkham')
    expect(searchContent(search, '乌撒').some(h => h.ref === 'ulthar')).toBe(true)
    expect(searchContent(search, 'Necronomicon').some(h => h.ref === 'necronomicon')).toBe(true)
  })
  test('the time index orders deep time before the 1920s', () => {
    const time = createTimeIndex(index.events as { id: string; older: number; younger: number }[], e => e)
    expect(time.at(1950 - 1928).map(e => e.id)).toContain('dunwich-horror-1928')
    const deep = time.overlapping(1e9, 9000).map(e => e.id)
    expect(deep).toContain('sarnath-doom')
    expect(deep).not.toContain('salem-1692')
  })
})

test('Essex water polygons take the local side of the globe', () => {
  const water = decodeRecords<ContextRecord>(readFileSync('src/generated/essex-water.bin'))
  expect(water.length).toBeGreaterThan(1000)
  for (const record of water) {
    expect(record.kind).toBe('essex-water')
    expect(geoArea(record.geometry)).toBeLessThan(0.001)
  }
})
