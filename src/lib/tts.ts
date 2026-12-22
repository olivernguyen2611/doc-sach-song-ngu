// Đọc to bằng giọng có sẵn trên máy (Web Speech API), không gửi gì lên mạng.
import { plainText } from './richtext'

export type TtsLang = 'en' | 'vi' | 'both'

/** Chữ để đọc: bỏ thẻ, bỏ số trích dẫn [4], [5–7]. */
export function speechText(html: string) {
  return plainText(html).replace(/\s*\[\d+(?:\s*[–,-]\s*\d+)*\]/g, '').replace(/\s+/g, ' ').trim()
}

export function ttsSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

export function pickVoice(lang: 'en' | 'vi') {
  const vs = speechSynthesis.getVoices()
  const pref = lang === 'en' ? ['en-US', 'en-GB', 'en'] : ['vi-VN', 'vi']
  for (const p of pref) {
    const v = vs.find((x) => x.lang.replace('_', '-').toLowerCase().startsWith(p.toLowerCase()))
    if (v) return v
  }
  return undefined
}

export function hasVietnameseVoice() {
  return ttsSupported() && !!pickVoice('vi')
}
