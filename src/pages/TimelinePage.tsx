// The timeline of the stories: deep time of the dream stories to the 1920s of the New England tales, from an
// Orbcraft time index (createTimeIndex) over the events. Story dates are fiction; the Salem trials are history.
import { useEffect, useMemo, useState } from 'react'
import { createTimeIndex } from '@dajiaohuang/orbcraft/content'
import { t, tr, useLang } from '../i18n'
import { A } from '../shell'
import { loadIndex, type AtlasIndex, type TimelineEvent } from '../content/data'

const SPANS: { id: string; zh: string; en: string; older: number; younger: number }[] = [
  { id: 'all', zh: '全部', en: 'All', older: 1e9, younger: -1e9 },
  { id: 'deep', zh: '远古（一万年以上）', en: 'Deep time (over 10,000 years)', older: 1e9, younger: 9000 },
  { id: 'modern', zh: '1600 年至今', en: '1600 to the stories’ present', older: 350, younger: -100 },
]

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
  const workName = (w: string) => { const x = index?.works.find(v => v.id === w); return x ? (l === 'zh' ? `《${x.zh}》` : x.en) : w }
  return (
    <main className="page">
      <h1>{t('年表', 'Timeline', l)}</h1>
      <p>{t('故事内的年代为小说设定（非史实），只有塞勒姆审判是真实历史。远古条目的年数是故事给出的约数。', 'Dates inside the stories are fiction, not history; only the Salem trials are a real event. Figures for deep time are the round numbers the stories give.', l)}</p>
      <nav className="chips">{SPANS.map(s => <A key={s.id} href={s.id === 'all' ? '/timeline' : `/timeline?span=${s.id}`} className={s.id === current.id ? 'on' : undefined}>{t(s.zh, s.en, l)}</A>)}</nav>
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
