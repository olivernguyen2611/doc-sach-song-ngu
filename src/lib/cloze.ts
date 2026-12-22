import { applyRanges, findRanges, parseRich, type Range } from './richtext'

export function maskCloze(html: string, answers: string[]) {
  const segments = parseRich(html)
  const text = segments.map(s => s.text).join('').toLowerCase()
  const ranges: Range[] = []
  for (const answer of new Set(answers.map(a => a.trim().toLowerCase()).filter(Boolean))) {
    let offset = 0
    while (offset < text.length) {
      const [hit] = findRanges(text.slice(offset), [{ surface: answer, id: answer }])
      if (!hit) break
      const start = offset + hit.start
      const end = offset + hit.end
      offset = end
      const word = /[\p{L}\p{N}]/u
      if (word.test(text[start - 1] ?? '') && word.test(answer[0])) continue
      if (word.test(text[end] ?? '') && word.test(answer.at(-1)!)) continue
      ranges.push({ start, end, id: String(start) })
    }
  }
  if (!ranges.length) return null
  ranges.sort((a, b) => a.start - b.start)
  const merged: Range[] = []
  for (const r of ranges) {
    const prev = merged.at(-1)
    if (prev && r.start < prev.end) prev.end = Math.max(prev.end, r.end)
    else merged.push(r)
  }
  const parts = applyRanges(segments, merged)
  return parts.map(({ text, marks, hl }, i) => {
    if (hl && parts[i - 1]?.hl === hl) return ''
    return marks.reduceRight((s, m) => `<${m}>${s}</${m}>`, hl ? '____' : text)
  }).join('')
}

export function clozePrompt<T extends { en: string; vi: string; surface: string }>(
  contexts: T[], term: string, reps: number,
) {
  const seen = new Set<string>()
  const choices = contexts.flatMap(context => {
    if (seen.has(context.en)) return []
    const answers = [context.surface, term]
    const en = maskCloze(context.en, answers)
    if (!en) return []
    seen.add(context.en)
    return [{ context, en, vi: maskCloze(context.vi, answers) ?? context.vi, answers }]
  })
  return choices[reps % choices.length]
}

export function matchesAnswer(input: string, answers: string[]) {
  const clean = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')
  return !!clean(input) && answers.some(a => clean(a) === clean(input))
}
