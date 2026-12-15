// The atlas map, on two sheets.
// Earth: the real New England (US Census towns, counties and states, Natural Earth water and the world's land:
// measured) under the places of the stories as this site places them (illustrative), each layer switchable.
// Coordinates are east-positive longitude and north-positive latitude in degrees.
// Dreamlands: the site's own plane sheet of the lands of the early dream stories (illustrative throughout).
import { useEffect, useMemo, useRef, useState } from 'react'
import { invertPoint, matchZoom, normalizeCamera, visiblePointProjector, type Camera, type ProjectionId } from '@dajiaohuang/orbcraft'
import { azimuthalEqualAreaChoice, conicConformalChoice, conicEqualAreaChoice, equalEarthChoice, mercatorChoice, orthographicChoice, stereographicChoice,
  transverseMercatorChoice } from '@dajiaohuang/orbcraft/projections/catalog'
import { afterFirstPaint, mapPath, mountMapView, planeCameras, prepareMapCanvas, type MapViewFrame } from '@dajiaohuang/orbcraft/view'
import { createRegionPainter, drawPlaneRegions, drawRegions, type RegionPainter } from '@dajiaohuang/orbcraft/overlays'
import { pathPicker, pickPoint } from '@dajiaohuang/orbcraft/overlays/pick'
import { addCurvedLineLabels, createMapLabels, drawCurvedLabel, drawMapLabel, shrinkOrShift, type MapLabels, type PlacedLabel, type MapLabelData } from '@dajiaohuang/orbcraft/labels'
import { graticule } from '@dajiaohuang/orbcraft/guides'
import type { Region, RegionLayer } from '@dajiaohuang/orbcraft/content'
import type { GeoProjection } from 'd3-geo'
import type { LabelProjection, LabelProjector } from '@dajiaohuang/orbcraft/labels'
import { t, tr, useLang, type Lang } from '../i18n'
import { navigate } from '../nav'
import { A, Notice } from '../shell'
import { loadIndex, type AtlasIndex, type Item } from '../content/data'
import { loadContext, loadFiction, loadLines, loadNewEngland, loadWorld, type ContextRecord, type LineRecord } from './geodata'

type Sheet = 'earth' | 'dream'
type Layers = { real: boolean; towns: boolean; fiction: boolean; grid: boolean }
// The library's projection choices (./projections/catalog, 0.25 round): names and loaders (each extended one is a chunk
// of its own, registered when chosen). The globe keeps the site's short label.
const PROJECTIONS = [
  { ...orthographicChoice, label: { zh: '球面', en: 'Globe' } },
  mercatorChoice, conicEqualAreaChoice, equalEarthChoice, azimuthalEqualAreaChoice, conicConformalChoice, transverseMercatorChoice, stereographicChoice,
].map(choice => ({ label: choice.name, ...choice }))
const EARTH_LIMITS = { min: -0.5, max: 11 }
const DREAM_LIMITS = { min: 0.6, max: 6.5 }
const EARTH_HOME: Camera = { longitude: -71.5, latitude: 42.6, zoom: 5.4 }
const DREAM_HOME: Camera = { longitude: -14, latitude: 3, zoom: 2.75 }
// The Dreamlands sheet as a plane frame: the camera's longitude and latitude are its x and y, 256 · 2^zoom / 360
// pixels per unit; panning keeps the middle of the view on the sheet.
const DREAM_CAMERAS = planeCameras({ extent: [-100, -70, 70, 75], unitWidth: 360 })

