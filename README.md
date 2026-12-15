# Bản Xanh AI – Biết đúng bệnh, phun đúng liều

Ứng dụng web chẩn đoán bệnh cây trồng bằng trí tuệ nhân tạo và hướng dẫn điều trị an toàn, tiết kiệm.
Chạy hoàn toàn trên trình duyệt điện thoại (TensorFlow.js), dùng được khi mất sóng sau lần mở đầu tiên.

- AI: MobileNetV2, 14 trạng thái trên lúa, ngô, mía, cam, chanh (kế thừa đề tài KHKT "AI chẩn đoán bệnh cây trồng", giải Nhất cấp tỉnh năm học 2025 – 2026).
- Điều trị theo 3 bậc, ưu tiên sinh học: canh tác → thuốc sinh học → thuốc hóa học đã đăng ký (Thông tư 75/2025/TT-BNNMT, sửa đổi bởi Thông tư 28/2026/TT-BNNMT), chỉ mở khi cán bộ khuyên.
  - Quy tắc hiển thị (15/12/2026): bậc 1 canh tác luôn làm trước. Bệnh có thuốc sinh học (loét chanh, xì mủ cam, lúa bị nấm, sâu cuốn lá, sâu đục thân) thì gợi ý thuốc sinh học; thuốc hóa học thu gọn, chỉ mở khi bậc 1, 2 không xử lý được. Bệnh chưa có thuốc sinh học (ngô cháy lá) thì ghi rõ "chưa có thuốc sinh học cho bệnh này" và gợi ý thuốc hóa học trong Danh mục. Bệnh chưa có cả hai (mía gỉ sắt, mía thối đỏ) thì chỉ hướng dẫn canh tác, báo cán bộ. Khi AI chưa chắc chắn, thuốc hóa học luôn bị khóa.
- Máy tính pha thuốc theo diện tích, cảnh báo thời gian cách ly, ẩn liều thuốc khi AI chưa chắc chắn.
- Sổ vườn ghi các lần xử lý, xuất tệp mở bằng Excel.

Dự án của học sinh Trường THCS Lạc Lương, xã Lạc Lương, tỉnh Phú Thọ.
Kết quả mang tính tham khảo; hỏi cán bộ kỹ thuật trước khi dùng thuốc bảo vệ thực vật.

## Mục Mùa vụ (thêm ngày 15/12/2026)

Các file: `mua_vu.js`, `mua_vu.css`, `mua_vu.json` (lịch mùa vụ 5 cây), `ban_tin.json` (bản tin nông vụ).

- **Mùa này có cây gì** tự tính theo ngày trên điện thoại, dựa vào khung thời vụ trong `mua_vu.json`.
- **Lịch chăm sóc** đang chờ cán bộ khuyến nông xã xác nhận. Khi cán bộ sửa, chỉ cần sửa `mua_vu.json` (ngày dạng `dd/mm`, số ngày tính từ ngày cấy/gieo/trồng). Không ghi liều lượng phân, thuốc.
- **Bản tin hằng tuần**: sửa `ban_tin.json` trên GitHub, thêm tin mới vào đầu mục `tin` (ngày, tiêu đề, tóm tắt 2–4 câu, nguồn, đường link). Tin của đối tác đã kiểm duyệt thêm `"loai": "doi_tac"`. Lịch tập huấn ghi vào `su_kien`; ưu đãi của đối tác ghi vào `uu_dai`.
- **Thời tiết** lấy từ Open-Meteo (miễn phí, không cần mã), chỉ cần mạng; mất mạng thì hiện bản đã lưu.
- **Trình diễn**: thêm `?ngay=2027-03-10` vào cuối địa chỉ web để xem lịch ở một ngày khác (ví dụ khi thuyết trình).
- Mọi ghi chép (ruộng, việc đã làm, hẹn khám lại) chỉ lưu trên điện thoại người dùng.

## Ba tiện ích thêm ngày 15/12/2026

Các file: `tien_ich.js`, `tien_ich.css` (sửa nhỏ ở `app.js`, `mua_vu.js`, `index.html`). Chạy được khi mất sóng, dữ liệu chỉ lưu trên điện thoại.

- **Đếm ngày cách ly.** Trong danh sách thuốc hóa học ở kết quả khám, bấm "Tôi đã phun thuốc này" → chọn ngày phun, ruộng → app báo "được thu hoạch từ ngày …" (ngày phun + số ngày cách ly trong `dieu_tri.json`), cho thêm nhắc vào lịch điện thoại (.ics hoặc Google Lịch). Ghi sổ vườn có thuốc hóa học cũng tự tính. Nếu ngày thu hoạch dự kiến ở mục Mùa vụ rơi vào thời gian cách ly, app cảnh báo đỏ ở đầu mục Mùa vụ, trong thẻ ruộng và ở ô "hôm nay" màn Khám cây. Ô "Ngày dự kiến thu hoạch" trong danh sách thuốc tự lấy từ mục Mùa vụ.
- **Chế độ dễ dùng cho người lớn tuổi.** Nút "Chữ to, dễ dùng" ở màn Khám cây: chữ và nút to hơn, màn đầu chỉ còn "Chụp ảnh cây" và "Nghe việc hôm nay" (đọc giai đoạn, việc chưa làm, nhắc cách ly, thời tiết; không đọc liều thuốc; hiện cả chữ cho máy chưa có giọng tiếng Việt). Nút "Nhờ con cháu cài giúp" gửi đường link và cách cài qua Zalo (hoặc chép để dán).
- **Kiểm tra thuốc trước khi mua** (mục "Tra thuốc" ở thanh dưới). Gõ tên thuốc (không cần dấu, gõ sai nhẹ vẫn gợi ý): thuốc sinh học / hóa học, dùng cho cây, bệnh nào, cách ly bao nhiêu ngày, có thuốc sinh học thay thế không, thuốc đang chờ Chi cục ý kiến; thuốc nhóm đã loại thì báo "Không dùng" kèm lý do; thuốc lạ báo "không có trong danh sách của app, hỏi cán bộ" (không kết luận là thuốc cấm).

## Giọng đọc ghi âm (cập nhật 15/12/2026)

- Web ưu tiên phát **giọng ghi âm** (thư mục `audio/vi`, `audio/muong`, danh sách trong `danh_sach.json`), để bà con không phải cài giọng đọc. Câu nào chưa có ghi âm: tiếng Mường thì phát bản tiếng Việt đã ghi âm; chưa có cả hai thì điện thoại tự đọc.
- Đợt 1 (đã có): 74 câu tiếng Việt (gồm 22 tên thuốc), 52 câu tiếng Mường, đủ cho phần đọc kết quả khám.
- Đợt 2 (cần thu): 52 câu mới trong bảng `CAU_DOC` của `app.js`: ưu tiên thuốc sinh học (`chung_*`), Nghe việc hôm nay (`hn_*`), việc theo giai đoạn 5 cây (`mv_*`), thời tiết (`tt_*`), tra thuốc (`tra_*`). Câu cố định, không có tên ruộng, ngày tháng, liều thuốc.
- Thêm ghi âm mới: đặt file `<mã câu>.mp3` vào `audio/vi` hoặc `audio/muong`, thêm dòng `"<mã câu>": "<mã câu>.mp3"` vào `danh_sach.json` của thư mục đó, rồi đổi số phiên bản `CACHE` trong `sw.js`.
