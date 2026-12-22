import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { BlockList, Ctx, type ReaderCtx, type TermRef } from '../components/Blocks'
import { ModeSwitch } from '../components/ModeSwitch'
import { VocabSheet, type Context } from '../components/VocabSheet'
import { WordSheet } from '../components/WordSheet'
import { db } from '../lib/db'
import { loadLesson, loadLibrary, type LibraryBook } from '../lib/library'
import { addCards } from '../lib/review'
import { useSettings } from '../lib/settings'
import type { Lesson as L } from '../lib/types'

export function LessonPage() {
  const { bookId = '', lessonId = '' } = useParams()
  const settings = useSettings()
  const [book, setBook] = useState<LibraryBook>()
  const [lesson, setLesson] = useState<L>()
  const [err, setErr] = useState<string>()
  const [active, setActive] = useState<string | null>(null)
  const [word, setWord] = useState<{ sid: string; word: string; offset: number } | null>(null)
  const [revealed, setRevealed] = useState<Set<string>>(new Set())
  const [added, setAdded] = useState(false)
  const key = `${bookId}/${lessonId}`
  const restored = useRef(false)

  useEffect(() => {
    setLesson(undefined); setErr(undefined); restored.current = false
    void (async () => {
      const lib = await loadLibrary()
      const b = lib.find((x) => x.id === bookId)
      setBook(b)
      const entry = b?.chapters.flatMap((c) => c.lessons).find((l) => l.id === lessonId)
      try {
        setLesson(await loadLesson(entry?.file ?? `${bookId}/${lessonId}.json`))
      } catch (e) { setErr(String((e as Error).message)) }
    })()
  }, [bookId, lessonId])

  // Nhớ vị trí đọc: lưu khối đầu tiên đang hiện trên màn hình, mở lại thì cuộn tới.
  useEffect(() => {
    if (!lesson) return
    void db.progress.get(key).then((p) => {
      if (p && !restored.current) document.querySelector(`[data-bid="${p.blockId}"]`)?.scrollIntoView({ block: 'start' })
      restored.current = true
    })
    let t: number | undefined
    const onScroll = () => {
      clearTimeout(t)
      t = window.setTimeout(() => {
        const el = [...document.querySelectorAll<HTMLElement>('[data-bid]')].find((x) => x.getBoundingClientRect().bottom > 80)
        if (el) void db.progress.put({ key, blockId: el.dataset.bid!, readAt: new Date() })
      }, 400)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { window.removeEventListener('scroll', onScroll); clearTimeout(t) }
  }, [lesson, key])

  const ctx = useMemo<ReaderCtx | null>(() => {
    if (!lesson) return null
    const termsEn = new Map<string, TermRef[]>()
    const termsVi = new Map<string, TermRef[]>()
    if (settings.showVocab) {
      for (const v of lesson.vocab) for (const o of v.occurrences) {
        termsEn.set(o.sentence_id, [...(termsEn.get(o.sentence_id) ?? []), { surface: o.surface, id: v.id }])
        if (o.vi_surface) termsVi.set(o.sentence_id, [...(termsVi.get(o.sentence_id) ?? []), { surface: o.vi_surface, id: v.id }])
      }
    }
    return {
      bookId, mode: settings.mode, sentences: new Map(lesson.sentences.map((s) => [s.id, s])),
      termsEn, termsVi, activeTerm: active, onTerm: (id) => { setWord(null); setActive(id) }, revealed,
      onWord: (sid, w, offset) => { setActive(null); setWord({ sid, word: w, offset }) },
      activeWord: word ? { sid: word.sid, offset: word.offset } : null,
      toggleReveal: (sid) => setRevealed((r) => { const n = new Set(r); if (n.has(sid)) n.delete(sid); else n.add(sid); return n }),
    }
  }, [lesson, settings.mode, settings.showVocab, active, revealed, bookId, word])

  if (err) return <div className="p-4 text-red-600">{err}</div>
  if (!lesson || !ctx) return <div className="p-4 text-stone-500">Đang tải…</div>

  const vocab = lesson.vocab.find((v) => v.id === active)
  const contexts: Context[] = vocab
    ? vocab.occurrences.map((o) => {
        const s = ctx.sentences.get(o.sentence_id)
        return s ? { en: s.en, vi: s.vi, surface: o.surface, vi_surface: o.vi_surface } : null
      }).filter(Boolean) as Context[]
    : []

  const flat = book?.chapters.flatMap((c) => c.lessons) ?? []
  const i = flat.findIndex((l) => l.id === lessonId)
  const prev = flat[i - 1]
  const next = flat[i + 1]

  return (
    <div className="mx-auto max-w-3xl px-4 pb-28">
      <div className="sticky top-0 z-20 -mx-4 flex items-center gap-2 border-b border-stone-200 bg-white/90 px-4 py-2 backdrop-blur dark:border-stone-800 dark:bg-stone-950/90">
        <Link to={`/sach/${bookId}`} className="btn-icon" aria-label="Về mục lục">‹</Link>
        <div className="min-w-0 flex-1 truncate text-sm font-medium">{lesson.title_vi}</div>
        <ModeSwitch />
      </div>

      <header className="mt-4">
        <div className="text-xs text-stone-500">{book?.title_vi} · {lesson.chapter_id.toUpperCase()}{lesson.source?.pages && ` · tr. ${lesson.source.pages}`}</div>
        <h1 className="mt-1 text-2xl font-bold">{settings.mode === 'en' ? lesson.title_en : lesson.title_vi}</h1>
        {settings.mode === 'bi' && <div className="vi-line text-stone-500">{lesson.title_en}</div>}
        <button className="btn mt-3 text-sm" disabled={added}
          onClick={() => { void addCards(lesson.vocab.map((v) => v.id), key); setAdded(true) }}>
          {added ? `✓ Đã thêm ${lesson.vocab.length} từ vào ôn tập` : `+ Thêm cả ${lesson.vocab.length} từ của bài vào ôn tập`}
        </button>
        {settings.mode !== 'vi' && <p className="mt-2 text-xs text-stone-500">Chạm vào từ tiếng Anh bất kỳ để xem nghĩa và bản dịch câu; từ gạch chân là thuật ngữ của bài.</p>}
      </header>

      <article className="reader mt-2" style={{ fontSize: settings.fontSize }}>
        <Ctx.Provider value={ctx}>
          <BlockList blocks={lesson.blocks} />
        </Ctx.Provider>
      </article>

      <nav className="mt-10 flex justify-between gap-2 text-sm">
        {prev ? <Link className="btn" to={`/sach/${bookId}/${prev.id}`}>‹ {prev.title_vi}</Link> : <span />}
        {next ? <Link className="btn" to={`/sach/${bookId}/${next.id}`}>{next.title_vi} ›</Link> : <span />}
      </nav>

      {word && ctx.sentences.get(word.sid) && (
        <WordSheet key={`${word.sid}:${word.offset}`} word={word.word} sentence={ctx.sentences.get(word.sid)!} lessonKey={key} where={lesson.title_vi}
          revealed={revealed.has(word.sid)}
          onToggleReveal={settings.mode === 'en' ? () => ctx.toggleReveal(word.sid) : undefined}
          onClose={() => setWord(null)} />
      )}
      {vocab && <VocabSheet v={vocab} contexts={contexts} lessonKey={key} onClose={() => setActive(null)} />}
    </div>
  )
}
