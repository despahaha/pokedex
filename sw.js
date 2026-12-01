/* Offline cache. The version changes whenever the page changes, so an update replaces the old copy. */
const CACHE = 'pokedex-7b9525d177';
const ASSETS = ["./", "index.html", "fonts.css", "manifest.webmanifest", "widget.json", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "fonts/PressStart2P-latin-ext.woff2", "fonts/PressStart2P-latin.woff2", "fonts/VT323-latin-ext.woff2", "fonts/VT323-latin.woff2", "fonts/VT323-vietnamese.woff2"];
/* Pokémon sprites are kept as you view them, in their own cache that survives app updates. */
const SPRITES = 'pokedex-sprites-v1';
/* Each game's data is kept once opened. File names change when the data does, so old ones are pruned. */
const DATA = 'pokedex-data-v1';
const DATA_FILES = ["data/red-e59d97ce84.json", "data/blue-ded5f9fed1.json", "data/yellow-9f655d11c6.json", "data/gold-962a460f2d.json", "data/silver-8b4ca6191a.json", "data/crystal-85e3376dd9.json", "data/ruby-d3ae9a38ad.json", "data/sapphire-18dd031a1b.json", "data/emerald-562dbccfce.json", "data/firered-dbaf978653.json", "data/leafgreen-b8125ec3fb.json", "data/diamond-169d458d87.json", "data/pearl-45f783d86e.json", "data/platinum-9b8858b468.json", "data/heartgold-f27248c87d.json", "data/soulsilver-16023bf0d1.json", "data/black-667fc1c4eb.json", "data/white-556e8cb90f.json", "data/black-2-d9afa2fa4a.json", "data/white-2-5871ea2dd5.json", "data/x-fe2171b32b.json", "data/y-dc42c35ba7.json", "data/omega-ruby-d9779bc6bf.json", "data/alpha-sapphire-190c607943.json", "data/sun-45fee2ce6e.json", "data/moon-abe18a6f33.json", "data/ultra-sun-656bd1484c.json", "data/ultra-moon-44b89a542b.json", "data/lets-go-pikachu-973c8f350c.json", "data/lets-go-eevee-8cc259f6a0.json", "data/sword-08a095b1d9.json", "data/shield-179605d9db.json"];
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
    e.respondWith(fetch(req).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put('./', copy)); return r; })
      .catch(() => caches.match('./')));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});
