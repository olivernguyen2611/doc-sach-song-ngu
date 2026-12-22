import { exportProgress } from './review'

const day = 86_400_000
const exportedKey = 'doc-sach.lastExport'
const laterKey = 'doc-sach.remindAfter'

export function reminderTime(firstCard: number) {
  const last = Number(localStorage.getItem(exportedKey)) || firstCard
  const later = Number(localStorage.getItem(laterKey)) || 0
  return Math.max(last + 7 * day, later)
}

export function remindLater() {
  localStorage.setItem(laterKey, String(Date.now() + 3 * day))
}

export async function downloadBackup() {
  const text = await exportProgress()
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  a.download = `tien-do-hoc-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  localStorage.setItem(exportedKey, String(Date.now()))
}
