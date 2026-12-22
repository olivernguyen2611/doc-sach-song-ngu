import { useCallback, useEffect, useRef, useState } from 'react'
import { getSettings, setSettings, useSettings } from '../lib/settings'
import { hasVietnameseVoice, pickVoice, speechText, type TtsLang } from '../lib/tts'
import type { Sentence } from '../lib/types'

const RATES = [0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.25, 1.5]

interface Props {
  sentences: Sentence[]
  /** Câu bắt đầu khi bấm phát lần đầu (câu đầu tiên đang thấy trên màn hình). */
  startAt: () => number
  onSentence: (sid: string | null) => void
  onClose: () => void
}

/** Thanh nghe cả bài: đọc lần lượt từng câu, tô câu đang đọc, chỉnh tốc độ. */
export function Player({ sentences, startAt, onSentence, onClose }: Props) {
  const { ttsRate, ttsLang } = useSettings()
  const [idx, setIdx] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const token = useRef(0)
  const viOk = hasVietnameseVoice()

  const stop = useCallback(() => {
    token.current++
    speechSynthesis.cancel()
    setPlaying(false)
  }, [])

  // Hàm đọc lấy dữ liệu mới nhất qua ref, nên đổi tốc độ/ngôn ngữ áp dụng ngay cho câu kế tiếp.
  const latest = useRef({ sentences, onSentence })
  useEffect(() => { latest.current = { sentences, onSentence } }, [sentences, onSentence])
  const playRef = useRef<(i: number) => void>(() => {})
  useEffect(() => {
    playRef.current = (i: number) => {
      const { sentences: list, onSentence: mark } = latest.current
      if (i < 0 || i >= list.length) { stop(); setIdx(null); mark(null); return }
      const { ttsLang: lang, ttsRate: rate } = getSettings()
      const my = ++token.current
      speechSynthesis.cancel()
      const s = list[i]
      setIdx(i); setPlaying(true); mark(s.id)
      const parts: [string, 'en' | 'vi'][] = []
      if (lang !== 'vi') parts.push([speechText(s.en), 'en'])
      if (lang !== 'en' && s.vi !== s.en) parts.push([speechText(s.vi), 'vi'])
      const queue = parts.filter(([t]) => t)
      if (!queue.length) { playRef.current(i + 1); return }
      queue.forEach(([text, l], k) => {
        const u = new SpeechSynthesisUtterance(text)
        u.lang = l === 'en' ? 'en-US' : 'vi-VN'
        const v = pickVoice(l)
        if (v) u.voice = v
        u.rate = rate
        if (k === queue.length - 1) {
          // Chrome cũng gọi onend/onerror khi huỷ; token cũ thì bỏ qua.
          u.onend = () => { if (token.current === my) playRef.current(i + 1) }
          u.onerror = (e) => { if (token.current === my && e.error !== 'interrupted' && e.error !== 'canceled') playRef.current(i + 1) }
        }
        speechSynthesis.speak(u)
      })
    }
  }, [stop])
  const play = (i: number) => playRef.current(i)

  /** Đổi cài đặt; đang đọc thì đọc lại câu hiện tại theo cài đặt mới. */
  function change(p: Parameters<typeof setSettings>[0]) {
    setSettings(p)
    if (playing && idx !== null) play(idx)
  }

  useEffect(() => () => { token.current++; speechSynthesis.cancel(); latest.current.onSentence(null) }, [])

  return (
    <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t border-stone-200 bg-white/95 px-2 py-1.5 backdrop-blur dark:border-stone-800 dark:bg-stone-950/95">
      <div className="mx-auto flex max-w-3xl items-center gap-1">
        <button className="btn-icon" aria-label="Câu trước" disabled={idx === null || idx === 0} onClick={() => play((idx ?? 0) - 1)}>⏮</button>
        {playing
          ? <button className="btn-icon text-xl" aria-label="Tạm dừng" onClick={stop}>⏸</button>
          : <button className="btn-icon text-xl" aria-label="Đọc" onClick={() => play(idx ?? startAt())}>▶</button>}
        <button className="btn-icon" aria-label="Câu sau" disabled={idx === null || idx >= sentences.length - 1} onClick={() => play((idx ?? -1) + 1)}>⏭</button>
        <div className="min-w-0 flex-1 truncate px-1 text-center text-xs text-stone-500">
          {idx === null ? 'Từ câu đầu màn hình' : `${idx + 1}/${sentences.length}`}
        </div>
        <select className="input min-h-11 px-1 text-sm" aria-label="Ngôn ngữ đọc" value={ttsLang}
          onChange={(e) => change({ ttsLang: e.target.value as TtsLang })}>
          <option value="en">EN</option>
          <option value="vi" disabled={!viOk}>VI</option>
          <option value="both" disabled={!viOk}>EN+VI</option>
        </select>
        <select className="input min-h-11 px-1 text-sm tabular-nums" aria-label="Tốc độ đọc" value={ttsRate}
          onChange={(e) => change({ ttsRate: +e.target.value })}>
          {RATES.map((r) => <option key={r} value={r}>{r}×</option>)}
        </select>
        <button className="btn-icon" aria-label="Tắt nghe bài" onClick={() => { stop(); onSentence(null); onClose() }}>✕</button>
      </div>
      {!viOk && ttsLang === 'en' && <div className="mx-auto max-w-3xl text-center text-[11px] text-stone-500">Máy chưa có giọng tiếng Việt nên chỉ đọc được tiếng Anh.</div>}
    </div>
  )
}
