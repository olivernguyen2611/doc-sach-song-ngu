import { expect, test } from 'vitest'
import { fold, indexSentence, matchesSentence } from './search'

test('tìm không phân biệt hoa, dấu, thẻ và khoảng trắng, không nối hai ngôn ngữ', () => {
  const row = indexSentence({ id: '1', en: 'Inner <i>ear</i>', vi: 'Đường  dẫn truyền' })
  expect(matchesSentence(row, fold('  INNER EAR '))).toBe(true)
  expect(matchesSentence(row, fold('duong dan'))).toBe(true)
  expect(matchesSentence(row, fold('ĐƯỜNG'))).toBe(true)
  expect(matchesSentence(row, fold('ear duong'))).toBe(false)
})
