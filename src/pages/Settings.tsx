import { useState } from 'react'
import { importZip, removeImportedBook } from '../lib/library'
import { exportProgress, importProgress } from '../lib/review'
import { setSettings, useSettings, type Theme } from '../lib/settings'
import { useLibrary } from './Library'

function download(name: string, text: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export function SettingsPage() {
  const s = useSettings()
  const books = useLibrary()
  const [msg, setMsg] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function onZip(f?: File) {
    if (!f) return
    setBusy(true); setMsg(undefined)
    try {
      const r = await importZip(await f.arrayBuffer())
      setMsg(`Đã nhập ${r.books.join(', ')}: ${r.lessons} bài, ${r.images} hình, ${r.terms} thuật ngữ.`)
    } catch (e) { setMsg(`Lỗi: ${(e as Error).message}`) }
    setBusy(false)
  }

  async function onRestore(f?: File) {
    if (!f) return
    try { setMsg(`Đã khôi phục ${await importProgress(await f.text())} thẻ ôn tập.`) } catch (e) { setMsg(`Lỗi: ${(e as Error).message}`) }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6 p-4">
      <h1 className="text-2xl font-bold">Cài đặt</h1>

      <section className="space-y-3">
        <h2 className="font-semibold">Hiển thị</h2>
        <label className="flex items-center justify-between gap-3">
          <span>Cỡ chữ: {s.fontSize}px</span>
          <input type="range" min={14} max={24} value={s.fontSize} onChange={(e) => setSettings({ fontSize: +e.target.value })} className="w-40" />
        </label>
        <label className="flex items-center justify-between gap-3">
          <span>Giao diện</span>
          <select className="input" value={s.theme} onChange={(e) => setSettings({ theme: e.target.value as Theme })}>
            <option value="auto">Theo máy</option><option value="light">Sáng</option><option value="dark">Tối</option>
          </select>
        </label>
        <label className="flex items-center justify-between gap-3">
          <span>Tô màu thuật ngữ khi đọc</span>
          <input type="checkbox" className="h-5 w-5" checked={s.showVocab} onChange={(e) => setSettings({ showVocab: e.target.checked })} />
        </label>
        <label className="flex items-center justify-between gap-3">
          <span>Tô màu từ mới (xanh) và từ đang học (vàng)</span>
          <input type="checkbox" className="h-5 w-5" checked={s.wordColors} onChange={(e) => setSettings({ wordColors: e.target.checked })} />
        </label>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Nhập sách từ file zip</h2>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Zip chứa thư mục <code>books/</code> (index.json, glossary.json, thư mục sách). Sách nhập chỉ lưu trong trình duyệt của máy này, không tải lên mạng, đọc được cả khi offline.
        </p>
        <label className={`btn-primary inline-block cursor-pointer ${busy ? 'opacity-50' : ''}`}>
          {busy ? 'Đang nhập…' : 'Chọn file .zip'}
          <input type="file" accept=".zip,application/zip" className="hidden" disabled={busy} onChange={(e) => { void onZip(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        <ul className="divide-y divide-stone-200 dark:divide-stone-800">
          {books?.map((b) => (
            <li key={b.id} className="flex items-center gap-2 py-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate">{b.title_vi}</span>
                <span className="text-xs text-stone-500">{b.origin === 'imported' ? 'Đã nhập trên máy' : 'Có sẵn trong app'}</span>
              </span>
              {b.origin === 'imported' && (
                <button className="btn text-sm" onClick={() => { if (confirm(`Xoá “${b.title_vi}” khỏi máy này? Thẻ ôn tập vẫn được giữ.`)) void removeImportedBook(b.id) }}>Xoá</button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Sao lưu tiến độ học</h2>
        <p className="text-sm text-stone-600 dark:text-stone-400">Dùng để chuyển thẻ ôn tập và vị trí đọc sang máy khác.</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={async () => download(`tien-do-hoc-${new Date().toISOString().slice(0, 10)}.json`, await exportProgress())}>Tải file sao lưu</button>
          <label className="btn cursor-pointer">Khôi phục từ file
            <input type="file" accept=".json,application/json" className="hidden" onChange={(e) => { void onRestore(e.target.files?.[0]); e.target.value = '' }} />
          </label>
        </div>
      </section>

      {msg && <div className="rounded-lg bg-stone-100 p-3 text-sm dark:bg-stone-800">{msg}</div>}
      <p className="text-xs text-stone-400">
        Đọc sách song ngữ · bản dịch phục vụ học tập cá nhân. Từ điển tra từ: rút gọn từ{' '}
        <a className="underline" href="https://github.com/skypediacode/english-vietnamese-dictionary">English–Vietnamese Dictionary (Skypedia)</a>
        {' '}dựa trên MinhQND Dictionary, giấy phép CC BY-SA 4.0, có bổ sung từ y khoa.
      </p>
    </div>
  )
}
