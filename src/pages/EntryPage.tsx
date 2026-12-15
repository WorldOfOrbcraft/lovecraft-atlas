import { useEffect, useState } from 'react'
import { PlacementBadge } from '@dajiaohuang/orbcraft/react/model'
import { t, tr, useLang } from '../i18n'
import { A } from '../shell'
import { loadDetail, loadIndex, type AtlasIndex, type EntryDetail } from '../content/data'
import { kindName } from './EntriesPage'
import { Prose } from './text'

// The site's bases as the library's placement bases (0.25 round): the badge is PlacementBadge (./react/model) with the
// site's words (a registry's relabel) and its explanation of each as the note. "Not drawn" has no library basis and
// stays the site's own line.
const PLACEMENT_BASIS = { stated: 'stated', derived: 'inferred', assumed: 'schematic' } as const
const BASIS_REGISTRY = { relabel: { placementBases: {
  stated: { zh: '原文给出位置', en: 'Position stated in the text' },
  inferred: { zh: '据原文推定', en: 'Derived from the text' },
  schematic: { zh: '本站所定', en: 'The site’s choice' },
} } }
const BASIS_NOTE = {
  stated: { zh: '坐标或方位由故事原文直接给出。', en: 'The story itself gives the position or the coordinates.' },
  derived: { zh: '原文给出方向、距离或相对关系，本站据此推定位置。', en: 'The story gives directions, distances or neighbours; the site derives the position from them.' },
  assumed: { zh: '原文线索很少，位置为本站安排，仅作示意。', en: 'The story gives few clues; the position is the site’s own arrangement, for illustration only.' },
}
const UNPLACED = ['未画出', 'Not drawn', '原文没有可用的位置，地图上不画出。', 'The story gives no usable position, so the map does not draw it.'] as const

export default function EntryPage({ id }: { id: string }) {
  const l = useLang()
  const [index, setIndex] = useState<AtlasIndex | null>(null)
  const [detail, setDetail] = useState<EntryDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { loadIndex().then(setIndex, e => setError(String(e))) }, [])
  useEffect(() => { setDetail(null); loadDetail(id).then(setDetail, e => setError(String(e))) }, [id])
  if (error) return <main className="page"><p className="error" role="alert">{t('找不到这个条目。', 'This entry could not be found.', l)}</p></main>
  if (!index) return <main className="page"><p role="status">{t('载入中…', 'Loading…', l)}</p></main>

  const work = id.startsWith('work-') ? index.works.find(w => `work-${w.id}` === id) : undefined
  const item = index.items.find(i => i.id === id)
  if (!work && !item) return <main className="page"><h1>{t('找不到这个条目', 'Entry not found', l)}</h1></main>
  const workName = (w: string) => { const x = index.works.find(v => v.id === w); return x ? (l === 'zh' ? `《${x.zh}》` : x.en) : w }
  const title = work ? (l === 'zh' ? `《${work.zh}》` : work.en) : tr(item!.name, l)
  document.title = `${title} · ${t('早期洛夫克拉夫特图集', 'Early Lovecraft Atlas', l)}`

  // Related: for a work, everything that names it; for an item, its places, the items tied to it, its works.
  const related = work
    ? index.items.filter(i => i.works.includes(work.id))
    : index.items.filter(i => i.id !== item!.id && (item!.places?.includes(i.id) || i.places?.includes(item!.id)))
  const events = index.events.filter(e => (work ? e.work === work.id : e.places.includes(id)))

  return (
    <main className="page entry">
      <p className="kicker">{work ? t('作品', 'Story', l) : kindName(item!.kind, l)}{item?.layer ? ` · ${item.layer === 'real' ? t('真实地点', 'real place', l) : t('虚构', 'fictional', l)}` : ''}{item?.plane === 'dream' ? ` · ${t('梦境', 'Dreamlands', l)}` : ''}</p>
      <h1>{title}{l === 'zh' && !work && item!.name.zh ? <small> {item!.name.en}</small> : null}</h1>
      {work && <p className="meta">{t('首次发表', 'First published', l)} {work.published} · <em>{work.venue}</em> · <a href={work.text} rel="noopener">{t('公有领域原文', 'Public-domain text', l)}</a></p>}
      {(work?.summary ?? item?.summary) && <p className="lead">{tr(work?.summary ?? item!.summary, l)}</p>}
      {!detail ? <p role="status">{t('载入中…', 'Loading…', l)}</p> : (
        <>
          {detail.body && <section className="prose"><Prose text={tr(detail.body, l)} /></section>}
          {item?.kind === 'place' && item.basis && (
            <section className={`placement ${item.layer}`}>
              <h2>{item.layer === 'real' ? t('位置（真实地理）', 'Position (real geography)', l) : t('位置与依据（推定）', 'Placement and evidence (inferred)', l)}</h2>
              {item.layer !== 'real' && (item.basis === 'unplaced'
                ? <p className="badge">{t(UNPLACED[0], UNPLACED[1], l)} — {t(UNPLACED[2], UNPLACED[3], l)}</p>
                : <p className="badge"><PlacementBadge placement={{ basis: PLACEMENT_BASIS[item.basis], note: BASIS_NOTE[item.basis] }} language={l}
                  registry={BASIS_REGISTRY} showNote /></p>)}
              {detail.note && <p>{tr(detail.note, l)}</p>}
              {item.point && <p className="muted">{item.plane === 'earth' ? `${Math.abs(item.point[1]).toFixed(3)}°${item.point[1] >= 0 ? 'N' : 'S'}, ${Math.abs(item.point[0]).toFixed(3)}°${item.point[0] >= 0 ? 'E' : 'W'}` : `${t('梦境平面图', 'Dreamlands sheet', l)} x ${item.point[0]}, y ${item.point[1]}`}{detail.source ? ` · ${detail.source}` : ''}</p>}
              {detail.evidence && detail.evidence.length > 0 && (
                <ul className="quotes">{detail.evidence.map((e, i) => <li key={i}><q>{e.quote}</q> — <A href={`/works/${e.work}`}>{workName(e.work)}</A></li>)}</ul>
              )}
              {item.point && <p><A href={`/?${item.plane === 'dream' ? 'sheet=dream&' : ''}focus=${item.id}`} className="button">{t('在地图上查看', 'Show on the map', l)}</A></p>}
            </section>
          )}
          {detail.facts.length > 0 && (
            <section>
              <h2>{t('原文要点', 'From the text', l)}</h2>
              <ul className="facts">{detail.facts.map((f, i) => <li key={i}>{tr(f, l)}<br /><q>{f.quote}</q> — <A href={`/works/${f.work}`}>{workName(f.work)}</A></li>)}</ul>
            </section>
          )}
        </>
      )}
      {events.length > 0 && (
        <section><h2>{t('年表', 'Timeline', l)}</h2><ul>{events.map(e => <li key={e.id}><A href={`/timeline#${e.id}`}>{tr(e.title, l)}</A> {e.label ? `(${tr(e.label, l)})` : `(${e.date ?? 1950 - e.older})`}</li>)}</ul></section>
      )}
      {!work && item!.works.length > 0 && (
        <section><h2>{t('出处', 'Stories', l)}</h2><p className="works">{item!.works.map(w => <A key={w} href={`/works/${w}`}>{workName(w)}</A>)}</p></section>
      )}
      {related.length > 0 && (
        <section><h2>{work ? t('故事中的条目', 'In this story', l) : t('相关条目', 'Related', l)}</h2><p className="works">{related.map(r => <A key={r.id} href={`/entries/${r.id}`}>{tr(r.name, l)}</A>)}</p></section>
      )}
    </main>
  )
}
