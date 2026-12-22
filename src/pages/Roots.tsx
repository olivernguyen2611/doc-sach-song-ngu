import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { groupParts, normalizePart } from '../lib/morphology'
import { fold } from '../lib/search'
import type { Lesson } from '../lib/types'
import { useLessonIndex, type Location } from '../lib/useLessonIndex'

const types = { prefix: 'Tiền tố', root: 'Gốc từ', suffix: 'Hậu tố' } as const

function extract(lesson: Lesson, location: Location) {
  return lesson.vocab.filter(v => v.morphology?.length).map(v => ({ ...v, path: location.path }))
}

export function RootsPage() {
  const index = useLessonIndex(extract)
  const groups = useMemo(() => groupParts(index?.rows ?? []), [index])
  const [input, setInput] = useState('')
  const [type, setType] = useState('')
  const query = fold(normalizePart(input))
  const visible = groups.filter(g => (!type || type === g.type) &&
    (!query || fold([g.label, ...g.meanings].join(' ')).includes(query)))
  return (
    <div className="mx-auto max-w-3xl p-4">
      <Link className="inline-flex min-h-11 items-center text-teal-700 dark:text-teal-300" to="/tu-vung">‹ Từ vựng</Link>
      <h1 className="text-2xl font-bold">Cấu tạo từ</h1>
      <div className="my-3 flex gap-2">
        <input type="search" aria-label="Tìm gốc từ" placeholder="Ví dụ ot, -ectomy, tai…" className="input min-w-0 flex-1"
          value={input} onChange={e => setInput(e.target.value)} />
        <select aria-label="Loại thành phần" className="input" value={type} onChange={e => setType(e.target.value)}>
          <option value="">Tất cả</option>
          {Object.entries(types).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select>
      </div>
      {!!index?.failed && <p>Không tải được {index.failed} bài.</p>}
      {!index ? <p>Đang tải…</p> : !visible.length && <p>Không tìm thấy thành phần phù hợp.</p>}
      {visible.map(g => (
        <details key={g.type + g.label} className="card mb-2" open={visible.length === 1}>
          <summary className="min-h-11 cursor-pointer">
            <strong className="text-teal-800 dark:text-teal-300">{g.label}</strong> · {[...g.meanings].join(', ')}
            <span className="block text-sm text-stone-600 dark:text-stone-400">{types[g.type]} · {g.words.size} từ</span>
          </summary>
          {[...g.words.values()].map(w => (
            <Link key={w.id} to={w.path} className="flex min-h-11 items-center justify-between gap-3 border-t border-stone-200 py-2 dark:border-stone-700">
              <span className="break-words font-medium">{w.term}</span>
              <span className="text-right text-sm">{w.meaning_vi} ›</span>
            </Link>
          ))}
        </details>
      ))}
    </div>
  )
}
