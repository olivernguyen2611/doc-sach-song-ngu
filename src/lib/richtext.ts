// Phân tích câu có 5 thẻ <b> <i> <u> <sup> <sub> thành các đoạn chữ,
// rồi cắt theo vùng tô sáng thuật ngữ (tính trên chữ đã bỏ thẻ).

export type Mark = 'b' | 'i' | 'u' | 'sup' | 'sub'
const MARKS = new Set<Mark>(['b', 'i', 'u', 'sup', 'sub'])
const TAG_RE = /<\/?([a-zA-Z][a-zA-Z0-9]*)>/g

export interface Segment { text: string; marks: Mark[]; hl?: string }
export interface Range { start: number; end: number; id: string }

export function parseRich(src: string): Segment[] {
  const out: Segment[] = []
  const open: Mark[] = []
  let last = 0
  for (const m of src.matchAll(TAG_RE)) {
    const tag = m[1].toLowerCase() as Mark
    if (!MARKS.has(tag)) continue // thẻ lạ: giữ như chữ thường
    if (m.index > last) out.push({ text: src.slice(last, m.index), marks: [...open] })
    if (m[0][1] === '/') {
      const i = open.lastIndexOf(tag)
      if (i >= 0) open.splice(i, 1)
    } else open.push(tag)
    last = m.index + m[0].length
  }
  if (last < src.length) out.push({ text: src.slice(last), marks: [...open] })
  return out
}

export function plainText(src: string): string {
  return parseRich(src).map((s) => s.text).join('')
}

/** Tìm vị trí từng surface trong chữ đã bỏ thẻ. Bỏ vùng chồng lấn (giữ vùng dài hơn). */
export function findRanges(plain: string, items: { surface: string; id: string }[]): Range[] {
  const found: Range[] = []
  for (const { surface, id } of items) {
    if (!surface) continue
    let i = plain.indexOf(surface)
    if (i < 0) i = plain.toLowerCase().indexOf(surface.toLowerCase())
    if (i >= 0) found.push({ start: i, end: i + surface.length, id })
  }
  found.sort((a, b) => b.end - b.start - (a.end - a.start))
  const kept: Range[] = []
  for (const r of found) {
    if (!kept.some((k) => r.start < k.end && k.start < r.end)) kept.push(r)
  }
  return kept.sort((a, b) => a.start - b.start)
}

/** Cắt các đoạn theo vùng tô sáng; đoạn nằm trong vùng mang hl = id thuật ngữ. */
export function applyRanges(segs: Segment[], ranges: Range[]): Segment[] {
  if (!ranges.length) return segs
  const cuts = new Set<number>()
  for (const r of ranges) { cuts.add(r.start); cuts.add(r.end) }
  const out: Segment[] = []
  let pos = 0
  for (const s of segs) {
    const end = pos + s.text.length
    const pts = [pos, ...[...cuts].filter((c) => c > pos && c < end).sort((a, b) => a - b), end]
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k]
      const b = pts[k + 1]
      if (a === b) continue
      const r = ranges.find((x) => a >= x.start && b <= x.end)
      out.push({ text: s.text.slice(a - pos, b - pos), marks: s.marks, hl: r?.id })
    }
    pos = end
  }
  return out
}
