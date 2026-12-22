import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { db } from '../lib/db'
import { lookup, POS_VI, type DictEntry } from '../lib/dict'
import { addCustomCard, removeCard } from '../lib/review'
import type { Sentence } from '../lib/types'
import { RichText } from './RichText'
import { speak } from './VocabSheet'
import { setWordState, statusOf, type WordStates, type WordStatus } from '../lib/words'

interface Props {
  word: string
  states?: WordStates
  sentence: Sentence
  lessonKey: string
  where?: string
  /** Chế độ EN: nút hiện/ẩn bản dịch câu ngay trong bài. */
  revealed?: boolean
  onToggleReveal?: () => void
  onClose: () => void
}

/** (Đặt key theo từ + câu để mở từ khác thì trạng thái làm mới.)
 * Bảng tra một từ bất kỳ khi đọc: nghĩa từ điển + bản dịch cả câu + thêm vào ôn tập. */
export function WordSheet({ word, states, sentence, lessonKey, where, revealed, onToggleReveal, onClose }: Props) {
  const [entries, setEntries] = useState<DictEntry[] | null>(null)
  const [pick, setPick] = useState(0)
  useEffect(() => {
    let alive = true
    void lookup(word).then((e) => {
      if (!alive) return
      setEntries(e)
      // Chọn sẵn nghĩa có cụm chữ xuất hiện trong câu dịch (vd "hợp nhất" cho "fuse").
      const vi = sentence.vi.replace(/<[^>]+>/g, '').toLowerCase()
      const all = e.flatMap((x) => x.senses)
      let best = 0, bestScore = 0
      all.forEach((s, i) => {
        const score = Math.max(0, ...s.def.toLowerCase().split(/[;,()]/).map((p) => p.trim())
          .filter((p) => p.length >= 3 && vi.includes(p)).map((p) => p.length))
        if (score > bestScore) { best = i; bestScore = score }
      })
      setPick(best)
    })
    return () => { alive = false }
  }, [word, sentence.vi])

  const main = entries?.[0]
  const head = entries?.length ? entries.map((e) => e.word).join('-') : word.toLowerCase()
  const cardId = `w:${head}`
  const card = useLiveQuery(() => db.cards.get(cardId), [cardId])
  const senses = entries?.flatMap((e) => e.senses.map((s) => ({ ...s, word: e.word }))) ?? []
  const chosen = senses[pick]

  const status: WordStatus = states ? statusOf(states, word) : 'new'
  const keys = [...new Set([word, head])]

  function add() {
    void setWordState(keys, 'learning')
    void addCustomCard(cardId, {
      term: head,
      ipa: entries?.map((e) => e.ipa).filter(Boolean).join(' ') ?? '',
      pos: chosen?.pos ?? '',
      meaning_vi: chosen?.def ?? '',
      context: { en: sentence.en, vi: sentence.vi, surface: word, where },
    }, lessonKey)
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/30 sm:items-center" onClick={onClose}>
      <div className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl sm:rounded-2xl dark:bg-stone-900"
        onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-stone-300 sm:hidden" />
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-2xl font-bold break-words">{word}</div>
            <div className="mt-0.5 text-stone-500 dark:text-stone-400">
              {main && head !== word.toLowerCase() && <>từ gốc <b>{head}</b> · </>}
              {entries?.map((e) => e.ipa).filter(Boolean).join(' ')}
            </div>
          </div>
          <button className="btn-icon" aria-label="Phát âm" onClick={() => speak(word)}>🔊</button>
        </div>

        <div className="mt-3">
          {entries === null && <div className="text-stone-500">Đang tra…</div>}
          {entries?.length === 0 && <div className="text-stone-500">Không có trong từ điển. Có thể là tên riêng hoặc thuật ngữ hiếm; xem bản dịch câu bên dưới.</div>}
          {senses.length > 0 && (
            <ol className="space-y-1">
              {senses.map((s, i) => (
                <li key={i}>
                  <button onClick={() => setPick(i)}
                    className={`w-full rounded-lg px-2 py-1.5 text-left ${pick === i ? 'bg-teal-50 ring-1 ring-teal-600 dark:bg-teal-950/50' : ''}`}>
                    {s.pos && <span className="mr-1.5 text-xs text-stone-500 italic">{POS_VI[s.pos] ?? s.pos}</span>}
                    {entries!.length > 1 && <b className="mr-1">{s.word}:</b>}
                    {s.def}
                  </button>
                </li>
              ))}
            </ol>
          )}
          {senses.length > 1 && <div className="mt-1 text-xs text-stone-500">Chạm vào nghĩa hợp với câu để lưu nghĩa đó.</div>}
        </div>

        <div className="mt-4 rounded-lg bg-stone-100 p-2 text-[0.95em] dark:bg-stone-800">
          <div className="text-xs font-semibold tracking-wide text-stone-500 uppercase">Câu chứa từ</div>
          <div className="mt-1"><RichText html={sentence.en} terms={[{ surface: word, id: '_w' }]} active="_w" /></div>
          <div className="vi-line mt-1"><RichText html={sentence.vi} variant="vi" /></div>
        </div>

        <div className="mt-4">
          <div className="text-xs font-semibold tracking-wide text-stone-500 uppercase">Mức độ</div>
          <div className="mt-1 grid grid-cols-3 gap-1 rounded-xl bg-stone-100 p-1 dark:bg-stone-800" role="radiogroup" aria-label="Mức độ thuộc từ">
            {([['new', 'Mới', 'w-new'], ['learning', 'Đang học', 'w-learning'], ['known', 'Đã biết', '']] as const).map(([st, label, cls]) => (
              <button key={st} role="radio" aria-checked={status === st} onClick={() => void setWordState(keys, st)}
                className={`min-h-11 rounded-lg text-sm ${status === st ? `bg-white font-semibold shadow-sm ring-1 ring-teal-600 dark:bg-stone-900 ${cls}` : ''}`}>
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {card
            ? <button className="btn flex-1" onClick={() => removeCard(cardId)}>✓ Đã có trong ôn tập · Bỏ</button>
            : <button className="btn-primary flex-1" onClick={add}>+ Thêm vào ôn tập</button>}
          {onToggleReveal && <button className="btn" onClick={onToggleReveal}>{revealed ? 'Ẩn dịch câu' : 'Ghim dịch câu'}</button>}
          <button className="btn" onClick={onClose}>Đóng</button>
        </div>
      </div>
    </div>
  )
}
