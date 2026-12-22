import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { fold, indexSentence, matchesSentence } from '../lib/search'
import { useLessonIndex, type Location } from '../lib/useLessonIndex'
import type { Lesson } from '../lib/types'

function extract(lesson: Lesson, location: Location) {
  return lesson.sentences.map(sentence => ({ ...indexSentence(sentence), location }))
}

type Hit = ReturnType<typeof extract>[number]

export function SearchPage() {
  const index = useLessonIndex(extract)
  const [params, setParams] = useSearchParams()
  const [input, setInput] = useState(params.get('q') ?? '')
  const query = fold(input)
  const [results, setResults] = useState<{ query: string; hits: Hit[] }>()
  const [limit, setLimit] = useState(30)

  useEffect(() => {
    if (!query || !index) return
    let offset = 0
    const hits: Hit[] = []
    function scan(rows: Hit[]) {
      const end = Math.min(rows.length, offset + 1000)
      for (; offset < end; offset++) {
        if (matchesSentence(rows[offset], query)) hits.push(rows[offset])
      }
      if (offset < rows.length) timer = window.setTimeout(() => scan(rows), 0)
      else setResults({ query, hits })
    }
    let timer = window.setTimeout(() => scan(index.rows), 150)
    return () => window.clearTimeout(timer)
  }, [index, query])

  const hits = results?.query === query ? results.hits : undefined
  return (
    <div className="mx-auto max-w-3xl p-4">
      <Link className="inline-flex min-h-11 items-center text-teal-700 dark:text-teal-300" to="/">‹ Thư viện</Link>
      <h1 className="text-2xl font-bold">Tìm trong toàn bộ sách</h1>
      <input type="search" className="input my-3 min-h-11 w-full" placeholder="Nhập từ hoặc cụm từ Anh, Việt…"
        aria-label="Tìm câu" value={input} onChange={e => {
          const q = e.target.value
          setInput(q); setLimit(30); setParams(q ? { q } : {}, { replace: true })
        }} />
      {!!index?.failed && <p className="mb-2 text-sm">Không tải được {index.failed} bài. Kết quả chỉ gồm các bài đã tải.</p>}
      <p role="status" className="text-sm text-stone-600 dark:text-stone-400">
        {!query ? 'Bạn có thể gõ tiếng Việt không dấu.' : !hits ? 'Đang tìm…' :
          hits.length ? `${hits.length} câu phù hợp` : 'Không tìm thấy câu phù hợp.'}
      </p>
      <ul className="mt-3 space-y-3">
        {hits?.slice(0, limit).map(({ en, vi, location }, i) => (
          <li key={i}>
            <Link to={location.path} className="card block break-words">
              <p className="text-sm font-semibold text-stone-600 dark:text-stone-400">{location.book} · {location.title}</p>
              <p className="mt-2">{en}</p>
              <p className="vi-line">{vi}</p>
            </Link>
          </li>
        ))}
      </ul>
      {hits && hits.length > limit && <button className="btn mt-3 w-full" onClick={() => setLimit(limit + 30)}>Xem thêm</button>}
    </div>
  )
}
