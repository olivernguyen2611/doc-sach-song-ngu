import { useEffect, useState } from 'react'
import { loadLesson, loadLibrary } from './library'
import type { Lesson } from './types'

export interface Location { book: string; title: string; path: string }

export function useLessonIndex<T>(extract: (lesson: Lesson, location: Location) => T[]) {
  const [result, setResult] = useState<{ rows: T[]; failed: number }>()
  useEffect(() => {
    let stopped = false
    async function build() {
      const books = await loadLibrary()
      const rows: T[] = []
      let failed = 0
      for (const book of books) {
        const lessons = book.chapters.flatMap(c => c.lessons)
        for (let i = 0; i < lessons.length; i += 4) {
          if (stopped) return
          const batch = await Promise.allSettled(lessons.slice(i, i + 4).map(async entry => {
            const lesson = await loadLesson(entry.file)
            return extract(lesson, {
              book: book.title_vi, title: entry.title_vi, path: `/sach/${book.id}/${entry.id}`,
            })
          }))
          for (const item of batch) {
            if (item.status === 'fulfilled') {
              for (const row of item.value) rows.push(row)
            } else failed++
          }
        }
      }
      if (!stopped) setResult({ rows, failed })
    }
    void build().catch(() => { if (!stopped) setResult({ rows: [], failed: 1 }) })
    return () => { stopped = true }
  }, [extract])
  return result
}
