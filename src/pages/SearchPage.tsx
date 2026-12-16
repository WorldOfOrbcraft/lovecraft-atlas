// Full-text search over every entry and story synopsis in both languages (Orbcraft search index, built at build time).
import { useEffect, useMemo, useState } from 'react'
import { searchContent, type SearchIndex } from '@dajiaohuang/orbcraft/content'
import searchUrl from '../generated/search.json?url'
import { t, tr, useLang } from '../i18n'
import { navigate } from '@dajiaohuang/orbcraft/react/shell'
import { A } from '../shell'
import { loadIndex, type AtlasIndex } from '../content/data'
import { kindName } from './EntriesPage'

let pending: Promise<SearchIndex> | null = null
const loadSearch = () => (pending ??= fetch(searchUrl).then(r => { if (!r.ok) throw Error(`search: HTTP ${r.status}`); return r.json() as Promise<SearchIndex> }))

export default function SearchPage({ query }: { query: string }) {
  const l = useLang()
  const [search, setSearch] = useState<SearchIndex | null>(null)
  const [index, setIndex] = useState<AtlasIndex | null>(null)
  const [text, setText] = useState(query)
  useEffect(() => { loadSearch().then(setSearch); loadIndex().then(setIndex) }, [])
  useEffect(() => setText(query), [query])
  const hits = useMemo(() => (search && query.trim() ? searchContent(search, query, { limit: 60 }) : []), [search, query])
  const label = (ref: string) => {
    if (!index) return { name: ref, kind: '', href: '#', summary: '' }
    if (ref.startsWith('work-')) { const w = index.works.find(w => `work-${w.id}` === ref)!; return { name: l === 'zh' ? `《${w.zh}》` : w.en, kind: t('作品', 'Story', l), href: `/works/${w.id}`, summary: tr(w.summary, l) } }
    const i = index.items.find(i => i.id === ref)!
    return { name: tr(i.name, l), kind: kindName(i.kind, l), href: `/entries/${i.id}`, summary: tr(i.summary, l) }
  }
  return (
    <div className="page">
      <h1>{t('搜索', 'Search', l)}</h1>
      <form role="search" onSubmit={e => { e.preventDefault(); navigate(`/search?q=${encodeURIComponent(text)}`, { replace: true, scroll: false }) }}>
        <input type="search" value={text} onChange={e => setText(e.target.value)} placeholder={t('地名、人物、作品……', 'Places, people, stories…', l)} aria-label={t('搜索', 'Search', l)} autoFocus />
        <button type="submit">{t('搜索', 'Search', l)}</button>
      </form>
      {query && !search && <p role="status">{t('载入索引…', 'Loading the index…', l)}</p>}
      {search && query && <p className="muted">{t(`共 ${hits.length} 条结果`, `${hits.length} results`, l)}</p>}
      <ul className="cards">
        {hits.map(h => { const x = label(h.ref); return <li key={h.ref}><A href={x.href}><strong>{x.name}</strong><span className="meta">{x.kind}</span>{x.summary && <span className="sum">{x.summary}</span>}</A></li> })}
      </ul>
    </div>
  )
}