const C = {
  ocean: '#0b1416', sphere: '#10201f', land: '#22302b', ne: '#2b3a32', neighbour: '#1d2925', water: '#123036', river: 'rgba(110,170,180,0.55)',
  border: 'rgba(214,226,200,0.45)', county: 'rgba(214,226,200,0.22)', town: 'rgba(214,226,200,0.12)', grid: 'rgba(220,235,220,0.09)',
  fiction: '#d8b25a', fictionFill: 'rgba(216,178,90,0.16)', miskatonic: 'rgba(120,200,210,0.9)', pike: 'rgba(216,178,90,0.7)',
  real: '#bfe0e6', label: '#f2ead6', halo: 'rgba(8,14,14,0.85)', townLabel: 'rgba(214,226,200,0.6)',
  dreamSea: '#0d1426', dreamLand: '#2a2440', dreamEdge: 'rgba(200,180,255,0.5)', dreamRiver: 'rgba(150,190,255,0.75)', dreamLabel: '#efe6ff',
}
const DREAM_FILL: Record<string, string> = {
  land: '#2a2440', valley: '#33304f', hills: '#3a3350', jungle: '#25363a', island: '#302a4a', water: '#18233f', sea: 'rgba(30,45,90,0.35)',
}
const TOWN_FONT = 'italic 10.5px system-ui, sans-serif'
// Places first, then the rivers' names (along their lines), then the town names.
const LABEL_ORDER = ['point', 'line', 'region', 'graticule']
const FONT_RIVER = 'italic 11.5px Georgia, serif'
const FONT_REAL = 'italic 600 12px system-ui, sans-serif', FONT_STORY = '600 12.5px Georgia, serif'
const FICTION_FILL: Record<string, string> = { township: 'rgba(216,178,90,0.10)', town: 'rgba(216,178,90,0.22)', heath: 'rgba(170,120,200,0.30)' }

interface Drawn { id: string; x: number; y: number; radius: number; on: boolean; real: boolean; basis?: Item['basis'] }
/** What a place label carries back from the layout: whether the place is a real one (its colour and font). */
interface PlaceLabel { real: boolean }
type Labels = MapLabels<PlaceLabel>
interface Marks { points: Drawn[]; labels: PlacedLabel<MapLabelData<PlaceLabel>>[] }
interface Painters { towns: RegionPainter; counties: RegionPainter; states: RegionPainter }
interface Data { index: AtlasIndex | null; painters: Painters | null; context: ContextRecord[] | null; world: ContextRecord[] | null; fiction: { earth: RegionLayer; dream: RegionLayer } | null; lines: LineRecord[] | null }
interface Picked { kind: 'item'; id: string }
interface RealPick { kind: 'real'; name: string; detail: string }

