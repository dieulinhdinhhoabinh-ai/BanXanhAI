/* Bản Xanh AI – đếm ẩn danh lượt dùng (không ghi ảnh, tên, số điện thoại, vị trí).
   Mỗi điện thoại có một mã ngẫu nhiên lưu trên máy. Mỗi lần thoát hoặc chuyển ứng dụng,
   gửi một dòng tóm tắt: khám mấy lần, nghe mấy lần, mở màn hình nào.
   Mở link có ?thu=1 một lần để máy đó không bị đếm (máy của nhóm); ?thu=0 để đếm lại. */
(function () {
  'use strict';
  const DIA_CHI = 'https://script.google.com/macros/s/AKfycbwoeIZmFEfSbDtAq9diIibWqZ38vLI0O-36X5hBu76nQ9f1p4GK5ftf1DXbEeDAepfz/exec';
  const K = { id: 'bx_tk_id', dau: 'bx_tk_ngay_dau', nguon: 'bx_tk_nguon', thu: 'bx_tk_thu', cho: 'bx_tk_cho' };
  const doc = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (_) { return d; } };
  const ghi = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
  const xoa = (k) => { try { localStorage.removeItem(k); } catch (_) {} };
  const ma = () => { const a = new Uint8Array(8); (self.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => a[i] = Math.random() * 256); return Array.from(a, b => b.toString(16).padStart(2, '0')).join(''); };
  const sach = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 30);
  const ngayVN = (t) => new Date(t + 7 * 3600e3).toISOString().slice(0, 10);

  // ----- bộ đếm hiện trên đầu app (máy của nhóm vẫn xem được, chỉ không bị đếm) -----
  const CSS_DEM = '.bx-dem{margin-left:auto;flex:none;display:flex;flex-direction:column;align-items:flex-end;line-height:1.2;' +
    'background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.4);border-radius:12px;padding:5px 10px;color:#fff;white-space:nowrap}' +
    '.bx-dem-so{font-weight:800;font-size:16px}.bx-dem-chu{font-size:12px;opacity:.95}' +
    '@media (max-width:400px){.bx-dem{padding:4px 8px}.bx-dem-so{font-size:14px}.bx-dem-chu{font-size:11px}}' +
    // Máy tính: thanh chuyển màn hình nằm trên đầu trang, nên bộ đếm nổi ở góc dưới bên trái.
    '@media (min-width:1024px){.bx-dem{position:fixed;left:18px;bottom:18px;z-index:40;background:#0A6A33;border-color:#0A6A33;' +
    'box-shadow:0 4px 14px rgba(0,40,15,.3);padding:7px 14px}}' +
    '@media print{.bx-dem{display:none}}';
  function veDem(o) {
    if (!o || !(Number(o.luot) > 0)) return;
    const dau = document.querySelector('.dau-trong'); if (!dau) return;
    let el = document.getElementById('bxDem');
    if (!el) {
      const st = document.createElement('style'); st.textContent = CSS_DEM; document.head.appendChild(st);
      el = document.createElement('div'); el.id = 'bxDem'; el.className = 'bx-dem';
      el.title = 'Đếm ẩn danh: số lượt mở Bản Xanh AI và số máy đã dùng';
      el.innerHTML = '<span class="bx-dem-so"></span><span class="bx-dem-chu"></span>';
    }
    if (!el.parentNode) dau.appendChild(el);
    const f = (n) => Math.round(Number(n)).toLocaleString('vi-VN');
    el.firstChild.textContent = '👁 ' + f(o.luot) + ' lượt dùng';
    el.lastChild.textContent = Number(o.may) > 0 ? f(o.may) + ' máy đã dùng' : '';
  }
  function hienDem() {
    try { veDem(JSON.parse(doc('bx_tk_dem', 'null'))); } catch (_) {}
    if (navigator.onLine === false || !window.fetch) return;
    const ctrl = window.AbortController ? new AbortController() : null;
    if (ctrl) setTimeout(() => ctrl.abort(), 8000);
    fetch(DIA_CHI + '?dem=1', { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
      .then(r => r.ok ? r.json() : null)
      .then(o => {
        if (!o || !Number.isFinite(o.luot) || !Number.isFinite(o.may)) return;
        ghi('bx_tk_dem', JSON.stringify({ luot: o.luot, may: o.may }));
        veDem(o);
      }).catch(() => {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hienDem); else hienDem();

  // ----- tham số trên link -----
  let q; try { q = new URLSearchParams(location.search); } catch (_) { q = new URLSearchParams(''); }
  if (q.get('thu') === '1') ghi(K.thu, '1');
  if (q.get('thu') === '0') xoa(K.thu);
  const nguonLink = sach(q.get('nguon'));
  if (nguonLink && !doc(K.nguon, '')) ghi(K.nguon, nguonLink);
  if (doc(K.thu, '') === '1' || !/^https:\/\/script\.google\.com\//.test(DIA_CHI)) return;

  let id = doc(K.id, ''); if (!/^[0-9a-f]{16}$/.test(id)) { id = ma(); ghi(K.id, id); }
  const bayGio = Date.now();
  let dau = Number(doc(K.dau, '')); if (!(dau > 0 && dau <= bayGio)) { dau = bayGio; ghi(K.dau, String(dau)); }

  const ua = navigator.userAgent || '';
  const trinhDuyet = /Zalo/i.test(ua) ? 'zalo' : /FBAN|FBAV|FB_IAB|Messenger/i.test(ua) ? 'facebook' : /CriOS|Chrome/i.test(ua) && !/Edg/i.test(ua) ? 'chrome' : /Safari/i.test(ua) ? 'safari' : 'khac';
  const he = /Android/i.test(ua) ? 'android' : /iPhone|iPad|iPod/i.test(ua) ? 'ios' : /Windows|Macintosh|Linux/i.test(ua) ? 'may_tinh' : 'khac';
  const cheDo = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone ? 'app' : 'web';

  const phien = ma();
  let goi = 0, batDau = Date.now(), dangXem = document.visibilityState !== 'hidden';
  let d = moi();
  function moi() { return { kham: 0, cay: {}, nghe_vi: 0, nghe_muong: 0, mua: 0, bando: 0, tra: 0, so: 0, cai_app: 0, giay: 0, mo: 0 }; }
  d.mo = 1;

  // ----- ghi nhận việc làm trong app -----
  document.addEventListener('banxanh:kham', (e) => {
    d.kham++;
    try {
      const lan = e.detail && e.detail.lan; const bx = window.__banXanh;
      const c = lan && lan.cayChon && lan.cayChon !== 'tatca' ? lan.cayChon : (bx && bx.CAY_CUA_LOP && lan ? bx.CAY_CUA_LOP(String(lan.nhan || '')) : 'khac');
      const k = sach(c) || 'khac'; d.cay[k] = (d.cay[k] || 0) + 1;
    } catch (_) {}
  });
  document.addEventListener('banxanh:doc', (e) => { if (e.detail && e.detail.ngu === 'muong') d.nghe_muong++; else d.nghe_vi++; });
  document.addEventListener('click', (e) => {
    const b = e.target && e.target.closest && e.target.closest('nav.duoi button[data-man]');
    if (!b) return;
    const m = { 'man-mua': 'mua', 'man-bando': 'bando', 'man-tra': 'tra', 'man-so': 'so' }[b.dataset.man];
    if (m) d[m]++;
  }, true);
  window.addEventListener('appinstalled', () => { d.cai_app = 1; });

  // ----- gửi -----
  function coViec(x) { return x.mo || x.kham || x.nghe_vi || x.nghe_muong || x.mua || x.bando || x.tra || x.so || x.cai_app || x.giay >= 5; }
  function dongGoi() {
    if (dangXem) { d.giay += Math.round((Date.now() - batDau) / 1000); batDau = Date.now(); }
    if (!coViec(d)) return null;
    const t = Date.now();
    const goiTin = {
      v: 1, id, phien, goi: ++goi, ngay: ngayVN(t), ngay_dau: ngayVN(dau),
      so_ngay: Math.max(0, Math.round((Date.parse(ngayVN(t)) - Date.parse(ngayVN(dau))) / 864e5)),
      nguon: nguonLink || doc(K.nguon, '') || 'khong_ro', che_do: cheDo, trinh_duyet: trinhDuyet, he,
      mo: d.mo, giay: Math.min(d.giay, 4 * 3600), kham: d.kham,
      cay: Object.keys(d.cay).map(k => k + ':' + d.cay[k]).join(','),
      nghe_vi: d.nghe_vi, nghe_muong: d.nghe_muong, mua: d.mua, bando: d.bando, tra: d.tra, so: d.so, cai_app: d.cai_app
    };
    d = moi();
    return goiTin;
  }
  function hangCho() { try { const a = JSON.parse(doc(K.cho, '[]')); return Array.isArray(a) ? a : []; } catch (_) { return []; } }
  function gui(ds) {
    if (!ds.length) return true;
    const than = JSON.stringify(ds);
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(DIA_CHI, new Blob([than], { type: 'text/plain' }))) return true;
    } catch (_) {}
    try { fetch(DIA_CHI, { method: 'POST', mode: 'no-cors', keepalive: than.length < 60000, headers: { 'Content-Type': 'text/plain' }, body: than }); return true; } catch (_) { return false; }
  }
  function xa() {
    const g = dongGoi();
    let ds = hangCho(); if (g) ds.push(g);
    ds = ds.slice(-50);
    if (!ds.length) return;
    if (navigator.onLine === false || !gui(ds)) { ghi(K.cho, JSON.stringify(ds)); return; }
    xoa(K.cho);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { xa(); dangXem = false; }
    else { dangXem = true; batDau = Date.now(); }
  });
  window.addEventListener('pagehide', xa);
  window.addEventListener('online', () => { const ds = hangCho(); if (ds.length && gui(ds)) xoa(K.cho); });
  // Gửi dòng "đã mở app" sau 20 giây, để vẫn đếm được nếu trình duyệt Zalo đóng đột ngột.
  setTimeout(() => { if (document.visibilityState !== 'hidden') xa(); }, 20000);
})();
