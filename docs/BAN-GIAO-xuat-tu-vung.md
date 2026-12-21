# BÀN GIAO: Xuất bài song ngữ + từ vựng chuyên ngành cho app đọc sách

> Tài liệu này dành cho **project dịch sách y khoa (Anh → Việt)**.
> Mục tiêu: sau khi dịch xong mỗi bài, project xuất thêm **1 file JSON** theo đúng định dạng dưới đây. File này được đẩy lên repo GitHub, app đọc sách (PWA) dùng nó để:
> 1. hiển thị bài song ngữ **giữ bố cục gần giống bản gốc** (tiêu đề, danh sách, bảng, hình, khung ghi nhớ, chữ đậm/nghiêng...),
> 2. cho người dùng học từ vựng chuyên ngành trong ngữ cảnh.
>
> Phiên bản định dạng: `schema_version = 1`

---

## 1. Việc project cần làm (tóm tắt)

Với **mỗi bài** đã dịch:

1. Dựng lại **cấu trúc bố cục** của bản gốc thành các khối (mục 3.2): tiêu đề, đoạn văn, danh sách lồng nhau, bảng, hình, khung ghi nhớ, mốc trang.
2. Tách chữ trong các khối thành **câu**, gán ID, ghép từng câu tiếng Anh với câu dịch (1–1). Giữ chữ đậm/nghiêng/chỉ số trên-dưới bằng thẻ nội dòng (mục 3.3).
3. Cắt **hình** từ bản gốc, lưu vào thư mục `images/` của sách.
4. **Trích xuất từ vựng chuyên ngành** theo mục 4.
5. Ghi ra file `books/<book_id>/<lesson_id>.json` theo mục 3.
6. Cập nhật `books/index.json` (mục 5) và `books/glossary.json` (mục 6).
7. Chạy bước kiểm tra (mục 7). Chỉ xuất khi không còn lỗi.

---

## 2. Cấu trúc thư mục đầu ra

```
books/
├── index.json                 # danh mục sách → chương → bài
├── glossary.json              # bảng thuật ngữ chung (1 từ = 1 nghĩa chuẩn)
└── <book_id>/
    ├── ch01-l01.json
    ├── ch01-l02.json
    └── images/
        ├── ch01-l01-fig1.webp
        └── ...
```

**Quy ước đặt ID** (chỉ dùng chữ thường a–z, số, dấu gạch ngang `-`):

| Loại | Mẫu | Ví dụ |
|---|---|---|
| `book_id` | tên-sách-ngắn + lần xuất bản | `cummings-ent-7e` |
| `chapter_id` | `chNN` | `ch05` |
| `lesson_id` | `chNN-lNN` | `ch05-l02` |
| `block.id` | `bN` (đánh số trong bài, kể cả khối lồng bên trong) | `b1`, `b2` |
| `sentence.id` | `sN` (đánh số trong bài) | `s1`, `s2` |
| `vocab.id` | slug của dạng gốc (lemma) | `otitis-media-with-effusion` |
| tên hình | `<lesson_id>-figN.webp` | `ch05-l02-fig1.webp` |

**Quan trọng:** `vocab.id` phải **giống hệt nhau giữa các bài** cho cùng một thuật ngữ. App dựa vào `id` để gộp "1 từ — nhiều ngữ cảnh" thành 1 thẻ học.

---

## 3. Định dạng file bài (`<lesson_id>.json`)

### 3.1. Khung tổng

```json
{
  "schema_version": 1,
  "book_id": "cummings-ent-7e",
  "chapter_id": "ch05",
  "lesson_id": "ch05-l02",
  "title_en": "Otitis Media with Effusion",
  "title_vi": "Viêm tai giữa ứ dịch",
  "specialty": "ent",
  "source": { "pages": "75-78" },
  "created_at": "2026-12-21",
  "blocks": [ ... ],
  "sentences": [ ... ],
  "vocab": [ ... ]
}
```

| Trường | Bắt buộc | Ghi chú |
|---|---|---|
| `schema_version` | ✅ | Luôn là `1` |
| `book_id`, `chapter_id`, `lesson_id` | ✅ | Theo quy ước mục 2 |
| `title_en`, `title_vi` | ✅ | |
| `specialty` | ✅ | `ent`, `ortho`, `general`, ... |
| `source.pages` | ⬜ | Trang trong sách gốc |
| `created_at` | ⬜ | `YYYY-MM-DD` |

