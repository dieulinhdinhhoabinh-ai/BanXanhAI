/* Bản Xanh AI – lưu các tệp trên máy để mở được khi mất sóng.
   Trang, app.js, dieu_tri.json: ưu tiên bản mới trên mạng, mất mạng thì dùng bản đã lưu.
   Mô hình, thư viện, phông chữ: dùng bản đã lưu. Khi thay mô hình mới, đổi số phiên bản CACHE. */
const CACHE = 'banxanhai-v11'; // đổi số này mỗi khi thay file ghi âm, ảnh, logo
const FONTS = ['latin', 'latin-ext', 'vietnamese'].flatMap((s) => [400, 600, 800].map((w) => `fonts/be-vietnam-pro-${s}-${w}-normal.woff2`));
const FILES = ['./', 'index.html', 'app.js', 'dieu_tri.json', 'mua_vu.js', 'mua_vu.css', 'tien_ich.js', 'tien_ich.css', 'mua_vu.json', 'ban_tin.json', 'manifest.webmanifest', 'fonts/fonts.css', ...FONTS,
  'vendor/tf.min.js', 'vendor/html2pdf.bundle.min.js', 'model/model.json', 'model/group1-shard1of1.bin',
  'img/icon-64.png', 'img/icon-192.png', 'img/icon-512.png', 'img/icon-maskable-512.png', 'img/logo-ngang.png', 'img/canh-ban.jpg'];
const NET_FIRST = /(\/|index\.html|app\.js|mua_vu\.js|mua_vu\.css|tien_ich\.js|tien_ich\.css|dieu_tri\.json|mua_vu\.json|ban_tin\.json|manifest\.webmanifest|danh_sach\.json)$/;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES).then(() => luuGiongMuong(c))).then(() => self.skipWaiting()));
});
/* Giọng đọc ghi âm (tiếng Mường, tiếng Việt): nếu đã có file ghi âm thì lưu sẵn để nghe được khi mất sóng. Thiếu file nào thì bỏ qua. */
function luuGiongMuong(c) {
  return Promise.all(['muong', 'vi'].map((ngu) => fetch(`audio/${ngu}/danh_sach.json`, { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => d && d.cau ? Promise.all(['danh_sach.json', ...Object.values(d.cau)].map((f) => c.add(`audio/${ngu}/${f}`).catch(() => {}))) : null)
    .catch(() => {})));
}
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
const fromCache = (req) => caches.match(req, { ignoreSearch: true });
function networkFirst(req) {
  const net = fetch(new Request(req.url, { cache: 'no-cache' })).then((res) => {
    if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  });
  const slow = new Promise((r) => setTimeout(r, 4000)).then(() => fromCache(req));
  return Promise.race([net, slow]).then((res) => res || net).catch(() => fromCache(req).then((hit) => hit || net));
}
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  if (/danh_sach\.json$/.test(url.pathname)) {
    // danh sách giọng ghi âm: chưa có hoặc đang mất sóng thì trả danh sách rỗng, không báo lỗi
    e.respondWith(networkFirst(e.request).catch(() => new Response('{}', { headers: { 'Content-Type': 'application/json' } })));
  } else if (NET_FIRST.test(url.pathname)) e.respondWith(networkFirst(e.request));
  else e.respondWith(fromCache(e.request).then((hit) => hit || fetch(e.request).then((res) => {
    if (res && res.ok && /\/audio\//.test(url.pathname)) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  })));
});
