/* Offline cache. The version changes whenever the page changes, so an update replaces the old copy. */
const CACHE = 'pokedex-67549249b9';
const ASSETS = ["./", "index.html", "fonts.css", "manifest.webmanifest", "widget.json", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "fonts/PressStart2P-latin-ext.woff2", "fonts/PressStart2P-latin.woff2", "fonts/VT323-latin-ext.woff2", "fonts/VT323-latin.woff2", "fonts/VT323-vietnamese.woff2"];
/* Pokémon sprites are kept as you view them, in their own cache that survives app updates. */
const SPRITES = 'pokedex-sprites-v1';
/* Each game's data is kept once opened. File names change when the data does, so old ones are pruned. */
const DATA = 'pokedex-data-v1';
const DATA_FILES = ["data/red-511e4274cd.json", "data/blue-368e7bcacc.json", "data/yellow-5e091f5140.json", "data/gold-ea6663aa0d.json", "data/silver-cf745a5f24.json", "data/crystal-c431723ed1.json", "data/ruby-b8109606f9.json", "data/sapphire-eb8a84584c.json", "data/emerald-40548f4c11.json", "data/firered-8b1c4a3b99.json", "data/leafgreen-aef65d3ba1.json", "data/diamond-9b9f06bbaf.json", "data/pearl-0001b36682.json", "data/platinum-e4dabc1ac3.json", "data/heartgold-4a50b29c18.json", "data/soulsilver-729432f592.json", "data/black-e70c39fae0.json", "data/white-2315869471.json", "data/black-2-6b11832720.json", "data/white-2-4a2cc0e2e6.json", "data/x-461a091549.json", "data/y-ed93dec99e.json", "data/omega-ruby-c256d0fbb5.json", "data/alpha-sapphire-20a811e421.json", "data/sun-ebf0388d49.json", "data/moon-736b51d13a.json", "data/ultra-sun-648da17564.json", "data/ultra-moon-9a0e0fc180.json", "data/lets-go-pikachu-11bf1fea9a.json", "data/lets-go-eevee-1eed3c238e.json", "data/sword-018c0f3d41.json", "data/shield-97567d0606.json"];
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
