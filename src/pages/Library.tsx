import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { downloadBackup, reminderTime, remindLater } from '../lib/backupReminder'
import { db } from '../lib/db'
import { loadLibrary, type LibraryBook } from '../lib/library'

export function useLibrary() {
  const [books, setBooks] = useState<LibraryBook[]>()
  const metaVersion = useLiveQuery(() => db.meta.get('imported'))
  useEffect(() => { void loadLibrary().then(setBooks) }, [metaVersion])
  return books
}

function BackupReminder() {
  const firstCard = useLiveQuery(async () => {
    let oldest = Infinity
    await db.cards.each(card => { oldest = Math.min(oldest, card.addedAt.getTime()) })
    return oldest
  })
  const [now, setNow] = useState(Date.now)
  const [error, setError] = useState(false)
  const due = firstCard === undefined || firstCard === Infinity ? Infinity : reminderTime(firstCard)
  useEffect(() => {
    const refresh = () => setNow(Date.now())
    const timer = Number.isFinite(due) && due > now
      ? window.setTimeout(refresh, Math.min(due - now, 2_147_483_647))
      : undefined
    window.addEventListener('storage', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('storage', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [due, now])
  if (now < due) return null
  return (
    <aside className="card mt-3">
      <h2 className="font-semibold">Sao lưu tiến độ học</h2>
      <p className="mt-1 text-sm">Tải một bản sao để giữ thẻ ôn tập và vị trí đọc nếu bạn đổi máy hoặc xóa dữ liệu trình duyệt.</p>
      {error && <p role="alert">Không thể tải file sao lưu. Vui lòng thử lại.</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="btn-primary" onClick={() => void downloadBackup()
          .then(() => setNow(Date.now())).catch(() => setError(true))}>Tải file sao lưu</button>
        <button className="btn" onClick={() => { remindLater(); setNow(Date.now()) }}>Để sau</button>
      </div>
    </aside>
  )
}

export function LibraryPage() {
  const books = useLibrary()
  const last = useLiveQuery(() => db.progress.orderBy('readAt').last())
  const due = useLiveQuery(() => db.cards.where('due').belowOrEqual(new Date()).count())
  if (!books) return <div className="p-4 text-stone-500">Đang tải…</div>
  const lastLesson = last && books.flatMap((b) => b.chapters.flatMap((c) => c.lessons.map((l) => ({ b, l }))))
    .find(({ b, l }) => `${b.id}/${l.id}` === last.key)
  return (
    <div className="mx-auto max-w-3xl p-4">
      <h1 className="text-2xl font-bold">Thư viện</h1>
      <Link to="/tim-kiem" className="input mt-3 flex min-h-11 items-center gap-2 text-stone-600 dark:text-stone-300">
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" />
        </svg>
        Tìm trong toàn bộ sách
      </Link>
      <BackupReminder />
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {lastLesson && (
          <Link to={`/sach/${lastLesson.b.id}/${lastLesson.l.id}`} className="card">
            <div className="text-xs text-stone-500">Đọc tiếp</div>
            <div className="font-semibold">{lastLesson.l.title_vi}</div>
            <div className="text-xs text-stone-500">{lastLesson.b.title_vi}</div>
          </Link>
        )}
        {!!due && (
          <Link to="/on-tap" className="card border-teal-500">
            <div className="text-xs text-stone-500">Ôn tập</div>
            <div className="font-semibold">{due} thẻ đến hạn</div>
          </Link>
        )}
      </div>
      {books.length === 0 && (
        <p className="mt-6 text-stone-600">Chưa có sách. Vào <Link className="underline" to="/cai-dat">Cài đặt</Link> để nhập sách từ file zip.</p>
      )}
      <ul className="mt-4 space-y-2">
        {books.map((b) => {
          const n = b.chapters.reduce((s, c) => s + c.lessons.length, 0)
          return (
            <li key={b.id}>
              <Link to={`/sach/${b.id}`} className="card block">
                <div className="font-semibold">{b.title_vi}</div>
                <div className="text-sm text-stone-500">{b.title_en}</div>
                <div className="mt-1 text-xs text-stone-500">
                  {b.chapters.length} chương · {n} bài{b.origin === 'imported' && ' · đã nhập trên máy này'}
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function BookPage() {
  const { bookId = '' } = useParams()
  const books = useLibrary()
  const progress = useLiveQuery(() => db.progress.where('key').startsWith(`${bookId}/`).primaryKeys(), [bookId])
  if (!books) return <div className="p-4 text-stone-500">Đang tải…</div>
  const b = books.find((x) => x.id === bookId)
  if (!b) return <div className="p-4">Không thấy sách “{bookId}”. <Link className="underline" to="/">Về thư viện</Link></div>
  const read = new Set(progress ?? [])
  return (
    <div className="mx-auto max-w-3xl p-4">
      <Link to="/" className="text-sm text-stone-500">‹ Thư viện</Link>
      <h1 className="mt-1 text-2xl font-bold">{b.title_vi}</h1>
      <div className="text-stone-500">{b.title_en}</div>
      {b.credit_vi && (
        <details className="mt-2 text-xs text-stone-500">
          <summary className="cursor-pointer">Nguồn &amp; giấy phép</summary>
          <p className="mt-1 break-words">{b.credit_vi}</p>
        </details>
      )}
      <div className="mt-4 space-y-5">
        {b.chapters.map((c) => (
          <section key={c.id}>
            <h2 className="font-semibold text-teal-800 dark:text-teal-300">{c.id.replace('ch', 'Chương ').replace(/ 0(\d)/, ' $1')} · {c.title_vi}</h2>
            <div className="text-sm text-stone-500">{c.title_en}</div>
            <ul className="mt-2 divide-y divide-stone-200 rounded-xl border border-stone-200 dark:divide-stone-800 dark:border-stone-800">
              {c.lessons.map((l) => (
                <li key={l.id}>
                  <Link to={`/sach/${b.id}/${l.id}`} className="flex min-h-11 items-center gap-3 px-3 py-2 hover:bg-stone-100 dark:hover:bg-stone-900">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${read.has(`${b.id}/${l.id}`) ? 'bg-teal-500' : 'bg-stone-300 dark:bg-stone-700'}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block">{l.title_vi}</span>
                      <span className="block text-xs text-stone-500">{l.title_en}</span>
                    </span>
                    {l.vocab_count ? <span className="chip text-xs">{l.vocab_count} từ</span> : null}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