**Nguyên tắc:** `blocks` chỉ mô tả **bố cục** và trỏ tới câu bằng ID. Chữ nằm trong `sentences`. Nhờ vậy cùng một câu vừa hiển thị đúng vị trí trong bài, vừa dùng được làm ngữ cảnh cho thẻ từ vựng.

### 3.2. `blocks` — bố cục bài (giữ gần giống bản gốc)

Thứ tự trong mảng = thứ tự hiển thị từ trên xuống. Mỗi câu thuộc **đúng 1 chỗ** trong toàn bộ cây khối.

#### Tiêu đề
```json
{ "id": "b1", "type": "heading", "level": 1, "sentence_ids": ["s1"] }
```
`level` 1–4, theo đúng cấp đề mục trong sách (chương con, mục, tiểu mục...). Giữ số thứ tự đề mục của sách (ví dụ `5.2.1`) ngay trong chữ của câu.

#### Đoạn văn
```json
{ "id": "b2", "type": "paragraph", "sentence_ids": ["s2", "s3"] }
```
Mỗi đoạn trong sách = 1 khối `paragraph`. Không gộp nhiều đoạn làm một.

#### Danh sách (có thể lồng nhau)
```json
{
  "id": "b3",
  "type": "list",
  "ordered": true,
  "start": 1,
  "items": [
    { "sentence_ids": ["s4"] },
    {
      "sentence_ids": ["s5"],
      "children": [
        { "id": "b4", "type": "list", "ordered": false, "items": [ { "sentence_ids": ["s6"] } ] }
      ]
    }
  ]
}
```
- `ordered: true` = danh sách đánh số; `false` = gạch đầu dòng. `start` là số bắt đầu (mặc định 1).
- Nếu sách dùng ký hiệu riêng (a, b, c hoặc i, ii) thì thêm `"marker": "a"` hoặc `"marker": "i"`.
- `children` chứa các khối con (thường là danh sách cấp dưới, có thể là đoạn văn).

#### Bảng
```json
{
  "id": "b5",
  "type": "table",
  "caption_sentence_ids": ["s7"],
  "rows": [
    { "header": true, "cells": [ { "sentence_ids": ["s8"] }, { "sentence_ids": ["s9"] } ] },
    { "cells": [ { "sentence_ids": ["s10"] }, { "sentence_ids": ["s11"], "colspan": 1, "rowspan": 1 } ] }
  ],
  "footnote_sentence_ids": []
}
```
- Giữ **đúng số hàng, số cột** như bản gốc. Ô gộp dùng `colspan` / `rowspan`. Ô trống ghi `"sentence_ids": []`.
- `header: true` cho hàng tiêu đề (có thể nhiều hàng).
- Một ô có nhiều câu thì liệt kê đủ trong `sentence_ids`.
- Chú thích dưới bảng (ghi chú, giải thích viết tắt) cho vào `footnote_sentence_ids`.

#### Hình
```json
{
  "id": "b6",
  "type": "figure",
  "image": "images/ch05-l02-fig1.webp",
  "alt_vi": "Hình nội soi màng nhĩ có mức dịch",
  "caption_sentence_ids": ["s12"]
}
```
- Cắt hình từ bản gốc (PDF/ảnh), lưu định dạng **WebP** (hoặc PNG nếu là sơ đồ nét mảnh), cạnh dài tối đa **1600 px**.
- `image` là đường dẫn tính từ thư mục sách `books/<book_id>/`.
- **Không dịch chữ bên trong hình.** Chỉ dịch chú thích hình (caption).
- Hình đặt ở vị trí tương ứng trong bản gốc (ngay sau đoạn văn nhắc tới nó).

#### Khung ghi nhớ / hộp nổi bật
```json
{
  "id": "b7",
  "type": "box",
  "style": "key_point",
  "title_sentence_ids": ["s13"],
  "children": [
    { "id": "b8", "type": "paragraph", "sentence_ids": ["s14"] }
  ]
}
```
`style` thuộc: `key_point` (điểm chính), `clinical_pearl` (kinh nghiệm lâm sàng), `warning` (cảnh báo), `note` (ghi chú), `summary` (tóm tắt), `case` (ca lâm sàng). `children` là các khối bên trong hộp.

#### Trích dẫn
```json
{ "id": "b9", "type": "quote", "sentence_ids": ["s15"] }
```

