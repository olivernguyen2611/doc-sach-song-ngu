import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { BlockList, Ctx, type ReaderCtx, type TermRef } from '../components/Blocks'
import { ModeSwitch } from '../components/ModeSwitch'
import { VocabSheet, type Context } from '../components/VocabSheet'
import { WordSheet } from '../components/WordSheet'
import { Player } from '../components/Player'
import { ttsSupported } from '../lib/tts'
import { db } from '../lib/db'
import { loadLesson, loadLibrary, type LibraryBook } from '../lib/library'
import { addCards } from '../lib/review'
import { useSettings } from '../lib/settings'
import type { Lesson as L } from '../lib/types'
import { plainText } from '../lib/richtext'
import { isCountable, markRestKnown, statusOf, useWordStates, wordKey, wordsIn } from '../lib/words'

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
  const [confirmKnown, setConfirmKnown] = useState(false)
  const [knownMsg, setKnownMsg] = useState<string>()
  const states = useWordStates()
  const [listen, setListen] = useState(false)
  const [speaking, setSpeaking] = useState<string | null>(null)
  const onSentence = useCallback((sid: string | null) => {
    setSpeaking(sid)
    if (!sid) return
    const el = document.querySelector(`[data-sid="${sid}"]`)
    const r = el?.getBoundingClientRect()
    if (el && r && (r.top < 70 || r.bottom > window.innerHeight - 140)) el.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [])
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
      wordClass: settings.wordColors && states
        ? (w) => {
            if (!isCountable(w)) return ''
            const st = statusOf(states, w)
            return st === 'new' ? 'w-new' : st === 'learning' ? 'w-learning' : ''
          }
        : undefined,
      speaking,
      toggleReveal: (sid) => setRevealed((r) => { const n = new Set(r); if (n.has(sid)) n.delete(sid); else n.add(sid); return n }),
    }
  }, [lesson, settings.mode, settings.showVocab, settings.wordColors, states, speaking, active, revealed, bookId, word])

  // Mọi từ tiếng Anh trong bài (trừ phần không dịch như tài liệu tham khảo), mỗi khoá một lần.
  const lessonWords = useMemo(() => {
    if (!lesson) return []
    const seen = new Map<string, string>()
    for (const s of lesson.sentences) if (!s.no_translate)
      for (const w of wordsIn(plainText(s.en))) if (isCountable(w) && !seen.has(wordKey(w))) seen.set(wordKey(w), w)
    return [...seen.values()]
  }, [lesson])
  // Câu được đọc to: bỏ phần không dịch (tài liệu tham khảo).
  const speakable = useMemo(() => lesson?.sentences.filter((s) => !s.no_translate) ?? [], [lesson])
  const startAt = useCallback(() => {
    const first = [...document.querySelectorAll<HTMLElement>('[data-sid]')].find((x) => x.getBoundingClientRect().bottom > 80)
    return Math.max(0, speakable.findIndex((s) => s.id === first?.dataset.sid))
  }, [speakable])
  const counts = useMemo(() => {
    const c = { new: 0, learning: 0, known: 0 }
    if (states) for (const w of lessonWords) c[statusOf(states, w)]++
    return c
  }, [lessonWords, states])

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
    <div className={`mx-auto max-w-3xl px-4 ${listen ? "pb-44" : "pb-28"}`}>
      <div className="sticky top-0 z-20 -mx-4 flex items-center gap-2 border-b border-stone-200 bg-white/90 px-4 py-2 backdrop-blur dark:border-stone-800 dark:bg-stone-950/90">
        <Link to={`/sach/${bookId}`} className="btn-icon" aria-label="Về mục lục">‹</Link>
        <div className="min-w-0 flex-1 truncate text-sm font-medium">{lesson.title_vi}</div>
        <ModeSwitch />
      </div>

      <header className="mt-4">
        <div className="text-xs text-stone-500">{book?.title_vi} · {lesson.chapter_id.toUpperCase()}{lesson.source?.pages && ` · tr. ${lesson.source.pages}`}</div>
        <h1 className="mt-1 text-2xl font-bold">{settings.mode === 'en' ? lesson.title_en : lesson.title_vi}</h1>
        {settings.mode === 'bi' && <div className="vi-line text-stone-500">{lesson.title_en}</div>}
        <div className="mt-3 flex flex-wrap gap-2">
        {ttsSupported() && !listen && <button className="btn text-sm" onClick={() => setListen(true)}>🔊 Nghe cả bài</button>}
        <button className="btn text-sm" disabled={added}
          onClick={() => { void addCards(lesson.vocab.map((v) => v.id), key); setAdded(true) }}>
          {added ? `✓ Đã thêm ${lesson.vocab.length} từ vào ôn tập` : `+ Thêm cả ${lesson.vocab.length} từ của bài vào ôn tập`}
        </button>
        </div>
        {settings.mode !== 'vi' && (
          <p className="mt-2 text-xs text-stone-500">
            Chạm vào từ tiếng Anh bất kỳ để xem nghĩa và bản dịch câu; từ gạch chân là thuật ngữ của bài.
            {settings.wordColors && <> Nền <span className="w-new rounded-sm px-1">xanh</span> là từ mới, <span className="w-learning rounded-sm px-1">vàng</span> là từ đang học, không tô là từ đã biết.</>}
          </p>
        )}
      </header>

      <article className="reader mt-2" style={{ fontSize: settings.fontSize }}>
        <Ctx.Provider value={ctx}>
          <BlockList blocks={lesson.blocks} />
        </Ctx.Provider>
      </article>

      {states && lessonWords.length > 0 && (
        <section className="mt-10 rounded-xl border border-stone-200 p-3 text-sm dark:border-stone-800">
          <div>
            Từ trong bài: <span className="w-new rounded-sm px-1">{counts.new} mới</span> · <span className="w-learning rounded-sm px-1">{counts.learning} đang học</span> · {counts.known} đã biết
          </div>
          {knownMsg && <div className="mt-1 text-teal-700 dark:text-teal-400">{knownMsg}</div>}
          {counts.new > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {!confirmKnown
                ? <button className="btn" onClick={() => { setConfirmKnown(true); setKnownMsg(undefined) }}>✓ Đọc xong: đánh dấu {counts.new} từ mới còn lại là đã biết</button>
                : <>
                    <button className="btn-primary" onClick={() => { void markRestKnown(lessonWords, states).then((n) => setKnownMsg(`Đã đánh dấu ${n} từ là đã biết.`)); setConfirmKnown(false) }}>Đồng ý đánh dấu {counts.new} từ</button>
                    <button className="btn" onClick={() => setConfirmKnown(false)}>Thôi</button>
                  </>}
            </div>
          )}
          {counts.new > 0 && <p className="mt-2 text-xs text-stone-500">Từ đang học giữ nguyên. Lỡ tay thì chạm vào từ rồi chọn lại “Mới”.</p>}
        </section>
      )}

      <nav className="mt-10 flex justify-between gap-2 text-sm">
        {prev ? <Link className="btn" to={`/sach/${bookId}/${prev.id}`}>‹ {prev.title_vi}</Link> : <span />}
        {next ? <Link className="btn" to={`/sach/${bookId}/${next.id}`}>{next.title_vi} ›</Link> : <span />}
      </nav>

      {listen && <Player sentences={speakable} startAt={startAt} onSentence={onSentence} onClose={() => setListen(false)} />}
      {word && ctx.sentences.get(word.sid) && (
        <WordSheet key={`${word.sid}:${word.offset}`} word={word.word} states={states} sentence={ctx.sentences.get(word.sid)!} lessonKey={key} where={lesson.title_vi}
          revealed={revealed.has(word.sid)}
          onToggleReveal={settings.mode === 'en' ? () => ctx.toggleReveal(word.sid) : undefined}
          onClose={() => setWord(null)} />
      )}
      {vocab && <VocabSheet v={vocab} contexts={contexts} lessonKey={key} onClose={() => setActive(null)} />}
    </div>
  )
}
