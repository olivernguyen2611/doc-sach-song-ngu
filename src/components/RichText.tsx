import type { ReactNode } from 'react'
import { applyRanges, findRanges, parseRich, plainText, type Mark } from '../lib/richtext'

const WRAP: Record<Mark, (c: ReactNode, k: string) => ReactNode> = {
  b: (c, k) => <strong key={k}>{c}</strong>,
  i: (c, k) => <em key={k}>{c}</em>,
  u: (c, k) => <u key={k}>{c}</u>,
  sup: (c, k) => <sup key={k}>{c}</sup>,
  sub: (c, k) => <sub key={k}>{c}</sub>,
}

import { WORD_RE } from '../lib/words'

export interface WordTap { word: string; offset: number }

interface Props {
  html: string
  terms?: { surface: string; id: string }[]
  onTerm?: (id: string) => void
  active?: string | null
  variant?: 'en' | 'vi'
  /** Bật chạm từng từ (chỉ câu tiếng Anh). */
  onWord?: (w: WordTap) => void
  /** Vị trí (offset trong chữ đã bỏ thẻ) của từ đang mở, để tô sáng. */
  activeWord?: number | null
  /** Lớp CSS thêm cho từng từ (tô màu trạng thái từ). */
  wordClass?: (word: string) => string
}

export function RichText({ html, terms = [], onTerm, active, variant = 'en', onWord, activeWord, wordClass }: Props) {
  const segs = applyRanges(parseRich(html), findRanges(plainText(html), terms))
  const starts = segs.reduce<number[]>((acc, _s, i) => [...acc, i ? acc[i - 1] + segs[i - 1].text.length : 0], [])
  return (
    <>
      {segs.map((s, i) => {
        const start = starts[i]
        let node: ReactNode = s.text
        if (!s.hl && onWord) {
          const parts: ReactNode[] = []
          let last = 0
          for (const m of s.text.matchAll(WORD_RE)) {
            if (m.index > last) parts.push(s.text.slice(last, m.index))
            const off = start + m.index
            parts.push(
              <span key={m.index} className={`word ${activeWord === off ? 'term-active' : wordClass?.(m[0]) ?? ''}`}
                onClick={(e) => { e.stopPropagation(); onWord({ word: m[0], offset: off }) }}>
                {m[0]}
              </span>,
            )
            last = m.index + m[0].length
          }
          if (last < s.text.length) parts.push(s.text.slice(last))
          node = parts
        }
        for (const m of [...s.marks].reverse()) node = WRAP[m](node, `${i}-${m}`)
        if (!s.hl) return <span key={i}>{node}</span>
        const id = s.hl
        return (
          <span
            key={i}
            role="button"
            tabIndex={0}
            className={`${variant === 'en' ? 'term-en' : 'term-vi'} ${active === id ? 'term-active' : ''}`}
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
