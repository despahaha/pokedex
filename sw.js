/* Offline cache. The version changes whenever the page changes, so an update replaces the old copy. */
const CACHE = 'pokedex-26886a0a65';
const ASSETS = ["./", "index.html", "fonts.css", "manifest.webmanifest", "widget.json", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "fonts/PressStart2P-latin-ext.woff2", "fonts/PressStart2P-latin.woff2", "fonts/VT323-latin-ext.woff2", "fonts/VT323-latin.woff2", "fonts/VT323-vietnamese.woff2", "assistant/ocr-glue.js"];
/* Pokémon sprites are kept as you view them, in their own cache that survives app updates. */
const SPRITES = 'pokedex-sprites-v1';
/* Each game's data is kept once opened. File names change when the data does, so old ones are pruned. */
const DATA = 'pokedex-data-v1';
const DATA_FILES = ["data/red-118a58abfa.json", "data/blue-1e8a13c503.json", "data/yellow-e817d9c119.json", "data/gold-08b5a58585.json", "data/silver-ad60e75ed1.json", "data/crystal-ca3b716951.json", "data/ruby-1075698b2a.json", "data/sapphire-0f244db01f.json", "data/emerald-341ea66bd7.json", "data/firered-02c71a444e.json", "data/leafgreen-6a86e42709.json", "data/diamond-6d700dfee4.json", "data/pearl-0ac951fa95.json", "data/platinum-7ab5d2cf98.json", "data/heartgold-e6123b3e6f.json", "data/soulsilver-3c354c1e62.json", "data/black-706459e3d1.json", "data/white-0b65d3faaf.json", "data/black-2-5a9809e1de.json", "data/white-2-294662c1cc.json", "data/x-e212a5b8d8.json", "data/y-0350794e78.json", "data/omega-ruby-95be42e36f.json", "data/alpha-sapphire-1cfdacc884.json", "data/sun-4f488e454e.json", "data/moon-f1723991c9.json", "data/ultra-sun-5fc50bfc4d.json", "data/ultra-moon-192b9c2dab.json", "data/lets-go-pikachu-a1fef95415.json", "data/lets-go-eevee-776233495e.json", "data/sword-f42cb042d5.json", "data/shield-1f52dc2046.json", "data/where-a044a9958a.json", "data/items-red-a3e26011e5.json", "data/items-blue-73df9b18b5.json", "data/items-yellow-0081c2546c.json", "data/items-gold-089a31f9c7.json", "data/items-silver-febbce4dc9.json", "data/items-crystal-c3ee1b9805.json", "data/items-ruby-5bb9bbdf3b.json", "data/items-sapphire-360e9b62d6.json", "data/items-emerald-132b5ded1a.json", "data/items-firered-e529a87cb8.json", "data/items-leafgreen-c201cb87af.json", "data/items-diamond-282dad9550.json", "data/items-pearl-36858cee75.json", "data/items-platinum-a62e304c2a.json", "data/items-heartgold-7c49b692b6.json", "data/items-soulsilver-d4a8822a17.json", "data/items-black-02ea74cfae.json", "data/items-white-4c73057a73.json", "data/items-black-2-6ca9d98078.json", "data/items-white-2-45ed6df8f3.json", "data/items-x-9c014dd0bf.json", "data/items-y-7ff0e12a8f.json", "data/items-omega-ruby-448c4baad3.json", "data/items-alpha-sapphire-9403176aef.json", "data/items-sun-7da42db1f9.json", "data/items-moon-fc5605aaa6.json", "data/items-ultra-sun-08c8dd07b2.json", "data/items-ultra-moon-f0c94cfaec.json", "data/items-lets-go-pikachu-41c731cdc6.json", "data/items-lets-go-eevee-01989f509d.json", "data/items-sword-5f7a7e8bb3.json", "data/items-shield-6511f6a626.json"];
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
