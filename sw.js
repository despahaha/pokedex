/* Offline cache. The version changes whenever the page changes, so an update replaces the old copy. */
const CACHE = 'pokedex-89eef3948b';
const ASSETS = ["./", "index.html", "fonts.css", "manifest.webmanifest", "widget.json", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "fonts/BeVietnamPro-400-latin-ext.woff2", "fonts/BeVietnamPro-400-latin.woff2", "fonts/BeVietnamPro-400-vietnamese.woff2", "fonts/BeVietnamPro-700-latin-ext.woff2", "fonts/BeVietnamPro-700-latin.woff2", "fonts/BeVietnamPro-700-vietnamese.woff2", "fonts/BeVietnamPro-800-latin-ext.woff2", "fonts/BeVietnamPro-800-latin.woff2", "fonts/BeVietnamPro-800-vietnamese.woff2", "assistant/ocr-glue.js"];
/* Pokémon sprites are kept as you view them, in their own cache that survives app updates. */
const SPRITES = 'pokedex-sprites-v1';
/* Each game's data is kept once opened. File names change when the data does, so old ones are pruned. */
const DATA = 'pokedex-data-v1';
const DATA_FILES = ["data/red-118a58abfa.json", "data/blue-1e8a13c503.json", "data/yellow-e817d9c119.json", "data/gold-08b5a58585.json", "data/silver-ad60e75ed1.json", "data/crystal-ca3b716951.json", "data/ruby-1075698b2a.json", "data/sapphire-0f244db01f.json", "data/emerald-341ea66bd7.json", "data/firered-02c71a444e.json", "data/leafgreen-6a86e42709.json", "data/diamond-ad5885b7d9.json", "data/pearl-e32cabeed8.json", "data/platinum-7ab5d2cf98.json", "data/heartgold-e6123b3e6f.json", "data/soulsilver-3c354c1e62.json", "data/black-ae36abdc79.json", "data/white-bf472d65f4.json", "data/black-2-5a9809e1de.json", "data/white-2-b82952ef21.json", "data/x-e212a5b8d8.json", "data/y-0350794e78.json", "data/omega-ruby-013c3ba8ee.json", "data/alpha-sapphire-f7fcaa500b.json", "data/sun-7ce2e4e620.json", "data/moon-1e15b4ebd5.json", "data/ultra-sun-035b456c33.json", "data/ultra-moon-ef012efc2f.json", "data/lets-go-pikachu-8d3a652099.json", "data/lets-go-eevee-8f478f0ef4.json", "data/sword-c407b1140d.json", "data/shield-efc6230107.json", "data/where-a044a9958a.json", "data/items-red-cfbfb5ce87.json", "data/items-blue-3428d909e3.json", "data/items-yellow-9c60c84a01.json", "data/items-gold-1a526867c7.json", "data/items-silver-98565b40b3.json", "data/items-crystal-ebbf63e7d0.json", "data/items-ruby-c5ef75f41c.json", "data/items-sapphire-7cbd4207ca.json", "data/items-emerald-354163c11e.json", "data/items-firered-199a3b1c68.json", "data/items-leafgreen-0bdb5b780e.json", "data/items-diamond-7c91a08e9a.json", "data/items-pearl-5a7e2f8460.json", "data/items-platinum-881356eb6f.json", "data/items-heartgold-1c45d8234a.json", "data/items-soulsilver-e52bbf3d6b.json", "data/items-black-27f3b441d0.json", "data/items-white-788f30631d.json", "data/items-black-2-3352ee6fa9.json", "data/items-white-2-2a35f030f2.json", "data/items-x-85f1b75e69.json", "data/items-y-5047c40f6c.json", "data/items-omega-ruby-db7a1dbe9a.json", "data/items-alpha-sapphire-9ccc36c8bc.json", "data/items-sun-b44cd5ad35.json", "data/items-moon-d8195f61da.json", "data/items-ultra-sun-f696299a01.json", "data/items-ultra-moon-0ac1278fcf.json", "data/items-lets-go-pikachu-26c0632284.json", "data/items-lets-go-eevee-dae6591d1c.json", "data/items-sword-baa3e83d34.json", "data/items-shield-2e91cc7c2a.json"];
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
