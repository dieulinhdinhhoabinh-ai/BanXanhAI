/* Bản Xanh AI | Bản đồ cộng đồng. Màn hình chỉ hiển thị các nhóm đã qua duyệt.
   Chế độ minh họa nằm trong bộ nhớ, không tạo phiếu, không ghi vào nguồn thật. */
(function () {
  'use strict';
  const B=window.BXData, X=window.BXEvidence, root=document.getElementById('man-bando');
  if(!root||!B||!X) return;
  const $=id=>document.getElementById(id);
  const api=String((window.BXConfig||{}).banDoAPI||'').trim();
  const apiOK=/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(api);
  const CH=window.BXConfig||{}, XA=CH.xa||{};
  const TEP_BAN_DO=(CH.tep&&CH.tep.banDo)||'ban_do.json';
  const hoa=t=>String(t||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const KICKER=hoa(('Xã '+(XA.ten||'')+(XA.tinh?' · '+XA.tinh:'')).toUpperCase());
  const GHI_CHU_KV=hoa(XA.ghiChuKhuVuc||'Mỗi điểm đại diện cho một khu vực trong xã.');
  const cacheKey='bx_public_v1_'+location.pathname.replace(/index\.html$/,'')+'|'+(CH.maXa||'')+'|'+api;
  let actual=null, sample=false, zone='', crop='', weeks=4, ready=false, busy=false, status='', requestId=0;
  const opt=(value,text)=>`<option value="${value}">${text}</option>`;
  const cropOptions=Object.entries(B.crops).map(([v,t])=>opt(v,t)).join('');
  const areaOptions=Object.entries(B.zones).map(([v,t])=>opt(v,t.ghi?`${t.name} (${t.ghi})`:t.name)).join('');
  const fmt=n=>n.toLocaleString('vi-VN');
  const ico=(p)=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${p}"/></svg>`;
  const add=ico('M5 12h14M12 5v14'), reload=ico('M3 11a9 9 0 1 1 2 7M3 4v7h7'), dl=ico('M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5');
  const getDate=()=>B.dateVN();
  // Nút nghe: phát ghi âm câu C (bd_…) của nhóm qua bộ đọc chung trong app.js.
  const loa=ico('M11 5 6 9H3v6h3l5 4V5ZM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13');
  const nutNghe=(ds,an=false)=>`<button type="button" class="bd-line bd-nghe" data-bd-doc="${ds.join(',')}"${an?' hidden':''}>${loa}Nghe</button>`;
  const datNghe=(btn,ds)=>{if(!btn)return;btn.dataset.bdDoc=ds.join(',');btn.hidden=!ds.length;};
  const CAU_TT={waiting:'bd_cho_doi_chieu',pending_basis:'bd_cho_doi_chieu',need_photo:'bd_can_them_anh',reviewed:'bd_da_doi_chieu',rejected:'bd_tu_choi'};
  const MA_KV=Object.keys(B.zones);
  const doiMa=m=>({LS:MA_KV[0],LL:MA_KV[1%MA_KV.length],DP:MA_KV[2%MA_KV.length],BH:MA_KV[3%MA_KV.length]})[m]||MA_KV[0];
  function example(){
    const current=B.week(getDate());
    const rows=[
      [0,'LS','mia',{binh_thuong:6,gi:3}],[0,'LL','lua',{binh_thuong:11,cuon:3}],
      [0,'BH','cam',{binh_thuong:8}],[0,'DP','ngo',{binh_thuong:4,chay:5}],
      [1,'BH','chanh',{binh_thuong:5}],[1,'LL','mia',{binh_thuong:4}],
      [2,'LS','lua',{binh_thuong:2,nam:1}],[3,'DP','lua',{binh_thuong:5,duc:2}],
      [5,'LL','ngo',{binh_thuong:7,chay:1}],[6,'BH','lua',{binh_thuong:6,nam:2}],
      [8,'LS','chanh',{binh_thuong:4}],[11,'DP','cam',{binh_thuong:5,mu:2}]
    ].map(([w,area,crop,counts])=>({week:B.shift(current,-7*w),area:doiMa(area),crop,counts}));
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
  // Xã có 'chieu' trong cấu hình thì dùng nguyên; xã mới tự căn theo các khu vực, cùng tỉ lệ hai trục.
  const CHIEU=(()=>{
    const c=XA.chieu;
    if(c&&isFinite(c.lon0)&&isFinite(c.lat0)&&isFinite(c.kx)&&isFinite(c.ky)) return {lon0:+c.lon0,lat0:+c.lat0,kx:+c.kx,ky:+c.ky,y0:isFinite(c.y0)?+c.y0:63};
    const v=Object.values(B.zones), la=v.map(z=>+z.lat), lo=v.map(z=>+z.lon);
    const latC=(Math.max(...la)+Math.min(...la))/2, lonC=(Math.max(...lo)+Math.min(...lo))/2, cos=Math.cos(latC*Math.PI/180);
    const dLon=(Math.max(...lo)-Math.min(...lo))*cos, dLat=Math.max(...la)-Math.min(...la);
    let k=Math.min(dLon?440/dLon:Infinity, dLat?250/dLat:Infinity); if(!isFinite(k)) k=3790; k=Math.max(600,Math.min(k,12000));
    return {lon0:lonC,lat0:latC,kx:k*cos,ky:k,y0:207};
  })();
  const xy=({lon,lat})=>[320+(lon-CHIEU.lon0)*CHIEU.kx,CHIEU.y0+(CHIEU.lat0-lat)*CHIEU.ky];
  const THUOC=(()=>{
    const pxKm=CHIEU.kx/(111.32*Math.cos(CHIEU.lat0*Math.PI/180));
    const km=[0.5,1,2,5,10,20].find(d=>d*pxKm>=50)||20;
    return {km:String(km).replace('.',','),px:Math.round(km*pxKm)};
  })();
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
      <g transform="translate(24 384)" fill="#315744" font-size="16" font-weight="600"><text y="-6">${THUOC.km} km</text><path d="M0 0v6h${THUOC.px}v-6" stroke="currentColor" stroke-width="3" fill="none"/></g>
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
      <div><p class="bd-kicker">${KICKER}${(CH.soXa||0)>1?' <button type="button" data-bd="doi-xa" class="bd-lien">Đổi xã</button>':''}</p><h1>Bản đồ sức khỏe cây trồng</h1></div>
      <div class="bd-actions"><button type="button" data-bd="reload" class="bd-ghost">${reload} Cập nhật</button>
      ${apiOK?'<button type="button" data-bd="lookup" class="bd-ghost">Tra phiếu</button>':''}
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
      <p>${GHI_CHU_KV} Điểm được ước tính từ tọa độ một số xóm trong danh mục địa danh Hòa Bình (Thông tư 46/2013/TT-BTNMT). Nét nền dùng để trang trí. Bản đồ không thể hiện ranh giới hành chính hay vị trí từng vườn.</p>
      <p>Phiếu phản ánh những lần quan sát tự nguyện. Một hộ có thể có nhiều phiếu. Số liệu không dùng để ước tính tỉ lệ bệnh trong dân hoặc kết luận có dịch.</p>
      <p>Người phụ trách đối chiếu và duyệt trước khi công bố. Chỉ hiện nhóm có ít nhất ${B.minimum} phiếu cùng cây, khu vực và tuần (từ thứ Hai). Tuần hiện tại tính đến hôm nay. Khi lọc khu vực, bản đồ vẫn hiển thị các điểm xung quanh để so sánh.</p>
      <p>Phiếu có thể kèm ảnh cây nếu bác đồng ý. Ảnh và ghi nhận ban đầu được giữ trong sổ và thư mục Drive riêng của cán bộ phụ trách. Bản đồ, CSV và PDF tổng hợp chỉ có số phiếu theo khu vực. Phiếu không yêu cầu tên, số điện thoại hay GPS. Giữ mã để tra trạng thái hoặc gửi thêm ảnh, đề nghị sửa hay rút phiếu qua cán bộ. Bản đã xuất trước đó có thể vẫn còn trên máy người nhận.</p>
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
        case 'doi-xa': if(window.BXHoiXa) window.BXHoiXa(); break;
        case 'new': openForm(); break;
        case 'lookup': openLookup(); break;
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
      <p>${!actual&&!sample?'Thử Cập nhật khi có mạng.':src.rows.length?'Thử đổi cây, thời gian hoặc khu vực.':'Cần ít nhất 3 phiếu đã duyệt cho cùng cây, khu vực và tuần. Chưa có số liệu không có nghĩa là cây khỏe.'}</p>${actual&&!busy&&!sample?nutNghe(['bd_chua_du_phieu']):''}</div>`);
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
    const {timeout=15000,...request}=options;
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),timeout);
    try {
      const res=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',...request,signal:controller.signal});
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
      const data=B.readPublic(await remote(api||TEP_BAN_DO));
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
  const recentKey='bx_receipts_v2_'+location.pathname.replace(/index\.html$/,'')+'|'+api;
  const states={waiting:'Đang chờ cán bộ đối chiếu.',need_photo:'Cán bộ cần thêm ảnh để đối chiếu.',
    pending_basis:'Đang chờ cán bộ xác nhận căn cứ đối chiếu.',reviewed:'Đã được cán bộ đối chiếu.',
    rejected:'Phiếu đã bị từ chối hoặc rút.'};
  function recent(){
    try{return JSON.parse(localStorage.getItem(recentKey)||'[]').map(B.parse).filter(Boolean).slice(0,8);}catch(_){return [];}
  }
  function remember(code){
    if(!B.parse(code))return;
    try{localStorage.setItem(recentKey,JSON.stringify([code,...recent().map(B.encode).filter(x=>x!==code)].slice(0,8)));}catch(_){}
  }
  function accepted(reply,r){
    return reply?.ok===true&&reply.id===r.id&&Object.prototype.hasOwnProperty.call(states,reply.stage)&&
      Number.isInteger(reply.photos)&&reply.photos>=0&&reply.photos<=2&&typeof reply.canAdd==='boolean';
  }
  function stateText(reply){
    const s=states[reply.stage];
    const c=reply.stage==='reviewed'&&Object.values(B.signs).includes(reply.conclusion)?' '+reply.conclusion+'.':'';
    return s+c+' Đã lưu '+reply.photos+'/2 ảnh.'+(reply.stage==='reviewed'?' Bản đồ công bố khi cùng nhóm đủ 3 phiếu đã duyệt.':'');
  }
  function errorText(reply){
    const messages={
      invalid:'Dịch vụ chưa nhận được định dạng phiếu này. Kiểm tra bản Apps Script mới nhất.',
      image:'Ảnh chưa đúng định dạng hoặc quá lớn. Chọn ảnh cây khác.',
      not_found:'Chưa tìm thấy mã phiếu đầy đủ trong sổ này. Kiểm tra lại mã hoặc kết nối.',
      changed:'Phiếu vừa được cập nhật. Tra phiếu lại trước khi gửi ảnh.',
      private_required:'Sổ hoặc thư mục ảnh cần đặt ở chế độ chia sẻ hạn chế. Nhờ người quản lý kiểm tra.',
      busy:'Sổ đang bận. Giữ nguyên mã và thử lại sau.',
      limit:'Sổ đã đạt giới hạn nhận phiếu hoặc ảnh. Giữ mã và thử lại sau.',
      server:'Dịch vụ chưa hoàn tất thao tác. Giữ mã để tra lại phiếu trước khi gửi tiếp.'
    };
    return messages[reply?.error]||'Chưa xác nhận được từ sổ duyệt. Kiểm tra mạng và giữ nguyên mã.';
  }

  // Ảnh được mã hoá lại ngay trên máy, không gửi tệp gốc hoặc dữ liệu EXIF từ tệp.
  // Giữ độ phân giải đủ để quan sát, giới hạn kích thước truyền trên mạng yếu.
  async function preparePhoto(source){
    const isFile=source instanceof Blob;
    if(isFile&&(source.size>20*1024*1024||!(/^image\//.test(source.type)||source.type==='')))throw Error('Hãy chọn ảnh JPG/PNG/WebP dưới 20 MB.');
    if(!isFile&&(typeof source!=='string'||source.length>12*1024*1024||!/^data:image\/(jpeg|png|webp);base64,/.test(source)))throw Error('Chưa đọc được ảnh của lần khám.');
    const url=isFile?URL.createObjectURL(source):source;
    try{
      const img=new Image();
      await new Promise((resolve,reject)=>{
        img.onload=resolve;img.onerror=()=>reject(Error('Không đọc được ảnh. Hãy dùng ảnh JPG hoặc PNG.'));
        img.src=url;
      });
      if(!img.naturalWidth||!img.naturalHeight||Math.min(img.naturalWidth,img.naturalHeight)<32)throw Error('Ảnh quá nhỏ. Chụp lại rõ bộ phận của cây.');
      let scale=Math.min(1,1120/Math.max(img.naturalWidth,img.naturalHeight));
      const c=document.createElement('canvas'),ct=c.getContext('2d',{alpha:false});
      if(!ct)throw Error('Máy chưa xử lý được ảnh.');
      for(let step=0;step<5;step++){
        c.width=Math.max(1,Math.round(img.naturalWidth*scale));c.height=Math.max(1,Math.round(img.naturalHeight*scale));
        if(Math.min(c.width,c.height)<32)break;
        ct.fillStyle='#fff';ct.fillRect(0,0,c.width,c.height);ct.drawImage(img,0,0,c.width,c.height);
        for(const q of [.88,.78,.67,.55]){
          const data=c.toDataURL('image/jpeg',q);
          if(!data.startsWith('data:image/jpeg;base64,'))continue;
          const b64=data.slice(data.indexOf(',')+1), bytes=b64.length*3/4-(b64.endsWith('==')?2:b64.endsWith('=')?1:0);
          if(bytes>64&&bytes<=X.maxBytes)return {data,b64,bytes,w:c.width,h:c.height};
        }
        scale*=.77;
      }
      throw Error('Ảnh chưa thu nhỏ được. Hãy chọn ảnh khác.');
    }finally{if(isFile)URL.revokeObjectURL(url);}
  }
  function aiFor(lan,crop){
    if(!lan || !B.has(B.fromAI,lan.nhan)||!Number.isFinite(lan.tinCay))return null;
    const p=B.fromAI[lan.nhan],match=p[0]===crop||(lan.nhan==='benh_loet_chanh'&&['cam','chanh'].includes(crop));
    const quality=lan.khongKhop||(!match&&crop)?'mismatch':(lan.muc!=='CAO'||lan.tinCay<.8||lan.loiAnh?.length)?'check':'clear';
    const a={label:lan.nhan,score:Math.floor(lan.tinCay*100),quality};
    return X.validAI(a)?a:null;
  }
  function photoBox(prefix,extra='',optional=true){
    return `<section class="bd-evidence"><div class="bd-ev-title"><strong>${optional?'Ảnh minh chứng':'Ảnh bổ sung'}</strong><span>${optional?'Không bắt buộc':'Chọn một ảnh'}</span></div>
      <p class="bd-note">${extra||'Chụp rõ phần cây cần kiểm tra. Tránh đưa người, số nhà hoặc giấy tờ vào ảnh.'}</p>
      <div class="bd-photo-preview"><img alt="Ảnh cây sẽ gửi" id="${prefix}Img" hidden><p id="${prefix}Info" role="status">Chưa chọn ảnh.</p></div>
      <label class="bd-photo-pick" for="${prefix}Input"><span>Chụp hoặc chọn ảnh cây</span><input type="file" aria-label="Chụp hoặc chọn ảnh cây" id="${prefix}Input" accept="image/*"></label>
      <button class="bd-line" type="button" id="${prefix}Remove" hidden>Bỏ ảnh này</button>
      <p class="bd-note">Ảnh được thu nhỏ trên thiết bị, tối đa 400 KB. Không tải ảnh lên khi chỉ chọn hoặc xem trước.</p>
    </section>`;
  }
  function photoControl(el,prefix,changed,initial=null){
    const $p=s=>el.querySelector('#'+prefix+s), input=$p('Input'), im=$p('Img'), info=$p('Info'), remove=$p('Remove');
    let photo=null,original=false,busy=false,seq=0;
    function update(){
      im.hidden=!photo;remove.hidden=!photo&&!busy;
      if(photo)im.src=photo.data;else im.removeAttribute('src');
      info.textContent=busy?'Đang chuẩn bị ảnh…':photo?
        (original?'Ảnh từ lần khám · ':'Ảnh vừa chọn · ')+photo.w+' × '+photo.h+' · '+Math.round(photo.bytes/1024)+' KB':'Chưa chọn ảnh.';
      changed();
    }
    async function choose(source,fromScan=false){
      const n=++seq;photo=null;original=false;busy=true;update();
      try{
        const p=await preparePhoto(source);
        if(n!==seq)return;
        photo=p;original=fromScan;busy=false;update();
      }catch(err){
        if(n!==seq)return;
        busy=false;input.value='';update();info.textContent=err.message||'Chưa chuẩn bị được ảnh.';
      }
    }
    input.addEventListener('change',()=>{if(input.files?.[0])choose(input.files[0]);});
    remove.addEventListener('click',()=>{seq++;photo=null;original=false;busy=false;input.value='';update();});
    const control={get photo(){return photo;},get original(){return original;},get busy(){return busy;},
      reset(){seq++;photo=null;original=false;busy=false;input.value='';update();}};
    // Chờ gán control xong trong biểu mẫu.
    if(initial)queueMicrotask(()=>choose(initial,true));
    return control;
  }
  function jpegBlob(p){
    const bin=atob(p.b64),b=Uint8Array.from(bin,c=>c.charCodeAt(0));
    return new Blob([b],{type:'image/jpeg'});
  }
  let dialog=null;
  function displayDialog(el){
    document.body.appendChild(el);
    const modal=typeof el.showModal==='function';
    if(modal){el.addEventListener('close',()=>{el.remove();if(dialog===el)dialog=null;});el.showModal();}
    else el.setAttribute('open','');
    return ()=>{if(modal)el.close();else{el.remove();if(dialog===el)dialog=null;}};
  }
  function openForm(lan){
    if(dialog?.open)return;
    const suggested=lan&&B.fromAI[lan.nhan];
    const clear=suggested&&!lan.khongKhop&&!lan.loiAnh?.length&&lan.tinCay>=.8;
    let initial=suggested&&!lan.khongKhop?suggested[0]:lan?'':crop;
    if(lan?.nhan==='benh_loet_chanh')initial='';
    const date=lan?B.dateVN(lan.t):getDate(),key=lan?'bx_consent_'+lan.id:null;
    let old=null;if(key)try{old=B.parse(localStorage.getItem(key));}catch(_){}
    const id=old?.id||rng(),el=dialog=document.createElement('dialog');
    el.className='bd-dialog';el.setAttribute('aria-labelledby','bdHeading');
    el.innerHTML=`<form id="bdForm" class="bd-form">
      <div class="bd-heading"><h2 id="bdHeading">Góp phiếu cho bản đồ</h2><button type="button" data-act="close" class="bd-close" aria-label="Đóng">×</button></div>
      <p class="bd-note">${lan?'Từ lần khám ngày '+B.vn(date)+'. Kiểm tra lại thông tin bên dưới.':'Ghi nhận điều bác quan sát được tại vườn.'} Cán bộ sẽ đối chiếu để công bố số liệu tổng hợp. ${nutNghe(lan?['bd_goi_y_ai','bd_huong_dan_phieu','bd_chon_anh','bd_dong_y']:['bd_huong_dan_phieu','bd_dong_y'])}</p>
      <div class="bd-fields">
        <label>Khu vực <select id="bxArea" required>${opt('','Chọn khu vực')}${areaOptions}</select></label>
        <label>Cây trồng <select id="bxPlant" required>${opt('','Chọn cây')}${cropOptions}</select></label>
        <label>Ngày quan sát <input type="date" id="bxDay" value="${date}" min="2026-01-01" max="${getDate()}" required></label>
        <label>Ghi nhận ban đầu <select id="bxSign" required></select></label>
      </div>
      <p class="bd-note">Nếu chưa rõ, giữ “Chưa xác định”.${lan?' Gợi ý của AI chỉ để tham khảo.':''}</p>
      ${photoBox('bxPhoto',apiOK?(lan?'Có thể dùng ảnh vừa khám hoặc chọn ảnh cây khác.':'Chọn ảnh cây để cán bộ dễ đối chiếu.'): 'Có thể lưu ảnh để tự gửi riêng kèm mã phiếu cho cán bộ.')}
      <p id="bxAIHint" class="bd-note" hidden></p>
      <label class="bd-consent"><input id="bxAgree" type="checkbox" required><span>Tôi đồng ý chia sẻ 4 mục trên cùng mã phiếu ngẫu nhiên${apiOK?', ảnh đã chọn và gợi ý AI kèm ảnh (nếu có) vào sổ riêng của cán bộ':''} để đối chiếu và tổng hợp lên bản đồ. Bản đồ chỉ hiện thống kê. Phiếu không yêu cầu tên, số điện thoại hay GPS.</span></label>
      <p id="bxEditWarning" class="bd-stamp" hidden>Đã có mã từ lần khám này. Hãy dùng Tra phiếu để bổ sung ảnh hoặc liên hệ cán bộ khi cần sửa thông tin.<br><button type="button" data-act="oldStatus" class="bd-line">Tra mã đã lưu</button></p>
      <button class="bd-main" type="submit">Xem lại phiếu</button>
      <p class="bd-note">Tự nguyện. Bước này chỉ xem trước trên máy.</p>
    </form>
    <div class="bd-form" id="bxPreview" hidden>
      <div class="bd-heading"><h2>Phiếu chờ đối chiếu</h2><button type="button" class="bd-close" data-act="close" aria-label="Đóng">×</button></div>
      <p id="bxRecap" class="bd-recap"></p><section class="bd-evidence" id="bxPhotoReview" hidden><strong>Ảnh kèm phiếu</strong><img id="bxPreviewImg" class="bd-review-image" alt="Kiểm tra ảnh cây trước khi gửi"><p class="bd-note" id="bxPreviewAI"></p></section>
      <p id="bxProofHint" class="bd-note"></p>
      <label>Mã phiếu<textarea id="bxCode" rows="2" readonly></textarea></label>
      <p class="bd-note">Giữ mã để tra phiếu, đề nghị sửa hoặc rút phiếu. Cùng một mã chỉ được tính một lần.</p>
      ${apiOK?'<button type="button" class="bd-main" data-act="send">Gửi đến sổ duyệt của nhóm</button><p class="bd-note">Bước này chuyển phiếu và ảnh đã chọn qua Google Apps Script. Ảnh nằm trong thư mục Drive riêng của nhóm.</p><button type="button" class="bd-ghost" data-act="status" hidden>Tra phiếu này</button>':'<p>Chuyển mã và ảnh (nếu có) qua kênh riêng hoặc đưa máy để cán bộ đối chiếu.</p>'}
      <div class="bd-actions"><button type="button" class="bd-ghost" data-act="copy">Chép mã</button>${navigator.share?'<button type="button" class="bd-ghost" data-act="share">Chia sẻ</button>':''}
      <button type="button" class="bd-ghost" data-act="save">Lưu phiếu</button><button type="button" data-act="savePhoto" class="bd-ghost" hidden>Lưu ảnh</button></div>
      <p class="bd-feedback" id="bxFeedback" role="status"></p>${nutNghe([],true)}
      <div class="bd-actions"><button type="button" class="bd-line" data-act="back">Sửa phiếu</button><button type="button" class="bd-line" data-act="close">Đóng</button></div>
    </div>`;
    const close=displayDialog(el);
    const area=$('bxArea'),plant=$('bxPlant'),sign=$('bxSign'),day=$('bxDay'),form=$('bdForm'),preview=$('bxPreview'),feedback=$('bxFeedback'),code=$('bxCode'),agree=$('bxAgree'),next=form.querySelector('[type=submit]');
    let sending=false,proof=null,meta=null;
    el.addEventListener('cancel',e=>{if(sending)e.preventDefault();});
    const ph=photoControl(el,'bxPhoto',()=>{next.disabled=ph.busy;agree.checked=false;aiHint();},lan?.anh||null);
    function aiHint(){
      const a=ph.original?aiFor(lan,plant.value):null,n=$('bxAIHint');
      n.hidden=!a;
      n.textContent=a?'Gợi ý từ ảnh khám: '+X.describeAI(a)+' · Điểm AI '+a.score+'%.':'';
    }
    area.value=old?.area||(lan?'':zone);plant.value=old?.crop||initial;
    if(old)day.value=old.day;
    const populate=()=>{
      const opts=['chua_ro',...B.choices(plant.value)];
      sign.innerHTML=opts.map(s=>opt(s,B.signs[s])).join('');
      if(clear&&opts.includes(suggested[1]))sign.value=suggested[1];
      aiHint();
    };
    populate();if(old)sign.value=old.sign;
    plant.addEventListener('change',populate);
    form.addEventListener('submit',evt=>{
      evt.preventDefault();if(ph.busy||!agree.checked||!form.reportValidity())return;
      const token=B.encode({area:area.value,crop:plant.value,day:day.value,sign:sign.value,id});
      if(!B.parse(token)){day.setCustomValidity('Kiểm tra ngày quan sát theo giờ Việt Nam.');day.reportValidity();day.oninput=()=>day.setCustomValidity('');return;}
      const shared=old&&recent().some(x=>x.id===old.id);
      if(shared&&token!==B.encode(old)){
        const warn=$('bxEditWarning');warn.hidden=false;
        day.setCustomValidity('Lần khám này đã có mã phiếu. Hãy tra mã hoặc liên hệ cán bộ để sửa.');day.reportValidity();day.setCustomValidity('');
        return;
      }
      $('bxEditWarning').hidden=true;
      if(key)try{localStorage.setItem(key,token);}catch(_){}
      proof=ph.photo;meta=proof&&ph.original?aiFor(lan,plant.value):null;
      form.hidden=true;preview.hidden=false;code.value=token;
      $('bxRecap').textContent=[B.zones[area.value].name,B.crops[plant.value],B.vn(day.value),B.signs[sign.value]].join(' · ');
      $('bxPhotoReview').hidden=!proof;
      if(proof)$('bxPreviewImg').src=proof.data;else $('bxPreviewImg').removeAttribute('src');
      $('bxPreviewAI').textContent=meta?'Gợi ý AI: '+X.describeAI(meta)+' · '+meta.score+'%.':'Ảnh quan sát do bác chọn, chưa có điểm AI kèm theo.';
      $('bxProofHint').textContent=proof?'Bác kiểm tra lại ảnh, bảo đảm chỉ có phần cây cần xem.':'Phiếu chưa có ảnh. Cán bộ cần ảnh gửi riêng hoặc kiểm tra trực tiếp mới xác nhận.';
      preview.querySelector('[data-act=savePhoto]').hidden=!proof;
      if(apiOK){preview.querySelector('[data-act=send]').textContent=proof?'Gửi phiếu kèm ảnh':'Gửi đến sổ duyệt của nhóm';preview.querySelector('[data-act=status]').hidden=true;}
      feedback.textContent='Bác kiểm tra thông tin trước khi gửi.';el.scrollTop=0;
    });
    el.addEventListener('click',async ev=>{
      const btn=ev.target.closest('[data-act]');if(!btn||sending)return;
      const token=code.value;
      switch(btn.dataset.act){
        case 'close':close();return;
        case 'status':close();openLookup(token);return;
        case 'oldStatus':if(apiOK&&old){close();openLookup(B.encode(old));}else if(old){window.__banXanh?.thongBao('Mã đã lưu: '+B.encode(old));}return;
        case 'back':preview.hidden=true;form.hidden=false;agree.checked=false;area.focus();return;
        case 'save':file('Phieu_BanXanhAI_'+id+'.txt',token+'\n','text/plain;charset=utf-8');remember(token);feedback.textContent='Đã lưu mã trong tệp. Giữ mã để tra phiếu.';return;
        case 'savePhoto':if(proof){file('BX_'+id+'_anh.jpg',jpegBlob(proof),'image/jpeg');feedback.textContent='Đã lưu ảnh để gửi riêng cùng mã phiếu.';}return;
        case 'share':
          try{
            const attachment=proof?new File([jpegBlob(proof)],'BX_'+id+'_anh.jpg',{type:'image/jpeg'}):null;
            if(attachment&&navigator.canShare?.({files:[attachment]}))await navigator.share({text:token,files:[attachment]});
            else{if(attachment)file(attachment.name,attachment,'image/jpeg');await navigator.share({text:token});}
            remember(token);feedback.textContent='Hãy kiểm tra mã và ảnh trong tin nhắn gửi cán bộ.';
          }catch(e){feedback.textContent=e.name==='AbortError'?'Đã hủy chia sẻ.':'Chưa chia sẻ được. Hãy lưu mã và ảnh nếu có.';}return;
        case 'copy':
          try{await navigator.clipboard.writeText(token);remember(token);feedback.textContent='Đã chép mã. Chuyển riêng cho cán bộ khi cần.';}
          catch(_){code.select();feedback.textContent='Giữ vào mã để sao chép thủ công.';}return;
        case 'send':{
          const r=B.parse(token);if(!apiOK||!r||!agree.checked)return;
          remember(token);sending=true;btn.disabled=true;
          const back=preview.querySelector('[data-act=back]');
          back.disabled=true;feedback.textContent=proof?'Đang gửi phiếu và ảnh…':'Đang gửi phiếu…';
          try{
            const reply=await remote(api,{method:'POST',body:JSON.stringify({v:2,action:'submit',code:token,consent:true,image:proof?.b64||null,ai:meta}),timeout:40000});
            if(!accepted(reply,r)){feedback.textContent=errorText(reply);btn.disabled=false;return;}
            datNghe(preview.querySelector('.bd-nghe'),reply.duplicate?[CAU_TT[reply.stage]]:['bd_da_nhan',CAU_TT[reply.stage]]);
            feedback.textContent=reply.duplicate?(proof&&!reply.attached?'Phiếu đã có trong sổ. Tra phiếu để gửi thêm ảnh nếu cần. ':'Mã phiếu đã có trong sổ. '):
              (reply.attached?'Đã nhận phiếu và ảnh minh chứng. ':'Đã nhận phiếu. ');
            feedback.textContent+=stateText(reply);
            btn.textContent='Đã nhận phiếu';back.hidden=true;preview.querySelector('[data-act=status]').hidden=false;
          }catch(_){feedback.textContent='Chưa kiểm tra được trạng thái gửi. Hãy giữ mã, tra phiếu hoặc thử lại với cùng mã.';datNghe(preview.querySelector('.bd-nghe'),['bd_chua_kiem_tra']);btn.disabled=false;preview.querySelector('[data-act=status]').hidden=false;}
          finally{sending=false;back.disabled=false;feedback.scrollIntoView({block:'nearest'});}
          return;
        }
      }
    });
  }

  // Tra đúng mã ngẫu nhiên. Dịch vụ chỉ trả trạng thái, số ảnh và kết luận đã công bố.
  // Liên kết Drive và ghi chú của cán bộ luôn giữ trong sổ quản lý riêng.
  function openLookup(token=''){
    if(!apiOK||dialog?.open)return;
    const el=dialog=document.createElement('dialog');el.className='bd-dialog';el.setAttribute('aria-labelledby','bxLookupTitle');
    const saved=recent();
    el.innerHTML=`<form class="bd-form" id="bxLookup">
      <div class="bd-heading"><h2 id="bxLookupTitle">Tra phiếu và bổ sung ảnh</h2><button type="button" class="bd-close" data-close aria-label="Đóng">×</button></div>
      <p class="bd-note">Dùng mã bác đã giữ khi gửi phiếu để kiểm tra phản hồi của cán bộ.</p>
      ${saved.length?`<label>Phiếu đã lưu trên máy<select id="bxRecent">${opt('','Chọn phiếu')}${saved.map(r=>opt(B.encode(r),B.crops[r.crop]+' · '+B.zones[r.area].name+' · '+B.vn(r.day)+' · …'+r.id.slice(-4))).join('')}</select></label>`:''}
      <label>Mã phiếu<input type="text" id="bxFindCode" class="bd-receipt-input" placeholder="BX1-…" maxlength="90" required autocomplete="off" spellcheck="false"></label>
      <button type="submit" class="bd-main" id="bxSearch">Kiểm tra phiếu</button>
      <p class="bd-feedback" id="bxLookupInfo" role="status">Nhập mã để tra cứu.</p>${nutNghe([],true)}
      <section id="bxExtra" class="bd-extra" hidden>
        <h3>Gửi thêm ảnh</h3><p class="bd-note">Chụp rõ vết bất thường hoặc góc khác của cùng cây, cùng lượt quan sát. Sổ giữ cả ảnh trước và ảnh bổ sung, tối đa 2 ảnh.</p>
        ${photoBox('bxSupplement','Chọn ảnh khác để cán bộ có thêm căn cứ.',false)}
        <label class="bd-consent"><input id="bxExtraAgree" type="checkbox"><span>Tôi đồng ý chuyển ảnh bổ sung này vào thư mục riêng của cán bộ cùng mã phiếu trên.</span></label>
        <button type="button" class="bd-main" id="bxAddPhoto" disabled>Gửi ảnh bổ sung</button>
      </section>
      <p class="bd-note">Cán bộ có thể cần kiểm tra trực tiếp. Nếu kết luận chưa rõ, giữ mã để trao đổi riêng. Không gửi mã phiếu của người khác.</p>
    </form>`;
    const close=displayDialog(el),input=$('bxFindCode'),feedback=$('bxLookupInfo'),extra=$('bxExtra'),search=$('bxSearch'),agree=$('bxExtraAgree'),add=$('bxAddPhoto');
    let r=null,busy=false,known=false;
    const control=photoControl(el,'bxSupplement',()=>{agree.checked=false;add.disabled=control.busy||!control.photo||busy;});
    const toggle=(v)=>{busy=v;search.disabled=v;input.disabled=v;if($('bxRecent'))$('bxRecent').disabled=v;add.disabled=v||control.busy||!control.photo||!known;};
    const nghe=el.querySelector('.bd-nghe');
    const reset=()=>{r=null;known=false;extra.hidden=true;control.reset();datNghe(nghe,[]);feedback.textContent='Bấm Kiểm tra phiếu sau khi nhập mã.';};
    input.value=token||saved[0]&&B.encode(saved[0])||'';
    input.addEventListener('input',reset);
    $('bxRecent')?.addEventListener('change',e=>{input.value=e.target.value;reset();});
    const result=reply=>{
      known=reply.canAdd;
      feedback.textContent=stateText(reply)+(reply.stage==='need_photo'&&!reply.canAdd?' Sổ đã có đủ hai ảnh. Hãy liên hệ cán bộ để kiểm tra trực tiếp.':'');
      extra.hidden=!reply.canAdd;control.reset();
      datNghe(nghe,[CAU_TT[reply.stage]]);
    };
    $('bxLookup').addEventListener('submit',async e=>{
      e.preventDefault();if(busy)return;
      r=B.parse(input.value);extra.hidden=true;known=false;control.reset();datNghe(nghe,[]);
      if(!r){feedback.textContent='Mã chưa đúng. Chép đủ mã BX1-…';return;}
      input.value=B.encode(r);toggle(true);feedback.textContent='Đang kiểm tra…';
      try{
        const reply=await remote(api,{method:'POST',body:JSON.stringify({v:2,action:'status',code:B.encode(r)})});
        if(!accepted(reply,r)){feedback.textContent=errorText(reply);return;}
        remember(B.encode(r));result(reply);
      }catch(_){feedback.textContent='Chưa kết nối được sổ. Kiểm tra mạng và giữ mã phiếu.';datNghe(nghe,['bd_chua_kiem_tra']);}
      finally{toggle(false);}
    });
    add.addEventListener('click',async()=>{
      if(busy||!known||!r||!agree.checked||!control.photo||control.busy){
        if(!agree.checked)agree.reportValidity(),feedback.textContent='Bác cần đồng ý chia sẻ ảnh để gửi.';
        return;
      }
      const p=control.photo;toggle(true);feedback.textContent='Đang gửi ảnh bổ sung…';
      try{
        const reply=await remote(api,{method:'POST',body:JSON.stringify({v:2,action:'supplement',code:B.encode(r),consent:true,image:p.b64}),timeout:40000});
        if(!accepted(reply,r)){feedback.textContent=errorText(reply);return;}
        result(reply);
        if(reply.attached&&!reply.samePhoto&&reply.stage==='waiting')datNghe(nghe,['bd_da_nhan_anh']);
        feedback.textContent=(reply.samePhoto?'Ảnh này đã nằm trong sổ. ':reply.attached?'Đã nhận thêm ảnh. ':'Phiếu đã đổi trạng thái. ')+feedback.textContent;
      }catch(_){feedback.textContent='Chưa kiểm tra được kết quả gửi. Bấm Kiểm tra phiếu trước khi gửi lại ảnh.';datNghe(nghe,['bd_chua_kiem_tra']);}
      finally{toggle(false);feedback.scrollIntoView({block:'nearest'});}
    });
    el.querySelector('[data-close]').onclick=()=>{if(!busy)close();};
    el.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
    if(input.value&&B.parse(input.value))queueMicrotask(()=>search.click());
  }
  document.addEventListener('banxanh:ketqua',evt=>{
    const {box,lan}=evt.detail;
    const btn=document.createElement('button');
    btn.type='button';btn.className='bd-contribute';btn.innerHTML=ico('M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM9 10h6M12 7v6')+'Góp phiếu cho bản đồ';
    btn.addEventListener('click',()=>openForm(lan));
    const line=box.querySelector('.hanh-dong'); if(line)line.after(btn);
  });
  document.addEventListener('click',e=>{if(e.target.closest('[data-bx-map]'))window.__banXanh.moMan('man-bando');});
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-bd-doc]'),X2=window.__banXanh;if(!b||!X2||!X2.docDanhSach)return;
    if(X2.dangDoc&&X2.dangDoc()){X2.dungDoc();return;}
    const ds=b.dataset.bdDoc.split(',').filter(Boolean);if(ds.length)X2.docDanhSach(ds);
  });
  window.BanXanhBanDo={ve:show};
})();
