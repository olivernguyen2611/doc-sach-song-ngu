// Trạng thái từ khi đọc: mới (chưa đánh dấu) · đang học · đã biết.
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type WordState } from './db'
import { lemmaCandidates } from './dict'

export type WordStatus = 'new' | WordState
export type WordStates = Map<string, WordState>

/** Khoá lưu: chữ thường, nháy cong → thẳng, bỏ sở hữu cách 's. */
export function wordKey(raw: string) {
  return raw.replace(/’/g, "'").replace(/'s$/i, '').toLowerCase()
}

const cand = new Map<string, string[]>()
function candidates(raw: string) {
  let c = cand.get(raw)
  if (!c) {
    const k = wordKey(raw)
    c = [k, ...lemmaCandidates(k).filter((x) => x !== k)]
    cand.set(raw, c)
  }
  return c
}

/** Từ chỉ là chữ cái đơn lẻ, số La Mã… không tô màu. */
export function isCountable(raw: string) {
  return wordKey(raw).replace(/[^a-z]/g, '').length >= 2
}

/** Trạng thái của một từ trong bài: khớp dạng gặp trong bài trước, rồi tới các dạng gốc có thể có. */
export function statusOf(states: WordStates, raw: string): WordStatus {
  for (const k of candidates(raw)) {
    const s = states.get(k)
    if (s) return s
  }
  return 'new'
}

/** Đặt trạng thái cho các khoá ('new' = xoá đánh dấu). */
export async function setWordState(keys: string[], state: WordStatus) {
  const ks = [...new Set(keys.map(wordKey).filter(Boolean))]
  if (state === 'new') await db.words.bulkDelete(ks)
  else await db.words.bulkPut(ks.map((key) => ({ key, state, updatedAt: new Date() })))
}

/** Đánh dấu "đã biết" cho các từ còn mới, không đụng tới từ đang học. */
export async function markRestKnown(raws: string[], states: WordStates) {
  const keys = [...new Set(raws.filter((w) => isCountable(w) && statusOf(states, w) === 'new').map(wordKey))]
  await setWordState(keys, 'known')
  return keys.length
}

/** Toàn bộ trạng thái từ; từ tự thêm vào ôn tập (thẻ "w:…") mặc định là đang học. */
export function useWordStates(): WordStates | undefined {
  return useLiveQuery(async () => {
    const m: WordStates = new Map()
    for (const id of await db.cards.where('vocabId').startsWith('w:').primaryKeys()) m.set(id.slice(2), 'learning')
    for (const w of await db.words.toArray()) m.set(w.key, w.state)
    return m
  }, [])
}

export const WORD_RE = /[A-Za-z][A-Za-z'’]*(?:-[A-Za-z]+)*/g

/** Các từ tiếng Anh trong một chuỗi đã bỏ thẻ. */
export function wordsIn(text: string) {
  return [...text.matchAll(WORD_RE)].map((m) => m[0])
}
