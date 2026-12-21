import type { Context, VocabInfo } from '../components/VocabSheet'
import { loadLesson, loadLibrary } from './library'
import type { Lesson } from './types'

const cache = new Map<string, Promise<Lesson | null>>()

async function lessonByKey(key: string): Promise<Lesson | null> {
  if (!cache.has(key)) {
    cache.set(key, (async () => {
      const [bookId, lessonId] = key.split('/')
      const lib = await loadLibrary()
      const file = lib.find((b) => b.id === bookId)?.chapters.flatMap((c) => c.lessons).find((l) => l.id === lessonId)?.file
      try { return await loadLesson(file ?? `${key}.json`) } catch { return null }
    })())
  }
  return cache.get(key)!
}

/** Gom ngữ cảnh của 1 thuật ngữ từ các bài (tối đa `max` câu) + lấy bản đầy đủ của mục từ (cấu tạo từ, định nghĩa). */
export async function gatherContexts(vocabId: string, lessonKeys: string[], max = 6): Promise<{ contexts: Context[]; full?: VocabInfo }> {
  const contexts: Context[] = []
  let full: VocabInfo | undefined
  for (const key of lessonKeys) {
    const l = await lessonByKey(key)
    if (!l) continue
    const v = l.vocab.find((x) => x.id === vocabId)
    if (!v) continue
    full ??= v
    const sents = new Map(l.sentences.map((s) => [s.id, s]))
    for (const o of v.occurrences) {
      const s = sents.get(o.sentence_id)
      if (s && contexts.length < max) contexts.push({ en: s.en, vi: s.vi, surface: o.surface, vi_surface: o.vi_surface, where: l.title_vi })
    }
  }
  return { contexts, full }
}
