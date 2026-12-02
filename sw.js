/* Offline cache. The version changes whenever the page changes, so an update replaces the old copy. */
const CACHE = 'pokedex-f72a122dec';
const ASSETS = ["./", "index.html", "fonts.css", "manifest.webmanifest", "widget.json", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "fonts/PressStart2P-latin-ext.woff2", "fonts/PressStart2P-latin.woff2", "fonts/VT323-latin-ext.woff2", "fonts/VT323-latin.woff2", "fonts/VT323-vietnamese.woff2", "assistant/ocr-glue.js"];
/* Pokémon sprites are kept as you view them, in their own cache that survives app updates. */
const SPRITES = 'pokedex-sprites-v1';
/* Each game's data is kept once opened. File names change when the data does, so old ones are pruned. */
const DATA = 'pokedex-data-v1';
const DATA_FILES = ["data/red-aef8fd7e54.json", "data/blue-0b291955a9.json", "data/yellow-16363a1d71.json", "data/gold-cda85421db.json", "data/silver-bc2596c9f8.json", "data/crystal-fcf2361972.json", "data/ruby-6be73bdb47.json", "data/sapphire-44b53d9a8b.json", "data/emerald-3ed934ee0c.json", "data/firered-321ca99776.json", "data/leafgreen-1bd81b9910.json", "data/diamond-2ae72e68f5.json", "data/pearl-863f14c201.json", "data/platinum-3cf14d3e68.json", "data/heartgold-7b511505b5.json", "data/soulsilver-6a2b568cca.json", "data/black-255fca3515.json", "data/white-93f9689470.json", "data/black-2-f7f9c920a7.json", "data/white-2-050ba5db56.json", "data/x-86d79c79c6.json", "data/y-93479faa22.json", "data/omega-ruby-489e03ca62.json", "data/alpha-sapphire-1ed2ef8e4f.json", "data/sun-6c80bec802.json", "data/moon-ecc638bfba.json", "data/ultra-sun-921228b047.json", "data/ultra-moon-d24bea2d3e.json", "data/lets-go-pikachu-171e6590c8.json", "data/lets-go-eevee-407f86e6ec.json", "data/sword-9f699b971b.json", "data/shield-a1c0a41fec.json"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== SPRITES && k !== DATA).map(k => caches.delete(k))))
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
