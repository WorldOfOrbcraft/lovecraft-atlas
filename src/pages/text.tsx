// Reader text: Markdown paragraphs with *emphasis* and **strong**, rendered as React elements (no raw HTML).
import type { ReactNode } from 'react'

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /\*\*([^*]+)\*\*|\*([^*]+)\*|_([^_]+)_/g
  let at = 0, m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    if (m.index > at) out.push(text.slice(at, m.index))
    out.push(m[1] ? <strong key={m.index}>{m[1]}</strong> : <em key={m.index}>{m[2] ?? m[3]}</em>)
    at = m.index + m[0].length
  }
  if (at < text.length) out.push(text.slice(at))
  return out
}
export function Prose({ text }: { text: string }) {
  return <>{text.split(/\n\s*\n/).map((p, i) => p.trim() && <p key={i}>{inline(p.trim().replace(/\n/g, ' '))}</p>)}</>
}
