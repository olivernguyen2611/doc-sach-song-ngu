import type { ReactNode } from 'react'
import { applyRanges, findRanges, parseRich, plainText, type Mark } from '../lib/richtext'

const WRAP: Record<Mark, (c: ReactNode, k: string) => ReactNode> = {
  b: (c, k) => <strong key={k}>{c}</strong>,
  i: (c, k) => <em key={k}>{c}</em>,
  u: (c, k) => <u key={k}>{c}</u>,
  sup: (c, k) => <sup key={k}>{c}</sup>,
  sub: (c, k) => <sub key={k}>{c}</sub>,
}

interface Props {
  html: string
  terms?: { surface: string; id: string }[]
  onTerm?: (id: string) => void
  active?: string | null
  variant?: 'en' | 'vi'
}

export function RichText({ html, terms = [], onTerm, active, variant = 'en' }: Props) {
  const segs = applyRanges(parseRich(html), findRanges(plainText(html), terms))
  return (
    <>
      {segs.map((s, i) => {
        let node: ReactNode = s.text
        for (const m of [...s.marks].reverse()) node = WRAP[m](node, `${i}-${m}`)
        if (!s.hl) return <span key={i}>{node}</span>
        const id = s.hl
        const cls = variant === 'en'
          ? 'term-en'
          : 'term-vi'
        return (
          <span
            key={i}
            role="button"
            tabIndex={0}
            className={`${cls} ${active === id ? 'term-active' : ''}`}
            onClick={(e) => { e.stopPropagation(); onTerm?.(id) }}
            onKeyDown={(e) => { if (e.key === 'Enter') onTerm?.(id) }}
          >
            {node}
          </span>
        )
      })}
    </>
  )
}
