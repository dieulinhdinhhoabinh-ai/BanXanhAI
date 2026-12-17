# BẢN XANH AI – Ứng dụng trí tuệ nhân tạo chẩn đoán bệnh cây trồng, điều trị an toàn, tiết kiệm

**Hiểu cây – Giảm chi phí – Xanh bản làng**

Dự án của học sinh Trường THCS Lạc Lương, tỉnh Phú Thọ. Bản thử nghiệm hỗ trợ đối chiếu ảnh của 5 loại cây với 14 trạng thái, xem lịch mùa vụ, tra cứu tên thuốc, ghi sổ và tổng hợp phiếu cộng đồng.

## Sử dụng

- **Khám cây** phân tích ảnh trên thiết bị. Điểm mô hình cho biết mức khớp với các mẫu đã học. Cần đối chiếu thực địa trước khi đưa ra quyết định. Người dùng có thể tự chọn góp phiếu kèm ảnh minh chứng hoặc gửi riêng ảnh cho cán bộ.
- **Chữ to, dễ dùng** đơn giản hóa màn hình cho người lớn tuổi. Giọng Mường dùng các câu được thu sẵn. Nếu thiếu, ứng dụng thử bản tiếng Việt rồi đến giọng máy và hiện thông báo.
- **Mùa vụ** hiển thị ngày dự kiến và trạng thái thẩm định. Dự báo từ Open-Meteo cần mạng để cập nhật. Chỉ khi người dùng chọn và xác nhận dùng vị trí cá nhân, tọa độ làm tròn mới được dùng thay khu vực mặc định cho các truy vấn thời tiết. Có thể xóa vị trí này.
- **Bản đồ** hiển thị tổng hợp theo khu vực, cây và tuần. Chọn điểm để xem thống kê, lọc, tải CSV hoặc in báo cáo. Nút “Xem minh họa” dùng số liệu giả lập có gắn nhãn, tách riêng khỏi nguồn công bố.
- **Tra thuốc** chỉ tra tên trong dữ liệu của nhóm khi kho đang chờ thẩm định. Bản thử nghiệm tạm ẩn hướng dẫn dùng thuốc và liều trong kết quả. Báo cáo PDF giúp trao đổi với người phụ trách.
- **Sổ vườn** giữ dữ liệu tại trình duyệt đang dùng. Xuất CSV trước khi đổi máy hay xóa dữ liệu trình duyệt. Các gói dịch vụ và mã kích hoạt chỉ phục vụ thí điểm. Web không xử lý thanh toán.

## Bản đồ cộng đồng

Phiếu được tạo khi người dùng chọn khu vực, cây, ngày, ghi nhận ban đầu và đồng ý. Với sổ trực tuyến đã cập nhật Apps Script, có thể tự nguyện gửi thêm ảnh cây. Ảnh của lần khám có thể được đính kèm cùng gợi ý và điểm AI. Ảnh chọn khác không mang điểm AI của lần khám cũ. Phiếu không yêu cầu tên, số điện thoại hay GPS.

Ảnh được xử lý lại trên máy, tối đa 400 KB một ảnh, lưu trong thư mục Drive hạn chế của nhóm. Chỉ gửi khi người dùng xác nhận. Người phụ trách có quyền chỉnh sửa bảng tính riêng và xem thư mục ảnh. Bản đồ, CSV và báo cáo tổng hợp chỉ chứa thống kê; đường dẫn ảnh, mã phiếu và ghi chú nội bộ không xuất hiện. Giữ mã để tra trạng thái, gửi tối đa một ảnh bổ sung sau ảnh đầu, hoặc đề nghị cán bộ sửa và rút phiếu. Nếu chưa có mạng hay chưa cấu hình sổ trực tuyến, có thể giữ mã và chuyển ảnh riêng cùng mã qua kênh đã thỏa thuận.

Người phụ trách xem ảnh hoặc kiểm tra thực tế trước khi duyệt. Với sổ Google Sheets, chọn cả kết luận (cột F) và căn cứ đối chiếu (cột L). Người gửi xem phản hồi bằng nút Tra phiếu. Dữ liệu được gom theo thứ Hai đầu tuần, khu vực và cây. Chỉ nhóm từ 3 phiếu được công bố. Số phiếu không phải số hộ hay tỉ lệ bệnh trong cộng đồng. Các nhóm dưới ngưỡng hoặc chưa xác minh không xuất hiện. Tệp tổng hợp không chứa mã của từng lượt.

