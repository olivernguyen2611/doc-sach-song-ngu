import { expect, test } from 'vitest'
import { groupParts, normalizePart } from './morphology'

test('chuẩn hóa gốc có nguyên âm nối và dấu gạch', () => {
  expect(['OT', 'ot(o)-', ' ot- '].map(normalizePart)).toEqual(['ot', 'ot', 'ot'])
  expect(normalizePart('-ectomy')).toBe('ectomy')
})

test('gộp theo loại, giữ các nghĩa và không đếm lặp từ ở nhiều bài', () => {
  const a = { id: 'a', term: 'a', meaning_vi: 'A', path: '/a',
    morphology: [{ type: 'root' as const, part: 'ot(o)-', meaning_vi: 'tai' }] }
  const groups = groupParts([a, { ...a, path: '/b' }, { ...a, id: 'b', morphology: [
    { type: 'root', part: 'ot', meaning_vi: 'tai' },
    { type: 'prefix', part: 'ot-', meaning_vi: 'khác' },
    { type: 'suffix', part: '-ectomy', meaning_vi: 'cắt bỏ' },
  ] }])
  expect(groups).toHaveLength(3)
  expect([...groups[0].words.keys()]).toEqual(['a', 'b'])
  expect([...groups[0].meanings]).toEqual(['tai'])
  expect(groups.some(g => g.label === '-ectomy')).toBe(true)
})
