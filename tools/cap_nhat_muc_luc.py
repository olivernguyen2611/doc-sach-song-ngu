#!/usr/bin/env python3
"""Cập nhật books/index.json và books/glossary.json từ các file bài đã xuất.

Dùng: python3 cap_nhat_muc_luc.py books <book_id> "<title_en>" "<title_vi>" [chuong.json]

- chuong.json (tuỳ chọn): {"ch05": {"title_en": "...", "title_vi": "..."}, ...}
  Không có thì tên chương lấy từ title của bài đầu tiên trong chương.
- Không xoá bài cũ; thêm/cập nhật bài theo lesson_id, sắp tăng dần.
- glossary.json: thuật ngữ mới thì thêm; thuật ngữ đã có thì chỉ thêm bài vào
  "lessons" và BÁO nếu meaning_vi/ipa/term khác (không tự ghi đè).
"""
import json, sys
from pathlib import Path


def load(p, default):
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else default


def save(p, d):
    p.write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main(root, book_id, title_en, title_vi, chap_file=None):
    root = Path(root)
    chap_titles = load(Path(chap_file), {}) if chap_file else {}
    lessons = []
    for p in sorted((root / book_id).glob("*.json")):
        d = json.loads(p.read_text(encoding="utf-8"))
        lessons.append(d)

    # index.json
    idx = load(root / "index.json", {"schema_version": 1, "books": []})
    book = next((b for b in idx["books"] if b["id"] == book_id), None)
    if not book:
        book = {"id": book_id, "title_en": title_en, "title_vi": title_vi, "chapters": []}
        idx["books"].append(book)
    for d in lessons:
        cid = d["chapter_id"]
        ch = next((c for c in book["chapters"] if c["id"] == cid), None)
        if not ch:
            t = chap_titles.get(cid, {})
            ch = {"id": cid, "title_en": t.get("title_en", d["title_en"]),
                  "title_vi": t.get("title_vi", d["title_vi"]), "lessons": []}
            book["chapters"].append(ch)
        entry = {"id": d["lesson_id"], "title_en": d["title_en"], "title_vi": d["title_vi"],
                 "file": f"{book_id}/{d['lesson_id']}.json", "vocab_count": len(d["vocab"])}
        ch["lessons"] = [l for l in ch["lessons"] if l["id"] != d["lesson_id"]] + [entry]
        ch["lessons"].sort(key=lambda l: l["id"])
    book["chapters"].sort(key=lambda c: c["id"])
    save(root / "index.json", idx)

    # glossary.json
    g = load(root / "glossary.json", {"schema_version": 1, "terms": {}})
    conflicts = 0
    for d in lessons:
        ref = f"{book_id}/{d['lesson_id']}"
        for v in d["vocab"]:
            t = g["terms"].get(v["id"])
            if not t:
                g["terms"][v["id"]] = {k: v[k] for k in
                    ("term", "pos", "ipa", "meaning_vi", "abbreviation", "category", "level")
                    if k in v}
                g["terms"][v["id"]]["lessons"] = [ref]
                continue
            for k in ("term", "meaning_vi", "ipa"):
                if t.get(k) != v.get(k):
                    conflicts += 1
                    print(f"[lệch] {v['id']} ({ref}): {k} glossary='{t.get(k)}' bài='{v.get(k)}'")
            if ref not in t["lessons"]:
                t["lessons"].append(ref)
                t["lessons"].sort()
    g["terms"] = dict(sorted(g["terms"].items()))
    save(root / "glossary.json", g)
    print(f"index.json: {len(lessons)} bài của {book_id}; glossary.json: {len(g['terms'])} thuật ngữ; lệch: {conflicts}")
    sys.exit(1 if conflicts else 0)


if __name__ == "__main__":
    if len(sys.argv) < 5:
        sys.exit(__doc__)
    main(*sys.argv[1:6])
