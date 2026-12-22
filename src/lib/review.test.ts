import 'fake-indexeddb/auto'
import { afterEach, expect, test } from 'vitest'
import { db } from './db'
import { addCards, exportProgress, gradeCard, importProgress, Rating } from './review'

async function clearProgress() {
  await db.cards.clear()
  await db.progress.clear()
}

afterEach(clearProgress)

async function getCard() {
  const card = await db.cards.get('ear')
  if (!card) throw new Error('Thiếu thẻ ear')
  return card
}

test('addCards gộp ngữ cảnh, không tạo thẻ trùng và giữ lịch ôn', async () => {
  await addCards(['ear', 'nose'], 'a/l1')
  await gradeCard(await getCard(), Rating.Good)
  const before = await getCard()
  await addCards(['ear'], 'a/l1')
  await addCards(['ear', 'ear'], 'b/l2')
  expect(await db.cards.count()).toBe(2)
  expect(await getCard()).toEqual({ ...before, lessons: ['a/l1', 'b/l2'] })
  expect((await db.cards.get('nose'))?.lessons).toEqual(['a/l1'])
})

test('gradeCard lưu lượt ôn và hạn tiếp theo, giữ thông tin thẻ', async () => {
  await addCards(['ear'], 'a/l1')
  const card = await getCard()
  await gradeCard(card, Rating.Good)
  const next = await getCard()
  expect(next).toMatchObject({
    vocabId: 'ear', addedAt: card.addedAt, lessons: ['a/l1'],
    reps: card.reps + 1, last_review: expect.any(Date),
  })
  expect(next.due.getTime()).toBeGreaterThan(next.last_review!.getTime())
})

test('sao lưu phiên bản 1 khôi phục thẻ mới, thẻ đã ôn và vị trí đọc với đúng kiểu ngày', async () => {
  await addCards(['ear', 'nose'], 'a/l1')
  await gradeCard(await getCard(), Rating.Easy)
  const cards = await db.cards.toArray()
  const position = { key: 'a/l1', blockId: 'p2', readAt: new Date('2026-01-01T12:00:00Z') }
  await db.progress.put(position)
  const backup = await exportProgress()
  expect(JSON.parse(backup)).toMatchObject({
    app: 'doc-sach-song-ngu', version: 1, exported_at: expect.any(String),
    cards: JSON.parse(JSON.stringify(cards)), progress: [{ ...position, readAt: position.readAt.toISOString() }],
  })
  await clearProgress()
  expect(await importProgress(backup)).toBe(2)
  expect(await db.cards.toArray()).toEqual(cards)
  expect(await db.progress.toArray()).toEqual([position])
})

test.each([
  ['JSON bị cắt', '{"app":'],
  ['sai ứng dụng', '{"app":"other","cards":[]}'],
  ['cards sai kiểu', '{"app":"doc-sach-song-ngu","cards":{}}'],
])('importProgress từ chối %s và giữ dữ liệu hiện có', async (_, text) => {
  await addCards(['ear'], 'a/l1')
  const cards = await db.cards.toArray()
  await expect(importProgress(text)).rejects.toThrow()
  expect(await db.cards.toArray()).toEqual(cards)
})
