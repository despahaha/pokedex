/* Offline cache. The version changes whenever the page changes, so an update replaces the old copy. */
const CACHE = 'pokedex-14752e46f5';
const ASSETS = ["./", "index.html", "fonts.css", "manifest.webmanifest", "widget.json", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "fonts/BeVietnamPro-400-latin-ext.woff2", "fonts/BeVietnamPro-400-latin.woff2", "fonts/BeVietnamPro-400-vietnamese.woff2", "fonts/BeVietnamPro-700-latin-ext.woff2", "fonts/BeVietnamPro-700-latin.woff2", "fonts/BeVietnamPro-700-vietnamese.woff2", "fonts/BeVietnamPro-800-latin-ext.woff2", "fonts/BeVietnamPro-800-latin.woff2", "fonts/BeVietnamPro-800-vietnamese.woff2", "assistant/ocr-glue.js"];
/* Pokémon sprites are kept as you view them, in their own cache that survives app updates. */
const SPRITES = 'pokedex-sprites-v1';
/* Each game's data is kept once opened. File names change when the data does, so old ones are pruned. */
const DATA = 'pokedex-data-v1';
const DATA_FILES = ["data/red-118a58abfa.json", "data/blue-1e8a13c503.json", "data/yellow-e817d9c119.json", "data/gold-d49b2ce35b.json", "data/silver-57a580b490.json", "data/crystal-4817d2f6cc.json", "data/ruby-1075698b2a.json", "data/sapphire-0f244db01f.json", "data/emerald-341ea66bd7.json", "data/firered-02c71a444e.json", "data/leafgreen-6a86e42709.json", "data/diamond-ad5885b7d9.json", "data/pearl-e32cabeed8.json", "data/platinum-7ab5d2cf98.json", "data/heartgold-e6123b3e6f.json", "data/soulsilver-3c354c1e62.json", "data/black-ae36abdc79.json", "data/white-bf472d65f4.json", "data/black-2-5a9809e1de.json", "data/white-2-b82952ef21.json", "data/x-e212a5b8d8.json", "data/y-0350794e78.json", "data/omega-ruby-013c3ba8ee.json", "data/alpha-sapphire-f7fcaa500b.json", "data/sun-7ce2e4e620.json", "data/moon-1e15b4ebd5.json", "data/ultra-sun-035b456c33.json", "data/ultra-moon-ef012efc2f.json", "data/lets-go-pikachu-8d3a652099.json", "data/lets-go-eevee-8f478f0ef4.json", "data/sword-c407b1140d.json", "data/shield-efc6230107.json", "data/where-a044a9958a.json", "data/items-red-7cc120f8ab.json", "data/items-blue-c08c4e30c2.json", "data/items-yellow-c70b64edeb.json", "data/items-gold-8ef8ef4326.json", "data/items-silver-4afb98b5df.json", "data/items-crystal-1705fb9f45.json", "data/items-ruby-a60833d65b.json", "data/items-sapphire-3842f2e413.json", "data/items-emerald-ac76955ec3.json", "data/items-firered-4140ac87e8.json", "data/items-leafgreen-d1141e5665.json", "data/items-diamond-b17979d6cc.json", "data/items-pearl-1b83b7bd86.json", "data/items-platinum-15cbf33aac.json", "data/items-heartgold-f7ee7ecce7.json", "data/items-soulsilver-397cdf64c6.json", "data/items-black-4997553397.json", "data/items-white-784fbb341b.json", "data/items-black-2-54edd5b43e.json", "data/items-white-2-ec2e590cf6.json", "data/items-x-231967f595.json", "data/items-y-8a5312f794.json", "data/items-omega-ruby-95f4381abd.json", "data/items-alpha-sapphire-0d69b5924d.json", "data/items-sun-8c30e6bb79.json", "data/items-moon-038dd1cac1.json", "data/items-ultra-sun-96e5c2b33f.json", "data/items-ultra-moon-2bef551481.json", "data/items-lets-go-pikachu-d85b837781.json", "data/items-lets-go-eevee-fb8e40a2a4.json", "data/items-sword-013942e4a9.json", "data/items-shield-bfbdfb1040.json"];
/* The Ask tab's photo reader and the assistant's library, from jsDelivr at pinned versions: kept once fetched, for offline use. */
const CDN = 'pokedex-cdn-v1';
const CDN_FILES = ['https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/', 'https://cdn.jsdelivr.net/npm/@techstark/opencv-js@4.9.0-release.3/',
  'https://cdn.jsdelivr.net/npm/@gutenye/ocr-models@1.4.2/', 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.88/'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  /* only this app's own old caches: the assistant's model (webllm/...) lives in Cache Storage too and must survive updates */
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('pokedex-') && ![CACHE, SPRITES, DATA, CDN].includes(k)).map(k => caches.delete(k))))
    .then(() => caches.open(DATA)).then(c => c.keys().then(reqs => Promise.all(reqs
      .filter(r => !DATA_FILES.some(f => r.url.endsWith('/' + f))).map(r => c.delete(r)))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'raw.githubusercontent.com' && url.pathname.startsWith('/PokeAPI/sprites/')) {
    /* saved copy first; otherwise fetch and keep it. A failed fetch makes the page try the next picture. */
    e.respondWith(caches.open(SPRITES).then(c => c.match(req.url).then(hit => hit || fetch(req).then(r => {
      if (r.ok) c.put(req.url, r.clone());
      return r;
    }))));
    return;
  }
  if (CDN_FILES.some(p => req.url.startsWith(p))) {
    e.respondWith(caches.open(CDN).then(c => c.match(req.url).then(hit => hit || fetch(req).then(r => {
      if (r.ok) c.put(req.url, r.clone());
      return r;
    }))));
    return;
  }
  if (url.origin !== location.origin) return;
  const start = new URL('./', self.location).pathname;
  if (url.pathname.startsWith(start + 'data/')) {
    e.respondWith(caches.open(DATA).then(c => c.match(req).then(hit => hit || fetch(req).then(r => {
      if (r.ok) c.put(req, r.clone());
      return r;
    }))));
    return;
  }
  /* page itself: try the network first so updates arrive, fall back to the saved copy when offline */
  if (req.mode === 'navigate') {
    /* only the app's own start page is saved; other pages here (the old address) go straight to the network */
    if (url.pathname !== start && url.pathname !== start + 'index.html') return;
    /* no-cache: ask the server every time, so a new version shows on the next open instead of up to 10 minutes later */
    e.respondWith(fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' }).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put('./', copy)); return r; })
      .catch(() => caches.match('./')));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});
