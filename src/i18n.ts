import { useLayoutEffect } from 'react'
import { useLanguage } from '@dajiaohuang/orbcraft/react/shell'
export type Lang = 'zh' | 'en'
export interface L { en: string; zh?: string }

export const LANGUAGES = [{ id: 'en', label: 'EN' }, { id: 'zh', label: '中', lang: 'zh-Hans' }] as const
const query = new URLSearchParams(location.search).get('lang')
export function useAtlasLanguage() {
  return useLanguage<Lang>({ languages: LANGUAGES, storageKey: 'lang' })
}
export function useInitialLanguageQuery(setLanguage: (lang: Lang) => void) {
  useLayoutEffect(() => {
    if (query === 'en' || query === 'zh') setLanguage(query)
    // A URL on a fresh load overrides the stored choice once.
  }, [])
}
export function useLang(): Lang { return useAtlasLanguage()[0] }
/** The text in the language of the page; English where a Chinese text is missing. */
export function tr(text: L | undefined, l: Lang): string {
  if (!text) return ''
  return (l === 'zh' ? text.zh : text.en) || text.en
}
/** Inline pair for interface strings. */
export const t = (zh: string, en: string, l: Lang) => (l === 'zh' ? zh : en)
