import Dexie, { type Table } from 'dexie'
import type { Card } from 'ts-fsrs'
import type { BooksIndex, Glossary } from './types'

/** File của sách nhập từ zip, khoá theo đường dẫn tính từ books/ (vd "atlas-tmh/ch01-l01.json"). */
export interface StoredFile { path: string; bookId: string; blob: Blob }

/** Mục lục + thuật ngữ của phần sách đã nhập (1 bản ghi duy nhất, key = "imported"). */
export interface StoredMeta { key: string; index: BooksIndex; glossary: Glossary }

/** Thẻ ôn tập: 1 thuật ngữ = 1 thẻ (gộp mọi ngữ cảnh theo vocab.id). */
export interface ReviewCard extends Card {
  vocabId: string
  addedAt: Date
  /** Bài đã thêm thẻ, dạng "<book_id>/<lesson_id>", để tìm lại ngữ cảnh. */
  lessons: string[]
}

/** Vị trí đọc gần nhất mỗi bài. */
export interface ReadProgress { key: string; blockId: string; readAt: Date }

class AppDB extends Dexie {
  files!: Table<StoredFile, string>
  meta!: Table<StoredMeta, string>
  cards!: Table<ReviewCard, string>
  progress!: Table<ReadProgress, string>

  constructor() {
    super('doc-sach-song-ngu')
    this.version(1).stores({
      files: 'path, bookId',
      meta: 'key',
      cards: 'vocabId, due',
      progress: 'key, readAt',
    })
  }
}

export const db = new AppDB()
