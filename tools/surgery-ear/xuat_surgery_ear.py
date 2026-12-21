#!/usr/bin/env python3
"""Xuất 1 chương Surgery of the Ear (bản dịch đã có) thành các file bài JSON cho app đọc sách.

Dùng:
  python3 -W ignore xuat_surgery_ear.py <goc.pdf> <offset_goc> <so_chuong> <books_dir> [--so-cau 60]

  goc.pdf     : PDF gốc (hoặc bản cắt), trang đầu của file = trang pdf <offset_goc> của sách gốc
  so_chuong   : 1, 2, ...  (đọc surgery-ear/lam/cNN.json + dich/cNN.txt + ban-dich/Chuong-NN_*.pdf)

Nguyên tắc:
- Thứ tự đọc theo cột (trái rồi phải), khối rộng cả trang làm mốc ngăn.
- Đoạn văn bị cắt qua cột/trang được nối lại (câu dở dang).
- Hình cắt từ BẢN DỊCH (đã dịch nhãn; hình bản quyền vẫn là hình gốc vì bản dịch giữ nguyên).
- Câu ghép 1–1 khi số câu Anh = số câu Việt; lệch thì giữ cả đoạn làm 1 "câu" và báo ra
  (sửa bằng file canh-cau/cNN.json: {"<block_id>": {"en": [..], "vi": [..]}}).
- Chia bài theo đề mục cấp 1, gộp đến khi đủ ~N câu.
- Từ vựng KHÔNG sinh ở đây (thêm bằng them_tu_vung.py).
"""
import argparse, glob, json, re, subprocess, sys, tempfile
from pathlib import Path

import pdfplumber
from PIL import Image

SE = Path('/mnt/project-files/surgery-ear')
CANH = Path(__file__).resolve().parent.parent / 'canh-cau'
BOOK_ID = 'surgery-ear-7e'
PDF_OFFSET = 21  # trang pdf = trang sách + 21


# ---------- văn bản ----------
def md_to_tags(s: str) -> str:
    s = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', s, flags=re.S)
    s = re.sub(r'(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])', r'<i>\1</i>', s, flags=re.S)
    s = re.sub(r'\^(.+?)\^', r'<sup>\1</sup>', s)
    s = re.sub(r'_\{(.+?)\}', r'<sub>\1</sub>', s)
    s = s.replace('<i>.</i>', '.').replace('<i>,</i>', ',')
    return s


def clean_en(s: str) -> str:
    s = s.replace('\n', ' ')
    s = re.sub(r'\[\s*([\d,–\-\s]+?)\s*\]', lambda m: '[' + re.sub(r'\s+', '', m.group(1)).replace(',', ', ') + ']', s)
    s = re.sub(r'\(\s+', '(', s)
    s = re.sub(r'\s+([).,;:])', r'\1', s)
    s = re.sub(r'(\w)- (\w)', r'\1-\2', s)  # "well- developed" (gạch nối ngắt dòng của từ ghép)
    s = re.sub(r'\s{2,}', ' ', s).strip()
    s = md_to_tags(s)
    s = re.sub(r'\s+(</?i>)?([.,;:])', r'\1\2', s).replace('<i></i>', '')
    s = re.sub(r'\s+(</[biu]>)', r'\1', s)
    return s


def clean_vi(s: str) -> str:
    s = re.sub(r'\s*\n\s*', ' ', s.strip())
    s = re.sub(r'\s{2,}', ' ', s)
    return md_to_tags(s)


ABBR = r'(?:Fig|Figs|al|e\.g|i\.e|Dr|St|vs|approx|No|Ref|cf|ca|Jr|Sr|Mt|Prof|Inc|Co|Ltd|resp|ed|eds|vol|pp|[A-Z]|Tab|Eq|TS|BS|PGS|GS|ThS|v\.v)'
SPLIT_RE = re.compile(r'(?<=[.?!…])(?:</[biu]>|</sup>|["”’)\]]|\[\d[\d,\s–-]*\])*\s+(?=[A-ZÀ-Ỹ“"(\[<•0-9ĐÂĂÊÔƠƯ])')