#### Mốc trang
```json
{ "id": "b10", "type": "page_marker", "page": "76" }
```
Đặt tại chỗ bắt đầu mỗi trang của sách gốc, để app hiện "tr. 76" và người học đối chiếu được với sách giấy. Khối này không có câu.

#### Tài liệu tham khảo / chú thích cuối trang
```json
{ "id": "b11", "type": "references", "items": [ { "sentence_ids": ["s16"] } ] }
{ "id": "b12", "type": "footnote", "marker": "1", "sentence_ids": ["s17"] }
```
Câu tài liệu tham khảo **không dịch**: đặt `"no_translate": true` trong câu đó và để `vi` giống `en`.

**Tổng hợp các loại khối:** `heading`, `paragraph`, `list`, `table`, `figure`, `box`, `quote`, `page_marker`, `references`, `footnote`.

### 3.3. `sentences` — câu song ngữ, giữ định dạng chữ

```json
{
  "id": "s2",
  "en": "<b>Otitis media with effusion</b> (OME) is the most common cause of <i>conductive</i> hearing loss in children.",
  "vi": "<b>Viêm tai giữa ứ dịch</b> (OME) là nguyên nhân thường gặp nhất gây nghe kém <i>dẫn truyền</i> ở trẻ em."
}
```

- Ghép **1 câu Anh ↔ 1 câu Việt**. Nếu bản dịch gộp/tách câu, chỉnh lại để khớp 1–1 (câu Việt được phép dài hơn).
- **Định dạng chữ nội dòng** chỉ dùng 5 thẻ sau, ở cả `en` và `vi`, đặt tương ứng nhau:

| Thẻ | Dùng cho | Ví dụ |
|---|---|---|
| `<b>…</b>` | chữ đậm | `<b>Key point</b>` |
| `<i>…</i>` | chữ nghiêng (tên vi khuẩn, thuật ngữ La-tinh) | `<i>Streptococcus pneumoniae</i>` |
| `<u>…</u>` | gạch chân | |
| `<sup>…</sup>` | chỉ số trên, số trích dẫn | `10<sup>5</sup>`, `effusion.<sup>12</sup>` |
| `<sub>…</sub>` | chỉ số dưới | `CO<sub>2</sub>`, `PaO<sub>2</sub>` |

- Không dùng thẻ nào khác, không dùng Markdown (`**`, `_`). Dấu `<`, `>` trong số liệu (`<10%`, `>3 months`) cứ viết bình thường.
- Giữ nguyên chữ viết tắt, số liệu, đơn vị, số thứ tự đề mục trong cả hai câu.
- Ô bảng hoặc mục danh sách ngắn không thành câu hoàn chỉnh vẫn được tính là 1 "câu".
- Trường tùy chọn: `"no_translate": true` cho câu không dịch (tài liệu tham khảo, tên riêng đứng một mình).

### 3.4. `vocab` — từ vựng chuyên ngành

```json
{
  "id": "otitis-media-with-effusion",
  "term": "otitis media with effusion",
  "pos": "noun phrase",
  "ipa": "/oʊˈtaɪtɪs ˈmiːdiə wɪð ɪˈfjuːʒən/",
  "meaning_vi": "viêm tai giữa ứ dịch",
  "definition_vi": "Có dịch trong tai giữa nhưng không có dấu hiệu viêm cấp.",
  "abbreviation": "OME",
  "morphology": [
    { "part": "ot-", "type": "root", "meaning_vi": "tai" },
    { "part": "-itis", "type": "suffix", "meaning_vi": "viêm" }
  ],
  "category": "disease",
  "level": 2,
  "occurrences": [
    { "sentence_id": "s2", "surface": "Otitis media with effusion", "vi_surface": "Viêm tai giữa ứ dịch" }
  ]
}
```

