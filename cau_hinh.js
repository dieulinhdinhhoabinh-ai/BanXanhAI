/* Bản Xanh AI – cấu hình công khai. Không đưa mật khẩu, mã bí mật hoặc thông tin cá nhân vào đây.
   Thông tin riêng của từng xã nằm ở xa/cac_xa.js. Tệp này chọn xã đang dùng:
   1) theo đường link ?xa=<mã xã> (mã QR in cho từng xã), 2) theo lựa chọn đã lưu trên máy, 3) xã mặc định. */
(function () {
  'use strict';
  const MAC_DINH = 'lac-luong';
  const KHOA = 'banxanh_xa_v1';
  const ds = window.BXCacXa || {};
  const coXa = (m) => typeof m === 'string' && Object.prototype.hasOwnProperty.call(ds, m);
  // Xã có an: true (xã minh họa, xã đang chạy thử) chỉ mở được bằng link ?xa=<mã>, không hiện trong hộp chọn.
  const hien = Object.keys(ds).filter((m) => !ds[m].an);
  const doc = () => { try { return localStorage.getItem(KHOA); } catch (_) { return null; } };
  const luu = (m) => { try { localStorage.setItem(KHOA, m); } catch (_) {} };

  let tuLink = null;
  try { tuLink = new URLSearchParams(location.search).get('xa'); } catch (_) {}
  let ma = null, daChon = false;
  if (coXa(tuLink)) { ma = tuLink; if (!ds[ma].an) luu(ma); daChon = true; }
  else if (coXa(doc()) && !ds[doc()].an) { ma = doc(); daChon = true; }
  else ma = coXa(MAC_DINH) ? MAC_DINH : hien[0];

  const xa = ds[ma] || {};
  const tep = Object.assign({ banDo: 'ban_do.json', muaVu: 'mua_vu.json', banTin: 'ban_tin.json' }, xa.tep || {});

  window.BXConfig = Object.freeze({
    maXa: ma,
    xa: xa,
    tenXa: xa.ten || '',
    tep: Object.freeze(tep),
    // Để trống dùng tệp banDo của xã trên GitHub Pages. Nếu dùng Google Sheets, dán URL triển khai kết thúc /exec vào xa/cac_xa.js.
    banDoAPI: xa.banDoAPI || '',
    lienHe: xa.lienHe || '',
    // Mức dự kiến, đồng. Dùng một nguồn cho bảng giá và nội dung đăng ký.
    gia: Object.freeze({ plus: 99000, tochuc: 1500000, tuvan: 100000, taphuan: 2000000 }),
    soXa: hien.length,
    laMinhHoa: !!xa.an,
    danhSachXa: hien.map((m) => ({ ma: m, ten: ds[m].ten, tinh: ds[m].tinh })),
    chonXa: (m) => { if (coXa(m)) { luu(m); const u = new URL(location.href); u.searchParams.set('xa', m); location.href = u.href; } }
  });

  // Hộp chọn xã: tự hiện khi có từ 2 xã trở lên mà máy chưa chọn; hoặc khi bấm "Đổi xã".
  function hoiXa() {
    if (document.querySelector('.bx-chon-xa')) return;
    const hop = document.createElement('div');
    hop.className = 'bx-chon-xa';
    hop.setAttribute('role', 'dialog');
    hop.setAttribute('aria-modal', 'true');
    hop.setAttribute('aria-label', 'Chọn xã');
    const sach = (t) => String(t || '').replace(/[<>&"]/g, '');
    hop.innerHTML = '<div class="bx-chon-xa-the"><h2>Bà con ở xã nào?</h2><p>Chọn một lần, máy sẽ nhớ cho lần sau.</p>' +
      hien.map((m) => '<button type="button" class="nut' + (m === ma && daChon ? ' chinh' : '') + '" data-xa="' + m + '">Xã ' + sach(ds[m].ten) +
        (ds[m].tinh ? ', ' + sach(ds[m].tinh) : '') + '</button>').join('') +
      (daChon ? '<button type="button" class="nut phu-xa" data-dong>Để sau</button>' : '') + '</div>';
    hop.addEventListener('click', (e) => {
      const b = e.target.closest('[data-xa]');
      if (b) { window.BXConfig.chonXa(b.dataset.xa); return; }
      if (e.target.closest('[data-dong]')) hop.remove();
    });
    document.body.appendChild(hop);
    const dau = hop.querySelector('button'); if (dau) dau.focus();
  }
  if (!daChon && hien.length > 1) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hoiXa); else hoiXa();
  }
  window.BXHoiXa = hoiXa;
})();
