// Kiểu dữ liệu theo tài liệu bàn giao, schema_version = 1.

export type SentenceIds = string[]

export interface HeadingBlock { id: string; type: 'heading'; level: 1 | 2 | 3 | 4; sentence_ids: SentenceIds }
export interface ParagraphBlock { id: string; type: 'paragraph'; sentence_ids: SentenceIds }
export interface QuoteBlock { id: string; type: 'quote'; sentence_ids: SentenceIds }
export interface ListItem { sentence_ids: SentenceIds; children?: Block[] }
export interface ListBlock {
  id: string; type: 'list'; ordered: boolean; start?: number; marker?: string; items: ListItem[]
}
export interface TableCell { sentence_ids: SentenceIds; colspan?: number; rowspan?: number }
export interface TableRow { header?: boolean; cells: TableCell[] }
export interface TableBlock {
  id: string; type: 'table'; caption_sentence_ids?: SentenceIds; rows: TableRow[]; footnote_sentence_ids?: SentenceIds
}
export interface FigureBlock {
  id: string; type: 'figure'; image: string; alt_vi?: string; caption_sentence_ids: SentenceIds
}
export type BoxStyle = 'key_point' | 'clinical_pearl' | 'warning' | 'note' | 'summary' | 'case'
export interface BoxBlock {
  id: string; type: 'box'; style: BoxStyle; title_sentence_ids?: SentenceIds; children: Block[]
}
export interface PageMarkerBlock { id: string; type: 'page_marker'; page: string }
export interface ReferencesBlock { id: string; type: 'references'; items: ListItem[] }
export interface FootnoteBlock { id: string; type: 'footnote'; marker: string; sentence_ids: SentenceIds }

export type Block =
  | HeadingBlock | ParagraphBlock | QuoteBlock | ListBlock | TableBlock | FigureBlock
  | BoxBlock | PageMarkerBlock | ReferencesBlock | FootnoteBlock

export interface Sentence { id: string; en: string; vi: string; no_translate?: boolean }

export type Category =
  | 'anatomy' | 'disease' | 'symptom' | 'sign' | 'procedure' | 'investigation'
  | 'drug' | 'instrument' | 'physiology' | 'microbiology' | 'academic'

export interface Morpheme { part: string; type: 'prefix' | 'root' | 'suffix'; meaning_vi: string }
export interface Occurrence { sentence_id: string; surface: string; vi_surface?: string }

export interface Vocab {
  id: string
  term: string
  pos: string
  ipa: string
  ipa_uncertain?: boolean
  meaning_vi: string
  definition_vi?: string
  abbreviation?: string
  morphology?: Morpheme[]
  category: Category
  level: 1 | 2 | 3
  occurrences: Occurrence[]
}

export interface Lesson {
  schema_version: 1
  book_id: string
  chapter_id: string
  lesson_id: string
  title_en: string
  title_vi: string
  specialty: string
  source?: { pages?: string }
  created_at?: string
  blocks: Block[]
  sentences: Sentence[]
  vocab: Vocab[]
}

export interface IndexLesson { id: string; title_en: string; title_vi: string; file: string; vocab_count?: number }
export interface IndexChapter { id: string; title_en: string; title_vi: string; lessons: IndexLesson[] }
export interface IndexBook {
  id: string; title_en: string; title_vi: string; chapters: IndexChapter[]
  /** Ghi công / giấy phép (tuỳ chọn, hiện ở trang mục lục sách). */
  credit_vi?: string
}
export interface BooksIndex { schema_version: 1; books: IndexBook[] }

export interface GlossaryTerm {
  term: string; pos: string; ipa: string; meaning_vi: string; abbreviation?: string
  definition_vi?: string; morphology?: Morpheme[]
  category: Category; level: 1 | 2 | 3; lessons: string[]
}
export interface Glossary { schema_version: 1; terms: Record<string, GlossaryTerm> }

export const CATEGORY_VI: Record<Category, string> = {
  anatomy: 'Giải phẫu',
  disease: 'Bệnh',
  symptom: 'Triệu chứng',
  sign: 'Dấu hiệu',
  procedure: 'Thủ thuật',
  investigation: 'Cận lâm sàng',
  drug: 'Thuốc',
  instrument: 'Dụng cụ',
  physiology: 'Sinh lý',
  microbiology: 'Vi sinh',
  academic: 'Từ học thuật',
}

export const BOX_VI: Record<BoxStyle, string> = {
  key_point: 'Điểm chính',
  clinical_pearl: 'Kinh nghiệm lâm sàng',
  warning: 'Cảnh báo',
  note: 'Ghi chú',
  summary: 'Tóm tắt',
  case: 'Ca lâm sàng',
}
