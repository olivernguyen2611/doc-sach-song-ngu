import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { imageUrl } from '../lib/library'
import type { ReadMode } from '../lib/settings'
import { BOX_VI, type Block, type ListItem, type Sentence } from '../lib/types'
import { RichText } from './RichText'

export interface TermRef { surface: string; id: string }
export interface ReaderCtx {
  bookId: string
  mode: ReadMode
  sentences: Map<string, Sentence>
  termsEn: Map<string, TermRef[]>
  termsVi: Map<string, TermRef[]>
  activeTerm: string | null
  onTerm: (id: string) => void
  revealed: Set<string>
  toggleReveal: (sid: string) => void
  onWord: (sid: string, word: string, offset: number) => void
  activeWord: { sid: string; offset: number } | null
  wordClass?: (word: string) => string
  /** Câu đang được đọc to (nghe cả bài). */
  speaking?: string | null
}

export const Ctx = createContext<ReaderCtx | null>(null)
const useCtx = () => useContext(Ctx)!

/** Một nhóm câu (đoạn, ô bảng, mục danh sách...) theo chế độ đọc. */
function Sents({ ids, as: Tag = 'div', className = '' }: { ids?: string[]; as?: 'div' | 'span'; className?: string }) {
  const c = useCtx()
  if (!ids?.length) return null
  const list = ids.map((id) => c.sentences.get(id)).filter(Boolean) as Sentence[]
  const en = (
    <Tag className={className}>
      {list.map((s, i) => (
        <span key={s.id} data-sid={s.id} className={c.speaking === s.id ? 'speaking' : undefined}>
          {i > 0 && ' '}
          <span
            className={c.mode === 'en' && !s.no_translate ? 'cursor-pointer' : ''}
            onClick={c.mode === 'en' && !s.no_translate ? () => c.toggleReveal(s.id) : undefined}
          >
            <RichText html={s.en} terms={c.termsEn.get(s.id)} onTerm={c.onTerm} active={c.activeTerm}
              onWord={s.no_translate ? undefined : (w) => c.onWord(s.id, w.word, w.offset)}
              activeWord={c.activeWord?.sid === s.id ? c.activeWord.offset : null}
              wordClass={s.no_translate ? undefined : c.wordClass} />
          </span>
          {c.mode === 'en' && c.revealed.has(s.id) && (
            <span className="vi-inline">
              {' '}
              <RichText html={s.vi} variant="vi" terms={c.termsVi.get(s.id)} onTerm={c.onTerm} active={c.activeTerm} />
            </span>
          )}
        </span>
      ))}
    </Tag>
  )
  const allSame = list.every((s) => s.no_translate || s.en === s.vi)
  const vi = (
    <Tag className={`${className} ${c.mode === 'bi' ? 'vi-line' : ''}`}>
      {list.map((s, i) => (
        <span key={s.id} data-sid={c.mode === 'vi' ? s.id : undefined} className={c.speaking === s.id ? 'speaking' : undefined}>
          {i > 0 && ' '}
          <RichText html={s.vi} variant="vi" terms={c.termsVi.get(s.id)} onTerm={c.onTerm} active={c.activeTerm} />
        </span>
      ))}
    </Tag>
  )
  if (c.mode === 'en') return en
  if (c.mode === 'vi') return vi
  return allSame ? en : <>{en}{vi}</>
}

function Figure({ image, alt, caption }: { image: string; alt?: string; caption: string[] }) {
  const c = useCtx()
  const [src, setSrc] = useState<string>()
  const [zoom, setZoom] = useState(false)
  useEffect(() => { void imageUrl(c.bookId, image).then(setSrc) }, [c.bookId, image])
  return (
    <figure className="my-5">
      {src && (
        <img
          src={src}
          alt={alt ?? ''}
          loading="lazy"
          onClick={() => setZoom(true)}
          className="mx-auto max-h-[70vh] w-auto max-w-full cursor-zoom-in rounded-md bg-white"
        />
      )}
      <figcaption className="mt-2 text-[0.9em] text-stone-600 dark:text-stone-400">
        <Sents ids={caption} />
      </figcaption>
      {zoom && src && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-2" onClick={() => setZoom(false)}>
          <img src={src} alt={alt ?? ''} className="max-h-full max-w-full object-contain" />
        </div>
      )}
    </figure>
  )
}

