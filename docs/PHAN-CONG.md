# Phân công việc: Claude và ChatGPT

Cập nhật: 22/12/2026. Hai AI cùng làm app này, mỗi bên có việc riêng và file riêng. Chủ dự án giao việc, duyệt và bấm merge.

- Repo (công khai): https://github.com/olivernguyen2611/doc-sach-song-ngu
- App đang chạy: https://olivernguyen2611.github.io/doc-sach-song-ngu/

## 1. App là gì

App đọc sách y khoa song ngữ Anh–Việt và ôn từ vựng, dùng chủ yếu trên iPhone/iPad, chạy được khi offline. Không có máy chủ: dữ liệu học nằm trong trình duyệt (IndexedDB qua Dexie).

Công nghệ: React, TypeScript, Vite, Tailwind v4, HashRouter, Dexie, ts-fsrs, vite-plugin-pwa.

Đã có: thư viện, đọc 3 chế độ (song ngữ, EN, VI), chạm thuật ngữ để xem nghĩa, ôn thẻ FSRS, danh sách từ vựng, nhập sách từ zip, sao lưu tiến độ. Nội dung hiện có là *Surgery of the Ear* chương 1–2 (8 bài, 126 thuật ngữ).

Đọc trước khi làm: `CLAUDE.md` (quy ước chung cho cả hai AI), `src/lib/types.ts` (kiểu dữ liệu), `docs/BAN-GIAO-xuat-tu-vung.md` (định dạng JSON, đọc khi việc có đụng tới dữ liệu sách).

## 2. Ai làm phần nào

| | Claude | ChatGPT |
|---|---|---|
| Phụ trách | Màn hình đọc, tra từ, nội dung sách, cấu trúc dữ liệu | Ôn tập, trang Từ vựng, tìm kiếm, sao lưu, kiểm thử tự động |
| File được sửa | `src/pages/Lesson.tsx`, `src/components/*`, `src/lib/{db,types,library,richtext,contexts,settings}.ts`, `public/books/`, `tools/`, `docs/BAN-GIAO-xuat-tu-vung.md` | `src/pages/{Review,Vocab,Settings,Library}.tsx`, `src/lib/review.ts`, `.github/workflows/ci.yml`, mọi file `*.test.ts`, file mới do ChatGPT tạo |

File dùng chung là `src/App.tsx`, `src/index.css`, `package.json`, `package-lock.json`, `vite.config.ts`: chỉ thêm phần mình cần, không sắp xếp lại phần có sẵn.

Cần sửa file của bên kia thì dừng phần đó và ghi vào mô tả pull request: file nào, cần đổi gì, vì sao. Chủ dự án sẽ chuyển lời.

## 3. Việc của ChatGPT

Làm lần lượt từ G1. Mỗi việc là một pull request.

### G1. Tự kiểm tra mọi pull request
Hiện chỉ có `deploy.yml` chạy khi đẩy lên `main`, nên pull request chưa được kiểm tra.
- Tạo `.github/workflows/ci.yml`, chạy khi có `pull_request` vào `main`: Node 22, Python 3.12, `npm ci`, rồi 4 lệnh ở mục 5. Chỉ cấp quyền `contents: read`.
- Không sửa `deploy.yml`.
- **Xong khi:** chính pull request này hiện dấu kiểm xanh.

### G2. Viết test cho phần dữ liệu
Hiện chỉ có 2 test, đều cho `richtext.ts`.
- Test `importZip`, `removeImportedBook`, `mergeGlossary` trong `library.ts`; `addCards`, `gradeCard`, `exportProgress`, `importProgress` trong `review.ts`.
- Được thêm `fake-indexeddb` vào devDependencies.
- **Xong khi:** có test cho cả trường hợp đúng và file hỏng (zip thiếu `index.json`, file sao lưu sai định dạng). Gặp lỗi thật trong `library.ts` thì báo trong pull request, không tự sửa vì đó là file của Claude.

### G3. Khôi phục sao lưu an toàn và nhắc sao lưu
`importProgress` đang ghi đè mọi thẻ trùng, nên khôi phục file cũ sẽ làm mất tiến độ mới hơn.
- Khi trùng thẻ, giữ bản có `last_review` mới hơn và gộp `lessons` của hai bản. Vị trí đọc thì giữ bản có `readAt` mới hơn.
- Kiểm tra cả file trước khi ghi. File hỏng thì báo lỗi và không ghi gì.
- Trang Thư viện hiện lời nhắc khi có thẻ ôn và đã quá 7 ngày chưa xuất file. Nút "Để sau" ẩn lời nhắc 3 ngày. Lưu mốc thời gian trong `localStorage`.
- **Xong khi:** có test cho trường hợp thẻ trên máy mới hơn, thẻ trong file mới hơn và file hỏng. File sao lưu cũ (`version: 1`) vẫn đọc được.