| Trường | Bắt buộc | Ghi chú |
|---|---|---|
| `id` | ✅ | Slug của `term` (chữ thường, gạch ngang). Khớp với `glossary.json` |
| `term` | ✅ | Dạng gốc: danh từ số ít, động từ nguyên mẫu, chữ thường (trừ tên riêng, viết tắt) |
| `pos` | ✅ | `noun`, `verb`, `adjective`, `adverb`, `noun phrase`, `verb phrase`, `abbreviation` |
| `ipa` | ✅ | IPA giọng Mỹ, có `/.../`. Không chắc thì thêm `"ipa_uncertain": true` |
| `meaning_vi` | ✅ | Nghĩa ngắn, **trùng với thuật ngữ đã dùng trong bản dịch** |
| `definition_vi` | ⬜ | Giải thích 1 câu, dễ hiểu |
| `abbreviation` | ⬜ | Chữ viết tắt nếu có |
| `morphology` | ⬜ | Tách gốc từ. `type`: `prefix`, `root`, `suffix`. Chỉ ghi khi chắc chắn |
| `category` | ✅ | `anatomy`, `disease`, `symptom`, `sign`, `procedure`, `investigation`, `drug`, `instrument`, `physiology`, `microbiology`, `academic` |
| `level` | ✅ | 1 = cơ bản, 2 = trung bình, 3 = chuyên sâu |
| `occurrences` | ✅ | Ít nhất 1, tối đa 3 câu tiêu biểu |
| `occurrences[].sentence_id` | ✅ | ID câu chứa từ |
| `occurrences[].surface` | ✅ | Chuỗi xuất hiện **y nguyên** trong `en` (đúng hoa/thường, số nhiều...), **không kèm thẻ định dạng** |
| `occurrences[].vi_surface` | ⬜ | Chuỗi tương ứng y nguyên trong `vi`, không kèm thẻ |

App sẽ bỏ thẻ định dạng khi dò `surface`, nên từ nằm trong chữ đậm/nghiêng vẫn được tô sáng bình thường. `surface` không được vắt qua ranh giới thẻ (ví dụ một nửa đậm, một nửa thường).

---

## 4. Quy tắc trích xuất từ vựng

### 4.1. NÊN lấy
- Thuật ngữ giải phẫu, bệnh, triệu chứng, dấu hiệu, thủ thuật, xét nghiệm, thuốc (hoạt chất/nhóm thuốc), dụng cụ, vi sinh.
- **Cụm thuật ngữ nhiều chữ** lấy nguyên cụm (`conductive hearing loss`, không tách lẻ).
- Chữ viết tắt y khoa: ghi vào `abbreviation` của thuật ngữ đầy đủ. Nếu bài chỉ có chữ viết tắt, tạo mục riêng với `pos: "abbreviation"`, `meaning_vi` = dạng đầy đủ + nghĩa.
- Từ học thuật y khoa hay gặp: `indicated`, `contraindicated`, `etiology`, `prognosis`, `bilateral`, `persist`... (`category: "academic"`).
- Thuật ngữ trong **bảng, chú thích hình, khung ghi nhớ** cũng được lấy.

### 4.2. KHÔNG lấy
- Từ thông dụng (`child`, `common`, `cause`, `three`...).
- Tên người, tác giả, tạp chí, tên thương mại thuốc; câu trong `references`.
- Từ quá cơ bản (`blood`, `heart`) — trừ khi nằm trong cụm thuật ngữ.

### 4.3. Số lượng & trùng lặp
- Khoảng **10–40 từ mỗi bài**, ưu tiên từ quan trọng và lặp nhiều.
- Mỗi thuật ngữ chỉ **1 mục** trong `vocab` của bài; các lần xuất hiện khác ghi vào `occurrences`.
- Thuật ngữ đã có trong `glossary.json`: **dùng lại đúng `id`, `term`, `meaning_vi`, `ipa`**, chỉ thêm `occurrences` mới.

### 4.4. Độ chính xác
- `meaning_vi` phải khớp thuật ngữ thực sự dùng trong câu dịch. Nếu lệch, sửa bản dịch hoặc sửa nghĩa cho khớp.
- Không bịa gốc từ; không chắc thì bỏ trống `morphology`.

---

## 5. Danh mục `books/index.json`

```json
{
  "schema_version": 1,
  "books": [
    {
      "id": "cummings-ent-7e",
      "title_en": "Cummings Otolaryngology, 7th ed.",
      "title_vi": "Tai Mũi Họng Cummings, tái bản lần 7",
      "chapters": [
        {
          "id": "ch05",
          "title_en": "Middle Ear Disease",
          "title_vi": "Bệnh lý tai giữa",
          "lessons": [
            {
              "id": "ch05-l02",
              "title_en": "Otitis Media with Effusion",
              "title_vi": "Viêm tai giữa ứ dịch",
              "file": "cummings-ent-7e/ch05-l02.json",
              "vocab_count": 18
            }
          ]
        }
      ]
    }
  ]
}
```
- Thêm bài mới vào đúng sách/chương; thứ tự tăng dần. Không xóa bài cũ.
- `file` là đường dẫn tính từ thư mục `books/`.