def split_sentences(s: str) -> list[str]:
    out, buf = [], ''
    pos = 0
    for m in SPLIT_RE.finditer(s):
        piece = s[pos:m.end()]
        cand = (buf + piece)
        before = s[:m.start()]
        # Không ngắt sau chữ viết tắt / chữ cái tắt tên / số thứ tự "1."
        tail = re.search(r'(\S+)$', re.sub(r'(?:</?[a-z]+>|["”’)\]]|\[\d[\d,\s–-]*\])+$', '', before))
        tok = re.sub(r'^(?:<[a-z]+>|[(“"])+', '', tail.group(1)) if tail else ''
        if re.fullmatch(rf'{ABBR}\.', tok) or re.fullmatch(r'\d{1,2}\.', tok) and not re.search(r'\.\s*$', before[:-len(tok)] if tok else ''):
            buf = cand
        else:
            out.append(cand.strip()); buf = ''
        pos = m.end()
    rest = (buf + s[pos:]).strip()
    if rest:
        out.append(rest)
    return [x for x in out if x]


def _anchors(t):
    t = re.sub(r'<[^>]+>', '', t)
    return set(re.findall(r'\[[\d,\s–-]+\]|\d+(?:[.,]\d+)?', t))


def align(ens, vis, ratio=1.15):
    """Ghép câu kiểu Gale–Church: cho phép 1–1, 1–2, 2–1, 1–3, 3–1, 2–2. Trả về list (en, vi)."""
    import math
    n, m = len(ens), len(vis)
    INF = float('inf')
    D = [[INF] * (m + 1) for _ in range(n + 1)]
    B = [[None] * (m + 1) for _ in range(n + 1)]
    D[0][0] = 0
    moves = [(1, 1, 0), (1, 2, 2.5), (2, 1, 2.5), (1, 3, 5), (3, 1, 5), (2, 2, 4)]
    for i in range(n + 1):
        for j in range(m + 1):
            if D[i][j] == INF:
                continue
            for di, dj, pen in moves:
                a, b = i + di, j + dj
                if a > n or b > m:
                    continue
                e = ' '.join(ens[i:a]); v = ' '.join(vis[j:b])
                le, lv = len(re.sub(r'<[^>]+>', '', e)) + 1, len(re.sub(r'<[^>]+>', '', v)) + 1
                c = abs(math.log(lv / (le * ratio))) * 4 + pen
                ae, av = _anchors(e), _anchors(v)
                c += len(ae ^ av) * 1.5
                if D[i][j] + c < D[a][b]:
                    D[a][b] = D[i][j] + c; B[a][b] = (i, j)
    out, i, j = [], n, m
    while (i, j) != (0, 0):
        pi, pj = B[i][j]
        out.append((' '.join(ens[pi:i]), ' '.join(vis[pj:j])))
        i, j = pi, pj
    return out[::-1]


def ends_sentence(t: str) -> bool:
    t = re.sub(r'(?:</?[a-z]+>|\[\d[\d,\s–-]*\]|\s)+$', '', t)
    return bool(re.search(r'[.?!:”"’)]$', t))


# ---------- đọc dữ liệu ----------
def read_dich(path: Path) -> dict[str, str]:
    tr, cur = {}, None
    for line in path.read_text(encoding='utf-8').splitlines():
        m = re.match(r'^@(\d+\.\d+)\b(.*)$', line)
        if m:
            cur = m.group(1)
            tr[cur] = ''
            continue
        if line.startswith('@'):
            cur = None
            continue
        if cur is not None:
            tr[cur] += line + '\n'
    return {k: v.strip() for k, v in tr.items() if v.strip()}


def is_full(x0, x1):
    return x1 - x0 > 300


def boxes_touch(a, b, m=6):
    return not (a[2] + m < b[0] or b[2] + m < a[0] or a[3] + m < b[1] or b[3] + m < a[1])


def union(a, b):
    return (min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3]))


