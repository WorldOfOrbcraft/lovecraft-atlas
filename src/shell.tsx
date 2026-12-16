import { lazy, type ComponentType, type ReactNode } from 'react'
import { LANGUAGES, t, useAtlasLanguage, useInitialLanguageQuery, useLang } from './i18n'
import { LanguageToggle, Link, SiteShell, usePath, useSearch } from '@dajiaohuang/orbcraft/react/shell'

const loadMap = () => import('./map/MapPage')
const LazyMapPage = lazy(loadMap)
type MapProps = { sheet: 'earth' | 'dream'; focus: string | null }
let ReadyMapPage: ComponentType<MapProps> | null = null
// When the first page is the map, main.tsx waits for its chunk before the first render, so the panel text is not
// held back behind a Suspense fallback.
export async function preloadFirstPage(): Promise<void> {
  if ((location.pathname.replace(/\/+$/, '') || '/') === '/') ReadyMapPage = (await loadMap()).default
}
function MapPage(props: MapProps) {
  const Page = ReadyMapPage ?? LazyMapPage
  return <Page {...props} />
}
const EntriesPage = lazy(() => import('./pages/EntriesPage'))
const EntryPage = lazy(() => import('./pages/EntryPage'))
const SearchPage = lazy(() => import('./pages/SearchPage'))
const TimelinePage = lazy(() => import('./pages/TimelinePage'))
const AboutPage = lazy(() => import('./pages/AboutPage'))

export function A({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return <Link to={href} className={className}>{children}</Link>
}

function route(path: string): ReactNode {
  const url = new URL(path, location.origin)
  const p = url.pathname.replace(/\/+$/, '') || '/'
  const q = url.searchParams
  if (p === '/') return <MapPage sheet={q.get('sheet') === 'dream' ? 'dream' : 'earth'} focus={q.get('focus')} />
  if (p === '/entries') return <EntriesPage kind={q.get('kind')} />
  if (p.startsWith('/entries/')) return <EntryPage id={decodeURIComponent(p.slice(9))} />
  if (p === '/works') return <EntriesPage kind="work" />
  if (p.startsWith('/works/')) return <EntryPage id={`work-${decodeURIComponent(p.slice(7))}`} />
  if (p === '/timeline') return <TimelinePage span={q.get('span')} />
  if (p === '/search') return <SearchPage query={q.get('q') ?? ''} />
  if (p === '/about') return <AboutPage />
  return <NotFound />
}

function NotFound() {
  const l = useLang()
  return <div className="page"><h1>{t('找不到这一页', 'Page not found', l)}</h1><p><A href="/">{t('回到地图', 'Back to the map', l)}</A></p></div>
}

export function Shell() {
  const [l, setLang] = useAtlasLanguage()
  useInitialLanguageQuery(setLang)
  const here = usePath()
  const search = useSearch()
  const isMap = here === '/'
  const nav: [string, string, string][] = [['/', '地图', 'Map'], ['/entries', '条目', 'Entries'], ['/works', '作品', 'Stories'], ['/timeline', '年表', 'Timeline'], ['/search', '搜索', 'Search'], ['/about', '来源与许可', 'Sources']]
  return (
    <SiteShell layout={isMap ? 'map' : 'page'} className="lovecraft-shell"
      brand={<><span className="brand-mark" aria-hidden="true" />{t('早期洛夫克拉夫特图集', 'Early Lovecraft Atlas', l)}<small>{t('洛夫克拉夫特 1930 年前作品的非官方图集', 'unofficial atlas of Lovecraft’s stories to 1930', l)}</small></>}
      nav={nav.map(([to, zh, en]) => ({ to, label: t(zh, en, l) }))}
      language={<LanguageToggle languages={LANGUAGES} value={l} onChange={setLang} labels={{ switchTo: () => t('Switch to English', '切换到中文', l) }} />}
      notice={isMap ? undefined : <Notice />}
      labels={l === 'zh' ? { skip: '跳到正文', navigation: '主导航', loading: '载入中…' } : undefined}
    >{route(here + search)}</SiteShell>
  )
}

export function Notice({ compact = false }: { compact?: boolean }) {
  const l = useLang()
  const text = l === 'zh'
    ? '非官方、非商业的爱好者图集，与任何出版方、权利人或改编作品无关联，亦未获其认可。只取材于 H. P. 洛夫克拉夫特 1930 年及以前首次发表、已进入美国公有领域的作品；条目为本站用自己的话写成，引文仅为简短的证据。真实地理来自美国人口普查局与 Natural Earth（公有领域）；虚构地点的位置与梦境平面图为本站推定或绘制，均有标注。'
    : 'An unofficial, non-commercial fan atlas, not affiliated with or endorsed by any publisher, rights holder or adaptation. It draws only on stories by H. P. Lovecraft first published in 1930 or earlier, which are in the US public domain; entries are in the site’s own words and quotations are short evidence. Real geography is from the US Census Bureau and Natural Earth (public domain); the positions of fictional places and the Dreamlands sheet are the site’s own inferences and drawings, and are marked as such.'
  return <p className={compact ? 'notice compact' : 'notice'}>{text} <A href="/about">{t('来源与许可', 'Sources & licence', l)}</A></p>
}
