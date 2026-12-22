import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { RichText } from '../components/RichText'
import { speak, VocabDetail, type Context, type VocabInfo } from '../components/VocabSheet'
import { gatherContexts } from '../lib/contexts'
import { db, type ReviewCard } from '../lib/db'
import { loadGlossary } from '../lib/library'
import { gradeCard, previewIntervals, Rating, type Grade } from '../lib/review'
import type { Glossary } from '../lib/types'

const BUTTONS: { g: Grade; label: string; cls: string }[] = [
  { g: Rating.Again, label: 'Quên', cls: 'bg-red-600' },
  { g: Rating.Hard, label: 'Khó', cls: 'bg-amber-600' },
  { g: Rating.Good, label: 'Nhớ', cls: 'bg-teal-600' },
  { g: Rating.Easy, label: 'Dễ', cls: 'bg-sky-600' },
]

export function ReviewPage() {
  const [g, setG] = useState<Glossary>()
  const [now, setNow] = useState(() => new Date())
  const [flipped, setFlipped] = useState(false)
  const [reverse, setReverse] = useState(() => localStorage.getItem('dssn-reverse') === '1')
  const [info, setInfo] = useState<{ v: VocabInfo; contexts: Context[] }>()
  const meta = useLiveQuery(() => db.meta.get('imported'))
  useEffect(() => { void loadGlossary().then(setG) }, [meta])

  const due = useLiveQuery(() => db.cards.where('due').belowOrEqual(now).sortBy('due'), [now])
  const total = useLiveQuery(() => db.cards.count())
  const card: ReviewCard | undefined = due?.find((c) => c.custom || g?.terms[c.vocabId]) ?? due?.[0]

  useEffect(() => {
    setFlipped(false); setInfo(undefined)
    if (!card || !g) return
    if (card.custom) {
      const c = card.custom
      setInfo({ v: { id: card.vocabId, term: c.term, pos: c.pos, ipa: c.ipa, meaning_vi: c.meaning_vi || '(chưa có nghĩa – xem câu)' },
        contexts: c.context ? [c.context] : [] })
      return
    }
    const t = g.terms[card.vocabId]
    if (!t) return
    const base: VocabInfo = { id: card.vocabId, ...t }
    void gatherContexts(card.vocabId, [...new Set([...card.lessons, ...t.lessons])].filter(Boolean), 3)
      .then(({ contexts, full }) => setInfo({ v: { ...base, ...(full ?? {}), id: card.vocabId }, contexts }))
  }, [card?.vocabId, g]) // eslint-disable-line react-hooks/exhaustive-deps

  // Hết thẻ đến hạn thì mỗi phút kiểm tra lại (thẻ học lại có hạn tính theo phút).
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60000); return () => clearInterval(t) }, [])

  if (!g || !due) return <div className="p-4 text-stone-500">Đang tải…</div>
  if (!total) return (
    <div className="mx-auto max-w-xl p-4">
      <h1 className="text-2xl font-bold">Ôn tập</h1>
      <p className="mt-3 text-stone-600 dark:text-stone-400">Chưa có thẻ nào. Khi đọc bài, chạm vào từ tô màu rồi bấm “Thêm vào ôn tập”, hoặc thêm cả bài một lần.</p>
      <Link className="btn mt-3 inline-block" to="/">Đến thư viện</Link>
    </div>
  )
  if (!card) return (
    <div className="mx-auto max-w-xl p-4 text-center">
      <div className="mt-10 text-5xl">🎉</div>
      <h1 className="mt-3 text-xl font-bold">Hết thẻ đến hạn</h1>
      <p className="text-stone-500">Đang ôn {total} từ. Quay lại sau nhé.</p>
    </div>
  )

  const t = card.custom ? { term: card.custom.term, meaning_vi: card.custom.meaning_vi || '(xem câu)' } : g.terms[card.vocabId]
  const ctx = info?.contexts[0]
  const iv = previewIntervals(card)
  const toggleReverse = () => { localStorage.setItem('dssn-reverse', reverse ? '0' : '1'); setReverse(!reverse) }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-xl flex-col p-4">
      <div className="flex items-center justify-between text-sm text-stone-500">
        <span>Còn {due.length} thẻ đến hạn</span>
        <button className="chip-btn" onClick={toggleReverse}>{reverse ? 'Việt → Anh' : 'Anh → Việt'}</button>
      </div>
      <div className="card mt-3 flex-1" onClick={() => setFlipped(true)}>
        {!t ? <div>Thuật ngữ “{card.vocabId}” không còn trong thư viện.</div> : !flipped ? (
          <div className="flex h-full flex-col items-center justify-center py-8 text-center">
            {reverse ? (
              <>
                <div className="text-2xl font-bold text-teal-800 dark:text-teal-300">{t.meaning_vi}</div>
                {ctx?.vi_surface && <div className="vi-line mt-4 text-left"><RichText html={ctx.vi} variant="vi" terms={[{ surface: ctx.vi_surface, id: card.vocabId }]} active={card.vocabId} /></div>}
              </>
            ) : (
              <>
                <div className="text-3xl font-bold">{t.term}</div>
                <button className="btn-icon mt-2" onClick={(e) => { e.stopPropagation(); speak(t.term) }} aria-label="Phát âm">🔊</button>
                {ctx && <div className="mt-4 text-left"><RichText html={ctx.en} terms={[{ surface: ctx.surface, id: card.vocabId }]} active={card.vocabId} /></div>}
              </>
            )}
            <div className="mt-6 text-sm text-stone-400">Chạm để lật thẻ</div>
          </div>
        ) : (
          info ? <VocabDetail v={info.v} contexts={info.contexts} /> : <div className="text-stone-500">Đang tải…</div>
        )}
      </div>
      <div className="sticky bottom-16 mt-3 grid grid-cols-4 gap-2">
        {flipped ? BUTTONS.map((b) => (
          <button key={b.g} className={`min-h-14 rounded-xl text-white ${b.cls}`}
            onClick={async () => { await gradeCard(card, b.g); setNow(new Date()) }}>
            <div className="font-semibold">{b.label}</div>
            <div className="text-xs opacity-80">{iv[b.g]}</div>
          </button>
        )) : <button className="btn-primary col-span-4 min-h-14" onClick={() => setFlipped(true)}>Xem đáp án</button>}
      </div>
    </div>
  )
}