def page_graphics(pg, blocks):
    """Cụm đồ hoạ (ảnh + nét vẽ + nhãn chữ sans nhỏ) trên trang."""
    items = []
    for im in pg.images:
        if (im['x1'] - im['x0']) * (im['bottom'] - im['top']) > 400 and im['top'] > 45:
            items.append((im['x0'], im['top'], im['x1'], im['bottom']))
    for c in pg.curves + pg.rects:
        w, h = c['x1'] - c['x0'], c['bottom'] - c['top']
        if c['top'] < 52 or (w > 480 and h < 2):
            continue
        items.append((c['x0'], c['top'], c['x1'], c['bottom']))
    for ln in pg.lines:
        if ln['top'] < 52 or ln['x1'] - ln['x0'] > 480:
            continue
        items.append((ln['x0'], ln['top'], ln['x1'], ln['bottom']))
    for b in blocks:
        if b['fam'] == 'sans' and b['size'] < 11 and b['top'] > 52 and b['top'] < 720:
            items.append((b['x0'], b['top'], b['x1'], b['bottom']))
    clusters = []
    for it in items:
        merged = True
        cur = it
        while merged:
            merged = False
            for c in clusters:
                if boxes_touch(c, cur):
                    clusters.remove(c); cur = union(c, cur); merged = True
                    break
        clusters.append(cur)
    # cụm có ảnh/nét đủ lớn mới là hình
    return [c for c in clusters if (c[2] - c[0]) > 40 and (c[3] - c[1]) > 30]


