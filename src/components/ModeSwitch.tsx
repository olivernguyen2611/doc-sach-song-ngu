import { setSettings, useSettings, type ReadMode } from '../lib/settings'

const MODES: { id: ReadMode; label: string; title: string }[] = [
  { id: 'bi', label: 'Song ngữ', title: 'Anh trên, Việt dưới' },
  { id: 'en', label: 'EN', title: 'Chỉ tiếng Anh, chạm câu để xem dịch' },
  { id: 'vi', label: 'VI', title: 'Chỉ tiếng Việt' },
]

export function ModeSwitch() {
  const { mode } = useSettings()
  return (
    <div className="flex rounded-lg bg-stone-200 p-0.5 text-xs dark:bg-stone-800" role="radiogroup" aria-label="Chế độ đọc">
      {MODES.map((m) => (
        <button key={m.id} role="radio" aria-checked={mode === m.id} title={m.title}
          onClick={() => setSettings({ mode: m.id })}
          className={`min-h-9 rounded-md px-2.5 font-medium ${mode === m.id ? 'bg-white shadow-sm dark:bg-stone-600' : 'text-stone-600 dark:text-stone-300'}`}>
          {m.label}
        </button>
      ))}
    </div>
  )
}
