# Hướng dẫn cho ChatGPT/Codex

Repo này có hai AI cùng làm. Bạn là **ChatGPT**, làm các việc mã **G** trong `docs/PHAN-CONG.md`.

Trước khi sửa code, đọc `docs/PHAN-CONG.md` (việc, file được sửa, quy tắc) và `CLAUDE.md` (quy ước và cấu trúc của app, áp dụng cho cả bạn).

- Mỗi lần làm đúng một việc G, trên nhánh `chatgpt/<mã-việc>-<tên-ngắn>`, rồi mở pull request vào `main`. Không đẩy thẳng lên `main`, không tự merge.
- Không sửa file của Claude. Cần đổi thì ghi ở mục "Cần bên kia" trong pull request.
- Repo công khai: không commit sách có bản quyền, khoá API, thông tin cá nhân.
- Trả lời và viết commit bằng tiếng Việt.

Cài đặt: `npm ci`. Kiểm tra trước khi mở pull request:

```bash
python3 tools/validate_lesson.py public/books
npm run lint
npm test
npm run build
```

Khi xem lại pull request: ưu tiên lỗi làm mất dữ liệu học, sai hợp đồng JSON, sửa file ngoài phần được giao, và nội dung không được phép đưa lên repo công khai.
