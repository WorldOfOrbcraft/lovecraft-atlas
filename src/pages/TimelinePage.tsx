// The timeline of the stories: deep time of the dream stories to the 1920s of the New England tales, from an
// Orbcraft time index (createTimeIndex) over the events. Story dates are fiction; the Salem trials are history.
import { useEffect, useMemo, useRef, useState } from 'react'
import { createTimeIndex } from '@dajiaohuang/orbcraft/content'
import { TimeAxis, type TimeAxisMarker } from '@dajiaohuang/orbcraft/react/content'
import { t, tr, useLang } from '../i18n'
import { A } from '../shell'
import { loadIndex, type AtlasIndex, type TimelineEvent } from '../content/data'

const SPANS: { id: string; zh: string; en: string; older: number; younger: number }[] = [
  { id: 'all', zh: '全部', en: 'All', older: 1e9, younger: -1e9 },
  { id: 'deep', zh: '远古（一万年以上）', en: 'Deep time (over 10,000 years)', older: 1e9, younger: 9000 },
  { id: 'modern', zh: '1600 年至今', en: '1600 to the stories’ present', older: 350, younger: -100 },
]

// The axis counts years before 1950 (as the pack's events do) on a log scale from just after the stories' present, so that the
// deep time of the dream stories and the 1600s share one strip; wheel zooms it, drag pans it.
type Window = { older: number; younger: number }
const MAPPING = { mode: 'log', knee: 40, origin: -80 } as const
/** Round ticks, in years before 1950, in place of evenly spaced ones (those outside the window are left out). */
const TICKS = [25000, 10000, 5000, 2000, 1000, 500, 250, 100, 0]
const windowOf = (span: { older: number; younger: number }, events: TimelineEvent[]): Window => ({
  older: Math.min(span.older, Math.max(...events.map(e => e.older)) * 1.15),
  younger: Math.max(span.younger, -80),
})

function when(e: TimelineEvent, l: 'zh' | 'en') {
  if (e.label) return tr(e.label, l)
  if (e.date) return e.date
  return String(1950 - e.older)
}

export default function TimelinePage({ span }: { span: string | null }) {
  const l = useLang()
  const [index, setIndex] = useState<AtlasIndex | null>(null)
  useEffect(() => { loadIndex().then(setIndex) }, [])
  const time = useMemo(() => index ? createTimeIndex(index.events, e => ({ older: e.older, younger: e.younger })) : null, [index])
  const current = SPANS.find(s => s.id === span) ?? SPANS[0]!
  const events = time ? time.overlapping(current.older, current.younger).slice().sort((a, b) => b.older - a.older) : []
  // The axis: the events as markers on two lanes (the stories' own times, and real history), each a link to its entry below.
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const element = box.current
    if (!element) return
    const measure = () => setWidth(Math.floor(element.clientWidth))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [index])
  const all = useMemo(() => index?.events ?? [], [index])
  const limits = useMemo<Window>(() => ({ older: all.length ? Math.max(...all.map(e => e.older)) * 1.15 : 13000, younger: -80 }), [all])
  const [custom, setCustom] = useState<{ span: string; window: Window } | null>(null)
  const window = custom && custom.span === current.id ? custom.window : all.length ? windowOf(current, all) : limits
  const markers = useMemo<TimeAxisMarker[]>(() => all.map(e => ({
    id: e.id, older: e.older, younger: e.younger, label: tr(e.title, l), lane: e.basis === 'historical' ? 'history' : 'story', href: `#${e.id}`, muted: e.approx,
    color: e.basis === 'historical' ? '#d8b25a' : e.plane === 'dream' ? '#c8b4ff' : '#78c8d2',
  })), [all, l])
  const workName = (w: string) => { const x = index?.works.find(v => v.id === w); return x ? (l === 'zh' ? `《${x.zh}》` : x.en) : w }
  return (
    <main className="page">
      <h1>{t('年表', 'Timeline', l)}</h1>
      <p>{t('故事内的年代为小说设定（非史实），只有塞勒姆审判是真实历史。远古条目的年数是故事给出的约数。', 'Dates inside the stories are fiction, not history; only the Salem trials are a real event. Figures for deep time are the round numbers the stories give.', l)}</p>
      <nav className="chips">{SPANS.map(s => <A key={s.id} href={s.id === 'all' ? '/timeline' : `/timeline?span=${s.id}`} className={s.id === current.id ? 'on' : undefined}>{t(s.zh, s.en, l)}</A>)}</nav>
      {index && <div ref={box} className="time-axis">{width > 0 && <TimeAxis window={window} onWindowChange={w => setCustom({ span: current.id, window: w })} limits={limits} mapping={MAPPING} markers={markers} ticks={TICKS}
        language={l} width={width} stackMarkers={3} ariaLabel={t('故事与史实的时间轴', 'The time axis of the stories and of history', l)} />}</div>}
      {!index ? <p role="status">{t('载入中…', 'Loading…', l)}</p> : (
        <ol className="timeline">
          {events.map(e => (
            <li key={e.id} id={e.id} className={e.basis}>
              <span className="when">{when(e, l)}{e.approx ? t('（约）', ' (approx.)', l) : ''}</span>
              <div>
                <strong>{tr(e.title, l)}</strong> <span className="tag">{e.basis === 'historical' ? t('史实', 'history', l) : t('故事设定', 'story', l)}{e.plane === 'dream' ? ` · ${t('梦境', 'Dreamlands', l)}` : ''}</span>
                <p><q>{e.quote}</q> — <A href={`/works/${e.work}`}>{workName(e.work)}</A></p>
                {e.note && <p className="muted">{tr(e.note, l)}</p>}
                <p className="works">{e.places.map(p => { const i = index.items.find(x => x.id === p); return i ? <A key={p} href={`/entries/${p}`}>{tr(i.name, l)}</A> : null })}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </main>
  )
}
