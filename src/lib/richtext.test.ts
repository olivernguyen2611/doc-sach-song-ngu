import { describe, expect, it } from 'vitest'
import { applyRanges, findRanges, parseRich, plainText } from './richtext'

describe('richtext', () => {
  it('bỏ thẻ và giữ định dạng', () => {
    const s = '<b>Otitis media</b> is CO<sub>2</sub> <10%'
    expect(plainText(s)).toBe('Otitis media is CO2 <10%')
    expect(parseRich(s)[0]).toEqual({ text: 'Otitis media', marks: ['b'] })
  })
  it('tô sáng thuật ngữ vắt qua ranh giới thẻ', () => {
    const s = '<b>Otitis media</b> with effusion is common'
    const plain = plainText(s)
    const r = findRanges(plain, [{ surface: 'Otitis media with effusion', id: 'ome' }, { surface: 'effusion', id: 'eff' }])
    expect(r).toEqual([{ start: 0, end: 26, id: 'ome' }])
    const segs = applyRanges(parseRich(s), r)
    expect(segs.filter((x) => x.hl === 'ome').map((x) => x.text).join('')).toBe('Otitis media with effusion')
    expect(segs.at(-1)).toEqual({ text: ' is common', marks: [], hl: undefined })
  })
})
