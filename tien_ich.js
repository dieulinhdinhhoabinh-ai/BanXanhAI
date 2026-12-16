/* Bản Xanh AI – 3 tiện ích (thêm ngày 15/12/2026):
   1. Đếm ngày cách ly: ghi ngày phun thuốc hóa học → "mốc cách ly tham khảo ngày …", nhắc vào lịch điện thoại,
      cảnh báo khi ngày thu hoạch dự kiến (mục Mùa vụ) rơi vào thời gian cách ly.
   2. Chế độ dễ dùng cho người lớn tuổi: chữ to, nút to, màn đầu chỉ còn "Chụp ảnh" và "Nghe việc hôm nay";
      nút "Nhờ con cháu cài giúp" gửi đường link và cách cài qua Zalo.
   3. Kiểm tra tên thuốc trước khi mua: so với danh sách thuốc của app (dieu_tri.json), chạy cả khi mất sóng.
   Tất cả lưu trên điện thoại (localStorage). Không đọc to liều thuốc. */
(function () {
  'use strict';

  const K_CL = 'banxanh_cachly_v1', K_DD = 'banxanh_dedung_v1', K_TT = 'banxanh_thoitiet_v1';
  const THU = ['chủ nhật', 'thứ hai', 'thứ ba', 'thứ tư', 'thứ năm', 'thứ sáu', 'thứ bảy'];
  const TEN_CAY = { lua: 'Lúa', ngo: 'Ngô', mia: 'Mía', cam: 'Cam', chanh: 'Chanh' };
  const CAY_SO = { 'Lúa': 'lua', 'Ngô': 'ngo', 'Mía': 'mia', 'Cam': 'cam', 'Chanh': 'chanh' };

  // ================== TIỆN ÍCH ==================
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const docLuu = (k, md) => { try { return JSON.parse(localStorage.getItem(k)) ?? md; } catch (e) { return md; } };
  const ghiLuu = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const cau = () => window.__banXanh || {};
  const MV = () => window.BanXanhMuaVu || {};
  const thongBao = (chu) => { if (cau().thongBao) cau().thongBao(chu); };
  const kho = () => (cau().kho ? cau().kho() : {});
  const p2 = (n) => String(n).padStart(2, '0');
  const ngay0 = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const tuISO = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
  const raISO = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const cong = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const cach = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
  const ddmm = (d) => `${p2(d.getDate())}/${p2(d.getMonth() + 1)}`;
  const ddmmyy = (d) => `${ddmm(d)}/${d.getFullYear()}`;
  const homNay = () => (MV().homNay ? MV().homNay() : ngay0(new Date()));
  const DIA_CHI = () => location.origin + location.pathname;
  const chuDauThuong = (s) => s.charAt(0).toLowerCase() + s.slice(1);   // "Ruộng Đồng Chùa" → "ruộng Đồng Chùa"
  /* bỏ dấu, chữ thường, bỏ khoảng trắng và ký tự lạ: "Prevathon 200 SC" → "prevathon200sc" */
  const chuan = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]/g, '');

  /* lớp bệnh → các cây trong mục Mùa vụ */
  function cayCuaNhan(nhan) {
    if (!nhan) return [];
    if (nhan === 'benh_loet_chanh') return ['cam', 'chanh'];
    const dau = nhan.split('_')[0];
    return TEN_CAY[dau] ? [dau] : [];
  }
  const dsRuong = (cays) => (MV().dsMV ? MV().dsMV() : []).filter((m) => !m.ketThuc && (!cays || cays.includes(m.cay)));
  const tenRuong = (m) => (MV().tenMV ? MV().tenMV(m) : (m.ten || TEN_CAY[m.cay]));

  /* Ngày thu hoạch dự kiến của một ruộng (cây ngắn ngày). Cây lâu năm trả về null. */
  function thuDuKien(m) {
    const B = MV(), DL = B.DL && B.DL(); if (!DL || !DL.cay[m.cay]) return null;
    const c = DL.cay[m.cay]; if (c.lau_nam) return null;
    const vu = c.vu[m.vu]; if (!vu || !m.ngay) return null;
    return cong(tuISO(m.ngay), vu.tong - (m.lech || 0));
  }
  /* cam, chanh: hôm nay có trong khoảng thu hoạch chính không (khoảng có thể vắt qua năm mới) */
  function dangMuaThu(m, d) {
    const B = MV(), DL = B.DL && B.DL(); if (!DL || !DL.cay[m.cay] || !DL.cay[m.cay].thu) return false;
    const [a, b] = DL.cay[m.cay].thu.map((s) => { const [dd, mm] = s.split('/').map(Number); return mm * 100 + dd; });
    const x = (d.getMonth() + 1) * 100 + d.getDate();
    return a <= b ? x >= a && x <= b : x >= a || x <= b;
  }
  /* cho app.js: điền sẵn "Ngày dự kiến thu hoạch" ở danh sách thuốc */
  function ngayThuDuKien(nhan) {
    const d = homNay();
    for (const m of dsRuong(cayCuaNhan(nhan))) {
      const t = thuDuKien(m);
      if (t && cach(d, t) >= 0) return { iso: raISO(t), ten: tenRuong(m) };
    }
    return null;
  }

  // ================== 1. ĐẾM NGÀY CÁCH LY ==================
  /* Tìm thuốc hóa học trong kho theo tên (bỏ dấu, không phân biệt hoa thường). */
  function timThuocHH(ten) {
    if(!cau().daThamDinh?.())return null;
    const k = chuan(ten); if (!k) return null;
    for (const e of Object.values(kho())) {
      if (!e || !e.bac3_thuoc) continue;
      const t = e.bac3_thuoc.find((x) => chuan(x.ten) === k && x.cach_ly_ngay != null && !x.cho_chi_cuc);
      if (t) return t;
    }
    return null;
  }
  const dsCL = () => docLuu(K_CL, []);
  const ngayDuoc = (x) => cong(tuISO(x.ngayPhun), x.cachLy);
  const dangCachLy = (d) => dsCL().filter((x) => cach(d, ngayDuoc(x)) > 0).sort((a, b) => ngayDuoc(a) - ngayDuoc(b));
  function tenCL(x) {
    const m = x.mvId ? (MV().dsMV ? MV().dsMV() : []).find((r) => String(r.id) === String(x.mvId)) : null;
    if (m) return tenRuong(m);
    return x.cay ? `${x.cay === 'cam' || x.cay === 'chanh' ? 'Vườn' : 'Ruộng'} ${TEN_CAY[x.cay].toLowerCase()}` : 'Ruộng, vườn khác';
  }
  function themCL(x) {
    const ds = dsCL();
    // không ghi trùng: cùng thuốc, cùng ngày phun, cùng ruộng
    if (ds.some((y) => y.thuoc === x.thuoc && y.ngayPhun === x.ngayPhun && String(y.mvId || '') === String(x.mvId || '') && y.cay === x.cay)) return null;
    x.id = Date.now() + Math.floor(Math.random() * 1000);
    ds.push(x);
    // giữ gọn: bỏ các lần đã hết cách ly hơn 60 ngày
    const d = homNay();
    ghiLuu(K_CL, ds.filter((y) => cach(ngayDuoc(y), d) < 60));
    if (MV().capNhat) MV().capNhat();
    return x;
  }
  /* các lần phun đang cách ly của một ruộng: ghi đúng ruộng, hoặc ghi theo cây mà chưa chọn ruộng */
  const clCuaRuong = (m, d) => dangCachLy(d).filter((x) => String(x.mvId || '') === String(m.id) || (!x.mvId && x.cay === m.cay));

  function suKienCL(x) {
    const den = ngayDuoc(x), ten = tenCL(x);
    return { ngay: den, td: `Kiểm tra thời gian cách ly cho ${ten}`,
      nd: `Đã phun ${x.thuoc} ngày ${ddmmyy(tuISO(x.ngayPhun))}; thời gian cách ly ${x.cachLy} ngày. Đối chiếu lại nhãn và mọi lần sử dụng tại ${ten} với cán bộ trước khi thu hoạch. Bản Xanh AI: ${DIA_CHI()}` };
  }
  function nutLich(x) {
    const s = suKienCL(x), B = MV();
    const gg = B.linkGoogle ? B.linkGoogle(s.td, s.nd, s.ngay) : '#';
    return `<div class="cl-nut"><button type="button" class="nut nut-nho" data-cl-ics="${x.id}">📅 Nhắc vào lịch điện thoại</button>
      <a class="nut nut-nho" target="_blank" rel="noopener" href="${esc(gg)}">🔔 Google Lịch</a></div>`;
  }
  /* cảnh báo khi ngày thu hoạch dự kiến rơi vào thời gian cách ly */
  function canhBaoTrung(x, d) {
    const m = x.mvId ? dsRuong().find((r) => String(r.id) === String(x.mvId)) : null;
    if (!m) return '';
    const den = ngayDuoc(x), t = thuDuKien(m);
    if (t && cach(t, den) > 0) return `<p class="cl-canh">⚠️ Ngày thu hoạch dự kiến của ${esc(tenRuong(m))} (khoảng ${esc(ddmm(t))}) rơi vào thời gian cách ly. Không thu hoạch trước ngày ${esc(ddmmyy(den))}.</p>`;
    if (!t && dangMuaThu(m, d)) return `<p class="cl-canh">⚠️ Đang mùa thu hoạch: không hái quả ở ${esc(tenRuong(m))} trước ngày ${esc(ddmmyy(den))}.</p>`;
    return '';
  }
  function htmlMotCL(x, d) {
    const den = ngayDuoc(x), con = cach(d, den);
    return `<div class="cl-dong"><p><b>${esc(tenCL(x))}</b>: phun ${esc(x.thuoc)} ngày ${esc(ddmm(tuISO(x.ngayPhun)))}, cách ly ${x.cachLy} ngày.</p>
      <p class="cl-ngay">Mốc cách ly tham khảo theo lần ghi này, ngày <b>${esc(ddmmyy(den))}</b>${con > 0 ? ` (còn ${con} ngày)` : ''}</p>
      ${canhBaoTrung(x, d)}${nutLich(x)}
      <button type="button" class="mv-xoa" data-cl-xoa="${x.id}">Xóa dòng này (ghi nhầm)</button></div>`;
  }
  /* Ô đầu mục Mùa vụ */
  function htmlBanner(d) {
    const ds = dangCachLy(d); if (!ds.length) return '';
    return `<section class="cl-khoi" aria-labelledby="tdCachLy"><h2 id="tdCachLy">⛔ Đang trong thời gian cách ly</h2>
      <p class="cl-giai">Mốc cũ trong sổ chỉ để nhắc kiểm tra. Hãy đối chiếu nhãn và hỏi cán bộ về tất cả các lần sử dụng trước khi thu hoạch.</p>
      ${ds.map((x) => htmlMotCL(x, d)).join('')}</section>`;
  }
  /* Trong thẻ từng ruộng */
  function htmlRuong(m, gd, d) {
    const ds = clCuaRuong(m, d); if (!ds.length) return '';
    const muon = ds.reduce((a, x) => (ngayDuoc(x) > ngayDuoc(a) ? x : a));
    const den = ngayDuoc(muon), t = gd && gd.thuHoach ? gd.thuHoach : thuDuKien(m);
    let canh = '';
    if (gd && gd.xong) canh = `Đã đến lúc thu hoạch nhưng còn cách ly: chưa thu hoạch trước ngày ${ddmmyy(den)}.`;
    else if (t && cach(t, den) > 0) canh = `Ngày thu hoạch dự kiến (khoảng ${ddmm(t)}) rơi vào thời gian cách ly. Không thu hoạch trước ngày ${ddmmyy(den)}.`;
    else if (!t && dangMuaThu(m, d)) canh = `Đang mùa thu hoạch: không hái quả trước ngày ${ddmmyy(den)}.`;
    return `<div class="cl-ruong ${canh ? 'cl-do' : ''}">⛔ Đang cách ly thuốc ${esc(ds.map((x) => x.thuoc).join(', '))}: mốc cách ly tham khảo <b>${esc(ddmmyy(den))}</b>.
      ${canh ? `<b class="cl-canh-chu">⚠️ ${esc(canh)}</b>` : ''}</div>`;
  }
  /* Một dòng trong ô "hôm nay" ở màn Khám cây */
  function dongHomNay(d) {
    const ds = dangCachLy(d); if (!ds.length) return '';
    const x = ds[ds.length - 1];
    return `<span class="hn-cl">⛔ Chưa thu hoạch ${esc(chuDauThuong(tenCL(x)))} trước ${esc(ddmm(ngayDuoc(x)))}${ds.length > 1 ? ` (và ${ds.length - 1} lần phun khác)` : ''}</span>`;
  }
  /* Trong sổ vườn (gói Plus): mỗi lần phun thuốc hóa học ghi mốc cần kiểm tra */
  function ghiSo(x) {
    if (x.cach !== 'hoa_hoc' || !x.thuoc) return '';
    const t = timThuocHH(x.thuoc);
    if (!t) return '<p class="so-cl so-cl-xam">Xem thời gian cách ly trên nhãn thuốc.</p>';
    const den = cong(tuISO(x.ngay), t.cach_ly_ngay), con = cach(homNay(), den);
    return con > 0 ? `<p class="so-cl">⛔ Cách ly ${t.cach_ly_ngay} ngày: mốc cách ly tham khảo ${esc(ddmmyy(den))} (còn ${con} ngày)</p>`
      : `<p class="so-cl so-cl-xong">Mốc đã ghi là ${esc(ddmmyy(den))}</p>`;
  }
  /* Ghi sổ vườn có thuốc hóa học → tự thêm vào danh sách cách ly */
  document.addEventListener('banxanh:sovuon', (ev) => {
    const x = ev.detail || {};
    if (x.cach !== 'hoa_hoc' || !x.thuoc) return;
    const t = timThuocHH(x.thuoc);
    if (!t) { thongBao('Nhớ xem thời gian cách ly trên nhãn thuốc trước khi thu hoạch.'); return; }
    const cay = CAY_SO[x.cay] || null, r = cay ? dsRuong([cay])[0] : null;
    const moi = themCL({ thuoc: t.ten, cachLy: t.cach_ly_ngay, ngayPhun: x.ngay, cay, mvId: r ? r.id : null, nguon: 'so' });
    const den = cong(tuISO(x.ngay), t.cach_ly_ngay);
    if (cach(homNay(), den) > 0) setTimeout(() => thongBao(`${t.ten} cách ly ${t.cach_ly_ngay} ngày: mốc cách ly tham khảo ${ddmmyy(den)}.${moi ? ' Đã ghi vào mục Mùa vụ.' : ''}`), 600);
  });

  /* Nút "Tôi đã phun thuốc này" trong danh sách thuốc ở kết quả khám */
  function moFormPhun(nut) {
    const o = nut.nextElementSibling; if (!o || o.dataset.mo) return;
    o.dataset.mo = '1'; nut.hidden = true;
    const d = homNay(), rs = dsRuong(cayCuaNhan(nut.dataset.nhan));
    const id = 'cl' + Date.now();
    o.innerHTML = `<div class="cl-form">
      <label for="${id}n">Ngày phun</label><input type="date" id="${id}n" value="${raISO(d)}" max="${raISO(d)}">
      <label for="${id}r">Phun cho</label><select id="${id}r">${rs.map((m) => `<option value="${esc(m.id)}">${esc(tenRuong(m))}</option>`).join('')}<option value="">${rs.length ? 'Ruộng, vườn khác' : 'Ruộng, vườn này (chưa theo dõi ở mục Mùa vụ)'}</option></select>
      <button type="button" class="nut chinh nut-nho" data-cl-luu data-ten="${esc(nut.dataset.phun)}" data-cl="${esc(nut.dataset.cl)}" data-nhan="${esc(nut.dataset.nhan)}" data-id="${id}">Lưu mốc nhắc kiểm tra cách ly</button></div>`;
  }
  function luuFormPhun(b) {
    const o = b.closest('[data-phun-o]'), id = b.dataset.id;
    const ngay = $(id + 'n').value || raISO(homNay()), mvId = $(id + 'r').value || null;
    const r = mvId ? dsRuong().find((m) => String(m.id) === mvId) : null;
    const cays = cayCuaNhan(b.dataset.nhan);
    const x = { thuoc: b.dataset.ten, cachLy: +b.dataset.cl, ngayPhun: ngay, cay: r ? r.cay : (cays.length === 1 ? cays[0] : null), mvId, nguon: 'kq' };
    const moi = themCL(x) || dsCL().find((y) => y.thuoc === x.thuoc && y.ngayPhun === x.ngayPhun && String(y.mvId || '') === String(x.mvId || ''));
    const d = homNay(), den = ngayDuoc(moi), con = cach(d, den);
    o.innerHTML = `<div class="cl-kq"><p>${con > 0 ? '⛔' : '✅'} Mốc cách ly tham khảo theo lần ghi này, ngày <b>${esc(ddmmyy(den))}</b>${con > 0 ? ` (còn ${con} ngày)` : ', cần đối chiếu lại nhãn'}.</p>
      ${canhBaoTrung(moi, d)}${con > 0 ? nutLich(moi) : ''}<p class="ghi">Đã ghi vào mục Mùa vụ. Trong thời gian cách ly không thu hoạch để ăn hoặc bán.</p></div>`;
  }

  // ================== 2. CHẾ ĐỘ DỄ DÙNG ==================
  const deDung = () => !!docLuu(K_DD, false);
  function veDeDung() {
    const bat = deDung();
    document.body.classList.toggle('de-dung', bat);
    const hang = `<div class="dd-hang">
      <button type="button" class="dd-nut" data-dd="${bat ? 'tat' : 'bat'}" aria-pressed="${bat}">${bat ? '↩ Giao diện thường' : '🔠 Chữ to, dễ dùng'}</button>
      <button type="button" class="dd-nut" data-dd="nho">📲 Nhờ con cháu cài giúp</button></div>`;
    // giao diện thường: hàng nút nhỏ ở đầu màn hình; chế độ dễ dùng: Chụp ảnh → Nghe việc hôm nay → hàng nút nhỏ
    const o = $('deDungO'); if (o) o.innerHTML = bat ? '' : hang;
    const n = $('deDungNghe');
    if (n) n.innerHTML = bat ? `<button type="button" class="dd-nghe" data-dd="nghe">🔊 <span>Nghe việc hôm nay</span></button>${nutGiong()}<p class="bx-audio-note" role="status"></p><div class="dd-chu" id="ddChu" hidden></div>${hang}` : '';
  }
  /* Câu đọc "việc hôm nay": giai đoạn, việc chưa làm, cách ly, thời tiết. Không có liều thuốc. */
  function cauHomNay() {
    const d = homNay(), B = MV(), DL = B.DL && B.DL();
    const cau1 = [`Hôm nay ${THU[d.getDay()]}, ngày ${d.getDate()} tháng ${d.getMonth() + 1}.`];
    if (!DL) { cau1.push('Lịch mùa vụ chưa tải xong, bác thử lại sau ít phút.'); return cau1; }
    const dang = dsRuong();
    if (!dang.length) cau1.push('Bác chưa thêm ruộng, vườn nào để theo dõi. Bấm mục Mùa vụ ở dưới, chọn cây và ngày gieo trồng, mở ứng dụng để xem việc mỗi ngày.');
    dang.forEach((m) => {
      const gd = B.giaiDoan(m, d), ten = tenRuong(m);
      let tt;
      if (gd.lauNam) tt = `${ten}: ${gd.g.ten.toLowerCase()}.`;
      else if (gd.chuanBi) tt = `${ten}: còn ${gd.conNgay} ngày nữa đến ngày gieo trồng.`;
      else if (gd.xong) tt = `${ten}: đã đến mốc thu hoạch dự kiến, cần kiểm tra tại vườn.`;
      else tt = `${ten}: ngày thứ ${gd.n}, đang ${gd.g.ten.toLowerCase()}.`;
      cau1.push(tt);
      if (gd.g && gd.g.viec && gd.g.viec.length) {
        const con = gd.g.viec.filter((v, i) => !(m.xong || {})[`${gd.khoa}:${i}`]);
        cau1.push(con.length ? `Việc cần làm: ${con.map((v) => v.replace(/[.;]\s*$/, '')).join('. ')}.` : 'Đã làm xong việc của giai đoạn này.');
      }
    });
    dangCachLy(d).forEach((x) => {
      const den = ngayDuoc(x);
      cau1.push(`Chú ý: ${tenCL(x)} vừa phun thuốc. Chưa được thu hoạch trước ngày ${den.getDate()} tháng ${den.getMonth() + 1}.`);
    });
    const tt = docLuu(K_TT, null);
    if (tt && Date.now()-tt.t<24*3600000 && B.ngayTT && B.goiYThoiTiet) {
      const gy = B.goiYThoiTiet(B.ngayTT(tt), d).slice(0, 2);
      if (gy.length) cau1.push('Thời tiết: ' + gy.map((g) => `${g.td}. ${g.nd}`).join(' '));
    }
    return cau1;
  }
  /* Mã câu ghi âm cho "Nghe việc hôm nay" (bảng câu CAU_DOC trong app.js). Câu cố định, không có tên ruộng, ngày, con số:
     có ghi âm của Quyên (tiếng Việt), cô Tiến (tiếng Mường) thì phát ghi âm; chưa có thì điện thoại đọc. */
  function maGiaiDoan(m, gd) {
    if (gd.xong) return 'mv_xong';
    if (gd.chuanBi) return `mv_${m.cay}_chuan_bi`;
    if (!gd.g) return null;
    if (m.cay === 'mia' && m.vu === 'goc' && gd.g.key === 'nay_mam') return 'mv_mia_goc_nay_mam';
    return `mv_${m.cay}_${gd.g.key}`;
  }
  function maHomNay() {
    const d = homNay(), B = MV(), DL = B.DL && B.DL(), ds = ['hn_mo_dau'];
    if (!DL) return ds;
    const dang = dsRuong();
    if (!dang.length) ds.push('hn_chua_co_ruong');
    dang.forEach((m) => { const ma = maGiaiDoan(m, B.giaiDoan(m, d)); if (ma && !ds.includes(ma)) ds.push(ma); });
    if (dangCachLy(d).length) ds.push('hn_nhac_doi_chieu');
    if (docLuu('banxanh_khamlai_v1', []).some((k) => !k.xong && k.ngayHen && cach(d, tuISO(k.ngayHen)) <= 0)) ds.push('hn_kham_lai');
    const tt = docLuu(K_TT, null);
    if (tt && Date.now()-tt.t<24*3600000 && B.ngayTT && B.goiYThoiTiet) B.goiYThoiTiet(B.ngayTT(tt), d).slice(0, 2).forEach((g) => { if (g.ma && !ds.includes(g.ma)) ds.push(g.ma); });
    ds.push('hn_ket');
    return ds;
  }
  let dangDoc = false;
  const nhanNghe = (chu) => { const n = document.querySelector('[data-dd="nghe"] span'); if (n) n.textContent = chu; };
  function nghe() {
    const o = $('ddChu'), B = cau();
    if (dangDoc) { if (B.dungDoc) B.dungDoc(); dangDoc = false; nhanNghe('Nghe việc hôm nay'); return; }
    if (o) { o.hidden = false; o.innerHTML = cauHomNay().map((c) => `<p>${esc(c)}</p>`).join(''); }
    if (!B.docDanhSach) return;
    dangDoc = true; nhanNghe('Dừng đọc');
    B.docDanhSach(maHomNay(), () => { dangDoc = false; nhanNghe('Nghe việc hôm nay'); });
  }
  /* Chọn giọng ngay dưới nút Nghe (chỉ hiện khi đã có ghi âm tiếng Mường) */
  function nutGiong() {
    const B = cau(); if (!B.coMuong || !B.coMuong()) return '';
    const g = B.giongDangChon();
    return `<div class="dd-giong" role="group" aria-label="Giọng đọc"><span>Giọng đọc:</span>
      <button type="button" data-dd-giong="vi" aria-pressed="${g !== 'muong'}">Tiếng Việt</button>
      <button type="button" data-dd-giong="muong" aria-pressed="${g === 'muong'}">Tiếng Mường</button></div>`;
  }
  async function nhoConChau() {
    const chu = `Nhờ con, cháu cài giúp ứng dụng Bản Xanh AI vào điện thoại (khám bệnh lúa, ngô, mía, cam, chanh bằng ảnh; nhắc việc mùa vụ; miễn phí):
${DIA_CHI()}

Cách cài:
- Điện thoại Android: mở đường link bằng Chrome, bấm dấu ⋮ ở góc trên, chọn "Thêm vào màn hình chính" (hoặc "Cài đặt ứng dụng").
- iPhone: mở bằng Safari, bấm nút Chia sẻ, chọn "Thêm vào MH chính".
- Mở app một lần khi có mạng để tải AI; sau đó dùng được cả khi mất sóng.
- Ở màn hình đầu, bấm "Chữ to, dễ dùng" để chữ và nút to hơn.`;
    try { if (navigator.share) { await navigator.share({ title: 'Bản Xanh AI', text: chu }); return; } } catch (err) { if (err && err.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(chu); thongBao('Đã chép lời nhắn. Mở Zalo, dán vào tin nhắn rồi gửi cho con cháu.'); }
    catch (err) { thongBao('Chưa chép được. Gửi đường link này cho con cháu: ' + DIA_CHI()); }
  }

  // ================== 3. KIỂM TRA TÊN THUỐC ==================
  let CHI_MUC = null;
  const tenCayLop = (nhan) => cayCuaNhan(nhan).map((c) => TEN_CAY[c]).join(', ');
  /* "Enasin 32WP hoặc TP-Thần tốc 16.000 IU (vi khuẩn …) – thuốc sinh học" → tên, hoạt chất */
  function tachSinhHoc(s) {
    let t = String(s).replace(/^[^:]*\(sinh học\):\s*/i, '');
    const hc = (t.match(/\(([^)]*)\)/) || [])[1] || '';
    t = t.replace(/\s*–\s*(thuốc|chế phẩm) sinh học\s*$/i, '');
    return t.split(/\s+hoặc\s+/).map((p) => ({ ten: p.split(' (')[0].trim(), hc })).filter((x) => x.ten);
  }
  function lapChiMuc() {
    const K = kho(); if (!K || !Object.keys(K).length) return null;
    const m = new Map();
    const lay = (ten, loai, hc) => {
      const k = chuan(ten);
      if (!m.has(k)) m.set(k, { k, ten, loai, hc: hc || '', dung: [] });
      return m.get(k);
    };
    Object.entries(K).forEach(([nhan, e]) => {
      if (nhan.startsWith('_') || !e || e.loai === 'khoe') return;
      const sh = e.bac2_sinh_hoc && e.bac2_sinh_hoc.thuoc ? e.bac2_sinh_hoc.thuoc.flatMap(tachSinhHoc) : [];
      sh.forEach((x) => lay(x.ten, 'sinh_hoc', x.hc).dung.push({ nhan, benh: e.ten, cay: tenCayLop(nhan) }));
      (e.bac3_thuoc || []).forEach((t) => lay(t.ten, 'hoa_hoc', t.hoat_chat).dung.push({ nhan, benh: e.ten, cay: tenCayLop(nhan),
        cachLy: t.cach_ly_ngay, choChiCuc: t.cho_chi_cuc, nguon: t.nguon, sinhHoc: sh.map((x) => x.ten) }));
    });
    const loaiBo = [];
    Object.entries((K._thong_tin || {}).thuoc_da_loai_bo || {}).forEach(([khoa, lyDo]) => {
      const ngucanh = (khoa.match(/\(([^)]*)\)/) || [])[1] || '';
      khoa.replace(/\([^)]*\)/g, '').split(',').map((x) => x.trim()).filter(Boolean)
        .forEach((ten) => loaiBo.push({ k: chuan(ten), ten, ngucanh, lyDo, loai: 'loai_bo' }));
    });
    return { thuoc: [...m.values()], loaiBo };
  }
  function khoangCach(a, b) {          // số lần sửa chữ (Levenshtein), để gợi ý khi gõ sai
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  function tim(q) {
    const nq = chuan(q); if (nq.length < 3 || !CHI_MUC) return { kq: [], goiY: [] };
    const diem = (x) => {
      if (x.k === nq) return 100;
      if (x.k.startsWith(nq) || nq.startsWith(x.k)) return 80;
      if (x.k.includes(nq)) return 60;
      if (nq.length >= 5 && chuan(x.hc).includes(nq)) return 40;
      return 0;
    };
    const kq = [...CHI_MUC.thuoc, ...CHI_MUC.loaiBo].map((x) => ({ x, d: diem(x) })).filter((y) => y.d > 0)
      .sort((a, b) => b.d - a.d || (a.x.loai === 'loai_bo') - (b.x.loai === 'loai_bo')).map((y) => y.x);
    let goiY = [];
    if (!kq.length && nq.length >= 5) {
      goiY = CHI_MUC.thuoc.map((x) => ({ x, d: khoangCach(nq, x.k.slice(0, nq.length)) })).filter((y) => y.d <= 2)
        .sort((a, b) => a.d - b.d).slice(0, 3).map((y) => y.x);
    }
    return { kq, goiY };
  }
  const NHAC_MUA = '<p class="tk-nhac">Khi mua: xem nhãn có tên thuốc, số đăng ký, hạn dùng bằng tiếng Việt; mua ở cửa hàng có giấy chứng nhận đủ điều kiện buôn bán thuốc bảo vệ thực vật. Chỉ dùng đúng cây, đúng bệnh ghi trên nhãn.</p>';
  /* mã câu đọc kết quả tra thuốc: tên thuốc (đã ghi âm) + câu cố định */
  function maTenThuoc(ten) {
    const B = cau(); if (!B.maThuoc || !B.CAU_DOC) return null;
    const m = B.maThuoc(ten);
    return Object.keys(B.CAU_DOC).find((k) => k.startsWith('thuoc_') && (m === k || m.startsWith(k + '_'))) || null;
  }
  function maTra(x) {
    if(!cau().daThamDinh?.()||x?.dung?.some(u=>u.choChiCuc))return ['tra_xem_nhan','chung_hoi_can_bo'];
    if (!x) return ['tra_khong_co', 'tra_xem_nhan'];
    if (x.loai === 'loai_bo') return ['tra_loai_bo'];
    const ten = maTenThuoc(x.ten), ds = ten ? [ten] : [];
    if (x.loai === 'sinh_hoc') return [...ds, 'tra_sinh_hoc', 'tra_xem_nhan'];
    return [...ds, 'tra_hoa_hoc', ...(x.dung.some((u) => u.sinhHoc && u.sinhHoc.length) ? ['tra_co_sinh_hoc'] : []), 'tra_xem_nhan'];
  }
  const nutDocTra = (x) => `<button type="button" class="tk-doc" data-tra-doc="${esc(maTra(x).join(','))}">🔊 Nghe</button>`;
  function theThuoc(x) {
    if(!cau().daThamDinh?.()||x.dung?.some(u=>u.choChiCuc)){
      const pending=x.loai==='loai_bo'?'Tên này đã được loại khỏi danh sách gợi ý.':'Tên có trong dữ liệu tra cứu thử nghiệm.';
      return `<article class="tk tk-la">${nutDocTra(x)}<h3>${esc(x.ten)}</h3><p>${pending}</p>
        <p class="tk-nhac">Chưa xác nhận cho cây và mục đích cụ thể. Bác hãy đối chiếu nhãn và hỏi cán bộ trước khi quyết định.</p></article>`;
    }
    if (x.loai === 'loai_bo') return `<article class="tk tk-loai">${nutDocTra(x)}<h3>${esc(x.ten)}</h3><p class="tk-nhan tk-nhan-do">⛔ Không dùng: nhóm đã loại khỏi app${x.ngucanh ? ` (${esc(x.ngucanh)})` : ''}</p><p>${esc(x.lyDo)}</p><p class="tk-nhac">Hỏi cán bộ bảo vệ thực vật, khuyến nông xã trước khi mua.</p></article>`;
    const sh = x.loai === 'sinh_hoc';
    const dong = x.dung.map((u) => `<li><b>${esc(u.cay)}</b>: ${esc(u.benh)}${u.cachLy != null ? `; cách ly ${u.cachLy} ngày trước thu hoạch` : ''}
      ${u.choChiCuc ? `<br><span class="tk-do">Chờ Chi cục ý kiến: ${esc(u.choChiCuc)}</span>` : ''}
      ${!sh ? (u.sinhHoc && u.sinhHoc.length ? `<br><span class="tk-xanh">🌿 Bệnh này có thuốc sinh học, nên dùng trước: ${esc(u.sinhHoc.join(', '))}</span>` : '<br><span class="tk-xam">Bệnh này chưa có thuốc sinh học trong app.</span>') : ''}</li>`).join('');
    return `<article class="tk ${sh ? 'tk-sh' : 'tk-hh'}">${nutDocTra(x)}<h3>${esc(x.ten)}</h3>
      <p class="tk-nhan ${sh ? 'tk-nhan-xanh' : 'tk-nhan-vang'}">${sh ? '🌿 Thuốc sinh học: ưu tiên dùng' : '⚠️ Thuốc hóa học: chỉ dùng khi bệnh vẫn lan hoặc cán bộ khuyên'}</p>
      ${x.hc ? `<p class="tk-hc">${esc(x.hc)}</p>` : ''}
      <p>✅ Có trong danh sách tra cứu của ứng dụng. Dùng cho:</p><ul>${dong}</ul>
      <p class="tk-nguon">Nhóm cung cấp thông tin tra cứu tham khảo. Hãy đối chiếu lại nhãn sản phẩm và hỏi cán bộ chuyên môn.</p></article>`;
  }
  function veKQTra() {
    const o = $('traKQ'), q = ($('traO') || {}).value || '';
    if (!o) return;
    if (chuan(q).length < 3) { o.innerHTML = ''; return; }
    const { kq, goiY } = tim(q);
    if (kq.length) { o.innerHTML = kq.slice(0, 6).map(theThuoc).join('') + NHAC_MUA; return; }
    o.innerHTML = `<article class="tk tk-la">${nutDocTra(null)}<h3>❓ “${esc(q.trim())}” không có trong danh sách tra cứu của ứng dụng</h3>
      <p>Danh sách của app chỉ gồm thuốc cho các bệnh app nhận diện được trên lúa, ngô, mía, cam, chanh. Không có ở đây <b>chưa chắc là thuốc cấm</b>, nhưng app chưa kiểm tra được.</p>
      <p><b>Hỏi cán bộ bảo vệ thực vật, khuyến nông xã trước khi mua.</b> Không mua thuốc không có nhãn tiếng Việt, không rõ số đăng ký.</p>
      ${goiY.length ? `<p>Có phải bác tìm: ${goiY.map((x) => `<button type="button" class="tk-chip" data-tra-chon="${esc(x.ten)}">${esc(x.ten)}</button>`).join(' ')}</p>` : ''}</article>${NHAC_MUA}`;
  }
  function veTra() {
    const man = $('man-tra'); if (!man) return;
    CHI_MUC = CHI_MUC || lapChiMuc();
    if(!CHI_MUC&&cau().daTaiKho?.()){man.innerHTML='<p class="bd-stamp">Chưa tải được danh mục. Kiểm tra mạng và mở lại ứng dụng.</p>';return;}
    if (!CHI_MUC) { man.innerHTML = '<p class="mv-nho">Đang tải danh sách thuốc…</p>'; setTimeout(veTra, 800); return; }
    if (man.dataset.xong) return;
    man.dataset.xong = '1';
    const sh = CHI_MUC.thuoc.filter((x) => x.loai === 'sinh_hoc'), hh = CHI_MUC.thuoc.filter((x) => x.loai === 'hoa_hoc');
    const chip = (x) => `<button type="button" class="tk-chip" data-tra-chon="${esc(x.ten)}">${esc(x.ten)}</button>`;
    man.innerHTML = `<h1 class="tieu-de-man">Kiểm tra thuốc trước khi mua</h1>
      <p class="phu">Nhập ít nhất 3 ký tự để tìm tên trong danh sách đã tải.</p>
      ${!cau().daThamDinh?.()?'<p class="bd-stamp"><b>Đang chờ thẩm định chuyên môn.</b> Kết quả chỉ giúp tra tên, chưa xác nhận công dụng, liều hoặc thời gian cách ly.</p>':''}
      <p class="bx-audio-note" role="status"></p>
      <div class="tra-o"><label for="traO" class="an-di">Tên thuốc</label>
        <input type="search" id="traO" placeholder="Ví dụ: Prevathon, Enasin, Serenade" autocomplete="off" autocapitalize="off" spellcheck="false" list="traDS">
        <datalist id="traDS">${CHI_MUC.thuoc.map((x) => `<option value="${esc(x.ten)}">`).join('')}</datalist></div>
      <div id="traKQ" aria-live="polite"></div>
      <details class="tk-tat-ca"><summary>Xem tất cả ${CHI_MUC.thuoc.length} thuốc trong danh sách của app</summary>
        <p class="tk-nhom">🌿 Thuốc sinh học (${sh.length})</p><div class="tk-chips">${sh.map(chip).join('')}</div>
        <p class="tk-nhom">⚠️ Thuốc hóa học (${hh.length})</p><div class="tk-chips">${hh.map(chip).join('')}</div></details>`;
    $('traO').addEventListener('input', veKQTra);
  }

  // ================== SỰ KIỆN CHUNG ==================
  document.addEventListener('click', (ev) => {
    const t = ev.target;
    const phun = t.closest('[data-phun]'); if (phun) { moFormPhun(phun); return; }
    const luu = t.closest('[data-cl-luu]'); if (luu) { luuFormPhun(luu); return; }
    const ics = t.closest('[data-cl-ics]');
    if (ics) {
      const x = dsCL().find((y) => String(y.id) === ics.dataset.clIcs); const B = MV();
      if (x && B.taoICS && B.taiFile) { B.taiFile(`Het_cach_ly_${x.ngayPhun}.ics`, B.taoICS([suKienCL(x)]), 'text/calendar'); thongBao('Mở tệp vừa tải để thêm nhắc vào lịch điện thoại.'); }
      return;
    }
    const xoa = t.closest('[data-cl-xoa]');
    if (xoa) { if (confirm('Xóa lần phun này khỏi danh sách cách ly?')) { ghiLuu(K_CL, dsCL().filter((y) => String(y.id) !== xoa.dataset.clXoa)); if (MV().capNhat) MV().capNhat(); } return; }
    const dd = t.closest('[data-dd]');
    if (dd) {
      const v = dd.dataset.dd;
      if (v === 'bat' || v === 'tat') { ghiLuu(K_DD, v === 'bat'); if(cau().dungDoc)cau().dungDoc();dangDoc=false; veDeDung(); thongBao(v === 'bat' ? 'Đã bật chữ to. Bấm "Giao diện thường" để trở lại.' : 'Đã trở về giao diện thường.'); }
      if (v === 'nghe') nghe();
      if (v === 'nho') nhoConChau();
      return;
    }
    const docTra = t.closest('[data-tra-doc]');
    if (docTra) { if (cau().docDanhSach) cau().docDanhSach(docTra.dataset.traDoc.split(',')); return; }
    const gi = t.closest('[data-dd-giong]');
    if (gi) { document.querySelectorAll('[data-giong]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.giong===gi.dataset.ddGiong))); if (cau().chonGiong) cau().chonGiong(gi.dataset.ddGiong); if (dangDoc && cau().dungDoc) cau().dungDoc(); veDeDung(); return; }
    const chon = t.closest('[data-tra-chon]');
    if (chon) { const o = $('traO'); if (o) { o.value = chon.dataset.traChon; veKQTra(); o.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }
  });

  veDeDung();
  document.addEventListener('banxanh:giong', () => {
    if(!deDung()||!cau().coMuong?.()||document.querySelector('.dd-giong'))return;
    document.querySelector('[data-dd="nghe"]')?.insertAdjacentHTML('afterend',nutGiong());
  });
  window.BanXanhTienIch = { maHomNay, ngayThuDuKien, htmlBanner, htmlRuong, dongHomNay, ghiSo, veTra, timThuocHH, cauHomNay, tim: (q) => { CHI_MUC = CHI_MUC || lapChiMuc(); return tim(q); } };
  if (MV().napXong) MV().napXong.then(() => { if (MV().capNhat) MV().capNhat(); });
})();
