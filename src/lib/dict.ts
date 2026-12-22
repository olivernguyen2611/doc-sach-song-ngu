// Tra từ Anh–Việt cho mọi từ khi đọc (dữ liệu public/dict, CC BY-SA 4.0).

export interface Sense { pos: string; def: string }
export interface DictEntry { word: string; ipa: string; senses: Sense[] }

type Shard = Record<string, [string, [string, string][]]>
const ROOT = `${import.meta.env.BASE_URL}dict/`
const shards = new Map<string, Promise<Shard>>()

function key(w: string) {
  const k = w.toLowerCase().replace(/[^a-z]/g, '').slice(0, 2)
  return k ? (k + '_').slice(0, 2) : '__'
}

function shard(k: string): Promise<Shard> {
  let p = shards.get(k)
  if (!p) {
    p = fetch(`${ROOT}${k}.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
    shards.set(k, p)
  }
  return p
}

const IRREGULAR: Record<string, string> = {
  was: 'be', were: 'be', is: 'be', are: 'be', been: 'be', has: 'have', had: 'have', did: 'do', does: 'do',
  made: 'make', laid: 'lay', born: 'bear', spoke: 'speak', best: 'good', better: 'good', worse: 'bad', worst: 'bad',
  found: 'find', became: 'become', began: 'begin', begun: 'begin', gave: 'give', given: 'give', took: 'take',
  taken: 'take', led: 'lead', left: 'leave', held: 'hold', known: 'know', knew: 'know', shown: 'show', seen: 'see',
  saw: 'see', thought: 'think', brought: 'bring', felt: 'feel', kept: 'keep', meant: 'mean', wrote: 'write',
  written: 'write', arose: 'arise', arisen: 'arise', grew: 'grow', grown: 'grow', drawn: 'draw', drew: 'draw',
  lain: 'lie', lay: 'lie', put: 'put', set: 'set', cut: 'cut', men: 'man', women: 'woman', children: 'child',
  feet: 'foot', teeth: 'tooth', data: 'datum', criteria: 'criterion', phenomena: 'phenomenon', bases: 'basis',
  diagnoses: 'diagnosis', analyses: 'analysis', foramina: 'foramen', lumina: 'lumen', crura: 'crus', ossa: 'os',
}

const RULES: [string, string][] = [
  ['ies', 'y'], ['ied', 'y'], ['ier', 'y'], ['iest', 'y'], ['ily', 'y'], ['ves', 'f'], ['ices', 'ex'], ['ices', 'ix'],
  ['ses', 'sis'], ['es', ''], ['s', ''], ['ed', ''], ['ed', 'e'], ['ing', ''], ['ing', 'e'], ['ally', 'al'], ['ly', ''],
  ['er', ''], ['er', 'e'], ['est', ''], ['est', 'e'], ['ae', 'a'], ['i', 'us'], ['a', 'um'], ['ization', 'ize'], ['ation', 'ate'],
]

export function lemmaCandidates(raw: string): string[] {
  const w = raw.replace(/’/g, "'").replace(/'s$/i, '')
  const l = w.toLowerCase()
  const out = [w, l]
  if (IRREGULAR[l]) out.push(IRREGULAR[l])
  for (const [a, b] of RULES) {
    if (l.endsWith(a) && l.length - a.length >= 2) {
      const s = l.slice(0, -a.length) + b
      out.push(s)
      if (['ed', 'ing', 'er', 'est'].includes(a) && b === '' && s.length >= 3 && s.at(-1) === s.at(-2)) out.push(s.slice(0, -1))
    }
  }
  return [...new Set(out)]
}

/** Tra từ (có tự đưa về dạng gốc; từ nối gạch thì thử cả từ rồi từng phần). */
export async function lookup(raw: string): Promise<DictEntry[]> {
  const tryOne = async (w: string): Promise<DictEntry | null> => {
    for (const c of lemmaCandidates(w)) {
      const s = await shard(key(c))
      const e = s[c]
      if (e) return { word: c, ipa: e[0], senses: e[1].map(([pos, def]) => ({ pos, def })) }
    }
    return null
  }
  const whole = await tryOne(raw)
  if (whole) return [whole]
  if (raw.includes('-')) {
    const parts = await Promise.all(raw.split('-').filter((p) => p.length > 1).map(tryOne))
    return parts.filter(Boolean) as DictEntry[]
  }
  return []
}

export const POS_VI: Record<string, string> = {
  n: 'danh từ', v: 'động từ', adj: 'tính từ', adv: 'phó từ', prep: 'giới từ', conj: 'liên từ', pron: 'đại từ',
  int: 'thán từ', num: 'số từ', affix: 'phụ tố', prefix: 'tiền tố', abbr: 'viết tắt',
}
