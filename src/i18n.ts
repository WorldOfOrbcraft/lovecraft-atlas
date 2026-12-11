// Language of the page: Chinese or English, from ?lang=, then the stored choice, then the browser.
import { useSyncExternalStore } from 'react'

export type Lang = 'zh' | 'en'
export interface L { en: string; zh?: string }

const listeners = new Set<() => void>()
function initial(): Lang {
  const query = new URLSearchParams(location.search).get('lang')
  if (query === 'en' || query === 'zh') return query
  try {
    const stored = localStorage.getItem('lang')
    if (stored === 'en' || stored === 'zh') return stored
  } catch { /* storage unavailable */ }
  return navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en'
}
let lang: Lang = initial()
document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : 'en'

export function setLang(next: Lang) {
  lang = next
  document.documentElement.lang = next === 'zh' ? 'zh-Hans' : 'en'
  try { localStorage.setItem('lang', next) } catch { /* storage unavailable */ }
  listeners.forEach(listener => listener())
}
export function useLang(): Lang {
  return useSyncExternalStore(listener => { listeners.add(listener); return () => listeners.delete(listener) }, () => lang)
}
export function getLang(): Lang { return lang }
/** The text in the language of the page; English where a Chinese text is missing. */
export function tr(text: L | undefined, l: Lang = lang): string {
  if (!text) return ''
  return (l === 'zh' ? text.zh : text.en) || text.en
}
/** Inline pair for interface strings. */
export const t = (zh: string, en: string, l: Lang = lang) => (l === 'zh' ? zh : en)
