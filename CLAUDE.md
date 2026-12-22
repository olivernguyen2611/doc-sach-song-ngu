# Đọc sách song ngữ — hướng dẫn cho Claude

PWA đọc sách y khoa song ngữ Anh–Việt + ôn từ vựng. React + TypeScript + Vite, Tailwind v4, HashRouter, Dexie (IndexedDB), ts-fsrs, fflate, vite-plugin-pwa. Không có backend. Deploy: GitHub Pages qua Actions, `base` = `/doc-sach-song-ngu/`.

## Quy ước
- Hợp đồng dữ liệu: `docs/BAN-GIAO-xuat-tu-vung.md` (schema_version 1). Kiểu TS ở `src/lib/types.ts`. Đổi schema thì tăng schema_version và giữ đọc được bản cũ.
- Hình trong JSON là hình **đã dịch nhãn** (người dùng chốt), trừ hình có bản quyền riêng (giữ hình gốc + credit).
- Repo **công khai**: chỉ commit sách được phép phân phối (CC BY...) vào `public/books/`. Sách bản quyền người dùng nhập bằng zip trong app (lưu IndexedDB trên máy).
- Mọi giao diện bằng tiếng Việt. Vùng chạm ≥ 44 px, chạy tốt trên iPhone/iPad.
- Làm chung với ChatGPT: đọc `docs/PHAN-CONG.md` trước khi sửa code. Claude làm việc mã C, chỉ sửa file phần Claude, mở pull request thay vì đẩy thẳng `main`.
- Commit nhỏ, message tiếng Việt. CI phải xanh: `python3 tools/validate_lesson.py public/books`, `npm test`, `npm run build`.

## Cấu trúc
```
public/books/       index.json, glossary.json, <book_id>/<lesson_id>.json, <book_id>/images/
src/lib/            types, db (Dexie), library (nạp sách đóng gói + sách nhập zip), richtext (thẻ + tô thuật ngữ), review (FSRS), settings
src/components/     Blocks (vẽ bố cục), RichText, VocabSheet, ModeSwitch
src/pages/          Library/Book, Lesson, Vocab, Review, Settings
tools/              validate_lesson.py, cap_nhat_muc_luc.py
```
