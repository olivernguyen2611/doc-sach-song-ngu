import Dexie, { type Table } from 'dexie'
import type { Card } from 'ts-fsrs'
import type { BooksIndex, Glossary } from './types'

/** File của sách nhập từ zip, khoá theo đường dẫn tính từ books/ (vd "atlas-tmh/ch01-l01.json"). */
export interface StoredFile { path: string; bookId: string; blob: Blob }

/** Mục lục + thuật ngữ của phần sách đã nhập (1 bản ghi duy nhất, key = "imported"). */
export interface StoredMeta { key: string; index: BooksIndex; glossary: Glossary }

/** Từ người học tự thêm khi đọc (không có trong danh sách thuật ngữ của bài). */
export interface CustomWord {
  term: string
  ipa: string
  pos: string
  meaning_vi: string
  context?: { en: string; vi: string; surface: string; where?: string }
}

/** Thẻ ôn tập: 1 thuật ngữ = 1 thẻ (gộp mọi ngữ cảnh theo vocab.id). Từ tự thêm có id "w:<từ gốc>". */
export interface ReviewCard extends Card {
  custom?: CustomWord
  vocabId: string
  addedAt: Date
  /** Bài đã thêm thẻ, dạng "<book_id>/<lesson_id>", để tìm lại ngữ cảnh. */
  lessons: string[]
}

/** Trạng thái một từ khi đọc. Từ chưa có bản ghi là "mới". Khoá = từ viết thường (dạng gốc hoặc dạng gặp trong bài). */
export type WordState = 'learning' | 'known'
export interface WordMark { key: string; state: WordState; updatedAt: Date }

/** Vị trí đọc gần nhất mỗi bài. */
export interface ReadProgress { key: string; blockId: string; readAt: Date }

class AppDB extends Dexie {
  files!: Table<StoredFile, string>
  meta!: Table<StoredMeta, string>
  cards!: Table<ReviewCard, string>
  progress!: Table<ReadProgress, string>
  words!: Table<WordMark, string>

  constructor() {
    super('doc-sach-song-ngu')
    this.version(1).stores({
      files: 'path, bookId',
      meta: 'key',
      cards: 'vocabId, due',
      progress: 'key, readAt',
    })
    // v2: thêm bảng trạng thái từ (mới / đang học / đã biết). Chỉ thêm bảng, dữ liệu cũ giữ nguyên.
    this.version(2).stores({ words: 'key, state' })
  }
}

export const db = new AppDB()
