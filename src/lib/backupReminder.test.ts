import { afterEach, expect, test, vi } from 'vitest'
import { reminderTime, remindLater } from './backupReminder'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('nhắc sau 7 ngày từ thẻ đầu hoặc lần xuất gần nhất, hoãn 3 ngày', () => {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  })
  const day = 86_400_000
  const first = Date.UTC(2026, 0, 1)
  expect(reminderTime(first)).toBe(first + 7 * day)
  values.set('doc-sach.lastExport', String(first + 5 * day))
  expect(reminderTime(first)).toBe(first + 12 * day)
  vi.useFakeTimers()
  vi.setSystemTime(first + 13 * day)
  remindLater()
  expect(reminderTime(first)).toBe(first + 16 * day)
})
