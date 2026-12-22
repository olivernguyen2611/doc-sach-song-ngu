import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db'
import { addCards, removeCard } from '../lib/review'
import { CATEGORY_VI, type Category, type Morpheme } from '../lib/types'
import { RichText } from './RichText'

export interface VocabInfo {
  id: string; term: string; pos: string; ipa: string; ipa_uncertain?: boolean
  meaning_vi: string; definition_vi?: string; abbreviation?: string
  morphology?: Morpheme[]; category?: Category; level?: 1 | 2 | 3
}
export interface Context { en: string; vi: string; surface: string; vi_surface?: string; where?: string }

export function speak(text: string) {
  if (!('speechSynthesis' in window)) return
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'en-US'
  u.rate = 0.9
  const v = speechSynthesis.getVoices().find((x) => x.lang === 'en-US')
  if (v) u.voice = v
  speechSynthesis.speak(u)
}

const LEVEL = ['', 'Cơ bản', 'Trung bình', 'Chuyên sâu']
const MORPH = { prefix: 'tiền tố', root: 'gốc', suffix: 'hậu tố' }

export function VocabDetail({ v, contexts }: { v: VocabInfo; contexts: Context[] }) {
  return (
    <div>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-2xl font-bold break-words">{v.term}</div>
          <div className="mt-0.5 text-stone-500 dark:text-stone-400">
            {v.ipa}{v.ipa_uncertain && ' (?)'} · <i>{v.pos}</i>
            {v.abbreviation && <> · <b>{v.abbreviation}</b></>}
          </div>
        </div>
        <button className="btn-icon" aria-label="Phát âm" onClick={() => speak(v.term)}>🔊</button>
      </div>
      <div className="mt-3 text-lg font-semibold text-teal-800 dark:text-teal-300">{v.meaning_vi}</div>
      {v.definition_vi && <p className="mt-1 text-stone-700 dark:text-stone-300">{v.definition_vi}</p>}
      <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
        {v.category ? <span className="chip">{CATEGORY_VI[v.category] ?? v.category}</span> : <span className="chip">Từ tự thêm</span>}
        {v.level ? <span className="chip">{LEVEL[v.level]}</span> : null}
      </div>
      {v.morphology?.length ? (
        <div className="mt-3">
          <div className="text-xs font-semibold tracking-wide text-stone-500 uppercase">Cấu tạo từ</div>
          <div className="mt-1 flex flex-wrap gap-2">
            {v.morphology.map((m, i) => (
              <div key={i} className="rounded-lg border border-stone-200 px-2 py-1 dark:border-stone-700">
                <b>{m.part}</b> <span className="text-xs text-stone-500">{MORPH[m.type]}</span>
                <div className="text-sm">{m.meaning_vi}</div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
      {contexts.length > 0 && (
        <div className="mt-4">
          <div className="text-xs font-semibold tracking-wide text-stone-500 uppercase">Ngữ cảnh</div>
          <ul className="mt-1 space-y-2">
            {contexts.map((c, i) => (
              <li key={i} className="rounded-lg bg-stone-100 p-2 text-[0.95em] dark:bg-stone-800">
                <div><RichText html={c.en} terms={[{ surface: c.surface, id: v.id }]} active={v.id} /></div>
                <div className="vi-line mt-1"><RichText html={c.vi} variant="vi" terms={c.vi_surface ? [{ surface: c.vi_surface, id: v.id }] : []} active={v.id} /></div>
                {c.where && <div className="mt-1 text-xs text-stone-500">{c.where}</div>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export function VocabSheet({ v, contexts, lessonKey, onClose }: { v: VocabInfo; contexts: Context[]; lessonKey?: string; onClose: () => void }) {
  const inReview = useLiveQuery(() => db.cards.get(v.id), [v.id])
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/30 sm:items-center" onClick={onClose}>
      <div
        className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl sm:rounded-2xl dark:bg-stone-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-stone-300 sm:hidden" />
        <VocabDetail v={v} contexts={contexts} />
        <div className="mt-4 flex gap-2">
          {inReview
            ? <button className="btn flex-1" onClick={() => removeCard(v.id)}>✓ Đã có trong ôn tập · Bỏ</button>
            : <button className="btn-primary flex-1" onClick={() => addCards([v.id], lessonKey ?? '')}>+ Thêm vào ôn tập</button>}
          <button className="btn" onClick={onClose}>Đóng</button>
        </div>
      </div>
    </div>
  )
}
