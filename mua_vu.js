/* Bản Xanh AI – Mùa vụ: giúp bà con mở app cả khi cây khỏe.
   1. Mùa này có cây gì (tự theo ngày trên điện thoại)   2. Ruộng, vườn của tôi + việc cần làm
   3. Nhắc vào lịch điện thoại   4. Thời tiết và gợi ý   5. Khám lại sau xử lý
   6. Bản tin nông vụ   7. Gửi cán bộ   8. Tổng kết cuối vụ, ưu đãi đối tác
   Tất cả lưu trên điện thoại (localStorage), không cần máy chủ. Chỉ thời tiết cần mạng. */
(function () {
  'use strict';

  // ================== CẤU HÌNH ==================
  const K_MV = 'banxanh_muavu_v1', K_KL = 'banxanh_khamlai_v1', K_TT = 'banxanh_thoitiet_v1', K_VT = 'banxanh_vitri_v1';
  const K_SO = 'banxanh_so_v1', K_GOI = 'banxanh_goi_v1';
  const CH = window.BXConfig || {}, XA = CH.xa || {};
  const TEN_XA = 'xã ' + (XA.ten || 'Lạc Lương');
  const TEP = Object.assign({ muaVu: 'mua_vu.json', banTin: 'ban_tin.json' }, CH.tep || {});
  // Vị trí mặc định lấy theo xã đang dùng (xa/cac_xa.js)
  const VI_TRI_MD = { lat: (XA.viTri && +XA.viTri.lat) || 20.47, lon: (XA.viTri && +XA.viTri.lon) || 105.62, ten: TEN_XA };
  const TT_HAN = 3 * 3600 * 1000;     // dự báo cũ hơn 3 giờ thì tải lại khi có mạng
  const NGAY_KHAM_LAI = 7;
  const TEN_TT = { 0: ['☀️', 'Nắng'], 1: ['🌤️', 'Ít mây'], 2: ['⛅', 'Có mây'], 3: ['☁️', 'Nhiều mây'], 45: ['🌫️', 'Sương mù'], 48: ['🌫️', 'Sương mù'],
    51: ['🌦️', 'Mưa phùn'], 53: ['🌦️', 'Mưa phùn'], 55: ['🌦️', 'Mưa phùn'], 56: ['🌦️', 'Mưa phùn'], 57: ['🌦️', 'Mưa phùn'],
    61: ['🌧️', 'Mưa nhỏ'], 63: ['🌧️', 'Mưa vừa'], 65: ['🌧️', 'Mưa to'], 66: ['🌧️', 'Mưa'], 67: ['🌧️', 'Mưa'],
    71: ['🌨️', 'Mưa tuyết'], 73: ['🌨️', 'Mưa tuyết'], 75: ['🌨️', 'Mưa tuyết'], 77: ['🌨️', 'Mưa đá nhỏ'],
    80: ['🌦️', 'Mưa rào'], 81: ['🌧️', 'Mưa rào'], 82: ['🌧️', 'Mưa rào to'], 95: ['⛈️', 'Dông'], 96: ['⛈️', 'Dông, mưa đá'], 99: ['⛈️', 'Dông, mưa đá'] };
  const THU = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const THU_NGAN = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

  // ================== TIỆN ÍCH ==================
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const docLuu = (k, md) => { try { return JSON.parse(localStorage.getItem(k)) ?? md; } catch (e) { return md; } };
  const ghiLuu = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const cau = () => window.__banXanh || {};
  function thongBao(chu) {
    const el = $('thongBao'); if (!el) return;
    el.textContent = chu; el.style.display = 'block';
    clearTimeout(thongBao._t); thongBao._t = setTimeout(() => { el.style.display = 'none'; }, 4000);
  }
  const p2 = (n) => String(n).padStart(2, '0');
  const ngay0 = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const tuISO = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
  const raISO = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const cong = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const cach = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
  const ddmm = (d) => `${p2(d.getDate())}/${p2(d.getMonth() + 1)}`;
  const ddmmyy = (d) => `${ddmm(d)}/${d.getFullYear()}`;
  /* Ngày hôm nay. Thêm ?ngay=2027-02-20 vào địa chỉ để xem thử lịch ở một ngày khác (khi trình diễn). */
  function homNay() {
    const q = new URLSearchParams(location.search).get('ngay');
    return q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? tuISO(q) : ngay0(new Date());
  }
  const dm = (s) => s.split('/').map(Number);           // 'dd/mm' -> [dd, mm]
  const giaTri = (d, m) => m * 100 + d;
  function trongKhoang(d, kh) {                        // kh = ['dd/mm','dd/mm'], có thể vắt qua năm mới
    if (!kh) return false;
    const [da, ma] = dm(kh[0]), [db, mb] = dm(kh[1]), v = giaTri(d.getDate(), d.getMonth() + 1);
    const a = giaTri(da, ma), b = giaTri(db, mb);
    return a <= b ? v >= a && v <= b : v >= a || v <= b;
  }
  function moc(d, s, huong) {                            // lần gần nhất của 'dd/mm' trước (huong<0) hoặc sau (huong>0) ngày d
    const [dd, mm] = dm(s);
    let t = new Date(d.getFullYear(), mm - 1, dd);
    if (huong > 0 && t < d) t = new Date(d.getFullYear() + 1, mm - 1, dd);
    if (huong < 0 && t > d) t = new Date(d.getFullYear() - 1, mm - 1, dd);
    return t;
  }

  // ================== DỮ LIỆU ==================
  let DL = null, BT = null;
  const napDL = fetch(TEP.muaVu, { cache: 'no-cache' }).then((r) => r.json()).then((d) => { DL = d; }).catch(() => {});
  const napBT = fetch(TEP.banTin, { cache: 'no-cache' }).then((r) => r.json()).then((d) => { BT = d; }).catch(() => { BT = { tin: [], su_kien: [], uu_dai: [] }; });
  const dsMV = () => docLuu(K_MV, []);
  const luuMV = (ds) => ghiLuu(K_MV, ds);

  /* Giai đoạn của một ruộng (cây hằng năm) hoặc một vườn (cam, chanh) ở ngày d */
  function giaiDoan(mv, d) {
    const c = DL.cay[mv.cay];
    if (c.lau_nam) {
      const th = d.getMonth() + 1;
      const i = c.theo_thang.findIndex((g) => g.thang.includes(th));
      const g = c.theo_thang[i];
      const sau = c.theo_thang[(i + 1) % c.theo_thang.length];
      let batDauSau = new Date(d.getFullYear(), sau.thang[0] - 1, 1); if (batDauSau <= d) batDauSau = new Date(d.getFullYear() + 1, sau.thang[0] - 1, 1);
      const nam = th < g.thang[0] ? d.getFullYear() - 1 : d.getFullYear();   // giai đoạn vắt qua năm (tháng 12, 1)
      return { lauNam: true, g, i, tong: c.theo_thang.length, ds: c.theo_thang, sau, batDauSau, khoa: `${nam}-${g.key}` };
    }
    const vu = c.vu[mv.vu], goc = tuISO(mv.ngay);
    const n = cach(goc, d) + (mv.lech || 0);
    if (n < 0) return { chuanBi: true, n, g: Object.assign({ key: 'chuan_bi' }, vu.chuan_bi_gd || { ten: 'Chuẩn bị', viec: [], chu_y: [] }), vu, conNgay: -n, khoa: 'chuan_bi' };
    if (n > vu.tong) return { xong: true, n, vu, khoa: 'xong' };
    const i = vu.giai_doan.findIndex((g) => n <= g.den);
    const g = vu.giai_doan[i], tu = i ? vu.giai_doan[i - 1].den + 1 : 0;
    const sau = vu.giai_doan[i + 1];
    return { n, i, g, tu, vu, ds: vu.giai_doan, sau, batDauSau: sau ? cong(goc, g.den + 1 - (mv.lech || 0)) : null,
      thuHoach: cong(goc, vu.tong - (mv.lech || 0)), khoa: g.key };
  }

  /* Mùa này ở xã: cây nào đang trong vụ, tự tính theo ngày trên điện thoại */
  function muaNay(d) {
    const kq = [];
    Object.entries(DL.cay).forEach(([key, c]) => {
      const dong = [];
      if (c.lau_nam) {
        const gd = giaiDoan({ cay: key }, d);
        dong.push({ loai: trongKhoang(d, c.thu) ? 'thu' : 'dong', chu: gd.g.ten, g: gd.g, vu: null });
      } else if (key === 'mia') {
        if (trongKhoang(d, c.vu.goc.thu)) dong.push({ loai: 'thu', chu: 'Đang thu hoạch; mía gốc: bạt gốc sau khi chặt', vu: 'goc', g: c.vu.goc.giai_doan[0] });
        ['xuan', 'thu'].forEach((v) => { if (trongKhoang(d, c.vu[v].trong)) dong.push({ loai: 'trong', chu: `Thời vụ trồng mới (${c.vu[v].ten.toLowerCase()})`, vu: v, g: c.vu[v].giai_doan[0] }); });
        if (!dong.length) {
          const gd = giaiDoan({ cay: 'mia', vu: 'goc', ngay: raISO(moc(d, '15/01', -1)) }, d);
          dong.push({ loai: 'dong', chu: `Giai đoạn ${gd.g ? gd.g.ten.toLowerCase() : 'cây lớn'}`, vu: 'goc', g: gd.g });
        }
      } else {
        Object.entries(c.vu).forEach(([v, vu]) => {
          const tenVu = vu.ten;
          if (trongKhoang(d, vu.thu)) { dong.push({ loai: 'thu', chu: `${tenVu}: đang thu hoạch`, vu: v, g: vu.giai_doan[vu.giai_doan.length - 1] }); return; }
          if (vu.chuan_bi && trongKhoang(d, vu.chuan_bi) && !trongKhoang(d, vu.trong)) { dong.push({ loai: 'trong', chu: `${tenVu}: đang gieo mạ, chuẩn bị cấy`, vu: v, g: Object.assign({ key: 'chuan_bi' }, vu.chuan_bi_gd) }); return; }
          if (trongKhoang(d, vu.trong)) { dong.push({ loai: 'trong', chu: `${tenVu}: đang ${key === 'lua' ? 'cấy' : 'gieo trồng'}`, vu: v, g: vu.giai_doan[0] }); return; }
          const batDau = moc(d, vu.trong[0], -1), daQua = cach(batDau, d);
          if (daQua <= vu.tong) {
            const [d1, m1] = dm(vu.trong[0]), [d2, m2] = dm(vu.trong[1]);
            const a = new Date(batDau.getFullYear(), m1 - 1, d1); let b = new Date(batDau.getFullYear(), m2 - 1, d2); if (b < a) b = new Date(b.getFullYear() + 1, m2 - 1, d2);
            const giua = cong(a, Math.round(cach(a, b) / 2));
            const gd = giaiDoan({ cay: key, vu: v, ngay: raISO(giua) }, d);
            if (gd.g && !gd.xong && !gd.chuanBi) { dong.push({ loai: 'dong', chu: `${tenVu}: giai đoạn ${gd.g.ten.toLowerCase()}`, vu: v, g: gd.g }); return; }
          }
          const toi = cach(d, moc(d, (vu.chuan_bi || vu.trong)[0], 1));
          if (toi <= 45) dong.push({ loai: 'sap', chu: `${tenVu}: còn khoảng ${toi} ngày đến lúc ${vu.chuan_bi ? 'gieo mạ' : 'gieo trồng'}`, vu: v, g: Object.assign({ key: 'chuan_bi' }, vu.chuan_bi_gd || {}) });
        });
        if (!dong.length) {
          const tiep = Object.values(c.vu).map((vu) => ({ vu, toi: cach(d, moc(d, (vu.chuan_bi || vu.trong)[0], 1)) })).sort((a, b) => a.toi - b.toi)[0];
          dong.push({ loai: 'nghi', chu: `Chưa vào vụ. ${tiep.vu.ten} bắt đầu từ ${(tiep.vu.chuan_bi || tiep.vu.trong)[0]}`, vu: null, g: null });
        }
      }
      const thuTu = { thu: 0, trong: 1, dong: 2, sap: 3, nghi: 4 };
      dong.sort((a, b) => thuTu[a.loai] - thuTu[b.loai]);
      kq.push({ key, c, dong, uuTien: thuTu[dong[0].loai] });
    });
    return kq.sort((a, b) => a.uuTien - b.uuTien);
  }

  // ================== THỜI TIẾT ==================
  const viTri = () => docLuu(K_VT, VI_TRI_MD);
  let taiTT = null;
  function napThoiTiet(buoc) {
    const cu = docLuu(K_TT, null), vt = viTri();
    const cungCho = cu && cu.lat === vt.lat && cu.lon === vt.lon;
    if (!buoc && cungCho && Date.now() - cu.t < TT_HAN) return Promise.resolve(cu);
    if (!navigator.onLine) return Promise.resolve(cungCho ? cu : null);
    if (taiTT && !buoc) return taiTT;
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${vt.lat}&longitude=${vt.lon}` +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,relative_humidity_2m_mean' +
      '&timezone=Asia%2FBangkok&forecast_days=7';
    taiTT = fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then((j) => {
      const tt = { t: Date.now(), lat: vt.lat, lon: vt.lon, ten: vt.ten, daily: j.daily };
      const current=viTri();if(current.lat!==vt.lat||current.lon!==vt.lon)return null;
      ghiLuu(K_TT, tt); return tt;
    }).catch(() => (cungCho ? cu : null)).finally(() => { taiTT = null; });
    return taiTT;
  }
  function ngayTT(tt) {
    const d = tt.daily; if (!d || !d.time) return [];
    return d.time.map((t, i) => ({
      ngay: tuISO(t), ma: d.weather_code[i], max: d.temperature_2m_max[i], min: d.temperature_2m_min[i],
      mua: d.precipitation_sum[i] || 0, kn: d.precipitation_probability_max ? d.precipitation_probability_max[i] : null,
      gio: d.wind_speed_10m_max ? d.wind_speed_10m_max[i] : 0, am: d.relative_humidity_2m_mean ? d.relative_humidity_2m_mean[i] : null
    })).filter((x) => cach(homNay(), x.ngay) >= 0);
  }
  const coMua = (x) => x.mua >= 3 || (x.kn != null && x.kn >= 60) || (x.ma >= 61 && x.ma <= 99);
  /* Gợi ý tự động theo dự báo + cây bà con đang có. Không thay hướng dẫn của cán bộ. */
  function goiYThoiTiet(ds, d) {
    const gy = [];
    if (!ds.length) return gy;
    const coCay = new Set(), lua = [];
    dsMV().filter((m) => !m.ketThuc).forEach((m) => {
      coCay.add(m.cay);
      if (m.cay === 'lua' && DL) { const g = giaiDoan(m, d); if (g.g) lua.push(g.g.key); }
    });
    if (DL) muaNay(d).forEach((x) => { if (x.dong[0].loai !== 'nghi' && x.dong[0].loai !== 'sap') coCay.add(x.key); });
    const ten = (x) => (cach(d, x.ngay) === 0 ? 'hôm nay' : cach(d, x.ngay) === 1 ? 'ngày mai' : `${THU[x.ngay.getDay()].toLowerCase()} ${ddmm(x.ngay)}`);
    const mua = ds.slice(0, 3).filter(coMua);
    if (mua.length) gy.push({ ma: 'tt_mua', muc: 'vang', td: `Có mưa ${mua.map(ten).join(', ')}`, nd: 'Chưa nên phun thuốc, bón phân lá vào những ngày này: mưa dễ rửa trôi, tốn tiền mà không hiệu quả.' });

    const gioTo = ds.slice(0, 3).filter((x) => x.gio >= 30);
    if (gioTo.length) gy.push({ ma: 'tt_gio', muc: 'vang', td: `Gió mạnh ${gioTo.map(ten).join(', ')}`, nd: 'Không phun thuốc khi gió mạnh: thuốc bay sang ruộng khác, dính vào người phun.' });
    const ret = ds.slice(0, 5).filter((x) => x.min <= 13 || (x.max + x.min) / 2 < 15);
    if (ret.length) {
      const thap = Math.min(...ret.map((x) => x.min));
      const nd = (coCay.has('lua') || coCay.has('ngo'))
        ? 'Không gieo, không cấy khi nhiệt độ dưới 15°C. Che nilon cho mạ; ruộng mới cấy giữ nước để giữ ấm gốc lúa.'
        : 'Giữ ấm cho mạ, cây con; chưa gieo trồng trong những ngày rét đậm.';
      gy.push({ ma: (coCay.has('lua') || coCay.has('ngo')) ? 'tt_ret_lua' : 'tt_ret', muc: 'do', td: `Rét: thấp nhất khoảng ${Math.round(thap)}°C (${ret.map(ten).slice(0, 3).join(', ')})`, nd });
    }
    const nong = ds.slice(0, 3).filter((x) => x.max >= 35);
    if (nong.length) gy.push({ ma: 'tt_nong', muc: 'vang', td: `Nắng nóng ${nong.map(ten).join(', ')}`, nd: 'Tưới vào sáng sớm hoặc chiều mát. Không phun thuốc lúc nắng gắt.' });
    const muaTo = ds.slice(0, 3).filter((x) => x.mua >= 50);
    if (muaTo.length) gy.push({ ma: 'tt_mua_to', muc: 'do', td: `Mưa lớn ${muaTo.map(ten).join(', ')}`, nd: 'Khơi rãnh thoát nước. Vườn cam, chanh không để đọng nước quanh gốc vì dễ xì mủ, thối rễ.' });
    const am = ds.slice(0, 4).filter((x) => x.am != null && x.am >= 85 && (x.max + x.min) / 2 >= 18 && (x.max + x.min) / 2 <= 28);
    const luaNhay = lua.some((k) => ['de_nhanh', 'lam_dong', 'tro'].includes(k));
    if (am.length >= 2 && (luaNhay || coCay.has('lua')))
      gy.push({ ma: 'tt_am', muc: 'vang', td: 'Trời ẩm, âm u nhiều ngày', nd: 'Lúa dễ bị đạo ôn. Thăm ruộng; thấy vết bệnh hình thoi trên lá thì chụp ảnh khám ngay.' });
    return gy;
  }

  // ================== LỊCH ĐIỆN THOẠI (.ics, Google Lịch) ==================
  const thoiDiem = (d, gio, phut) => `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}T${p2(gio)}${p2(phut || 0)}00`;
  const escICS = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  function gap(dong) {                                // gập dòng dài 75 byte theo chuẩn iCalendar
    const enc = new TextEncoder(); const ra = []; let cur = '', n = 0;
    for (const ch of dong) {
      const b = enc.encode(ch).length;
      if (n + b > (ra.length ? 74 : 75)) { ra.push(cur); cur = ''; n = 0; }
      cur += ch; n += b;
    }
    ra.push(cur); return ra.join('\r\n ');
  }
  function taoICS(sk) {
    const now = new Date(), st = `${now.getUTCFullYear()}${p2(now.getUTCMonth() + 1)}${p2(now.getUTCDate())}T${p2(now.getUTCHours())}${p2(now.getUTCMinutes())}00Z`;
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ban Xanh AI//Mua vu//VI', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Bản Xanh AI',
      'BEGIN:VTIMEZONE', 'TZID:Asia/Ho_Chi_Minh', 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0700', 'TZOFFSETTO:+0700', 'TZNAME:+07', 'END:STANDARD', 'END:VTIMEZONE'];
    sk.forEach((s, i) => {
      L.push('BEGIN:VEVENT', `UID:banxanh-${Date.now()}-${i}@banxanhai`, `DTSTAMP:${st}`,
        `DTSTART;TZID=Asia/Ho_Chi_Minh:${thoiDiem(s.ngay, 7)}`, `DTEND;TZID=Asia/Ho_Chi_Minh:${thoiDiem(s.ngay, 7, 30)}`,
        `SUMMARY:${escICS(s.td)}`, `DESCRIPTION:${escICS(s.nd)}`);
      if (s.lap) L.push(`RRULE:${s.lap}`);
      L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escICS(s.td)}`, 'TRIGGER:-PT0M', 'END:VALARM', 'END:VEVENT');
    });
    L.push('END:VCALENDAR');
    return L.map(gap).join('\r\n') + '\r\n';
  }
  function taiFile(ten, noiDung, kieu) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([noiDung], { type: kieu })); a.download = ten;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  const DIA_CHI = () => location.origin + location.pathname;
  function linkGoogle(td, nd, d, lap) {
    const q = new URLSearchParams({ action: 'TEMPLATE', text: td, details: nd, dates: `${thoiDiem(d, 7)}/${thoiDiem(d, 7, 30)}`, ctz: 'Asia/Ho_Chi_Minh' });
    if (lap) q.set('recur', 'RRULE:' + lap);
    return 'https://calendar.google.com/calendar/render?' + q.toString();
  }
  const tenMV = (mv) => mv.ten || (DL.cay[mv.cay].lau_nam ? `Vườn ${DL.cay[mv.cay].ten.toLowerCase()}` : `Ruộng ${DL.cay[mv.cay].ten.toLowerCase()}`);
  const moTaViec = (g) => `Việc cần làm:\n${g.viec.map((v) => '- ' + v).join('\n')}\nChú ý: ${g.chu_y.map((c) => c.ten).join('; ')}.\nMở Bản Xanh AI để xem chi tiết: ${DIA_CHI()}`;
  function suKienMV(mv, d) {
    const c = DL.cay[mv.cay], sk = [], ten = tenMV(mv);
    if (c.lau_nam) {
      for (let k = 1; k <= 12; k++) {
        const t = new Date(d.getFullYear(), d.getMonth() + k, 1), th = t.getMonth() + 1;
        const g = c.theo_thang.find((x) => x.thang[0] === th);
        if (g) sk.push({ ngay: t, td: `${c.icon} ${ten}: ${g.ten}`, nd: moTaViec(g) });
      }
      sk.push({ ngay: cong(d, 1), td: `${c.icon} Thăm vườn: ${ten}`, nd: `Đi thăm vườn, mở Bản Xanh AI xem việc tuần này: ${DIA_CHI()}`, lap: 'FREQ=WEEKLY;COUNT=12' });
      return sk;
    }
    const vu = c.vu[mv.vu], goc = tuISO(mv.ngay), lech = mv.lech || 0;
    vu.giai_doan.forEach((g, i) => {
      const t = cong(goc, (i ? vu.giai_doan[i - 1].den + 1 : 0) - lech);
      if (cach(d, t) >= 0) sk.push({ ngay: t, td: `${c.icon} ${ten} (${vu.ten}): ${g.ten}`, nd: moTaViec(g) });
    });
    const th = cong(goc, vu.tong - lech);
    if (cach(d, th) >= 0) sk.push({ ngay: th, td: `${c.icon} ${ten}: dự kiến thu hoạch`, nd: `Xem ruộng thực tế trước khi thu hoạch. Ghi năng suất vào Bản Xanh AI để tổng kết vụ: ${DIA_CHI()}` });
    const con = Math.max(1, Math.ceil((vu.tong - (cach(goc, d) + lech)) / 7));
    sk.push({ ngay: cong(d, 1), td: `${c.icon} Thăm đồng: ${ten}`, nd: `Đi thăm đồng, mở Bản Xanh AI xem việc tuần này: ${DIA_CHI()}`, lap: `FREQ=WEEKLY;COUNT=${Math.min(con, 30)}` });
    return sk;
  }

  // ================== KHÁM LẠI SAU XỬ LÝ ==================
  const dsKL = () => docLuu(K_KL, []);
  function anhNho(src, canh) {
    return new Promise((ok) => {
      const im = new Image();
      im.onload = () => {
        const tl = Math.min(1, canh / Math.max(im.width, im.height)), cv = document.createElement('canvas');
        cv.width = Math.round(im.width * tl); cv.height = Math.round(im.height * tl);
        cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); ok(cv.toDataURL('image/jpeg', 0.72));
      };
      im.onerror = () => ok(''); im.src = src;
    });
  }
  async function henKhamLai(lan, e) {
    const ds = dsKL();
    if (ds.some((k) => k.lanId === lan.id)) return ds.find((k) => k.lanId === lan.id);
    const nhom = cau().CAY_CUA_LOP ? cau().CAY_CUA_LOP(lan.nhan) : '';
    const k = { id: Date.now(), lanId: lan.id, nhan: lan.nhan, ten: e.ten, nhom, ngayKham: raISO(ngay0(new Date(lan.t))),
      ngayHen: raISO(cong(ngay0(new Date(lan.t)), NGAY_KHAM_LAI)), anh: await anhNho(lan.anh, 260), xong: false };
    ds.push(k);
    while (ds.length > 20) ds.shift();
    if (!ghiLuu(K_KL, ds)) { thongBao('Bộ nhớ điện thoại đầy, chưa lưu được lời hẹn.'); return null; }
    capNhatNhanNav(); veHomNay();
    return k;
  }
  function taiICSKhamLai(k) {
    const t = tuISO(k.ngayHen);
    taiFile(`Kham_lai_${k.ngayHen}.ics`, taoICS([{ ngay: t, td: `🔁 Khám lại cây: ${k.ten}`, nd: `Chụp lại đúng chỗ đã bị bệnh hôm ${ddmm(tuISO(k.ngayKham))} để xem cách xử lý có hiệu quả không: ${DIA_CHI()}` }]), 'text/calendar;charset=utf-8');
  }

  // ================== GỬI CÁN BỘ ==================
  async function guiCanBo(lan, e) {
    const pt = Math.floor(lan.tinCay * 100);
    const chuaRo = cau().canKiemTra(lan);
    const tenCay = cau().TEN_CAY && cau().CAY_CUA_LOP ? cau().TEN_CAY[cau().CAY_CUA_LOP(lan.nhan)] : '';
    const d = new Date(lan.t);
    const chu = `Nhờ cán bộ xem giúp cây của tôi.\n${chuaRo?'Chưa đủ cơ sở kết luận. Xin kiểm tra thêm.':'Gợi ý ban đầu từ ảnh: '+e.ten+' (điểm AI '+pt+'%).'}\nCây: ${lan.khongKhop?'chưa rõ':tenCay}. Khám lúc ${p2(d.getHours())}:${p2(d.getMinutes())} ngày ${ddmmyy(d)}.`;
    let tep = null;
    try { const b = await (await fetch(lan.anh)).blob(); tep = new File([b], `anh_cay_${raISO(d)}.jpg`, { type: b.type || 'image/jpeg' }); } catch (err) { /* bỏ qua */ }
    try {
      if (tep && navigator.canShare && navigator.canShare({ files: [tep] })) { await navigator.share({ files: [tep], text: chu, title: 'Nhờ cán bộ xem giúp' }); return; }
      if (navigator.share) { if(tep) taiFile(tep.name,tep,tep.type); await navigator.share({ text: chu, title: 'Nhờ cán bộ xem giúp' }); return; }
    } catch (err) { if (err && err.name === 'AbortError') return; }
    let chep=false;try { await navigator.clipboard.writeText(chu);chep=true; } catch (err) { /* thiết bị không có clipboard */ }
    if (tep) taiFile(tep.name, tep, tep.type);
    thongBao((chep?'Đã chép lời nhắn. ':'Chưa chép được lời nhắn. ')+(tep?'Ảnh đã được tải riêng để bác tự gửi.':'Bác có thể tự đính kèm ảnh.'));
  }

  // ================== GẮN VÀO MÀN KẾT QUẢ KHÁM ==================
  document.addEventListener('banxanh:ketqua', (ev) => {
    const { box, lan, e } = ev.detail || {}; if (!box || !lan || !e) return;
    const chuaRo = cau().canKiemTra(lan);
    const coHen = e.loai !== 'khoe' && !chuaRo && lan.muc !== 'THAP';
    const k = dsKL().find((x) => x.lanId === lan.id);
    const hang = document.createElement('div'); hang.className = 'theo-doi-kq';
    hang.innerHTML = `${coHen ? `<button type="button" class="nut nut-nho" data-mv="hen">${k ? `🔁 Đã hẹn khám lại ${esc(ddmm(tuISO(k.ngayHen)))}` : `🔁 Nhắc khám lại sau ${NGAY_KHAM_LAI} ngày`}</button>` : ''}
      <button type="button" class="nut nut-nho" data-mv="gui">📤 Gửi cán bộ xem</button>`;
    const hd = box.querySelector('.hanh-dong'); if (hd) hd.after(hang); else box.querySelector('.kq-than').prepend(hang);
    hang.addEventListener('click', async (evt) => {
      const b = evt.target.closest('[data-mv]'); if (!b) return;
      if (b.dataset.mv === 'gui') {
        if(confirm('Bác muốn chuẩn bị gửi riêng ảnh và kết quả cho cán bộ? Ảnh có thể chứa thông tin nhận diện. Hãy kiểm tra ảnh và người nhận. Thao tác này tách biệt với bản đồ.'))guiCanBo(lan, e);
        return;
      }
      const cu = dsKL().find((x) => x.lanId === lan.id);
      if (cu) { taiICSKhamLai(cu); return; }
      const moi = await henKhamLai(lan, e); if (!moi) return;
      b.textContent = `🔁 Đã hẹn ${ddmm(tuISO(moi.ngayHen))}. Thêm vào lịch điện thoại`;
      thongBao(`Đã hẹn khám lại ngày ${ddmm(tuISO(moi.ngayHen))}. Xem ở mục Mùa vụ.`);
    });
  });

  /* Mỗi lần khám xong: ghi số lần khám vào ruộng đang theo dõi; nếu có lời hẹn khám lại cùng loại cây thì đặt ảnh trước và sau cạnh nhau */
  document.addEventListener('banxanh:kham', (ev) => {
    const { lan, e } = ev.detail || {}; if (!lan || !e) return;
    const nhom = cau().CAY_CUA_LOP ? cau().CAY_CUA_LOP(lan.nhan) : '';
    const d = ngay0(new Date(lan.t));
    if (DL) {
      const ds = dsMV(); let doi = false;
      ds.forEach((m) => { if (!m.ketThuc && DL.cay[m.cay].nhom === nhom) { m.kham = (m.kham || 0) + 1; doi = true; } });
      if (doi) luuMV(ds);
    }
    const chuaRo = cau().canKiemTra(lan);
    if (chuaRo) return;
    const kl = dsKL();
    const k = kl.filter((x) => !x.xong && x.nhom === nhom && cach(tuISO(x.ngayKham), d) >= 3).sort((a, b) => b.id - a.id)[0];
    if (!k) return;
    k.xong = true; k.sau = { nhan: lan.nhan, ten: e.ten, loai: e.loai, ngay: raISO(d), tinCay: lan.tinCay };
    ghiLuu(K_KL, kl); capNhatNhanNav(); veHomNay();
    let ket, muc;
    if (e.loai === 'khoe') { ket = 'Ảnh lần này chưa cho thấy dấu hiệu rõ. Bác hãy theo dõi thêm và hỏi cán bộ nếu còn nghi ngờ.'; muc = 'xanh'; }
    else if (lan.nhan === k.nhan) { ket = `Vẫn còn dấu hiệu ${e.ten.toLowerCase()}. Nếu vết bệnh lan rộng hơn lần trước, bấm “Gửi cán bộ xem” để hỏi cán bộ trước khi xử lý tiếp.`; muc = 'vang'; }
    else { ket = 'Kết quả khác với lần trước. Chụp thêm 1–2 ảnh ở chỗ khác để chắc chắn, hoặc gửi cán bộ xem.'; muc = 'vang'; }
    const kt = document.querySelector('#ketQua .kq-than'); if (!kt) return;
    const so = document.createElement('section'); so.className = 'so-truoc-sau';
    so.innerHTML = `<h3>So với lần khám trước</h3>
      <div class="tts-anh"><figure><img src="${k.anh}" alt="Ảnh lần trước"><figcaption>${esc(ddmm(tuISO(k.ngayKham)))}<b>${esc(k.ten)}</b></figcaption></figure>
      <figure><img src="${lan.anh}" alt="Ảnh hôm nay"><figcaption>Hôm nay<b>${esc(e.ten)}</b></figcaption></figure></div>
      <p class="bao ${muc}">${esc(ket)}</p>`;
    kt.prepend(so);
  });

  // ================== VẼ MÀN MÙA VỤ ==================
  const NHAN_LOAI = { thu: 'Đang thu hoạch', trong: 'Đang gieo trồng', dong: 'Đang chăm sóc', sap: 'Sắp vào vụ', nghi: 'Ngoài vụ' };
  function veChuY(g, nhomCay) {
    if (!g || !g.chu_y || !g.chu_y.length) return '';
    return `<div class="mv-chuy"><p class="mv-nho">Sâu bệnh hay gặp lúc này</p><ul>${g.chu_y.map((c) => `<li>${esc(c.ten)}${c.nhan ? ' <span class="mv-ai">AI nhận ra được</span>' : ''}</li>`).join('')}</ul>
      <button type="button" class="nut nut-nho" data-kham="${esc(nhomCay)}">📷 Khám cây ngay</button></div>`;
  }
  function veMuaNay(d) {
    return `<section class="mv-khoi" aria-labelledby="tdMuaNay">
      <h2 id="tdMuaNay">Mùa này ở ${esc(viTri().ten === VI_TRI_MD.ten ? TEN_XA : 'chỗ bà con')}</h2>
      <p class="mv-nho">Tự cập nhật theo ngày hôm nay (${esc(ddmmyy(d))}). Bấm vào từng cây để xem việc cần làm.</p>
      <div class="mv-cay-ds">${muaNay(d).map((x) => {
        const chinh = x.dong[0];
        return `<details class="mv-cay loai-${chinh.loai}">
          <summary><span class="mv-icon" aria-hidden="true">${x.c.icon}</span><span class="mv-cay-chu"><b>${esc(x.c.ten)}</b><span>${esc(chinh.chu)}</span></span><span class="mv-nhan nhan-${chinh.loai}">${NHAN_LOAI[chinh.loai]}</span></summary>
          <div class="mv-cay-than">
            ${x.dong.length > 1 ? `<ul class="mv-them">${x.dong.slice(1).map((dd) => `<li>${esc(dd.chu)}</li>`).join('')}</ul>` : ''}
            ${chinh.g && chinh.g.viec ? `<p class="mv-nho">Việc chính lúc này</p><ul class="mv-viec-don">${chinh.g.viec.map((v) => `<li>${esc(v)}</li>`).join('')}</ul>` : ''}
            ${veChuY(chinh.g, x.c.nhom)}
            ${chinh.loai !== 'nghi' ? `<button type="button" class="nut nut-nho mv-theo" data-them="${esc(x.key)}" data-vu="${esc(chinh.vu || '')}">➕ Theo dõi ${x.c.lau_nam ? 'vườn' : 'ruộng'} ${esc(x.c.ten.toLowerCase())} của tôi</button>` : ''}
          </div></details>`;
      }).join('')}</div></section>`;
  }

  function veMotMV(mv, d) {
    const c = DL.cay[mv.cay]; const gd = giaiDoan(mv, d);
    if (mv.ketThuc) return veTongKet(mv);
    const ten = tenMV(mv);
    let dau = '', thanh = '', viecHtml = '', sau = '';
    if (gd.lauNam) {
      dau = `<p class="mv-gd"><b>${esc(gd.g.ten)}</b> (tháng ${gd.g.thang.join(', ')})</p>`;
      thanh = `<ol class="mv-thanh" aria-label="Các giai đoạn trong năm">${gd.ds.map((g, i) => `<li class="${i < gd.i ? 'qua' : i === gd.i ? 'nay' : ''}" style="flex:${g.thang.length}" title="${esc(g.ten)}">${i === gd.i ? `<span>${esc(g.ten)}</span>` : ''}</li>`).join('')}</ol>`;
      sau = `<p class="mv-nho">Tiếp theo: ${esc(gd.sau.ten.toLowerCase())}, từ ${esc(ddmm(gd.batDauSau))}</p>`;
    } else if (gd.chuanBi) {
      dau = `<p class="mv-gd"><b>${esc(gd.g.ten)}</b>: còn ${gd.conNgay} ngày đến ngày ${mv.cay === 'lua' ? 'cấy' : 'gieo trồng'} (${esc(ddmm(tuISO(mv.ngay)))})</p>`;
    } else if (gd.xong) {
      dau = `<p class="mv-gd"><b>Đã qua ngày thu hoạch dự kiến</b> (ngày thứ ${gd.n})</p><p class="mv-nho">Thu hoạch xong thì bấm “Kết thúc vụ” để xem tổng kết.</p>`;
    } else {
      const pct = Math.min(100, Math.round(gd.n / gd.vu.tong * 100));
      dau = `<p class="mv-gd">Ngày thứ <b class="mv-so">${gd.n}</b> sau ${mv.cay === 'lua' ? 'cấy' : mv.vu === 'goc' ? 'chặt vụ trước' : mv.cay === 'mia' ? 'trồng' : 'gieo'}: <b>${esc(gd.g.ten)}</b></p>`;
      thanh = `<ol class="mv-thanh" aria-label="Tiến độ vụ: ${pct}%">${gd.ds.map((g, i) => `<li class="${i < gd.i ? 'qua' : i === gd.i ? 'nay' : ''}" style="flex:${Math.max(g.den - (i ? gd.ds[i - 1].den : 0), 14)}" title="${esc(g.ten)}">${i === gd.i ? `<span>${esc(g.ten)}</span>` : ''}</li>`).join('')}<i class="mv-kim" style="left:${pct}%" aria-hidden="true"></i></ol>
        <p class="mv-thanh-chu"><span>${gd.vu.chuan_bi_gd ? (mv.cay === 'lua' ? 'Cấy' : 'Gieo') : 'Trồng'} ${esc(ddmm(tuISO(mv.ngay)))}</span><span>Thu hoạch khoảng ${esc(ddmm(gd.thuHoach))}</span></p>`;
      sau = gd.sau ? `<p class="mv-nho">Tiếp theo: ${esc(gd.sau.ten.toLowerCase())}, từ khoảng ${esc(ddmm(gd.batDauSau))}. Dự kiến thu hoạch khoảng ${esc(ddmm(gd.thuHoach))}.</p>`
        : `<p class="mv-nho">Dự kiến thu hoạch khoảng ${esc(ddmm(gd.thuHoach))}.</p>`;
    }
    if (gd.g && gd.g.viec && gd.g.viec.length) {
      const xong = mv.xong || {};
      const con = gd.g.viec.filter((v, i) => !xong[`${gd.khoa}:${i}`]).length;
      viecHtml = `<div class="mv-viec"><p class="mv-nho">Việc cần làm ${con ? `(còn ${con})` : '(đã xong hết)'}</p><ul>${gd.g.viec.map((v, i) => {
        const k = `${gd.khoa}:${i}`, da = !!xong[k];
        return `<li><label><input type="checkbox" data-viec="${esc(mv.id)}|${esc(k)}" ${da ? 'checked' : ''}><span>${esc(v)}</span></label></li>`;
      }).join('')}</ul></div>${veChuY(gd.g, c.nhom)}`;
    }
    const chinhGD = !gd.lauNam && !gd.chuanBi && !gd.xong
      ? `<details class="mv-chinh"><summary>Ruộng thực tế đang ở giai đoạn khác?</summary><div class="mv-chinh-than"><label for="cg${mv.id}">Ruộng đang</label>
        <select id="cg${mv.id}" data-chinh="${esc(mv.id)}">${gd.ds.map((g, i) => `<option value="${i}" ${i === gd.i ? 'selected' : ''}>${esc(g.ten)}</option>`).join('')}</select></div></details>` : '';
    return `<article class="mv-o" data-mvid="${esc(mv.id)}">
      <header><span class="mv-icon" aria-hidden="true">${c.icon}</span><div><h3>${esc(ten)}</h3><p class="mv-nho">${esc(c.ten)}${c.lau_nam ? '' : ', ' + esc(c.vu[mv.vu].ten.toLowerCase())}${mv.dt ? `, ${esc(mv.dt)} sào` : ''}</p></div></header>
      ${dau}${((window.BanXanhMoPhong || {}).htmlRuong || (() => ''))(mv, gd, d)}${((window.BanXanhTienIch || {}).htmlRuong || (() => ''))(mv, gd, d)}${thanh}${sau}${viecHtml}${chinhGD}
      <div class="mv-nut">
        <button type="button" class="nut nut-nho" data-lich="${esc(mv.id)}">📅 Thêm cả vụ vào lịch điện thoại</button>
        <a class="nut nut-nho" target="_blank" rel="noopener" data-gg="${esc(mv.id)}" href="#">🔔 Nhắc thăm đồng hằng tuần (Google Lịch)</a>
        ${c.lau_nam ? '' : `<button type="button" class="nut nut-nho" data-ket="${esc(mv.id)}">🏁 Kết thúc vụ, xem tổng kết</button>`}
        <button type="button" class="mv-xoa" data-xoamv="${esc(mv.id)}">Xóa ${c.lau_nam ? 'vườn' : 'ruộng'} này</button>
      </div></article>`;
  }

  function soVuon(mv) {
    const tenCay = DL.cay[mv.cay].ten, tu = mv.ngay || mv.tao, den = mv.ketThuc;
    return docLuu(K_SO, []).filter((x) => x.cay === tenCay && x.ngay >= tu && x.ngay <= den);
  }
  const coPlus = () => { const g = docLuu(K_GOI, null); return !!(g && g.hetHan > Date.now()); };
  function veTongKet(mv) {
    const c = DL.cay[mv.cay], vu = c.vu[mv.vu];
    const tu = tuISO(mv.ngay), den = tuISO(mv.ketThuc), soNgay = cach(tu, den);
    const tongViec = (vu.chuan_bi_gd ? vu.chuan_bi_gd.viec.length : 0) + vu.giai_doan.reduce((t, g) => t + g.viec.length, 0);
    const daLam = Object.keys(mv.xong || {}).length, tl = tongViec ? daLam / tongViec : 0;
    const so = soVuon(mv);
    const tien = so.reduce((t, x) => t + (+x.tien || 0), 0), binh = so.reduce((t, x) => t + (+x.binh || 0), 0);
    const khongHH = so.filter((x) => x.cach !== 'hoa_hoc').length;
    const truoc = dsMV().filter((m) => m.ketThuc && m.cay === mv.cay && m.vu === mv.vu && m.id !== mv.id && m.ketThuc < mv.ketThuc && m.nangSuat).sort((a, b) => (a.ketThuc < b.ketThuc ? 1 : -1))[0];
    let soSanh = '';
    if (truoc && mv.nangSuat) {
      const ch = mv.nangSuat - truoc.nangSuat;
      soSanh = `<p class="bao ${ch >= 0 ? 'xanh' : 'vang'}"><strong>So với vụ trước (${esc(ddmmyy(tuISO(truoc.ketThuc)))})</strong>Năng suất ${ch >= 0 ? 'tăng' : 'giảm'} ${Math.abs(ch).toLocaleString('vi-VN')} kg/sào (${truoc.nangSuat.toLocaleString('vi-VN')} → ${mv.nangSuat.toLocaleString('vi-VN')}).</p>`;
    }
    const uuDai = (BT && BT.uu_dai || []).filter((u) => (!u.cay || !u.cay.length || u.cay.includes(mv.cay)) && tl >= (u.ty_le_viec || 0.6));
    return `<article class="mv-o mv-tong-ket" data-mvid="${esc(mv.id)}">
      <header><span class="mv-icon" aria-hidden="true">${c.icon}</span><div><h3>${esc(tenMV(mv))}: tổng kết ${esc(vu.ten.toLowerCase())}</h3><p class="mv-nho">${esc(ddmmyy(tu))} đến ${esc(ddmmyy(den))}, ${soNgay} ngày</p></div></header>
      <div class="so-lieu mv-so-lieu">
        <div><b>${daLam}/${tongViec}</b><span>việc chăm sóc đã đánh dấu làm</span></div>
        <div><b>${mv.kham || 0}</b><span>lần khám cây trong vụ</span></div>
        ${coPlus() ? `<div><b>${tien.toLocaleString('vi-VN')} đ</b><span>tiền thuốc ghi trong sổ vườn</span></div><div><b>${khongHH}/${so.length}</b><span>lần xử lý không dùng thuốc hóa học (${binh.toLocaleString('vi-VN')} bình đã phun)</span></div>` : ''}
        <div class="rong-o">${mv.nangSuat ? `<b>${mv.nangSuat.toLocaleString('vi-VN')} kg/sào</b><span>năng suất bà con ghi</span>` : `<label for="ns${mv.id}">Năng suất vụ này (kg/sào)</label><div class="o-nhap"><input type="number" id="ns${mv.id}" min="0" step="1" inputmode="numeric" placeholder="Ví dụ: 200"><button type="button" class="nut nut-nho" data-ns="${esc(mv.id)}">Lưu</button></div>`}</div>
      </div>
      ${coPlus() ? '' : '<p class="mv-nho">Gói Plus: xem thêm tiền thuốc, số bình đã phun trong vụ (lấy từ sổ vườn).</p>'}
      ${soSanh}
      ${tl >= 0.6 ? '<p class="bao xanh"><strong>🏅 Ghi chép đủ vụ</strong>Bà con đã theo dõi và làm đủ phần lớn việc chăm sóc trong vụ.</p>' : ''}
      ${veVuonXanh(mv, so)}
      ${uuDai.map((u) => `<p class="bao vang"><strong>🎁 Ưu đãi từ ${esc(u.doi_tac)} (đối tác đã kiểm duyệt)</strong>${esc(u.noi_dung)}${u.ma ? ` Mã: <b>${esc(u.ma)}</b>` : ''}</p>`).join('')}
      <div class="mv-nut"><button type="button" class="nut nut-nho" data-vumoi="${esc(mv.id)}">🌱 Bắt đầu vụ mới cho ${c.lau_nam ? 'vườn' : 'ruộng'} này</button>
      <button type="button" class="mv-xoa" data-xoamv="${esc(mv.id)}">Xóa tổng kết này</button></div></article>`;
  }

  /* Huy hiệu "Vườn xanh": vụ không dùng thuốc hóa học (theo sổ vườn nếu có, nếu không thì bà con tự xác nhận) */
  function veVuonXanh(mv, so) {
    const hh = so.filter((x) => x.cach === 'hoa_hoc').length;
    if (hh) return `<p class="bao vang"><strong>Vụ này có ${hh} lần dùng thuốc hóa học</strong>Vụ sau thử làm bậc 1 và thuốc sinh học trước để nhận huy hiệu 🌿 Vườn xanh.</p>`;
    if (mv.khongHoaHoc) return '<p class="bao xanh mv-vuon-xanh"><strong>🌿 Vườn xanh</strong>Vụ này không dùng thuốc hóa học: tốt cho người, cho ong và nguồn nước, nông sản không tồn dư thuốc.</p>';
    return `<label class="mv-xanh"><input type="checkbox" data-xanh="${esc(mv.id)}"><span>Vụ này nhà tôi không dùng thuốc hóa học (nhận huy hiệu 🌿 Vườn xanh)</span></label>`;
  }

  function veFormThem(cayChon, vuChon) {
    const c = DL.cay[cayChon || 'lua'];
    const vuOpt = c.lau_nam ? '' : Object.entries(c.vu).map(([k, v]) => `<option value="${k}" ${k === vuChon ? 'selected' : ''}>${esc(v.ten)}</option>`).join('');
    return `<form class="form-so mv-form" id="formMV">
      <h3>Theo dõi ruộng, vườn mới</h3>
      <div><label for="mvCay">Cây</label><select id="mvCay">${Object.entries(DL.cay).map(([k, v]) => `<option value="${k}" ${k === (cayChon || 'lua') ? 'selected' : ''}>${v.icon} ${esc(v.ten)}</option>`).join('')}</select></div>
      <div ${c.lau_nam ? 'hidden' : ''}><label for="mvVu">Vụ</label><select id="mvVu">${vuOpt}</select></div>
      <div class="rong" ${c.lau_nam ? 'hidden' : ''}><label for="mvNgay">${esc(c.nhan_ngay || 'Ngày gieo trồng')}</label><input type="date" id="mvNgay" ${c.lau_nam ? '' : 'required'}></div>
      <div class="rong"><label for="mvTen">Tên ruộng, vườn (để dễ nhớ)</label><input type="text" id="mvTen" maxlength="40" placeholder="${c.lau_nam ? 'Ví dụ: Vườn cam sau nhà' : 'Ví dụ: Ruộng đồng Chùa'}"></div>
      <div class="rong"><label for="mvDt">Diện tích, sào (không bắt buộc)</label><input type="number" id="mvDt" min="0" step="0.1" inputmode="decimal"></div>
      <p class="mv-nho rong" id="mvGoiY"></p>
      <button type="submit" class="nut chinh">Bắt đầu theo dõi</button>
      <button type="button" class="nut" data-dongform>Để sau</button>
    </form>`;
  }
  function goiYNgay() {
    const cay = $('mvCay').value, c = DL.cay[cay], vuEl = $('mvVu'), d = homNay();
    if (c.lau_nam) { $('mvGoiY').textContent = 'Cam, chanh là cây lâu năm: app tự theo tháng trong năm, không cần nhập ngày.'; return; }
    const vu = c.vu[vuEl.value];
    const a = moc(d, vu.trong[0], cach(moc(d, vu.trong[0], -1), d) <= vu.tong ? -1 : 1);
    $('mvGoiY').textContent = `Khung thời vụ ${vu.ten.toLowerCase()}: ${vu.trong[0]} đến ${vu.trong[1]}. Nhập đúng ngày ruộng nhà mình để lịch chính xác.`;
    if (!$('mvNgay').value) $('mvNgay').value = raISO(cach(a, d) >= 0 && cach(a, d) <= vu.tong ? d : a);
  }

  function veKhamLai(d) {
    const ds = dsKL().filter((k) => !k.xong).sort((a, b) => (a.ngayHen < b.ngayHen ? -1 : 1));
    const xong = dsKL().filter((k) => k.xong).slice(-3).reverse();
    if (!ds.length && !xong.length) return '';
    return `<section class="mv-khoi" aria-labelledby="tdKL"><h2 id="tdKL">Khám lại sau xử lý</h2>
      ${ds.map((k) => { const con = cach(d, tuISO(k.ngayHen)); return `<div class="mv-kl ${con <= 0 ? 'den-han' : ''}">
        <img src="${k.anh}" alt=""><div><b>${esc(k.ten)}</b><span>Khám ngày ${esc(ddmm(tuISO(k.ngayKham)))}. ${con <= 0 ? 'Đã đến hạn khám lại' : `Khám lại ngày ${esc(ddmm(tuISO(k.ngayHen)))} (còn ${con} ngày)`}</span></div>
        <div class="mv-kl-nut"><button type="button" class="nut nut-nho" data-kham="${esc(k.nhom)}">📷 Khám lại</button><button type="button" class="mv-xoa" data-boqua="${esc(k.id)}">Bỏ</button></div></div>`; }).join('')}
      ${xong.map((k) => `<div class="mv-kl da-xong"><img src="${k.anh}" alt=""><div><b>${esc(k.ten)}</b><span>${k.sau && k.sau.loai === 'khoe' ? 'Chưa thấy dấu hiệu trên ảnh mới' : '⚠️ Vẫn cần theo dõi'} (khám lại ${esc(ddmm(tuISO(k.sau ? k.sau.ngay : k.ngayHen)))})</span></div></div>`).join('')}
    </section>`;
  }

  function veThoiTietKhung() {
    return `<section class="mv-khoi" aria-labelledby="tdTT"><div class="mv-td-hang"><h2 id="tdTT">Thời tiết 7 ngày</h2><button type="button" class="mv-lien" data-vitri>📍 Dùng vị trí của tôi</button></div>
      <button type="button" class="mv-lien" data-bx-reset-vt>Xóa vị trí đã lưu và dùng khu vực xã</button>
      <div id="mvTT"><p class="mv-nho">Đang tải dự báo…</p></div></section>`;
  }
  function veThoiTiet(tt) {
    const o = $('mvTT'); if (!o) return;
    if (!tt) { o.innerHTML = '<p class="trong mv-trong">Chưa có dự báo (cần có mạng). Khi có sóng, mở lại mục này để cập nhật.</p>'; return; }
    const d = homNay(), ds = ngayTT(tt);
    if(!ds.length||cach(d,ds[0].ngay)!==0){
      o.innerHTML='<p class="mv-nho">Chưa có dự báo cho ngày đã chọn. Cần kết nối mạng để tải dữ liệu mới.</p>';return;
    }
    const gy = Date.now()-tt.t>24*3600000?[]:goiYThoiTiet(ds, d);
    o.innerHTML = `<div class="mv-tt-ds">${ds.map((x) => { const t = TEN_TT[x.ma] || ['🌡️', '']; return `<div class="mv-tt ${coMua(x) ? 'mua' : ''}">
        <span class="mv-tt-ngay">${cach(d, x.ngay) === 0 ? 'Hôm nay' : THU_NGAN[x.ngay.getDay()] + ' ' + ddmm(x.ngay)}</span>
        <span class="mv-tt-icon" role="img" aria-label="${esc(t[1])}">${t[0]}</span>
        <span class="mv-tt-do"><b>${Math.round(x.max)}°</b> ${Math.round(x.min)}°</span>
        <span class="mv-tt-mua">${x.mua >= 0.5 ? `💧 ${x.mua >= 10 ? Math.round(x.mua) : x.mua.toFixed(1).replace('.', ',')} mm` : 'Khô ráo'}</span></div>`; }).join('')}</div>
      ${gy.map((g) => `<p class="bao ${g.muc}"><strong>${esc(g.td)}</strong>${esc(g.nd)}</p>`).join('')}
      <p class="mv-nho">${!navigator.onLine||Date.now()-tt.t>TT_HAN?'Bản dự báo đã lưu · ':''}${esc(tt.ten)}. Cập nhật ${esc(new Date(tt.t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }))}, nguồn Open-Meteo. Gợi ý tự động theo dự báo, không thay hướng dẫn của cán bộ.</p>`;
  }

  function veBanTin(d) {
    const tin = (BT && BT.tin || []).slice().sort((a, b) => (a.ngay < b.ngay ? 1 : -1));
    const sk = (BT && BT.su_kien || []).filter((s) => s.ngay >= raISO(d)).sort((a, b) => (a.ngay < b.ngay ? -1 : 1));
    return `<section class="mv-khoi" aria-labelledby="tdBT"><h2 id="tdBT">Bản tin nông vụ</h2>
      ${tin.length ? tin.slice(0, 6).map((t, i) => `<article class="mv-tin ${t.loai === 'doi_tac' ? 'doi-tac' : ''}" ${i >= 3 ? 'hidden data-tinan' : ''}>
        ${t.loai === 'doi_tac' ? `<p class="mv-qc">Quảng cáo, đối tác đã kiểm duyệt: ${esc(t.doi_tac || '')}</p>` : ''}
        <p class="mv-nho">${esc(ddmmyy(tuISO(t.ngay)))}${t.cay && t.cay.length ? ', ' + t.cay.map((k) => DL.cay[k] ? DL.cay[k].ten.toLowerCase() : k).join(', ') : ''}</p>
        <h3>${esc(t.tieu_de)}</h3><p>${esc(t.tom_tat)}</p>
        ${t.nguon ? `<p class="mv-nguon">Nguồn: ${t.link ? `<a href="${esc(t.link)}" target="_blank" rel="noopener">${esc(t.nguon)}</a>` : esc(t.nguon)}</p>` : ''}
        <div class="mv-tin-nut"><button type="button" class="mv-lien" data-doctin="${i}">🔊 Đọc to</button><button type="button" class="mv-lien" data-chiase="${i}">📤 Chia sẻ</button></div>
      </article>`).join('') + (tin.length > 3 ? '<button type="button" class="nut nut-nho" data-xemtin>Xem thêm tin</button>' : '')
      : '<p class="trong mv-trong">Chưa có bản tin mới.</p>'}
      <div class="mv-hoi">
        <h3>Lịch tập huấn, hội thảo đầu bờ</h3>
        ${sk.length ? `<ul>${sk.map((s) => `<li><b>${esc(ddmmyy(tuISO(s.ngay)))}${s.gio ? ', ' + esc(s.gio) : ''}</b>: ${esc(s.tieu_de)}${s.dia_diem ? ` tại ${esc(s.dia_diem)}` : ''}</li>`).join('')}</ul>` : '<p class="mv-nho">Chưa có lịch mới. Nhóm Bản Xanh AI sẽ đăng lịch ở đây khi xã, HTX tổ chức.</p>'}
        <h3>Cần hỏi cán bộ?</h3>
        <p class="mv-nho">Khám cây xong, bấm “Gửi cán bộ xem” để gửi ảnh và kết quả qua Zalo cho cán bộ khuyến nông xã. Cần chuyên gia xem kỹ hơn thì dùng dịch vụ tư vấn ở mục Sổ vườn.</p>
      </div></section>`;
  }
  const tinSo = (i) => (BT && BT.tin || []).slice().sort((a, b) => (a.ngay < b.ngay ? 1 : -1))[i];

  function ve() {
    const man = $('man-mua'); if (!man) return;
    if (!DL) { man.innerHTML = '<p class="mv-nho">Đang tải lịch mùa vụ…</p>'; Promise.all([napDL, napBT]).then(() => { if (DL) ve(); else man.innerHTML = '<p class="trong mv-trong">Chưa tải được lịch mùa vụ. Kiểm tra kết nối mạng rồi mở lại.</p>'; }); return; }
    const d = homNay();
    const ds = dsMV();
    const dang = ds.filter((m) => !m.ketThuc), xong = ds.filter((m) => m.ketThuc).sort((a, b) => (a.ketThuc < b.ketThuc ? 1 : -1));
    man.innerHTML = `
      <h1 class="tieu-de-man">Mùa vụ</h1>
      <p class="bd-stamp">${esc(DL.trang_thai)}. Mốc thời vụ chỉ để tham khảo.${raISO(d)!==raISO(new Date())?' Đang xem ngày mô phỏng.':''}</p>
      <p class="phu">${esc(THU[d.getDay()])}, ngày ${esc(ddmmyy(d))}. Việc cần làm, thời tiết và bản tin cho ruộng, vườn nhà mình.</p>
      ${((window.BanXanhTienIch || {}).htmlBanner || (() => ''))(d)}
      ${veKhamLai(d)}
      <section class="mv-khoi" aria-labelledby="tdCuaToi"><div class="mv-td-hang"><h2 id="tdCuaToi">Ruộng, vườn của tôi</h2>${dang.length ? '<button type="button" class="mv-lien" data-moform>➕ Thêm</button>' : ''}</div>
        ${dang.length ? dang.map((m) => veMotMV(m, d)).join('') : '<p class="trong mv-trong">Chưa theo dõi ruộng, vườn nào. Chọn một cây ở mục “Mùa này” bên dưới, hoặc bấm nút dưới đây, để app nhắc việc theo từng ngày.</p><button type="button" class="nut chinh" data-moform>➕ Theo dõi ruộng, vườn đầu tiên</button>'}
        <div id="mvFormO"></div>
      </section>
      ${((window.BanXanhMoPhong || {}).htmlKhoi || (() => ''))(DL)}
      ${veThoiTietKhung()}
      ${veMuaNay(d)}
      ${veBanTin(d)}
      ${xong.length ? `<section class="mv-khoi" aria-labelledby="tdXong"><h2 id="tdXong">Các vụ đã xong</h2>${xong.map((m) => veTongKet(m)).join('')}</section>` : ''}
      <p class="mv-nho mv-chan">Lịch chăm sóc tổng hợp từ khung thời vụ, quy trình kỹ thuật của ngành nông nghiệp; ${esc(DL.trang_thai.charAt(0).toLowerCase() + DL.trang_thai.slice(1))}. Ruộng thực tế có thể sớm hoặc muộn vài ngày. Lượng phân, thuốc theo nhãn bao bì và hướng dẫn của cán bộ. Mọi ghi chép chỉ lưu trên điện thoại này.</p>`;
    man.querySelectorAll('[data-gg]').forEach((a) => {
      const mv = ds.find((m) => String(m.id) === a.dataset.gg); if (!mv) return;
      const sk = suKienMV(mv, d).find((s) => s.lap);
      if (sk) a.href = linkGoogle(sk.td, sk.nd, sk.ngay, sk.lap);
    });
    napThoiTiet().then(veThoiTiet);
  }

  function moForm(cay, vu) {
    const o = $('mvFormO'); if (!o) return;
    o.innerHTML = veFormThem(cay, vu); goiYNgay();
    o.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ================== SỰ KIỆN MÀN MÙA VỤ ==================
  function ganSuKien() {
    const man = $('man-mua'); if (!man) return;
    man.addEventListener('click', (ev) => {
      const t = ev.target;
      const them = t.closest('[data-them]'); if (them) { moForm(them.dataset.them, them.dataset.vu); return; }
      if (t.closest('[data-moform]')) { moForm(); return; }
      if (t.closest('[data-dongform]')) { $('mvFormO').innerHTML = ''; return; }
      const kham = t.closest('[data-kham]');
      if (kham) {
        const b = cau(); if (b.moMan) b.moMan('man-kham');
        const r = document.querySelector(`input[name=cay][value="${kham.dataset.kham}"]`);
        if (r) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }
        setTimeout(() => { const n = $('nutChup'); if (n) { n.scrollIntoView({ behavior: 'smooth', block: 'center' }); n.classList.add('nhay'); setTimeout(() => n.classList.remove('nhay'), 2400); } }, 80);
        return;
      }
      const lich = t.closest('[data-lich]');
      if (lich) {
        const mv = dsMV().find((m) => String(m.id) === lich.dataset.lich); if (!mv) return;
        const sk = suKienMV(mv, homNay());
        taiFile(`Lich_${mv.cay}_${raISO(homNay())}.ics`, taoICS(sk), 'text/calendar;charset=utf-8');
        thongBao('Đã tải lịch. Mở tệp vừa tải để thêm vào lịch điện thoại; đến ngày, điện thoại sẽ tự nhắc.');
        return;
      }
      const ket = t.closest('[data-ket]');
      if (ket) {
        if (!confirm('Kết thúc vụ này và xem tổng kết?')) return;
        const ds = dsMV(), mv = ds.find((m) => String(m.id) === ket.dataset.ket); if (!mv) return;
        mv.ketThuc = raISO(homNay()); luuMV(ds); ve(); veHomNay();
        setTimeout(() => { const o = document.querySelector(`.mv-tong-ket[data-mvid="${mv.id}"]`); if (o) o.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50);
        return;
      }
      const ns = t.closest('[data-ns]');
      if (ns) {
        const v = parseFloat($('ns' + ns.dataset.ns).value);
        if (!(v > 0)) { thongBao('Nhập năng suất, ví dụ 200 (kg/sào).'); return; }
        const ds = dsMV(), mv = ds.find((m) => String(m.id) === ns.dataset.ns); if (!mv) return;
        mv.nangSuat = v; luuMV(ds); ve(); return;
      }
      const vm = t.closest('[data-vumoi]');
      if (vm) { const mv = dsMV().find((m) => String(m.id) === vm.dataset.vumoi); if (mv) { moForm(mv.cay, mv.vu); setTimeout(() => { if ($('mvTen')) $('mvTen').value = mv.ten || ''; if ($('mvDt')) $('mvDt').value = mv.dt || ''; }, 0); } return; }
      const xoa = t.closest('[data-xoamv]');
      if (xoa) { if (confirm('Xóa ruộng, vườn này và các việc đã đánh dấu?')) { luuMV(dsMV().filter((m) => String(m.id) !== xoa.dataset.xoamv)); ve(); veHomNay(); } return; }
      const bq = t.closest('[data-boqua]');
      if (bq) { ghiLuu(K_KL, dsKL().filter((k) => String(k.id) !== bq.dataset.boqua)); ve(); capNhatNhanNav(); veHomNay(); return; }
      if (t.closest('[data-vitri]')) { layViTri(); return; }
      if (t.closest('[data-xemtin]')) { man.querySelectorAll('[data-tinan]').forEach((a) => { a.hidden = false; }); t.closest('[data-xemtin]').remove(); return; }
      const dt = t.closest('[data-doctin]');
      if (dt) { docTin(tinSo(+dt.dataset.doctin)); return; }
      const cs = t.closest('[data-chiase]');
      if (cs) { chiaSeTin(tinSo(+cs.dataset.chiase)); }
    });
    man.addEventListener('change', (ev) => {
      const t = ev.target;
      if (t.id === 'mvCay') {
        const o = $('mvFormO'); const ten = $('mvTen').value, dt = $('mvDt').value;
        o.innerHTML = veFormThem(t.value); $('mvTen').value = ten; $('mvDt').value = dt; goiYNgay(); return;
      }
      if (t.id === 'mvVu') { $('mvNgay').value = ''; goiYNgay(); return; }
      if (t.dataset.viec) {
        const [id, k] = t.dataset.viec.split('|');
        const ds = dsMV(), mv = ds.find((m) => String(m.id) === id); if (!mv) return;
        mv.xong = mv.xong || {};
        if (t.checked) mv.xong[k] = raISO(homNay()); else delete mv.xong[k];
        luuMV(ds); veHomNay();
        const o = t.closest('.mv-viec'); const con = o.querySelectorAll('input:not(:checked)').length;
        o.querySelector('.mv-nho').textContent = `Việc cần làm ${con ? `(còn ${con})` : '(đã xong hết)'}`;
        if (!con) thongBao('Đã xong hết việc của giai đoạn này. Giỏi quá!');
        return;
      }
      if (t.dataset.xanh) {
        const ds = dsMV(), mv = ds.find((m) => String(m.id) === t.dataset.xanh); if (!mv) return;
        mv.khongHoaHoc = t.checked; luuMV(ds); ve();
        if (t.checked) thongBao('Chúc mừng! Ruộng, vườn nhà mình nhận huy hiệu Vườn xanh.');
        return;
      }
      if (t.dataset.chinh) {
        const ds = dsMV(), mv = ds.find((m) => String(m.id) === t.dataset.chinh); if (!mv) return;
        const vu = DL.cay[mv.cay].vu[mv.vu], i = +t.value, tu = i ? vu.giai_doan[i - 1].den + 1 : 0;
        const nTho = cach(tuISO(mv.ngay), homNay());
        mv.lech = (tu + 1) - nTho; luuMV(ds); ve(); veHomNay();
        thongBao(`Đã chỉnh: ruộng đang ${vu.giai_doan[i].ten.toLowerCase()}. Các mốc sau tính lại theo đó.`);
      }
    });
    man.addEventListener('submit', (ev) => {
      if (ev.target.id !== 'formMV') return;
      ev.preventDefault();
      const cay = $('mvCay').value, c = DL.cay[cay];
      const mv = { id: Date.now(), cay, vu: c.lau_nam ? 'vuon' : $('mvVu').value, ten: $('mvTen').value.trim(), dt: $('mvDt').value,
        ngay: c.lau_nam ? null : $('mvNgay').value, tao: raISO(homNay()), lech: 0, xong: {}, kham: 0, ketThuc: null, nangSuat: null };
      if (!c.lau_nam) {
        if (!mv.ngay) { thongBao('Chọn ngày gieo trồng.'); return; }
        const kc = cach(homNay(), tuISO(mv.ngay));
        if (kc > 90) { thongBao('Ngày gieo trồng còn quá xa (hơn 3 tháng). Chọn lại ngày.'); return; }
        if (-kc > c.vu[mv.vu].tong + 60) { thongBao('Ngày này đã qua quá lâu so với thời gian của vụ. Chọn lại ngày.'); return; }
      }
      const ds = dsMV(); ds.push(mv);
      if (!luuMV(ds)) { thongBao('Bộ nhớ điện thoại đầy, chưa lưu được.'); return; }
      ve(); veHomNay();
      thongBao('Đã bắt đầu theo dõi. Bấm “Thêm cả vụ vào lịch điện thoại” để được nhắc việc.');
      setTimeout(() => { const o = document.querySelector(`.mv-o[data-mvid="${mv.id}"]`); if (o) o.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50);
    });
  }

  function layViTri() {
    if (!navigator.geolocation) { thongBao('Điện thoại không cho lấy vị trí. Dự báo đang dùng khu vực ' + TEN_XA + '.'); return; }
    if(!confirm('Dùng vị trí làm tròn để hỏi dự báo từ Open-Meteo? Vị trí sẽ được lưu trên máy cho các lần xem thời tiết sau. Bản đồ cộng đồng không sử dụng thông tin này.'))return;
    thongBao('Đang lấy vị trí…');
    navigator.geolocation.getCurrentPosition((p) => {
      ghiLuu(K_VT, { lat: Math.round(p.coords.latitude * 100) / 100, lon: Math.round(p.coords.longitude * 100) / 100, ten: 'Vị trí của bà con' });
      napThoiTiet(true).then((tt) => { veThoiTiet(tt); thongBao(tt?'Đã cập nhật dự báo theo vị trí của bà con.':'Chưa tải được dự báo mới.'); });
    }, () => thongBao('Chưa lấy được vị trí. Dự báo vẫn dùng khu vực ' + TEN_XA + '.'), { timeout: 10000, maximumAge: 3600000 });
  }

  function docTin(t) {
    if (!t) return;
    if (!('speechSynthesis' in window)) { thongBao('Điện thoại chưa hỗ trợ đọc to.'); return; }
    const giong = speechSynthesis.getVoices().find((v) => /^vi/i.test(v.lang));
    if (!giong) { thongBao('Điện thoại chưa có giọng đọc tiếng Việt. Cài thêm trong phần Cài đặt, mục Chuyển văn bản thành giọng nói.'); return; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(`${t.tieu_de}. ${t.tom_tat}`); u.lang = 'vi-VN'; u.voice = giong; u.rate = 0.95;
    speechSynthesis.speak(u);
  }
  async function chiaSeTin(t) {
    if (!t) return;
    const chu = `${t.tieu_de}\n${t.tom_tat}${t.nguon ? `\nNguồn: ${t.nguon}` : ''}${t.link ? `\n${t.link}` : ''}\n(Bản tin nông vụ Bản Xanh AI: ${DIA_CHI()})`;
    try { if (navigator.share) { await navigator.share({ title: t.tieu_de, text: chu }); return; } } catch (err) { if (err && err.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(chu); thongBao('Đã chép bản tin. Dán vào nhóm Zalo của thôn để chia sẻ.'); } catch (err) { thongBao('Chưa chép được, hãy thử lại.'); }
  }

  // ================== Ô "HÔM NAY" Ở MÀN KHÁM CÂY + NHÃN TRÊN THANH DƯỚI ==================
  function veHomNay() {
    const o = $('homNayKham'); if (!o || !DL) return;
    const d = homNay(), dang = dsMV().filter((m) => !m.ketThuc);
    const denHan = dsKL().filter((k) => !k.xong && cach(d, tuISO(k.ngayHen)) <= 0).length;
    let chinh;
    if (dang.length) {
      const m = dang[0], gd = giaiDoan(m, d), c = DL.cay[m.cay];
      const con = gd.g && gd.g.viec ? gd.g.viec.filter((v, i) => !(m.xong || {})[`${gd.khoa}:${i}`]).length : 0;
      const trang = gd.lauNam ? gd.g.ten : gd.chuanBi ? `${gd.g.ten}, còn ${gd.conNgay} ngày` : gd.xong ? 'đến lúc thu hoạch' : `ngày thứ ${gd.n}, ${gd.g.ten.toLowerCase()}`;
      chinh = `<span class="hn-icon" aria-hidden="true">${c.icon}</span><span class="hn-chu"><b>${esc(tenMV(m))}: ${esc(trang)}</b><span>${con ? `Còn ${con} việc cần làm` : 'Đã làm xong việc của giai đoạn này'}${dang.length > 1 ? `; và ${dang.length - 1} ruộng, vườn khác` : ''}</span></span>`;
    } else {
      const mn = muaNay(d).filter((x) => x.dong[0].loai !== 'nghi');
      const thu = mn.filter((x) => x.dong[0].loai === 'thu').map((x) => x.c.ten.toLowerCase());
      const sap = mn.filter((x) => x.dong[0].loai === 'sap' || x.dong[0].loai === 'trong').map((x) => x.c.ten.toLowerCase());
      const cau1 = [thu.length ? `${thu.join(', ')} đang thu hoạch` : '', sap.length ? `${sap.join(', ')} ${mn.find((x) => x.dong[0].loai === 'trong') ? 'đang vào vụ' : 'sắp vào vụ'}` : ''].filter(Boolean).join('; ');
      chinh = `<span class="hn-icon" aria-hidden="true">📅</span><span class="hn-chu"><b>Tháng ${d.getMonth() + 1}: ${esc(cau1 || 'xem việc chăm sóc theo mùa')}</b><span>Theo dõi ruộng, vườn nhà mình để được nhắc việc từng ngày</span></span>`;
    }
    const cl = ((window.BanXanhTienIch || {}).dongHomNay || (() => ''))(d);
    o.innerHTML = `<button type="button" class="hom-nay" data-sang-mua>${chinh}${cl}${denHan ? `<span class="hn-kl">🔁 ${denHan} cây đến hạn khám lại</span>` : ''}<span class="hn-mo">Xem việc</span></button>`;
  }
  function capNhatNhanNav() {
    const nut = document.querySelector('nav.duoi button[data-man=man-mua]'); if (!nut) return;
    const n = dsKL().filter((k) => !k.xong && cach(homNay(), tuISO(k.ngayHen)) <= 0).length;
    let s = nut.querySelector('.nhan-so');
    if (!n) { if (s) s.remove(); return; }
    if (!s) { s = document.createElement('span'); s.className = 'nhan-so'; nut.appendChild(s); }
    s.textContent = n; s.setAttribute('aria-label', `${n} cây đến hạn khám lại`);
  }
  document.addEventListener('click', (ev) => {
    if(ev.target.closest('[data-bx-reset-vt]')){
      try{localStorage.removeItem(K_VT);localStorage.removeItem(K_TT);}catch(_){thongBao('Chưa xóa được vị trí trên máy.');return;}
      ve();thongBao('Đã chuyển về dự báo khu vực xã.');return;
    }
    if (ev.target.closest('[data-sang-mua]')) { const b = cau(); if (b.moMan) b.moMan('man-mua'); }
  });

  // ================== KHỞI ĐỘNG ==================
  ganSuKien();
  Promise.all([napDL, napBT]).then(() => {
    veHomNay(); capNhatNhanNav();
    if ($('man-mua') && $('man-mua').classList.contains('hien')) ve();
    napThoiTiet();   // tải sẵn dự báo khi có mạng, để mở mục Mùa vụ là thấy ngay
  });
  window.BanXanhMuaVu = { ve, veHomNay, muaNay: (d) => muaNay(d || homNay()), giaiDoan, goiYThoiTiet, taoICS, suKienMV, homNay,
    // dùng chung cho tien_ich.js (cách ly, nghe việc hôm nay)
    DL: () => DL, dsMV, tenMV, napThoiTiet, ngayTT, taiFile, linkGoogle, napXong: Promise.all([napDL, napBT]),
    capNhat: () => { veHomNay(); if ($('man-mua') && $('man-mua').classList.contains('hien')) ve(); } };
})();
