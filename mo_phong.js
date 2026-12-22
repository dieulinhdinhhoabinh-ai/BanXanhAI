/* Bản Xanh AI – Mô phỏng cây lớn lên theo giai đoạn (hình minh họa, không theo tỉ lệ thật).
   Cây nào có ảnh trong img/giai_doan (ảnh minh họa tạo bằng AI) thì dùng ảnh; chưa có hoặc tải lỗi thì dùng hình vẽ bằng mã bên dưới.
   Giai đoạn, số ngày lấy từ mua_vu.json (cùng lịch với mục Mùa vụ).
   1. Trong mỗi ruộng đang theo dõi: hình cây ở ngày hôm nay.
   2. Khối "Cây lớn lên thế nào?": chọn cây, kéo thanh trượt hoặc bấm ▶ để xem cây thay đổi. */
(function () {
  'use strict';

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lerp = (a, b, t) => a + (b - a) * t;
  const kep = (x, a, b) => Math.max(a, Math.min(b, x));
  const r1 = (x) => Math.round(x * 10) / 10;
  function tron(c1, c2, t) {                       // trộn hai màu #rrggbb
    const a = parseInt(c1.slice(1), 16), b = parseInt(c2.slice(1), 16);
    const k = (s) => Math.round(lerp((a >> s) & 255, (b >> s) & 255, kep(t, 0, 1)));
    return '#' + ((1 << 24) | (k(16) << 16) | (k(8) << 8) | k(0)).toString(16).slice(1);
  }
  function ngauNhien(hat) {                        // số ngẫu nhiên cố định theo hạt, để hình không nhảy
    let s = hat >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  let soId = 0;

  // Mô tả ngắn cho các giai đoạn chưa có mô tả trong lịch (chỉ để bà con hình dung)
  const MO_TA = {
    ngo: { moc: 'Hạt nảy mầm, cây con mới có 1–3 lá.', cay_con: 'Cây con ra thêm lá, rễ bắt đầu ăn sâu.', xoan_non: 'Cây lớn nhanh, lá xoắn ở ngọn; bắp non đang hình thành bên trong.',
      tro_co: 'Cờ trổ ở ngọn, bắp phun râu để nhận phấn.', chin: 'Hạt cứng dần, râu và lá bi khô, cây ngả vàng.' },
    mia: { nay_mam: 'Mầm mọc lên từ mắt hom dưới đất.', de_nhanh: 'Từ gốc mọc thêm nhiều nhánh, khóm mía rậm dần.',
      vuon_long: 'Thân vươn cao nhanh, mỗi đốt dài ra; lá già dưới gốc khô dần.', chin: 'Thân cứng, ngọt; lá ngọn ngắn lại, lá dưới khô nhiều.' },
    cam: { thu_hoach: 'Quả chuyển màu vàng cam, đủ chín thì hái.', sau_thu: 'Hái xong, cây nghỉ, cần tỉa cành và bón phục hồi.',
      ra_hoa: 'Cây ra lộc non và nở hoa trắng.', dau_qua: 'Hoa rụng cánh, quả non nhỏ bằng hạt đậu.', mua_mua: 'Mùa mưa, cây ra lộc hè; quả lớn dần.',
      qua_lon: 'Quả to dần, vỏ còn xanh; cây ra lộc thu.' },
    chanh: { nghi: 'Cây nghỉ, tỉa bớt cành già, cành sâu.', ra_hoa: 'Cây ra lộc non và nở hoa trắng.', dau_qua: 'Hoa rụng cánh, quả non bắt đầu lớn.',
      thu_ro: 'Mùa mưa, quả lớn đều, thu hoạch rộ.', loc_thu: 'Cây ra lộc thu, nuôi lứa quả cuối vụ.' }
  };

  // ================== NỀN ==================
  function nen(id, kieu) {
    const dat = kieu === 'mia' ? '#8B6A45' : '#7A5C3A';
    return `<defs><linearGradient id="tr${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#DDF2FF"/><stop offset="1" stop-color="#F4FBEF"/></linearGradient></defs>
      <rect width="240" height="170" fill="url(#tr${id})"/>
      <path d="M0 112 Q40 92 80 106 T160 100 T240 106 V140 H0Z" fill="#CFE9C4"/>
      <rect y="132" width="240" height="38" fill="${dat}"/>`;
  }

  // ================== LÚA ==================
  const LUA = [[22, 30], [30, 66], [66, 100], [100, 110], [110, 110]];
  function khomLua(cx, day, H, k, mau, bong, cong, mauBong, dong, hat) {
    const rd = ngauNhien(hat); let s = '';
    const leaf = [], stem = [], top = [];
    for (let i = 0; i < k; i++) {
      const a = (k === 1 ? 0 : (i / (k - 1) - 0.5)) * Math.min(0.9, 0.16 * k) + (rd() - 0.5) * 0.08;
      const h = H * (0.86 + rd() * 0.14);
      const x0 = cx + (i - (k - 1) / 2) * 1.6, tx = x0 + Math.sin(a) * h, ty = day - Math.cos(a) * h;
      stem.push(`<path d="M${r1(x0)} ${day} Q${r1(x0 + Math.sin(a) * h * 0.4)} ${r1(day - h * 0.5)} ${r1(tx)} ${r1(ty)}" stroke="${mau}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`);
      [0.38, 0.62].forEach((f, j) => {
        const bx = lerp(x0, tx, f), by = lerp(day, ty, f), ben = (j ? -1 : 1) * (a >= 0 ? 1 : -1), L = h * 0.5;
        leaf.push(`<path d="M${r1(bx)} ${r1(by)} Q${r1(bx + ben * L * 0.5)} ${r1(by - L * 0.7)} ${r1(bx + ben * L * 0.85)} ${r1(by - L * 0.25)}" stroke="${mau}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`);
      });
      if (dong > 0) top.push(`<ellipse cx="${r1(lerp(x0, tx, 0.74))}" cy="${r1(lerp(day, ty, 0.74))}" rx="${r1(1.3 + dong * 1.4)}" ry="${r1(3 + dong * 3)}" fill="${tron(mau, '#2F7A2C', 0.4)}" transform="rotate(${r1(a * 57)} ${r1(lerp(x0, tx, 0.74))} ${r1(lerp(day, ty, 0.74))})"/>`);
      if (bong > 0) {                                  // bông lúa: thẳng khi mới trỗ, cong xuống khi chín
        const L = 26 * bong, dir = a >= 0 ? 1 : -1;
        const p1x = tx + Math.sin(a) * L * 0.6, p1y = ty - Math.cos(a) * L * 0.6;
        const p2x = tx + Math.sin(a) * L * 0.5 + dir * L * 0.55 * cong, p2y = ty - Math.cos(a) * L * (1 - cong * 1.2);
        top.push(`<path d="M${r1(tx)} ${r1(ty)} Q${r1(p1x)} ${r1(p1y)} ${r1(p2x)} ${r1(p2y)}" stroke="${mauBong}" stroke-width="1.3" fill="none"/>`);
        for (let g = 1; g <= 7; g++) {
          const t = g / 7.5, u = 1 - t;
          const gx = u * u * tx + 2 * u * t * p1x + t * t * p2x, gy = u * u * ty + 2 * u * t * p1y + t * t * p2y;
          top.push(`<ellipse cx="${r1(gx + (g % 2 ? 1.6 : -1.6))}" cy="${r1(gy)}" rx="1.7" ry="1.1" fill="${mauBong}"/>`);
          if (cong < 0.2 && g % 3 === 0) top.push(`<circle cx="${r1(gx)}" cy="${r1(gy)}" r="0.9" fill="#FFFFFF"/>`);
        }
      }
    }
    s += stem.join('') + leaf.join('') + top.join('');
    return s;
  }
  function veLua(id, s, q) {
    const H = lerp(LUA[s][0], LUA[s][1], q);
    const k = s === 0 ? 1 + Math.round(q) : s === 1 ? 2 + Math.round(q * 5) : 7;
    const mau = s === 4 ? tron('#3F9A38', '#C9B23E', q) : '#3F9A38';
    const bong = s === 3 ? 0.25 + 0.75 * q : s === 4 ? 1 : 0;
    const cong = s === 4 ? 0.35 + 0.65 * q : 0;
    const mauBong = s === 4 ? tron('#A9C64C', '#E2B13C', q) : '#B9D86A';
    const dong = s === 2 ? q : 0;
    const nuoc = s < 4 || q < 0.5;
    let o = nen(id, 'lua');
    o += nuoc ? `<rect y="128" width="240" height="12" fill="#9FD3E6" opacity=".85"/><path d="M10 133h30M90 136h26M170 132h34" stroke="#E6F6FB" stroke-width="1.2"/>`
      : `<path d="M20 140l12 6 8-4M110 142l9 5 10-3M190 139l8 6" stroke="#5E4429" stroke-width="1" fill="none"/>`;
    [[48, 0.88, 11], [120, 1, 23], [192, 0.92, 37]].forEach(([x, sc, h]) => { o += khomLua(x, 132, H * sc, k, mau, bong, cong, mauBong, dong, h); });
    return o;
  }

  // ================== NGÔ ==================
  const NGO = [[9, 20], [20, 44], [44, 112], [112, 122], [122, 122]], LA_NGO = [[1, 3], [3, 6], [6, 11], [11, 11], [11, 11]];
  function cayNgo(cx, day, H, n, s, q, hat) {
    const rd = ngauNhien(hat); let o = '';
    const than = s === 4 ? tron('#4C9A3A', '#B9A55A', q) : '#4C9A3A';
    o += `<path d="M${cx} ${day} L${cx} ${r1(day - H)}" stroke="${than}" stroke-width="${r1(kep(H / 22, 1.4, 5))}" stroke-linecap="round"/>`;
    for (let i = 0; i < n; i++) {
      const f = (i + 0.6) / (n + 0.4), y = day - H * (0.08 + 0.82 * f), ben = i % 2 ? 1 : -1;
      const L = kep(H * (0.42 - 0.12 * f) + 6, 6, 52) * (0.9 + rd() * 0.2);
      const kho = s === 4 ? kep(q * 1.4 - f * 0.6, 0, 1) : 0;
      const mau = tron('#4FA63F', '#C2A15A', kho);
      const ex = cx + ben * L, ey = y + L * 0.32;
      o += `<path d="M${cx} ${r1(y)} Q${r1(cx + ben * L * 0.55)} ${r1(y - L * 0.38)} ${r1(ex)} ${r1(ey)} Q${r1(cx + ben * L * 0.5)} ${r1(y - L * 0.22)} ${cx} ${r1(y + 3)}Z" fill="${mau}"/>`;
    }
    if (s >= 3) {                                     // cờ ngô và bắp
      const c = s === 3 ? q : 1, ty = day - H, mc = s === 4 ? '#C9B07A' : '#E2CF7E';
      for (let j = -3; j <= 3; j++) o += `<path d="M${cx} ${r1(ty + 2)} q${r1(j * 3.2 * c)} ${r1(-9 * c)} ${r1(j * 5 * c)} ${r1(-14 * c + Math.abs(j) * 2)}" stroke="${mc}" stroke-width="1.3" fill="none"/>`;
      const by = day - H * 0.5, sz = s === 3 ? 0.6 + 0.4 * q : 1;
      const bap = s === 4 ? tron('#86B957', '#D9C48A', q) : '#86B957';
      o += `<ellipse cx="${r1(cx + 6)}" cy="${r1(by)}" rx="${r1(4.4 * sz)}" ry="${r1(11 * sz)}" fill="${bap}" transform="rotate(22 ${r1(cx + 6)} ${r1(by)})"/>`;
      const rau = s === 4 ? '#6B4A2E' : '#C9764F';
      for (let j = 0; j < 5; j++) o += `<path d="M${r1(cx + 10)} ${r1(by - 9 * sz)} q${r1(2 + j)} ${r1(-4 - j)} ${r1(5 + j * 1.5)} ${r1(-2 + j)}" stroke="${rau}" stroke-width=".9" fill="none"/>`;
    }
    return o;
  }
  function veNgo(id, s, q) {
    const H = lerp(NGO[s][0], NGO[s][1], q), n = Math.round(lerp(LA_NGO[s][0], LA_NGO[s][1], q));
    let o = nen(id, 'ngo');
    o += `<path d="M0 134h240" stroke="#6A4F31" stroke-width="2"/>`;
    o += cayNgo(80, 133, H, n, s, q, 5) + cayNgo(160, 133, H * 0.94, n, s, q, 9);
    return o;
  }

  // ================== MÍA ==================
  function laMia(x, y, L, mau, rd, so) {
    let o = '';
    for (let i = 0; i < so; i++) {
      const ben = i % 2 ? 1 : -1, l = L * (0.7 + rd() * 0.4), g = 0.25 + rd() * 0.5;
      o += `<path d="M${r1(x)} ${r1(y)} Q${r1(x + ben * l * g)} ${r1(y - l * 0.9)} ${r1(x + ben * l * (0.5 + g))} ${r1(y - l * 0.35)}" stroke="${mau}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
    }
    return o;
  }
  function veMia(id, s, q, goc) {
    const rd = ngauNhien(41); let o = nen(id, 'mia');
    if (s <= 1) {                                    // cắt ngang lớp đất cho dễ nhìn: hom mía (trồng mới) hoặc gốc mía vụ trước (mía gốc)
      o += `<rect y="132" width="240" height="38" fill="#9C7A52"/><path d="M0 132h240" stroke="#6A4F31" stroke-width="2"/>`;
      if (goc) [92, 104, 116, 128, 140, 152].forEach((x, i) => { o += `<rect x="${x - 3}" y="${i % 2 ? 127 : 129}" width="6" height="${i % 2 ? 26 : 24}" rx="1.5" fill="#A0704A"/><path d="M${x - 3} ${i % 2 ? 127 : 129}h6" stroke="#E8D2A6" stroke-width="1.4"/><path d="M${x} 153l-5 9M${x} 153l4 10" stroke="#E8D9B8" stroke-width=".8"/>`; });
      else {
        o += `<rect x="82" y="148" width="76" height="9" rx="4" fill="#B07A4C"/>`;
        [100, 120, 140].forEach((x) => { o += `<path d="M${x} 148v9" stroke="#7A4E2C" stroke-width="1.4"/><path d="M${x} 157l-4 7M${x} 157l3 8" stroke="#E8D9B8" stroke-width=".8"/>`; });
      }
      const so = s === 0 ? 1 + Math.round(q) : 2 + Math.round(q * 4), h = s === 0 ? lerp(4, 24, q) : lerp(24, 58, q);
      for (let i = 0; i < so; i++) {
        const x = 100 + (i % 3) * 20 + (i > 2 ? 8 : 0), hh = h * (0.8 + rd() * 0.3);
        if (!goc) o += `<path d="M${x} 148 L${x} 132" stroke="#E7F2C8" stroke-width="1.5"/>`;
        o += laMia(x, 132, hh, '#4FA63F', rd, s === 0 ? 2 : 5);
      }
      return o;
    }
    const cao = s === 2 ? lerp(14, 96, q) : 104, tuft = s === 2 ? 40 : 30;
    const mauThan = s === 3 ? tron('#7FA24A', '#8A4B5C', 0.5 + 0.5 * q) : tron('#8DB357', '#9A7A4E', q * 0.4);
    o += `<path d="M0 134h240" stroke="#6A4F31" stroke-width="2"/>`;
    [76, 92, 108, 124, 140, 156, 172].forEach((x, i) => {
      const lech = (i - 3) * 2.2, c = cao * (0.86 + rd() * 0.16), top = 133 - c;
      o += `<path d="M${x} 133 L${r1(x + lech)} ${r1(top)}" stroke="${mauThan}" stroke-width="5" stroke-linecap="round"/>`;
      for (let y = 129; y > top + 4; y -= 11) o += `<path d="M${r1(x + lech * (133 - y) / c - 2.6)} ${y}h5.2" stroke="${tron(mauThan, '#3B2A1E', 0.45)}" stroke-width="1.1"/>`;
      if (s === 3 || q > 0.4) o += `<path d="M${r1(x + lech * 0.3)} ${r1(133 - c * 0.3)} q${i % 2 ? 10 : -10} 6 ${i % 2 ? 14 : -14} 18" stroke="#B99A5E" stroke-width="1.8" fill="none"/>`;
      o += laMia(x + lech, top, tuft, s === 3 ? '#6E9E3E' : '#4FA63F', rd, 5);
    });
    return o;
  }

  // ================== CAM, CHANH ==================
  const CAY_AN_QUA = {
    cam: { thu_hoach: { qua: 12, r: 6.5, mq: '#F39A1E', ro: 1 }, sau_thu: { phan: 1, thua: 1 }, ra_hoa: { loc: 9, hoa: 16 }, dau_qua: { qua: 16, r: 2.4, mq: '#6FAE3A', hoa: 4 },
      mua_mua: { loc: 8, qua: 10, r: 4, mq: '#5FA338', mua: 1 }, qua_lon: { qua: 12, r: 5.6, mq: '#A9C746', loc: 4 } },
    chanh: { nghi: { tia: 1 }, ra_hoa: { loc: 9, hoa: 16 }, dau_qua: { qua: 16, r: 2.4, mq: '#6FAE3A', hoa: 4 },
      thu_ro: { qua: 13, r: 4.6, mq: '#86C53F', mua: 1, ro: 1 }, loc_thu: { loc: 9, qua: 7, r: 4, mq: '#78B83C' } }
  };
  function veCayQua(id, loai, key) {
    const p = (CAY_AN_QUA[loai] || {})[key] || {}, rd = ngauNhien(loai === 'cam' ? 7 : 13);
    let o = nen(id, 'qua');
    o += `<path d="M118 134 C117 118 115 108 112 98 M118 112 C126 104 134 100 142 96 M116 106 C108 100 100 96 92 94" stroke="#7A5232" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    const tan = p.tia ? [[118, 74, 26], [96, 84, 18], [140, 82, 18]] : [[118, 66, 34], [88, 80, 24], [148, 78, 24], [104, 56, 22], [134, 54, 22]];
    tan.forEach(([x, y, r]) => { o += `<circle cx="${x}" cy="${y}" r="${r}" fill="#3F8D3A"/>`; });
    tan.forEach(([x, y, r]) => { o += `<circle cx="${x - r * 0.25}" cy="${y - r * 0.3}" r="${r * 0.55}" fill="#4FA246" opacity=".8"/>`; });
    if (p.tia) [[92, 70], [146, 68], [120, 44]].forEach(([x, y]) => { o += `<path d="M${x} ${y}l${x < 118 ? -6 : 6} -6" stroke="#7A5232" stroke-width="2.4" stroke-linecap="round"/><circle cx="${x + (x < 118 ? -6 : 6)}" cy="${y - 6}" r="1.6" fill="#E8D2A6"/>`; });
    const diem = (n) => Array.from({ length: n }, () => { const t = tan[Math.floor(rd() * tan.length)], a = rd() * 6.28, d = Math.sqrt(rd()) * t[2] * 0.82; return [t[0] + Math.cos(a) * d, t[1] + Math.sin(a) * d]; });
    diem(p.loc || 0).forEach(([x, y]) => { o += `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="4.2" ry="2.4" fill="#A6DC6B" transform="rotate(${Math.round(rd() * 180)} ${r1(x)} ${r1(y)})"/>`; });
    diem(p.hoa || 0).forEach(([x, y]) => { o += `<circle cx="${r1(x)}" cy="${r1(y)}" r="2.6" fill="#FFFFFF"/><circle cx="${r1(x)}" cy="${r1(y)}" r="0.9" fill="#F2C94C"/>`; });
    diem(p.qua || 0).forEach(([x, y]) => { o += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${p.r}" fill="${p.mq}"/>${p.r > 3 ? `<circle cx="${r1(x - p.r * 0.35)}" cy="${r1(y - p.r * 0.35)}" r="${r1(p.r * 0.3)}" fill="#FFFFFF" opacity=".45"/>` : ''}`; });
    if (p.mua) for (let i = 0; i < 18; i++) { const x = 8 + rd() * 224, y = 6 + rd() * 100; o += `<path d="M${r1(x)} ${r1(y)}l-3 8" stroke="#7FB6E0" stroke-width="1.2" stroke-linecap="round"/>`; }
    if (p.ro) o += `<path d="M162 134 l4 -16 h30 l4 16Z" fill="#C79A5B"/><path d="M166 124h30" stroke="#A97B3F"/>` + [170, 178, 186, 193].map((x, i) => `<circle cx="${x}" cy="${116 - (i % 2) * 3}" r="${loai === 'cam' ? 5.5 : 4.4}" fill="${p.mq}"/>`).join('');
    if (p.phan) for (let i = 0; i < 26; i++) o += `<circle cx="${r1(88 + rd() * 60)}" cy="${r1(136 + rd() * 6)}" r="1.2" fill="#F1EDE2"/>`;
    return o;
  }

  // ================== VẼ CHUNG ==================
  function viTri(vu, n) {                            // n: ngày thứ mấy → [giai đoạn, tiến độ trong giai đoạn 0..1]
    const ds = vu.giai_doan; let i = ds.findIndex((g) => n <= g.den); if (i < 0) i = ds.length - 1;
    const tu = i ? ds[i - 1].den + 1 : 0;
    return [i, kep((n - tu) / Math.max(1, ds[i].den - tu), 0, 1)];
  }
  function svg(cay, s, q, nhan, key) {
    const id = ++soId; let ruot;
    if (cay === 'lua') ruot = veLua(id, kep(s, 0, 4), q);
    else if (cay === 'ngo') ruot = veNgo(id, kep(s, 0, 4), q);
    else if (cay === 'mia') ruot = veMia(id, kep(s, 0, 3), q, key === 'goc');
    else ruot = veCayQua(id, cay, key);
    return `<svg viewBox="0 0 240 170" role="img" aria-label="${esc(nhan)}" xmlns="http://www.w3.org/2000/svg">${ruot}</svg>`;
  }
  // ================== ẢNH MINH HỌA TẠO BẰNG AI ==================
  // Thêm cây mới: bỏ ảnh .webp vào img/giai_doan, khai báo ở đây và trong sw.js.
  const ANH = {
    lua: { hoi_xanh: 'lua_1', de_nhanh: 'lua_2', lam_dong: 'lua_3', tro: 'lua_4', chin: 'lua_5' },
    ngo: { moc: 'ngo_1', cay_con: 'ngo_2', xoan_non: ['ngo_3a', 'ngo_3'], tro_co: 'ngo_4', chin: 'ngo_5' },   // giai đoạn có 2 ảnh: chia đều số ngày
    mia: { nay_mam: 'mia_1', nay_mam_goc: 'mia_1_goc', de_nhanh: 'mia_2', vuon_long: 'mia_3', chin: 'mia_4' },   // _goc: riêng cho vụ mía gốc
    cam: { thu_hoach: 'cam_1', sau_thu: 'cam_2', ra_hoa: 'cam_3', dau_qua: 'cam_4', mua_mua: 'cam_5', qua_lon: 'cam_6' },
    chanh: { nghi: 'chanh_1', ra_hoa: 'chanh_2', dau_qua: 'chanh_3', thu_ro: 'chanh_4', loc_thu: 'chanh_5' }
  };
  const HONG = new Set();                            // ảnh tải lỗi → quay về hình vẽ
  function dsTep(cay, key, vuKey) {                  // các ảnh của một giai đoạn, bỏ ảnh tải lỗi
    const b = ANH[cay] || {}, f = (vuKey && b[key + '_' + vuKey]) || b[key] || [];
    return [].concat(f).filter((x) => !HONG.has(x));
  }
  const chiSo = (ds, q) => Math.min(ds.length - 1, Math.floor(q * ds.length));
  const theAnh = (f, nhan, them) => `<img class="mp-anh" src="img/giai_doan/${f}.webp" data-tep="${f}" alt="${esc(nhan)}" width="960" height="720" decoding="async" ${them || ''}>`;
  // Một hình tĩnh: ưu tiên ảnh, không có thì vẽ
  function hinhTinh(cay, g, s, q, nhan, vuKey) {
    const a = dsTep(cay, g.key, vuKey), f = a[chiSo(a, q)];
    if (f) return theAnh(f, nhan, `loading="lazy" data-ve="${esc(JSON.stringify([cay, s, q, nhan, vuKey || g.key]))}"`);
    return svg(cay, s, q, nhan, vuKey || g.key);
  }
  // Hình lớn: chồng ảnh của mọi giai đoạn lên nhau để chuyển êm
  function hinhLon(cay, ds, i, q, nhan, vuKey) {
    const nhom = ds.map((g) => dsTep(cay, g.key, vuKey));
    if (nhom.some((a) => !a.length)) return svg(cay, vuKey ? i : 0, q, nhan, vuKey || ds[i].key);
    const tep = nhom.flat(), k = nhom.slice(0, i).flat().length + chiSo(nhom[i], q);
    return `<div class="mp-lop" role="img" aria-label="${esc(nhan)}" data-i="${k}">${tep.map((f, j) => theAnh(f, '', j === k ? 'data-hien' : '')).join('')}</div><small class="mp-ai">Hình minh họa tạo bằng AI</small>`;
  }
  let henLop = null;
  function doiLop(lop, i, nhan) {                    // cây cao dần: ảnh mới hiện từ gốc lên ngọn
    lop.setAttribute('aria-label', nhan);
    const cu = +lop.dataset.i; if (cu === i) return;
    const a = [...lop.children];
    clearTimeout(henLop);
    a.forEach((e, j) => { e.classList.remove('len', 'xuong'); e.toggleAttribute('data-hien', j === cu); });
    void lop.offsetWidth;
    a[i].classList.add(i > cu ? 'len' : 'xuong');
    lop.dataset.i = i;
    henLop = setTimeout(() => a.forEach((e, j) => { e.classList.remove('len', 'xuong'); e.toggleAttribute('data-hien', j === i); }), 950);
  }
  document.addEventListener('error', (e) => {
    const t = e.target; if (!t || !t.classList || !t.classList.contains('mp-anh')) return;
    HONG.add(t.dataset.tep);
    if (t.closest('.mp-khoi')) veLai(false);
    else if (t.dataset.ve) try { t.outerHTML = svg(...JSON.parse(t.dataset.ve)); } catch (_) { t.remove(); }
  }, true);

  const chuNgay = (cay, vuKey) => cay === 'lua' ? 'cấy' : cay === 'ngo' ? 'gieo' : vuKey === 'goc' ? 'chặt vụ trước' : 'trồng';
  const moTa = (cay, g, vuKey) => (g && g.mo_ta) || (cay === 'mia' && vuKey === 'goc' && g && g.key === 'nay_mam' ? 'Mầm mới mọc lại từ gốc mía vụ trước.' : '') || ((MO_TA[cay] || {})[g && g.key]) || '';

  // 1. Hình trong từng ruộng đang theo dõi (mua_vu.js gọi)
  function htmlRuong(mv, gd) {
    try {
      if (!mv || !gd || gd.chuanBi) return '';
      let h, cap;
      if (gd.lauNam) { h = hinhTinh(mv.cay, gd.g, 0, 0, 'Minh họa vườn: ' + gd.g.ten); cap = `Vườn tháng này trông gần như thế này: <b>${esc(gd.g.ten.toLowerCase())}</b>.`; }
      else if (gd.xong) { const L = gd.vu.giai_doan.length - 1; h = hinhTinh(mv.cay, gd.vu.giai_doan[L], L, 1, 'Minh họa ruộng lúc thu hoạch', mv.vu); cap = 'Ruộng đã đến lúc thu hoạch.'; }
      else {
        const q = kep((gd.n - gd.tu) / Math.max(1, gd.g.den - gd.tu), 0, 1);
        h = hinhTinh(mv.cay, gd.g, gd.i, q, `Minh họa ruộng ngày thứ ${gd.n}: ${gd.g.ten}`, mv.vu);
        cap = `Ruộng ngày thứ ${gd.n} trông gần như thế này: <b>${esc(gd.g.ten.toLowerCase())}</b>.`;
      }
      return `<figure class="mp-ruong">${h}<figcaption><span>${cap}</span><small>Hình minh họa${h.startsWith('<img') ? ' tạo bằng AI' : ''}, không theo tỉ lệ thật. Bấm “Cây lớn lên thế nào?” bên dưới để xem cả vụ.</small></figcaption></figure>`;
    } catch (_) { return ''; }
  }

  // 2. Khối xem cây lớn lên
  const TT = { cay: 'lua', vu: '', n: 20, thang: new Date().getMonth() + 1 };
  let DL = null, hen = null;
  function dsCay() { return DL ? Object.keys(DL.cay).filter((k) => ['lua', 'ngo', 'mia', 'cam', 'chanh'].includes(k)) : []; }
  function vuHienTai() {
    const c = DL.cay[TT.cay]; if (c.lau_nam) return null;
    if (!c.vu[TT.vu]) TT.vu = Object.keys(c.vu)[0];
    return c.vu[TT.vu];
  }
  function khung() {
    const c = DL.cay[TT.cay], vu = vuHienTai();
    let hinh, chu, dai, truot;
    if (!vu) {
      const dau = (g) => g.thang.includes(1) ? 0 : g.thang[0];           // xếp từ tháng 1 đến tháng 12, khớp thanh trượt
      const ds = [...c.theo_thang].sort((a, b) => dau(a) - dau(b)), i = Math.max(0, ds.findIndex((g) => g.thang.includes(TT.thang))), g = ds[i];
      hinh = hinhLon(TT.cay, ds, i, 0, `Minh họa ${c.ten.toLowerCase()} tháng ${TT.thang}: ${g.ten}`);
      chu = `<p class="mp-gd"><b>${esc(g.ten)}</b></p><p class="mv-nho">Tháng ${TT.thang} (giai đoạn này: tháng ${g.thang.join(', ')})</p><p>${esc(moTa(TT.cay, g))}</p>`;
      dai = ds.map((x, j) => `<li><button type="button" data-mpthang="${x.thang[0]}" aria-current="${j === i}">${hinhTinh(TT.cay, x, 0, 0, '')}<span>${esc(x.ten)}</span></button></li>`).join('');
      truot = `<input type="range" id="mpTruot" min="1" max="12" step="1" value="${TT.thang}" aria-label="Tháng trong năm">`;
    } else {
      TT.n = kep(TT.n, 0, vu.tong);
      const [s, q] = viTri(vu, TT.n), g = vu.giai_doan[s], tu = s ? vu.giai_doan[s - 1].den + 1 : 0;
      hinh = hinhLon(TT.cay, vu.giai_doan, s, q, `Minh họa ${c.ten.toLowerCase()} ngày thứ ${TT.n}: ${g.ten}`, TT.vu);
      chu = `<p class="mp-gd"><b>${esc(g.ten)}</b></p><p class="mv-nho">Ngày thứ ${TT.n} sau ${chuNgay(TT.cay, TT.vu)} (giai đoạn này: ngày ${tu}–${g.den})</p><p>${esc(moTa(TT.cay, g, TT.vu))}</p>`;
      dai = vu.giai_doan.map((x, j) => { const a = j ? vu.giai_doan[j - 1].den + 1 : 0, m = Math.round((a + x.den) / 2); return `<li><button type="button" data-mpden="${m}" aria-current="${j === s}">${hinhTinh(TT.cay, x, j, 0.6, '', TT.vu)}<span>${esc(x.ten)}</span></button></li>`; }).join('');
      truot = `<input type="range" id="mpTruot" min="0" max="${vu.tong}" step="1" value="${TT.n}" aria-label="Ngày sau ${chuNgay(TT.cay, TT.vu)}">`;
    }
    const vuNut = vu && Object.keys(c.vu).length > 1 ? `<div class="mp-chon mp-vu" role="group" aria-label="Chọn vụ">${Object.keys(c.vu).map((k) => `<button type="button" data-mpvu="${esc(k)}" aria-pressed="${k === TT.vu}">${esc(c.vu[k].ten)}</button>`).join('')}</div>` : '';
    return `${vuNut}<div class="mp-khung"><div class="mp-hinh">${hinh}</div><div class="mp-chu" aria-live="polite">${chu}</div></div>
      <div class="mp-dieu"><button type="button" class="nut nut-nho" data-mpchay>${hen ? '⏸ Dừng' : '▶ Xem cây lớn'}</button>${truot}</div>
      <ol class="mp-dai">${dai}</ol>`;
  }
  function htmlKhoi(dl) {
    if (dl) DL = dl;
    if (!DL || !dsCay().length) return '';
    if (!DL.cay[TT.cay]) TT.cay = dsCay()[0];
    return `<section class="mv-khoi mp-khoi" aria-labelledby="tdMP"><h2 id="tdMP">🌱 Cây lớn lên thế nào?</h2>
      <p class="mv-nho">Chọn cây, kéo thanh trượt hoặc bấm ▶ để xem cây thay đổi qua từng giai đoạn, theo đúng lịch mùa vụ của app. Hình minh họa, không theo tỉ lệ thật.</p>
      <div class="mp-chon" role="group" aria-label="Chọn cây">${dsCay().map((k) => `<button type="button" data-mpcay="${k}" aria-pressed="${k === TT.cay}">${DL.cay[k].icon || ''} ${esc(DL.cay[k].ten)}</button>`).join('')}</div>
      <div id="mpThan">${khung()}</div></section>`;
  }
  function veLai(chiHinh) {
    const t = document.getElementById('mpThan'); if (!t || !DL) return dung();
    if (chiHinh) {                                     // khi kéo thanh trượt: chỉ thay hình và chữ, giữ thanh trượt đang kéo
      const khuon = document.createElement('template'); khuon.innerHTML = khung(); const tmp = khuon.content;
      const lop = t.querySelector('.mp-lop'), lopMoi = tmp.querySelector('.mp-lop');
      if (lop && lopMoi) {                             // cây có ảnh: giữ ảnh đang có, chỉ chuyển giai đoạn
        t.querySelector('.mp-chu').innerHTML = tmp.querySelector('.mp-chu').innerHTML;
        const nutMoi = tmp.querySelectorAll('.mp-dai button');
        t.querySelectorAll('.mp-dai button').forEach((b, j) => b.setAttribute('aria-current', nutMoi[j].getAttribute('aria-current')));
        doiLop(lop, +lopMoi.dataset.i, lopMoi.getAttribute('aria-label'));
      } else ['.mp-khung', '.mp-dai'].forEach((s) => { const a = t.querySelector(s), b = tmp.querySelector(s); if (a && b) a.replaceWith(b); });
      const nut = t.querySelector('[data-mpchay]'); if (nut) nut.textContent = hen ? '⏸ Dừng' : '▶ Xem cây lớn';
      const tr = t.querySelector('#mpTruot'); if (tr && document.activeElement !== tr) tr.value = DL.cay[TT.cay].lau_nam ? TT.thang : TT.n;
    } else t.innerHTML = khung();
  }
  function dung() { if (hen) { clearInterval(hen); hen = null; } const n = document.querySelector('[data-mpchay]'); if (n) n.textContent = '▶ Xem cây lớn'; }
  function chay() {
    if (hen) return dung();
    const c = DL.cay[TT.cay], vu = vuHienTai();
    if (vu && TT.n >= vu.tong) TT.n = 0;
    const coAnh = !!document.querySelector('#mpThan .mp-lop');
    let le = TT.n;                                     // mỗi giai đoạn chạy lâu như nhau, để giai đoạn ngắn vẫn kịp xem
    hen = setInterval(() => {
      if (vu) {
        const i = viTri(vu, Math.floor(le))[0], tu = i ? vu.giai_doan[i - 1].den + 1 : 0;
        le = Math.min(vu.tong, le + (vu.giai_doan[i].den + 1 - tu) / 12); TT.n = Math.floor(le);
        if (TT.n >= vu.tong) { veLai(true); return dung(); }
      }
      else { TT.thang = TT.thang % 12 + 1; if (TT.thang === new Date().getMonth() + 1) { veLai(true); return dung(); } }
      veLai(true);
    }, c.lau_nam ? (coAnh ? 1100 : 900) : coAnh ? 180 : 140);
    veLai(true);
  }
  document.addEventListener('click', (e) => {
    const t = e.target.closest && e.target.closest('[data-mpcay],[data-mpvu],[data-mpden],[data-mpthang],[data-mpchay]');
    if (!t || !t.closest('.mp-khoi')) return;
    if (t.dataset.mpchay !== undefined) return chay();
    dung();
    if (t.dataset.mpcay) {
      TT.cay = t.dataset.mpcay; TT.vu = '';
      const vu = vuHienTai(); TT.n = vu ? Math.round(vu.giai_doan[0].den / 2) : TT.n;
      document.querySelectorAll('[data-mpcay]').forEach((b) => b.setAttribute('aria-pressed', String(b === t)));
      return veLai(false);
    }
    if (t.dataset.mpvu) { TT.vu = t.dataset.mpvu; return veLai(false); }
    if (t.dataset.mpden) { TT.n = +t.dataset.mpden; return veLai(true); }
    if (t.dataset.mpthang) { TT.thang = +t.dataset.mpthang; return veLai(true); }
  });
  document.addEventListener('input', (e) => {
    if (e.target.id !== 'mpTruot' || !DL) return;
    dung();
    if (DL.cay[TT.cay].lau_nam) TT.thang = +e.target.value; else TT.n = +e.target.value;
    veLai(true);
  });

  const st = document.createElement('style');
  st.textContent = `
.mp-chon{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}
.mp-chon button{border:1.5px solid var(--vien,#C6E5CF);background:#fff;border-radius:99px;padding:6px 13px;font:inherit;font-size:15px;font-weight:600;color:var(--chu,#14261A);cursor:pointer;min-height:40px}
.mp-chon button[aria-pressed="true"]{background:var(--doi,#18A34A);border-color:var(--doi,#18A34A);color:#fff}
.mp-vu{margin-top:-2px}.mp-vu button{font-size:14px;min-height:36px;padding:4px 12px}
.mp-khung{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:14px;align-items:center;background:#fff;border:1px solid var(--vien,#C6E5CF);border-radius:var(--r-vua,14px);padding:10px}
.mp-hinh svg{width:100%;height:auto;display:block;border-radius:10px}
.mp-lop{position:relative;aspect-ratio:4/3;border-radius:10px;overflow:hidden;background:#DCEBC8}
.mp-lop img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0}
.mp-lop img[data-hien]{opacity:1;z-index:1}
.mp-lop img.len,.mp-lop img.xuong{opacity:1;z-index:2;-webkit-mask-size:100% 300%;mask-size:100% 300%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat}
.mp-lop img.len{-webkit-mask-image:linear-gradient(to top,#000 34%,transparent 62%);mask-image:linear-gradient(to top,#000 34%,transparent 62%);animation:mpLen .9s ease-in-out both}
.mp-lop img.xuong{-webkit-mask-image:linear-gradient(to bottom,#000 34%,transparent 62%);mask-image:linear-gradient(to bottom,#000 34%,transparent 62%);animation:mpLen .9s ease-in-out reverse both}
@keyframes mpLen{from{-webkit-mask-position:0 0;mask-position:0 0}to{-webkit-mask-position:0 100%;mask-position:0 100%}}
.mp-ai{display:block;margin-top:5px;font-size:12.5px;color:var(--chu-2,#3F5646)}
.mp-chu p{margin:0 0 6px}.mp-gd{font-size:18px;color:var(--rung,#0E7C3A)}
.mp-dieu{display:flex;gap:10px;align-items:center;margin:12px 0 6px}
.mp-dieu .nut{flex:none;white-space:nowrap}
.mp-dieu input{flex:1;min-width:0;accent-color:var(--doi,#18A34A);height:34px}
.mp-dai{list-style:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(62px,1fr));gap:6px;padding:0;margin:4px 0 0}
.mp-dai button{width:100%;height:100%;border:2px solid transparent;border-radius:10px;background:#fff;padding:3px 3px 5px;cursor:pointer;font:inherit;font-size:12.5px;line-height:1.25;color:var(--chu-2,#3F5646);display:flex;flex-direction:column;gap:3px}
.mp-dai button[aria-current="true"]{border-color:var(--doi,#18A34A);color:var(--chu,#14261A);font-weight:700}
.mp-dai svg,.mp-dai img{width:100%;height:auto;display:block;border-radius:6px}
.mp-ruong{display:flex;gap:12px;align-items:center;margin:10px 0;padding:0}
.mp-ruong svg{width:150px;flex:none;height:auto;border-radius:10px;border:1px solid var(--vien,#C6E5CF)}
.mp-ruong img{width:min(46%,260px);flex:none;height:auto;border-radius:10px;border:1px solid var(--vien,#C6E5CF)}
.mp-ruong figcaption{display:flex;flex-direction:column;gap:4px;font-size:15px}
.mp-ruong small{color:var(--chu-2,#3F5646);font-size:12.5px}
@media (max-width:560px){.mp-khung{grid-template-columns:1fr}.mp-ruong svg{width:120px}}
@media (prefers-reduced-motion:reduce){.mp-lop img.len,.mp-lop img.xuong{animation:none;-webkit-mask-image:none;mask-image:none}}
@media print{.mp-khoi{display:none}}`;
  document.head.appendChild(st);

  window.BanXanhMoPhong = { svg, htmlRuong, htmlKhoi, viTri };
})();
