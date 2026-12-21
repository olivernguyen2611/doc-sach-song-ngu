# Đọc sách song ngữ

PWA đọc sách y khoa song ngữ Anh–Việt, tra và ôn từ vựng chuyên ngành.
Bản chạy: https://olivernguyen2611.github.io/doc-sach-song-ngu/

- **Thư viện → Chương → Bài**, giữ bố cục gần bản gốc (tiêu đề, danh sách, bảng, hình, khung ghi nhớ, mốc trang).
- **3 chế độ đọc:** Song ngữ (Anh trên, Việt dưới) · EN (chạm câu để xem dịch) · VI.
- **Thuật ngữ tô màu:** chạm để xem IPA, phát âm, nghĩa, cấu tạo từ, các ngữ cảnh; thêm vào ôn tập.
- **Ôn tập thẻ** theo thuật toán FSRS (Anh→Việt hoặc Việt→Anh), 1 thuật ngữ = 1 thẻ gộp mọi ngữ cảnh.
- **Nhập sách từ file zip** (thư mục `books/`): lưu trong trình duyệt của máy, không tải lên mạng.
- Chạy offline, cài lên màn hình chính iPhone/iPad/Android. Sao lưu/khôi phục tiến độ học.

## Nội dung sách

Định dạng dữ liệu: `schema_version = 1` (xem `docs/BAN-GIAO-xuat-tu-vung.md`).

- `public/books/` chỉ chứa sách **được phép phân phối** (giấy phép mở, vd CC BY 4.0) và bài mẫu `demo-ent`.
- Sách có bản quyền **không commit vào repo này** (repo công khai). Đóng gói thư mục `books/` thành zip rồi nhập trong app: Cài đặt → Nhập sách từ file zip.

Kiểm tra trước khi đẩy:

```bash
python3 tools/validate_lesson.py public/books
python3 tools/cap_nhat_muc_luc.py public/books <book_id> "<title_en>" "<title_vi>"
```

## Phát triển

```bash
npm install
npm run dev        # chạy thử, mở được từ iPad/iPhone cùng Wi-Fi
npm test           # Vitest
npm run build      # bản tĩnh (BASE=/ten-repo/ nếu đổi tên repo)
```

Push lên `main` → GitHub Actions kiểm tra JSON, chạy test, build và đưa lên GitHub Pages.
