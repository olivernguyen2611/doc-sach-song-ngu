#!/usr/bin/env python3
"""Gắn từ vựng từ file từ vựng chủ vào các bài JSON của một sách.

Dùng: python3 them_tu_vung.py <books_dir> <book_id> <tu-vung.txt> [--toi-da 40] [--bao-cao]

- Mỗi bài nhận các thuật ngữ có mặt trong câu tiếng Anh (bỏ câu tài liệu tham khảo).
- occurrences: tối đa 3 câu, ưu tiên câu dò được cả vi_surface.
- Thuật ngữ dài (cụm) ưu tiên; thuật ngữ ngắn nằm trọn trong cụm dài ở cùng vị trí thì không tính.
- --bao-cao: liệt kê thuật ngữ không xuất hiện ở đâu và lần không dò được nghĩa Việt.
"""
import argparse, json, re
from pathlib import Path

TAG = re.compile(r'</?[a-z]+>')
POS_MORPH = {'p': 'prefix', 'r': 'root', 's': 'suffix'}


def slug(s):
    import unicodedata
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')


def load_master(path):
    out = []
    for line in Path(path).read_text(encoding='utf-8').splitlines():
        if not line.strip() or line.startswith('#'):
            continue
        f = [x.strip() for x in line.split('|')]
        f += [''] * (9 - len(f))
        term, pos, ipa, vi, cat, lvl, abbr, morph, defi = f[:9]
        vis = [v.strip() for v in vi.split('/') if v.strip()]
        v = {'id': slug(term), 'term': term, 'pos': pos, 'ipa': ipa, 'meaning_vi': vis[0],
             'category': cat, 'level': int(lvl)}
        if defi: v['definition_vi'] = defi
        if abbr: v['abbreviation'] = abbr
        if morph:
            v['morphology'] = [{'part': a, 'type': POS_MORPH[b], 'meaning_vi': c}
                               for a, b, c in (m.strip().split(':', 2) for m in morph.split(';') if m.strip())]
        out.append((v, vis))
    return out


def variants(term):
    w = term.split(' ')
    last = w[-1]
    forms = {last}
    if last.endswith('is'): forms.add(last[:-2] + 'es')
    if last.endswith('um'): forms.add(last[:-2] + 'a')
    if last.endswith('us') and last not in ('malleus', 'incus', 'meatus', 'tragus'): forms.add(last[:-2] + 'i')
    if last.endswith('a'): forms.add(last + 'e')
    if last.endswith('y'): forms.add(last[:-1] + 'ies')
    if last.endswith(('s', 'x', 'ch', 'sh')): forms.add(last + 'es')
    else: forms.add(last + 's')
    head = ' '.join(w[:-1])
    alts = '|'.join(re.escape(f) for f in sorted(forms, key=len, reverse=True))
    pre = (r'\s+'.join(re.escape(x).replace("'", "['’]") for x in w[:-1]) + r'\s+') if head else ''
    last_re = f'(?:{alts})'.replace("'", "['’]")
    return re.compile(rf'(?<![\w-]){pre}{last_re}(?![\w-])', re.I)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('books'); ap.add_argument('book_id'); ap.add_argument('master')
    ap.add_argument('--toi-da', type=int, default=40); ap.add_argument('--bao-cao', action='store_true')
    a = ap.parse_args()
    master = load_master(a.master)
    pats = [(v, vis, variants(v['term'])) for v, vis in master]
    pats.sort(key=lambda x: -len(x[0]['term']))
    used_any = set()
    miss_vi = []
    for lp in sorted((Path(a.books) / a.book_id).glob('*.json')):
        d = json.loads(lp.read_text(encoding='utf-8'))
        sents = [s for s in d['sentences'] if not s.get('no_translate')]
        taken = {s['id']: [] for s in sents}   # vùng đã thuộc cụm dài hơn
        found = []
        for v, vis, rx in pats:
            occ = []
            for s in sents:
                en = TAG.sub('', s['en'])
                for m in rx.finditer(en):
                    if any(m.start() < e and b < m.end() for b, e in taken[s['id']]):
                        continue
                    taken[s['id']].append((m.start(), m.end()))
                    vt = TAG.sub('', s['vi'])
                    vs = next((vt[i:i + len(x)] for x in vis for i in [vt.lower().find(x.lower())] if i >= 0), None)
                    o = {'sentence_id': s['id'], 'surface': m.group(0)}
                    if vs: o['vi_surface'] = vs
                    occ.append(o)
                    break
            if occ:
                total = len(occ)
                occ.sort(key=lambda o: 'vi_surface' not in o)
                if all('vi_surface' not in o for o in occ):
                    miss_vi.append((lp.stem, v['term'], occ[0]['sentence_id']))
                e = dict(v); e['occurrences'] = occ[:3]
                found.append((total, e))
        found.sort(key=lambda x: (-x[0], x[1]['level']))
        d['vocab'] = [e for _, e in found[:a.toi_da]]
        # sắp theo thứ tự xuất hiện đầu tiên trong bài
        order = {s['id']: i for i, s in enumerate(d['sentences'])}
        d['vocab'].sort(key=lambda e: order[e['occurrences'][0]['sentence_id']])
        for e in d['vocab']:
            e['occurrences'].sort(key=lambda o: order[o['sentence_id']])
            used_any.add(e['id'])
        lp.write_text(json.dumps(d, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
        print(f'{lp.stem}: {len(d["vocab"])} từ (dò thấy {len(found)})')
    if a.bao_cao:
        unused = [v['term'] for v, _ in master if v['id'] not in used_any]
        print('\nKhông xuất hiện:', ', '.join(unused) or '—')
        print('\nKhông dò được nghĩa Việt trong câu:')
        for m in miss_vi: print('  ', *m)


if __name__ == '__main__':
    main()
