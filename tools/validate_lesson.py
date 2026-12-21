#!/usr/bin/env python3
"""Kiểm tra file bài JSON trong books/ theo schema_version 1 (bố cục + từ vựng)."""
import json, re, sys, unicodedata
from pathlib import Path

REQ_LESSON = ["schema_version", "book_id", "chapter_id", "lesson_id",
              "title_en", "title_vi", "specialty", "blocks", "sentences", "vocab"]
REQ_VOCAB = ["id", "term", "pos", "ipa", "meaning_vi", "category", "level", "occurrences"]
BLOCK_TYPES = {"heading", "paragraph", "list", "table", "figure", "box", "quote",
               "page_marker", "references", "footnote"}
BOX_STYLES = {"key_point", "clinical_pearl", "warning", "note", "summary", "case"}
CATEGORIES = {"anatomy", "disease", "symptom", "sign", "procedure", "investigation",
              "drug", "instrument", "physiology", "microbiology", "academic"}
ALLOWED_TAGS = {"b", "i", "u", "sup", "sub"}
TAG_RE = re.compile(r"</?([a-zA-Z][a-zA-Z0-9]*)>")


def slug(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def strip_tags(t):
    return TAG_RE.sub("", t)


def check_tags(text, where, errs):
    for tag in TAG_RE.findall(text):
        if tag.lower() not in ALLOWED_TAGS:
            errs.append(f"{where}: thẻ <{tag}> không được phép")
    for tag in ALLOWED_TAGS:
        if text.count(f"<{tag}>") != text.count(f"</{tag}>"):
            errs.append(f"{where}: thẻ <{tag}> mở/đóng không khớp")


def walk(blocks, refs, block_ids, errs, book_dir):
    """Duyệt cây khối, gom mọi ID câu được trỏ tới vào refs."""
    for b in blocks:
        bid, t = b.get("id"), b.get("type")
        if not bid:
            errs.append(f"khối thiếu id (type={t})")
        elif bid in block_ids:
            errs.append(f"trùng block id {bid}")
        block_ids.add(bid)
        if t not in BLOCK_TYPES:
            errs.append(f"khối {bid}: type '{t}' không hợp lệ")
            continue
        for key in ("sentence_ids", "caption_sentence_ids", "title_sentence_ids",
                    "footnote_sentence_ids"):
            refs.extend(b.get(key, []))
        if t == "heading" and b.get("level") not in (1, 2, 3, 4):
            errs.append(f"khối {bid}: heading level phải 1–4")
        if t in ("list", "references"):
            if not b.get("items"):
                errs.append(f"khối {bid}: {t} không có items")
            for it in b.get("items", []):
                refs.extend(it.get("sentence_ids", []))
                walk(it.get("children", []), refs, block_ids, errs, book_dir)
        if t == "table":
            if not b.get("rows"):
                errs.append(f"khối {bid}: bảng không có hàng")
            for r in b.get("rows", []):
                for c in r.get("cells", []):
                    refs.extend(c.get("sentence_ids", []))
        if t == "figure":
            img = b.get("image")
            if not img:
                errs.append(f"khối {bid}: hình thiếu 'image'")
            elif not (book_dir / img).exists():
                errs.append(f"khối {bid}: không thấy file hình {img}")
            if not b.get("caption_sentence_ids"):
                errs.append(f"khối {bid}: hình thiếu chú thích")
        if t == "box":
            if b.get("style") not in BOX_STYLES:
                errs.append(f"khối {bid}: box style '{b.get('style')}' không hợp lệ")
            walk(b.get("children", []), refs, block_ids, errs, book_dir)
        if t == "page_marker" and not b.get("page"):
            errs.append(f"khối {bid}: page_marker thiếu 'page'")


def check_lesson(path, glossary):
    errs = []
    try:
        d = json.loads(path.read_text(encoding="utf-8"))
    except Exception as e:
        return [f"JSON lỗi: {e}"]
    for k in REQ_LESSON:
        if k not in d:
            errs.append(f"thiếu trường '{k}'")
    if errs:
        return errs
    if d["schema_version"] != 1:
        errs.append("schema_version phải là 1")

    sents = {}
    for s in d["sentences"]:
        sid = s.get("id")
        if sid in sents:
            errs.append(f"trùng sentence id {sid}")
        if not s.get("en") or not s.get("vi"):
            errs.append(f"câu {sid}: thiếu en/vi")
            continue
        check_tags(s["en"], f"câu {sid} (en)", errs)
        check_tags(s["vi"], f"câu {sid} (vi)", errs)
        sents[sid] = s

    refs = []
    walk(d["blocks"], refs, set(), errs, path.parent)
    for sid in set(refs):
        if sid not in sents:
            errs.append(f"khối trỏ tới câu {sid} không tồn tại")
    for sid in sents:
        n = refs.count(sid)
        if n != 1:
            errs.append(f"câu {sid} xuất hiện {n} lần trong bố cục (phải đúng 1)")

    vids = set()
    for v in d["vocab"]:
        vid = v.get("id", "?")
        for k in REQ_VOCAB:
            if k not in v:
                errs.append(f"từ {vid}: thiếu '{k}'")
        if vid in vids:
            errs.append(f"trùng vocab id {vid}")
        vids.add(vid)
        if "term" in v and slug(v["term"]) != vid:
            errs.append(f"từ {vid}: id phải là '{slug(v['term'])}'")
        if v.get("category") not in CATEGORIES:
            errs.append(f"từ {vid}: category '{v.get('category')}' không hợp lệ")
        if v.get("level") not in (1, 2, 3):
            errs.append(f"từ {vid}: level phải là 1, 2 hoặc 3")
        occ = v.get("occurrences") or []
        if not occ:
            errs.append(f"từ {vid}: occurrences rỗng")
        for o in occ:
            s = sents.get(o.get("sentence_id"))
            if not s:
                errs.append(f"từ {vid}: câu {o.get('sentence_id')} không tồn tại")
                continue
            sf = o.get("surface")
            if not sf or sf not in strip_tags(s["en"]):
                errs.append(f"từ {vid}: '{sf}' không có trong câu {s['id']} (en)")
            vsf = o.get("vi_surface")
            if vsf and vsf not in strip_tags(s["vi"]):
                errs.append(f"từ {vid}: '{vsf}' không có trong câu {s['id']} (vi)")
        g = glossary.get(vid)
        if g and g.get("meaning_vi") != v.get("meaning_vi"):
            errs.append(f"từ {vid}: meaning_vi khác glossary ('{g.get('meaning_vi')}')")
    return errs


def main(root):
    root = Path(root)
    gpath = root / "glossary.json"
    glossary = (json.loads(gpath.read_text(encoding="utf-8")).get("terms", {})
                if gpath.exists() else {})

    listed, total = set(), 0
    ipath = root / "index.json"
    if ipath.exists():
        idx = json.loads(ipath.read_text(encoding="utf-8"))
        for b in idx.get("books", []):
            for c in b.get("chapters", []):
                for l in c.get("lessons", []):
                    listed.add(l.get("file"))
                    if not (root / l.get("file", "")).exists():
                        print(f"[index.json] file không tồn tại: {l.get('file')}")
                        total += 1
    else:
        print("[cảnh báo] chưa có index.json")

    for p in sorted(root.glob("*/*.json")):
        rel = p.relative_to(root).as_posix()
        errs = check_lesson(p, glossary)
        if ipath.exists() and rel not in listed:
            errs.append("chưa được thêm vào index.json")
        if errs:
            total += len(errs)
            print(f"\n✗ {rel}")
            for e in errs:
                print(f"   - {e}")
        else:
            print(f"✓ {rel}")
    print(f"\nTổng số lỗi: {total}")
    sys.exit(1 if total else 0)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "books")