Các điểm trên sơ đồ là mốc xấp xỉ, tính từ một số tọa độ xóm trong [danh mục địa danh Hòa Bình, Thông tư 46/2013/TT-BTNMT](https://lawplayer.com/vn/act/vn-vbpl-138928). Tên khu vực theo địa bàn trước sắp xếp, thuận tiện cho người dân nhận biết. Không dùng sơ đồ để xác định ranh giới hoặc tìm vị trí hộ.

## Thêm xã mới

Mỗi xã có một khối trong `xa/cac_xa.js`; mã xã viết thường, không dấu, nối bằng gạch ngang (ví dụ `yen-thuy`). Web chọn xã theo thứ tự: đường link `?xa=<mã xã>`, lựa chọn đã lưu trên máy, xã mặc định `lac-luong`. Khi có từ hai xã trở lên, máy chưa chọn sẽ được hỏi một lần; trên bản đồ có nút "Đổi xã".

1. Xã đồng ý tham gia (gói Xã). Cán bộ cung cấp danh sách khu vực (xã cũ hoặc cụm thôn) và tên một xóm ở giữa mỗi khu vực để lấy tọa độ ước tính.
2. Chép khối `'lac-luong'` trong `xa/cac_xa.js`, đổi mã và sửa: `ten`, `tinh`, `viTri`, `khuVuc` (mã 2 chữ in hoa, không đổi sau khi đã có phiếu), `ghiChuKhuVuc`, `donViLienHe`, `viDuThon`, `lienHe`. Bỏ dòng `chieu` để web tự căn bản đồ.
3. Tạo thư mục `xa/<mã xã>/` với `ban_do.json` (bắt đầu bằng `{"updated":null,"rows":[]}`), `mua_vu.json` (lịch đã được cán bộ xã xác nhận), `ban_tin.json`; khai báo đường dẫn trong `tep`. Chưa có lịch riêng thì để tạm tệp chung và ghi rõ "chờ cán bộ xã xác nhận".
4. Nếu dùng sổ Google Sheets: tạo bảng tính và bản Apps Script riêng cho xã, sửa danh sách `zones` trong tệp `.gs` trùng mã khu vực ở bước 2, dán link `/exec` vào `banDoAPI`. Mỗi xã có cán bộ duyệt phiếu riêng.
5. Kiểm tra bằng link `?xa=<mã xã>`: tên xã ở Bản đồ và Mùa vụ, các điểm khu vực, ô chọn khu vực, góp thử một phiếu. In mã QR theo đúng link này cho xã đó.
6. Cây trồng khác 5 cây hiện có cần ảnh và huấn luyện lại mô hình; tiếng dân tộc khác tiếng Mường cần thu âm riêng.

Xã đang chạy thử hoặc để giới thiệu thì thêm `an: true`: xã đó không hiện trong hộp chọn, chỉ mở bằng link `?xa=<mã xã>` và không lưu làm xã mặc định trên máy. Xã `minh-hoa` là ví dụ (dữ liệu giả lập).

Không cần tăng phiên bản `sw.js` khi chỉ thêm hoặc sửa xã: `xa/cac_xa.js` và dữ liệu trong `xa/` luôn được hỏi mạng trước.

## Cấu trúc và vận hành

- Giữ các thư mục `model/`, `vendor/`, `fonts/`, `img/`, `audio/` cùng `manifest.webmanifest` và ba tệp dữ liệu nghiệp vụ cũ. Bản nâng cấp không thay mô hình MobileNetV2 kế thừa từ đề tài KHKT trước đó. Mô hình chạy bằng TensorFlow.js.
- `xa/cac_xa.js` chứa thông tin riêng của từng xã: tên, vị trí thời tiết, khu vực bản đồ, tệp dữ liệu, liên hệ, đường link Apps Script. `cau_hinh.js` chọn xã đang dùng và giữ giá dự kiến. Không ghi mật khẩu hoặc khóa bí mật vào hai tệp này.
- `ban_do_core.js` lấy khu vực theo xã đang dùng, định nghĩa loại cây, danh mục dấu hiệu và quy tắc tổng hợp. `cong_dong.js`, `cong_dong.css` điều khiển giao diện. Mặc định chỉ đọc `ban_do.json` cùng thư mục.
- Chỉ công bố dữ liệu tổng hợp đạt ngưỡng. Giữ bảng tính, thư mục ảnh và mã phiếu riêng. Bản cập nhật Apps Script bổ sung cột H–O, giữ nguyên A–G; chỉ người quản lý triển khai và cấp quyền cho cán bộ được phân công.
- `mua_vu.json`, `ban_tin.json`, `dieu_tri.json` là các nguồn dữ liệu có thể cập nhật độc lập. Lịch trong bản dùng thử cần được cán bộ địa phương đối chiếu.
- Đặt tệp âm thanh đã được phép sử dụng vào `audio/vi/` hoặc `audio/muong/`. Thêm cặp mã câu và tên tệp vào đối tượng `cau` trong `danh_sach.json` của ngôn ngữ tương ứng. Kiểm tra từng bản thu trên máy thật.
- Dùng máy chủ cục bộ hoặc HTTPS. Từ thư mục dự án có thể chạy `python -m http.server 8000` rồi mở http://localhost:8000/. Mở lần đầu có Internet và chờ tải đủ tài nguyên trước khi thử tắt mạng. Trình duyệt có thể thu hồi bộ nhớ đệm khi thiếu dung lượng.
- Khi thay mã giao diện hoặc âm thanh, tăng hậu tố `CACHE` trong `sw.js`. Khi thay mô hình, đổi cả phiên bản `MODEL_CACHE` trong `app.js` và kiểm tra đúng thứ tự 14 lớp. Mở lại trang sau khi bản mới triển khai.

Dự án đang được thử nghiệm. Số liệu minh họa, bảng giá dự kiến và kết quả AI chưa được xác nhận không dùng làm bằng chứng về hiệu quả hay doanh thu thực tế.
