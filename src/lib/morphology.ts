import type { Morpheme, Vocab } from './types'

export function normalizePart(part: string) {
  return part.toLowerCase().trim().replace(/^[-–]+|[-–]+$/g, '').replace(/\(o\)$/, '')
}

export type WordParts = Pick<Vocab, 'id' | 'term' | 'meaning_vi' | 'morphology'> & { path: string }

interface Group {
  type: Morpheme['type']
  label: string
  meanings: Set<string>
  words: Map<string, WordParts>
}

export function groupParts(rows: WordParts[]) {
  const groups = new Map<string, Group>()
  for (const word of rows) {
    for (const { type, part, meaning_vi } of word.morphology ?? []) {
      const base = normalizePart(part)
      if (!base) continue
      const key = `${type}:${base}`
      let group = groups.get(key)
      if (!group) {
        const label = type === 'prefix' ? base + '-' : type === 'suffix' ? '-' + base : base
        group = { type, label, meanings: new Set(), words: new Map() }
        groups.set(key, group)
      }
      group.meanings.add(meaning_vi)
      if (!group.words.has(word.id)) group.words.set(word.id, word)
    }
  }
  return [...groups.values()].sort((a, b) => b.words.size - a.words.size || a.label.localeCompare(b.label))
}
