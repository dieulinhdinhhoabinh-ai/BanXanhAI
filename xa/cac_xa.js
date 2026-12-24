/* Bản Xanh AI – danh sách xã dùng ứng dụng.
   Mỗi xã một khối. Thêm xã mới: chép nguyên khối 'lac-luong', đổi mã (chữ thường, không dấu, nối bằng gạch ngang)
   và sửa nội dung. Mở web theo đường link: .../BanXanhAI/?xa=<mã xã>  (in mã QR theo link này cho từng xã).
   Không đưa mật khẩu, mã bí mật hay thông tin cá nhân vào tệp này. Hướng dẫn chi tiết: README.md, mục "Thêm xã mới". */
window.BXCacXa = Object.freeze({

  'lac-luong': {
    ten: 'Lạc Lương',                 // tên xã, không có chữ "xã"
    tinh: 'Phú Thọ',
    // Vị trí mặc định để lấy dự báo thời tiết (giữa xã, làm tròn 2 chữ số)
    viTri: { lat: 20.47, lon: 105.62 },
    // Khu vực trên bản đồ cộng đồng: mã 2 chữ in hoa (không đổi sau khi đã có phiếu), tên, tọa độ ước tính.
    // 'ghi' (không bắt buộc) hiện thêm trong ô chọn khu vực.
    khuVuc: {
      LS: { name: 'Lạc Sỹ',    lat: 20.516, lon: 105.572 },
      LL: { name: 'Lạc Lương', lat: 20.474, lon: 105.617 },
      DP: { name: 'Đa Phúc',   lat: 20.444, lon: 105.579 },
      BH: { name: 'Bảo Hiệu',  ghi: 'gồm cả Lạc Hưng cũ', lat: 20.453, lon: 105.648 }
    },
    ghiChuKhuVuc: 'Mỗi điểm đại diện cho một khu vực theo tên xã trước sắp xếp năm 2025: Lạc Sỹ, Lạc Lương, Đa Phúc, Bảo Hiệu. Khu vực Bảo Hiệu gồm cả xã Lạc Hưng cũ (nhập vào Bảo Hiệu từ 01/01/2020 theo Nghị quyết 830/NQ-UBTVQH14).',
    // Cách vẽ bản đồ đã căn sẵn cho Lạc Lương. Xã mới bỏ trống dòng này, web tự căn theo các khu vực.
    chieu: { lon0: 105.61, lat0: 20.516, kx: 3550, ky: 3790 },
    // Tệp dữ liệu riêng của xã. Xã mới đặt trong thư mục xa/<mã xã>/
    tep: { banDo: 'ban_do.json', muaVu: 'mua_vu.json', banTin: 'ban_tin.json' },
    // Link Google Apps Script của xã (kết thúc /exec). Để trống thì dùng tệp banDo ở trên.
    banDoAPI: 'https://script.google.com/macros/s/AKfycbzkbn45ndZbrDdIKtuaShcfnnrOsuePxVDVya-tlslMhpLf_eL69yFA9c_Pg9m4dwQyrw/exec',
    // Số điện thoại nhận đăng ký dịch vụ của xã. Để trống thì hiện hướng dẫn liên hệ trực tiếp.
    lienHe: '',
    donViLienHe: 'Trường THCS Lạc Lương',
    viDuThon: 'Xóm Nghia, xã Lạc Lương'
  }

  ,
  // Xã minh họa để giới thiệu cách dùng cho xã khác. an: true nên bà con không thấy trong hộp chọn xã.
  // Mở bằng link: .../BanXanhAI/?xa=minh-hoa . Số liệu, khu vực đều là giả lập.
  'minh-hoa': {
    an: true,
    ten: 'Minh Họa (dữ liệu giả lập)',
    tinh: 'Phú Thọ',
    viTri: { lat: 21.08, lon: 105.30 },
    khuVuc: {
      TA: { name: 'Thôn A', lat: 21.105, lon: 105.270 },
      TB: { name: 'Thôn B', lat: 21.082, lon: 105.318 },
      TC: { name: 'Thôn C', ghi: 'gồm cả xóm D', lat: 21.058, lon: 105.288 }
    },
    ghiChuKhuVuc: 'Đây là xã minh họa với dữ liệu giả lập, dùng để giới thiệu cách Bản Xanh AI mở rộng sang xã khác. Khu vực và tọa độ không phải địa bàn thật.',
    tep: { banDo: 'xa/minh-hoa/ban_do.json', muaVu: 'mua_vu.json', banTin: 'ban_tin.json' },
    banDoAPI: '',
    lienHe: '',
    donViLienHe: 'đơn vị phụ trách của xã',
    viDuThon: 'Thôn A, xã Minh Họa'
  }

});
