# Giọng đọc AI – Khám phá Việt Nam

Robot trên GitHub Actions (`.github/workflows/giong-ai.yml` → `tools/giong_ai.py`) tạo giọng Trâu Con (Google Gemini, giọng **Kore**, miền Bắc) cho 1256 câu trong `can-doc.tsv`, lưu thẳng vào đúng thư mục âm thanh của kho. Cách làm giống kho vuihoctiengviet và venhaem.

- **Chạy khi nào:** mỗi ngày lúc 08:47 UTC, khi sửa `chay.txt`, hoặc bấm tay ở Actions → "Giọng đọc AI" → Run workflow.
- **Cần:** secret `GEMINI_API_KEY` (của tổ chức CVCEC hoặc của kho này).
- **Xem tiến độ:** `trang-thai.md`. Nhật ký lần chạy: `nhat-ky.txt`.
- **Nghe lại:** `kiem-tra.tsv` ghi điểm giống (0–1) giữa câu cần đọc và điều Whisper nghe được. Câu dưới 0,75 nên nghe kỹ. Với chữ cái, vần và đánh vần, Whisper hay nghe sai nên các câu này luôn cần người nghe.
- **Đọc lại một câu:** xoá tệp mp3 của câu đó; lần chạy sau robot tạo lại.
- **Không tạo một câu (để người thu tay):** ghi đường dẫn tệp (cột `tep`) vào `bo.txt`, mỗi dòng một tệp.
- **Tệp đã có không bị ghi đè**, kể cả bản thu giọng người thật đặt vào sau.
- Cột `cach` trong `can-doc.tsv`: trống = câu thường · `van` = chữ cái, vần, đánh vần (đọc theo âm) · `truyen` = kể chuyện · `nhip` / `ca-bai` = đồng dao, vè đọc theo nhịp.
- `en` = câu **tiếng Anh** (thêm 04-12-2026, CVCEC báo giọng máy đọc tiếng Anh bị bóp nghẹt): phần giải thích EN của mỗi trạm, thẻ Ghi nhớ, nghĩa thẻ từ, câu đố và hai dòng hướng dẫn có loa. Robot đọc bằng **giọng nữ Kore** (đổi bằng `GIONG_EN=` trong `chay.txt`), lời nhắc tiếng Anh, Whisper nghe lại bằng tiếng Anh; tệp là `audio/kore/e<mã>.mp3`, trang tự phát tệp này thay giọng máy.
- **Thêm câu tiếng Anh sau khi sửa `js/stops.js`:** chạy `node tools/tao_can_doc_en.js` (chỉ thêm câu còn thiếu, không đổi dòng tiếng Việt).
- **Làm câu tiếng Anh trước:** thêm dòng `UU_TIEN=en` vào `chay.txt` (lưu tệp là robot chạy ngay một lần); bỏ dòng đó để về thứ tự cũ.
