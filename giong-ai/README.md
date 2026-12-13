# Giọng đọc VieNeu – Khám phá Việt Nam

Từ 13-12-2026 (CVCEC duyệt), câu tiếng Việt trong `can-doc.tsv` (tệp `audio/kore/v<mã>.mp3`, mã = `KP.speechKey` của câu; thư mục giữ tên cũ) đọc bằng **VieNeu-TTS v3 Turbo** (gói `vieneu` 3.8.7, Apache-2.0), thay giọng AI Kore (Google Gemini) cũ. Giọng tạm, dùng tới khi có giọng người thu.

- **Phân giọng:** `node tools/phan-giong.js` (workflow tự chạy) đi lại các câu như `KP.allSpeech` và ghi `giong.tsv`:
  - giọng nam **Hải Đăng** – lời Trâu Con: câu cố định `KP.PH` (chào, hướng dẫn, khen, động viên, lời nhắc), lời kể của trạm (`story`), lời trong phim (`VIDEO_FILES` cues), lời trò chơi (`intro`, `prompt`, `doneMsg`, lời nhắc `rounds.say`), câu hỏi “… nghĩa là gì?”;
  - giọng nữ **Ngọc Huyền** – bài: đường đi, Ghi nhớ, thẻ từ, câu ví dụ, món ăn, Bạn có biết, câu đố và đáp án, lựa chọn, đồ vật, màu, câu xếp chữ, ca dao, “X nghĩa là Y.”, số đếm, hướng, giá tiền;
  - câu dùng ở cả hai vai → Ngọc Huyền, cột `ly_do` ghi `nghi-ngo` (7 câu, đa số câu trong lời kể trùng thẻ Ghi nhớ).
- **Câu tiếng Anh** (cột `cach` = `en`, thêm bằng `node tools/tao_can_doc_en.js`): robot không đọc (`BO_CACH=en` trong `chay.txt`); trang đọc bằng giọng máy qua bộ mẫu.
- **Robot:** `.github/workflows/giong-ai.yml` → `tools/giong_vieneu.py`, chạy trên GitHub Actions (CPU, không cần khoá API). Chạy khi sửa `chay.txt`, `can-doc.tsv`, `giong.tsv` hoặc `bo.txt`, hoặc bấm tay ở Actions → "Giọng đọc VieNeu" → Run workflow. Sau mỗi lần lưu, `tools/gan_giong.py` ghi `js/audio-manifest.js`.
- **Phim của trạm:** phát giọng theo phụ đề bằng các tệp này, nên đổi tệp là đổi giọng trong phim, không cần dựng lại video.
- **Sổ tệp đã tạo:** `vieneu.tsv` (giọng, mã chữ, độ dài, độ to). Câu sửa chữ hoặc đổi giọng thì robot tạo lại. Tệp có sẵn mà sổ chưa ghi (bản thu người thật đặt vào sau) thì giữ nguyên.
- **Nghe kỹ:** `vieneu-kiem-tra.tsv`. **Đọc lại một câu:** xoá dòng của tệp đó trong `vieneu.tsv` (hoặc xoá tệp). **Không tạo một câu:** ghi đường dẫn tệp vào `bo.txt`.
- **Tiến độ:** `trang-thai.md`; nhật ký: `nhat-ky.txt`.
