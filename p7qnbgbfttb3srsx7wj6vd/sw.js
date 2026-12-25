// オフラインでも起動できるように、アプリ本体と部品を端末に取っておく。
// 版はビルドのたびに中身から決まり、変わったときだけ全部を取り直す。
const CACHE = 'tabemonosashi-91ebd2a4f59d';
const PARTS = ['manifest.webmanifest', 'icon180.png', 'icon192.png', 'icon512.png'];
const HOME = new URL('./', self.registration.scope).href;

/* 本体は「./」で開ける置き場所と、「index.html」と書かないと開けない置き場所のどちらでも取れるようにする */
async function fetchApp() {
  for (const url of [HOME, `${HOME}index.html`]) {
    const res = await fetch(url, { cache: 'reload' }).catch(() => null);
    const html = res?.ok ? await res.text() : '';
    if (html.includes('data-catalog')) return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
  }
  throw new Error('アプリ本体を取得できません');
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.put(HOME, await fetchApp());
    await cache.addAll(PARTS.map((path) => new Request(HOME + path, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith('tabemonosashi-') && name !== CACHE) await caches.delete(name);
    await self.clients.claim();
  })());
});

/* 取ってあるものを優先して返す。アプリに関係のないファイルには手を出さない。
   商品画像は数が多いので、一度表示したものだけを取っておく */
self.addEventListener('fetch', (e) => {
  const url = e.request.url.replace(/[?#].*$/s, '');
  const key = url === `${HOME}index.html` ? HOME : url;
  const isImage = key.startsWith(`${HOME}images/thumbs/`) && key.endsWith('.webp');
  if (e.request.method !== 'GET' || (key !== HOME && !isImage && !PARTS.some((path) => key === HOME + path))) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(key);
    if (hit) return hit;
    const res = await fetch(e.request).catch(() => null);
    if (isImage && (!res || !res.ok)) {
      // オフラインで未取得の画像は、エラーにせず1pxの画像で返す。画面側はこれを「画像なし」とみなし、アイコンを出す
      return new Response('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"></svg>',
        { headers: { 'content-type': 'image/svg+xml' } });
    }
    if (isImage) cache.put(key, res.clone());
    return res;
  })());
});
