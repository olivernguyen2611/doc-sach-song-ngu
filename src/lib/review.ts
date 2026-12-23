import { parseBackup } from './backup'
import { createEmptyCard, fsrs, generatorParameters, Rating, type Grade } from 'ts-fsrs'
import { db, type ReviewCard } from './db'

export const scheduler = fsrs(generatorParameters({ enable_fuzz: true }))
export { Rating }
export type { Grade }

export async function addCards(vocabIds: string[], lessonKey: string) {
  await db.transaction('rw', db.cards, async () => {
    for (const vocabId of vocabIds) {
      const old = await db.cards.get(vocabId)
      if (old) {
        if (!old.lessons.includes(lessonKey)) await db.cards.update(vocabId, { lessons: [...old.lessons, lessonKey] })
      } else {
        await db.cards.put({ ...createEmptyCard(new Date()), vocabId, addedAt: new Date(), lessons: [lessonKey] })
      }
    }
  })
}

export async function addCustomCard(id: string, word: import('./db').CustomWord, lessonKey: string) {
  const old = await db.cards.get(id)
  if (old) await db.cards.update(id, { custom: word })
  else await db.cards.put({ ...createEmptyCard(new Date()), vocabId: id, addedAt: new Date(), lessons: [lessonKey], custom: word })
}

export async function removeCard(vocabId: string) {
  await db.cards.delete(vocabId)
}

export async function gradeCard(card: ReviewCard, grade: Grade) {
  const { card: next } = scheduler.next(card, new Date(), grade)
  await db.cards.put({ ...card, ...next })
}

export function previewIntervals(card: ReviewCard): Record<number, string> {
  const now = new Date()
  const p = scheduler.repeat(card, now)
  const out: Record<number, string> = {}
  for (const g of [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy]) {
    out[g] = humanize(p[g as Grade].card.due.getTime() - now.getTime())
  }
  return out
}

function humanize(ms: number): string {
  const m = Math.round(ms / 60000)
  if (m < 60) return `${Math.max(1, m)} phút`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} giờ`
  const d = Math.round(h / 24)
  if (d < 31) return `${d} ngày`
  const mo = Math.round(d / 30)
  if (mo < 12) return `${mo} tháng`
  return `${(d / 365).toFixed(1)} năm`
}

/** Sao lưu / khôi phục tiến độ ôn tập (để chuyển giữa các máy). */
export async function exportProgress(): Promise<string> {
  const cards = await db.cards.toArray()
  const progress = await db.progress.toArray()
  const words = await db.words.toArray()
  return JSON.stringify({ app: 'doc-sach-song-ngu', version: 1, exported_at: new Date().toISOString(), cards, progress, words })
}

export async function importProgress(text: string): Promise<number> {
  const { cards, progress, words } = parseBackup(text)
  return db.transaction('rw', db.cards, db.progress, db.words, async () => {
    const stored = await db.cards.bulkGet(cards.map(c => c.vocabId))
    const merged = cards.map((card, i) => {
      const local = stored[i]
      if (!local) return card
      const newer = (card.last_review?.getTime() ?? -Infinity) > (local.last_review?.getTime() ?? -Infinity)
      return {
        ...(newer ? card : local),
        lessons: [...new Set([...local.lessons, ...card.lessons])],
      }
    })
    const positions = await db.progress.bulkGet(progress.map(p => p.key))
    await db.cards.bulkPut(merged)
    await db.progress.bulkPut(progress.filter((p, i) => {
      const local = positions[i]
      return !local || p.readAt > local.readAt
    }))
    // Trạng thái từ: giữ bản đánh dấu mới hơn.
    const marks = await db.words.bulkGet(words.map(w => w.key))
    await db.words.bulkPut(words.filter((w, i) => {
      const local = marks[i]
      return !local || w.updatedAt > local.updatedAt
    }))
    return cards.length
  })
}
