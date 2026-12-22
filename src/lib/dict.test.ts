import { describe, expect, it } from 'vitest'
import { lemmaCandidates } from './dict'

describe('lemmaCandidates', () => {
  it('đưa về dạng gốc', () => {
    expect(lemmaCandidates('postulated')).toContain('postulate')
    expect(lemmaCandidates('envelopes')).toContain('envelope')
    expect(lemmaCandidates('arteries')).toContain('artery')
    expect(lemmaCandidates('Bezold’s')).toContain('bezold')
    expect(lemmaCandidates('larger')).toContain('large')
    expect(lemmaCandidates('ossicles')).toContain('ossicle')
    expect(lemmaCandidates('stopped')).toContain('stop')
    expect(lemmaCandidates('made')).toContain('make')
  })
})
