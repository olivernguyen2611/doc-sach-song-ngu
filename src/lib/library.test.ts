import 'fake-indexeddb/auto'
import { strToU8, zipSync } from 'fflate'
import { afterEach, expect, test } from 'vitest'
import { db } from './db'
import { importZip, loadLesson, mergeGlossary, removeImportedBook } from './library'
import type { GlossaryTerm, IndexBook, Lesson } from './types'

afterEach(async () => {
  await db.files.clear()
  await db.meta.clear()
})

function term(...lessons: string[]): GlossaryTerm {
  return { term: 'ear', meaning_vi: 'tai', pos: 'n', ipa: 'ɪə', level: 1, category: 'anatomy', lessons }
}

function archive(files: Record<string, unknown>) {
  const entries = Object.entries(files).map(([path, data]) => [path, strToU8(JSON.stringify(data))])
  return new Uint8Array(zipSync(Object.fromEntries(entries))).buffer
}

function bookZip(id: string, lessonId = 'l1') {
  const title = { title_en: 'Demo', title_vi: 'Ví dụ' }
  const key = `${id}/${lessonId}`
  const lesson: Lesson = {
    schema_version: 1, book_id: id, chapter_id: 'c1', lesson_id: lessonId, ...title,
    specialty: 'ENT', blocks: [], sentences: [], vocab: [],
  }
  const book: IndexBook = {
    id, ...title, chapters: [{ id: 'c1', ...title, lessons: [{ id: lessonId, ...title, file: key + '.json' }] }],
  }
  return archive({
    'books/index.json': { schema_version: 1, books: [book] },
    'books/glossary.json': { schema_version: 1, terms: { ear: term(key) } },
    [`books/${key}.json`]: lesson,
  })
}

test('mergeGlossary ưu tiên nghĩa mới, gộp bài không trùng và giữ nguyên nguồn', () => {
  const original = term('a/l1', 'b/l1')
  const updated = { ...term('b/l1', 'c/l1'), meaning_vi: 'tai (mới)' }
  const merged = mergeGlossary(
    { schema_version: 1, terms: { ear: original } },
    { schema_version: 1, terms: { ear: updated } },
  )
  expect(merged.terms.ear).toEqual({ ...updated, lessons: ['a/l1', 'b/l1', 'c/l1'] })
  expect(original.lessons).toEqual(['a/l1', 'b/l1'])
})

test('importZip lưu bài đọc, mục lục và thuật ngữ', async () => {
  expect(await importZip(bookZip('a'))).toEqual({ books: ['a'], lessons: 1, images: 0, terms: 1 })
  expect(await loadLesson('a/l1.json')).toMatchObject({ book_id: 'a', lesson_id: 'l1' })
  expect(await db.meta.get('imported')).toMatchObject({
    index: { books: [{ id: 'a' }] }, glossary: { terms: { ear: term('a/l1') } },
  })
})

test('zip thiếu index.json bị từ chối và giữ nguyên sách đã nhập', async () => {
  await importZip(bookZip('a'))
  const before = await db.meta.get('imported')
  await expect(importZip(archive({ 'books/a/l2.json': {} }))).rejects.toThrow(/index\.json/)
  expect(await db.meta.get('imported')).toEqual(before)
  expect(await db.files.toCollection().primaryKeys()).toEqual(['a/l1.json'])
})

test('removeImportedBook chỉ xóa tệp và liên kết thuật ngữ của sách đã chọn', async () => {
  await importZip(bookZip('a'))
  await importZip(bookZip('b'))
  await removeImportedBook('a')
  expect(await db.files.toCollection().primaryKeys()).toEqual(['b/l1.json'])
  expect(await db.meta.get('imported')).toMatchObject({
    index: { books: [{ id: 'b' }] }, glossary: { terms: { ear: term('b/l1') } },
  })
  await removeImportedBook('b')
  expect((await db.meta.get('imported'))?.glossary.terms).toEqual({})
})

// Bỏ .fails khi importZip loại bỏ liên kết đến bài đã bị thay thế.
test.fails('nhập lại thay liên kết bài cũ', async () => {
  await importZip(bookZip('a'))
  await importZip(bookZip('a', 'l2'))
  expect((await db.meta.get('imported'))?.glossary.terms.ear.lessons).toEqual(['a/l2'])
})
