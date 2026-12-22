import { plainText } from './richtext'
import type { Sentence } from './types'

export function fold(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim()
}

export function indexSentence(sentence: Sentence) {
  const en = plainText(sentence.en)
  const vi = plainText(sentence.vi)
  return { en, vi, english: fold(en), vietnamese: fold(vi) }
}

export function matchesSentence(row: ReturnType<typeof indexSentence>, query: string) {
  return row.english.includes(query) || row.vietnamese.includes(query)
}
