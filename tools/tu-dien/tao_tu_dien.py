#!/usr/bin/env python3
"""Tạo từ điển Anh–Việt rút gọn, chia nhỏ theo 2 chữ cái đầu, cho app tra từ khi đọc.

Nguồn: skypediacode/english-vietnamese-dictionary (CC BY-SA 4.0), bản gốc MinhQND Dictionary.
Dùng: python3 tao_tu_dien.py dictionary_en_vi.db public/dict
Đầu ra: public/dict/<xx>.json = {"word": ["ipa", [["pos","nghĩa"], ...]]}  (tối đa 4 nghĩa, chỉ từ đơn)
"""
import json, re, sqlite3, sys
from collections import defaultdict
from pathlib import Path

POS = {'N': 'n', 'noun': 'n', 'V': 'v', 'verb': 'v', 'A': 'adj', 'adj': 'adj', 'D': 'adv', 'adv': 'adv',
       'E': 'prep', 'C': 'conj', 'P': 'pron', 'pron': 'pron', 'O': 'int', 'M': 'num', 'Z': 'affix',
       'prefix': 'prefix', 'X': '', 'S': '', 'abbrev': 'abbr', 'phrase': '', 'idiom': '', 'name': ''}


def key(w):
    k = re.sub(r'[^a-z]', '', w.lower())[:2]
    return (k + '_')[:2] if k else '__'


def main(db, out):
    c = sqlite3.connect(db)
    ipa = {}
    for w, p, region in c.execute('SELECT w.word, p.ipa, p.region FROM pronunciations p JOIN words w ON w.id=p.word_id ORDER BY p.id'):
        if w not in ipa or (region or '').lower() in ('us', 'name', 'general-american'):
            ipa[w] = p
    senses = defaultdict(list)
    for w, pos, d in c.execute('SELECT w.word, d.pos, d.definition FROM words w JOIN word_definitions wd ON wd.word_id=w.id '
                               'JOIN definitions d ON d.id=wd.definition_id ORDER BY wd.id'):
        if ' ' in w or not re.fullmatch(r"[A-Za-z][A-Za-z'\-]*", w):
            continue
        d = re.sub(r'\s+', ' ', d).strip().rstrip('.').strip()
        if not d:
            continue
        d = d[0].lower() + d[1:] if not d[:2].isupper() else d
        lst = senses[w]
        if len(lst) < 4 and all(d != x[1] for x in lst):
            lst.append([POS.get(pos, ''), d])
    bs = Path(__file__).with_name('bo-sung.txt')
    for line in bs.read_text(encoding='utf-8').splitlines():
        if not line.strip() or line.startswith('#'):
            continue
        w, p, pos, defs = [x.strip() for x in line.split('|', 3)]
        ipa[w] = p
        senses[w] = [[pos, d.strip()] for d in defs.split(';') if d.strip()] + [x for x in senses.get(w, []) if x[1] not in defs][:2]
    shards = defaultdict(dict)
    for w, lst in senses.items():
        shards[key(w)][w] = [ipa.get(w, ''), lst]
    o = Path(out); o.mkdir(parents=True, exist_ok=True)
    total = 0
    for k, d in shards.items():
        t = json.dumps(d, ensure_ascii=False, separators=(',', ':'))
        (o / f'{k}.json').write_text(t, encoding='utf-8'); total += len(t.encode())
    (o / 'LICENSE.txt').write_text(
        'Dữ liệu từ điển trong thư mục này rút gọn từ "English–Vietnamese Dictionary" của Skypedia\n'
        '(https://github.com/skypediacode/english-vietnamese-dictionary), dựa trên MinhQND Dictionary\n'
        '(https://github.com/minhqnd/dictionary; nguồn Wiktionary, vntk/dictionary, Hồ Ngọc Đức).\n'
        'Giấy phép: CC BY-SA 4.0 – https://creativecommons.org/licenses/by-sa/4.0/\n'
        'Bổ sung: các từ trong tools/tu-dien/bo-sung.txt (từ y khoa, tự soạn, cùng giấy phép).\n'
        'Thay đổi: chỉ giữ từ đơn, tối đa 4 nghĩa/từ, bỏ câu ví dụ, chia tệp theo 2 chữ cái đầu.\n', encoding='utf-8')
    print(f'{sum(len(d) for d in shards.values())} từ, {len(shards)} tệp, {total/1e6:.1f} MB')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
