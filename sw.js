// 麻將的離線快取：第二次打開不用再下載整個網頁、語音、音效、牌面圖（秒開、省流量）
// - 網址帶 ?v= 的檔案（語音、音效、牌面）：內容變了網址就會變，所以放心直接用快取
// - 網頁本身和其他圖：先用快取馬上打開，背景再跟伺服器確認有沒有新版（沒變只回 304，幾乎不花流量）
// - 遊戲網頁檢查新版時用 cache:'reload'，這種請求一律直接上網並更新快取
// - 伺服器（workers.dev）、LINE 登入等其他網站：完全不經過這裡
const CACHE = 'mj-v1';
const FONT = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

async function put(req, res) {
  if (!res || !(res.ok || res.type === 'opaque')) return;
  const c = await caches.open(CACHE);
  const u = new URL(req.url);
  if (u.searchParams.has('v')) {   // 同一個檔案的舊版本刪掉，不佔空間
    for (const k of await c.keys()) { const o = new URL(k.url); if (o.origin === u.origin && o.pathname === u.pathname && o.search !== u.search) await c.delete(k); }
  }
  await c.put(req, res);
}
// 網頁本身不管網址後面帶什麼參數（?flat、?tk=…）都存成同一份
const isPage = (req, u) => u.origin === self.location.origin && (req.mode === 'navigate' || /\/$|\.html$/.test(u.pathname));
const key = req => { const u = new URL(req.url); return isPage(req, u) ? new Request(u.origin + u.pathname) : req; };

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  const same = u.origin === self.location.origin;
  if (!same && !FONT.test(req.url)) return;
  if (same && (u.pathname.endsWith('/sw.js') || u.pathname.startsWith('/__'))) return;
  if (req.headers.get('range')) return;   // 影音分段讀取：交給瀏覽器
  const k = key(req);
  // 檢查新版（cache:'reload'／'no-store'）：直接上網，順便更新快取
  if (req.cache === 'reload' || req.cache === 'no-store') {
    e.respondWith(fetch(req).then(res => { e.waitUntil(put(k, res.clone())); return res; }));
    return;
  }
  // 不會變的檔案（?v=）和字型：有快取就直接用
  if (u.searchParams.has('v') || FONT.test(req.url)) {
    e.respondWith(caches.match(k).then(hit => hit || fetch(req).then(res => { e.waitUntil(put(k, res.clone())); return res; })));
    return;
  }
  // 其他（網頁本身、圖示）：先給快取，背景確認新版
  e.respondWith(caches.match(k).then(hit => {
    const net = fetch(new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' })).then(res => { put(k, res.clone()); return res; });
    if (hit) { e.waitUntil(net.catch(() => { })); return hit; }
    return net;
  }));
});