---

## 6. Bảng thuật ngữ chung `books/glossary.json`

```json
{
  "schema_version": 1,
  "terms": {
    "otitis-media-with-effusion": {
      "term": "otitis media with effusion",
      "pos": "noun phrase",
      "ipa": "/oʊˈtaɪtɪs ˈmiːdiə wɪð ɪˈfjuːʒən/",
      "meaning_vi": "viêm tai giữa ứ dịch",
      "abbreviation": "OME",
      "category": "disease",
      "level": 2,
      "lessons": ["cummings-ent-7e/ch05-l02"]
    }
  }
}
```
- Trước khi trích xuất bài mới: **đọc glossary**, tái sử dụng mục có sẵn.
- Sau khi xuất: thêm thuật ngữ mới, thêm bài vào `lessons` của thuật ngữ cũ.
- Phát hiện nghĩa cũ sai: sửa ở glossary **và** các file bài liên quan.

---

## 7. Kiểm tra trước khi xuất (bắt buộc)

**Bố cục**
- [ ] Thứ tự khối trùng với thứ tự trong sách gốc; đủ tiêu đề, danh sách, bảng, hình, hộp ghi nhớ, mốc trang.
- [ ] Bảng đúng số hàng/cột, ô gộp đúng.
- [ ] Mọi hình có file trong `images/` và có chú thích.
- [ ] Chỉ dùng 5 thẻ `<b> <i> <u> <sup> <sub>`, đóng mở đủ, đặt tương ứng ở `en` và `vi`.

**Dữ liệu**
- [ ] JSON hợp lệ, UTF-8.
- [ ] Đủ trường bắt buộc; ID khối, câu, từ không trùng.
- [ ] Mỗi câu nằm đúng 1 chỗ trong cây khối; mọi ID câu được trỏ tới đều tồn tại.
- [ ] `surface` có thật trong `en` (sau khi bỏ thẻ); `vi_surface` có thật trong `vi`.
- [ ] `vocab.id` = slug của `term` và khớp `glossary.json`.
- [ ] Bài đã có trong `index.json`, `vocab_count` đúng.

Chạy script ở **Phụ lục B**: `python3 validate_lesson.py books`

---

## Phụ lục A — File bài mẫu hoàn chỉnh

Bài mẫu có đủ: mốc trang, tiêu đề 2 cấp, đoạn văn có chữ đậm/nghiêng, danh sách, bảng, hình, hộp ghi nhớ.