def assign_figure(cap, clusters):
    """Chọn cụm đồ hoạ gần chú thích nhất (thường ở trên hoặc bên cạnh)."""
    best, bd = None, 1e9
    cx = (cap['x0'], cap['top'], cap['x1'], cap['bottom'])
    for c in clusters:
        if c[3] <= cx[1] + 4:            # ở trên
            d = cx[1] - c[3]
        elif c[0] >= cx[2] - 4:           # ở bên phải
            d = (c[0] - cx[2]) + max(0, c[1] - cx[1]) * 0.5
        elif c[2] <= cx[0] + 4:           # bên trái
            d = (cx[0] - c[2]) + max(0, c[1] - cx[1]) * 0.5
        else:
            continue
        if d < bd:
            bd, best = d, c
    return best if bd < 160 else None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('goc'); ap.add_argument('offset', type=int); ap.add_argument('chuong', type=int)
    ap.add_argument('books'); ap.add_argument('--so-cau', type=int, default=60)
    ap.add_argument('--bo-hinh-ben-thu-ba', action='store_true',
                    help='không xuất hình của bên thứ ba (Courtesy/permission…) – dùng khi đưa lên repo công khai')
    a = ap.parse_args()
    nn = f'{a.chuong:02d}'
    lam = json.loads((SE / f'lam/c{nn}.json').read_text(encoding='utf-8'))
    tr = read_dich(SE / f'dich/c{nn}.txt')
    canh_path = CANH / f'c{nn}.json'
    canh = json.loads(canh_path.read_text(encoding='utf-8')) if canh_path.exists() else {}
    bandich = sorted(glob.glob(str(SE / f'ban-dich/Chuong-{nn}_*.pdf')))[0]
    goc = pdfplumber.open(a.goc)
    book_dir = Path(a.books) / BOOK_ID
    (book_dir / 'images').mkdir(parents=True, exist_ok=True)

    n_trang = len(lam)
    with pdfplumber.open(bandich) as bd:
        bd_first = len(bd.pages) - n_trang  # các trang đầu: ghi công / trang Phần
    tmp = Path(tempfile.mkdtemp())

    chap_title_en = chap_title_vi = None
    items = []  # mục theo thứ tự đọc: dict(kind=..., ...)
    in_refs = False
    fig_n = 0

    for pi, p in enumerate(lam):
        pno = p['page']
        pg = goc.pages[pno - a.offset]
        blocks = p['blocks']
        clusters = page_graphics(pg, blocks)
        used_cl = set()
        page_items = []
        for b in blocks:
            bid, t = b['id'], b['text']
            if b['top'] < 50 or b['top'] > 720 and b['size'] <= 8.5 and not t.startswith('**'):
                continue  # đầu trang, số trang, chân trang
            if b['size'] >= 15 and b['color'] == '#006db7':
                if b['size'] < 20:
                    chap_title_en = clean_en(t); chap_title_vi = clean_vi(tr.get(bid, t))
                continue
            vi = tr.get(bid)
            if t.strip() == 'References' and b['fam'] == 'sans':
                in_refs = True
                continue
            if in_refs or re.match(r'^\d+\.\s', t) and b['size'] < 9 and not vi:
                if b['fam'] == 'serif' and b['size'] < 9 and not t.startswith('**Open Access') and not t.startswith('The images or other'):
                    page_items.append(dict(kind='ref', key=(b['x0'], b['top']), x0=b['x0'], x1=b['x1'], top=b['top'], text=t))
                continue
            if vi in (None, '-'):
                continue
            cxm, cym = (b['x0'] + b['x1']) / 2, (b['top'] + b['bottom']) / 2
            if b['fam'] == 'sans' and b['size'] < 11 and any(c[0] <= cxm <= c[2] and c[1] <= cym <= c[3] for c in clusters):
                continue  # nhãn trong hình
            if vi == '=':
                vi = t
            kind = 'para'
            if b['fam'] == 'sans' and b['w'] >= 700 and b['size'] >= 10.5:
                kind = 'h1' if b['size'] >= 11.3 else 'h2'
            elif t.startswith('**Fig'):
                kind = 'cap'
            elif t.startswith('**Table'):
                kind = 'tcap'
            elif b['size'] < 9.5:
                kind = 'small'   # tiếp nối chú thích hình / chú thích bảng
            elif re.match(r'^[•·▪–-]\s', t) or b.get('list') and re.match(r'^\d+\.\s', t):
                kind = 'li'
            it = dict(kind=kind, id=bid, x0=b['x0'], x1=b['x1'], top=b['top'], bottom=b['bottom'], en=t, vi=vi, page=pno)
            if kind == 'cap':
                cl = assign_figure(b, [c for c in clusters if c not in used_cl])
                if cl:
                    used_cl.add(cl)
                    fig_n += 1
                    it['fig'] = cl
            page_items.append(it)

        # Thứ tự đọc: khối rộng cả trang làm mốc ngăn; trong mỗi dải: cột trái rồi cột phải.
        def top_of(x):
            return x['fig'][1] if 'fig' in x and x['fig'][1] < x['top'] and is_full(x['fig'][0], x['fig'][2]) else x['top']
        fulls = sorted([x for x in page_items if is_full(x['x0'], x['x1']) or ('fig' in x and is_full(x['fig'][0], x['fig'][2]))], key=top_of)
        rest = [x for x in page_items if x not in fulls]
        order = []
        prev = -1
        for f in fulls + [None]:
            lim = top_of(f) if f else 1e9
            band = [x for x in rest if prev <= x['top'] < lim]
            order += sorted([x for x in band if x['x0'] < 297], key=lambda x: x['top'])
            order += sorted([x for x in band if x['x0'] >= 297], key=lambda x: x['top'])
            if f:
                order.append(f); prev = lim
        items.append(dict(kind='page', page=pno - PDF_OFFSET))
        items += order

        # cắt hình từ bản dịch
        for x in order:
            if 'fig' in x:
                x0, y0, x1, y1 = x['fig']
                m = 4
                idx = bd_first + pi + 1
                out = tmp / f'p{idx}'
                if not (tmp / f'p{idx}.png').exists():
                    subprocess.run(['pdftoppm', '-r', '216', '-f', str(idx), '-l', str(idx), '-png', '-singlefile', bandich, str(out)], check=True)
                im = Image.open(tmp / f'p{idx}.png')
                s = 216 / 72
                mx = 14  # nhãn dịch thường dài hơn nhãn gốc
                crop = im.crop((max(36, x0 - mx) * s, max(50, y0 - m) * s, min(559, x1 + mx) * s, min(im.height / s, y1 + m) * s))
                crop.thumbnail((1600, 1600))
                x['img_crop'] = crop

    # ---------- dựng bài ----------
    lessons = []
    cur = None
    sent_total = 0

    def new_lesson():
        return dict(blocks=[], sentences=[], pages=[], fig=0, bn=0, sn=0, title_en=None, title_vi=None)

    def add_sents(L, en, vi, bid):
        """Tách câu & ghép 1–1; trả về danh sách id câu."""
        ov = canh.get(bid)
        if ov:
            ens, vis = ov['en'], ov['vi']
        else:
            ens, vis = split_sentences(en), split_sentences(vi)
        if len(ens) != len(vis):
            pairs = align(ens, vis)
            mism.append((bid, len(ens), len(vis), len(pairs)))
        else:
            pairs = list(zip(ens, vis))
        ids = []
        for e, v in pairs:
            L['sn'] += 1
            sid = f"s{L['sn']}"
            L['sentences'].append({'id': sid, 'en': e, 'vi': v})
            ids.append(sid)
        return ids

    def bid(L):
        L['bn'] += 1
        return f"b{L['bn']}"

    mism = []
    n_bo = []
    pending_page = cur_page = None
    refs = []
    last_para = None   # (lesson, block) để nối đoạn
    last_cap = None
    last_list = None

    # gom đoạn nối trước (để tách câu trên đoạn hoàn chỉnh)
    merged = []
    for x in items:
        if x['kind'] in ('para', 'li', 'small'):
            tgt = None
            starts_lower = bool(re.match(r'^[a-z(\[]', x['en'].lstrip('*'))) and not re.match(r'^[a-z]\)', x['en'])
            if x['kind'] == 'small':
                tgt = next((m for m in reversed(merged) if m['kind'] in ('cap', 'tcap')), None)
                if tgt and tgt.get('small_done'):
                    tgt = None
            else:
                prevp = next((m for m in reversed(merged) if m['kind'] in ('para', 'li')), None)
                if prevp and (not ends_sentence(prevp['en']) or starts_lower):
                    tgt = prevp
            if tgt:
                sep = '' if tgt['en'].endswith('-') and starts_lower and not re.search(r'\w-\w+-$', tgt['en']) else ' '
                if sep == '' and re.search(r'(?:well|non|self|co|re|pre|post|semi|multi|sub|inter|intra|long|short|high|low|full|first|second|third)-$', tgt['en'], re.I):
                    tgt['en'] += x['en']
                elif sep == '':
                    tgt['en'] = tgt['en'][:-1] + x['en']
                else:
                    tgt['en'] += ' ' + x['en']
                tgt['vi'] += ' ' + x['vi']
                continue
            if x['kind'] == 'small':
                x['kind'] = 'para'
        if x['kind'] == 'ref':
            refs.append(x['text'])
            continue
        merged.append(x)

    remain = [0] * (len(merged) + 1)
    for i in range(len(merged) - 1, -1, -1):
        remain[i] = remain[i + 1] + (len(split_sentences(merged[i]['en'])) if merged[i]['kind'] not in ('page',) else 0)
    for xi, x in enumerate(merged):
        k = x['kind']
        if k == 'page':
            pending_page = str(x['page']); cur_page = pending_page
            continue
        if k in ('h1', 'h2') and (cur is None or len(cur['sentences']) >= a.so_cau and remain[xi] >= a.so_cau // 2
                                   and (k == 'h1' or len(cur['sentences']) >= a.so_cau * 1.3)):
            cur = new_lesson(); lessons.append(cur)
            if not pending_page and cur_page:
                pending_page = cur_page
        if cur is None:
            cur = new_lesson(); lessons.append(cur)
        if pending_page:
            cur['blocks'].append({'id': bid(cur), 'type': 'page_marker', 'page': pending_page})
            cur['pages'].append(int(pending_page))
            pending_page = None
        en, vi = clean_en(x['en']), clean_vi(x['vi'])
        if cur['title_en'] is None and len(cur['blocks']) > 1 and k not in ('h1', 'h2'):
            cur['title_en'], cur['title_vi'] = chap_title_en, chap_title_vi
        if k in ('h1', 'h2'):
            if cur['title_en'] is None:
                cur['title_en'], cur['title_vi'] = re.sub(r'<[^>]+>', '', en), re.sub(r'<[^>]+>', '', vi)
            cur['blocks'].append({'id': bid(cur), 'type': 'heading', 'level': 1 if k == 'h1' else 2,
                                  'sentence_ids': add_sents(cur, en, vi, x['id'])})
            last_list = None
        elif k == 'cap' or k == 'tcap':
            ids = add_sents(cur, en, vi, x['id'])
            third = bool(re.search(r'Courtesy|permission|Reprinted|Reproduced|©', x['en']))
            if third and a.bo_hinh_ben_thu_ba:
                n_bo.append(x['id'])
                cur['blocks'].append({'id': bid(cur), 'type': 'paragraph', 'sentence_ids': ids})
            elif 'img_crop' in x:
                cur['fig'] += 1
                name = f"__L__-fig{cur['fig']}.webp"
                x['img_crop'].save(tmp / f"{x['id']}.webp", 'WEBP', quality=82)
                cur['blocks'].append({'id': bid(cur), 'type': 'figure', 'image': f'images/{name}', '_src': x['id'],
                                      'alt_vi': re.sub(r'<[^>]+>', '', vi)[:120], 'caption_sentence_ids': ids})
            else:
                print(f'[cảnh báo] không tìm được hình cho chú thích {x["id"]}', file=sys.stderr)
                cur['blocks'].append({'id': bid(cur), 'type': 'paragraph', 'sentence_ids': ids})
            last_list = None
        elif k == 'li':
            ent = re.sub(r'^[•·▪–-]\s*', '', en)
            vit = re.sub(r'^[•·▪–-]\s*', '', vi)
            if last_list is None or cur['blocks'][-1] is not last_list:
                last_list = {'id': bid(cur), 'type': 'list', 'ordered': False, 'items': []}
                cur['blocks'].append(last_list)
            last_list['items'].append({'sentence_ids': add_sents(cur, ent, vit, x['id'])})
        else:
            cur['blocks'].append({'id': bid(cur), 'type': 'paragraph', 'sentence_ids': add_sents(cur, en, vi, x['id'])})
            last_list = None

    # Tài liệu tham khảo: gắn vào bài cuối, sắp theo số
    if refs:
        entries, curref = [], None
        for r in refs:
            m = re.match(r'^(\d+)\.\s', r)
            if m:
                curref = [int(m.group(1)), r]; entries.append(curref)
            elif curref:
                curref[1] += ' ' + r
        entries.sort(key=lambda e: e[0])
        L = lessons[-1]
        L['blocks'].append({'id': bid(L), 'type': 'heading', 'level': 1, 'sentence_ids': add_sents(L, 'References', 'Tài liệu tham khảo', '_ref')})
        rb = {'id': bid(L), 'type': 'references', 'items': []}
        for _, r in entries:
            r = clean_en(re.sub(r'^\d+\.\s*', '', r))
            L['sn'] += 1
            sid = f"s{L['sn']}"
            L['sentences'].append({'id': sid, 'en': r, 'vi': r, 'no_translate': True})
            rb['items'].append({'sentence_ids': [sid]})
        L['blocks'].append(rb)

    # ---------- ghi file ----------
    out_files = []
    for i, L in enumerate(lessons, 1):
        lid = f'ch{nn}-l{i:02d}'
        for b in L['blocks']:
            if b['type'] == 'figure':
                src = tmp / f"{b.pop('_src')}.webp"
                b['image'] = b['image'].replace('__L__', lid)
                (book_dir / b['image']).write_bytes(src.read_bytes())
        if L['title_en'] is None:
            L['title_en'], L['title_vi'] = re.sub(r'<[^>]+>', '', chap_title_en), re.sub(r'<[^>]+>', '', chap_title_vi)
        old = book_dir / f'{lid}.json'
        vocab = json.loads(old.read_text(encoding='utf-8')).get('vocab', []) if old.exists() else []
        d = {
            'schema_version': 1, 'book_id': BOOK_ID, 'chapter_id': f'ch{nn}', 'lesson_id': lid,
            'title_en': L['title_en'], 'title_vi': L['title_vi'], 'specialty': 'ent',
            'source': {'pages': f"{min(L['pages'])}-{max(L['pages'])}" if L['pages'] else ''},
            'created_at': __import__('datetime').date.today().isoformat(),
            'blocks': L['blocks'], 'sentences': L['sentences'], 'vocab': vocab,
        }
        old.write_text(json.dumps(d, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
        out_files.append((lid, len(L['sentences']), d['source']['pages'], L['title_vi']))

    chap = {f'ch{nn}': {'title_en': re.sub(r'<[^>]+>', '', chap_title_en), 'title_vi': re.sub(r'<[^>]+>', '', chap_title_vi)}}
    cp = Path(a.books) / f'{BOOK_ID}-chuong.json'
    allc = json.loads(cp.read_text(encoding='utf-8')) if cp.exists() else {}
    allc.update(chap)
    cp.write_text(json.dumps(allc, ensure_ascii=False, indent=1), encoding='utf-8')

    print(f'Chương {nn}: {chap_title_vi}')
    for f in out_files:
        print(f'  {f[0]}: {f[1]} câu, tr. {f[2]} – {f[3]}')
    if n_bo:
        print(f'  Bỏ {len(n_bo)} hình bên thứ ba (chỉ giữ chú thích): {", ".join(n_bo)}')
    print(f'  Hình: {fig_n}. Đoạn lệch số câu (ghép gộp tự động): {len(mism)}')
    for m in mism:
        print(f'    {m[0]}: en {m[1]} / vi {m[2]} -> {m[3]} cặp')


if __name__ == '__main__':
    main()
