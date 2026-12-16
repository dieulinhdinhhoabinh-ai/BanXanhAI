/* Bản Xanh AI | Bản đồ cộng đồng. Màn hình chỉ hiển thị các nhóm đã qua duyệt.
   Chế độ minh họa nằm trong bộ nhớ, không tạo phiếu, không ghi vào nguồn thật. */
(function () {
  'use strict';
  const B=window.BXData, root=document.getElementById('man-bando');
  if(!root||!B) return;
  const $=id=>document.getElementById(id);
  const api=String((window.BXConfig||{}).banDoAPI||'').trim();
  const apiOK=/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(api);
  const cacheKey='bx_public_v1_'+location.pathname.replace(/index\.html$/,'')+'|'+api;
  let actual=null, sample=false, zone='', crop='', weeks=4, ready=false, busy=false, status='', requestId=0;
  const opt=(value,text)=>`<option value="${value}">${text}</option>`;
  const cropOptions=Object.entries(B.crops).map(([v,t])=>opt(v,t)).join('');
  const areaOptions=Object.entries(B.zones).map(([v,t])=>opt(v,t.name)).join('');
  const fmt=n=>n.toLocaleString('vi-VN');
  const ico=(p)=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${p}"/></svg>`;
  const add=ico('M5 12h14M12 5v14'), reload=ico('M3 11a9 9 0 1 1 2 7M3 4v7h7'), dl=ico('M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5');
  const getDate=()=>B.dateVN();
  function example(){
    const current=B.week(getDate());
    const rows=[
      [0,'LS','mia',{binh_thuong:6,gi:3}],[0,'LL','lua',{binh_thuong:11,cuon:3}],
      [0,'BH','cam',{binh_thuong:8}],[0,'DP','ngo',{binh_thuong:4,chay:5}],
      [1,'BH','chanh',{binh_thuong:5}],[1,'LL','mia',{binh_thuong:4}],
      [2,'LS','lua',{binh_thuong:2,nam:1}],[3,'DP','lua',{binh_thuong:5,duc:2}],
      [5,'LL','ngo',{binh_thuong:7,chay:1}],[6,'BH','lua',{binh_thuong:6,nam:2}],
      [8,'LS','chanh',{binh_thuong:4}],[11,'DP','cam',{binh_thuong:5,mu:2}]
    ].map(([w,area,crop,counts])=>({week:B.shift(current,-7*w),area,crop,counts}));
    return {updated:getDate(),rows};
  }
  const current=()=>sample?example():actual||{updated:null,rows:[]};
  const start=()=>weeks?B.shift(B.week(getDate()),-7*(weeks-1)):'';
  const filtered=()=>current().rows.filter(r=>(!crop||crop===r.crop)&&r.week>=start());
  const chosen=rows=>rows.filter(r=>!zone||r.area===zone);
  function stats(rows){
    const all=rows.reduce((n,r)=>n+B.total(r),0);
    const healthy=rows.reduce((n,r)=>n+(r.counts.binh_thuong||0),0);
    return {all,healthy,watch:all-healthy};
  }
  function file(name,data,type){
    const link=document.createElement('a');
    const url=URL.createObjectURL(new Blob([data],{type}));
    link.href=url; link.download=name; document.body.appendChild(link); link.click(); link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  function exportCSV(){
    const rows=chosen(filtered()); if(!rows.length) return;
    const table=[['Loại dữ liệu','Thứ Hai đầu tuần','Khu vực','Cây','Ghi nhận sau đối chiếu','Số phiếu']];
    for(const r of rows) for(const [s,n] of Object.entries(r.counts))
      table.push([sample?'MINH HỌA':'Đã duyệt',r.week,B.zones[r.area].name,B.crops[r.crop],B.signs[s],n]);
    file('BanXanhAI_'+(sample?'MINH_HOA_':'tong_hop_')+getDate()+'.csv','\uFEFF'+table.map(row=>row.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n'),'text/csv;charset=utf-8');
  }
  // Phép chiếu gần đúng theo vĩ tuyến 20,48° Bắc, cùng tỉ lệ hai trục. Không yêu cầu GPS.
  const xy=({lon,lat})=>[320+(lon-105.61)*3550,63+(20.516-lat)*3790];
  function baseMap(){
    const curves=(x,y,sx,sy,rot,n)=>`<g transform="translate(${x} ${y}) rotate(${rot}) scale(${sx} ${sy})">${Array.from({length:n},(_,i)=>`<path transform="scale(${(i+1)/n})" vector-effect="non-scaling-stroke" d="M-112 4C-122-50-57-56-25-49S13-82 53-60S143-5 113 30S52 32 26 51S-26 62-54 44S-108 55-112 4Z"/>`).join('')}</g>`;
    return `<svg class="bd-nen" viewBox="0 0 640 414" aria-hidden="true">
      <defs>
        <linearGradient id="bdGiay" x2="0.9" y2="1"><stop stop-color="#deefda"/><stop offset=".52" stop-color="#f2f4df"/><stop offset="1" stop-color="#e0efdb"/></linearGradient>
        <pattern id="bdLuoi" width="71" height="75.8" patternUnits="userSpaceOnUse" x="71.5" y="47.84"><path d="M71 0H0V75.8" fill="none" stroke="#517654" stroke-dasharray="3 5" opacity=".35"/></pattern>
      </defs>
      <rect width="640" height="414" fill="url(#bdGiay)"/>
      <g fill="none" stroke="#759a60" opacity=".24" stroke-width=".86">
        ${curves(101,213,1.51,1.25,-41,11)}${curves(544,43,2.1,1.95,-29,15)}
        ${curves(410,455,1.8,1.28,-18,12)}${curves(-22,21,1.36,.84,-21,8)}
      </g>
      <rect width="640" height="414" fill="url(#bdLuoi)"/>
      <g transform="translate(586 53)" fill="#284f40" text-anchor="middle" font-size="16" font-weight="700">
        <circle r="33" fill="#fff" opacity=".84"/><text y="-10">B</text><path d="M0-6 10 21 0 15 -10 21Z"/><path d="M0-6 10 21 0 15Z" fill="#80aa81"/>
      </g>
      <g transform="translate(24 384)" fill="#315744" font-size="16" font-weight="600"><text y="-6">2 km</text><path d="M0 0v6h68v-6" stroke="currentColor" stroke-width="3" fill="none"/></g>
    </svg>`;
  }
  function pins(){
    return Object.entries(B.zones).map(([key,z])=>{
      const [x,y]=xy(z);
      return `<button type="button" style="left:${x/6.4}%;top:${y/4.14}%" data-zone="${key}" class="bd-pin" aria-pressed="false"><span class="bd-value">–</span><span class="bd-name">${z.name}</span></button>`;
    }).join('');
  }
  function mount(){
    ready=true;
    root.innerHTML=`<div class="bd-heading">
      <div><p class="bd-kicker">XÃ LẠC LƯƠNG · PHÚ THỌ</p><h1>Bản đồ sức khỏe cây trồng</h1></div>
      <div class="bd-actions"><button type="button" data-bd="reload" class="bd-ghost">${reload} Cập nhật</button>
      <button type="button" data-bd="new" class="bd-main">${add} Góp phiếu</button></div>
    </div>
    <div class="bd-source"><div><strong id="bdSource"></strong><span id="bdInfo" role="status"></span></div>
      <button type="button" class="bd-line" data-bd="sample"></button></div>
    <div class="bd-filters">
      <label>Loại cây<select id="bdCrop">${opt('','Tất cả cây')}${cropOptions}</select></label>
      <label>Thời gian<select id="bdTime">${opt(1,'Tuần này')}${opt(4,'4 tuần gần đây')}${opt(12,'12 tuần gần đây')}${opt(0,'Tất cả các tuần')}</select></label>
      <label>Khu vực<select id="bdZone">${opt('','Toàn xã')}${areaOptions}</select></label>
      <button type="button" class="bd-line" data-bd="reset">Đặt lại</button>
    </div>
    <div class="bd-columns">
      <section class="bd-panel bd-mapbox" aria-label="Các điểm đại diện">
        <div class="bd-map">${baseMap()}${pins()}<span class="bd-watermark" hidden>MINH HỌA</span></div>
        <div class="bd-caption"><p><b>Số trên bản đồ là tổng số phiếu.</b> Chạm vào một điểm để xem chi tiết.</p>
          <div class="bd-legend"><span><i></i>Chưa thấy bất thường</span><span><i></i>Có phiếu ghi nhận dấu hiệu</span><span><i></i>Chưa có số liệu</span></div>
        </div>
      </section>
      <section class="bd-panel bd-summary" aria-live="polite" aria-label="Tổng hợp phiếu" id="bdResult"></section>
    </div>
    <section class="bd-panel bd-report">
      <div class="bd-heading"><div><h2 id="bdReportTitle">Báo cáo cho hợp tác xã</h2><p class="bd-note" id="bdRange"></p></div>
        <div class="bd-actions"><button class="bd-ghost" type="button" data-bd="csv">${dl} Tải CSV</button><button class="bd-ghost" type="button" data-bd="print">In / PDF</button></div>
      </div><div id="bdRows"></div>
    </section>
    <details class="bd-help"><summary>Cách đọc bản đồ và bảo vệ thông tin</summary>
      <p>Mỗi điểm đại diện cho một khu vực theo tên xã trước sắp xếp. Điểm được ước tính từ tọa độ một số xóm trong danh mục địa danh Hòa Bình (Thông tư 46/2013/TT-BTNMT). Nét nền dùng để trang trí. Bản đồ không thể hiện ranh giới hành chính hay vị trí từng vườn.</p>
      <p>Phiếu phản ánh những lần quan sát tự nguyện. Một hộ có thể có nhiều phiếu. Số liệu không dùng để ước tính tỉ lệ bệnh trong dân hoặc kết luận có dịch.</p>
      <p>Người phụ trách đối chiếu và duyệt trước khi công bố. Chỉ hiện nhóm có ít nhất ${B.minimum} phiếu cùng cây, khu vực và tuần (từ thứ Hai). Tuần hiện tại tính đến hôm nay. Khi lọc khu vực, bản đồ vẫn hiển thị các điểm xung quanh để so sánh.</p>
      <p>Phiếu bản đồ không dùng ảnh, tên, số điện thoại hay GPS. Phiếu khác với nút gửi ảnh riêng cho cán bộ. Muốn sửa hoặc rút phiếu, hãy chuyển mã phiếu cho người phụ trách. Bản đã xuất trước đó có thể vẫn còn trên máy người nhận.</p>
    </details>`;
    root.addEventListener('change',e=>{
      if(e.target.id==='bdCrop') crop=e.target.value;
      else if(e.target.id==='bdZone') zone=e.target.value;
      else if(e.target.id==='bdTime') weeks=Number(e.target.value);
      else return;
      render();
    });
    root.addEventListener('click',e=>{
      const button=e.target.closest('[data-zone],[data-bd]'); if(!button) return;
      if(button.dataset.zone){
        zone=zone===button.dataset.zone?'':button.dataset.zone; render();
        if(matchMedia('(max-width: 1023px)').matches) $('bdResult').scrollIntoView({block:'nearest'});
        return;
      }
      switch(button.dataset.bd){
        case 'reload': load(); break;
        case 'new': openForm(); break;
        case 'sample': sample=!sample; zone=crop=''; weeks=4; render();break;
        case 'reset': zone=crop='';weeks=4;render();break;
        case 'csv': exportCSV(); break;
        case 'print': window.print();break;
      }
    });
  }
  function render(){
    if(!ready) return;
    const src=current(), rows=filtered(), subset=chosen(rows), s=stats(subset);
    root.classList.toggle('bd-example',sample);
    $('bdCrop').value=crop; $('bdTime').value=String(weeks); $('bdZone').value=zone;
    root.querySelector('.bd-watermark').hidden=!sample;
    root.querySelector('[data-bd=sample]').textContent=sample?'Về dữ liệu thật':'Xem minh họa';
    root.querySelector('[data-bd=reload]').disabled=busy||sample;
    root.querySelector('[data-bd=new]').disabled=sample;
    root.querySelector('.bd-heading>.bd-actions').hidden=sample;
    root.querySelector('[data-bd=csv]').disabled=!s.all;
    root.querySelector('[data-bd=print]').disabled=!s.all;
    $('bdSource').textContent=sample?'Số liệu minh họa':'Dữ liệu cộng đồng';
    $('bdInfo').textContent=sample?'Ví dụ giả lập để trải nghiệm. Không dùng làm kết quả thực tế.':
      (busy?'Đang tải…':status)+(src.updated?' · Bản tổng hợp ngày '+B.vn(src.updated):'');
    for(const btn of root.querySelectorAll('[data-zone]')){
      const key=btn.dataset.zone, counts=stats(rows.filter(r=>r.area===key));
      btn.classList.toggle('bd-watch',counts.watch>0); btn.classList.toggle('bd-none',!counts.all);
      btn.setAttribute('aria-pressed',String(zone===key));
      btn.setAttribute('aria-label',B.zones[key].name+(counts.all?', '+counts.all+' phiếu, '+counts.watch+' có dấu hiệu':', chưa có số liệu'));
      btn.querySelector('.bd-value').textContent=counts.all?fmt(counts.all):'–';
    }
    const title=zone?B.zones[zone].name:'Toàn xã';
    const counts={};
    for(const r of subset) for(const [key,n] of Object.entries(r.counts)) if(key!=='binh_thuong') counts[key]=(counts[key]||0)+n;
    const breakdown=Object.entries(counts).sort((a,b)=>b[1]-a[1]);
    const head=`<p class="bd-kicker">${sample?'MINH HỌA':'TỔNG HỢP THEO PHIẾU'}</p><h2>${title} · ${crop?B.crops[crop]:'Tất cả cây'}</h2>`;
    $('bdResult').innerHTML=head+(s.all?`<div class="bd-count"><span><b>${fmt(s.all)}</b>Tổng phiếu</span><span><b>${fmt(s.healthy)}</b>Chưa thấy bất thường</span><span><b>${fmt(s.watch)}</b>Có dấu hiệu</span></div>
        <div class="bd-bar"><div style="width:${100*s.healthy/s.all}%"></div></div>
        ${breakdown.length?'<h3>Dấu hiệu đã ghi nhận</h3>'+breakdown.map(([k,n])=>`<div class="bd-lineitem"><span>${B.signs[k]}</span><b>${fmt(n)} phiếu</b></div>`).join(''):'<p>Những phiếu này chưa ghi nhận bất thường.</p>'}
        <p class="bd-note">Số phiếu phản ánh lượt quan sát, không đại diện cho toàn bộ vườn trong vùng.</p>`:
      `<div class="bd-empty">${ico('M12 22V11 M12 15C2 16 3 6 3 6Q11 6 12 15 M12 11Q11 2 21 2Q22 12 12 11')}
      <h3>${busy&&!sample?'Đang kiểm tra dữ liệu…':!actual&&!sample?'Chưa tải được số liệu':src.rows.length?'Chưa có phiếu phù hợp':'Chưa có nhóm phiếu được công bố'}</h3>
      <p>${!actual&&!sample?'Thử Cập nhật khi có mạng.':src.rows.length?'Thử đổi cây, thời gian hoặc khu vực.':'Cần ít nhất 3 phiếu đã duyệt cho cùng cây, khu vực và tuần. Chưa có số liệu không có nghĩa là cây khỏe.'}</p></div>`);
    $('bdReportTitle').textContent=(sample?'Minh họa · ':'')+'Báo cáo cho hợp tác xã';
    $('bdRange').textContent=title+' · '+(crop?B.crops[crop]:'Tất cả cây')+' · '+(weeks?B.vn(start())+' – '+B.vn(getDate()):'Tất cả các tuần');
    const byKey=new Map();
    for(const r of subset){
      const k=r.area+'/'+r.crop;
      if(!byKey.has(k)) byKey.set(k,[]);
      byKey.get(k).push(r);
    }
    $('bdRows').innerHTML=s.all?`<div class="bd-scroll"><table><thead><tr><th>Khu vực</th><th>Cây</th><th>Tổng</th><th>Chưa thấy bất thường</th><th>Có dấu hiệu</th></tr></thead><tbody>${[...byKey.values()].sort((a,b)=>stats(b).watch-stats(a).watch).map(group=>{
        const v=stats(group), r=group[0];
        return `<tr><td>${B.zones[r.area].name}</td><td>${B.crops[r.crop]}</td><td>${fmt(v.all)}</td><td>${fmt(v.healthy)}</td><td><b>${fmt(v.watch)}</b></td></tr>`;
      }).join('')}</tbody></table></div>`:'<p class="bd-note">Khi có số liệu, có thể xuất báo cáo theo bộ lọc đã chọn.</p>';
  }
  async function remote(url,options={}){
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),15000);
    try {
      const res=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',...options,signal:controller.signal});
      if(!res.ok) throw Error('HTTP '+res.status);
      const content=await res.json();
      if (res.headers.get('X-BX-Source')==='cached'&&content)Object.defineProperty(content,'saved',{value:true});
      return content;
    } finally {clearTimeout(timer);}
  }
  async function load(){
    const req=++requestId;
    if(!actual) try{actual=B.readPublic(JSON.parse(localStorage.getItem(cacheKey)));}catch(_){}
    busy=true;render();
    try{
      if(api&&!apiOK) throw Error('config');
      const data=B.readPublic(await remote(api||'ban_do.json'));
      if(req!==requestId) return;
      actual=data;status=navigator.onLine&&!data.saved?(api?'Đã đối chiếu với sổ duyệt':'Bản công bố trên website'):'Ngoại tuyến · Bản đã lưu';
      try{localStorage.setItem(cacheKey,JSON.stringify(data));}catch(_){}
    }catch(e){
      status=e.message==='config'?'Chưa đúng địa chỉ kết nối':(actual?'Chưa cập nhật được · Đang xem bản đã lưu':'Chưa kết nối được nguồn dữ liệu');
    }finally{if(req===requestId){busy=false;render();}}
  }
  function show(){
    if(!ready) mount();
    sample=false;render();load();
  }

  const rng=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();
  let dialog=null;
  function openForm(lan){
    if(dialog?.open) return;
    const suggested=lan&&B.fromAI[lan.nhan];
    const clear=suggested&&!lan.khongKhop&&!lan.loiAnh?.length&&lan.tinCay>=0.8;
    let initial=suggested&&!lan.khongKhop?suggested[0]:lan?'':crop;
    if(lan?.nhan==='benh_loet_chanh') initial=''; // mô hình gộp cam và chanh, người dùng chọn lại
    const date=lan?B.dateVN(lan.t):getDate();
    const key=lan?'bx_consent_'+lan.id:null;
    let old=null; if(key)try{old=B.parse(localStorage.getItem(key));}catch(_){}
    const id=old?.id||rng();
    const el=dialog=document.createElement('dialog');
    el.className='bd-dialog'; el.setAttribute('aria-labelledby','bdHeading');
    el.innerHTML=`<form id="bdForm" class="bd-form">
      <div class="bd-heading"><h2 id="bdHeading">Góp phiếu cho bản đồ</h2><button type="button" data-act="close" class="bd-close" aria-label="Đóng">×</button></div>
      <p class="bd-note">${lan?'Từ lần khám ngày '+B.vn(date)+'. Kiểm tra lại thông tin bên dưới.':'Ghi nhận điều bác quan sát được tại vườn.'} Cán bộ sẽ đối chiếu trước khi công bố số liệu tổng hợp.</p>
      <label>Khu vực <select id="bxArea" required>${opt('','Chọn khu vực')}${areaOptions}</select></label>
      <label>Cây trồng <select id="bxPlant" required>${opt('','Chọn cây')}${cropOptions}</select></label>
      <label>Ngày quan sát <input type="date" id="bxDay" value="${date}" min="2026-01-01" max="${getDate()}" required></label>
      <label>Ghi nhận ban đầu <select id="bxSign" required></select></label>
      <p class="bd-note">${lan&&clear?'Gợi ý từ ảnh chỉ để tham khảo. ':''}Nếu chưa rõ, bác cứ giữ “Chưa xác định”.</p>
      <label class="bd-consent"><input id="bxAgree" type="checkbox" required><span>Tôi đồng ý chia sẻ 4 mục trên cùng mã phiếu ngẫu nhiên cho cán bộ phụ trách và cho phép tổng hợp lên bản đồ. Phiếu không kèm ảnh, tên, số điện thoại hay GPS.</span></label>
      <button class="bd-main" type="submit">Xem lại phiếu</button>
      <p class="bd-note">Tự nguyện. Bước này chưa gửi gì đi.</p>
    </form>
    <div class="bd-form" id="bxPreview" hidden>
      <div class="bd-heading"><h2>Phiếu chờ đối chiếu</h2><button type="button" class="bd-close" data-act="close" aria-label="Đóng">×</button></div>
      <p id="bxRecap"></p><label>Mã phiếu<textarea id="bxCode" rows="2" readonly></textarea></label>
      <p class="bd-note">Giữ mã để đề nghị sửa hoặc rút phiếu. Cùng một mã chỉ được tính một lần. Khi nhắn riêng, người nhận có thể thấy tài khoản của bác.</p>
      ${apiOK?'<button type="button" class="bd-main" data-act="send">Gửi đến sổ duyệt của nhóm</button><p class="bd-note">Chỉ mã phiếu được gửi qua Google Apps Script khi bác bấm gửi.</p>':'<p>Chuyển mã cho cán bộ phụ trách qua tin nhắn riêng hoặc đưa máy để cán bộ chép mã.</p>'}
      <div class="bd-actions"><button type="button" class="bd-ghost" data-act="copy">Chép mã</button>${navigator.share?'<button type="button" class="bd-ghost" data-act="share">Chia sẻ</button>':''}
      <button type="button" class="bd-ghost" data-act="save">Lưu phiếu</button></div>
      <p class="bd-feedback" id="bxFeedback" role="status"></p>
      <div class="bd-actions"><button type="button" class="bd-line" data-act="back">Sửa phiếu</button><button type="button" class="bd-line" data-act="close">Đóng</button></div>
    </div>`;
    document.body.appendChild(el);
    const area=$('bxArea'), plant=$('bxPlant'), sign=$('bxSign'), day=$('bxDay'), form=$('bdForm'), preview=$('bxPreview'), feedback=$('bxFeedback'), code=$('bxCode');
    area.value=old?.area||(lan?'':zone); plant.value=old?.crop||initial;
    if(old) day.value=old.day;
    const populate=()=>{
      const opts=['chua_ro',...B.choices(plant.value)];
      sign.innerHTML=opts.map(s=>opt(s,B.signs[s])).join('');
      if(clear&&opts.includes(suggested[1]))sign.value=suggested[1];
    };
    populate();if(old)sign.value=old.sign;
    plant.addEventListener('change',populate);
    const modal=typeof el.showModal==='function';
    const close=()=>modal?el.close():el.remove();
    if(modal){ el.addEventListener('close',()=>{el.remove();}); el.showModal(); }
    else el.setAttribute('open','');
    form.addEventListener('submit',evt=>{
      evt.preventDefault(); if(!$('bxAgree').checked||!form.reportValidity())return;
      const token=B.encode({area:area.value,crop:plant.value,day:day.value,sign:sign.value,id});
      if(!B.parse(token)){day.setCustomValidity('Kiểm tra ngày quan sát theo giờ Việt Nam.');day.reportValidity();day.oninput=()=>day.setCustomValidity('');return;}
      if(key)try{localStorage.setItem(key,token);}catch(_){}
      form.hidden=true; preview.hidden=false;code.value=token;
      $('bxRecap').textContent=[B.zones[area.value].name,B.crops[plant.value],B.vn(day.value),B.signs[sign.value]].join(' · ');
      feedback.textContent='Bác hãy kiểm tra thông tin trước khi chuyển mã.';el.scrollTop=0;code.focus();
    });
    el.addEventListener('click',async ev=>{
      const btn=ev.target.closest('[data-act]'); if(!btn)return;
      switch(btn.dataset.act){
        case 'close':close();return;
        case 'back':preview.hidden=true;form.hidden=false;$('bxAgree').checked=false;area.focus();return;
        case 'save':file('Phieu_BanXanhAI_'+id+'.txt',code.value+'\n','text/plain;charset=utf-8');feedback.textContent='Đã tạo tệp riêng. Chuyển tệp cho cán bộ khi có thể.';return;
        case 'share':
          try{await navigator.share({text:code.value});feedback.textContent='Hãy kiểm tra tin nhắn với cán bộ. Cần duyệt trước khi tổng hợp.';}
          catch(e){feedback.textContent=e.name==='AbortError'?'Đã hủy chia sẻ.':'Chưa chia sẻ được. Hãy chép mã.';} return;
        case 'copy':
          try{await navigator.clipboard.writeText(code.value); feedback.textContent='Đã chép. Dán mã vào tin nhắn riêng cho cán bộ.';}
          catch(_){code.select();feedback.textContent='Giữ vào mã để sao chép thủ công.';}return;
        case 'send':
          if(!apiOK||!code.value||!$('bxAgree').checked)return;
          btn.disabled=true;const back=el.querySelector('[data-act=back]');back.disabled=true;
          feedback.textContent='Đang gửi…';
          try{
            const reply=await remote(api,{method:'POST',body:code.value});
            if(reply?.ok!==true||reply.id!==id) throw Error('notConfirmed');
            feedback.textContent=reply.duplicate?'Mã phiếu đã có trong sổ. Nếu cần sửa, liên hệ cán bộ.':'Đã nhận phiếu, chờ cán bộ đối chiếu.';
            btn.textContent='Đã nhận phiếu';back.hidden=true;
          }catch(_){feedback.textContent='Chưa kiểm tra được trạng thái gửi. Lưu mã, thử lại với cùng mã hoặc chuyển riêng cho cán bộ.';btn.disabled=false;}
          finally{back.disabled=false;}
      }
    });
  }
  document.addEventListener('banxanh:ketqua',evt=>{
    const {box,lan}=evt.detail;
    const btn=document.createElement('button');
    btn.type='button';btn.className='bd-contribute';btn.innerHTML=ico('M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM9 10h6M12 7v6')+'Góp phiếu cho bản đồ';
    btn.addEventListener('click',()=>openForm(lan));
    const line=box.querySelector('.hanh-dong'); if(line)line.after(btn);
  });
  document.addEventListener('click',e=>{if(e.target.closest('[data-bx-map]'))window.__banXanh.moMan('man-bando');});
  window.BanXanhBanDo={ve:show};
})();
