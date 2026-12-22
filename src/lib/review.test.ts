import 'fake-indexeddb/auto'
import { afterEach, expect, test, vi } from 'vitest'
import { db } from './db'
import { addCards, addCustomCard, exportProgress, gradeCard, importProgress, Rating } from './review'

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

const earlier = new Date('2026-01-01T10:00:00Z')
const later = new Date('2026-01-02T10:00:00Z')

test.each([
  ['máy mới hơn', later, earlier, false],
  ['file mới hơn', earlier, later, true],
  ['cùng thời điểm', later, later, false],
  ['máy chưa ôn', undefined, earlier, true],
  ['file chưa ôn', later, undefined, false],
] as const)('khôi phục khi %s, gộp bài và giữ lịch ôn mới nhất', async (_, localTime, fileTime, useFile) => {
  await addCards(['ear'], 'a/l1')
  const fresh = await getCard()
  await gradeCard(fresh, Rating.Good)
  const reviewed = await getCard()
  const local = localTime ? { ...reviewed, last_review: localTime } : fresh
  const incoming = {
    ...(fileTime ? { ...reviewed, last_review: fileTime } : fresh),
    due: new Date('2026-02-01T10:00:00Z'), lessons: ['a/l1', 'b/l2'],
  }
  await db.cards.put(local)
  const file = JSON.stringify({ app: 'doc-sach-song-ngu', version: 1, cards: [incoming] })
  await importProgress(file)
  await importProgress(file)
  expect(await getCard()).toEqual({ ...(useFile ? incoming : local), lessons: ['a/l1', 'b/l2'] })
})

test('so sánh vị trí đọc riêng cho từng bài và giữ bài chỉ có trên máy', async () => {
  const local = { key: 'a/l1', blockId: 'p1', readAt: later }
  const other = { ...local, key: 'a/l2', readAt: earlier }
  const untouched = { ...local, key: 'b/l1' }
  await db.progress.bulkPut([local, other, untouched])
  const updated = { ...other, blockId: 'p3', readAt: later }
  await importProgress(JSON.stringify({
    app: 'doc-sach-song-ngu', version: 1, cards: [],
    progress: [{ ...local, readAt: earlier, blockId: 'p2' }, updated],
  }))
  expect(await db.progress.toArray()).toEqual([local, updated, untouched])
})

test.each([
  { due: '2026-02-30T00:00:00.000Z' }, { addedAt: null }, { lessons: [1] },
  { state: 6 }, { reps: -1 }, { difficulty: '5' }, { custom: {} },
])('thẻ cuối bị hỏng không được ghi một phần dữ liệu %j', async damage => {
  await addCards(['ear'], 'a/l1')
  const card = await getCard()
  const cards = [{ ...card, vocabId: 'nose' }, { ...card, ...damage }]
  await expect(importProgress(JSON.stringify({ app: 'doc-sach-song-ngu', version: 1, cards }))).rejects.toThrow()
  expect(await db.cards.toArray()).toEqual([card])
})

test('vị trí đọc hỏng không làm thay đổi thẻ hoặc vị trí đã lưu', async () => {
  await addCards(['ear'], 'a/l1')
  const card = await getCard()
  const position = { key: 'a/l1', blockId: 'p1', readAt: earlier }
  await db.progress.put(position)
  const file = JSON.stringify({
    app: 'doc-sach-song-ngu', version: 1, cards: [{ ...card, vocabId: 'nose' }],
    progress: [{ ...position, readAt: later }, { ...position, key: 'a/l2', readAt: 'sai' }],
  })
  await expect(importProgress(file)).rejects.toThrow()
  expect(await db.cards.toArray()).toEqual([card])
  expect(await db.progress.toArray()).toEqual([position])
})

test('hoàn tác ghi thẻ nếu ghi vị trí đọc thất bại', async () => {
  await addCards(['ear'], 'a/l1')
  await db.progress.put({ key: 'a/l1', blockId: 'p1', readAt: earlier })
  const backup = await exportProgress()
  await clearProgress()
  const write = vi.spyOn(db.progress, 'bulkPut').mockImplementationOnce(() => { throw new Error('Hết chỗ') })
  try {
    await expect(importProgress(backup)).rejects.toThrow('Hết chỗ')
    expect(await db.cards.count()).toBe(0)
  } finally {
    write.mockRestore()
  }
})

test('giữ từ tự thêm và ngữ cảnh trong bản sao lưu phiên bản 1', async () => {
  const word = {
    term: 'ear', ipa: '', pos: '', meaning_vi: 'tai',
    context: { en: 'Ear', vi: 'Tai', surface: 'Ear' },
  }
  await addCustomCard('w:ear', word, 'a/l1')
  const backup = await exportProgress()
  await clearProgress()
  await importProgress(backup)
  expect((await db.cards.get('w:ear'))?.custom).toEqual(word)
})
