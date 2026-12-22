/* Bản Xanh AI – tăng phiên bản khi thay giao diện, tài nguyên hoặc mô hình. */
const PREFIX='banxanhai:'+self.registration.scope+':';
const CACHE=PREFIX+'v34-anh-5-cay';
const ROOT=new URL('./',self.location.href);
const core=['index.html','app.js','xa/cac_xa.js','cau_hinh.js','ban_do_core.js','cong_dong.js','cong_dong.css','thong_ke.js',
 'mua_vu.js','mo_phong.js','mua_vu.css','tien_ich.js','tien_ich.css','dieu_tri.json','mua_vu.json','ban_tin.json','ban_do.json'];
const extras=['manifest.webmanifest','img/icon-64.png','img/icon-192.png','img/icon-512.png',
 'img/icon-maskable-512.png','img/logo-ngang.png','img/canh-ban.jpg',
 ...['lua_1','lua_2','lua_3','lua_4','lua_5','ngo_1','ngo_2','ngo_3a','ngo_3','ngo_4','ngo_5',
  'mia_1','mia_1_goc','mia_2','mia_3','mia_4',
  'cam_1','cam_2','cam_3','cam_4','cam_5','cam_6',
  'chanh_1','chanh_2','chanh_3','chanh_4','chanh_5'].map(t=>`img/giai_doan/${t}.webp`),'fonts/fonts.css','vendor/tf.min.js',
 'vendor/html2pdf.bundle.min.js','model/model.json','model/group1-shard1of1.bin',
 ...['latin','latin-ext','vietnamese'].flatMap(s=>[400,600,800].map(w=>`fonts/be-vietnam-pro-${s}-${w}-normal.woff2`))];
const pathFor=s=>new URL(s,ROOT).href;
async function store(cache,item){
  const url=pathFor(item);
  const res=await fetch(url,{cache:'reload'});
  if(!res.ok||res.status===206) throw Error(item);
  if(item.endsWith('.json'))await res.clone().json();
  await cache.put(url,res.clone());return res;
}
async function prefetchAudio(cache,lang){
  const dir='audio/'+lang+'/';
  const list=await (await store(cache,dir+'danh_sach.json')).json();
  const queue=Object.values(list.cau||{}).filter(f=>typeof f==='string'&&!/[\\/:]/.test(f)&&!f.includes('..'));
  await Promise.all(Array.from({length:4},async()=>{
    while(queue.length)try{await store(cache,dir+queue.shift());}catch(_){}
  }));
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await Promise.all(core.map(f=>store(cache,f)));
  // Thiếu giọng, phông, ảnh hoặc tệp mô hình không ngăn tải phần bản đồ và mùa vụ.
  await Promise.allSettled([...extras.map(f=>store(cache,f)),prefetchAudio(cache,'muong'),prefetchAudio(cache,'vi')]);
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
// Tệp động có thể đổi trên Pages, luôn hỏi mạng trước. Mã giao diện dùng đồng bộ theo phiên bản.
const fresh=new Set(['ban_do.json','ban_tin.json','mua_vu.json','dieu_tri.json','cau_hinh.js','xa/cac_xa.js','audio/vi/danh_sach.json','audio/muong/danh_sach.json']);
async function respond(req,item){
  const cache=await caches.open(CACHE), url=pathFor(item);
  const saved=await cache.match(url);
  const range=req.headers.get('Range');
  if(range&&saved&&item.startsWith('audio/')){
    const m=/^bytes=(\d+)-(\d*)$/.exec(range);
    if(m){
      const bytes=await saved.arrayBuffer(), start=Number(m[1]), end=Math.min(m[2]?Number(m[2]):bytes.byteLength-1,bytes.byteLength-1);
      if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+bytes.byteLength}});
      return new Response(bytes.slice(start,end+1),{status:206,headers:{
        'Content-Type':saved.headers.get('Content-Type')||'audio/mpeg','Accept-Ranges':'bytes',
        'Content-Length':String(end-start+1),'Content-Range':`bytes ${start}-${end}/${bytes.byteLength}`}});
    }
  }
  // Dữ liệu riêng của từng xã (xa/<mã xã>/…) luôn hỏi mạng trước, mất mạng thì dùng bản đã lưu.
  if(saved&&!fresh.has(item)&&!item.startsWith('xa/'))return saved;
  const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),saved?5000:30000);
  try{
    const res=await fetch(req,{cache:'no-cache',signal:ctrl.signal});
    if(!res.ok){if(saved)throw Error('Chưa tải được');return res;}
    if(res.status===200&&!range){
      if(item.endsWith('.json'))await res.clone().json();
      try{await cache.put(url,res.clone());}catch(_){}
    }
    return res;
  }catch(err){
    if(saved){
      if(item==='ban_do.json'||/^xa\/[a-z0-9-]+\/ban_do\.json$/.test(item)){
        const headers=new Headers(saved.headers);headers.set('X-BX-Source','cached');
        return new Response(saved.body,{headers});
      }
      return saved;
    }
    if(item.endsWith('/danh_sach.json'))return new Response('{}',{headers:{'Content-Type':'application/json'}});
    return new Response('Chưa có bản lưu trên máy.',{status:503});
  }finally{clearTimeout(timeout);}
}
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin!==ROOT.origin||!url.pathname.startsWith(ROOT.pathname))return;
  const item=url.pathname.slice(ROOT.pathname.length)||'index.html';
  if(!core.includes(item)&&!extras.includes(item)&&!item.startsWith('audio/')&&!item.startsWith('model/')&&!/^xa\/[a-z0-9-]+(\/[a-z0-9_]+\.json)?$|^xa\/cac_xa\.js$/.test(item))return;
  event.respondWith(respond(req,item));
});