```json
{
  "schema_version": 1,
  "book_id": "demo-ent",
  "chapter_id": "ch01",
  "lesson_id": "ch01-l01",
  "title_en": "Otitis Media with Effusion",
  "title_vi": "Viêm tai giữa ứ dịch",
  "specialty": "ent",
  "source": { "pages": "75-76" },
  "created_at": "2026-12-21",
  "blocks": [
    { "id": "b1", "type": "page_marker", "page": "75" },
    { "id": "b2", "type": "heading", "level": 1, "sentence_ids": ["s1"] },
    { "id": "b3", "type": "paragraph", "sentence_ids": ["s2"] },
    { "id": "b4", "type": "heading", "level": 2, "sentence_ids": ["s4"] },
    {
      "id": "b5",
      "type": "list",
      "ordered": false,
      "items": [
        { "sentence_ids": ["s5"] },
        { "sentence_ids": ["s6"] }
      ]
    },
    {
      "id": "b6",
      "type": "table",
      "caption_sentence_ids": ["s7"],
      "rows": [
        { "header": true, "cells": [ { "sentence_ids": ["s8"] }, { "sentence_ids": ["s9"] } ] },
        { "cells": [ { "sentence_ids": ["s10"] }, { "sentence_ids": ["s11"] } ] }
      ]
    },
    { "id": "b7", "type": "page_marker", "page": "76" },
    {
      "id": "b8",
      "type": "figure",
      "image": "images/ch01-l01-fig1.webp",
      "alt_vi": "Màng nhĩ đục, có mức dịch phía sau",
      "caption_sentence_ids": ["s12"]
    },
    {
      "id": "b9",
      "type": "box",
      "style": "key_point",
      "title_sentence_ids": ["s13"],
      "children": [
        { "id": "b10", "type": "paragraph", "sentence_ids": ["s3"] }
      ]
    }
  ],
  "sentences": [
    { "id": "s1", "en": "1.1 Otitis Media with Effusion", "vi": "1.1 Viêm tai giữa ứ dịch" },
    {
      "id": "s2",
      "en": "<b>Otitis media with effusion</b> (OME) is the most common cause of conductive hearing loss in children.<sup>1</sup>",
      "vi": "<b>Viêm tai giữa ứ dịch</b> (OME) là nguyên nhân thường gặp nhất gây nghe kém dẫn truyền ở trẻ em.<sup>1</sup>"
    },
    {
      "id": "s3",
      "en": "Tympanostomy tubes are <i>indicated</i> when the effusion persists for 3 months or longer.",
      "vi": "Đặt ống thông khí màng nhĩ được <i>chỉ định</i> khi tình trạng ứ dịch kéo dài từ 3 tháng trở lên."
    },
    { "id": "s4", "en": "1.1.1 Indications for Tympanostomy Tubes", "vi": "1.1.1 Chỉ định đặt ống thông khí màng nhĩ" },
    { "id": "s5", "en": "Bilateral effusion lasting 3 months or longer", "vi": "Ứ dịch hai bên kéo dài từ 3 tháng trở lên" },
    { "id": "s6", "en": "Structural changes of the tympanic membrane", "vi": "Biến đổi cấu trúc màng nhĩ" },
    { "id": "s7", "en": "Table 1.1 Tympanometry types", "vi": "Bảng 1.1 Các dạng nhĩ lượng đồ" },
    { "id": "s8", "en": "Type", "vi": "Dạng" },
    { "id": "s9", "en": "Interpretation", "vi": "Ý nghĩa" },
    { "id": "s10", "en": "B", "vi": "B", "no_translate": true },
    { "id": "s11", "en": "Flat curve, suggests middle ear effusion", "vi": "Đường cong dẹt, gợi ý ứ dịch tai giữa" },
    { "id": "s12", "en": "Figure 1.1 Otoscopic view of OME.", "vi": "Hình 1.1 Hình ảnh soi tai trong OME." },
    { "id": "s13", "en": "Key Point", "vi": "Điểm chính" }
  ],
  "vocab": [
    {
      "id": "otitis-media-with-effusion",
      "term": "otitis media with effusion",
      "pos": "noun phrase",
      "ipa": "/oʊˈtaɪtɪs ˈmiːdiə wɪð ɪˈfjuːʒən/",
      "meaning_vi": "viêm tai giữa ứ dịch",
      "definition_vi": "Có dịch trong tai giữa nhưng không có dấu hiệu viêm cấp.",
      "abbreviation": "OME",
      "morphology": [
        { "part": "ot-", "type": "root", "meaning_vi": "tai" },
        { "part": "-itis", "type": "suffix", "meaning_vi": "viêm" }
      ],
      "category": "disease",
      "level": 2,
      "occurrences": [
        { "sentence_id": "s2", "surface": "Otitis media with effusion", "vi_surface": "Viêm tai giữa ứ dịch" }
      ]
    },
    {
      "id": "conductive-hearing-loss",
      "term": "conductive hearing loss",
      "pos": "noun phrase",
      "ipa": "/kənˈdʌktɪv ˈhɪrɪŋ lɔːs/",
      "meaning_vi": "nghe kém dẫn truyền",
      "definition_vi": "Nghe kém do âm bị cản trở khi truyền qua tai ngoài hoặc tai giữa.",
      "category": "symptom",
      "level": 1,
      "occurrences": [
        { "sentence_id": "s2", "surface": "conductive hearing loss", "vi_surface": "nghe kém dẫn truyền" }
      ]
    },
    {
      "id": "tympanostomy-tube",
      "term": "tympanostomy tube",
      "pos": "noun phrase",
      "ipa": "/ˌtɪmpəˈnɑːstəmi tuːb/",
      "meaning_vi": "ống thông khí màng nhĩ",
      "definition_vi": "Ống nhỏ đặt qua màng nhĩ để thông khí và dẫn lưu tai giữa.",
      "morphology": [
        { "part": "tympan(o)-", "type": "root", "meaning_vi": "màng nhĩ" },
        { "part": "-stomy", "type": "suffix", "meaning_vi": "mở thông, tạo lỗ" }
      ],
      "category": "procedure",
      "level": 2,
      "occurrences": [
        { "sentence_id": "s3", "surface": "Tympanostomy tubes", "vi_surface": "ống thông khí màng nhĩ" },
        { "sentence_id": "s4", "surface": "Tympanostomy Tubes", "vi_surface": "ống thông khí màng nhĩ" }
      ]
    },
    {
      "id": "effusion",
      "term": "effusion",
      "pos": "noun",
      "ipa": "/ɪˈfjuːʒən/",
      "meaning_vi": "tràn dịch, ứ dịch",
      "morphology": [
        { "part": "ef-", "type": "prefix", "meaning_vi": "ra ngoài" },
        { "part": "fus", "type": "root", "meaning_vi": "đổ, chảy" }
      ],
      "category": "sign",
      "level": 1,
      "occurrences": [
        { "sentence_id": "s3", "surface": "effusion", "vi_surface": "ứ dịch" }
      ]
    },
    {
      "id": "indicated",
      "term": "indicated",
      "pos": "adjective",
      "ipa": "/ˈɪndɪkeɪtɪd/",
      "meaning_vi": "được chỉ định",
      "category": "academic",
      "level": 1,
      "occurrences": [
        { "sentence_id": "s3", "surface": "indicated", "vi_surface": "chỉ định" }
      ]
    },
    {
      "id": "bilateral",
      "term": "bilateral",
      "pos": "adjective",
      "ipa": "/baɪˈlætərəl/",
      "meaning_vi": "hai bên",
      "morphology": [
        { "part": "bi-", "type": "prefix", "meaning_vi": "hai" },
        { "part": "later", "type": "root", "meaning_vi": "bên" }
      ],
      "category": "academic",
      "level": 1,
      "occurrences": [
        { "sentence_id": "s5", "surface": "Bilateral", "vi_surface": "hai bên" }
      ]
    },
    {
      "id": "tympanic-membrane",
      "term": "tympanic membrane",
      "pos": "noun phrase",
      "ipa": "/tɪmˈpænɪk ˈmembreɪn/",
      "meaning_vi": "màng nhĩ",
      "category": "anatomy",
      "level": 1,
      "occurrences": [
        { "sentence_id": "s6", "surface": "tympanic membrane", "vi_surface": "màng nhĩ" }
      ]
    },
    {
      "id": "tympanometry",
      "term": "tympanometry",
      "pos": "noun",
      "ipa": "/ˌtɪmpəˈnɑːmətri/",
      "meaning_vi": "đo nhĩ lượng, nhĩ lượng đồ",
      "morphology": [
        { "part": "tympan(o)-", "type": "root", "meaning_vi": "màng nhĩ" },
        { "part": "-metry", "type": "suffix", "meaning_vi": "phép đo" }
      ],
      "category": "investigation",
      "level": 2,
      "occurrences": [
        { "sentence_id": "s7", "surface": "Tympanometry", "vi_surface": "nhĩ lượng đồ" }
      ]
    }
  ]
}
```

