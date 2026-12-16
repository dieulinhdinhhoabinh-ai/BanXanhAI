/* Bản Xanh AI – cấu hình công khai. Không đưa mật khẩu, mã bí mật hoặc thông tin cá nhân vào đây. */
window.BXConfig = Object.freeze({
  // Để trống dùng ban_do.json trên GitHub Pages. Nếu dùng Google Sheets, dán URL triển khai kết thúc /exec.
  banDoAPI: 'https://script.google.com/macros/s/AKfycbx7qIR4oIjcQ2pmuR7o93cDha9bAP5lku78YgYf3-vx0U5JT4FjCTc2xhDp7f0nlusVwA/exec',
  // Để trống nếu chưa có số của đơn vị phụ trách đăng ký.
  lienHe: '',
  // Mức dự kiến, đồng. Dùng một nguồn cho bảng giá và nội dung đăng ký.
  gia: Object.freeze({plus:99000, tochuc:1500000, tuvan:80000, taphuan:2000000})
});
