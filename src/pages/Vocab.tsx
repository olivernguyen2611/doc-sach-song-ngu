import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { VocabSheet, type Context, type VocabInfo } from '../components/VocabSheet'
import { gatherContexts } from '../lib/contexts'
import { db } from '../lib/db'
import { loadGlossary } from '../lib/library'
import { CATEGORY_VI, type Category, type Glossary } from '../lib/types'

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase()

export function VocabPage() {
  const [g, setG] = useState<Glossary>()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<Category | ''>('')
  const [onlyReview, setOnlyReview] = useState(false)
  const [open, setOpen] = useState<{ v: VocabInfo; contexts: Context[]; key?: string }>()
  const meta = useLiveQuery(() => db.meta.get('imported'))
  const inReview = useLiveQuery(async () => new Set(await db.cards.toCollection().primaryKeys()))
  useEffect(() => { void loadGlossary().then(setG) }, [meta])

  const list = useMemo(() => {
    if (!g) return []
    const fq = fold(q.trim())
    return Object.entries(g.terms)
      .filter(([id, t]) => (!cat || t.category === cat) && (!onlyReview || inReview?.has(id)) &&
        (!fq || fold(t.term).includes(fq) || fold(t.meaning_vi).includes(fq) || (t.abbreviation && fold(t.abbreviation).includes(fq))))
      .sort((a, b) => a[1].term.localeCompare(b[1].term))
  }, [g, q, cat, onlyReview, inReview])

  async function show(id: string) {
    const t = g!.terms[id]
    const base: VocabInfo = { id, ...t }
    setOpen({ v: base, contexts: [], key: t.lessons[0] })
    const { contexts, full } = await gatherContexts(id, t.lessons)
    setOpen({ v: { ...base, ...(full ?? {}), id }, contexts, key: t.lessons[0] })
  }

  if (!g) return <div className="p-4 text-stone-500">Đang tải…</div>
  return (
    <div className="mx-auto max-w-3xl p-4">
      <h1 className="text-2xl font-bold">Từ vựng <span className="text-base font-normal text-stone-500">({Object.keys(g.terms).length})</span></h1>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tiếng Anh, tiếng Việt, viết tắt…"
        className="input mt-3 w-full" type="search" />
      <div className="mt-2 flex flex-wrap gap-1.5">
        <button className={`chip-btn ${cat === '' ? 'chip-on' : ''}`} onClick={() => setCat('')}>Tất cả</button>
        {(Object.keys(CATEGORY_VI) as Category[]).map((c) => (
          <button key={c} className={`chip-btn ${cat === c ? 'chip-on' : ''}`} onClick={() => setCat(c)}>{CATEGORY_VI[c]}</button>
        ))}
        <button className={`chip-btn ${onlyReview ? 'chip-on' : ''}`} onClick={() => setOnlyReview(!onlyReview)}>Đang ôn</button>
      </div>
      <ul className="mt-3 divide-y divide-stone-200 dark:divide-stone-800">
        {list.map(([id, t]) => (
          <li key={id}>
            <button onClick={() => void show(id)} className="flex min-h-11 w-full items-baseline gap-2 py-2 text-left">
              <span className="font-medium">{t.term}</span>
              {t.abbreviation && <span className="text-xs text-stone-500">{t.abbreviation}</span>}
              <span className="min-w-0 flex-1 truncate text-right text-stone-600 dark:text-stone-400">{t.meaning_vi}</span>
              {inReview?.has(id) && <span className="text-teal-600">●</span>}
            </button>
          </li>
        ))}
      </ul>
      {open && <VocabSheet v={open.v} contexts={open.contexts} lessonKey={open.key} onClose={() => setOpen(undefined)} />}
    </div>
  )
}
