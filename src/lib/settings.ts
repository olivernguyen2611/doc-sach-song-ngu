import { useSyncExternalStore } from 'react'
import type { TtsLang } from './tts'

export type ReadMode = 'bi' | 'en' | 'vi'
export type Theme = 'auto' | 'light' | 'dark'
export interface Settings { mode: ReadMode; fontSize: number; theme: Theme; showVocab: boolean; wordColors: boolean; ttsRate: number; ttsLang: TtsLang }

const KEY = 'dssn-settings'
const DEFAULTS: Settings = { mode: 'bi', fontSize: 17, theme: 'auto', showVocab: true, wordColors: true, ttsRate: 1, ttsLang: 'en' }

let current: Settings = { ...DEFAULTS, ...safeParse(localStorage.getItem(KEY)) }
const listeners = new Set<() => void>()

function safeParse(s: string | null): Partial<Settings> {
  try { return s ? (JSON.parse(s) as Partial<Settings>) : {} } catch { return {} }
}

export function applyTheme(t: Theme = current.theme) {
  const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
}

/** Đọc cài đặt hiện tại ngoài React (vd trong callback đọc to). */
export function getSettings() { return current }

export function setSettings(p: Partial<Settings>) {
  current = { ...current, ...p }
  localStorage.setItem(KEY, JSON.stringify(current))
  applyTheme()
  listeners.forEach((l) => l())
}

export function useSettings(): Settings {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l) },
    () => current,
  )
}

matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme())
