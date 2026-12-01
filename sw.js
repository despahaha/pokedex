/* Offline cache. The version changes whenever the page changes, so an update replaces the old copy. */
const CACHE = 'pokedex-7848f0e381';
const ASSETS = ["./", "index.html", "fonts.css", "manifest.webmanifest", "widget.json", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "fonts/PressStart2P-latin-ext.woff2", "fonts/PressStart2P-latin.woff2", "fonts/VT323-latin-ext.woff2", "fonts/VT323-latin.woff2", "fonts/VT323-vietnamese.woff2"];
/* Pokémon sprites are kept as you view them, in their own cache that survives app updates. */
const SPRITES = 'pokedex-sprites-v1';
/* Each game's data is kept once opened. File names change when the data does, so old ones are pruned. */
const DATA = 'pokedex-data-v1';
const DATA_FILES = ["data/red-fd48b3a988.json", "data/blue-11f49f98ef.json", "data/yellow-0a359dbf5a.json", "data/gold-eed0a53638.json", "data/silver-28c11c2f7c.json", "data/crystal-9280091c27.json", "data/ruby-bb91d0bcfd.json", "data/sapphire-07b7209a7f.json", "data/emerald-790b33f072.json", "data/firered-be147be096.json", "data/leafgreen-8dd31202d2.json", "data/diamond-00da365cd6.json", "data/pearl-7cf96d82be.json", "data/platinum-dc93371d58.json", "data/heartgold-3232644d74.json", "data/soulsilver-548fcd1ddb.json", "data/black-1833b86a57.json", "data/white-4f328454c4.json", "data/black-2-97994b83ae.json", "data/white-2-8e2e43855d.json", "data/x-8b27c22ed8.json", "data/y-4d329e4685.json", "data/omega-ruby-b4849ebc7a.json", "data/alpha-sapphire-8f1ef98a5b.json", "data/sun-a88565bb04.json", "data/moon-ef674bcb14.json", "data/ultra-sun-51005fe2cb.json", "data/ultra-moon-725436c44c.json", "data/lets-go-pikachu-db94f3059e.json", "data/lets-go-eevee-43afb0a48c.json", "data/sword-941b67abef.json", "data/shield-86d9354971.json"];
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
