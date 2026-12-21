import { unzipSync } from 'fflate'
import { db } from './db'
import type { BooksIndex, Glossary, IndexBook, Lesson } from './types'

const BUNDLED_ROOT = `${import.meta.env.BASE_URL}books/`
const EMPTY_INDEX: BooksIndex = { schema_version: 1, books: [] }
const EMPTY_GLOSSARY: Glossary = { schema_version: 1, terms: {} }

export type BookOrigin = 'bundled' | 'imported'
export interface LibraryBook extends IndexBook { origin: BookOrigin }

async function fetchJson<T>(url: string, fallback: T): Promise<T> {
  try {
    const r = await fetch(url, { cache: 'no-cache' })
    if (!r.ok) return fallback
    return (await r.json()) as T
  } catch {
    return fallback
  }
}

async function importedMeta() {
  const m = await db.meta.get('imported')
  return { index: m?.index ?? EMPTY_INDEX, glossary: m?.glossary ?? EMPTY_GLOSSARY }
}

/** Mục lục gộp: sách đóng gói sẵn trong app + sách đã nhập trên máy. Sách nhập đè sách cùng id. */
export async function loadLibrary(): Promise<LibraryBook[]> {
  const [bundled, imp] = await Promise.all([
    fetchJson<BooksIndex>(`${BUNDLED_ROOT}index.json`, EMPTY_INDEX),
    importedMeta(),
  ])
  const map = new Map<string, LibraryBook>()
  for (const b of bundled.books) map.set(b.id, { ...b, origin: 'bundled' })
  for (const b of imp.index.books) map.set(b.id, { ...b, origin: 'imported' })
  return [...map.values()]
}

export async function loadGlossary(): Promise<Glossary> {
  const [bundled, imp] = await Promise.all([
    fetchJson<Glossary>(`${BUNDLED_ROOT}glossary.json`, EMPTY_GLOSSARY),
    importedMeta(),
  ])
  return mergeGlossary(bundled, imp.glossary)
}

export function mergeGlossary(a: Glossary, b: Glossary): Glossary {
  const terms = { ...a.terms }
  for (const [id, t] of Object.entries(b.terms)) {
    const old = terms[id]
    terms[id] = old ? { ...t, lessons: [...new Set([...old.lessons, ...t.lessons])] } : t
  }
  return { schema_version: 1, terms }
}

/** file: đường dẫn tính từ books/, vd "demo-ent/ch01-l01.json". */
export async function loadLesson(file: string): Promise<Lesson> {
  const stored = await db.files.get(file)
  if (stored) return JSON.parse(await stored.blob.text()) as Lesson
  const r = await fetch(`${BUNDLED_ROOT}${file}`)
  if (!r.ok) throw new Error(`Không tải được bài ${file} (${r.status})`)
  return (await r.json()) as Lesson
}

const urlCache = new Map<string, string>()

/** Đường dẫn hình: image trong JSON tính từ thư mục sách. */
export async function imageUrl(bookId: string, image: string): Promise<string> {
  const path = `${bookId}/${image}`
  const cached = urlCache.get(path)
  if (cached) return cached
  const stored = await db.files.get(path)
  const url = stored ? URL.createObjectURL(stored.blob) : `${BUNDLED_ROOT}${path}`
  urlCache.set(path, url)
  return url
}

const MIME: Record<string, string> = {
  json: 'application/json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg',
  jpeg: 'image/jpeg', svg: 'image/svg+xml', gif: 'image/gif',
}

export interface ImportResult { books: string[]; lessons: number; images: number; terms: number }

/**
 * Nhập sách từ file zip chứa thư mục books/ (index.json, glossary.json, <book_id>/...).
 * Mọi thứ chỉ lưu trong trình duyệt của máy này, không gửi đi đâu.
 */
export async function importZip(data: ArrayBuffer): Promise<ImportResult> {
  const entries = unzipSync(new Uint8Array(data))
  const names = Object.keys(entries).filter((n) => !n.endsWith('/') && !n.includes('__MACOSX'))
  const indexName = names
    .filter((n) => n === 'index.json' || n.endsWith('/index.json'))
    .sort((a, b) => a.length - b.length)[0]
  if (!indexName) throw new Error('Trong zip không có index.json (cần thư mục books/ như tài liệu bàn giao).')
  const root = indexName.slice(0, -'index.json'.length)
  const dec = new TextDecoder()
  const readJson = <T,>(n: string): T => JSON.parse(dec.decode(entries[n])) as T

  const index = readJson<BooksIndex>(indexName)
  const glossary = names.includes(`${root}glossary.json`)
    ? readJson<Glossary>(`${root}glossary.json`)
    : EMPTY_GLOSSARY
  const bookIds = new Set(index.books.map((b) => b.id))

  let lessons = 0
  let images = 0
  const files: { path: string; bookId: string; blob: Blob }[] = []
  for (const n of names) {
    if (!n.startsWith(root)) continue
    const rel = n.slice(root.length)
    const bookId = rel.split('/')[0]
    if (!bookIds.has(bookId) || !rel.includes('/')) continue
    const ext = rel.split('.').pop()?.toLowerCase() ?? ''
    if (ext === 'json') lessons++
    else images++
    files.push({ path: rel, bookId, blob: new Blob([entries[n] as BlobPart], { type: MIME[ext] ?? '' }) })
  }

  const prev = await importedMeta()
  const mergedIndex: BooksIndex = {
    schema_version: 1,
    books: [...prev.index.books.filter((b) => !bookIds.has(b.id)), ...index.books],
  }
  await db.transaction('rw', db.files, db.meta, async () => {
    await db.files.where('bookId').anyOf([...bookIds]).delete()
    await db.files.bulkPut(files)
    await db.meta.put({ key: 'imported', index: mergedIndex, glossary: mergeGlossary(prev.glossary, glossary) })
  })
  urlCache.clear()
  return { books: [...bookIds], lessons, images, terms: Object.keys(glossary.terms).length }
}

export async function removeImportedBook(bookId: string) {
  const prev = await importedMeta()
  const prefix = `${bookId}/`
  const terms: Glossary['terms'] = {}
  for (const [id, t] of Object.entries(prev.glossary.terms)) {
    const lessons = t.lessons.filter((l) => !l.startsWith(prefix))
    if (lessons.length) terms[id] = { ...t, lessons }
  }
  await db.transaction('rw', db.files, db.meta, async () => {
    await db.files.where('bookId').equals(bookId).delete()
    await db.meta.put({
      key: 'imported',
      index: { schema_version: 1, books: prev.index.books.filter((b) => b.id !== bookId) },
      glossary: { schema_version: 1, terms },
    })
  })
  urlCache.clear()
}