function Items({ items, ordered, start = 1, marker }: { items: ListItem[]; ordered: boolean; start?: number; marker?: string }) {
  const type = marker === 'a' ? 'a' : marker === 'i' ? 'i' : marker === 'A' ? 'A' : marker === 'I' ? 'I' : undefined
  const Tag = ordered ? 'ol' : 'ul'
  return (
    <Tag start={ordered ? start : undefined} type={ordered ? type : undefined}
      className={`my-2 space-y-1.5 pl-6 ${ordered ? 'list-decimal' : 'list-disc'}`}
      style={type ? { listStyleType: { a: 'lower-alpha', A: 'upper-alpha', i: 'lower-roman', I: 'upper-roman' }[type] } : undefined}>
      {items.map((it, i) => (
        <li key={i}>
          <Sents ids={it.sentence_ids} />
          {it.children && <BlockList blocks={it.children} />}
        </li>
      ))}
    </Tag>
  )
}

const BOX_COLORS: Record<string, string> = {
  key_point: 'border-sky-500 bg-sky-50 dark:bg-sky-950/40',
  clinical_pearl: 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40',
  warning: 'border-red-500 bg-red-50 dark:bg-red-950/40',
  note: 'border-stone-400 bg-stone-100 dark:bg-stone-800/60',
  summary: 'border-violet-500 bg-violet-50 dark:bg-violet-950/40',
  case: 'border-amber-500 bg-amber-50 dark:bg-amber-950/40',
}

export function BlockView({ b }: { b: Block }): ReactNode {
  switch (b.type) {
    case 'page_marker':
      return (
        <div data-bid={b.id} className="my-4 flex items-center gap-2 text-xs text-stone-400 select-none">
          <span className="h-px flex-1 bg-stone-200 dark:bg-stone-700" />tr. {b.page}<span className="h-px flex-1 bg-stone-200 dark:bg-stone-700" />
        </div>
      )
    case 'heading': {
      const size = ['text-[1.5em]', 'text-[1.3em]', 'text-[1.15em]', 'text-[1.05em]'][b.level - 1]
      return (
        <div data-bid={b.id} className={`heading mt-6 mb-2 font-bold leading-snug ${size} ${b.level === 1 ? 'text-teal-800 dark:text-teal-300' : ''}`}>
          <Sents ids={b.sentence_ids} />
        </div>
      )
    }
    case 'paragraph':
      return <div data-bid={b.id} className="my-3"><Sents ids={b.sentence_ids} /></div>
    case 'quote':
      return <blockquote data-bid={b.id} className="my-3 border-l-4 border-stone-300 pl-3 italic"><Sents ids={b.sentence_ids} /></blockquote>
    case 'list':
      return <div data-bid={b.id}><Items items={b.items} ordered={b.ordered} start={b.start} marker={b.marker} /></div>
    case 'references':
      return (
        <div data-bid={b.id} className="mt-6 text-[0.85em] text-stone-600 dark:text-stone-400">
          <div className="mb-1 font-semibold">Tài liệu tham khảo</div>
          <Items items={b.items} ordered />
        </div>
      )
    case 'footnote':
      return (
        <div data-bid={b.id} className="my-2 text-[0.85em] text-stone-600 dark:text-stone-400">
          <sup>{b.marker}</sup> <Sents as="span" ids={b.sentence_ids} />
        </div>
      )
    case 'figure':
      return <div data-bid={b.id}><Figure image={b.image} alt={b.alt_vi} caption={b.caption_sentence_ids} /></div>
    case 'box':
      return (
        <aside data-bid={b.id} className={`my-4 rounded-r-lg border-l-4 px-4 py-2 ${BOX_COLORS[b.style] ?? BOX_COLORS.note}`}>
          {b.title_sentence_ids?.length
            ? <div className="font-bold"><Sents ids={b.title_sentence_ids} /></div>
            : <div className="font-bold">{BOX_VI[b.style]}</div>}
          <BlockList blocks={b.children} />
        </aside>
      )
    case 'table':
      return (
        <div data-bid={b.id} className="my-5">
          {b.caption_sentence_ids?.length ? <div className="mb-2 font-semibold"><Sents ids={b.caption_sentence_ids} /></div> : null}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[0.9em]">
              <tbody>
                {b.rows.map((r, ri) => (
                  <tr key={ri} className={r.header ? 'bg-teal-700/10 font-semibold dark:bg-teal-300/10' : 'even:bg-stone-100/60 dark:even:bg-stone-800/40'}>
                    {r.cells.map((cell, ci) => {
                      const T = r.header ? 'th' : 'td'
                      return (
                        <T key={ci} colSpan={cell.colspan} rowSpan={cell.rowspan}
                          className="border border-stone-300 px-2 py-1.5 text-left align-top dark:border-stone-600">
                          <Sents ids={cell.sentence_ids} />
                        </T>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {b.footnote_sentence_ids?.length ? <div className="mt-1 text-[0.85em] text-stone-600 dark:text-stone-400"><Sents ids={b.footnote_sentence_ids} /></div> : null}
        </div>
      )
  }
}

export function BlockList({ blocks }: { blocks: Block[] }) {
  return <>{blocks.map((b) => <BlockView key={b.id} b={b} />)}</>
}
