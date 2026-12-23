import { expect, test } from 'vitest'
import { speechText } from './tts'

test('bỏ thẻ và số trích dẫn khi đọc', () => {
  expect(speechText('The roots of <i>ear</i> surgery [5]. In 1960 [2, 3] and [5–7].')).toBe('The roots of ear surgery. In 1960 and.')
})
