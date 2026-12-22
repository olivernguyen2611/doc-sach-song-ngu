import { expect, test } from 'vitest'
import { clozePrompt, maskCloze, matchesAnswer } from './cloze'

test('che mọi lần xuất hiện qua ranh giới thẻ, không che một phần từ', () => {
  expect(maskCloze('<b>E<i>ar</i></b> near EAR <u>x</u><sup>2</sup><sub>n</sub>', ['ear']))
    .toBe('<b>____</b> near ____ <u>x</u><sup>2</sup><sub>n</sub>')
})

test('luân phiên câu, tránh lộ đáp án trong gợi ý và chấp nhận dạng trong câu', () => {
  const a = { en: 'Both ears', vi: 'Hai tai (Ear, ears)', surface: 'ears' }
  const b = { ...a, en: 'One ear', surface: 'ear' }
  const first = clozePrompt([a, a, b], 'ear', 0)
  expect(first.vi).toBe('Hai tai (____, ____)')
  expect(matchesAnswer(' EARS ', first.answers)).toBe(true)
  expect(matchesAnswer('Ear', first.answers)).toBe(true)
  expect(matchesAnswer('hear', first.answers)).toBe(false)
  expect(clozePrompt([a, a, b], 'ear', 1).context).toBe(b)
  expect(clozePrompt([{ ...a, en: 'No match' }], 'ear', 0)).toBeUndefined()
})
