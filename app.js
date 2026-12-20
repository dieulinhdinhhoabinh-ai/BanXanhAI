/* Bản Xanh AI – chẩn đoán bệnh cây trồng, điều trị an toàn, tiết kiệm.
   Chạy hoàn toàn trên trình duyệt (TensorFlow.js), không cần máy chủ.
   Mô hình AI giữ nguyên (MobileNetV2, 14 trạng thái); bản này nâng cấp phần xử lý sau chẩn đoán. */
(function () {
  'use strict';

  // ================== CẤU HÌNH ==================
  const MODEL_URL = 'model/model.json';
  const MODEL_CACHE = 'indexeddb://banxanhai-model-v1';
  const INPUT_SIZE = 224;
  const NGUONG_THAP = 0.60, NGUONG_CAO = 0.80;
  const KHOA_LICH_SU = 'banxanh_lichsu_v1', KHOA_SO = 'banxanh_so_v1', KHOA_DEM = 'banxanh_dem_v1';
  const LICH_SU_TOI_DA = 15;
  const M2_MOI_SAO = 360;                 // sào Bắc Bộ
  // ngưỡng kiểm tra ảnh (đo trên ảnh 224×224, giá trị 0–1)
  const ANH_TOI = 0.16, ANH_CHOI = 0.88, ANH_MO = 0.00025;   // ngưỡng mờ thấp: lá khỏe trơn, ít vân không bị báo nhầm là mờ

  const CAC_LOP = [
    'benh_loet_chanh', 'cam_bi_xi_mu', 'cam_khoe_manh', 'chanh_khoe_manh', 'chanh_vang_la',
    'lua_bi_nam', 'lua_binh_thuong', 'lua_sau_cuon_la', 'lua_sau_duc_than',
    'mia_gi_sat', 'mia_khoe_manh', 'mia_thoi_do', 'ngo_chay_la', 'ngo_khoe_manh'
  ];
  const CAY_CUA_LOP = (l) => l.startsWith('lua') ? 'lua' : l.startsWith('ngo') ? 'ngo' : l.startsWith('mia') ? 'mia' : 'cammuoi';
  const TEN_CAY = { lua: 'Lúa', ngo: 'Ngô', mia: 'Mía', cammuoi: 'Cam, chanh', tatca: 'Chưa rõ' };

  // ================== TIỆN ÍCH ==================
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const docLuu = (k, md) => { try { return JSON.parse(localStorage.getItem(k)) ?? md; } catch (e) { return md; } };
  const ghiLuu = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const homNay = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  const gioVN = (t) => new Date(t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
  const gioKham = (t) => { const d = new Date(t), h = (n) => String(n).padStart(2, '0');
    return `${h(d.getHours())}:${h(d.getMinutes())}, ngày ${h(d.getDate())}/${h(d.getMonth() + 1)}/${d.getFullYear()}`; };
  const soVN = (v, sl = 1) => v.toLocaleString('vi-VN', { maximumFractionDigits: v < 10 ? sl : 0 });
  const tienVN = (v) => Math.round(v).toLocaleString('vi-VN') + ' đ';

  function thongBao(chu) {
    const el = $('thongBao'); el.textContent = chu; el.style.display = 'block';
    clearTimeout(thongBao._t); thongBao._t = setTimeout(() => { el.style.display = 'none'; }, 3500);
  }

  // ================== ĐIỀU HƯỚNG ==================
  function moMan(id) {
    document.querySelectorAll('.man').forEach((m) => m.classList.toggle('hien', m.id === id));
    document.querySelectorAll('nav.duoi button').forEach((b) => {
      if (b.dataset.man === id) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    dungDoc();
    if (id === 'man-bando') {
      if(window.BanXanhBanDo) window.BanXanhBanDo.ve();
      else $('man-bando').innerHTML='<p class="bd-stamp">Chưa tải được bản đồ. Hãy mở lại khi có mạng.</p>';
    }
    if (id === 'man-so') veSo();
    if (id === 'man-mua' && window.BanXanhMuaVu) window.BanXanhMuaVu.ve();
    if (id === 'man-tra' && window.BanXanhTienIch) window.BanXanhTienIch.veTra();
    window.scrollTo(0, 0);
  }
  document.querySelectorAll('nav.duoi button').forEach((b) => b.addEventListener('click', () => moMan(b.dataset.man)));

  // ================== NẠP MÔ HÌNH + KHO TRI THỨC ==================
  let moHinh = null, kho = {}, dangXuLy = false, daTaiKho = false;
  // Chỉ mở nội dung đã có phiếu xác nhận cho đúng phiên bản trong kho dữ liệu.
  function daThamDinh() {
    const info = kho._thong_tin, x = info && info.tham_dinh;
    return !!(x && x.da_duyet === true && typeof x.so_phieu === 'string' && x.so_phieu.trim()
      && x.phien_ban === info.phien_ban && window.BXData?.valid(x.ngay) && x.ngay <= window.BXData.dateVN());
  }
  function canKiemTra(lan) {
    return !!lan.khongKhop || !Number.isFinite(lan.tinCay) || lan.tinCay < NGUONG_CAO || lan.muc !== 'CAO' || !!lan.loiAnh?.length;
  }

  function trangThai(chu, loai) {
    $('trangThaiChu').textContent = chu;
    $('trangThai').classList.toggle('loi', loai === 'loi');
  }
  function batNutChup(bat) {
    ['anhChup', 'anhChon'].forEach(id => { $(id).disabled = !bat; });
    ['nutChup', 'nutChon'].forEach((id) => $(id).setAttribute('aria-disabled', bat ? 'false' : 'true'));
  }

  async function napTatCa() {
    try { const d = await (await fetch('dieu_tri.json', { cache: 'no-cache' })).json(); if(d && typeof d==='object')kho=d; }
    catch (e) { console.warn('Không đọc được dieu_tri.json', e); }
    daTaiKho = true;
    napDanhSachThuoc();
    veLichSu();          // vẽ lại lịch sử khi đã có tên bệnh tiếng Việt

    if (!CAC_LOP.every(n => kho?.[n]?.ten)) throw Error('Thiếu dữ liệu nhận diện');
    if (!window.tf) {
      const script = document.querySelector('script[src="vendor/tf.min.js"]');
      await new Promise((resolve, reject) => {
        if (!script) return reject(Error('Chưa có thư viện AI'));
        const done = () => { clearTimeout(t); window.tf ? resolve() : reject(Error('Thiếu thư viện AI')); };
        const t = setTimeout(done, 15000);
        script.addEventListener('load',done,{once:true});
        script.addEventListener('error',done,{once:true});
        if (window.tf || document.readyState === 'complete') done();
        else window.addEventListener('load',done,{once:true});
      });
    }
    await tf.ready();
    try {
      moHinh = await tf.loadLayersModel(MODEL_CACHE);
    } catch (e) {
      trangThai('Đang tải AI lần đầu (khoảng 10 MB). Giữ kết nối cho đến khi tải xong.');
      moHinh = await tf.loadLayersModel(MODEL_URL, { onProgress: (p) => { $('thanhTai').style.width = Math.round(p * 100) + '%'; } });
      try { await moHinh.save(MODEL_CACHE); } catch (e2) { console.warn('Không lưu được mô hình', e2); }
    }
    tf.tidy(() => moHinh.predict(tf.zeros([1, INPUT_SIZE, INPUT_SIZE, 3])).dataSync());
    trangThai('AI đã sẵn sàng trên máy này.');
    $('thanhTai').parentElement.style.display = 'none';
    setTimeout(() => { $('trangThai').style.display = 'none'; }, 1800);
    batNutChup(true);
  }

  // ================== ĐỌC ẢNH (giữ nguyên cách lấy mẫu của bản gốc) ==================
  async function giaiMaAnh(file) {
    if (window.createImageBitmap) { try { return await createImageBitmap(file); } catch (e) { /* thử cách khác */ } }
    return await new Promise((ok, loi) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => ok(img); img.onerror = () => { URL.revokeObjectURL(url); loi(new Error('decode')); };
      img.src = url;
    });
  }
  const kichThuoc = (s) => ({ w: s.naturalWidth || s.width, h: s.naturalHeight || s.height });
  function chiSoGanNhat(n) {
    const s = n / INPUT_SIZE, idx = new Int32Array(INPUT_SIZE); let v = 0.5 * s;
    for (let i = 0; i < INPUT_SIZE; i++) { idx[i] = Math.min(n - 1, Math.floor(v)); v += s; }
    return idx;
  }
  function anhThanhSo(src) {
    const { w, h } = kichThuoc(src), MAXPIX = 16000000;
    let fw = w, fh = h; const c = document.createElement('canvas');
    if (w * h > MAXPIX) { const s = Math.sqrt(MAXPIX / (w * h)); fw = Math.floor(w * s); fh = Math.floor(h * s); }
    c.width = fw; c.height = fh;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = false; ctx.drawImage(src, 0, 0, fw, fh);
    const out = new Float32Array(INPUT_SIZE * INPUT_SIZE * 3), xs = chiSoGanNhat(fw), ys = chiSoGanNhat(fh);
    let k = 0;
    for (let y = 0; y < INPUT_SIZE; y++) {
      const row = ctx.getImageData(0, ys[y], fw, 1).data;
      for (let x = 0; x < INPUT_SIZE; x++) { const i = xs[x] * 4; out[k++] = row[i] / 255; out[k++] = row[i + 1] / 255; out[k++] = row[i + 2] / 255; }
    }
    return out;
  }
  function anhNho(src, canh) {
    const { w, h } = kichThuoc(src), s = Math.min(1, canh / Math.max(w, h));
    const c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s);
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.82);
  }

  // Kiểm tra chất lượng ảnh: độ sáng trung bình và độ nét (phương sai Laplace trên ảnh xám)
  function kiemTraAnh(px) {
    const N = INPUT_SIZE, g = new Float32Array(N * N); let tong = 0;
    for (let i = 0; i < N * N; i++) { g[i] = 0.299 * px[i * 3] + 0.587 * px[i * 3 + 1] + 0.114 * px[i * 3 + 2]; tong += g[i]; }
    const sang = tong / (N * N);
    let s = 0, s2 = 0, n = 0;
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
      const i = y * N + x, L = g[i - N] + g[i + N] + g[i - 1] + g[i + 1] - 4 * g[i];
      s += L; s2 += L * L; n++;
    }
    const net = s2 / n - (s / n) ** 2;
    const loi = [];
    if (sang < ANH_TOI) loi.push('Ảnh hơi tối. Chụp lại chỗ có ánh sáng tự nhiên.');
    if (sang > ANH_CHOI) loi.push('Ảnh bị chói. Tránh chụp ngược sáng hoặc nắng gắt.');
    if (net < ANH_MO) loi.push('Ảnh có thể hơi mờ. Nếu kết quả chưa đúng, giữ chắc tay, chạm vào lá trên màn hình để lấy nét rồi chụp lại.');
    return { sang, net, loi };
  }

  /* Ảnh có phải ảnh cây trồng không? Dựa vào tỷ lệ màu lá (xanh, vàng, nâu), độ phẳng của nền
     (giấy tờ, màn hình có mảng màu đều) và độ phân vân của AI. Ngưỡng chỉnh trên ảnh huấn luyện
     và ảnh chụp màn hình, giấy tờ, lớp học: không loại nhầm ảnh cây nào trong bộ thử. */
  function laAnhCay(px, xs) {
    const N = INPUT_SIZE, T = N * N, g = new Float32Array(T);
    let xanh = 0, am = 0, xam = 0, phang = 0;
    for (let i = 0; i < T; i++) {
      const r = px[i * 3], gg = px[i * 3 + 1], b = px[i * 3 + 2];
      g[i] = 0.299 * r + 0.587 * gg + 0.114 * b;
      const mx = Math.max(r, gg, b), d = mx - Math.min(r, gg, b), bh = mx ? d / mx : 0;
      let h = 0;
      if (d > 0) h = mx === r ? 60 * (((gg - b) / d) % 6) : mx === gg ? 60 * ((b - r) / d + 2) : 60 * ((r - gg) / d + 4);
      if (h < 0) h += 360;
      if (bh < 0.12) xam++;
      if (bh >= 0.15 && mx > 0.12) { if (h >= 45 && h <= 170) xanh++; else if (h < 45 || h >= 340) am++; }
    }
    for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) {
      const i = y * N + x;
      if (Math.abs(g[i] - g[i + 1]) < 0.002 && Math.abs(g[i] - g[i + N]) < 0.002) phang++;
    }
    let H = 0; xs.forEach((p) => { if (p > 1e-9) H -= p * Math.log(p); });
    const tlXanh = xanh / T, tlCay = (xanh + am) / T, tlXam = xam / T, tlPhang = phang / T;
    const khong = tlCay < 0.2 || tlPhang > 0.55 || (tlXam > 0.6 && tlPhang > 0.3) || (tlXanh < 0.1 && (tlPhang > 0.1 || H > 2.0));
    return { la: !khong, tlXanh, tlCay, tlXam, tlPhang, H };
  }

  // ================== CHẨN ĐOÁN ==================
  function duDoan(px) {
    return tf.tidy(() => Array.from(moHinh.predict(tf.tensor4d(px, [1, INPUT_SIZE, INPUT_SIZE, 3])).dataSync()));
  }
  const mucTuXacSuat = (p) => p < NGUONG_THAP ? 'THAP' : (p < NGUONG_CAO ? 'TB' : 'CAO');

  /* Khi bà con chọn đúng loại cây, AI chỉ so trong các trạng thái của cây đó.
     % tin cậy vẫn là xác suất gốc của AI (không phóng đại). Nếu ảnh không giống cây đã chọn thì cảnh báo. */
  function phanTich(xs, cay) {
    const thuTu = xs.map((v, i) => i).sort((a, b) => xs[b] - xs[a]);
    const caoNhat = thuTu[0];
    let ungVien = thuTu, khongKhop = null;
    if (cay !== 'tatca') {
      ungVien = thuTu.filter((i) => CAY_CUA_LOP(CAC_LOP[i]) === cay);
      const tongCay = ungVien.reduce((t, i) => t + xs[i], 0);
      if (tongCay < 0.5) khongKhop = { cayDaChon: TEN_CAY[cay], giongCay: TEN_CAY[CAY_CUA_LOP(CAC_LOP[caoNhat])], ten: tenLop(CAC_LOP[caoNhat]) };
    }
    const chinh = ungVien[0];
    const tinCay = xs[chinh];
    const muc = khongKhop ? 'THAP' : mucTuXacSuat(tinCay);
    return {
      nhan: CAC_LOP[chinh], tinCay, muc, khongKhop,
      khac: ungVien.slice(1, 3).map((i) => ({ nhan: CAC_LOP[i], p: xs[i] })).filter((x) => x.p >= 0.03),
      top3: thuTu.slice(0, 3).map((i) => ({ nhan: CAC_LOP[i], p: xs[i] }))
    };
  }
  const tenLop = (nhan) => (kho[nhan] && kho[nhan].ten) || nhan;
  const phanTram = (p) => (p >= 0.01 ? `${Math.floor(p * 100)}%` : 'dưới 1%');

  async function chanDoan(file) {
    if (!file || dangXuLy) return;
    if (!moHinh) { thongBao('AI chưa tải xong, chờ vài giây rồi thử lại.'); return; }
    if (!/^image\//.test(file.type || 'image/')) { veLoi('Tệp đã chọn không phải ảnh. Hãy chọn ảnh JPG hoặc PNG.'); return; }
    dangXuLy = true; batNutChup(false);
    dungDoc();
    const kq = $('ketQua');
    kq.innerHTML = '<div class="dang-xem"><div class="vong"></div>AI đang xem ảnh…</div>';
    kq.scrollIntoView({ behavior: 'smooth', block: 'start' });
    try {
      const src = await giaiMaAnh(file);
      await new Promise((r) => setTimeout(r, 30));
      const t0 = performance.now();
      const px = anhThanhSo(src);
      const chatLuong = kiemTraAnh(px);
      const xs = duDoan(px);
      if (xs.length !== CAC_LOP.length || xs.some(n=>!Number.isFinite(n)||n<0||n>1)) throw Error('Dữ liệu AI chưa hợp lệ');
      if (!laAnhCay(px, xs).la) {
        const anh = anhNho(src, 640); if (src.close) src.close();
        veKhongPhaiCay(anh);
        return;
      }
      const cay = document.body.classList.contains('de-dung') ? 'tatca' : document.querySelector('input[name=cay]:checked').value;
      const pt = phanTich(xs, cay);
      const muc = pt.muc;   // mức chỉ dựa vào % của AI; lỗi ảnh (tối, chói, mờ) hiện thành khung nhắc riêng
      const lan = {
        id: Date.now(), t: Date.now(), anh: anhNho(src, 640), cayChon: cay,
        nhan: pt.nhan, tinCay: pt.tinCay, muc, khac: pt.khac, top3: pt.top3, khongKhop: pt.khongKhop,
        loiAnh: chatLuong.loi, ms: Math.round(performance.now() - t0)
      };
      if (src.close) src.close();
      const ls = docLuu(KHOA_LICH_SU, []); ls.push(lan);
      while (ls.length > LICH_SU_TOI_DA || (ls.length && !ghiLuu(KHOA_LICH_SU, ls))) {
        const dropped=ls.shift();
        try { localStorage.removeItem('bx_consent_'+dropped.id); } catch (_) {}
      }
      if(!ls.length)thongBao('Máy chưa lưu được lịch sử. Hãy tải PDF nếu muốn giữ kết quả.');
      const dem = docLuu(KHOA_DEM, { kham: 0, khoe: 0 });
      dem.kham++; if (kho[lan.nhan] && kho[lan.nhan].loai === 'khoe' && !canKiemTra(lan)) dem.khoe++;
      ghiLuu(KHOA_DEM, dem);
      veKetQua(lan); veLichSu();
      // mục Mùa vụ: đếm lần khám của ruộng đang theo dõi, so ảnh trước/sau nếu có hẹn khám lại
      document.dispatchEvent(new CustomEvent('banxanh:kham', { detail: { lan, e: kho[lan.nhan] || { ten: lan.nhan, loai: 'benh' } } }));
      $('ketQua').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {
      console.error(e);
      veLoi('Không đọc được ảnh này. Hãy chọn ảnh JPG hoặc PNG, chụp rõ nét rồi thử lại.');
    } finally {
      dangXuLy = false; batNutChup(true);
      $('anhChup').value = ''; $('anhChon').value = '';
    }
  }
  function veKhongPhaiCay(anh) {
    $('ketQua').innerHTML = `<article class="kq"><div class="kq-dau muc-THAP"><img src="${anh}" alt="Ảnh vừa chọn"><div>
      <h2>Ảnh này không giống ảnh cây trồng</h2><p class="co-the">AI không khám ảnh này để tránh báo sai bệnh.</p></div></div>
      <div class="kq-than"><div class="bao do"><strong>Hãy chụp lại đúng phần cây</strong>Bản Xanh AI chỉ nhận ra lúa, ngô, mía, cam và chanh.
      Chụp gần chỗ có vết bệnh: cam chụp thân cây; chanh chụp lá hoặc quả; lúa chụp lá hoặc thân; ngô, mía chụp lá.
      Không chụp màn hình, giấy tờ, người hay đồ vật.</div>
      <div class="hanh-dong"><button type="button" class="nut nut-nho" data-nghe>${ICON.loa}Đọc to</button></div></div></article>`;
    $('ketQua').querySelector('[data-nghe]').addEventListener('click', () => {
      if (giongDangChon() === 'muong') { phatGhiAm(['khong_phai_cay'], 'muong'); return; }
      if (duGhiAm('vi', ['khong_phai_cay'])) { phatGhiAm(['khong_phai_cay'], 'vi'); return; }
      docBangMay(['khong_phai_cay']);
    });
    $('ketQua').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function veLoi(chu) { $('ketQua').innerHTML = `<div class="bao do"><strong>Chưa khám được</strong>${esc(chu)}</div>`; }

  // ================== MÁY TÍNH PHA THUỐC ==================
  const doiSo = (s) => parseFloat(String(s).replace(/(\d)\.(\d{3})/g, '$1$2').replace(',', '.'));
  function khoang(m) { const lo = doiSo(m[1]); const hi = m[2] ? doiSo(m[2]) : lo; return [lo, hi]; }
  function docLieu(t) {
    const chuoi = `${t.lieu_moi_binh_16l || ''} ${t.lieu_dang_ky || ''}`;
    const r = {};
    let m = String(t.lieu_moi_binh_16l || '').match(/^\s*([\d.,]+)(?:\s*-\s*([\d.,]+))?\s*(ml|g)\b/);
    if (m) r.binh = { k: khoang(m), dv: m[3] };
    m = chuoi.match(/([\d.,]+)(?:\s*-\s*([\d.,]+))?\s*(ml|g|lít|kg)\s*\/\s*ha/);
    if (m) r.ha = { k: khoang(m), dv: m[3] };
    m = chuoi.match(/([\d.,]+)(?:\s*-\s*([\d.,]+))?\s*lít nước\s*\/\s*ha/);
    if (m) r.nuoc = khoang(m);
    m = chuoi.match(/([\d.,]+)\s*bình\s*\/\s*1\.?000\s*m²/);
    if (m) r.binhMoi1000 = doiSo(m[1]);
    return r;
  }
  function veLuong(k, dv) {
    let [lo, hi] = k;
    if ((dv === 'ml' || dv === 'g') && hi >= 1000) { lo /= 1000; hi /= 1000; dv = dv === 'ml' ? 'lít' : 'kg'; }
    const a = soVN(lo), b = soVN(hi);
    return (a === b ? a : `${a}–${b}`) + ' ' + dv;
  }
  function tinhPha(t, m2) {
    const L = docLieu(t), ha = m2 / 10000, cach = (t.cach_dung || '').toLowerCase(), kq = {};
    const doiDv = (x) => (x.dv === 'lít' ? { k: x.k.map((v) => v * 1000), dv: 'ml' } : x.dv === 'kg' ? { k: x.k.map((v) => v * 1000), dv: 'g' } : x);
    if (cach.includes('phun')) {
      if (L.nuoc) kq.soBinh = L.nuoc.map((v) => (v * ha) / 16);
      else if (L.binhMoi1000) kq.soBinh = [L.binhMoi1000 * m2 / 1000, L.binhMoi1000 * m2 / 1000];
      if (L.ha) { const x = doiDv(L.ha); kq.tong = { k: x.k.map((v) => v * ha), dv: x.dv }; }
      else if (L.binh && kq.soBinh) kq.tong = { k: [L.binh.k[0] * kq.soBinh[0], L.binh.k[1] * kq.soBinh[1]], dv: L.binh.dv };
    } else if (cach.includes('rải') && L.ha) {
      const x = doiDv(L.ha); kq.tong = { k: x.k.map((v) => v * ha), dv: x.dv };
    }
    kq.binh = L.binh;
    return kq;
  }

  // ================== HIỂN THỊ KẾT QUẢ ==================
  const ICON = {
    loa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" stroke-linecap="round"/></svg>',
    so: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M12 9v6M9 12h6" stroke-linecap="round"/></svg>',
    pdf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 4v11m-4-4 4 4 4-4" stroke-linecap="round"/><path d="M5 19h14" stroke-linecap="round"/></svg>'
  };

  function veKetQua(lan, moLai) {
    const e = kho[lan.nhan] || { ten: lan.nhan, loai: 'benh' };
    const pt = Math.floor(lan.tinCay * 100);
    const chuaNhanRa = !!lan.khongKhop || lan.tinCay < 0.4;
    const quaThap = !!lan.khongKhop || chuaNhanRa && lan.tinCay < 0.2;   // dưới 20%: không gợi ý tên bệnh để tránh gây hoang mang
    const tenMuc = { CAO: 'mức cao', TB: 'mức trung bình', THAP: 'mức thấp' }[lan.muc];
    const baoTruoc = [];
    if (lan.khongKhop) baoTruoc.push(`<div class="bao do"><strong>Ảnh không giống cây ${esc(lan.khongKhop.cayDaChon.toLowerCase())}</strong>AI thấy ảnh giống ${esc(lan.khongKhop.giongCay.toLowerCase())} hơn (${esc(lan.khongKhop.ten)}). Kiểm tra lại đã chọn đúng cây chưa, hoặc chụp lại ảnh.</div>`);
    if (lan.loiAnh && lan.loiAnh.length) baoTruoc.push(`<div class="bao vang"><strong>Ảnh chưa tốt lắm</strong>${lan.loiAnh.map(esc).join(' ')}</div>`);
    if (lan.tinCay < 0.4 && !lan.khongKhop) baoTruoc.push('<div class="bao do"><strong>AI chưa nhận ra bệnh trên ảnh này</strong>Chụp lại đúng bộ phận (cam: thân cây; chanh: lá hoặc quả; lúa: lá hoặc thân; ngô, mía: lá), chụp gần chỗ có vết bệnh, không chụp cả khóm cây.</div>');
    else if (lan.muc === 'THAP' && !lan.khongKhop) baoTruoc.push('<div class="bao do"><strong>AI chưa chắc chắn</strong>Chụp lại ảnh rõ hơn ở góc khác, hoặc hỏi cán bộ kỹ thuật trước khi dùng thuốc.</div>');
    else if (lan.muc === 'TB') baoTruoc.push('<div class="bao vang"><strong>Nên kiểm tra thêm</strong>Chụp thêm 1–2 ảnh ở lá khác để chắc chắn trước khi dùng thuốc.</div>');
    if (e.loai === 'khoe' && !canKiemTra(lan)) baoTruoc.push('<div class="bao xanh"><strong>Ảnh chưa cho thấy dấu hiệu rõ ràng</strong>Tiếp tục quan sát cả cây. Nếu thấy bất thường, hãy nhờ cán bộ kiểm tra.</div>');

    const khac = lan.top3 && lan.top3.length
      ? `<div class="top3"><p class="top3-td">3 khả năng AI đưa ra</p><ol>${lan.top3.map((k) => `<li><span class="ten">${esc(tenLop(k.nhan))}</span><span class="vach"><i style="width:${Math.max(k.p * 100, 1).toFixed(1)}%"></i></span><b>${phanTram(k.p)}</b></li>`).join('')}</ol></div>`
      : (lan.khac && lan.khac.length
        ? `<p class="kha-nang-khac">Khả năng khác: ${lan.khac.map((k) => `${esc(tenLop(k.nhan))} ${Math.floor(k.p * 100)}%`).join(', ')}</p>` : '');

    const box = document.createElement('article');
    box.className = 'kq';
    box.innerHTML = `
      <div class="kq-dau muc-${lan.muc}">
        <img src="${lan.anh}" alt="Ảnh cây vừa khám">
        <div>
          ${quaThap ? '' : `<p class="kq-cay">${esc(TEN_CAY[CAY_CUA_LOP(lan.nhan)])}</p>`}
          ${chuaNhanRa ? `<h2>Chưa nhận ra chắc chắn</h2>${quaThap ? '' : `<p class="co-the">Có thể là: ${esc(e.ten)}</p>`}` : `<h2>Gợi ý từ ảnh · ${esc(e.ten)}</h2>`}
          <p class="gio-kham">🕒 Khám lúc ${esc(gioKham(lan.t, true))}</p>
        </div>
        <div class="thanh-tin">
          <p class="muc-chu">Điểm AI ${pt}% · ${tenMuc}</p>
          <div class="do-tin" role="img" aria-label="Điểm mô hình ${pt}%">
            <div class="phu" style="left:${pt}%"></div>
            <div class="moc" style="left:60%"></div><div class="moc" style="left:80%"></div>
            <span class="kim" style="left:${Math.min(Math.max(pt, 2), 98)}%"></span>
          </div>
          <div class="nhan-muc" aria-hidden="true"><span style="width:60%">Thấp</span><span style="width:20%">Trung bình</span><span style="width:20%">Cao</span></div>
        </div>
      </div>
      <div class="kq-than">
        <p class="bd-note">Điểm AI thể hiện mức khớp của ảnh với mẫu đã học. Đây là gợi ý ban đầu, chưa phải kết luận chuyên môn.</p>
        ${baoTruoc.join('')}
        ${quaThap?'':khac}
        ${nutChonGiong()}
        <div class="hanh-dong">
          <button type="button" class="nut nut-nho" data-hd="doc">${ICON.loa}Đọc to</button>
          <button type="button" class="nut nut-nho" data-hd="so">${ICON.so}Ghi sổ</button>
          <button type="button" class="nut nut-nho" data-hd="pdf">${ICON.pdf}Lưu PDF</button>
        </div>
        ${e.loai === 'khoe' ? '' : `<div class="moi-tu-van ${lan.muc === 'THAP' ? 'noi' : ''}"><span><b>Chưa yên tâm?</b> Gửi báo cáo cho cán bộ kỹ thuật xem trực tiếp, giá dự kiến ${tienVN(giaTuVanHienTai())}/ca.</span><button type="button" class="nut nut-nho" data-hd="tuvan">Hỏi chuyên gia</button></div>`}
        ${e.loai === 'khoe' || quaThap ? '' : (chuaNhanRa
          ? `<details class="tham-khao-them"><summary>Xem hướng dẫn cho “${esc(e.ten)}” để tham khảo</summary>${veChiTiet(e, lan)}</details>`
          : veChiTiet(e, lan))}
        <p class="tham-khao">Kết quả do AI đưa ra để tham khảo. Trước khi dùng thuốc, đọc kỹ nhãn trên bao bì và hỏi cán bộ BVTV hoặc khuyến nông xã khi chưa chắc chắn.</p>
      </div>`;
    const kq = $('ketQua'); kq.innerHTML = ''; kq.appendChild(box);
    ganSuKien(box, lan, e);
    // mục Mùa vụ (mua_vu.js) thêm nút nhắc khám lại, gửi cán bộ
    document.dispatchEvent(new CustomEvent('banxanh:ketqua', { detail: { box, lan, e, moLai: !!moLai } }));
  }

  function veChiTiet(e, lan) {
    const dauHieu = (e.dau_hieu || []).map((d) => `<li>${esc(d)}</li>`).join('');
    let h = `<details><summary>Dấu hiệu và nguyên nhân</summary><ul>${dauHieu}</ul><p>${esc(e.nguyen_nhan)}</p></details>`;
    if (e.canh_bao) h += `<div class="bao do" style="margin-top:12px"><strong>${esc(e.canh_bao.tieu_de)}</strong>${esc(e.canh_bao.noi_dung)}</div>`;
    if (e.de_nham) h += `<div class="bao vang" style="margin-top:12px"><strong>${esc(e.de_nham.tieu_de)}</strong>${esc(e.de_nham.noi_dung)}</div>`;

    if (canKiemTra(lan)) {
      return h + `<div class="bd-stamp"><strong>Ảnh hoặc kết quả cần được kiểm tra thêm.</strong> Tạm ẩn thuốc và liều lượng. Bác có thể chụp thêm ảnh rõ hoặc gửi riêng cho cán bộ để đối chiếu.</div>`;
    }
    if (!daThamDinh()) {
      // Chờ thẩm định: vẫn hiện bậc 1 (chăm sóc, vệ sinh đồng ruộng, không dùng thuốc); chỉ ẩn thuốc và liều.
      if (e.loai !== 'khoe' && (e.bac1_canh_tac || []).length) {
        h += `<section class="bac-thang"><h3>Việc làm ngay, không cần thuốc</h3>
          <div class="bac bac-1"><h4><b>1</b>Chăm sóc, vệ sinh đồng ruộng</h4><ul>${e.bac1_canh_tac.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></section>`;
      }
      return h + `<div class="bd-stamp"><strong>Kho thuốc đang chờ thẩm định chuyên môn.</strong> Tạm ẩn thuốc và liều lượng. Nếu làm các việc trên mà bệnh vẫn lan, hãy hỏi cán bộ BVTV hoặc khuyến nông xã.</div>`;
    }
    h += `<section class="bac-thang"><h3>Xử lý theo 3 bậc</h3><p>Làm từ bậc 1. Chỉ lên bậc trên khi bệnh vẫn lan.</p>`;
    // Bậc 1
    h += `<div class="bac bac-1"><h4><b>1</b>Làm ngay, không cần thuốc</h4><ul>${(e.bac1_canh_tac || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
    // Bậc 2: thuốc sinh học (hoặc phân bón với vàng lá); không có thì nói rõ
    const thuoc = e.bac3_thuoc || [];
    const coSinhHoc = !!(e.bac2_sinh_hoc && (e.bac2_sinh_hoc.thuoc || []).length);
    if (coSinhHoc) {
      const b2 = e.bac2_sinh_hoc;
      h += `<div class="bac bac-2"><h4><b>2</b>Thuốc sinh học: dùng trước, ít hại người, ong và thiên địch</h4>
        ${b2.cach_lam ? `<p>${esc(b2.cach_lam)}</p>` : ''}
        <ul>${b2.thuoc.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        ${b2.lieu ? `<p class="ghi">${esc(b2.lieu)}</p>` : ''}</div>`;
    } else if (e.phan_bon) {
      h += `<div class="bac bac-2"><h4><b>2</b>Bổ sung dinh dưỡng đúng loại</h4><ul>${e.phan_bon.danh_sach.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><p class="ghi">${esc(e.phan_bon.ghi_chu)}</p></div>`;
    } else {
      h += `<div class="bac bac-2 chua-co"><h4><b>2</b>Thuốc sinh học</h4><p><strong>Chưa có thuốc sinh học cho bệnh này</strong> trong danh sách của app. Nhóm đã đề nghị Chi cục Trồng trọt và BVTV gợi ý thêm.</p></div>`;
    }
    // Bậc 3: thuốc hóa học
    if (!thuoc.length) {
      h += `<div class="bac bac-3"><h4><b>3</b>Thuốc hóa học</h4><p>${coSinhHoc || e.phan_bon ? '' : 'Bệnh này cũng chưa có thuốc hóa học được đăng ký trên cây này. '}Không tự ý dùng thuốc của cây khác; làm kỹ bậc 1 và báo cán bộ BVTV khi bệnh lan rộng.</p>`;
      (e.luu_y || []).forEach((x) => { h += `<p class="ghi">${esc(x)}</p>`; });
    } else if (coSinhHoc) {
      // Có thuốc sinh học: thuốc hóa học thu gọn, chỉ mở khi bậc 1, 2 không xử lý được
      h += `<div class="bac bac-3"><h4><b>3</b>Thuốc hóa học: chỉ khi bậc 1, 2 không xử lý được</h4><div class="khoa" data-khoa><p>Làm bậc 1 và dùng thuốc sinh học ở bậc 2 trước. Sau 5 – 7 ngày, nếu bệnh vẫn lan (không xử lý được) thì mới dùng thuốc hóa học, và hỏi cán bộ trước khi phun.</p>
            <button type="button" class="nut" data-hd="mokhoa">Đã dùng thuốc sinh học mà bệnh vẫn lan: xem thuốc hóa học</button></div>
            <div data-thuoc hidden></div>`;
    } else {
      // Không có thuốc sinh học: gợi ý thuốc hóa học, nói rõ lý do
      h += `<div class="bac bac-3"><h4><b>3</b>Thuốc hóa học đã đăng ký</h4><p class="ghi-ro">Vì <strong>chưa có thuốc sinh học cho bệnh này</strong>, app gợi ý thuốc hóa học có trong Danh mục được phép. Làm bậc 1 trước; chỉ phun khi bệnh lan rộng, phun đúng chỗ bị bệnh và hỏi cán bộ trước khi phun.${lan.muc === 'TB' ? ' AI chưa thật chắc chắn: nên chụp thêm 1 – 2 ảnh trước khi mua thuốc.' : ''}</p><div data-thuoc></div>`;
    }
    h += `</div></section>`;
    h += `<details><summary>Thời tiết khi phun và đồ bảo hộ</summary><ul>${[...(e.thoi_tiet_tranh || []), ...(e.bao_ho || [])].map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>`;
    return h;
  }

  function veThuoc(vung, e, lan) {
    if(!daThamDinh() || canKiemTra(lan)) return;
    const coLoc = !!e.phan_biet;
    vung.innerHTML = `
      ${coLoc ? `<p style="font-weight:700">${esc(e.phan_biet.tieu_de)}</p>
        <div class="loc-benh" role="group">${e.phan_biet.lua_chon.map((x) => `<button type="button" aria-pressed="false" data-loc="${x.ma}">${esc(x.ten)}</button>`).join('')}
        <button type="button" aria-pressed="true" data-loc="">Chưa rõ</button></div>
        <ul class="ghi" style="padding-left:20px;margin-bottom:8px">${e.phan_biet.lua_chon.map((x) => `<li><b>${esc(x.ten)}:</b> ${esc(x.dau_hieu)}</li>`).join('')}</ul>` : ''}
      <div class="may-tinh">
        <div><label for="dt-${lan.id}">Diện tích cần phun</label>
          <div class="o-nhap"><input type="number" id="dt-${lan.id}" value="1" min="0" step="0.1" inputmode="decimal">
          <select aria-label="Đơn vị diện tích" id="dv-${lan.id}"><option value="sao">sào</option><option value="m2">m²</option><option value="ha">ha</option></select></div></div>
        <div><label for="th-${lan.id}">Ngày dự kiến thu hoạch</label><input type="date" id="th-${lan.id}"></div>
        <p class="ghi">Chỉ phun phần ruộng, vườn bị bệnh là đã bớt được thuốc và tiền. 1 sào = 360 m².</p>
      </div>
      <div data-ds></div>
      ${(e.luu_y || []).map((x) => `<p class="ghi">${esc(x)}</p>`).join('')}`;

    const tinh = () => {
      const so = doiSo($(`dt-${lan.id}`).value) || 0, dv = $(`dv-${lan.id}`).value;
      const m2 = dv === 'sao' ? so * M2_MOI_SAO : dv === 'ha' ? so * 10000 : so;
      const ngayThu = $(`th-${lan.id}`).value;
      const conNgay = ngayThu ? Math.ceil((new Date(ngayThu) - new Date(homNay())) / 86400000) : null;
      const loc = coLoc ? (vung.querySelector('[data-loc][aria-pressed="true"]') || {}).dataset?.loc : '';
      const ds = (e.bac3_thuoc || []).filter((t) => !t.cho_chi_cuc && (!loc || (t.dung_cho || []).includes(loc)))
        .sort((a, b) => (a.cho_chi_cuc ? 1 : 0) - (b.cho_chi_cuc ? 1 : 0));   // thuốc đang đề nghị bỏ xếp cuối
      vung.querySelector('[data-ds]').innerHTML = ds.map((t) => {
        const p = tinhPha(t, m2), dong = [];
        if (p.binh) dong.push(['Pha', `${veLuong(p.binh.k, p.binh.dv)} cho 1 bình 16 lít`]);
        else if (t.lieu_moi_binh_16l) dong.push(['Cách pha', t.lieu_moi_binh_16l]);
        else if (t.lieu_dang_ky) dong.push(['Liều đăng ký', t.lieu_dang_ky]);
        else dong.push(['Cách pha', 'Xem nhãn trên bao bì']);
        if (t.cach_dung) dong.push(['Cách dùng', t.cach_dung]);
        if (t.doi_tuong) dong.push(['Trừ', t.doi_tuong]);
        dong.push(['Cách ly', t.cach_ly_ngay != null ? `${t.cach_ly_ngay} ngày trước thu hoạch` : 'Xem nhãn']);
        let tong = '';
        if (m2 > 0 && (p.soBinh || p.tong)) {
          const phan = [];
          if (p.soBinh) { const a = soVN(p.soBinh[0]), b = soVN(p.soBinh[1]); phan.push(`cần khoảng ${a === b ? a : a + '–' + b} bình 16 lít`); }
          if (p.tong) phan.push(`tổng ${veLuong(p.tong.k, p.tong.dv)} thuốc`);
          tong = `<div class="tong">Với ${soVN(so)} ${dv === 'sao' ? 'sào' : dv === 'ha' ? 'ha' : 'm²'}: ${phan.join(', ')}.</div>`;
        }
        const cam = (conNgay != null && t.cach_ly_ngay != null && conNgay < t.cach_ly_ngay)
          ? `<div class="cam">Không dùng thuốc này: còn ${Math.max(conNgay, 0)} ngày đến thu hoạch, thuốc cần cách ly ${t.cach_ly_ngay} ngày.</div>` : '';
        return `<div class="thuoc"><h5>${esc(t.ten)}</h5><p class="hc">${esc(t.hoat_chat || '')}</p>
          <dl>${dong.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>${tong}${cam}
          ${t.ghi_chu ? `<p class="ghi">${esc(t.ghi_chu)}</p>` : ''}
          ${t.cho_chi_cuc ? `<p class="ghi" style="color:var(--do);font-weight:700">Chờ Chi cục ý kiến: ${esc(t.cho_chi_cuc)}</p>` : ''}
          ${t.nguon ? `<p class="nguon"><a href="${esc(t.nguon)}" target="_blank" rel="noopener">Nguồn đăng ký thuốc</a></p>` : ''}
          ${t.cach_ly_ngay != null ? `<button type="button" class="nut nut-nho nut-phun" data-phun="${esc(t.ten)}" data-cl="${t.cach_ly_ngay}" data-nhan="${esc(lan.nhan)}">📅 Ghi lần phun để nhắc kiểm tra cách ly</button><div data-phun-o></div>` : ''}</div>`;
      }).join('') || '<p class="ghi">Chọn đúng loại bệnh ở trên để xem thuốc phù hợp.</p>';
    };
    // lấy sẵn ngày dự kiến thu hoạch từ mục Mùa vụ (nếu bà con đang theo dõi ruộng, vườn cây này)
    const thDK = window.BanXanhTienIch && window.BanXanhTienIch.ngayThuDuKien ? window.BanXanhTienIch.ngayThuDuKien(lan.nhan) : null;
    if (thDK) {
      $(`th-${lan.id}`).value = thDK.iso;
      const g = document.createElement('p'); g.className = 'ghi';
      g.textContent = `Ngày dự kiến thu hoạch lấy từ mục Mùa vụ (${thDK.ten}). Thuốc nào có thời gian cách ly dài hơn số ngày còn lại sẽ bị gạch.`;
      vung.querySelector('.may-tinh').appendChild(g);
    }
    vung.addEventListener('input', tinh);
    vung.addEventListener('change', tinh);
    vung.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-loc]'); if (!b) return;
      vung.querySelectorAll('[data-loc]').forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
      tinh();
    });
    tinh();
  }

  function ganSuKien(box, lan, e) {
    const vung = box.querySelector('[data-thuoc]');
    if (vung && !vung.hidden) veThuoc(vung, e, lan);
    box.addEventListener('click', (ev) => {
      const g = ev.target.closest('[data-giong]');
      if (g) {
        if (g.dataset.giong === 'muong' && !amThanh.muong) {
          thongBao('Giọng đọc tiếng Mường đang được nhóm dịch và thu âm, sẽ có trong bản cập nhật tới.');
          return;
        }
        ghiLuu(KHOA_GIONG, g.dataset.giong);
        document.querySelectorAll('[data-dd-giong]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.ddGiong===g.dataset.giong)));
        box.querySelectorAll('[data-giong]').forEach((x) => x.setAttribute('aria-pressed', String(x === g)));
        dungDoc(); docTo(lan, e);
        return;
      }
      const b = ev.target.closest('[data-hd]'); if (!b) return;
      const hd = b.dataset.hd;
      if (hd === 'mokhoa' && daThamDinh() && !canKiemTra(lan) && vung) { box.querySelector('[data-khoa]').remove(); vung.hidden = false; veThuoc(vung, e, lan); }
      if (hd === 'doc') docTo(lan, e);
      if (hd === 'so') moSoTuKetQua(lan, e);
      if (hd === 'pdf') taiBaoCao(lan, e);
      if (hd === 'tuvan') { moMan('man-so'); setTimeout(() => moDangKy('tuvan'), 50); }
    });
  }

  // ================== GIỌNG ĐỌC TIẾNG MƯỜNG (ghi âm sẵn của người địa phương) ==================
  /* Không có giọng máy đọc tiếng Mường, nên web phát các câu do nhóm dịch và thu âm.
     Danh sách file ở audio/muong/danh_sach.json: {"cau": {"<mã câu>": "<tên file>"}}.
     Chưa có danh sách này thì nút chọn tiếng Mường không hiện. */
  /* Giọng tiếng Việt cũng có thể là ghi âm của nhóm (audio/vi/). Có đủ câu thì phát ghi âm, thiếu thì dùng giọng của điện thoại. */
  const KHOA_GIONG = 'banxanh_giong_v1';
  const amThanh = { muong: null, vi: null };
  let dangPhat = null;
  ['muong', 'vi'].forEach((ngu) => {
    fetch(`audio/${ngu}/danh_sach.json`, { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d || !d.cau || !Object.keys(d.cau).length) return;
        amThanh[ngu] = {};
        Object.entries(d.cau).forEach(([ma, tep]) => {
          if (typeof tep==='string' && !/[\\/:]/.test(tep) && !tep.includes('..')) amThanh[ngu][ma] = `audio/${ngu}/${tep}`;
        });
        document.dispatchEvent(new CustomEvent('banxanh:giong'));
      })
      .catch(() => {});
  });
  const giongDangChon = () => (amThanh.muong && docLuu(KHOA_GIONG, 'vi') === 'muong' ? 'muong' : 'vi');
  const duGhiAm = (ngu, ds) => !!amThanh[ngu] && ds.every((ma) => ma.startsWith('thuoc_') || amThanh[ngu][ma]);
  function nutChonGiong() {
    const g = giongDangChon();
    return `<div class="chon-giong" data-cho-giong role="group" aria-label="Giọng đọc"><span>Giọng đọc:</span>
      <button type="button" data-giong="vi" aria-pressed="${g !== 'muong'}">Tiếng Việt</button>
      <button type="button" data-giong="muong" aria-pressed="${g === 'muong'}">Tiếng Mường</button></div><p role="status" class="bx-audio-note"></p>`;
  }
  /* Kịch bản đọc: mỗi mã là một câu trong bảng câu thu âm. Giọng điện thoại đọc đúng các câu này,
     ghi âm của nhóm (tiếng Việt, tiếng Mường) phát theo đúng thứ tự này. Đọc tên thuốc, không đọc liều và con số. */
  const CAU_DOC = {
    "chung_mo_dau": "Kết quả khám cây của bà con.",
    "lua_bi_nam_ten": "Lúa bị bệnh nấm, có thể là đạo ôn hoặc khô vằn.",
    "lua_sau_cuon_la_ten": "Lúa bị sâu cuốn lá.",
    "lua_sau_duc_than_ten": "Lúa bị sâu đục thân.",
    "lua_binh_thuong_ten": "Lúa khỏe mạnh.",
    "ngo_chay_la_ten": "Ngô bị cháy lá, đốm lá lớn.",
    "ngo_khoe_manh_ten": "Ngô khỏe mạnh.",
    "mia_gi_sat_ten": "Mía bị bệnh gỉ sắt.",
    "mia_thoi_do_ten": "Mía bị bệnh thối đỏ.",
    "mia_khoe_manh_ten": "Mía khỏe mạnh.",
    "benh_loet_chanh_ten": "Cây cam, chanh bị bệnh loét.",
    "cam_bi_xi_mu_ten": "Cây cam bị bệnh xì mủ, thối gốc chảy nhựa.",
    "cam_khoe_manh_ten": "Cây cam khỏe mạnh.",
    "chanh_vang_la_ten": "Cây chanh bị vàng lá.",
    "chanh_khoe_manh_ten": "Cây chanh khỏe mạnh.",
    "muc_cao": "AI khá chắc chắn.",
    "muc_tb": "AI chưa thật chắc chắn. Nên chụp thêm ảnh ở lá khác.",
    "muc_thap": "AI chưa chắc chắn. Hãy chụp lại ảnh rõ hơn, hoặc hỏi cán bộ kỹ thuật.",
    "chung_khoe": "Cây khỏe, chưa cần phun thuốc.",
    "chung_viec_lam": "Việc cần làm ngay:",
    "lua_bi_nam_b1_1": "Ngừng bón đạm, không để ruộng quá rậm.",
    "lua_bi_nam_b1_2": "Dọn sạch cỏ bờ và rơm rạ bị bệnh.",
    "lua_sau_cuon_la_b1_1": "Không bón thừa đạm.",
    "lua_sau_cuon_la_b1_2": "Thăm đồng thường xuyên, chỉ phun khi sâu nhiều.",
    "lua_sau_duc_than_b1_1": "Ngắt ổ trứng trên lá khi làm cỏ.",
    "lua_sau_duc_than_b1_2": "Sau thu hoạch, cày vùi gốc rạ.",
    "ngo_chay_la_b1_1": "Thu gom, vùi sâu hoặc tiêu hủy lá ngô bị bệnh.",
    "ngo_chay_la_b1_2": "Không trồng ngô liền nhiều vụ trên ruộng bị bệnh.",
    "mia_gi_sat_b1_1": "Bóc lá già, làm cỏ cho ruộng thông thoáng.",
    "mia_gi_sat_b1_2": "Thu gom, tiêu hủy lá bị bệnh.",
    "mia_thoi_do_b1_1": "Nhổ bỏ cả bụi mía bệnh, mang ra khỏi ruộng.",
    "mia_thoi_do_b1_2": "Chỉ lấy hom giống ở ruộng không bị bệnh.",
    "benh_loet_chanh_b1_1": "Cắt bỏ cành, lá, quả bị bệnh, mang đi tiêu hủy.",
    "benh_loet_chanh_b1_2": "Trừ sâu vẽ bùa trên lộc non.",
    "cam_bi_xi_mu_b1_1": "Làm rãnh thoát nước, không để úng gốc.",
    "cam_bi_xi_mu_b1_2": "Cạo sạch vết bệnh trên thân, hỏi cán bộ để bôi thuốc.",
    "chanh_vang_la_b1_1": "Xem lá non hay lá già bị vàng, nhổ thử rễ xem có thối không.",
    "chanh_vang_la_b1_2": "Nếu lá vàng loang lổ không đều, báo cán bộ, chưa bón phân.",
    "canh_bao_vang_la": "Cẩn thận, có thể là bệnh vàng lá gân xanh. Báo ngay cán bộ, chưa bón phân.",
    "chung_de_nham": "Bệnh này dễ nhầm với bệnh khác. Hãy xem kỹ lá, thân trước khi xử lý.",
    "chung_lieu": "Liều thuốc xem trên màn hình và đọc kỹ nhãn trên bao bì.",
    "chung_hoi_can_bo": "Trước khi dùng thuốc, hãy hỏi cán bộ bảo vệ thực vật hoặc khuyến nông xã.",
    "chung_tre_em": "Trẻ em không tự pha, tự phun thuốc.",
    "chua_nhan_ra": "AI chưa nhận ra bệnh trên ảnh này. Hãy chụp gần chỗ có vết bệnh rồi thử lại.",
    "anh_khong_khop": "Ảnh không giống loại cây đã chọn. Hãy chọn lại đúng cây hoặc chụp lại.",
    "khong_phai_cay": "Ảnh này không phải ảnh cây trồng. Hãy chụp lại lá, thân hoặc quả của cây.",
    "chung_thuoc_sinh_hoc": "Thuốc sinh học có thể dùng:",
    "chung_thuoc_hoa_hoc": "Thuốc hóa học đã đăng ký, chỉ dùng khi thật cần:",
    "chung_chua_co_thuoc": "Chưa có thuốc đăng ký cho bệnh này. Hãy làm các việc trên và báo cán bộ khi bệnh lan rộng.",
    "chung_cach_ly": "Ngừng phun trước khi thu hoạch, đủ số ngày cách ly ghi trên màn hình.",
    "chung_thoi_tiet": "Không phun khi trời mưa, gió to hoặc nắng gắt. Phun lúc sáng sớm hoặc chiều mát.",
    "chung_bao_ho": "Khi pha và phun, đeo khẩu trang, găng tay, mặc áo dài tay, quần dài.",
    // ---- câu thêm ngày 15/12/2026: ưu tiên sinh học, việc hôm nay, mùa vụ, thời tiết, tra thuốc ----
    "chung_sinh_hoc_truoc": "Dùng thuốc sinh học trước. Sau năm đến bảy ngày mà bệnh vẫn lan, hỏi cán bộ rồi mới dùng thuốc hóa học.",
    "chung_chua_sinh_hoc": "Bệnh này chưa có thuốc sinh học.",
    "chung_ghi_phun": "Sau khi dùng thuốc hóa học, bấm nút Ghi lần phun để nhắc kiểm tra cách ly. Đối chiếu nhãn thuốc trước khi thu hoạch.",
    "hn_mo_dau": "Việc hôm nay ở ruộng, vườn nhà mình.",
    "hn_chua_co_ruong": "Bà con chưa thêm ruộng, vườn nào để theo dõi. Bấm mục Mùa vụ ở dưới, chọn cây và ngày gieo trồng, app sẽ nhắc việc mỗi ngày.",
    "hn_nhac_doi_chieu": "Sổ có ghi nhận ruộng, vườn đang trong thời gian cách ly. Các mốc trên màn hình chỉ để nhắc kiểm tra. Hãy đối chiếu nhãn và hỏi cán bộ trước khi thu hoạch.",
    "hn_kham_lai": "Có cây đến hạn khám lại. Chụp lại ảnh cây đó để xem bệnh đã đỡ chưa.",
    "hn_ket": "Thấy cây có vết bệnh lạ thì bấm nút Chụp ảnh cây để khám.",
    "mv_lua_chuan_bi": "Ruộng lúa sắp đến ngày cấy. Việc cần làm: chọn giống theo khuyến cáo của xã, làm mạ; làm đất kỹ, bón lót theo hướng dẫn. Trời rét đậm thì chưa gieo, chưa cấy.",
    "mv_lua_hoi_xanh": "Ruộng lúa mới cấy, đang bén rễ hồi xanh. Việc cần làm: giữ nước nông, không để ruộng khô nứt; dặm lại chỗ mạ chết; nhặt ốc bươu vàng, đặt bẫy chuột.",
    "mv_lua_de_nhanh": "Ruộng lúa đang đẻ nhánh. Việc cần làm: bón thúc sớm theo hướng dẫn, không bón thừa đạm; làm cỏ, sục bùn; đủ số dảnh thì rút nước phơi ruộng nhẹ.",
    "mv_lua_lam_dong": "Ruộng lúa đang làm đòng. Việc cần làm: bón đón đòng theo hướng dẫn; giữ đủ nước; thăm đồng mỗi tuần, xem kỹ gốc lúa và mặt lá.",
    "mv_lua_tro": "Ruộng lúa đang trỗ bông. Việc cần làm: giữ đủ nước; nếu phải phun thì phun chiều mát; trời âm u, mưa phùn thì thăm đồng ngay vì lúa dễ bị đạo ôn cổ bông.",
    "mv_lua_chin": "Ruộng lúa đang ngậm sữa, chín. Việc cần làm: rút cạn nước trước khi gặt khoảng một tuần; gặt khi phần lớn hạt đã chín vàng; phơi, sấy thóc khô ngay.",
    "mv_ngo_chuan_bi": "Ruộng ngô sắp đến ngày gieo. Việc cần làm: chọn giống phù hợp với vụ, mua ở cơ sở có giấy phép; làm đất tơi, làm rãnh thoát nước; bón lót theo hướng dẫn.",
    "mv_ngo_moc": "Ngô đang mọc, cây con còn nhỏ. Việc cần làm: dặm hạt chỗ mất; giữ đất đủ ẩm; đặt bẫy chuột, chú ý sâu xám cắn ngang cây con.",
    "mv_ngo_cay_con": "Ngô đang ở giai đoạn cây con. Việc cần làm: tỉa để lại cây khỏe; xới nhẹ, làm cỏ, bón thúc lần một theo hướng dẫn; xem nõn ngô thường xuyên để phát hiện sâu keo sớm.",
    "mv_ngo_xoan_non": "Ngô đang lớn, xoắn nõn. Việc cần làm: bón thúc lần hai, vun cao gốc chống đổ; tưới khi đất khô; làm sạch cỏ trước khi ngô khép tán.",
    "mv_ngo_tro_co": "Ngô đang trỗ cờ, phun râu, lúc cây cần nước nhất. Việc cần làm: không để ruộng khô hạn; hạn chế đi lại làm gãy cây; không phun thuốc khi ngô đang tung phấn nếu không thật cần.",
    "mv_ngo_chin": "Ngô đang chín. Việc cần làm: thu hoạch khi lá bi khô, hạt cứng; phơi khô bắp, hạt ngay; dọn sạch thân lá sau thu hoạch.",
    "mv_mia_chuan_bi": "Ruộng mía sắp đến ngày trồng. Việc cần làm: chọn hom giống ở ruộng không bị bệnh; làm đất, bón lót theo hướng dẫn.",
    "mv_mia_nay_mam": "Mía đang nảy mầm. Việc cần làm: giữ ẩm đất cho hom nảy mầm; trồng dặm chỗ hom không mọc; làm cỏ sớm.",
    "mv_mia_goc_nay_mam": "Mía gốc đang tái sinh mầm. Việc cần làm: bạt gốc thấp, dọn lá khô, xả luống; dặm mầm chỗ bị mất khoảng; làm cỏ sớm.",
    "mv_mia_de_nhanh": "Mía đang đẻ nhánh. Việc cần làm: bón thúc, xới xáo, vun gốc theo hướng dẫn; làm sạch cỏ; tưới khi hạn kéo dài.",
    "mv_mia_vuon_long": "Mía đang vươn lóng. Việc cần làm: vun cao gốc, bóc lá già, lá khô; mùa mưa bão thì buộc túm chống đổ; khơi rãnh thoát nước khi mưa lớn.",
    "mv_mia_chin": "Mía đã chín, sắp thu hoạch. Việc cần làm: ngừng bón đạm, ngừng tưới trước khi chặt; chặt sát gốc, chặt đến đâu chuyển đi đến đó; chọn cây khỏe để làm giống.",
    "mv_cam_thu_hoach": "Vườn cam đang mùa quả chín, thu hoạch. Việc cần làm: hái khi quả đủ chín, không hái lúc trời mưa, tránh làm dập quả; ngừng bón đạm; nhặt quả rụng, quả sâu đem tiêu hủy.",
    "mv_cam_sau_thu": "Vườn cam cuối vụ thu hoạch. Việc cần làm: cắt tỉa cành khô, cành sâu bệnh; bón phân phục hồi theo hướng dẫn; quét vôi gốc, dọn sạch cỏ, lá rụng.",
    "mv_cam_ra_hoa": "Vườn cam đang ra lộc xuân, ra hoa. Việc cần làm: bón phân trước khi ra hoa theo hướng dẫn; tưới đủ ẩm khi trời hanh khô; xem rầy chổng cánh, sâu vẽ bùa trên lộc non.",
    "mv_cam_dau_qua": "Vườn cam đang đậu quả. Việc cần làm: bón phân sau đậu quả theo hướng dẫn; tỉa bớt quả dị dạng, quả sâu; tủ gốc bằng rơm, cỏ khô để giữ ẩm.",
    "mv_cam_mua_mua": "Vườn cam đang mùa mưa, ra lộc hè. Việc cần làm: khơi rãnh thoát nước, không để đọng nước quanh gốc; sau mưa xem thân, gốc có chảy nhựa, nứt vỏ không; cắt bỏ lộc hè yếu.",
    "mv_cam_qua_lon": "Vườn cam đang nuôi quả lớn, ra lộc thu. Việc cần làm: bón thúc nuôi quả theo hướng dẫn; tưới khi hanh khô kéo dài; đặt bẫy ruồi vàng, nhặt quả rụng.",
    "mv_chanh_nghi": "Vườn chanh đang nghỉ, cần cắt tỉa, phục hồi. Việc cần làm: cắt tỉa cành khô, cành sâu bệnh; bón phân phục hồi theo hướng dẫn; vệ sinh vườn, quét vôi gốc.",
    "mv_chanh_ra_hoa": "Vườn chanh đang ra lộc, ra hoa chính vụ. Việc cần làm: bón phân trước khi ra hoa theo hướng dẫn; giữ ẩm gốc khi trời hanh khô; xem rầy chổng cánh, sâu vẽ bùa trên lộc non.",
    "mv_chanh_dau_qua": "Vườn chanh đang đậu quả. Việc cần làm: bón phân sau đậu quả theo hướng dẫn; tỉa quả sâu, quả dị dạng; tủ gốc giữ ẩm.",
    "mv_chanh_thu_ro": "Vườn chanh đang thu hoạch rộ, mùa mưa. Việc cần làm: hái quả đủ lứa, tránh hái lúc mưa; khơi rãnh thoát nước; sau mưa giông xem lá, quả có vết loét không.",
    "mv_chanh_loc_thu": "Vườn chanh đang ra lộc thu, nuôi quả cuối vụ. Việc cần làm: bón thúc theo hướng dẫn; tưới khi hanh khô; xem rầy chổng cánh trên lộc thu.",
    "mv_xong": "Ruộng đã qua ngày thu hoạch dự kiến. Thu hoạch xong thì bấm nút Kết thúc vụ để xem tổng kết.",
    "tt_mua": "Mấy ngày tới có mưa. Chưa nên phun thuốc, bón phân lá, vì mưa dễ rửa trôi.",
    "tt_gio": "Sắp có gió mạnh. Không phun thuốc khi gió to.",
    "tt_ret_lua": "Trời rét. Không gieo, không cấy khi rét đậm. Che nilon cho mạ; ruộng mới cấy thì giữ nước để giữ ấm gốc lúa.",
    "tt_ret": "Trời rét. Giữ ấm cho mạ, cây con; chưa gieo trồng trong những ngày rét đậm.",
    "tt_nong": "Trời nắng nóng. Tưới vào sáng sớm hoặc chiều mát, không phun thuốc lúc nắng gắt.",
    "tt_mua_to": "Sắp có mưa lớn. Khơi rãnh thoát nước. Vườn cam, chanh không để đọng nước quanh gốc.",
    "tt_am": "Trời ẩm, âm u nhiều ngày, lúa dễ bị đạo ôn. Thăm ruộng, thấy vết bệnh trên lá thì chụp ảnh khám ngay.",
    "tra_sinh_hoc": "Đây là thuốc sinh học, có trong danh sách của app. Nên ưu tiên dùng.",
    "tra_hoa_hoc": "Đây là thuốc hóa học, có trong danh sách của app. Chỉ dùng khi bệnh vẫn lan, hoặc khi cán bộ khuyên.",
    "tra_co_sinh_hoc": "Bệnh này có thuốc sinh học, nên dùng thuốc sinh học trước.",
    "tra_loai_bo": "Thuốc này nhóm đã loại khỏi app. Không mua, không dùng.",
    "tra_khong_co": "Thuốc này không có trong danh sách của app. Hỏi cán bộ bảo vệ thực vật trước khi mua.",
    "tra_xem_nhan": "Khi mua, xem kỹ nhãn có số đăng ký và hạn dùng.",
    "bd_goi_y_ai": "Kết quả này là gợi ý của trí tuệ nhân tạo từ ảnh cây. Hãy nhờ cán bộ kiểm tra khi chưa rõ.",
    "bd_huong_dan_phieu": "Để góp phiếu, bác chọn khu vực, cây trồng, ngày quan sát và dấu hiệu đã thấy trên cây.",
    "bd_chon_anh": "Bác có thể dùng ảnh vừa khám hoặc chọn ảnh rõ phần cây cần xem. Tránh chụp người và giấy tờ.",
    "bd_dong_y": "Chỉ gửi phiếu và ảnh khi bác đồng ý. Cán bộ xem ảnh trong sổ riêng. Bản đồ chỉ hiện số liệu tổng hợp.",
    "bd_da_nhan": "Đã nhận phiếu. Bác giữ mã phiếu để tra phản hồi của cán bộ.",
    "bd_cho_doi_chieu": "Phiếu đang chờ cán bộ đối chiếu.",
    "bd_can_them_anh": "Cán bộ cần thêm ảnh. Bấm Tra phiếu, chọn thêm ảnh của cùng lượt quan sát và gửi.",
    "bd_da_nhan_anh": "Đã nhận ảnh bổ sung. Phiếu đang chờ cán bộ xem lại.",
    "bd_da_doi_chieu": "Cán bộ đã đối chiếu phiếu. Bác xem kết luận trên màn hình.",
    "bd_chua_kiem_tra": "Chưa kiểm tra được trạng thái gửi. Bác giữ mã và bấm Tra phiếu khi có mạng.",
    "bd_chua_du_phieu": "Chưa có đủ phiếu đã duyệt để hiện số liệu ở khu vực này. Bác vẫn cần theo dõi cây.",
    "bd_tu_choi": "Phiếu đã bị từ chối hoặc rút. Bác giữ mã nếu cần trao đổi với cán bộ.",
    "thuoc_serenade_sc": "Serenade SC",
    "thuoc_tricodhct_phytoph": "TricôĐHCT-Phytoph",
    "thuoc_tricodhct_lua_von": "TricôĐHCT-Lúa von",
    "thuoc_enasin_32wp": "Enasin 32WP",
    "thuoc_tp_than_toc": "TP-Thần tốc",
    "thuoc_kasumin_2sl": "Kasumin 2SL",
    "thuoc_miksabe_100wp": "Miksabe 100WP",
    "thuoc_anti_xo_200wp": "Anti-xo 200WP",
    "thuoc_aliette_800wg": "Aliette 800WG",
    "thuoc_orande_280sc": "Orande 280SC",
    "thuoc_sprayphos_620sl": "Sprayphos 620SL",
    "thuoc_beam_75wp": "Beam 75WP",
    "thuoc_filia_525se": "Filia 525SE",
    "thuoc_validacin_5sl": "Validacin 5SL",
    "thuoc_tilt_super_300ec": "Tilt Super 300EC",
    "thuoc_quilt_200se": "Quilt 200SE",
    "thuoc_virtako_40wg": "Virtako 40WG",
    "thuoc_prevathon_200sc": "Prevathon 200SC",
    "thuoc_prevathon_35wg": "Prevathon 35WG",
    "thuoc_radiant_60sc": "Radiant 60SC",
    "thuoc_sago_super_3gr": "Sago-Super 3GR",
    "thuoc_amistar_top_325sc": "Amistar Top 325SC"
    };
  // Cách đọc tên thuốc: học sinh đọc theo khi thu âm; máy chưa có ghi âm thì điện thoại đọc theo
  const PHAT_AM = {
    "thuoc_serenade_sc": "Xê rê nết, ét xê",
    "thuoc_tricodhct_phytoph": "Tri cô, Đê Hát Xê Tê, Phi tốp",
    "thuoc_tricodhct_lua_von": "Tri cô, Đê Hát Xê Tê, Lúa von",
    "thuoc_enasin_32wp": "E na xin, 32, vê pê",
    "thuoc_tp_than_toc": "Tê Pê, Thần tốc",
    "thuoc_kasumin_2sl": "Ca su min, 2, ét eo",
    "thuoc_miksabe_100wp": "Mích xa be, 100, vê pê",
    "thuoc_anti_xo_200wp": "An ti xô, 200, vê pê",
    "thuoc_aliette_800wg": "A li ét, 800, vê gê",
    "thuoc_orande_280sc": "Ô ran đê, 280, ét xê",
    "thuoc_sprayphos_620sl": "Xờ prây phốt, 620, ét eo",
    "thuoc_beam_75wp": "Bim, 75, vê pê",
    "thuoc_filia_525se": "Phi li a, 525, ét e",
    "thuoc_validacin_5sl": "Va li đa xin, 5, ét eo",
    "thuoc_tilt_super_300ec": "Tin Xu pơ, 300, e xê",
    "thuoc_quilt_200se": "Quyn, 200, ét e",
    "thuoc_virtako_40wg": "Vi ta cô, 40, vê gê",
    "thuoc_prevathon_200sc": "Pờ rê va thôn, 200, ét xê",
    "thuoc_prevathon_35wg": "Pờ rê va thôn, 35, vê gê",
    "thuoc_radiant_60sc": "Ra đi ăng, 60, ét xê",
    "thuoc_sago_super_3gr": "Xa gô Xu pơ, 3, gê e",
    "thuoc_amistar_top_325sc": "A mi xta Tóp, 325, ét xê"
  };
  const laThuoc = (ma) => ma.startsWith('thuoc_');
  const maThuoc = (ten) => 'thuoc_' + ten.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd')
    .toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  function chuoiMuong(lan, e) {
    if (lan.khongKhop) return ['anh_khong_khop'];
    if (lan.tinCay < 0.4) return ['chua_nhan_ra'];
    if (canKiemTra(lan)) return ['chung_mo_dau', lan.muc==='TB'&&!lan.loiAnh?.length?'muc_tb':'muc_thap','chung_hoi_can_bo'];
    if (!daThamDinh()) {   // chờ thẩm định: đọc tên bệnh và việc bậc 1 (không có thuốc), rồi nhắc hỏi cán bộ
      const ds = ['chung_mo_dau', lan.nhan + '_ten'];
      if (e.loai !== 'khoe' && (e.bac1_canh_tac || []).length) ds.push('chung_viec_lam', lan.nhan + '_b1_1', lan.nhan + '_b1_2');
      return [...ds, 'chung_hoi_can_bo'];
    }
    const ds = ['chung_mo_dau', lan.nhan + '_ten', { CAO: 'muc_cao', TB: 'muc_tb', THAP: 'muc_thap' }[lan.muc]];
    if (e.loai === 'khoe') { if (lan.muc !== 'THAP') ds.push('chung_khoe'); return ds; }
    if (e.canh_bao) ds.push('canh_bao_vang_la'); else if (e.de_nham) ds.push('chung_de_nham');
    ds.push('chung_viec_lam', lan.nhan + '_b1_1', lan.nhan + '_b1_2');
    const sinhHoc = (e.bac2_sinh_hoc && e.bac2_sinh_hoc.ma_doc) || [];
    // ưu tiên sinh học: có thuốc sinh học thì không đọc tên thuốc hóa học
    const hoaHoc = lan.muc !== 'THAP' && !sinhHoc.length ? (e.bac3_thuoc || []).filter((t) => !t.cho_chi_cuc).map((t) => maThuoc(t.ten)) : [];
    if (sinhHoc.length) ds.push('chung_thuoc_sinh_hoc', ...sinhHoc, 'chung_sinh_hoc_truoc');
    if (hoaHoc.length) ds.push('chung_chua_sinh_hoc', 'chung_thuoc_hoa_hoc', ...hoaHoc, 'chung_lieu', 'chung_cach_ly');
    if (!sinhHoc.length && !(e.bac3_thuoc || []).length && !e.phan_bon) ds.push('chung_chua_co_thuoc');
    if (sinhHoc.length || hoaHoc.length) ds.push('chung_thoi_tiet', 'chung_bao_ho');
    if (sinhHoc.length || (e.bac3_thuoc || []).length) ds.push('chung_hoi_can_bo', 'chung_tre_em');
    return ds;
  }
  const giongVi = () => ('speechSynthesis' in window) && speechSynthesis.getVoices().find((v) => /^vi/i.test(v.lang));
  const chuMay = (ma) => (laThuoc(ma) ? (PHAT_AM[ma] || CAU_DOC[ma]) + '.' : CAU_DOC[ma]);
  function docBangMay(ds, khiXong) {
    if (!('speechSynthesis' in window)) { thongBao('Điện thoại này chưa hỗ trợ đọc to.'); if (khiXong) khiXong(); return; }
    dungDoc();
    // tên thuốc đọc thành từng câu ngắn để có chỗ ngắt
    const u = new SpeechSynthesisUtterance(ds.map(chuMay).filter(Boolean).join(' '));
    u.lang = 'vi-VN'; u.rate = 0.92;
    const giong = giongVi();
    if (giong) u.voice = giong; else thongBao('Nếu không nghe thấy, vào Cài đặt điện thoại để tải giọng đọc tiếng Việt.');
    if (khiXong) u.onend = u.onerror = khiXong;
    speechSynthesis.speak(u);
  }
  function dungDoc() {
    if (dangPhat) { dangPhat.dung(); dangPhat = null; }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  }
  /* Phát lần lượt các câu. Câu có ghi âm thì phát ghi âm (giọng Quyên, cô Tiến), để bà con không cần cài giọng đọc.
     Tiếng Mường thiếu câu nào thì phát câu tiếng Việt đã ghi âm; thiếu cả hai thì điện thoại tự đọc (nếu đọc được).
     khiXong() được gọi khi đọc hết hoặc khi bấm dừng. */
  function phatGhiAm(ds, ngu, khiXong) {
    dungDoc();
    const coMay = 'speechSynthesis' in window;
    let thieuMuong = 0, docMay = 0;
    const viec = ds.map((ma) => {
      const rieng = amThanh[ngu] && amThanh[ngu][ma];
      const tep = rieng || (amThanh.vi && amThanh.vi[ma]);
      if (ngu === 'muong' && !rieng) thieuMuong++;
      if (tep) return { tep, ma };
      if (coMay && CAU_DOC[ma]) { docMay++; return { noi: chuMay(ma) }; }
      return null;
    }).filter(Boolean);
    const ket = () => { if (khiXong) { const f = khiXong; khiXong = null; f(); } };
    if (!viec.length) { document.querySelectorAll('.man.hien .bx-audio-note').forEach(n=>{n.textContent='Chưa có bản thu phù hợp và máy chưa có giọng đọc. Bác xem nội dung bằng chữ.';});thongBao('Điện thoại này chưa đọc to được. Bà con xem chữ trên màn hình.'); ket(); return false; }
    const note = msg => document.querySelectorAll('.man.hien .bx-audio-note').forEach(n=>{n.textContent=msg;});
    note('');
    if (thieuMuong) note(`Có ${thieuMuong} câu chưa có bản thu tiếng Mường. Ứng dụng sẽ thử đọc các câu đó bằng tiếng Việt.${viec.length<ds.length?' Một số câu chỉ hiện bằng chữ.':''}`);
    else if (docMay && !giongVi()) thongBao('Một vài câu chưa có ghi âm. Nếu không nghe thấy, vào Cài đặt điện thoại để tải giọng đọc tiếng Việt.');
    if (viec.some((v) => v.noi)) {
      // iPhone chỉ cho đọc bằng máy nếu lần đầu được gọi ngay khi bấm nút
      const mo = new SpeechSynthesisUtterance(' '); mo.volume = 0; speechSynthesis.speak(mo);
    }
    let i=0, dung=false, cho=null, a=null;
    const phien = {dung:()=>{dung=true;clearTimeout(cho);if(a){a.onerror=a.onended=null;a.pause();}ket();}};
    dangPhat=phien;
    const tiep=()=>{
      clearTimeout(cho);
      if(dung||dangPhat!==phien) return;
      if(i>=viec.length){dangPhat=null;ket();return;}
      const v=viec[i++];
      let ended=false;
      const next=()=>{if(ended||dung||dangPhat!==phien)return;ended=true;clearTimeout(cho);tiep();};
      const speech=txt=>{
        if(!txt||!coMay){note('Thiếu bản ghi âm. Bác xem nội dung trên màn hình.');next();return;}
        const u=new SpeechSynthesisUtterance(txt);
        u.lang='vi-VN';u.rate=0.9;
        const g=giongVi();if(g)u.voice=g;
        u.onend=next;u.onerror=()=>{if(!ended&&!dung)note('Máy chưa đọc được câu này. Bác xem phần chữ.');next();};
        cho=setTimeout(next,Math.max(6000,txt.length*120));speechSynthesis.speak(u);
      };
      const play=path=>{
        const audio=a=new Audio();
        let handled=false;
        const fail=()=>{
          if(handled||ended||dung||dangPhat!==phien)return;
          handled=true;clearTimeout(cho);audio.onerror=audio.onended=null;audio.pause();
          const vi=amThanh.vi?.[v.ma];
          note('Có câu chưa phát được bản thu. Ứng dụng thử đọc tiếng Việt hoặc hiện chữ.');
          if(vi&&vi!==path)play(vi);else speech(chuMay(v.ma));
        };
        audio.onerror=fail;audio.onended=next;cho=setTimeout(fail,45000);
        audio.src=path;audio.play()?.catch(fail);
      };
      if(v.tep)play(v.tep);else speech(v.noi);
    };
    tiep();
    return true;
  }
  /* Dùng chung cho kết quả khám, "Nghe việc hôm nay", tra thuốc */
  function docDanhSach(ds, khiXong) {
    try { document.dispatchEvent(new CustomEvent('banxanh:doc', { detail: { ngu: giongDangChon() } })); } catch (_) {}
    if (!amThanh.vi && !amThanh.muong) { docBangMay(ds, khiXong); return; }
    phatGhiAm(ds, giongDangChon(), khiXong);
  }

  // ================== ĐỌC TO ==================
  function docTo(lan, e) {
    docDanhSach(chuoiMuong(lan, e));
  }

  // ================== BÁO CÁO PDF ==================
  function taiBaoCao(lan, e) {
    if (!window.html2pdf) { thongBao('Đang chuẩn bị công cụ tạo báo cáo, thử lại sau vài giây.'); return; }
    const muc = { CAO: 'cao', TB: 'trung bình', THAP: 'thấp' }[lan.muc];
    const el = document.createElement('div');
    el.style.cssText = 'width:180mm;padding:8mm;font-family:"Be Vietnam Pro",sans-serif;color:#1C2A1F;background:#fff;font-size:12pt;line-height:1.5';
    el.innerHTML = `
      <div style="display:flex;align-items:center;gap:10px;border-bottom:3px solid #8DBF3F;padding-bottom:6px;margin-bottom:10px">
        <img src="img/icon-192.png" style="width:40px;height:40px;border-radius:8px"><div><b style="font-size:16pt">Báo cáo khám cây – Bản Xanh AI</b><br><span style="font-size:10pt">Khám lúc ${esc(gioKham(lan.t))}</span></div></div>
      <img src="${lan.anh}" style="max-height:80mm;max-width:100%;border-radius:6px;margin-bottom:8px">
      <p><b>Gợi ý từ ảnh</b> · ${lan.khongKhop||lan.tinCay<0.4?'Chưa đủ thông tin để nhận diện':esc(e.ten)}</p>
      <p><b>Điểm mô hình</b> · ${Math.floor(lan.tinCay*100)}% (mức ${muc}). Chưa phải kết luận chuyên môn.</p>
      ${canKiemTra(lan)?'<p><b>Cần chụp bổ sung hoặc nhờ cán bộ đối chiếu.</b></p>':''}
      ${lan.loiAnh?.length?`<p>${lan.loiAnh.map(esc).join(' ')}</p>`:''}
      ${!canKiemTra(lan)&&lan.top3?.length?`<p><b>Các khả năng từ mô hình</b></p><ol style="padding-left:20px">${lan.top3.map(k=>`<li>${esc(tenLop(k.nhan))} – ${phanTram(k.p)}</li>`).join('')}</ol>`:''}
      <p>Phiếu này dùng để trao đổi với cán bộ. Chưa có xác nhận về việc sử dụng thuốc hay ngày thu hoạch.</p>
      <p style="margin-top:10px;font-size:10pt;color:#4A5D4D">Kết quả do AI đưa ra để tham khảo. Đọc kỹ nhãn thuốc và hỏi cán bộ BVTV, khuyến nông xã trước khi dùng thuốc.</p>`;
    document.body.appendChild(el);
    html2pdf().set({ margin: 8, filename: `BanXanhAI_bao_cao_${lan.id}.pdf`, image: { type: 'jpeg', quality: 0.95 }, html2canvas: { scale: 2 }, jsPDF: { unit: 'mm', format: 'a4' } })
      .from(el).save().then(() => el.remove(), () => {el.remove();thongBao('Chưa tạo được PDF. Bác thử lại hoặc chụp màn hình.');});
  }

  // ================== LỊCH SỬ ==================
  function veLichSu() {
    const ls = docLuu(KHOA_LICH_SU, []).slice().reverse();
    const vung = $('lichSu');
    if (!$('ketQua').innerHTML) $('ketQua').innerHTML = `<div class="chao">
        <div class="canh-ban canh-anh"><img src="img/canh-ban.jpg" onerror="this.parentElement.hidden=true" alt="Bản làng vùng cao với nhà sàn, ruộng bậc thang và cây trồng được AI nhận diện"></div>
        <div class="chao-noi-dung">
        <h2>Chào mừng đến với Bản Xanh AI</h2>
        <p>Chụp ảnh để đối chiếu với <b>14 trạng thái</b> trên <b>lúa, ngô, mía, cam và chanh</b>. AI gợi ý dấu hiệu để bà con kiểm tra thêm.</p>
        <ol class="ba-buoc">
          <li><b>1</b><div><strong>Chọn loại cây</strong><small>Lúa, ngô, mía hoặc cam, chanh</small></div></li>
          <li><b>2</b><div><strong>Chụp đúng bộ phận</strong><small>Chụp gần, rõ vết bệnh, đủ sáng</small></div></li>
          <li><b>3</b><div><strong>Kiểm tra kết quả</strong><small>Nghe gợi ý, nhờ cán bộ xem nếu chưa rõ</small></div></li>
        </ol>
        <p class="rieng-tu">Ảnh được phân tích trên máy. Chỉ chia sẻ khi bác chủ động chọn.</p>
        <button class="bd-line bd-home" data-bx-map type="button">Xem bản đồ sức khỏe cây trồng →</button>
        </div>
      </div>`;
    if (!ls.length) { vung.innerHTML = ''; return; }
    vung.innerHTML = `<div class="ls-dau"><h3>Các lần khám trước</h3><button type="button" class="xoa-ls" data-xoals>🗑️ Xóa lịch sử</button></div><ol>${ls.map((l) => `<li><button type="button" data-id="${l.id}">
      <img src="${l.anh}" alt=""><span><span class="ls-ten">${(l.khongKhop || l.tinCay < 0.4) ? 'Chưa nhận ra' : esc(tenLop(l.nhan))}</span><br><span class="ls-gio">${esc(gioKham(l.t))}</span></span>
      <span class="ls-pt">${Math.floor(l.tinCay * 100)}%</span></button></li>`).join('')}</ol>`;
  }
  /* Máy tính: khi trang chủ đang hiện, giới hạn chiều cao danh sách lịch sử cho vừa màn hình,
     để cột phải (ảnh chào mừng) không bị kéo dài theo. */
  function canLichSu() {
    const ol = document.querySelector('#lichSu ol'); if (!ol) return;
    ol.style.maxHeight = ''; ol.style.overflowY = '';
    if (window.innerWidth < 1024 || !$('ketQua').querySelector('.chao')) return;
    const tren = ol.getBoundingClientRect().top + window.scrollY;
    const conLai = window.innerHeight - tren - 70;
    if (conLai < 200) return;   // màn hình thấp: để danh sách nằm tự nhiên, trang cuộn xuống xem
    ol.style.maxHeight = conLai + 'px';
    ol.style.overflowY = 'auto';
  }
  window.addEventListener('resize', canLichSu);
  new MutationObserver(canLichSu).observe($('ketQua'), { childList: true });
  new MutationObserver(canLichSu).observe($('lichSu'), { childList: true });
  $('lichSu').addEventListener('click', (ev) => {
    if (ev.target.closest('[data-xoals]')) {
      if (confirm('Xóa toàn bộ các lần khám trước trên điện thoại này?')) {
        try { localStorage.removeItem(KHOA_LICH_SU); Object.keys(localStorage).filter(k=>k.startsWith('bx_consent_')).forEach(k=>localStorage.removeItem(k)); } catch (e) { /* bỏ qua */ }
        $('ketQua').innerHTML = ''; veLichSu();
        document.querySelector('input[name=cay][value=tatca]').checked = true;      // về trạng thái ban đầu
        document.querySelectorAll('#goiY li').forEach((li) => li.classList.remove('dang-chon'));
        moMan('man-kham'); window.scrollTo({ top: 0, behavior: 'smooth' });
        thongBao('Đã xóa lịch sử khám.');
      }
      return;
    }
    const b = ev.target.closest('[data-id]'); if (!b) return;
    const l = docLuu(KHOA_LICH_SU, []).find((x) => String(x.id) === b.dataset.id);
    if (l) { veKetQua(l, true); $('ketQua').scrollIntoView({ behavior: 'smooth' }); }
  });

  // ================== GÓI PLUS / TỔ CHỨC ==================
  // Điền số điện thoại (có Zalo) của nhóm để nhận đăng ký. Để trống thì chỉ hiện hướng dẫn liên hệ trực tiếp.
  const SDT_DANG_KY = String(window.BXConfig?.lienHe||'').replace(/[^0-9]/g,'');
  const GIA = window.BXConfig?.gia || {plus:99000,tochuc:1500000,tuvan:100000,taphuan:2000000};
  const giaTuVanHienTai=()=>{ const g=goiHienTai(); return g&&g.goi!=='demo'?GIA.tuvan*0.8:GIA.tuvan; };
  const KHOA_GOI = 'banxanh_goi_v1';
  const TEN_GOI = { plus: 'Nhà vườn Plus', tochuc: 'Tổ chức', demo: 'Dùng thử (trình diễn)' };
  // Mã kích hoạt dạng BX-P-ABCDE-XY (Plus) hoặc BX-T-ABCDE-XY (Tổ chức); XY là chữ số kiểm tra.
  // Đây là cơ chế đơn giản cho giai đoạn thí điểm (không có máy chủ), chưa chống được người rành kỹ thuật.
  const BI_MAT = 'BanXanhAI-LacLuong-2026';
  function soKiemTra(loai, than) {
    let h = 5381; const chuoi = `${BI_MAT}|${loai}|${than}`;
    for (let i = 0; i < chuoi.length; i++) h = ((h * 33) ^ chuoi.charCodeAt(i)) >>> 0;
    const bang = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    return bang[h % 32] + bang[(h >>> 5) % 32];
  }
  function kiemTraMa(ma) {
    const m = String(ma).toUpperCase().replace(/\s+/g, '').match(/^BX-([PT])-([A-Z0-9]{5})-([A-Z0-9]{2})$/);
    if (String(ma).toUpperCase().trim() === 'BX-DEMO') return { goi: 'demo', ngay: 3 };
    if (!m || soKiemTra(m[1], m[2]) !== m[3]) return null;
    return { goi: m[1] === 'P' ? 'plus' : 'tochuc', ngay: 365 };
  }
  function goiHienTai() {
    const g = docLuu(KHOA_GOI, null);
    return g && g.hetHan > Date.now() ? g : null;
  }
  const ngayVN = (t) => new Date(t).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });

  // ================== SỔ VƯỜN ==================
  const TEN_CACH = { canh_tac: 'Không dùng thuốc', sinh_hoc: 'Thuốc sinh học', hoa_hoc: 'Thuốc hóa học' };
  function napDanhSachThuoc() {
    const ten = new Set();
    Object.values(kho).forEach((e) => (e.bac3_thuoc || []).forEach((t) => ten.add(t.ten)));
    $('dsThuoc').innerHTML = [...ten].sort().map((t) => `<option value="${esc(t)}">`).join('');
  }
  function veSo() {
    const goi = goiHienTai();
    $('soKhoa').hidden = !!goi; $('soNoiDung').hidden = !goi;
    veDichVu();
    if (!goi) { veKhoa(); return; }
    $('soGoi').innerHTML = `⭐ Gói ${esc(TEN_GOI[goi.goi])}, hiệu lực đến ${esc(ngayVN(goi.hetHan))}`;
    const so = docLuu(KHOA_SO, []), dem = docLuu(KHOA_DEM, { kham: 0, khoe: 0 });
    const khongHoaHoc = so.filter((x) => x.cach !== 'hoa_hoc').length;
    const tien = so.reduce((t, x) => t + (+x.tien || 0), 0);
    const binh = so.reduce((t, x) => t + (+x.binh || 0), 0);
    $('soLieu').innerHTML = `
      <div class="noi-bat"><b>${khongHoaHoc}</b><span>lần xử lý đã ghi không dùng thuốc hóa học</span></div>
      <div><b>${dem.kham}</b><span>lần khám cây</span></div>
      <div><b>${so.length}</b><span>lần xử lý đã ghi</span></div>
      <div><b>${soVN(binh)}</b><span>bình thuốc đã phun</span></div>
      <div><b>${tienVN(tien)}</b><span>tiền thuốc đã chi</span></div>`;
    $('dsSo').innerHTML = so.length ? so.slice().reverse().map((x) => `
      <div class="dong-so"><div class="ds-dau"><span>${esc(x.ngay.split('-').reverse().join('/'))}, ${esc(x.cay)}${x.vanDe ? ': ' + esc(x.vanDe) : ''}</span>
        <span class="ds-loai ds-${x.cach}">${TEN_CACH[x.cach]}</span></div>${window.BanXanhTienIch && window.BanXanhTienIch.ghiSo ? window.BanXanhTienIch.ghiSo(x) : ''}
        <p>${[x.thuoc && 'Thuốc: ' + esc(x.thuoc), x.binh && esc(soVN(+x.binh)) + ' bình', x.dienTich && esc(soVN(+x.dienTich)) + ' sào', x.tien && tienVN(+x.tien), x.ghiChu && esc(x.ghiChu)].filter(Boolean).join('; ')}</p>
        <button type="button" class="xoa" data-xoa="${x.id}">Xóa dòng này</button></div>`).join('')
      : '<div class="trong">Sổ còn trống. Sau mỗi lần xử lý cây, ghi lại ở mẫu phía trên.</div>';
  }

  function veKhoa() {
    $('soKhoa').innerHTML = `
      <div class="khoa-dau">
        <div class="khoa-icon" aria-hidden="true">🔒</div>
        <h1 class="tieu-de-man" id="td-so">Sổ vườn và dịch vụ cho hợp tác xã</h1>
        <p class="phu">Khám cây và nghe đọc kết quả luôn miễn phí. Các mức phí dưới đây là giá dự kiến trong giai đoạn thí điểm. Ứng dụng không nhận thanh toán.</p>
      </div>
      <div class="bang-goi">
        <article class="goi goi-mien-phi">
          <h3>Cơ bản</h3><p class="gia">Miễn phí</p>
          <ul><li>Khám cây không giới hạn</li><li>Điểm AI và cảnh báo ảnh chưa rõ</li><li>Bản đồ cộng đồng theo khu vực</li><li>Đọc to kết quả, lưu báo cáo PDF</li><li>Lịch mùa vụ, nhắc việc, thời tiết, bản tin</li></ul>
          <p class="dang-dung">Bà con đang dùng</p>
        </article>
        <article class="goi goi-plus">
          <span class="nhan-goi">Cho hộ gia đình</span>
          <h3>Nhà vườn Plus</h3><p class="gia">${tienVN(GIA.plus)}<small>/năm</small></p><p class="gia-nho">khoảng ${tienVN(GIA.plus/12)} mỗi tháng</p>
          <ul><li>Sổ vườn điện tử: ghi mỗi lần phun, tiền thuốc</li><li>Thống kê số lần đã ghi không dùng thuốc hóa học</li><li>Tổng kết tiền thuốc, số bình phun cuối mỗi vụ</li><li>Giảm 20% phí tư vấn chuyên gia</li></ul>
          <button type="button" class="nut chinh" data-dk="plus">Đăng ký gói Plus</button>
        </article>
        <article class="goi goi-tochuc">
          <span class="nhan-goi">Cho HTX, đại lý, trang trại</span>
          <h3>Tổ chức</h3><p class="gia">${tienVN(GIA.tochuc)}<small>/năm</small></p>
          <ul><li>Hỗ trợ tổng hợp phiếu của các hộ tham gia</li><li>Thống kê theo khu vực, tuần và loại cây</li><li>Hỗ trợ cán bộ duyệt phiếu và lập báo cáo định kỳ</li></ul>
          <button type="button" class="nut" data-dk="tochuc">Đăng ký gói Tổ chức</button>
        </article>
      </div>
      <div class="kich-hoat">
        <h3>Đã có mã kích hoạt?</h3>
        <div class="o-nhap"><input type="text" id="maKichHoat" placeholder="Ví dụ: BX-P-AB2CD-XY" autocomplete="off" autocapitalize="characters"><button type="button" class="nut chinh" id="nutKichHoat">Kích hoạt</button></div>
        <p class="ghi" id="loiMa" role="alert"></p>
      </div>
      `;
  }

  const DICH_VU = {
    plus: { ten: 'Gói Nhà vườn Plus', gia: tienVN(GIA.plus)+'/năm' },
    tochuc: { ten: 'Gói Tổ chức', gia: tienVN(GIA.tochuc)+'/năm' },
    tuvan: { ten: 'Tư vấn chuyên gia', gia: tienVN(GIA.tuvan)+'/ca' },
    taphuan: { ten: 'Tập huấn STEM – AI', gia: tienVN(GIA.taphuan)+'/buổi' }
  };
  function veDichVu() {
    const coSdt = !!SDT_DANG_KY;
    DICH_VU.tuvan.gia=tienVN(giaTuVanHienTai())+'/ca';
    const giaTuVan=`<p class="gia">${tienVN(giaTuVanHienTai())}<small>/ca</small></p><p class="gia-nho">Gói Plus giảm 20%, còn ${tienVN(GIA.tuvan*0.8)} mỗi ca</p>`;
    $('dichVu').innerHTML = `
      <h2 class="td-dich-vu">Dịch vụ dự kiến</h2>
      <div class="bang-goi hai-cot">
        <article class="goi">
          <h3>Tư vấn chuyên gia</h3>${giaTuVan}
          <ul><li>Gửi báo cáo khám cây (PDF) cho cán bộ kỹ thuật qua Zalo</li><li>Cán bộ xem ảnh, trả lời và hướng dẫn xử lý trực tiếp</li><li>Dành cho khi AI chưa chắc chắn, hoặc bệnh nặng, lan rộng</li></ul>
          <button type="button" class="nut" data-dk="tuvan">Đăng ký tư vấn</button>
        </article>
        <article class="goi">
          <h3>Tập huấn STEM – AI</h3><p class="gia">${tienVN(GIA.taphuan)}<small>/buổi</small></p><p class="gia-nho">cho trường học, xã, hội đoàn thể</p>
          <ul><li>“AI cho nhà nông”: hướng dẫn bà con chụp ảnh, đọc kết quả, nhận biết khi nào cần hỏi cán bộ</li><li>“Em làm kỹ sư AI”: học sinh trải nghiệm huấn luyện mô hình nhận diện</li></ul>
          <button type="button" class="nut" data-dk="taphuan">Đăng ký tập huấn</button>
        </article>
      </div>
      <form class="form-dk" id="formDk" hidden>
        <h3 id="tdDk">Đăng ký</h3>
        <p class="ghi">Đây là phiếu bày tỏ nhu cầu dùng thử. Chỉ chuyển thông tin cho người phụ trách khi bác chủ động chia sẻ. Không thanh toán qua học sinh.</p>
        <div><label for="dkTen">Họ và tên</label><input type="text" id="dkTen" required autocomplete="name"></div>
        <div><label for="dkSdt">Số điện thoại</label><input type="tel" id="dkSdt" required inputmode="tel" autocomplete="tel"></div>
        <div class="rong"><label for="dkThon">Thôn, xóm</label><input type="text" id="dkThon" placeholder="Ví dụ: ${esc((window.BXConfig?.xa?.viDuThon)||'Xóm …, xã …')}"></div>
        <div class="rong"><label for="dkGoi">Đăng ký</label><select id="dkGoi">${Object.entries(DICH_VU).map(([k, v]) => `<option value="${k}">${esc(v.ten)}, ${esc(v.gia)}</option>`).join('')}</select></div>
        <div class="rong" id="dkGhiChuO"><label for="dkGhiChu">Ghi chú</label><input type="text" id="dkGhiChu" placeholder="Ví dụ: cây gì, bị bệnh gì; hoặc ngày muốn tập huấn"></div>
        ${coSdt ? `<button type="submit" class="nut chinh" data-gui="zalo">Gửi đăng ký qua Zalo</button>
        <button type="submit" class="nut" data-gui="sms">Gửi bằng tin nhắn</button>
        <a class="nut" href="tel:${esc(SDT_DANG_KY)}">Gọi điện cho nhóm: ${esc(SDT_DANG_KY)}</a>`
        : `<p class="bao vang rong"><strong>Liên hệ trực tiếp</strong>Chuyển phiếu cho người phụ trách Bản Xanh AI tại ${esc((window.BXConfig?.xa?.donViLienHe)||'đơn vị phụ trách của xã')}. Chưa có số đăng ký trực tuyến.</p><button type="submit" class="nut" data-gui="copy">Chép phiếu để gửi riêng</button><textarea id="dkCopy" class="rong" aria-label="Nội dung cần chép" readonly rows="6" hidden></textarea>`}
      </form>`;
  }
  function noiDungDangKy() {
    const d = DICH_VU[$('dkGoi').value], gc = $('dkGhiChu').value.trim();
    return `Đăng ký Bản Xanh AI\nDịch vụ: ${d.ten} (${d.gia})\nHọ tên: ${$('dkTen').value.trim()}\nSĐT: ${$('dkSdt').value.trim()}\nThôn: ${$('dkThon').value.trim()}${gc ? '\nGhi chú: ' + gc : ''}`;
  }
  function moDangKy(loai) {
    const f = $('formDk'); f.hidden = false; $('dkGoi').value = loai;
    $('tdDk').textContent = 'Đăng ký ' + DICH_VU[loai].ten.charAt(0).toLowerCase() + DICH_VU[loai].ten.slice(1);
    f.scrollIntoView({ behavior: 'smooth', block: 'start' }); setTimeout(() => $('dkTen').focus({ preventScroll: true }), 400);
  }
  $('man-so').addEventListener('change', (ev) => { if (ev.target.id === 'dkGoi') $('tdDk').textContent = 'Đăng ký ' + DICH_VU[ev.target.value].ten.charAt(0).toLowerCase() + DICH_VU[ev.target.value].ten.slice(1); });
  $('man-so').addEventListener('click', (ev) => {
    const dk = ev.target.closest('[data-dk]');
    if (dk) moDangKy(dk.dataset.dk);
    if (ev.target.closest('#nutKichHoat')) {
      const ma = $('maKichHoat').value, kq = kiemTraMa(ma);
      if (!kq) { $('loiMa').textContent = 'Mã chưa đúng. Kiểm tra lại từng chữ, hoặc liên hệ nhóm Bản Xanh AI.'; return; }
      const saved=ghiLuu(KHOA_GOI, { goi: kq.goi, ma: String(ma).toUpperCase().trim(), kichHoat: Date.now(), hetHan: Date.now() + kq.ngay * 86400000 });
      if(!saved){$('loiMa').textContent='Máy không lưu được mã. Kiểm tra dung lượng và quyền lưu dữ liệu.';return;}
      thongBao(`Đã kích hoạt gói ${TEN_GOI[kq.goi]}.`); veSo(); capNhatNhanNav();
    }
  });
  $('man-so').addEventListener('submit', (ev) => {
    if (ev.target.id !== 'formDk') return;
    ev.preventDefault();
    const cach = ev.submitter && ev.submitter.dataset.gui, nd = noiDungDangKy(), sdt = SDT_DANG_KY.replace(/\D/g, '');
    if (!sdt || cach === 'copy') {
      (navigator.clipboard ? navigator.clipboard.writeText(nd) : Promise.reject()).then(
        ()=>thongBao('Đã chép phiếu. Bác có thể gửi riêng cho người phụ trách.'),
        ()=>{const o=$('dkCopy');if(o){o.hidden=false;o.value=nd;o.select();}thongBao('Bác chọn và sao chép nội dung phiếu.');});
    } else if (cach === 'zalo') {
      (navigator.clipboard ? navigator.clipboard.writeText(nd) : Promise.reject()).then(
        () => thongBao('Đã chép nội dung đăng ký. Mở Zalo, dán vào tin nhắn rồi gửi.'), () => {});
      window.open(`https://zalo.me/${sdt}`, '_blank', 'noopener');
    } else if (cach === 'sms') {
      location.href = `sms:${sdt}?body=${encodeURIComponent(nd)}`;
    }
  });
  function capNhatNhanNav() {
    const nut = document.querySelector('nav.duoi button[data-man=man-so]');
    let n = nut.querySelector('.nhan-plus');
    if (!n) { n = document.createElement('span'); n.className = 'nhan-plus'; nut.appendChild(n); }
    n.textContent = goiHienTai() ? '⭐' : 'Plus';
  }
  function moSoTuKetQua(lan, e) {
    moMan('man-so');
    if (!goiHienTai()) return;
    $('soNgay').value = homNay();
    const cay = CAY_CUA_LOP(lan.nhan);
    $('soCay').value = cay === 'cammuoi' ? (lan.nhan.includes('cam') ? 'Cam' : 'Chanh') : TEN_CAY[cay];
    $('soVanDe').value = canKiemTra(lan)?'Cần kiểm tra thêm':(e.ten || '');
    $('soCach').value = 'canh_tac';
    $('formSo').scrollIntoView({ behavior: 'smooth' });
    $('soBinh').focus({ preventScroll: true });
  }
  $('formSo').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const so = docLuu(KHOA_SO, []);
    if(!goiHienTai()){veSo();return;}
    so.push({ id: Date.now(), ngay: $('soNgay').value || homNay(), cay: $('soCay').value, vanDe: $('soVanDe').value.trim(),
      cach: $('soCach').value, thuoc: $('soThuoc').value.trim(), binh: $('soBinh').value, dienTich: $('soDienTich').value,
      tien: $('soTien').value, ghiChu: $('soGhiChu').value.trim() });
    if (!ghiLuu(KHOA_SO, so)) { thongBao('Bộ nhớ điện thoại đầy, chưa lưu được.'); return; }
    document.dispatchEvent(new CustomEvent('banxanh:sovuon', { detail: so[so.length - 1] }));   // tien_ich.js: tính ngày cách ly
    ['soVanDe', 'soThuoc', 'soBinh', 'soDienTich', 'soTien', 'soGhiChu'].forEach((id) => { $(id).value = ''; });
    thongBao('Đã lưu vào sổ.'); veSo();
  });
  $('dsSo').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-xoa]'); if (!b) return;
    ghiLuu(KHOA_SO, docLuu(KHOA_SO, []).filter((x) => String(x.id) !== b.dataset.xoa)); veSo();
  });
  $('taiSo').addEventListener('click', () => {
    const so = docLuu(KHOA_SO, []);
    if (!so.length) { thongBao('Sổ còn trống.'); return; }
    const cot = ['Ngày', 'Cây', 'Cây bị gì', 'Cách xử lý', 'Tên thuốc', 'Số bình', 'Diện tích (sào)', 'Tiền thuốc (đ)', 'Ghi chú'];
    const q = v => { const a=String(v??''); return '"'+(/^[\s]*[=+@-]/.test(a)?"'":"")+a.replace(/"/g,'""')+'"'; };
    const dong = so.map((x) => [x.ngay, x.cay, x.vanDe, TEN_CACH[x.cach], x.thuoc, x.binh, x.dienTich, x.tien, x.ghiChu].map(q).join(','));
    const blob = new Blob(['﻿' + [cot.map(q).join(','), ...dong].join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `So_vuon_BanXanhAI_${homNay()}.csv`;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  });
  $('xoaSo').addEventListener('click', () => {
    if (confirm('Xóa toàn bộ sổ vườn và số lần khám trên điện thoại này? Không lấy lại được.')) {
      try { localStorage.removeItem(KHOA_SO); localStorage.removeItem(KHOA_DEM); } catch (e) { /* bỏ qua */ }
      veSo(); thongBao('Đã xóa sổ.');
    }
  });

  // ================== GẮN SỰ KIỆN ==================
  ['anhChup', 'anhChon'].forEach((id) => $(id).addEventListener('change', (ev) => chanDoan(ev.target.files[0])));
  // máy tính: kéo thả ảnh vào nút chụp
  const vungTha = $('nutChup');
  ['dragenter', 'dragover'].forEach((t) => vungTha.addEventListener(t, (ev) => { ev.preventDefault(); vungTha.classList.add('dang-keo'); }));
  ['dragleave', 'drop'].forEach((t) => vungTha.addEventListener(t, () => vungTha.classList.remove('dang-keo')));
  vungTha.addEventListener('drop', (ev) => { ev.preventDefault(); const f = ev.dataTransfer && ev.dataTransfer.files[0]; if (f) chanDoan(f); });
  $('chonCay').addEventListener('change', () => {   // tô sáng dòng hướng dẫn của cây đang chọn
    const cay = document.body.classList.contains('de-dung') ? 'tatca' : document.querySelector('input[name=cay]:checked').value;
    document.querySelectorAll('#goiY li').forEach((li) => li.classList.toggle('dang-chon', li.dataset.cay.split(' ').includes(cay)));
  });
  $('soNgay').value = homNay();
  $('soThuoc').addEventListener('change', () => {   // gõ tên thuốc hóa học thì tự chọn đúng cách xử lý
    const ten = $('soThuoc').value.trim().toLowerCase(); if (!ten) return;
    const laHoaHoc = Object.values(kho).some((e) => (e.bac3_thuoc || []).some((t) => t.ten.toLowerCase() === ten));
    if (laHoaHoc) $('soCach').value = 'hoa_hoc'; else if ($('soCach').value === 'canh_tac') $('soCach').value = 'sinh_hoc';
  });

  capNhatNhanNav();
  veLichSu();
  batNutChup(false);
  napTatCa().catch(e => { moHinh=null;batNutChup(false);console.warn('Chưa nạp được AI',e);$('thanhTai').parentElement.hidden=true;trangThai('Chưa tải được AI. Hãy kiểm tra kết nối và thử mở lại. Bản đồ và Mùa vụ vẫn có thể sử dụng.', 'loi'); });

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('sw.js', {updateViaCache:'none'}).catch(() => {});
  }
  window.__banXanh = { moMan, daThamDinh, canKiemTra, daTaiKho:()=>daTaiKho, kho: () => kho, thongBao, docDanhSach, dungDoc, dangDoc: () => !!dangPhat || ('speechSynthesis' in window && speechSynthesis.speaking),
    coMuong: () => !!amThanh.muong, giongDangChon, chonGiong: (g) => ghiLuu(KHOA_GIONG, g), coGhiAm: (ngu, ma) => !!(amThanh[ngu] && amThanh[ngu][ma]), CAY_CUA_LOP, TEN_CAY, tenLop: (l) => tenLop(l), laAnhCay, PHAT_AM, duGhiAm: (ngu, ds) => duGhiAm(ngu, ds), chuoiDoc: (lan, e) => chuoiMuong(lan, e), CAU_DOC, maThuoc, anhThanhSo, kiemTraAnh, duDoan, phanTich, tinhPha, docLieu, san: () => !!moHinh };
})();
