import { useEffect, useMemo, useState } from 'react'
import { t, tr, useLang } from '../i18n'
import { A } from '../shell'
import { loadIndex, type AtlasIndex } from '../content/data'

export const KINDS: [string, string, string][] = [
  ['place', '地点', 'Places'], ['person', '人物', 'People'], ['being', '存在', 'Beings'], ['group', '群体', 'Groups'],
  ['book', '书籍', 'Books'], ['vessel', '船', 'Vessels'], ['work', '作品', 'Stories'],
]
export const kindName = (kind: string, l: 'zh' | 'en') => { const k = KINDS.find(k => k[0] === kind); return k ? (l === 'zh' ? k[1] : k[2]) : kind }

export default function EntriesPage({ kind }: { kind: string | null }) {
  const l = useLang()
  const [index, setIndex] = useState<AtlasIndex | null>(null)
  const [plane, setPlane] = useState<'all' | 'earth' | 'dream'>('all')
  useEffect(() => { loadIndex().then(setIndex) }, [])
  const list = useMemo(() => {
    if (!index) return []
    if (kind === 'work') return index.works.map(w => ({ id: `work-${w.id}`, href: `/works/${w.id}`, name: { en: w.en, zh: `《${w.zh}》` }, summary: w.summary, meta: `${w.published} · ${w.venue}` }))
    return index.items
      .filter(i => (!kind || i.kind === kind) && (plane === 'all' || i.plane === plane))
      .sort((a, b) => tr(a.name, l).localeCompare(tr(b.name, l), l === 'zh' ? 'zh' : 'en'))
      .map(i => ({ id: i.id, href: `/entries/${i.id}`, name: i.name, summary: i.summary, meta: i.kind === 'place' ? `${i.layer === 'real' ? t('真实', 'real', l) : t('虚构', 'fictional', l)} · ${i.plane === 'dream' ? t('梦境', 'Dreamlands', l) : t('地球', 'Earth', l)}` : kindName(i.kind, l) }))
  }, [index, kind, plane, l])
  return (
    <main className="page">
      <h1>{kind ? kindName(kind, l) : t('全部条目', 'All entries', l)}</h1>
      <nav className="chips" aria-label={t('类别', 'Kinds', l)}>
        <A href="/entries" className={!kind ? 'on' : undefined}>{t('全部', 'All', l)}</A>
        {KINDS.map(([k, zh, en]) => <A key={k} href={k === 'work' ? '/works' : `/entries?kind=${k}`} className={kind === k ? 'on' : undefined}>{t(zh, en, l)}</A>)}
      </nav>
      {kind === 'place' && (
        <div className="seg small" role="group">
          {(['all', 'earth', 'dream'] as const).map(p => <button key={p} type="button" className={plane === p ? 'on' : ''} onClick={() => setPlane(p)}>{p === 'all' ? t('全部', 'All', l) : p === 'earth' ? t('地球', 'Earth', l) : t('梦境', 'Dreamlands', l)}</button>)}
        </div>
      )}
      {!index ? <p role="status">{t('载入中…', 'Loading…', l)}</p> : (
        <ul className="cards">
          {list.map(e => (
            <li key={e.id}><A href={e.href}><strong>{tr(e.name, l)}</strong><span className="meta">{e.meta}</span>{e.summary && <span className="sum">{tr(e.summary, l)}</span>}</A></li>
          ))}
        </ul>
      )}
    </main>
  )
}
