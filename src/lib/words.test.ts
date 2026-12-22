import { describe, expect, it } from 'vitest'
import { isCountable, statusOf, wordKey, wordsIn, type WordStates } from './words'

describe('trạng thái từ', () => {
  const states: WordStates = new Map([['artery', 'known'], ['ossicles', 'learning'], ['make', 'known']])
  it('khớp dạng gốc và dạng gặp trong bài', () => {
    expect(statusOf(states, 'Arteries')).toBe('known')
    expect(statusOf(states, 'ossicles')).toBe('learning')
    expect(statusOf(states, 'made')).toBe('known')
    expect(statusOf(states, 'cochlea')).toBe('new')
  })
  it('chuẩn hoá khoá', () => {
    expect(wordKey('Bezold’s')).toBe('bezold')
    expect(isCountable('a')).toBe(false)
    expect(isCountable('ear')).toBe(true)
    expect(wordsIn('The stapes, incus’ and well-known (2)')).toEqual(['The', 'stapes', 'incus’', 'and', 'well-known'])
  })
})
