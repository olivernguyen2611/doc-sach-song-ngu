import type { CustomWord, ReadProgress, ReviewCard, WordMark } from './db'

function check(valid: unknown): asserts valid {
  if (!valid) throw new Error('File sao lưu không đúng định dạng hoặc có dữ liệu bị hỏng.')
}

function record(value: unknown): asserts value is Record<string, unknown> {
  check(value && typeof value === 'object' && !Array.isArray(value))
}

function date(value: unknown) {
  check(typeof value === 'string')
  const parsed = new Date(value)
  check(Number.isFinite(parsed.getTime()) && parsed.toISOString() === value)
  return parsed
}

function identifier(value: unknown): asserts value is string {
  check(typeof value === 'string' && value.trim().length > 0)
}

function validateWord(word: unknown): asserts word is CustomWord {
  record(word)
  identifier(word.term)
  check([word.ipa, word.pos, word.meaning_vi].every(v => typeof v === 'string'))
  const context = word.context
  if (context !== undefined) {
    record(context)
    check([context.en, context.vi, context.surface].every(v => typeof v === 'string'))
    check(context.where === undefined || typeof context.where === 'string')
  }
}

function parseCard(card: unknown): ReviewCard {
  record(card)
  identifier(card.vocabId)
  // Một số thẻ cũ được thêm ngoài bài đọc nên có mã bài rỗng.
  check(Array.isArray(card.lessons) && card.lessons.every(v => typeof v === 'string'))
  if (card.custom !== undefined || card.vocabId.startsWith('w:')) validateWord(card.custom)
  for (const field of ['elapsed_days', 'scheduled_days', 'reps', 'lapses', 'learning_steps', 'state']) {
    const n = card[field]
    check(typeof n === 'number' && Number.isSafeInteger(n) && n >= 0)
  }
  check(typeof card.state === 'number' && card.state <= 3)
  for (const field of ['stability', 'difficulty']) {
    const n = card[field]
    check(typeof n === 'number' && Number.isFinite(n) && n >= 0)
  }
  check(Number(card.difficulty) <= 10 && Number(card.lapses) <= Number(card.reps))
  check((card.state === 0) === (card.reps === 0))
  check((card.reps === 0) === (card.last_review === undefined))
  return {
    ...card,
    due: date(card.due),
    addedAt: date(card.addedAt),
    last_review: card.last_review === undefined ? undefined : date(card.last_review),
  } as ReviewCard
}

function parsePosition(position: unknown): ReadProgress {
  record(position)
  identifier(position.key)
  identifier(position.blockId)
  return { key: position.key, blockId: position.blockId, readAt: date(position.readAt) }
}

function parseWordMark(mark: unknown): WordMark {
  record(mark)
  identifier(mark.key)
  check(mark.state === 'learning' || mark.state === 'known')
  return { key: mark.key, state: mark.state, updatedAt: date(mark.updatedAt) }
}

export function parseBackup(text: string) {
  let data: unknown
  try { data = JSON.parse(text) } catch { throw new Error('Không đọc được JSON trong file sao lưu.') }
  record(data)
  check(data.app === 'doc-sach-song-ngu' && data.version === 1)
  if (data.exported_at !== undefined) date(data.exported_at)
  check(Array.isArray(data.cards))
  const positions = data.progress === undefined ? [] : data.progress
  check(Array.isArray(positions))
  const cards = data.cards.map(parseCard)
  const progress = positions.map(parsePosition)
  // Trạng thái từ (C2) có từ bản sao lưu sau 22/12/2026; file cũ không có mục này.
  const marks = data.words === undefined ? [] : data.words
  check(Array.isArray(marks))
  const words = marks.map(parseWordMark)
  check(new Set(words.map(w => w.key)).size === words.length)
  check(new Set(cards.map(c => c.vocabId)).size === cards.length)
  check(new Set(progress.map(p => p.key)).size === progress.length)
  return { cards, progress, words }
}