### G4. Thẻ điền khuyết (chủ dự án đã chọn làm)
Thêm kiểu ôn thứ ba bên cạnh Anh→Việt và Việt→Anh.
- Mặt trước là câu tiếng Anh trong sách bị che thuật ngữ, kèm câu tiếng Việt làm gợi ý. Người học tự nhớ, hoặc gõ đáp án (không phân biệt hoa thường).
- Mỗi lần ôn chọn một câu khác nếu thuật ngữ có nhiều câu. Vẫn giữ **một thẻ cho mỗi thuật ngữ**, không thêm bảng hay cột trong Dexie.
- Phần che chữ viết thành hàm riêng trong `src/lib/cloze.ts`, dùng lại `parseRich` và `findRanges`. Che mọi lần thuật ngữ xuất hiện trong câu và không làm hỏng thẻ `<b> <i> <u> <sup> <sub>`.
- Câu tiếng Việt có thể chứa sẵn thuật ngữ tiếng Anh trong ngoặc. Che cả chỗ đó để không lộ đáp án.
- Từ không có câu ngữ cảnh thì quay về kiểu Anh→Việt.
- **Xong khi:** `cloze.ts` có test, và lựa chọn kiểu ôn được nhớ khi mở lại app.
- Bắt đầu sau khi C1 của Claude đã merge, vì C1 có thể thay đổi cách thêm từ vào ôn tập. Nếu C1 chưa xong thì làm G5 trước.

### G5. Tìm trong toàn sách
- Trang mới `/tim-kiem` tìm trong câu Anh và câu Việt của mọi bài, gồm cả sách nhập từ zip. Không phân biệt hoa thường và dấu tiếng Việt.
- Kết quả hiện câu Anh, câu Việt, tên bài. Chạm vào thì mở bài đó. Cuộn tới đúng câu là phần của Claude, chưa cần làm.
- Đặt lối vào ở trang Thư viện, không thêm tab ở thanh dưới.
- **Xong khi:** hàm tìm có test, bài tải lỗi không làm hỏng cả trang, và giao diện không khựng khi gõ.

### G6. Lọc từ vựng và xem theo gốc từ
- Trang Từ vựng: thêm lọc theo sách và chương.
- Trang mới `/goc-tu`: gom thuật ngữ theo tiền tố, gốc, hậu tố. Ví dụ `-ectomy` cho ra mọi thuật ngữ có hậu tố này.
- Dữ liệu cấu tạo từ (`morphology`) nằm trong từng file bài, không có trong `glossary.json`.
- Có chỗ ghi khác nhau cho cùng một gốc, như `ot` và `ot(o)`. Gộp khi hiển thị, không sửa JSON.
- **Xong khi:** phần gom và chuẩn hoá có test.

## 4. Việc của Claude

| Mã | Việc | Tình trạng |
|---|---|---|
| C1 | Chạm từ tiếng Anh bất kỳ để xem nghĩa và bản dịch cả câu, thêm được vào ôn tập | Đang làm |
| C2 | Tô khác màu từ mới, đang học, đã biết; trạng thái nằm trong file sao lưu | Đã chọn, làm sau C1 |
| C3 | Nghe cả bài, tô câu đang đọc, chỉnh tốc độ | Đã chọn, làm sau C2 |
| C4 | Đưa *Surgery of the Ear* từ chương 3 trở đi vào app | Chờ chủ dự án duyệt cách hiển thị chương 1–2 |
| C5 | Tô câu, viết ghi chú; mở bài tới đúng câu từ kết quả tìm kiếm | Đề xuất, làm sau C1–C3 |

C2 cần thêm trạng thái từ vào `exportProgress` và `importProgress` trong `review.ts`, là file G3 cũng sửa. Claude được sửa hai hàm này trong C2, sau khi G3 đã merge.

## 5. Quy tắc chung

1. Lấy `main` mới nhất rồi tạo nhánh riêng: `chatgpt/g1-ci`, `claude/c1-tra-tu`. Không đẩy thẳng lên `main`, vì `main` thay đổi là app trên mạng cập nhật ngay.
2. Mỗi việc một pull request nhỏ, tiêu đề có mã việc: `[G1] Tự kiểm tra pull request`. Không gộp việc khác, không dọn code ngoài phạm vi.
3. Trước khi mở pull request, chạy đủ 4 lệnh. `lint` hiện có 5 cảnh báo cũ, không được thêm lỗi hay cảnh báo mới.
   ```bash
   python3 tools/validate_lesson.py public/books
   npm run lint
   npm test
   npm run build
   ```
4. Giao diện và commit message bằng tiếng Việt. Vùng chạm tối thiểu 44 px. Xem thử ở bề ngang 390 px, cả nền sáng và tối.
5. Không làm mất dữ liệu học đã có trên máy. Muốn đổi cấu trúc Dexie hoặc JSON thì chuyển cho Claude, để số phiên bản không bị trùng.
6. **Repo công khai.** Không đưa lên sách có bản quyền, file zip sách, khoá API hay thông tin cá nhân. Chỉ sách có giấy phép mở mới được vào `public/books/`.
7. Không sửa nội dung y khoa (câu, nghĩa, số liệu, liều). Thấy chỗ nghi sai thì báo trong pull request.
8. Không thêm dịch vụ mạng, theo dõi người dùng hay thư viện lớn khi chưa được chủ dự án đồng ý.

## 6. Bàn giao và xem lại chéo

Mô tả pull request gồm 4 mục:

```
Đã làm: (mã việc, thay đổi chính)
Cách thử: (các bước bấm trong app)
Đã chạy: (kết quả 4 lệnh)
Cần bên kia: (file cần Claude/ChatGPT sửa, hoặc "không")
```

Claude xem pull request của ChatGPT và ngược lại, khi chủ dự án yêu cầu. Người xem nêu lỗi kèm file và dòng; tác giả tự sửa trên nhánh của mình. Chỉ chủ dự án bấm merge. Merge xong thì bên còn lại lấy `main` mới trước khi làm tiếp.

Pull request đang mở trên GitHub là nơi xem việc nào đang làm. Trước khi bắt đầu, xem danh sách đó để tránh làm trùng.
