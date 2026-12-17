/* Bản Xanh AI • Các quy tắc dùng chung cho bản đồ và công cụ duyệt.
   Không cần thư viện, trình duyệt không giữ khóa quản trị. Ngày theo giờ Việt Nam. */
var BXData = (function () {
  'use strict';
  // Khu vực lấy theo xã đang dùng (xa/cac_xa.js qua cau_hinh.js). Thiếu cấu hình thì dùng khu vực Lạc Lương.
  const MAC_DINH = {
    LS: { name:'Lạc Sỹ',   lat:20.516, lon:105.572 },
    LL: { name:'Lạc Lương',lat:20.474, lon:105.617 },
    DP: { name:'Đa Phúc',  lat:20.444, lon:105.579 },
    BH: { name:'Bảo Hiệu', ghi:'gồm cả Lạc Hưng cũ', lat:20.453, lon:105.648 }
  };
  const cauHinh = (typeof window !== 'undefined' && window.BXConfig && window.BXConfig.xa && window.BXConfig.xa.khuVuc) || null;
  const zones = (cauHinh && Object.keys(cauHinh).length) ? cauHinh : MAC_DINH;
  const crops = {lua:'Lúa', ngo:'Ngô', mia:'Mía', cam:'Cam', chanh:'Chanh'};
  const signs = {
    chua_ro:'Chưa xác định', binh_thuong:'Chưa thấy bất thường', khac:'Dấu hiệu khác',
    nam:'Dấu hiệu nấm trên lúa', cuon:'Lá cuốn', duc:'Dấu hiệu sâu đục thân',
    chay:'Cháy lá', gi:'Gỉ sắt', thoi:'Thối đỏ', mu:'Xì mủ', loet:'Vết loét', vang:'Vàng lá'
  };
  const list = {lua:['nam','cuon','duc'],ngo:['chay'],mia:['gi','thoi'],cam:['mu','loet'],chanh:['loet','vang']};
  const fromAI = {
    lua_binh_thuong:['lua','binh_thuong'], lua_bi_nam:['lua','nam'], lua_sau_cuon_la:['lua','cuon'], lua_sau_duc_than:['lua','duc'],
    ngo_khoe_manh:['ngo','binh_thuong'], ngo_chay_la:['ngo','chay'],
    mia_khoe_manh:['mia','binh_thuong'], mia_gi_sat:['mia','gi'], mia_thoi_do:['mia','thoi'],
    cam_khoe_manh:['cam','binh_thuong'], cam_bi_xi_mu:['cam','mu'], benh_loet_chanh:['chanh','loet'],
    chanh_khoe_manh:['chanh','binh_thuong'], chanh_vang_la:['chanh','vang']
  };
  const has=(dict,k)=>typeof k==='string' && Object.prototype.hasOwnProperty.call(dict,k);
  const choices=c=>has(crops,c)?['binh_thuong',...list[c],'khac']:[];
  const dateVN=(t=Date.now())=>new Date(t+7*3600000).toISOString().slice(0,10);
  const dateMS=d=>Date.parse(d+'T00:00:00Z');
  const valid=d=>typeof d==='string' && /^20\d\d-\d\d-\d\d$/.test(d) && Number.isFinite(dateMS(d)) && new Date(dateMS(d)).toISOString().slice(0,10)===d;
  const shift=(d,n)=>new Date(dateMS(d)+86400000*n).toISOString().slice(0,10);
  const week=d=>shift(d,-((new Date(dateMS(d)).getUTCDay()+6)%7));
  const vn=d=>d.split('-').reverse().join('/');
  const minimum=3;
  function encode(r){
    return ['BX1',r.day.replace(/-/g,''),r.area,r.crop.toUpperCase(),r.sign.toUpperCase(),r.id].join('-');
  }
  function parse(text){
    if(typeof text!=='string'||text.length>90) return null;
    const m=/^BX1-(20\d\d)(\d\d)(\d\d)-([A-Z]{2})-([A-Z]{2,5})-([A-Z_]{2,16})-([0-9A-F]{16})$/.exec(text.trim().toUpperCase());
    if(!m) return null;
    const day=m[1]+'-'+m[2]+'-'+m[3],area=m[4],crop=m[5].toLowerCase(),sign=m[6].toLowerCase();
    if(!valid(day)||day>dateVN()||day<'2026-01-01'||!has(zones,area)||!has(crops,crop)||!['chua_ro',...choices(crop)].includes(sign)) return null;
    return {id:m[7],day,area,crop,sign};
  }
  // Duyệt riêng từng mã. Chỉ kết luận của người duyệt được tính, không tự dùng dự đoán AI.
  function summarize(reviews){
    const seen=new Set(), groups=new Map();
    for(const entry of reviews) {
      const r=parse(entry.code);
      if(!r||seen.has(r.id)||!choices(r.crop).includes(entry.final)) continue;
      seen.add(r.id);
      const monday=week(r.day),key=[monday,r.area,r.crop].join('/');
      if(!groups.has(key)) groups.set(key,{week:monday,area:r.area,crop:r.crop,counts:{}});
      const counts=groups.get(key).counts;
      counts[entry.final]=(counts[entry.final]||0)+1;
    }
    // Ẩn cả nhóm quá nhỏ, chỉ công bố theo tuần / khu vực / cây. Không có mã phiếu trong đầu ra.
    const rows=[...groups.values()].filter(r=>total(r)>=minimum).sort((a,b)=>b.week.localeCompare(a.week)||a.area.localeCompare(b.area)||a.crop.localeCompare(b.crop));
    return {schema:'bx-public-1',updated:dateVN(),rows};
  }
  const total=r=>Object.values(r.counts).reduce((n,v)=>n+v,0);
  function readPublic(data) {
    function check(ok){if(!ok) throw new Error('Dữ liệu bản đồ chưa đúng định dạng.');}
    const exact=(o,keys)=>o && typeof o==='object' && !Array.isArray(o) && Object.keys(o).length===keys.length && keys.every(k=>has(o,k));
    check(exact(data,['schema','updated','rows']) && data.schema==='bx-public-1' && Array.isArray(data.rows) && data.rows.length<=10000);
    check(data.updated===null && !data.rows.length || valid(data.updated) && data.updated<=dateVN());
    const keys=new Set();
    for(const r of data.rows) {
      check(exact(r,['week','area','crop','counts']) && valid(r.week) && week(r.week)===r.week && r.week<=data.updated);
      const key=[r.week,r.area,r.crop].join('/');
      check(!keys.has(key)&&has(zones,r.area)&&has(crops,r.crop)); keys.add(key);
      check(r.counts && typeof r.counts==='object'&&!Array.isArray(r.counts));
      for(const [key,n] of Object.entries(r.counts)) check(choices(r.crop).includes(key)&&Number.isSafeInteger(n)&&n>0&&n<=100000);
      check(total(r)>=minimum);
    }
    return data;
  }
  return {zones,crops,signs,choices,fromAI,dateVN,valid,week,shift,vn,minimum,parse,encode,summarize,readPublic,total,has};
})();

/* Phiếu ảnh phiên bản 2: cùng quy tắc cho trình duyệt và Apps Script.
   Điểm do thiết bị báo, chỉ là gợi ý. Kết luận cán bộ độc lập với AI. */
var BXEvidence = (function(){
  'use strict';
  const maxBytes=400*1024, max64=Math.ceil(maxBytes/3)*4;
  const validAI=x=>!!x && typeof x==='object' &&
    BXData.has(BXData.fromAI,x.label) &&
    Number.isInteger(x.score) && x.score>=0 && x.score<=100 &&
    ['clear','check','mismatch'].includes(x.quality);
  function describeAI(x){
    if(!validAI(x))return '';
    const a=BXData.fromAI[x.label];
    const t=(x.label==='benh_loet_chanh'?'Cam, chanh':BXData.crops[a[0]])+' · '+BXData.signs[a[1]];
    return x.quality==='mismatch'?'Cây chọn chưa khớp · Cần kiểm tra thêm':
      t+(x.quality==='check'?' · Cần kiểm tra thêm':'');
  }
  return {maxBytes,max64,validAI,describeAI};
})();
