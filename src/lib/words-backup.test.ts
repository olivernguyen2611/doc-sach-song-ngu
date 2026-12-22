import 'fake-indexeddb/auto'
import { afterEach, expect, test } from 'vitest'
import { db } from './db'
import { exportProgress, importProgress } from './review'

afterEach(async () => { await db.cards.clear(); await db.progress.clear(); await db.words.clear() })

test('sao lưu và khôi phục trạng thái từ, giữ bản mới hơn', async () => {
  await db.words.bulkPut([
    { key: 'artery', state: 'known', updatedAt: new Date('2026-12-20T00:00:00.000Z') },
    { key: 'cochlea', state: 'learning', updatedAt: new Date('2026-12-20T00:00:00.000Z') },
  ])
  const backup = await exportProgress()
  await db.words.clear()
  // Trên máy có bản đánh dấu mới hơn cho "cochlea" thì giữ nguyên.
  await db.words.put({ key: 'cochlea', state: 'known', updatedAt: new Date('2026-12-21T00:00:00.000Z') })
  await importProgress(backup)
  expect((await db.words.get('artery'))?.state).toBe('known')
  expect((await db.words.get('cochlea'))?.state).toBe('known')
})

test('file sao lưu cũ không có trạng thái từ vẫn khôi phục được', async () => {
  await importProgress(JSON.stringify({ app: 'doc-sach-song-ngu', version: 1, cards: [], progress: [] }))
  expect(await db.words.count()).toBe(0)
})

test('từ chối trạng thái từ sai', async () => {
  const bad = JSON.stringify({ app: 'doc-sach-song-ngu', version: 1, cards: [], words: [{ key: 'ear', state: 'x', updatedAt: '2026-12-20T00:00:00.000Z' }] })
  await expect(importProgress(bad)).rejects.toThrow()
})