---

## Phụ lục B — Script kiểm tra `validate_lesson.py`

Lưu thành `validate_lesson.py`, chạy: `python3 validate_lesson.py books`

```python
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
```

---

## Phụ lục C — Prompt gợi ý cho bước xuất

> Bạn vừa dịch xong bài dưới đây. Hãy xuất **một file JSON duy nhất** theo đúng mục 3 của tài liệu bàn giao.
> - **Giữ bố cục giống bản gốc**: đúng thứ tự, đúng cấp tiêu đề, danh sách lồng nhau, bảng đủ hàng/cột, hình đúng vị trí, hộp ghi nhớ, mốc trang.
> - Giữ chữ đậm, nghiêng, chỉ số trên/dưới bằng 5 thẻ `<b> <i> <u> <sup> <sub>`, đặt tương ứng ở câu Anh và câu Việt.
> - Cắt hình ra thư mục `images/`, chỉ dịch chú thích hình.
> - Ghép 1–1 câu Anh ↔ câu Việt.
> - Trích 10–40 thuật ngữ theo mục 4; đọc `glossary.json` và tái sử dụng `id`, `term`, `meaning_vi`, `ipa` cho từ đã có.
> - `surface` và `vi_surface` copy y nguyên từ câu (không kèm thẻ).
>
> Sau đó cập nhật `index.json`, `glossary.json` và chạy `validate_lesson.py`. Sửa đến khi không còn lỗi.
