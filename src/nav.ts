import { useSyncExternalStore } from 'react'

const listeners = new Set<() => void>()
export function navigate(to: string, replace = false) {
  if (to === location.pathname + location.search) return
  history[replace ? 'replaceState' : 'pushState'](null, '', to)
  listeners.forEach(listener => listener())
  if (!replace) scrollTo(0, 0)
}
addEventListener('popstate', () => listeners.forEach(listener => listener()))
export function useLocation(): string {
  return useSyncExternalStore(listener => { listeners.add(listener); return () => listeners.delete(listener) }, () => location.pathname + location.search)
}
/** A click handler for in-site links: plain clicks navigate without a reload. */
export function linkClick(event: React.MouseEvent<HTMLAnchorElement>) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const href = event.currentTarget.getAttribute('href')
  if (!href || !href.startsWith('/')) return
  event.preventDefault()
  navigate(href)
}