export default function MapPage({ sheet: initialSheet, focus }: { sheet: Sheet; focus: string | null }) {
  const l = useLang()
  const host = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [data, setData] = useState<Data>({ index: null, painters: null, context: null, world: null, fiction: null, lines: null })
  const [sheet, setSheet] = useState<Sheet>(initialSheet)
  const [projection, setProjection] = useState<ProjectionId>('orthographic')
  const [layers, setLayers] = useState<Layers>({ real: true, towns: true, fiction: true, grid: true })
  const [selected, setSelected] = useState<Picked | RealPick | null>(focus ? { kind: 'item', id: focus } : null)
  const [readout, setReadout] = useState<[number, number] | null>(null)
  const [error, setError] = useState<string | null>(null)
  // On a phone the settings fold away so they do not cover the map.
  const [settingsOpen, setSettingsOpen] = useState(() => !matchMedia('(max-width: 760px)').matches)

  const state = useRef({
    cameras: { earth: EARTH_HOME, dream: DREAM_HOME } as Record<Sheet, Camera>,
    sheet, projection, layers, data, selected: null as string | null, hovered: null as string | null, lang: l,
  })
  Object.assign(state.current, { sheet, projection, layers, data, lang: l, selected: selected?.kind === 'item' ? selected.id : null })
  const view = useRef<ReturnType<typeof mountMapView> | null>(null)
  const drawn = useRef<{ points: Drawn[]; regions: { region: Region; path: Path2D }[]; projection: GeoProjection | null }>({ points: [], regions: [], projection: null })
  const hitContext = useRef<CanvasRenderingContext2D | null>(null)

  useEffect(() => {
    const fail = (e: unknown) => setError(String(e))
    // The panel text paints first; the map data (half a megabyte, decoded on the main thread) come after it, the
    // small sets before the large ones, so they never hold up the first screen.
    const stop = new AbortController()
    const later = (f: () => void) => { afterFirstPaint({ idleTimeoutMs: 0, signal: stop.signal }).then(f, () => {}) }
    later(() => {
      loadIndex().then(index => setData(d => ({ ...d, index })), fail)
      loadFiction().then(fiction => setData(d => ({ ...d, fiction })), fail)
      loadLines().then(lines => setData(d => ({ ...d, lines })), fail)
      loadWorld().then(world => {
        setData(d => ({ ...d, world }))
        later(() => {
          loadNewEngland().then(({ topology, detail }) => {
            const make = (layer: number) => createRegionPainter(topology, { layer, detail })
            setData(d => ({ ...d, painters: { towns: make(0), counties: make(1), states: make(2) } }))
          }, fail)
          loadContext().then(context => setData(d => ({ ...d, context })), fail)
        })
      }, fail)
    })
    return () => stop.abort()
  }, [])

  // Centre on an entry given in the address (?focus=id), switching to its sheet.
  useEffect(() => {
    if (!data.index || !focus) return
    const item = data.index.items.find(i => i.id === focus)
    if (item?.point && item.plane) {
      const zoom = item.plane === 'earth' ? (Math.abs(item.point[0] + 71.5) < 3 && Math.abs(item.point[1] - 42.5) < 2 ? 8.2 : 3.2) : 3.6
      state.current.cameras[item.plane] = { longitude: item.point[0], latitude: item.point[1], zoom }
      if (item.plane !== state.current.sheet) setSheet(item.plane)
      else view.current?.setCamera(state.current.cameras[item.plane])
    }
    setSelected({ kind: 'item', id: focus })
  }, [data.index, focus])

  useEffect(() => {
    const el = host.current, cv = canvas.current
    if (!el || !cv) return
    const v = mountMapView(el, {
      getState: () => {
        const s = state.current
        return s.sheet === 'earth'
          ? { camera: s.cameras.earth, projection: s.projection, zoomLimits: EARTH_LIMITS, refineDelayMs: 140 }
          : { camera: s.cameras.dream, projection: 'equirectangular', cameras: DREAM_CAMERAS, zoomLimits: DREAM_LIMITS, refineDelayMs: 140 }
      },
      render: frame => render(cv, frame),
      onCameraChange: camera => { state.current.cameras[state.current.sheet] = camera },
      onPick: pixel => {
        const hit = pick(pixel)
        setSelected(hit)
        const s = state.current
        const params = new URLSearchParams()
        if (s.sheet === 'dream') params.set('sheet', 'dream')
        if (hit?.kind === 'item') params.set('focus', hit.id)
        history.replaceState(null, '', '/' + (params.size ? `?${params}` : ''))
      },
      onHover: pixel => {
        if (!pixel) { setReadout(null); return }
        const p = drawn.current.projection
        if (p) {
          const ll = state.current.sheet === 'earth' ? invertPoint(p, state.current.projection, pixel) : (p.invert?.(pixel) ?? null)
          setReadout(ll ? [ll[0], ll[1]] : null)
        }
        const hit = pick(pixel, true)
        const id = hit?.kind === 'item' ? hit.id : null
        if (id !== state.current.hovered) { state.current.hovered = id; v.invalidate() }
        cv.style.cursor = id ? 'pointer' : 'grab'
      },
    })
    view.current = v
    return () => { v.dispose(); view.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => { view.current?.setCamera(state.current.cameras[sheet]) }, [sheet])
  useEffect(() => { view.current?.invalidate() }, [projection, layers, data, selected, l])

  function pick(pixel: [number, number], hoverOnly = false): Picked | RealPick | null {
    const s = state.current
    const point = pickPoint(drawn.current.points, pixel, 12)
    if (point) return { kind: 'item', id: point.item.id }
    if (s.layers.fiction || s.sheet === 'dream') {
      hitContext.current ??= document.createElement('canvas').getContext('2d')
      const region = hitContext.current && pathPicker(hitContext.current, drawn.current.regions)(pixel, 0)?.item.region
      if (region?.ref && s.data.index?.items.some(i => i.id === region.ref)) return { kind: 'item', id: region.ref }
    }
    if (!hoverOnly && s.sheet === 'earth' && s.layers.real && s.data.painters && drawn.current.projection) {
      const town = s.data.painters.towns.pick(drawn.current.projection, pixel)
      if (town) {
        const a = town.attributes as Record<string, string> | undefined
        return { kind: 'real', name: town.name.en, detail: [a?.lsad, a?.county, a?.state].filter(Boolean).join(' · ') }
      }
    }
    return null
  }

  // The places in view, and their names and markers in the frame's label set (createMapLabels of ./labels), before anything
  // is drawn. Their names, the town names the painter hands over and the rivers' names along their lines go into one
  // layout: story places first, the selected and hovered place before the rest, then by rank. A river's name runs along
  // its line (addCurvedLineLabels), so the river's own place carries no second name unless it is selected.
  function layoutPoints(ctx: CanvasRenderingContext2D, project: (p: [number, number]) => [number, number] | null, width: number, height: number, zoom: number, items: Item[], s: typeof state.current, dream: boolean, labels: Labels, lined: Set<string>): Drawn[] {
    const points: Drawn[] = []
    const minorZoom = dream ? 3 : 7.2
    for (const item of items.slice().sort((a, b) => (a.rank ?? 9) - (b.rank ?? 9))) {
      if (!item.point) continue
      const p = project(item.point)
      if (!p) continue
      const [x, y] = p
      if (x < -20 || y < -20 || x > width + 20 || y > height + 20) continue
      const on = item.id === s.selected || item.id === s.hovered
      const rank = item.rank ?? 3
      if (!on && rank >= 4 && zoom < minorZoom) continue
      const real = item.layer === 'real'
      const radius = on ? 5.5 : rank <= 1 ? 4.5 : 3.5
      points.push({ id: item.id, x, y, radius, on, real, basis: item.basis })
      if ((rank <= 2 || on || zoom >= minorZoom) && (on || !lined.has(item.id))) {
        const text = tr(item.name, s.lang), font = real ? FONT_REAL : FONT_STORY
        ctx.font = font
        labels.point(x, y, ctx.measureText(text).width + 4, 14, text, { priority: on ? 1 : 0, offset: radius + 2, marker: radius, font, id: item.id, source: { real } })
      } else labels.marker(x, y, radius)
    }
    return points
  }

  // The rivers' names along their lines, where there is room for the whole name. The drawn courses are rough at the scale of a
  // glyph (build-fiction refines them with roughness), and text set on them would zigzag: the lettering follows a smoothed
  // copy of each course, made once (the drawn line is not changed).
  const smoothed = new WeakMap<LineRecord, [number, number][]>()
  function courseOf(line: LineRecord): [number, number][] {
    let course = smoothed.get(line)
    if (!course) {
      const points = line.geometry.coordinates as [number, number][], n = points.length, radius = Math.max(3, Math.min(12, Math.round(n / 30)))
      course = points.map((_, i) => {
        if (i === 0 || i === n - 1) return points[i]!
        const k = Math.min(radius, i, n - 1 - i)
        let x = 0, y = 0
        for (let j = i - k; j <= i + k; j++) { x += points[j]![0]; y += points[j]![1] }
        return [x / (2 * k + 1), y / (2 * k + 1)] as [number, number]
      })
      smoothed.set(line, course)
    }
    return course
  }
  function nameRivers(ctx: CanvasRenderingContext2D, labels: Labels, lines: LineRecord[], project: LabelProjection | LabelProjector, lang: Lang): void {
    ctx.font = FONT_RIVER
    addCurvedLineLabels(labels, lines.map(line => ({ id: line.id, text: tr(line.name, lang), line: courseOf(line) })), project,
      { measure: glyph => ctx.measureText(glyph).width, height: 12, font: FONT_RIVER })
  }

  // Labels keep clear of each other and of the bottom-left corner, and prefer places that cover no other marker:
  // each marker under a candidate costs more than the next place round the point (town names too).
  function placeLabels(labels: Labels, width: number, height: number): PlacedLabel<MapLabelData<PlaceLabel>>[] {
    return labels.layout({ width, height, gap: 4, keepOut: [[0, height - 30, 360, height]], order: LABEL_ORDER, markerCost: 8 })
  }

  function drawPoints(ctx: CanvasRenderingContext2D, { points, labels }: Marks, dream: boolean) {
    for (const { x, y, radius: r, on, real, basis } of points) {
      ctx.beginPath()
      if (real) ctx.rect(x - r + 0.5, y - r + 0.5, 2 * r - 1, 2 * r - 1)
      else ctx.arc(x, y, r, 0, Math.PI * 2)
      const colour = real ? C.real : dream ? C.dreamLabel : C.fiction
      if (basis === 'stated') { ctx.fillStyle = colour; ctx.fill() }
      else {
        ctx.fillStyle = 'rgba(8,12,14,0.65)'; ctx.fill()
        if (basis === 'assumed') ctx.setLineDash([2, 2])
        ctx.strokeStyle = colour; ctx.lineWidth = 1.6; ctx.stroke(); ctx.setLineDash([])
      }
      if (on) { ctx.beginPath(); ctx.arc(x, y, r + 3.5, 0, Math.PI * 2); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke() }
    }
    drawn.current.points = points
    ctx.lineJoin = 'round'
    for (const label of labels) {
      const { kind, source } = label.request.data!
      if (kind === 'line') drawCurvedLabel(ctx, label, { fill: dream ? C.dreamRiver : C.miskatonic, halo: C.halo })
      else if (kind === 'point') drawMapLabel(ctx, label, { fill: source!.real ? C.real : dream ? C.dreamLabel : C.label, halo: C.halo })
      else drawMapLabel(ctx, label, { fill: C.townLabel })
    }
  }

  function render(cv: HTMLCanvasElement, frame: MapViewFrame) {
    const s = state.current
    const ctx = prepareMapCanvas(cv, frame)
    const { width, height } = frame.viewport
    const items = s.data.index?.items ?? []
    if (s.sheet === 'dream') {
      const proj = frame.projection
      drawn.current.projection = proj
      ctx.fillStyle = C.dreamSea; ctx.fillRect(0, 0, width, height)
      const path = mapPath({ projection: proj }, ctx)
      if (s.layers.grid) {
        ctx.beginPath()
        for (let x = -100; x <= 70; x += 10) { ctx.moveTo(...(proj([x, -70]) as [number, number])); ctx.lineTo(...(proj([x, 75]) as [number, number])) }
        for (let y = -70; y <= 75; y += 10) { ctx.moveTo(...(proj([-100, y]) as [number, number])); ctx.lineTo(...(proj([70, y]) as [number, number])) }
        ctx.strokeStyle = 'rgba(200,190,255,0.06)'; ctx.lineWidth = 1; ctx.stroke()
      }
      drawn.current.regions = []
      if (s.data.fiction) {
        drawn.current.regions = drawPlaneRegions(ctx, proj, s.data.fiction.dream, {
          fill: region => DREAM_FILL[String(region.attributes?.kind ?? 'land')] ?? DREAM_FILL.land!,
          stroke: C.dreamEdge, strokeWidth: 0.9,
          selected: s.selected ? s.data.fiction.dream.regions.find(r => r.ref === s.selected)?.id ?? null : null,
          hovered: s.hovered ? s.data.fiction.dream.regions.find(r => r.ref === s.hovered)?.id ?? null : null,
        })
      }
      if (s.data.lines) {
        ctx.beginPath()
        for (const line of s.data.lines) if (line.plane === 'dream') path(line.geometry)
        ctx.strokeStyle = C.dreamRiver; ctx.lineWidth = 1.4; ctx.stroke()
      }
      const labels: Labels = createMapLabels()
      const rivers = (s.data.lines ?? []).filter(line => line.plane === 'dream')
      const points = layoutPoints(ctx, p => proj(p) as [number, number] | null, width, height, frame.camera.zoom, items.filter(i => i.plane === 'dream'), s, true, labels, new Set(rivers.map(r => r.id)))
      nameRivers(ctx, labels, rivers, (p: readonly [number, number]) => proj(p as [number, number]) as [number, number] | null, s.lang)
      drawPoints(ctx, { points, labels: placeLabels(labels, width, height) }, true)
      return
    }

    const proj = frame.projection
    drawn.current.projection = proj
    const path = mapPath(frame, ctx)
    const zoom = frame.camera.zoom
    const project = visiblePointProjector(proj)
    const visible = items.filter(i => i.plane === 'earth' && (i.layer === 'real' ? s.layers.real : s.layers.fiction))
    const labels: Labels = createMapLabels()
    const rivers = s.layers.fiction ? (s.data.lines ?? []).filter(line => line.plane === 'earth' && line.kind === 'river') : []
    const points = layoutPoints(ctx, p => project(p), width, height, zoom, visible, s, false, labels, new Set(rivers.map(r => r.id)))
    nameRivers(ctx, labels, rivers, proj, s.lang)
    ctx.fillStyle = C.ocean; ctx.fillRect(0, 0, width, height)
    ctx.beginPath(); path({ type: 'Sphere' }); ctx.fillStyle = C.sphere; ctx.fill()
    if (s.data.world) {
      ctx.beginPath(); for (const r of s.data.world) path(r.geometry); ctx.fillStyle = C.land; ctx.fill()
    }
    if (s.layers.real && s.data.context) {
      ctx.beginPath(); for (const r of s.data.context) if (r.kind === 'neighbour') path(r.geometry)
      ctx.fillStyle = C.neighbour; ctx.fill(); ctx.strokeStyle = C.county; ctx.lineWidth = 0.6; ctx.stroke()
    }
    if (s.layers.real && s.data.painters) {
      const p = s.data.painters
      p.states.draw(ctx, proj, { fill: () => C.ne, stroke: C.border, strokeWidth: 1 })
      if (s.layers.towns && zoom >= 6.2) p.counties.draw(ctx, proj, { fill: () => null, stroke: C.county, strokeWidth: 0.8 })
      if (s.layers.towns && zoom >= 7.6) p.towns.draw(ctx, proj, {
        fill: () => null, stroke: C.town, strokeWidth: 0.6,
        // Town names join the frame's label set (labels.regions): each may sit round its anchors or move aside (shifted, never
        // shrunk: the names are drawn at their own size), and the page draws the ones placed.
        ...(zoom >= 8.6 ? {
          label: (r: { name: { en: string } }) => r.name.en, labelMinSize: 46, font: TOWN_FONT,
          ...labels.regions(p.towns, { font: TOWN_FONT, minSize: 46, fallbacks: height => shrinkOrShift(height, { scales: [] }) }),
        } : {}),
      })
      if (s.data.context) {
        ctx.beginPath(); for (const r of s.data.context) if (r.kind === 'lake') path(r.geometry)
        ctx.fillStyle = C.water; ctx.fill()
        ctx.beginPath(); for (const r of s.data.context) if (r.kind === 'river' && (zoom >= 5 || (r.rank ?? 9) <= 6)) path(r.geometry)
        ctx.strokeStyle = C.river; ctx.lineWidth = 0.9; ctx.stroke()
      }
    }
    if (s.layers.grid) {
      const step = zoom >= 7 ? 0.5 : zoom >= 4.5 ? 2 : 15
      ctx.beginPath(); for (const line of graticule({ step: [step, step], precision: Math.min(1, step / 4) })) path(line)
      ctx.strokeStyle = C.grid; ctx.lineWidth = 0.7; ctx.stroke()
    }
    drawn.current.regions = []
    if (s.layers.fiction && s.data.fiction) {
      const layer = s.data.fiction.earth
      drawn.current.regions = drawRegions(ctx, proj, layer, {
        fill: region => FICTION_FILL[String(region.attributes?.kind ?? 'town')] ?? C.fictionFill,
        stroke: 'rgba(216,178,90,0.75)', strokeWidth: 1,
        selected: s.selected ? layer.regions.find(r => r.ref === s.selected)?.id ?? null : null,
        hovered: s.hovered ? layer.regions.find(r => r.ref === s.hovered)?.id ?? null : null,
      })
      if (s.data.lines) for (const line of s.data.lines) {
        if (line.plane !== 'earth') continue
        ctx.beginPath(); path(line.geometry)
        if (line.kind === 'road') ctx.setLineDash([3, 3])
        ctx.strokeStyle = line.kind === 'river' ? C.miskatonic : C.pike; ctx.lineWidth = line.kind === 'river' ? 1.8 : 1.1; ctx.stroke(); ctx.setLineDash([])
      }
    }
    drawPoints(ctx, { points, labels: placeLabels(labels, width, height) }, false)
  }

  async function changeProjection(next: ProjectionId) {
    try {
      await PROJECTIONS.find(p => p.id === next)!.load()
    } catch (e) { setError(String(e)); return }
    const c = state.current.cameras.earth
    state.current.cameras.earth = normalizeCamera({ ...c, zoom: matchZoom(projection, next, c) }, next, EARTH_LIMITS)
    state.current.projection = next
    view.current?.setCamera(state.current.cameras.earth)
    setProjection(next)
  }
  function changeSheet(next: Sheet) {
    if (next === sheet) return
    state.current.sheet = next
    setSheet(next)
    setSelected(null)
    history.replaceState(null, '', next === 'dream' ? '/?sheet=dream' : '/')
  }
  function home() {
    state.current.cameras[sheet] = sheet === 'earth' ? normalizeCamera({ ...EARTH_HOME, zoom: matchZoom('orthographic', projection, EARTH_HOME) }, projection, EARTH_LIMITS) : DREAM_HOME
    view.current?.setCamera(state.current.cameras[sheet])
  }

  const sel = useMemo(() => selected?.kind === 'item' ? data.index?.items.find(i => i.id === selected.id) ?? null : null, [data.index, selected])
  const toggle = (key: keyof Layers) => setLayers(prev => ({ ...prev, [key]: !prev[key] }))
  const loading = !data.index || !data.fiction || (sheet === 'earth' && !data.painters)

  return (
    <main className="map-page">
      <div className="map-host" ref={host}>
        <canvas ref={canvas} aria-label={t('交互地图：拖动平移，滚轮或双指缩放', 'Interactive map: drag to pan, wheel or pinch to zoom', l)} role="img" />
      </div>
      <section className="map-controls" aria-label={t('地图设置', 'Map settings', l)}>
        <div className="seg" role="group" aria-label={t('图幅', 'Sheet', l)}>
          <button type="button" className={sheet === 'earth' ? 'on' : ''} onClick={() => changeSheet('earth')}>{t('新英格兰与世界', 'New England & world', l)}</button>
          <button type="button" className={sheet === 'dream' ? 'on' : ''} onClick={() => changeSheet('dream')}>{t('梦境平面', 'Dreamlands', l)}</button>
        </div>
        <button type="button" className="more" aria-expanded={settingsOpen} onClick={() => setSettingsOpen(o => !o)}>{settingsOpen ? t('收起设置', 'Hide settings', l) : t('投影与图层…', 'Projection & layers…', l)}</button>
        {settingsOpen && <>
        {sheet === 'earth' && (
          <label className="select">{t('投影', 'Projection', l)}
            <select value={projection} onChange={e => void changeProjection(e.target.value as ProjectionId)}>
              {PROJECTIONS.map(p => <option key={p.id} value={p.id}>{t(p.label.zh, p.label.en, l)}</option>)}
            </select>
          </label>
        )}
        <fieldset className="layers">
          <legend>{t('图层', 'Layers', l)}</legend>
          {sheet === 'earth' && <label><input type="checkbox" checked={layers.real} onChange={() => toggle('real')} />{t('真实地理（实测）', 'Real geography (measured)', l)}</label>}
          {sheet === 'earth' && <label><input type="checkbox" checked={layers.towns} onChange={() => toggle('towns')} />{t('县与镇界', 'Counties and towns', l)}</label>}
          {sheet === 'earth' && <label><input type="checkbox" checked={layers.fiction} onChange={() => toggle('fiction')} />{t('故事地点（推定）', 'Story places (inferred)', l)}</label>}
          <label><input type="checkbox" checked={layers.grid} onChange={() => toggle('grid')} />{t('网格', 'Grid', l)}</label>
        </fieldset>
        <button type="button" className="home" onClick={home}>{t('复位', 'Reset view', l)}</button>
        </>}
      </section>
      <aside className="map-panel">
        {sel ? <ItemPanel item={sel} lang={l} index={data.index!} />
          : selected?.kind === 'real' ? (
            <div><p className="kicker real">{t('真实地理 · 美国人口普查局 2024', 'Real geography · US Census 2024', l)}</p><h2>{selected.name}</h2><p className="muted">{selected.detail}</p></div>
          ) : sheet === 'dream' ? (
            <div><h2>{t('梦境平面图', 'The Dreamlands sheet', l)}</h2><p>{t('这张平面图把 1930 年以前梦境故事中的土地排在一起。原文很少交代彼此方位，图上的位置大多为本站所定；每个地点的条目说明哪些来自原文、哪些是本站安排。', 'This sheet sets out the lands of the dream stories published by 1930. The stories rarely say how they lie to one another, so most positions are the site’s own arrangement; each place’s entry says what the text states and what the site chose.', l)}</p><Legend lang={l} /></div>
          ) : (
            <div><h2>{t('新英格兰与世界', 'New England and the world', l)}</h2><p>{t('真实的城镇、县、州界来自美国人口普查局，水系与世界陆地来自 Natural Earth。故事中的虚构城镇按原文描述推定位置，并非指认任何真实城镇；点开地点可看依据段落。', 'Real towns, counties and states are from the US Census Bureau; water and the world’s land from Natural Earth. The fictional towns of the stories are placed by inference from the texts and identify no real town; open a place to see the passages it rests on.', l)}</p><Legend lang={l} /></div>
          )}
        {readout && <p className="readout">{sheet === 'earth' ? `${Math.abs(readout[1]).toFixed(3)}°${readout[1] >= 0 ? 'N' : 'S'} ${Math.abs(readout[0]).toFixed(3)}°${readout[0] >= 0 ? 'E' : 'W'}` : `x ${readout[0].toFixed(1)} · y ${readout[1].toFixed(1)}`}</p>}
        {loading && !error && <p className="muted" role="status">{t('地图数据载入中…', 'Loading map data…', l)}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <Notice compact />
      </aside>
    </main>
  )
}

const BASIS: Record<string, [string, string]> = {
  stated: ['原文给出位置', 'position stated in the text'],
  derived: ['据原文方位推定', 'derived from the text’s directions'],
  assumed: ['本站所定（原文线索很少）', 'the site’s choice (few clues in the text)'],
  unplaced: ['未画出（原文无位置）', 'not drawn (no position in the text)'],
}

function Legend({ lang }: { lang: Lang }) {
  return (
    <ul className="legend">
      <li><span className="dot stated" />{t(BASIS.stated![0], BASIS.stated![1], lang)}</li>
      <li><span className="dot derived" />{t(BASIS.derived![0], BASIS.derived![1], lang)}</li>
      <li><span className="dot assumed" />{t(BASIS.assumed![0], BASIS.assumed![1], lang)}</li>
      <li><span className="dot realsq" />{t('真实地点', 'real place', lang)}</li>
    </ul>
  )
}

function ItemPanel({ item, lang, index }: { item: Item; lang: Lang; index: AtlasIndex }) {
  const works = item.works.map(id => index.works.find(w => w.id === id)).filter(Boolean)
  return (
    <div>
      <p className={item.layer === 'real' ? 'kicker real' : 'kicker'}>{item.layer === 'real' ? t('真实地点', 'Real place', lang) : t('虚构地点', 'Fictional place', lang)}{item.basis ? ` · ${t(BASIS[item.basis]![0], BASIS[item.basis]![1], lang)}` : ''}</p>
      <h2>{tr(item.name, lang)}</h2>
      {item.summary && <p>{tr(item.summary, lang)}</p>}
      <p className="works">{works.map(w => <A key={w!.id} href={`/works/${w!.id}`}>{lang === 'zh' ? `《${w!.zh}》` : w!.en}</A>)}</p>
      <p><A href={`/entries/${item.id}`} className="button">{t('阅读条目与依据', 'Entry and evidence', lang)}</A></p>
      <button type="button" className="link" onClick={() => navigate('/')}>{t('清除选择', 'Clear', lang)}</button>
    </div>
  )
}
