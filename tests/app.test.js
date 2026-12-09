/* End-to-end checks for the built app. Run: node tests/app.test.js
   Serves the repo root on localhost and drives it in an iPhone-sized Chromium.
   The sprite tests need network access to raw.githubusercontent.com. */
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const assert = require('assert');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PORT = 8791;
const URL = `http://localhost:${PORT}/`;
const SPRITE_PATH = '/sprites/pokemon/versions/generation-v/black-white/';

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

/* Opens the app as someone already playing White, unless `fresh` (a first visit) or `storage` (what an earlier
   version of the app left on the device) is given. */
/* the language each test runs in: the runner sets it from the test's name (Ask tests were written in Vietnamese) */
let TEST_LANG = 'en';
async function open(browser, { fresh = false, storage = null, lang = TEST_LANG, ...opts } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, ...opts });
  if (lang) await ctx.addInitScript(l => { if (!localStorage.getItem('lang')) localStorage.setItem('lang', l); }, lang);
  if (storage) await ctx.addInitScript(items => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); for (const [k, v] of Object.entries(items)) localStorage.setItem(k, v); } }, storage);
  else if (!fresh) await ctx.addInitScript(() => { if (!localStorage.getItem('game')) localStorage.setItem('game', 'white'); });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  await page.goto(URL);
  await page.waitForSelector(fresh ? '#view-games .gpick' : '#list .row');
  return { ctx, page };
}
const pick = async (page, key) => {
  await page.click('#game-btn');
  await page.click(`#view-games [data-game="${key}"]`);
  await page.waitForFunction(k => localStorage.getItem('game') === k && !document.getElementById('view-list').hidden, key);
};
/* resolves once the <img> has either loaded or given up, and reports what it shows */
const picture = (page, selector) => page.locator(selector).first().evaluate(img => new Promise(done => {
  const report = () => done({ src: img.currentSrc || img.src, width: img.naturalWidth });
  const settled = () => img.complete && (img.naturalWidth > 0 || img.dataset.fb);
  if (settled()) return report();
  const t = setInterval(() => { if (settled()) { clearInterval(t); report(); } }, 50);
}));

test('opens without script errors and without sideways scrolling', async browser => {
  const { ctx, page } = await open(browser);
  assert.strictEqual(await page.locator('#list .row').count(), 156);
  assert.strictEqual(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});

test('list shows the Black/White sprite of each Pokémon', async browser => {
  const { ctx, page } = await open(browser);
  const pic = await picture(page, '#list .row[data-id="494"] img.tile');
  assert.ok(pic.src.endsWith(SPRITE_PATH + '494.png'), 'Victini row should load 494.png, got ' + pic.src.slice(0, 80));
  assert.strictEqual(pic.width, 96, 'the real sprite is 96px wide');
  await ctx.close();
});

test('detail page shows the Black/White sprite', async browser => {
  const { ctx, page } = await open(browser);
  await page.click('#list .row[data-id="495"]');
  const pic = await picture(page, '#view-detail .hero img.tile');
  assert.ok(pic.src.endsWith(SPRITE_PATH + '495.png'), 'Snivy page should load 495.png, got ' + pic.src.slice(0, 80));
  assert.strictEqual(pic.width, 96);
  await ctx.close();
});

test('falls back to the drawn mascot when the sprite host cannot be reached', async browser => {
  const { ctx, page } = await open(browser);
  await ctx.route('**/raw.githubusercontent.com/**', r => r.abort());
  await page.evaluate(() => { location.hash = 'p150'; });
  const pic = await picture(page, '#view-detail .hero img.tile');
  assert.ok(pic.src.startsWith('data:image/png'), 'should show the built-in mascot, got ' + pic.src.slice(0, 80));
  assert.ok(pic.width > 0, 'the mascot should actually render');
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});

test('a sprite seen online is still shown when offline', async browser => {
  const { ctx, page } = await open(browser);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await page.reload();                       // second visit: the service worker now handles requests
  await page.waitForSelector('#list .row');
  await picture(page, '#list .row[data-id="494"] img.tile');
  await ctx.setOffline(true);
  await page.reload();
  await page.waitForSelector('#list .row');
  const seen = await picture(page, '#list .row[data-id="494"] img.tile');
  assert.ok(seen.src.endsWith(SPRITE_PATH + '494.png') && seen.width === 96, 'Victini was seen online and should come from the offline cache');
  await page.evaluate(() => { location.hash = 'p150'; });
  const unseen = await picture(page, '#view-detail .hero img.tile');
  assert.ok(unseen.src.startsWith('data:image/png'), 'Mewtwo was never seen, so it should show the mascot');
  await ctx.close();
});

test('search: the box sits at the top of Dex and filters the list as you type', async browser => {
  const { ctx, page } = await open(browser);
  const box = await page.$eval('#q', e => e.getBoundingClientRect().top);
  assert.ok(box < 200, 'search near the top, got ' + box);
  assert.ok(await page.$eval('#q', e => !!e.closest('#view-list')));
  await page.fill('#q', 'snivy');
  assert.deepStrictEqual(await page.$$eval('#list .row', rs => rs.map(r => r.dataset.id)), ['495']);
  await page.click('#list .row[data-id="495"]');
  await page.waitForSelector('#view-detail:not([hidden]) .hero');
  await ctx.close();
});
test('search: finds Pokémon outside the Unova list, by type and by evolution level; clear restores the list', async browser => {
  const { ctx, page } = await open(browser);
  assert.ok(await page.locator('#q-clear').isHidden(), 'no clear button while the box is empty');
  await page.fill('#q', 'pikachu');
  assert.ok(await page.locator('#list .row[data-id="25"]').count());
  await page.fill('#q', 'lv 17');
  assert.ok(await page.locator('#list .row[data-id="495"]').count());
  await page.click('#q-clear');
  assert.strictEqual(await page.locator('#list .row').count(), 156);
  assert.strictEqual(await page.inputValue('#q'), '');
  await ctx.close();
});
test('search: switching game clears the search box', async browser => {
  const { ctx, page } = await open(browser);
  await page.fill('#q', 'snivy');
  await pick(page, 'firered');
  assert.strictEqual(await page.inputValue('#q'), '');
  assert.ok(await page.locator('#list .row').count() > 100);
  await ctx.close();
});

test('keyboard: the bottom bar lifts for the Ask composer only, never on Dex', async browser => {
  const { ctx, page } = await open(browser);
  await page.evaluate(() => {
    const vv = new EventTarget(); vv.height = innerHeight; vv.offsetTop = 0;
    Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true });
    window.__vv = vv;
  });
  const state = () => page.$eval('#bottom', e => ({ typing: e.classList.contains('typing'), tr: e.style.transform }));
  // the page grabbed the real visualViewport at load, so reload with the fake in place
  await page.addInitScript(() => {
    const vv = new EventTarget(); vv.height = innerHeight; vv.offsetTop = 0;
    Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true }); window.__vv = vv;
  });
  await page.reload(); await page.waitForSelector('#list .row');
  const kbd = async open => { await page.evaluate(o => { __vv.height = innerHeight - (o ? 300 : 0); __vv.dispatchEvent(new Event('resize')); }, open); };
  await page.focus('#q'); await kbd(true);
  assert.deepStrictEqual(await state(), { typing: false, tr: '' }, 'Dex: nothing floats above the keyboard');
  assert.ok(await page.locator('.tabs').isVisible());
  await kbd(false);
  await page.click('#tab-ask'); await page.waitForSelector('body.asking');
  await page.focus('#ask-text'); await kbd(true);
  const s = await state();
  assert.ok(s.typing && /translateY\(-300px\)/.test(s.tr), 'Ask: the bar rides on the keyboard ' + JSON.stringify(s));
  await ctx.close();
});

test('the selected tab wears the look\'s active cell (Dark: a lighter grey cell, ink label)', async browser => {
  const { ctx, page } = await open(browser);
  const bg = id => page.locator(id).evaluate(e => getComputedStyle(e).backgroundColor);
  assert.strictEqual(await page.getAttribute('#tab-dex', 'aria-selected'), 'true');
  assert.strictEqual(await bg('#tab-dex'), 'rgb(44, 44, 46)');
  await page.click('#tab-types');
  await page.waitForSelector('#tab-types[aria-selected="true"]');
  assert.strictEqual(await bg('#tab-types'), 'rgb(44, 44, 46)');
  assert.strictEqual(await page.getAttribute('#tab-dex', 'aria-selected'), 'false');
  assert.notStrictEqual(await bg('#tab-dex'), 'rgb(44, 44, 46)');
  await ctx.close();
});

test('tabs: six item icons with one-line labels, at least 50px tall, in both languages', async browser => {
  for (const lang of ['en', 'vi']) {
    const { ctx, page } = await open(browser, { lang });
    const tabs = await page.$$eval('.tabs [role=tab]', bs => bs.map(b => ({ id: b.id, svg: !!b.querySelector('svg.px'), h: b.getBoundingClientRect().height, text: b.innerText.trim(), lines: b.querySelector('.lb').getClientRects().length })));
    assert.deepStrictEqual(tabs.map(t => t.id), ['tab-dex', 'tab-places', 'tab-bosses', 'tab-team', 'tab-types', 'tab-ask']);
    tabs.forEach(t => { assert.ok(t.svg, t.id); assert.ok(t.h >= 50, t.id + ' ' + t.h); assert.strictEqual(t.lines, 1, t.id); });
    if (lang === 'vi') assert.ok(tabs.find(t => t.id === 'tab-types').text.startsWith('Tra cứu'));
    await ctx.close();
  }
});
test('top bar: shiny and Options buttons with spoken names, away from the tabs', async browser => {
  const { ctx, page } = await open(browser);
  assert.strictEqual(await page.getAttribute('#open-shiny', 'aria-label'), 'Shiny hunt');
  assert.strictEqual(await page.getAttribute('#open-more', 'aria-label'), 'Options');
  const top = await page.$eval('#open-shiny', b => b.getBoundingClientRect().bottom);
  assert.ok(top < 120);
  await page.click('#open-shiny');
  assert.strictEqual(await page.evaluate(() => location.hash), '#shiny');
  await ctx.close();
});

test('evolution is shown as cards with the condition on each evolved form', async browser => {
  const { ctx, page } = await open(browser);
  await page.click('#list .row[data-id="495"]');
  await page.waitForSelector('#s-evo .pcard');
  assert.deepStrictEqual(await page.locator('#s-evo .pcard .nm').allTextContents(), ['Snivy', 'Servine', 'Serperior']);
  assert.deepStrictEqual(await page.locator('#s-evo .cond').allTextContents(), ['', 'Lv 17', 'Lv 36']);
  assert.ok(await page.locator('#s-evo .pcard.me .nm').textContent() === 'Snivy', 'the Pokémon being viewed is marked');
  await page.click('#s-evo .pcard[data-id="496"]');
  await page.waitForFunction(() => location.hash === '#p496');
  await page.evaluate(() => { location.hash = 'p133'; });
  await page.waitForFunction(() => document.querySelectorAll('#s-evo .pcard').length === 8);   // Eevee and its seven Gen V evolutions
  assert.strictEqual(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  await ctx.close();
});

test('round buttons beside the picture step to the previous and next Pokémon', async browser => {
  const { ctx, page } = await open(browser);
  await page.click('#list .row[data-id="495"]');
  await page.click('#view-detail .hero [aria-label^="Next"]');
  await page.waitForFunction(() => location.hash === '#p496');
  await page.click('#view-detail .hero [aria-label^="Previous"]');
  await page.waitForFunction(() => location.hash === '#p495');
  await ctx.close();
});

test('Pokémon page: where, types, evolution, moves, stats, info, in that order, without repeated facts', async browser => {
  const { ctx, page } = await open(browser);
  await page.evaluate(() => { location.hash = 'p495'; });
  await page.waitForSelector('#view-detail .hero');
  assert.deepStrictEqual(await page.$$eval('#view-detail section[id^="s-"]', s => s.map(x => x.id)), ['s-loc', 's-types', 's-evo', 's-mov', 's-stats', 's-data']);
  assert.deepStrictEqual(await page.$$eval('#view-detail .jump .chip', c => c.map(x => x.dataset.go)), ['s-loc', 's-types', 's-evo', 's-mov', 's-stats', 's-data']);
  assert.strictEqual(await page.locator('#view-detail .hero .cells, #view-detail .hero .fact').count(), 0);
  assert.match(await page.textContent('#s-loc'), /Nuvema Town/);
  const k = await page.$$eval('#s-types .trow', rs => rs.map(r => r.dataset.k));
  assert.deepStrictEqual(k, ['x2', 'r2', 'hit']);
  assert.strictEqual(await page.locator('#s-mov .mv').count(), 6);
  await page.click('#more-moves');
  assert.strictEqual(await page.locator('#s-mov .mv').count(), 15);
  await page.click('[data-movetab="tm"]');
  assert.ok(await page.locator('#s-mov .mv').count() > 0);
  assert.deepStrictEqual(await page.$$eval('#s-stats [data-band]', b => b.map(x => x.dataset.band)), ['lo', 'lo', 'mid', 'lo', 'mid', 'mid']);
  assert.match(await page.textContent('#s-stats .stat-total'), /308/);
  assert.match(await page.textContent('#s-data'), /Overgrow/);
  await ctx.close();
});

const withTeam = async (browser, ids) => {
  const { ctx, page } = await open(browser);
  await page.evaluate(t => localStorage.setItem('party:white', JSON.stringify(t)), ids);
  await page.reload();
  await page.waitForSelector('#list .row');
  return { ctx, page };
};

test('dock shows each team member with what it hits hard and what it is weak to', async browser => {
  const { ctx, page } = await withTeam(browser, [495, 498]);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.evaluate(() => { location.hash = 'dock'; });
  await page.waitForSelector('#view-dock .dcard');
  assert.strictEqual(await page.locator('#view-dock .dcard').count(), 2);
  const snivy = page.locator('#view-dock .dcard').first();
  assert.ok((await snivy.textContent()).includes('Snivy'));
  assert.ok((await snivy.locator('.hits .ty').allTextContents()).includes('Water'), 'Grass moves hit Water hard');
  assert.ok((await snivy.locator('.weak .ty').allTextContents()).includes('Fire'), 'Snivy is weak to Fire');
  assert.ok(await page.locator('.tabs').isHidden(), 'tab bar is hidden in the dock');
  assert.strictEqual(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});

test('turning the phone sideways opens the dock and turning it back returns', async browser => {
  const { ctx, page } = await withTeam(browser, [495]);
  await page.click('#tab-types');
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForFunction(() => location.hash === '#dock');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => location.hash === '#types');
  await ctx.close();
});

test('options page lets you copy the widget script and your team code', async browser => {
  const { ctx, page } = await withTeam(browser, [495, 498]);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.click('#open-more');
  await page.click('#widget-copy');
  const script = await page.evaluate(() => navigator.clipboard.readText());
  assert.ok(script.includes('new ListWidget()') && script.includes('widget-data/'), 'clipboard should hold the Scriptable script');
  await page.click('#team-copy');
  const code = await page.evaluate(() => navigator.clipboard.readText());
  assert.ok(code.startsWith('PDX1.'), 'clipboard should hold the team code, got ' + code.slice(0, 20));
  const saved = JSON.parse(Buffer.from(code.slice(5), 'base64').toString());
  assert.deepStrictEqual([saved.g, saved.t], ['white', [495, 498]], 'the code says which game the team is from');
  await ctx.close();
});

test('opening another page under the same address does not replace the offline copy of the app', async browser => {
  const { ctx, page } = await open(browser);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await page.goto(URL + 'widget/pokedex-widget.js');
  await page.waitForTimeout(500);            // let the service worker finish any cache write
  const saved = await page.evaluate(async () => (await (await caches.match(new URL('../', location.href).href)).text()));
  assert.ok(saved.includes('id="view-list"'), 'the saved start page should still be the app, not the page just visited');
  await ctx.close();
});

test('a first visit asks which game, grouped by generation from Red and Blue to Sword and Shield', async browser => {
  const { ctx, page } = await open(browser, { fresh: true });
  const keys = await page.locator('#view-games [data-game]').evaluateAll(els => els.map(e => e.dataset.game));
  assert.strictEqual(keys.length, 32);
  assert.deepStrictEqual([keys[0], keys[keys.length - 1]], ['red', 'shield']);
  assert.deepStrictEqual(await page.locator('#view-games h3.group').allTextContents(),
    ['Generation I · Kanto', 'Generation II · Johto', 'Generation III · Hoenn', 'Generation IV · Sinnoh', 'Generation V · Unova', 'Generation VI · Kalos', 'Generation VII · Alola', 'Generation VIII · Galar']);
  assert.ok(await page.locator('.bottom').isHidden(), 'no tabs or search until a game is picked');
  assert.strictEqual(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  await page.click('[data-game="firered"]');
  await page.waitForSelector('#list .row');
  assert.strictEqual(await page.locator('#game-label').textContent(), 'FIREREDVERSION');
  assert.strictEqual(await page.locator('#list .row').count(), 151, 'FireRed lists the Kanto Pokédex');
  assert.strictEqual(await page.locator('#dex-unova').textContent(), 'Kanto');
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});

test('a team and caught list saved before games existed open as White', async browser => {
  const { ctx, page } = await open(browser, { storage: { party: '[495,498]', caught: '[495]' } });
  assert.strictEqual(await page.locator('#game-label').textContent(), 'WHITEVERSION');
  assert.strictEqual(await page.locator('#team-n').textContent(), '2');
  assert.strictEqual(await page.evaluate(() => localStorage.getItem('party')), null, 'the old storage is moved, not copied');
  await ctx.close();
});

test('each game keeps its own team', async browser => {
  const { ctx, page } = await withTeam(browser, [495]);
  assert.strictEqual(await page.locator('#team-n').textContent(), '1');
  await pick(page, 'red');
  assert.strictEqual(await page.locator('#team-n').textContent(), '0', 'Red starts with an empty team');
  await page.evaluate(() => { location.hash = 'p25'; });
  await page.click('#party-btn');
  assert.strictEqual(await page.locator('#team-n').textContent(), '1');
  await pick(page, 'white');
  assert.strictEqual(await page.locator('#team-n').textContent(), '1');
  await page.click('#tab-team');
  await page.waitForSelector('#view-team .row');
  assert.deepStrictEqual(await page.locator('#view-team .row .nm').evaluateAll(els => els.map(e => e.textContent.match(/[A-Za-z]+/g).pop())), ['Snivy']);
  await ctx.close();
});

test('the Pokémon card shows one picture, and the Shiny button swaps it for the shiny one', async browser => {
  const { ctx, page } = await open(browser);
  await page.click('#list .row[data-id="495"]');
  await page.waitForSelector('#view-detail .hero');
  assert.strictEqual(await page.locator('#view-detail .hero img').count(), 1, 'one picture only');
  assert.strictEqual(await page.locator('#view-detail a', { hasText: 'Sprites' }).count(), 0, 'the Sprites link is gone');
  assert.ok((await picture(page, '#view-detail .hero img')).src.endsWith('/black-white/495.png'));
  assert.strictEqual(await page.getAttribute('#shiny-btn', 'aria-pressed'), 'false');
  await page.click('#shiny-btn');
  assert.strictEqual(await page.getAttribute('#shiny-btn', 'aria-pressed'), 'true');
  const shiny = await picture(page, '#view-detail .hero img');
  assert.ok(shiny.src.endsWith('/black-white/shiny/495.png') && shiny.width === 96, shiny.src);
  await page.click('#shiny-btn');
  assert.ok((await picture(page, '#view-detail .hero img')).src.endsWith('/black-white/495.png'), 'tapping again goes back to normal');
  await ctx.close();
});

test('FireRed and LeafGreen show their own GBA pixel sprites, like the game', async browser => {
  const { ctx, page } = await open(browser);
  await pick(page, 'firered');
  await page.evaluate(() => { location.hash = 'p4'; });
  await page.waitForSelector('#view-detail .hero');
  const normal = await picture(page, '#view-detail .hero img');
  assert.ok(normal.src.endsWith('/generation-iii/firered-leafgreen/4.png') && normal.width === 64, normal.src);
  const rendering = await page.locator('#view-detail .hero img').evaluate(e => getComputedStyle(e).imageRendering);
  assert.ok(['pixelated', 'crisp-edges'].includes(rendering), 'drawn as crisp pixels, not smoothed: ' + rendering);
  await page.click('#shiny-btn');
  assert.ok((await picture(page, '#view-detail .hero img')).src.endsWith('/generation-iii/firered-leafgreen/shiny/4.png'));
  assert.strictEqual(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  await ctx.close();
});

test('Red, Blue and Yellow use the clear Black/White pixel sprites', async browser => {
  const { ctx, page } = await open(browser);
  await pick(page, 'red');
  const row = await picture(page, '#list .row[data-id="4"] img.tile');
  assert.ok(row.src.endsWith('/generation-v/black-white/4.png') && row.width === 96, row.src);
  await page.evaluate(() => { location.hash = 'p4'; });
  await page.waitForSelector('#view-detail .hero');
  const hero = await picture(page, '#view-detail .hero img');
  assert.ok(hero.src.endsWith('/generation-v/black-white/4.png'), hero.src);
  assert.strictEqual(await page.locator('#view-detail .hero img').evaluate(e => getComputedStyle(e).mixBlendMode), 'normal', 'colours are not tinted by the disc');
  await ctx.close();
});

test('the offline helper asks the server for a newer page instead of trusting the browser cache', async browser => {
  const sw = require('fs').readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(/fetch\(url\.href, \{ cache: 'no-cache'/.test(sw), 'the start page must be revalidated on every open');
});

test('Gen I has no shiny, 15 types and a single Special stat', async browser => {
  const { ctx, page } = await open(browser);
  await pick(page, 'red');
  await page.evaluate(() => { location.hash = 'p65'; });
  await page.waitForSelector('#view-detail .hero');
  assert.strictEqual(await page.locator('#shiny-btn').count(), 0, 'no shiny in Red and Blue');
  assert.ok((await page.locator('#view-detail .stats').textContent()).includes('Special135'), 'Alakazam has 135 Special in Gen I');
  await page.click('#tab-types');
  await page.waitForSelector('#type-pick button');
  assert.strictEqual(await page.locator('#type-pick button').count(), 15);
  await ctx.close();
});

test('less text: Bosses opens straight on the teams; Look up says "pick" only once', async browser => {
  const { ctx, page } = await open(browser);
  await page.click('#tab-bosses');
  assert.strictEqual(await page.locator('#view-bosses > p.note').count(), 0);
  await page.click('#tab-types');
  await page.waitForSelector('#type-pick button');
  assert.strictEqual((await page.textContent('#view-types')).split('Pick one or two types').length - 1, 1);
  await ctx.close();
});

test('look up: WATER + GROUND is weak ×4 to GRASS and immune to ELECTRIC; no chart', async browser => {
  const { ctx, page } = await open(browser);
  await page.click('#tab-types');
  await page.waitForSelector('#type-pick button');
  assert.strictEqual(await page.locator('#mx, table.mx').count(), 0);
  assert.match(await page.textContent('#type-out'), /Pick one or two types/);
  const tap = name => page.click(`#type-pick [data-t]:text-is("${name}")`);
  await tap('Water'); await tap('Ground');
  const rows = await page.$$eval('#type-out .trow', rs => Object.fromEntries(rs.map(r => [r.dataset.k, [...r.querySelectorAll('.ty')].map(b => b.textContent)])));
  assert.deepStrictEqual(rows.x4, ['Grass']);
  assert.deepStrictEqual(rows.im, ['Electric']);
  assert.deepStrictEqual(rows.r2.sort(), ['Fire', 'Poison', 'Rock', 'Steel']);
  assert.ok(!('x2' in rows));
  assert.deepStrictEqual(rows.hit.sort(), ['Electric', 'Fire', 'Ground', 'Poison', 'Rock', 'Steel']);
  await ctx.close();
});
test('look up: a third type replaces the older one, tapping a chosen type clears it; Gen I has 15 types', async browser => {
  const { ctx, page } = await open(browser);
  await page.click('#tab-types');
  await page.waitForSelector('#type-pick button');
  const tap = name => page.click(`#type-pick [data-t]:text-is("${name}")`);
  await tap('Water'); await tap('Ground'); await tap('Fire');
  assert.deepStrictEqual(await page.$$eval('#type-pick [aria-pressed=true]', bs => bs.map(b => b.textContent)), ['Ground', 'Fire']);
  await tap('Fire');
  assert.deepStrictEqual(await page.$$eval('#type-pick [aria-pressed=true]', bs => bs.map(b => b.textContent)), ['Ground']);
  await pick(page, 'red'); await page.click('#tab-types');
  await page.waitForFunction(() => document.querySelectorAll('#type-pick [data-t]').length === 15);
  assert.strictEqual(await page.locator('#type-pick [data-t]').count(), 15);
  assert.strictEqual(await page.locator('#type-pick [aria-pressed=true]').count(), 0, 'switching game resets the choice');
  await ctx.close();
});

test('a later game uses its own rules: Clefairy is Fairy in X', async browser => {
  const { ctx, page } = await open(browser);
  await pick(page, 'x');
  await page.evaluate(() => { location.hash = 'p35'; });
  await page.waitForSelector('#view-detail .hero');
  assert.deepStrictEqual(await page.locator('#view-detail .hero .tys .ty').allTextContents(), ['Fairy']);
  assert.ok((await page.locator('#s-loc h2').textContent()).includes('Where to catch in X'));
  assert.strictEqual(await page.locator('#dex-unova').textContent(), 'Kalos');
  await ctx.close();
});

test('the bosses of the chosen game are listed', async browser => {
  const { ctx, page } = await open(browser);
  await pick(page, 'firered');
  await page.click('#tab-bosses');
  await page.waitForSelector('#view-bosses .box h2');
  const names = await page.locator('#view-bosses .box h2').allTextContents();
  assert.ok(names[0].includes('Brock') && names.some(n => n.includes('Giovanni')), names.slice(0, 3).join(','));
  await ctx.close();
});

test('every tab and the options page render at the largest text size without sideways scrolling', async browser => {
  const { ctx, page } = await open(browser);
  await page.click('#open-more');
  await page.click('[data-zoom="1.3"]');
  for (const tab of ['dex', 'types', 'places', 'bosses', 'team', 'ask']) {
    await page.click('#tab-' + tab);
    assert.strictEqual(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, tab + ' tab overflows');
  }
  const vi = await open(browser, { lang: 'vi' });
  await vi.page.click('#open-more'); await vi.page.click('[data-zoom="1.3"]');
  assert.deepStrictEqual(await vi.page.$$eval('.tabs .lb', ls => ls.map(l => l.getClientRects().length)), [1, 1, 1, 1, 1, 1], 'VI labels stay on one line at the largest size');
  await vi.ctx.close();
  await page.evaluate(() => { location.hash = 'p133'; });
  await page.waitForSelector('#view-detail .hero');
  assert.strictEqual(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, 'detail page overflows');
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});

/* ---- Ask tab. The photo reader and the chat model are stubbed (window.__pdxOcr / __pdxLlm); the advice is real. ---- */
const A_LINES = ['Should a move be deleted and', 'replaced with Dragon Dance?', 'Scary Face Slash', 'UPP10/10 NORMALPP19/20', 'False Swipe Dragon Cla', 'MALPP40/40 DRAGONPP9/15', 'Dragon Dance'];
const TINY_PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const photo = async (page, lines) => {
  await page.evaluate(l => { window.__pdxOcr = async () => l; }, lines);
  const before = await page.locator('#view-ask .ask-card').count();
  await page.setInputFiles('#ask-file', { name: 'a.png', mimeType: 'image/png', buffer: TINY_PNG });
  await page.waitForFunction(n => document.querySelectorAll('#view-ask .ask-card').length > n, before);
};
const typed = async (page, text) => {
  const before = await page.locator('#view-ask .ask-card').count();
  await page.fill('#ask-text', text);
  await page.click('#ask-send');
  await page.waitForFunction(n => document.querySelectorAll('#view-ask .ask-card').length > n, before);
};
const lastCard = page => page.locator('#view-ask .ask-card').last();

test('Ask: a move photo gives the app\'s decision and reasons', async browser => {
  const { ctx, page } = await open(browser);
  await page.click('#tab-ask');
  await page.waitForSelector('body.asking #view-ask:not([hidden])');
  assert.ok(await page.isVisible('#ask-plus') && await page.isVisible('#ask-text') && !(await page.isVisible('#q')), 'the composer replaces the search field');
  await photo(page, A_LINES);
  assert.strictEqual(await lastCard(page).locator('.ask-decision').textContent(), 'Học Dragon Dance · bỏ Scary Face');
  assert.ok(await lastCard(page).locator('.ask-reasons li').count() >= 2);
  assert.strictEqual(await lastCard(page).locator('.ask-understood').textContent(), 'Chiêu · Axew');
  assert.strictEqual(await lastCard(page).locator('[data-mon], [data-move]').count(), 0, 'candidates and moves wait behind Sửa');
  await lastCard(page).locator('[data-edit]').click();
  assert.ok(await lastCard(page).locator('.ask-chips [data-mon]').count() >= 2, 'Axew and the other candidates');
  assert.ok(await lastCard(page).locator('[data-move]').count() >= 4, 'the moves read');
  assert.strictEqual(await lastCard(page).locator('.ask-chips [data-mon][aria-pressed="true"]').textContent(), 'Axew');
  await lastCard(page).locator('[data-edit]').click();
  assert.strictEqual(await lastCard(page).locator('[data-mon], [data-move]').count(), 0, 'Sửa again hides them');
  await page.click('#tab-dex');
  await page.waitForSelector('body:not(.asking) #view-list:not([hidden])');
  assert.ok(await page.isVisible('#q'), 'the search field is back outside Ask');
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('Ask: follow-up chips give items and team advice for the same Pokémon', async browser => {
  const { ctx, page } = await open(browser, { storage: { game: 'white', 'party:white': '[520,502]' } });
  await page.click('#tab-ask');
  await photo(page, A_LINES);
  let n = await page.locator('#view-ask .ask-card').count();
  await lastCard(page).locator('[data-follow="items"]').click();
  await page.waitForFunction(k => document.querySelectorAll('#view-ask .ask-card').length > k, n);
  assert.ok((await lastCard(page).locator('.ask-decision').textContent()).startsWith('Cầm '));
  n = await page.locator('#view-ask .ask-card').count();
  await page.locator('#view-ask [data-follow="team"]').first().click();
  await page.waitForFunction(k => document.querySelectorAll('#view-ask .ask-card').length > k, n);
  assert.ok(/^(Đổi|Đội đã sẵn sàng)/.test(await lastCard(page).locator('.ask-decision').textContent()));
  assert.strictEqual(await lastCard(page).locator('[data-boss]').count(), 1);
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('Ask: choosing another candidate redoes the answer', async browser => {
  const { ctx, page } = await open(browser);
  await page.click('#tab-ask');
  await photo(page, A_LINES);
  await lastCard(page).locator('[data-edit]').click();
  await lastCard(page).locator('.ask-chips [data-mon="612"]').click();
  await page.waitForSelector('#view-ask .ask-card [data-mon="612"][aria-pressed="true"]');
  assert.ok((await lastCard(page).locator('.ask-decision').textContent()).length > 0);
  assert.strictEqual(await lastCard(page).locator('.ask-understood').textContent(), 'Chiêu · Haxorus');
  assert.ok(await lastCard(page).locator('[data-mon]').count() >= 2, 'still open for a second fix');
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('Ask: an unreadable photo offers pickers', async browser => {
  const { ctx, page } = await open(browser);
  await page.click('#tab-ask');
  await photo(page, ['qwzx']);
  const pick = lastCard(page).locator('.ask-pick');
  assert.ok(await pick.isVisible());
  await pick.locator('select[name="mon"]').selectOption('610');
  for (const [i, m] of ['Scary Face', 'Slash', 'False Swipe', 'Dragon Claw'].entries()) await pick.locator(`select[name="m${i}"]`).selectOption({ label: m });
  await pick.locator('select[name="new"]').selectOption({ label: 'Dragon Dance' });
  const n = await page.locator('#view-ask .ask-card').count();
  await pick.locator('[data-pick-go]').click();
  await page.waitForFunction(k => document.querySelectorAll('#view-ask .ask-card').length > k, n);
  assert.strictEqual(await lastCard(page).locator('.ask-decision').textContent(), 'Học Dragon Dance · bỏ Scary Face');
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('Ask: a move screen from another game says the moves don\'t match', async browser => {
  const { ctx, page } = await open(browser);
  await pick(page, 'red');
  await page.click('#tab-ask');
  await photo(page, ['Dragon Claw X-Scissor', 'DRAGON PP 9/15', 'Night Slash Shadow Claw', 'DARK PP 10/15']);
  assert.ok((await lastCard(page).textContent()).includes('không khớp với Red'));
  await lastCard(page).locator('[data-games]').click();
  await page.waitForSelector('#view-games:not([hidden])');
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('lang: Options switches to Tiếng Việt at once and for good; a Vietnamese phone starts in Vietnamese', async browser => {
  const { ctx, page } = await open(browser);
  await page.click('#open-more');
  await page.locator('#view-more [data-lang="vi"]').click();
  await page.waitForFunction(() => document.documentElement.lang === 'vi');
  assert.strictEqual(await page.locator('#view-more h2').nth(1).textContent(), '▶Ngôn ngữ');   // Background is the first section now
  assert.deepStrictEqual(await page.locator('.tabs [role="tab"]').evaluateAll(b => b.map(x => x.querySelector('.lb').textContent.trim())), ['Dex', 'Nơi bắt', 'Boss', 'Đội', 'Tra cứu', 'Hỏi']);
  assert.strictEqual(await page.getAttribute('#view-more [data-lang="vi"]', 'aria-pressed'), 'true');
  await page.reload(); await page.waitForSelector('#view-more h2');
  assert.strictEqual(await page.locator('#tab-types').textContent(), 'Tra cứu');
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
  const two = await open(browser, { lang: null, locale: 'vi-VN' });
  assert.strictEqual(await two.page.locator('#tab-places').textContent(), 'Nơi bắt');
  await two.ctx.close();
  const three = await open(browser, { lang: null, locale: 'en-US' });
  assert.strictEqual(await three.page.locator('#tab-places').textContent(), 'Where');
  await three.ctx.close();
});
/* the visible text of the page with every name from the game's data and the allowed game words taken out */
const leftoverEnglish = page => page.evaluate(() => {
  const view = [...document.querySelectorAll('main')].find(m => !m.hidden);
  let text = [view, document.querySelector('.top'), document.querySelector('.tabs')].map(e => e ? e.innerText : '').join('\n');
  const names = [...M.map(m => m.n), ...M.map(m => m.ge || ''), ...MOVES.map(m => m[0]), ...LOCS, ...(DATA.abil || []), ...(DATA.egg || []), ...(DATA.growth || []),
    ...(DATA.items || []).map(i => i[0]), ...DATA.bosses.map(b => b[1]), ...DATA.bosses.map(b => b[2]), ...GAMES.map(g => g.n), ...GAMES.map(g => g.region), DATA.region, DATA.name]
    .filter(n => n && n.length > 1).sort((a, b) => b.length - a.length);
  for (const n of names) text = text.split(n).join(' ');
  const allowed = /\b(Built with Llama|The Pokémon Company|Pokémon|Pokédex|Dex|Lv|PP|STAB|HP|Gym|TMs?|HMs?|TRs?|Scriptable|Llama|Safari|PokeAPI|Pokémon Database|VERSION|ATK|DEF|HIT|FEAR|Team Plasma|Team Rocket|Generation|English|App Store|Notes|Sprites|Unova|Kanto|Johto|Hoenn|Sinnoh|Kalos|Alola|Galar|Edit Widget|Script|Parameter|Copy)\b/gi;
  text = text.replace(allowed, ' ');
  return (text.match(/\b(the|and|your|with|from|this|that|tap|show|catch|caught|moves?|team|types?|learned|open|backup|found|evolves?|weight|height|abilities|species|which|what|pick|places?)\b/gi) || []).slice(0, 8);
});
test('lang: every view in Vietnamese has no English sentence, fits a phone, and redraws on a switch', async browser => {
  const { ctx, page } = await open(browser, { lang: 'vi', storage: { game: 'white', 'party:white': '[561,534,537,500,604,611]', lang: 'vi' } });
  const fra = await page.evaluate(() => M.find(m => m.n === 'Fraxure').i);
  for (const h of ['', 'p' + fra, 'types', 'places', 'l3', 'bosses', 'team', 'more', 'dock', 'games', 'ask', 'shiny', 'shiny-pick']) {
    await page.evaluate(x => { location.hash = x; }, h);
    await page.waitForTimeout(150);
    assert.deepStrictEqual(await leftoverEnglish(page), [], 'view #' + h);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390), 'no sideways scroll on #' + h);
  }
  await page.evaluate(x => { location.hash = x; }, 'p' + fra);
  await page.waitForTimeout(150);
  await page.evaluate(() => I18n.set('en'));
  assert.ok((await page.locator('#view-detail').textContent()).includes('Evolution'));
  await page.evaluate(() => I18n.set('vi'));
  assert.ok((await page.locator('#view-detail').textContent()).includes('Tiến hoá'));
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('lang: Ask own words in English; a card keeps the language it was written in', async browser => {
  const { ctx, page } = await open(browser, { lang: 'en', storage: { game: 'white', 'party:white': '[611,561]', lang: 'en' } });
  await page.click('#tab-ask');
  await page.waitForSelector('body.asking');
  assert.strictEqual(await page.getAttribute('#ask-text', 'placeholder'), 'What should Fraxure hold?');
  await typed(page, 'is axew good');
  assert.ok((await lastCard(page).locator('.ask-understood').textContent()).startsWith('Worth training · Axew'));
  assert.strictEqual(await lastCard(page).locator('[data-not-this]').textContent(), 'Not this?');
  await page.evaluate(() => I18n.set('vi'));
  await typed(page, 'is axew good');
  assert.ok((await lastCard(page).locator('.ask-understood').textContent()).startsWith('Có đáng nuôi · Axew'));
  await page.evaluate(() => I18n.set('en'));
  assert.ok((await lastCard(page).locator('.ask-understood').textContent()).startsWith('Có đáng nuôi · Axew'), 'old card keeps Vietnamese');
  assert.ok((await page.locator('#view-ask .ask-understood').first().textContent()).startsWith('Worth training'));
  await typed(page, 'blah blah');
  assert.ok((await lastCard(page).textContent()).includes('I can answer'), await lastCard(page).textContent());
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('lang review: a card redrawn after a switch takes the new language; a stored assistant note follows too', async browser => {
  const { ctx, page } = await open(browser, { lang: 'vi', storage: { game: 'white', 'party:white': '[561,534,537,500,604,611]', lang: 'vi' } });
  await page.click('#tab-ask');
  await page.waitForSelector('body.asking');
  await typed(page, 'rate my team');
  await page.evaluate(() => I18n.set('en'));
  await lastCard(page).locator('[data-boss]').click();
  const iris = await page.evaluate(() => DATA.bosses.findIndex(b => b[1] === 'Iris'));
  await lastCard(page).locator('select.ask-boss').selectOption(String(iris));
  await page.waitForFunction(() => [...document.querySelectorAll('#view-ask .ask-card')].pop().querySelector('.ask-decision').textContent.startsWith('Iris'));
  assert.ok((await lastCard(page).locator('.ask-understood').textContent()).startsWith('Rate my team'), 'labels in English with the English answer');
  await page.evaluate(() => { window.__pdxLlm = { supported: true, downloaded: true, remove: async () => { window.__pdxLlm.downloaded = false; } }; });
  await page.click('#open-more');
  await page.waitForSelector('#assistant-rm');
  await page.click('#assistant-rm');
  await page.waitForFunction(() => /Removed/.test(document.getElementById('assistant-msg').textContent));
  await page.evaluate(() => I18n.set('vi'));
  await page.waitForFunction(() => /Đã gỡ/.test(document.getElementById('assistant-msg').textContent));
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('lang final: the boss picker in a Vietnamese card has no English place words', async browser => {
  const { ctx, page } = await open(browser, { lang: 'vi', storage: { game: 'white', 'party:white': '[561,534]', lang: 'vi' } });
  await page.click('#tab-ask');
  await page.waitForSelector('body.asking');
  await typed(page, 'rate my team');
  await lastCard(page).locator('[data-boss]').click();
  const opts = await lastCard(page).locator('select.ask-boss option').allTextContents();
  assert.ok(!opts.some(o => /Rematch|Elite Four|Pokémon League/.test(o)), opts.filter(o => /Rematch|Elite Four|Pokémon League/.test(o)).slice(0, 3).join(' | '));
  await ctx.close();
});
/* where an element sits on screen */
const box = (page, sel) => page.$eval(sel, e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, shown: r.width > 0 && getComputedStyle(e).display !== 'none' }; });
test('lang review: the jump bar sits at the pane top on a desktop', async browser => {
  const { ctx, page } = await open(browser, { lang: 'vi', viewport: { width: 1280, height: 800 }, storage: { game: 'white', lang: 'vi' } });
  await page.goto(URL + '#p611');
  await page.waitForSelector('#view-detail .hero h2');
  await page.$eval('#view-detail', e => { e.scrollTop = 900; });
  await page.waitForTimeout(100);
  const pane = await box(page, '#view-detail'), jump = await box(page, '#view-detail .jump');
  assert.ok(Math.abs(jump.y - pane.y) < 12, `jump bar at the pane top (${jump.y} vs ${pane.y})`);
  await ctx.close();
});
test('desktop review: panes follow game, language, team and zoom; Ask scrolls; roomy at 960 px', async browser => {
  const { ctx, page } = await open(browser, { viewport: { width: 1280, height: 800 }, storage: { game: 'white', 'party:white': '[611,561]', lang: 'en' } });
  // the right pane follows a new game and a new language
  await page.goto(URL + '#p25'); await page.waitForSelector('#view-detail .hero');
  await page.click('#tab-dex');
  await page.click('#game-btn'); await page.click('#view-games [data-game="firered"]');
  await page.waitForFunction(() => DATA.key === 'firered' && !document.getElementById('view-list').hidden);
  assert.ok((await page.textContent('#view-detail')).includes('FireRed'), 'detail redrawn for FireRed');
  await page.evaluate(() => I18n.set('vi'));
  assert.ok((await page.textContent('#view-detail')).includes('Chiều cao'), 'detail redrawn in Vietnamese');
  await page.evaluate(() => I18n.set('en'));
  // the team pane follows the ☆ Team button on the right
  await page.click('#game-btn'); await page.click('#view-games [data-game="white"]');
  await page.waitForFunction(() => DATA.key === 'white');
  await page.click('#tab-team'); await page.waitForSelector('#view-team .row[data-set="561"]');
  await page.click('#view-team .row[data-set="561"]'); await page.click('.panel [data-id="561"]');   // a team member opens its details; they open the page
  await page.waitForSelector('#view-detail #party-btn');
  await page.click('#view-detail #party-btn');
  await page.waitForFunction(() => !document.querySelector('#view-team .row[data-set="561"]'));
  // the game picker uses the whole width
  await page.click('#game-btn');
  await page.waitForSelector('body.picking #view-games:not([hidden]) .gpick');   // the picker opens on the next hash change
  const pk = await box(page, '#view-games');
  assert.ok(Math.abs(pk.x - (1280 - pk.x - pk.w)) < 4, 'picker centred on the whole width, no empty strip for the hidden sidebar: ' + JSON.stringify(pk));
  await page.click('#game-btn');
  // Ask: new answers come into view
  await page.click('#tab-ask'); await page.waitForSelector('body.asking');
  for (const q of ['is axew good', 'where to catch sandile', 'fraxure best moves', 'rate my team', 'is axew good']) await typed(page, q);
  const last = await box(page, '#view-ask .ask-card:last-of-type');
  assert.ok(last.y < 800, 'the newest answer is in view');
  // the largest text size keeps the page itself from scrolling and the input on screen
  await page.click('#open-more'); await page.click('#view-more [data-zoom="1.3"]');
  await page.click('#tab-ask'); await page.waitForSelector('body.asking');
  const c = await box(page, '#composer');
  assert.ok(c.x + c.w <= 1280 * 1.01, 'input bar on screen at the largest size');
  assert.ok(await page.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight + 2), 'page does not scroll');
  await page.click('#open-more'); await page.click('#view-more [data-zoom="1"]');
  // 960 px: room for the Pokémon page
  await page.setViewportSize({ width: 960, height: 800 });
  await page.goto(URL + '#p611'); await page.waitForSelector('#view-detail .hero');
  assert.ok((await box(page, '#view-detail')).w >= 380, 'detail pane wide enough at 960 px');
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('desktop: search at the top of the Dex pane and Ask input under the chat', async browser => {
  const { ctx, page } = await open(browser, { viewport: { width: 1280, height: 800 }, storage: { game: 'white', 'party:white': '[611]', lang: 'en' } });
  await page.fill('#q', 'frax');
  await page.waitForSelector('#list .row[data-id="611"]');
  const q = await box(page, '#q');
  assert.ok(q.x > 260 && q.y < 200, 'search box at the top of the Dex pane, not in the sidebar: ' + JSON.stringify(q));
  await page.click('#list .row[data-id="611"]');
  await page.waitForFunction(() => /Fraxure/.test(document.querySelector('#view-detail .hero h2')?.textContent || ''));
  await page.click('#tab-ask');
  await page.waitForSelector('body.asking');
  const c = await box(page, '#composer');
  assert.ok(c.shown && c.x > 260 && c.y + c.h <= 800, 'input bar under the chat column');
  await typed(page, 'is axew good');
  assert.ok(await page.isVisible('#view-ask .ask-card'));
  const card = await box(page, '#view-ask .ask-card');
  assert.ok(card.x > 260, 'chat beside the sidebar');
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('desktop: list left, Pokémon right, sidebar tabs', async browser => {
  const { ctx, page } = await open(browser, { viewport: { width: 1280, height: 800 }, storage: { game: 'white', 'party:white': '[611,561]', lang: 'en' } });
  const dex = await box(page, '#tab-dex'), types = await box(page, '#tab-types');
  assert.ok(dex.x < 260 && types.y > dex.y + 20 && Math.abs(types.x - dex.x) < 4, 'tabs stacked in the sidebar');
  await page.$eval('#list .row[data-id="611"]', e => e.scrollIntoView({ block: 'center' }));
  const before = await page.$eval('#view-list', e => e.scrollTop);
  assert.ok(before > 400, 'the list pane scrolls on its own');
  await page.click('#list .row[data-id="611"]');
  await page.waitForSelector('#view-detail:not([hidden]) .hero');
  const list = await box(page, '#view-list'), detail = await box(page, '#view-detail');
  assert.ok(list.shown && detail.shown && detail.x >= list.x + list.w - 1, 'detail beside the list');
  assert.ok(Math.abs(await page.$eval('#view-list', e => e.scrollTop) - before) < 5, 'list keeps its place');
  assert.strictEqual(await page.locator('#list .row.sel').getAttribute('data-id'), '611');
  assert.strictEqual(await page.isVisible('#back'), false);
  assert.ok((await box(page, '#view-detail .jump')).h >= 30, 'the jump chips keep their height in a pane');
  await page.click('#tab-team');
  await page.waitForSelector('#view-team:not([hidden]) .row');
  await page.click('#view-team .row[data-set="561"]'); await page.click('.panel [data-id="561"]');
  await page.waitForFunction(() => /Sigilyph/.test(document.querySelector('#view-detail .hero h2')?.textContent || ''));
  assert.ok(await page.isVisible('#view-team'), 'team stays on the left');
  await page.click('#tab-bosses');
  await page.waitForSelector('#view-bosses:not([hidden]) .mon');
  await page.locator('#view-bosses .mon').first().click();
  await page.waitForFunction(() => !document.getElementById('view-detail').hidden && !document.getElementById('view-bosses').hidden);
  await page.click('#tab-types');
  await page.waitForSelector('#view-types:not([hidden])');
  assert.strictEqual(await page.isVisible('#view-detail'), false, 'types has one pane');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 1280));
  await page.goto(URL + '#p6');
  await page.waitForSelector('#view-detail:not([hidden]) .hero');
  assert.ok(await page.isVisible('#view-list') && await page.isVisible('#view-detail'), 'a direct link shows both panes');
  await page.setViewportSize({ width: 800, height: 800 });
  await page.waitForTimeout(200);
  assert.ok(await page.isVisible('#view-detail') && !(await page.isVisible('#view-list')), 'phone layout below 960 px');
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('look: Dark by default, Options switches it at once and it survives a reload', async browser => {
  const { ctx, page } = await open(browser);
  assert.strictEqual(await page.evaluate(() => document.documentElement.dataset.look), 'dark');
  await page.click('#open-more');
  await page.click('#view-more [data-look="navy"]');
  assert.strictEqual(await page.evaluate(() => document.documentElement.dataset.look), 'navy');
  assert.strictEqual(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(20, 30, 51)');
  await page.reload(); await page.waitForSelector('#view-more [data-look]');   // the address is still #more, so Options is what opens
  assert.strictEqual(await page.evaluate(() => localStorage.getItem('look')), 'navy');
  assert.strictEqual(await page.evaluate(() => document.documentElement.dataset.look), 'navy');
  await ctx.close();
});
test('look: a stored value that is not a look opens Dark without errors', async browser => {
  const { ctx, page } = await open(browser, { storage: { game: 'white', look: 'glass' } });
  assert.strictEqual(await page.evaluate(() => document.documentElement.dataset.look), 'dark');
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('look: the look is set before the page paints, one font, no glass', async browser => {
  const { ctx, page } = await open(browser, { storage: { game: 'white', look: 'light' } });
  // the boot script is the first script in the document
  assert.ok(await page.evaluate(() => /dataset\.look/.test(document.scripts[0].textContent)));
  assert.strictEqual(await page.locator('.wall, #lg-bend').count(), 0);
  const fams = await page.evaluate(() => [...new Set([...document.querySelectorAll('body *')].map(e => getComputedStyle(e).fontFamily.split(',')[0].replace(/"/g, '').trim()))]);
  assert.deepStrictEqual(fams.filter(f => /Press Start|VT323/.test(f)), []);
  assert.ok(await page.evaluate(() => document.fonts.load('700 16px "Be Vietnam Pro"').then(f => f.length)) > 0, 'the bundled font loads');
  await ctx.close();
});
test('Light look: accent-coloured text is readable', async browser => {
  const { ctx, page } = await open(browser, { storage: { game: 'white', look: 'light' } });
  await page.evaluate(() => { location.hash = 'p495'; });
  await page.waitForSelector('#s-loc .pl');
  const ratio = await page.locator('#s-loc .pl').first().evaluate(el => {
    const rgb = c => c.match(/[\d.]+/g).slice(0, 4).map(Number);
    const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    let bg = null;
    for (let n = el; n; n = n.parentElement) { const c = rgb(getComputedStyle(n).backgroundColor); if (c.length < 4 || c[3] > 0) { bg = c; break; } }
    const a = lum(rgb(getComputedStyle(el).color)), b = lum(bg || [255, 255, 255]);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });
  assert.ok(ratio >= 4.5, 'contrast ' + ratio.toFixed(2));
  await ctx.close();
});
test('Dex filter chips stay on one line at 390px in every look', async browser => {
  for (const lang of ['en', 'vi']) for (const look of ['dark', 'navy', 'light']) {
    const { ctx, page } = await open(browser, { lang, storage: { game: 'white', look, lang } });
    const tops = await page.$$eval('#view-list .seg .chip', els => els.map(e => e.offsetTop));
    assert.strictEqual(new Set(tops).size, 1, `${lang}/${look}: ${tops}`);
    await ctx.close();
  }
});
const FIRERED_LINES = ['KNOWN MOVES', 'MENU', 'PICK', 'RANGSUN', 'FIRE', 'FLYING', 'FIRE FLAMETHROWER', 'PP 4/15', 'POWER', '60', 'FLYING WING ATTACK', 'ACCURACY', '100', 'PP13/35', 'EFFECT', 'NORMAL MEGA PUNCH', 'The foe is struck', 'PP 9/20', 'with large, imposing', 'STEEL METAL CLAW', 'wings spread wide.', 'PP14/35', 'NORMAL SLASH', 'START', 'PP20/20'];
test('photo from FireRed while White is selected: offer the switch, then answer there', async browser => {
  const { ctx, page } = await open(browser);
  await page.click('#tab-ask');
  await photo(page, FIRERED_LINES);
  const text = await lastCard(page).textContent();
  assert.ok(text.includes('FireRed') && text.includes('bạn đang chọn White'), text);
  const n = await page.locator('#view-ask .ask-card').count();
  await lastCard(page).locator('[data-switch="firered"]').click();
  await page.waitForFunction(() => DATA.key === 'firered' && [...document.querySelectorAll('#view-ask .ask-card')].some(c => c.querySelector('.ask-decision')));
  assert.ok(/^(Học Slash|Giữ nguyên chiêu)/.test(await lastCard(page).locator('.ask-decision').textContent()));
  assert.strictEqual(await lastCard(page).locator('.ask-understood').textContent(), 'Chiêu · Charizard');
  assert.ok(await page.isVisible('#view-ask'), 'still on Ask');
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('photo review: the switch answers its own photo; same generation that does not fit still offers; one tap only', async browser => {
  const { ctx, page } = await open(browser);
  await page.click('#tab-ask');
  await photo(page, FIRERED_LINES);
  const sw = page.locator('#view-ask [data-switch="firered"]').first();
  assert.ok(await page.locator('#view-ask .ask-card').last().locator('select[name="mon"]').count() === 1, 'pickers stay under the offer');
  await photo(page, A_LINES);
  await sw.dblclick();
  await page.waitForFunction(() => DATA.key === 'firered' && [...document.querySelectorAll('#view-ask .ask-card')].some(c => c.querySelector('.ask-decision')));
  await page.waitForTimeout(300);
  assert.strictEqual(await lastCard(page).locator('.ask-understood').textContent(), 'Chiêu · Charizard');
  assert.strictEqual(await page.locator('#view-ask .ask-decision').count(), 1, 'one answer for a double tap');
  await ctx.close();
  const two = await open(browser, { storage: { game: 'emerald' } });
  await two.page.click('#tab-ask');
  await photo(two.page, FIRERED_LINES);
  assert.ok(await lastCard(two.page).locator('[data-switch="firered"]').count() === 1, (await lastCard(two.page).textContent()));
  assert.deepStrictEqual(two.page.errors, []);
  await two.ctx.close();
});
test('paste: an image pasted into the Ask box is read like a photo; text is left alone', async browser => {
  const { ctx, page } = await open(browser);
  await page.click('#tab-ask');
  await page.waitForSelector('body.asking');   // the tab opens on the next hash change: paste only once Ask is shown
  await page.evaluate(l => { window.__pdxOcr = async () => l; }, A_LINES);
  const n = await page.locator('#view-ask .ask-card').count();
  await page.evaluate(b64 => {
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), dt = new DataTransfer();
    dt.items.add(new File([bytes], 'p.png', { type: 'image/png' }));
    document.getElementById('ask-text').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, TINY_PNG.toString('base64'));
  await page.waitForFunction(k => document.querySelectorAll('#view-ask .ask-card').length > k, n);
  assert.strictEqual(await lastCard(page).locator('.ask-decision').textContent(), 'Học Dragon Dance · bỏ Scary Face');
  const m = await page.locator('#view-ask .ask-card').count();
  const blocked = await page.evaluate(() => {
    const dt = new DataTransfer(); dt.setData('text/plain', 'hello');
    return !document.getElementById('ask-text').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  assert.strictEqual(blocked, false, 'text paste is not taken over');
  assert.strictEqual(await page.locator('#view-ask .ask-card').count(), m);
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('Ask: a typed question without a Pokémon asks which one', async browser => {
  const { ctx, page } = await open(browser, { storage: { game: 'white', 'party:white': '[610]' } });
  await page.click('#tab-ask');
  await typed(page, 'what item for it?');
  const n = await page.locator('#view-ask .ask-card').count();
  await lastCard(page).locator('[data-which="610"]').click();
  await page.waitForFunction(k => document.querySelectorAll('#view-ask .ask-card').length > k, n);
  assert.ok((await lastCard(page).locator('.ask-decision').textContent()).startsWith('Cầm '));
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('Ask: a free question without the model says what the app can answer', async browser => {
  const { ctx, page } = await open(browser);
  await page.click('#tab-ask');
  await typed(page, 'is Axew cute?');
  assert.ok((await lastCard(page).textContent()).includes('chiêu, item, đội hình'));
  assert.strictEqual(await page.locator('.ask-bubble').count(), 0);
  await ctx.close();
});
test('Ask: with a model, a free question gets a reply marked May be wrong', async browser => {
  const { ctx, page } = await open(browser);
  await page.evaluate(() => { window.__pdxLlm = { ready: true, ask: async () => 'Yes!' }; });
  await page.click('#tab-ask');
  await typed(page, 'is Axew cute?');
  await page.waitForSelector('.ask-bubble.maybe');
  const t = await page.textContent('.ask-bubble.maybe');
  assert.ok(t.includes('Yes!') && t.includes('Có thể sai'));
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});

test('Ask: a full-size photo of a move screen is read on the device (needs jsDelivr)', async browser => {
  const { ctx, page } = await open(browser);
  const got = await page.evaluate(async () => {
    // a 4000×3000 picture of the move-replace screen, like an iPhone photo
    const c = document.createElement('canvas'); c.width = 4000; c.height = 3000;
    const g = c.getContext('2d');
    g.fillStyle = '#1d2a4a'; g.fillRect(0, 0, 4000, 3000);
    g.fillStyle = '#ffffff'; g.font = 'bold 130px sans-serif';
    g.fillText('Should a move be deleted and', 300, 400); g.fillText('replaced with Dragon Dance?', 300, 600);
    [['Scary Face', 300, 1200], ['Slash', 2200, 1200], ['False Swipe', 300, 1900], ['Dragon Claw', 2200, 1900]].forEach(([t, x, y]) => {
      g.fillStyle = '#5a6070'; g.fillRect(x - 60, y - 170, 1600, 420);
      g.fillStyle = '#ffffff'; g.fillText(t, x, y); g.font = 'bold 90px sans-serif'; g.fillText('PP 10/10', x + 500, y + 170); g.font = 'bold 130px sans-serif';
    });
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9));
    const lines = await Photo.read(new File([blob], 'shot.jpg', { type: 'image/jpeg' }));
    const r = Read.moveScreen(DATA, lines);
    return { moves: r.moves.map(i => MOVES[i][0]), newMove: r.newMove >= 0 ? MOVES[r.newMove][0] : null, lines };
  });
  assert.deepStrictEqual(got.moves, ['Scary Face', 'Slash', 'False Swipe', 'Dragon Claw'], JSON.stringify(got.lines));
  assert.strictEqual(got.newMove, 'Dragon Dance');
  assert.strictEqual(await page.evaluate(() => localStorage.getItem('assistant-reading')), null, 'the crash mark is cleared after a good load');
  await ctx.close();
});
test('Ask: if the page died while loading the photo reader, photos go straight to pickers', async browser => {
  const { ctx, page } = await open(browser, { storage: { game: 'white', 'assistant-reading': '1' } });
  await page.click('#tab-ask');
  await page.waitForSelector('body.asking');
  await page.setInputFiles('#ask-file', { name: 'a.png', mimeType: 'image/png', buffer: TINY_PNG });
  await page.waitForSelector('#view-ask .ask-pick');
  assert.ok((await lastCard(page).textContent()).includes('ngừng chạy trên máy này'));
  await ctx.close();
});

/* ---- Options → Assistant (the optional chat model, stubbed through window.__pdxLlm) ---- */
const assistantBox = async page => { await page.click('#open-more'); await page.waitForSelector('#assistant-box #assistant-msg'); await page.waitForFunction(() => !/Checking/.test(document.getElementById('assistant-msg').textContent)); };
test('opening the app never loads the assistant\'s library or the photo reader', async browser => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => localStorage.setItem('game', 'white'));
  const page = await ctx.newPage(), heavy = [];
  page.on('request', r => { if (/web-llm|onnxruntime|opencv|ocr-models|ocr-glue/.test(r.url())) heavy.push(r.url()); });
  await page.goto(URL); await page.waitForSelector('#list .row');
  await page.click('#tab-ask'); await page.waitForSelector('body.asking');
  await page.waitForTimeout(1500);
  assert.deepStrictEqual(heavy, []);
  await ctx.close();
});
test('Options → Assistant without WebGPU says so, and Ask still works', async browser => {
  const { ctx, page } = await open(browser);
  await assistantBox(page);
  const box = await page.textContent('#assistant-box');
  assert.ok(/can.t run the assistant/i.test(box), box);
  assert.ok(box.includes('Built with Llama'));
  assert.strictEqual(await page.locator('#assistant-dl').count(), 0);
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('Options → Assistant: download, progress and remove (stubbed model)', async browser => {
  const { ctx, page } = await open(browser);
  await page.evaluate(() => { window.__pdxLlm = { supported: true, downloaded: false, download: async p => { p(0.5); p(1); }, remove: async () => {}, ask: async () => 'ok' }; });
  await assistantBox(page);
  assert.ok((await page.textContent('#assistant-dl')).includes('Download assistant (~0.7 GB'));
  await page.click('#assistant-dl');
  await page.waitForFunction(() => /Ready/.test(document.getElementById('assistant-msg').textContent));
  assert.ok(await page.evaluate(() => Model.ready()), 'free questions now go to the model');
  await page.click('#assistant-rm');
  await page.waitForSelector('#assistant-dl');
  assert.ok(!(await page.evaluate(() => Model.ready())));
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('a page that died while loading the model switches the assistant off until Try again', async browser => {
  const { ctx, page } = await open(browser, { storage: { game: 'white', 'assistant-loading': '1' } });
  await page.evaluate(() => { window.__pdxLlm = { supported: true, downloaded: true, ask: async () => 'ok' }; });
  assert.ok(!(await page.evaluate(() => Model.ready())), 'switched off');
  await assistantBox(page);
  assert.ok((await page.textContent('#assistant-msg')).includes('switched off'));
  await page.click('#assistant-retry');
  await page.waitForFunction(() => !/switched off/.test(document.getElementById('assistant-msg').textContent));
  assert.strictEqual(await page.evaluate(() => localStorage.getItem('assistant-loading')), null);
  assert.ok(await page.evaluate(() => Model.ready()));
  await ctx.close();
});
test('a failed download leaves Ask working', async browser => {
  const { ctx, page } = await open(browser);
  await page.evaluate(() => { window.__pdxLlm = { supported: true, downloaded: false, download: async () => { throw new Error('Network lost'); } }; });
  await assistantBox(page);
  await page.click('#assistant-dl');
  await page.waitForFunction(() => /Network lost/.test(document.getElementById('assistant-msg').textContent));
  assert.strictEqual(await page.locator('#assistant-dl').count(), 1, 'can try the download again');
  await page.click('#tab-ask');
  await photo(page, A_LINES);
  assert.strictEqual(await lastCard(page).locator('.ask-decision').textContent(), 'Learn Dragon Dance · forget Scary Face');
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});

test('the photo reader\'s glue is cached for offline use, and the test page is gone', async browser => {
  const sw = require('fs').readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(/"assistant\/ocr-glue\.js"/.test(sw), 'sw.js caches assistant/ocr-glue.js');
  const { ctx, page } = await open(browser);
  const lab = await page.request.get(URL + 'lab/');
  assert.strictEqual(lab.status(), 404);
  await ctx.close();
});

test('review: a photo with too few moves (a menu, or only the new move) goes to pickers', async browser => {
  const { ctx, page } = await open(browser);
  await page.click('#tab-ask');
  await photo(page, ['Return to the title screen?', 'Yes', 'No']);
  assert.strictEqual(await lastCard(page).locator('.ask-pick').count(), 1, 'a menu photo offers pickers');
  await photo(page, ['Axew wants to learn the move', 'Should a move be deleted and replaced with Dragon Dance?']);
  assert.strictEqual(await lastCard(page).locator('.ask-pick').count(), 1, 'only the new move read: pickers');
  assert.strictEqual(await lastCard(page).locator('select[name="new"]').inputValue(), await page.evaluate(() => String(MOVES.findIndex(m => m[0] === 'Dragon Dance'))));
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('review: "it" after switching games does not reuse the other game\'s Pokémon', async browser => {
  const { ctx, page } = await open(browser);
  await page.click('#tab-ask');
  await photo(page, A_LINES);
  await pick(page, 'firered');
  await page.click('#tab-ask');
  await page.waitForSelector('body.asking');
  await typed(page, 'what should it hold?');
  assert.strictEqual(await lastCard(page).locator('[data-which], .ask-chips').count() > 0 || (await lastCard(page).textContent()).includes('Con nào'), true);
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('review: the thread shows a small copy of the photo, not the full-size one', async browser => {
  const { ctx, page } = await open(browser);
  await page.click('#tab-ask');
  await page.evaluate(lines => { window.__pdxOcr = async () => lines; }, A_LINES);
  await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 3000; c.height = 2000; c.getContext('2d').fillRect(0, 0, 10, 10);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.8));
    const dt = new DataTransfer(); dt.items.add(new File([blob], 'big.jpg', { type: 'image/jpeg' }));
    const input = document.getElementById('ask-file'); input.files = dt.files; input.dispatchEvent(new Event('change'));
  });
  await page.waitForSelector('#view-ask .ask-decision');
  const w = await page.locator('.ask-you.photo img').evaluate(img => img.complete ? img.naturalWidth : new Promise(r => img.onload = () => r(img.naturalWidth)));
  assert.ok(w > 0 && w <= 640, 'thumbnail width ' + w);
  await ctx.close();
});

test('Ask: a party photo reads the team (a nickname filled from the Team list) and checks the next boss', async browser => {
  const { ctx, page } = await open(browser, { storage: { game: 'white', 'party:white': '[561,534,537,500,604,611]' } });
  await page.click('#tab-ask');
  await page.waitForSelector('body.asking');
  await photo(page, ['Fraxure', 'Sigilyph', '114114', 'Lu.35 10Er10', 'Eelektross', 'PEPPR', '43 130/130', '.38 13717', 'Seismitoad', 'Conkeldurr', '138/138', '40 1461E', 'ST', 'SE']);
  const card = await lastCard(page).textContent();
  assert.ok(card.includes('Emboar') && card.includes('PEPPR'), card);
  assert.ok(/^(Đổi|Đội đã sẵn sàng)/.test(await lastCard(page).locator('.ask-decision').textContent()));
  assert.ok((await lastCard(page).locator('[data-boss]').textContent()).includes('Iris'));
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('Ask: an empty thread shows no instructions; the input holds an example', async browser => {
  const { ctx, page } = await open(browser, { storage: { game: 'white', 'party:white': '[611]' } });
  await page.click('#tab-ask');
  await page.waitForSelector('body.asking');
  assert.strictEqual(await page.locator('#view-ask .box').count(), 0);
  assert.strictEqual(await page.getAttribute('#ask-text', 'placeholder'), 'Fraxure nên cầm item gì?');
  await ctx.close();
});

test('Ask: a summary-screen photo gives advice for the team member who knows those moves', async browser => {
  const { ctx, page } = await open(browser, { storage: { game: 'white', 'party:white': '[561,534,537,500,604,611]' } });
  await page.click('#tab-ask');
  await page.waitForSelector('body.asking');
  await photo(page, ['Pokémon of same gender.', 'WAUUI Dragon Pulse', 'PP 10/10', 'NORMAU False Swipe', 'PP 40/40', 'DRAGON Dragon Claw', 'PP 15/15', 'Item', 'Lucky Egg']);
  assert.strictEqual(await lastCard(page).locator('.ask-pick').count(), 0, (await lastCard(page).textContent()));
  assert.strictEqual(await lastCard(page).locator('.ask-understood').textContent(), 'Chiêu · Fraxure');
  assert.ok((await lastCard(page).locator('.ask-decision').textContent()).startsWith('Chiêu yếu nhất: '));
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});

test('the model picks the kind only when asked, and only from the choices', async browser => {
  const { ctx, page } = await open(browser);
  assert.strictEqual(await page.evaluate(() => Model.classify('rate', '', ['team_rate', 'catch'])), null, 'no model: no guess');
  await page.evaluate(() => { window.__pdxLlm = { ready: true, classify: async (q, n, c) => c[1] }; });
  assert.strictEqual(await page.evaluate(() => Model.classify('rate', '', ['team_rate', 'catch'])), 'catch');
  await page.evaluate(() => { window.__pdxLlm = { ready: true, classify: async () => 'something else' }; });
  assert.strictEqual(await page.evaluate(() => Model.classify('rate', '', ['team_rate', 'catch'])), null, 'an answer outside the choices is ignored');
  await ctx.close();
});

/* ---- Ask brain: free questions ---- */
const OWNER = { game: 'white', 'party:white': '[561,534,537,500,604,611]' };
const askOpen = async (browser, extra = {}) => {
  const r = await open(browser, { storage: { ...OWNER, ...extra } });
  await r.page.click('#tab-ask');
  await r.page.waitForSelector('body.asking');
  return r;
};
const understood = page => lastCard(page).locator('.ask-understood').textContent();
test('Ask brain: the owner\'s failed questions now get the right answer', async browser => {
  const { ctx, page } = await askOpen(browser);
  await typed(page, 'Should i replace wirh krookodile');
  assert.strictEqual(await understood(page), 'Hợp đội · Krookodile');
  assert.ok(/Krookodile/.test(await lastCard(page).locator('.ask-decision').textContent()));
  await typed(page, 'Rate my team and should i replace one with krookodile');
  assert.strictEqual(await understood(page), 'Hợp đội · Krookodile');
  await typed(page, 'Look thourgh my team rate if i shou');
  assert.strictEqual(await understood(page), 'Chấm đội');
  assert.ok(/[✓⚠]/.test(await lastCard(page).locator('.ask-decision').textContent()));
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('Ask brain: Vietnamese without diacritics', async browser => {
  const { ctx, page } = await askOpen(browser);
  await typed(page, 'bat krookodile o dau');
  assert.strictEqual(await understood(page), 'Nơi bắt · Krookodile');
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('Ask brain: Not this? switches the kind with the same names', async browser => {
  const { ctx, page } = await askOpen(browser);
  await typed(page, 'where can i catch krookodile');
  await lastCard(page).locator('[data-not-this]').click();
  const few = await lastCard(page).locator('[data-kind]').count();
  assert.ok(few >= 1 && few <= 4, few + ' kinds offered first');
  await lastCard(page).locator('[data-more]').click();
  assert.ok(await lastCard(page).locator('[data-kind]').count() >= 10, 'Khác… shows every kind');
  const n = await page.locator('#view-ask .ask-card').count();
  await lastCard(page).locator('[data-kind="evolve"]').click();
  await page.waitForFunction(k => document.querySelectorAll('#view-ask .ask-card').length > k, n);
  assert.strictEqual(await understood(page), 'Tiến hoá · Krookodile');
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('Ask brain: an unsure question shows Did you mean buttons', async browser => {
  const { ctx, page } = await askOpen(browser);
  await typed(page, 'rate');
  assert.ok(await lastCard(page).locator('[data-kind]').count() >= 2);
  assert.strictEqual(await lastCard(page).locator('.ask-decision').count(), 0);
  await ctx.close();
});
test('Ask brain: with a stub model, an unsure question uses its choice', async browser => {
  const { ctx, page } = await askOpen(browser);
  await page.evaluate(() => { window.__pdxLlm = { ready: true, classify: async () => 'team_rate', ask: async () => 'x' }; });
  await typed(page, 'rate');
  assert.strictEqual(await understood(page), 'Chấm đội');
  await ctx.close();
});
test('Ask brain: a Pokémon from another game', async browser => {
  const { ctx, page } = await askOpen(browser);
  await typed(page, 'where to catch greninja');
  assert.ok((await lastCard(page).textContent()).includes('Greninja không có trong White'));
  await ctx.close();
});

test('review: the team member the player names is the one weighed', async browser => {
  const { ctx, page } = await askOpen(browser);
  await typed(page, 'should i replace fraxure with haxorus');
  assert.ok(/Fraxure/.test(await lastCard(page).locator('.ask-decision').textContent()), 'about Fraxure, not another member');
  await typed(page, 'is sigilyph better than krookodile for my team');
  if (await lastCard(page).locator('.ask-decision').count() === 0) {
    const n = await page.locator('#view-ask .ask-card').count();
    await lastCard(page).locator('[data-kind="team_fit"]').click();
    await page.waitForFunction(k => document.querySelectorAll('#view-ask .ask-card').length > k, n);
  }
  assert.ok(!/already on your team/.test(await lastCard(page).locator('.ask-decision').textContent()));
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('review: rate my team for a named boss', async browser => {
  const { ctx, page } = await askOpen(browser);
  await typed(page, 'rate my team for iris');
  assert.ok((await lastCard(page).locator('.ask-decision').textContent()).startsWith('Iris'));
  await ctx.close();
});
test('tidy: the boss button sits below the reasons and still changes the boss', async browser => {
  const { ctx, page } = await askOpen(browser);
  await typed(page, 'rate my team');
  const after = await lastCard(page).evaluate(c => !!(c.querySelector('.ask-reasons').compareDocumentPosition(c.querySelector('[data-boss]')) & Node.DOCUMENT_POSITION_FOLLOWING));
  assert.ok(after, 'boss button after the reasons');
  await lastCard(page).locator('[data-boss]').click();
  const iris = await page.evaluate(() => DATA.bosses.findIndex(b => b[1] === 'Iris'));
  await lastCard(page).locator('select.ask-boss').selectOption(String(iris));
  await page.waitForFunction(() => [...document.querySelectorAll('#view-ask .ask-card')].pop().querySelector('.ask-decision').textContent.startsWith('Iris'));
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('tidy: Not this? on a follow-up answer still offers kinds', async browser => {
  const { ctx, page } = await askOpen(browser);
  await typed(page, 'where can i catch krookodile');
  const n = await page.locator('#view-ask .ask-card').count();
  await lastCard(page).locator('[data-follow="worth"]').click();
  await page.waitForFunction(k => document.querySelectorAll('#view-ask .ask-card').length > k, n);
  await lastCard(page).locator('[data-not-this]').click();
  assert.ok(await lastCard(page).locator('[data-kind]').count() >= 1);
  assert.strictEqual(await lastCard(page).locator('[data-more]').count(), 1);
  await ctx.close();
});
test('review: a typed move after a photo of the moves uses those moves', async browser => {
  const { ctx, page } = await open(browser);
  await page.click('#tab-ask');
  await photo(page, A_LINES);
  await typed(page, 'should it learn dragon dance');
  assert.strictEqual(await lastCard(page).locator('.ask-decision').textContent(), 'Học Dragon Dance · bỏ Scary Face');
  assert.ok((await lastCard(page).locator('.ask-understood').textContent()).startsWith('Chiêu · '));
  await ctx.close();
});
test('vi: "is axew good" shows the plain answer with bold labels', async browser => {
  const { ctx, page } = await askOpen(browser);
  await typed(page, 'is axew good');
  assert.strictEqual(await understood(page), 'Có đáng nuôi · Axew');
  assert.strictEqual(await lastCard(page).locator('.ask-decision').textContent(), 'Có, đáng nuôi');
  const labels = await lastCard(page).locator('.ask-line b').allTextContents();
  assert.ok(labels.includes('Cẩn thận:') && labels.includes('Bắt ở:'), labels.join());
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('vi: best moves without a photo give a moveset; with a photo, the photo is judged', async browser => {
  const { ctx, page } = await askOpen(browser);
  await typed(page, 'Fraxure best moves');
  assert.strictEqual(await understood(page), 'Bộ chiêu · Fraxure');
  assert.ok((await lastCard(page).locator('.ask-decision').textContent()).startsWith('Bộ chiêu cho Fraxure: '));
  await typed(page, 'Fraxure all move');
  assert.ok((await lastCard(page).locator('.ask-decision').textContent()).startsWith('Bộ chiêu cho Fraxure: '));
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
  const two = await open(browser);
  await two.page.click('#tab-ask');
  await photo(two.page, A_LINES);
  await typed(two.page, 'axew best moves');
  assert.strictEqual(await lastCard(two.page).locator('.ask-decision').textContent(), 'Học Dragon Dance · bỏ Scary Face');
  assert.strictEqual(await lastCard(two.page).locator('.ask-understood').textContent(), 'Bộ chiêu · Axew');
  assert.strictEqual(await lastCard(two.page).locator('[data-not-this]').count(), 1);
  assert.strictEqual(await lastCard(two.page).locator('[data-edit]').count(), 1);
  assert.deepStrictEqual(two.page.errors, []);
  await two.ctx.close();
});
test('final review: the understood line names a type in Vietnamese', async browser => {
  const { ctx, page } = await askOpen(browser);
  await typed(page, 'what beats dragon');
  assert.strictEqual(await understood(page), 'Khắc hệ · Rồng');
  await ctx.close();
});
test('review: "help" offers the kinds of question', async browser => {
  const { ctx, page } = await askOpen(browser);
  await typed(page, 'help');
  assert.ok(await lastCard(page).locator('[data-kind]').count() >= 2);
  await ctx.close();
});

test('Ask: bringing Pikachu into White names HeartGold and Poké Transfer', async browser => {
  const { ctx, page } = await askOpen(browser);
  await typed(page, 'đem Pikachu từ game khác sang được không');
  const c = await lastCard(page).textContent();
  assert.match(c, /HeartGold/); assert.match(c, /Poké Transfer/); assert.match(c, /Route 15/);
  assert.match(await understood(page), /Chuyển từ game khác/);
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('Ask: where to catch Pikachu in White shows the route, not the vague line', async browser => {
  const { ctx, page } = await askOpen(browser);
  await typed(page, 'bắt Pikachu ở đâu');
  const c = await lastCard(page).textContent();
  assert.match(c, /Poké Transfer/); assert.doesNotMatch(c, /sự kiện, quà tặng/);
  await ctx.close();
});
test('Ask: another destination offers the switch; Lucario in FireRed says why; no table gives a plain sentence', async browser => {
  const { ctx, page } = await askOpen(browser, { game: 'firered' });
  await typed(page, 'đem Pikachu sang White');
  assert.strictEqual(await lastCard(page).locator('[data-switch="white"]').count(), 1);
  await typed(page, 'chuyển Lucario từ game khác');
  assert.match(await lastCard(page).textContent(), /Lucario không thể có trong FireRed: nó ra ở đời 4/);
  // offline before the table was ever fetched (the service worker would otherwise serve it)
  await page.evaluate(() => { WHERE = null; WHERE_LOAD = null; window.fetch = () => Promise.reject(new TypeError('offline')); });
  await typed(page, 'chuyển Pikachu từ game khác');
  assert.match(await lastCard(page).textContent(), /kết nối mạng/);
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});

test('Ask: a slow table never holds up other questions; a transfer question waits at most a few seconds', async browser => {
  const { ctx, page } = await askOpen(browser);
  await page.evaluate(() => { WHERE = null; WHERE_LOAD = null; window.fetch = () => new Promise(() => {}); });
  const t0 = Date.now();
  await typed(page, 'đội mình đánh boss kế tiếp được không');
  assert.ok(Date.now() - t0 < 1500, 'a boss question does not wait for the table');
  const t1 = Date.now();
  await typed(page, 'chuyển Pikachu từ game khác');
  assert.ok(Date.now() - t1 < 6000);
  assert.match(await lastCard(page).textContent(), /kết nối mạng/);
  await ctx.close();
});

test('Ask item: TM của Bulldoze ở đâu answers the Clay prize in Vietnamese', async browser => {
  const { ctx, page } = await askOpen(browser);
  await typed(page, 'TM của Bulldoze ở đâu');
  assert.match(await lastCard(page).locator('.ask-decision').textContent(), /^TM78 \(Bulldoze\) trong White: phần thưởng khi thắng Clay/);
  assert.match(await understood(page), /^Lấy item ở đâu · TM78 \(Bulldoze\)/);
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('Ask item: a held-item question still gets the held-item answer', async browser => {
  const { ctx, page } = await askOpen(browser);
  await typed(page, 'Leftovers cầm cho ai');   // no Pokémon named: the held-item answer asks which one, as before
  assert.doesNotMatch(await lastCard(page).textContent(), /Lấy item ở đâu|trong White:/);
  await typed(page, 'Excadrill nên cầm gì');
  assert.match(await understood(page), /^Item/);
  await ctx.close();
});
test('Ask item: item places that cannot be loaded give a plain sentence, without waiting long', async browser => {
  const { ctx, page } = await askOpen(browser);
  await page.evaluate(() => { ITEMS_FOR = {}; ITEMS_LOAD = {}; window.fetch = () => new Promise(() => {}); });
  const t0 = Date.now();
  await typed(page, 'lấy xe đạp ở đâu');
  assert.ok(Date.now() - t0 < 6000);
  assert.match(await lastCard(page).textContent(), /Chưa tải được vị trí item/);
  await ctx.close();
});
test('items in English: where do I get the bicycle; Options credits Bulbapedia', async browser => {
  const { ctx, page } = await askOpen(browser);
  await typed(page, 'where do I get the bicycle');
  assert.match(await lastCard(page).locator('.ask-decision').textContent(), /^Bicycle in White: Nimbasa City, a gift/);
  await page.click('#open-more'); await page.waitForSelector('#view-more h2');
  assert.match(await page.locator('#view-more').textContent(), /Bulbapedia \(CC BY-NC-SA\)/);
  await ctx.close();
});

test('shiny: empty card, pick a Pokémon, count with + and −, found goes to the list', async browser => {
  const { ctx, page } = await open(browser);
  await page.click('#open-shiny');
  await page.click('#view-shiny .empty-card');
  await page.fill('#shiny-q', 'snivy');
  await page.click('#view-shiny [data-hunt="495"]');
  for (let i = 0; i < 3; i++) await page.click('#shiny-plus');
  await page.click('#shiny-minus');
  assert.strictEqual(await page.textContent('#shiny-count'), '2');
  assert.match(await page.textContent('#view-shiny'), /1\/8192/);
  assert.strictEqual(await page.textContent('#shiny-n'), '2');
  const [w1, w2] = await page.$$eval('#shiny-minus, #shiny-plus', bs => bs.map(b => Math.round(b.getBoundingClientRect().width)));
  assert.strictEqual(w1, w2);
  await page.click('#shiny-found');
  await page.click('.sheet [data-ok]');
  assert.ok(await page.locator('#view-shiny .empty-card').count());
  assert.match(await page.textContent('#view-shiny .found-list'), /Snivy/);
  assert.deepStrictEqual(JSON.parse(await page.evaluate(() => localStorage.getItem('shiny'))).found.map(f => [f.i, f.c, f.g]), [[495, 2, 'white']]);
  await ctx.close();
});
const shinySeed = (hunt, nFound = 0) => ({ game: 'white', shiny: JSON.stringify({ hunt, found: Array.from({ length: nFound }, (_, k) => ({ g: 'white', i: 495 + k, n: 'Mon' + k, c: 100 + k, d: '2026-12-01' })) }) });
test('shiny hero: the hunt is a big card like the Pokémon page', async browser => {
  const { ctx, page } = await open(browser, { storage: shinySeed({ g: 'white', i: 25, n: 'Pikachu', c: 1234 }) });
  await page.click('#open-shiny');
  const hero = page.locator('#view-shiny .sh-hero');
  assert.strictEqual(await hero.count(), 1, 'hero card');
  const text = await hero.textContent();
  assert.match(text, /No\.0025/); assert.match(text, /Pikachu/); assert.match(text, /White/);
  assert.match(await hero.locator('.tys').textContent(), /Electric/i, 'type badge');
  assert.strictEqual(await hero.locator('img[data-shiny="1"]').count(), 1, 'shiny picture');
  const w = await hero.locator('.disc').evaluate(e => e.getBoundingClientRect().width);
  assert.ok(w >= 150, 'big picture, got ' + w);
  assert.strictEqual(await hero.locator('#shiny-found').count(), 1, 'Found it! in the card');
  assert.strictEqual(await hero.locator('#shiny-more').count(), 1, '··· in the card');
  assert.match(await hero.locator('#shiny-count').textContent(), /1,234/);
  const frame = await hero.evaluate(e => getComputedStyle(e).borderTopColor);
  assert.notStrictEqual(frame, 'rgba(0, 0, 0, 0)', 'type-coloured frame');
  await ctx.close();
});
test('shiny hero: − and + are small, equal, and stay above the tabs even with a long Found list', async browser => {
  const { ctx, page } = await open(browser, { storage: shinySeed({ g: 'white', i: 25, n: 'Pikachu', c: 5 }, 14) });
  await page.click('#open-shiny');
  const check = async when => {
    const r = await page.evaluate(() => {
      const b = id => document.getElementById(id).getBoundingClientRect();
      const tabs = document.querySelector('.bottom .tabs').getBoundingClientRect();
      return { m: b('shiny-minus'), p: b('shiny-plus'), tabsTop: tabs.top, vh: innerHeight };
    });
    assert.ok(r.p.height >= 48 && r.p.height <= 100, when + ': + height ' + r.p.height);
    assert.strictEqual(Math.round(r.m.height), Math.round(r.p.height), when + ': equal height');
    assert.strictEqual(Math.round(r.m.width), Math.round(r.p.width), when + ': equal width');
    assert.ok(r.p.bottom <= r.tabsTop + 1, when + ': + above the tabs (' + r.p.bottom + ' vs ' + r.tabsTop + ')');
    assert.ok(r.p.top >= 0, when + ': + on screen');
  };
  await check('top');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(100);
  await check('scrolled to the end');
  await page.click('#shiny-plus');
  assert.match(await page.textContent('#shiny-count'), /^6$/);
  await ctx.close();
});
for (const [w, h] of [[390, 844], [375, 667]]) test(`shiny hero: at ${w}×${h} the count, Found it! and −/+ all show on the first screen`, async browser => {
  const { ctx, page } = await open(browser, { viewport: { width: w, height: h }, storage: shinySeed({ g: 'white', i: 592, n: 'Frillish', c: 1234 }, 8) });
  await page.click('#open-shiny'); await page.waitForTimeout(200);
  const r = await page.evaluate(() => {
    const b = s => document.querySelector(s).getBoundingClientRect();
    return { count: b('#shiny-count'), odds: b('.sh-odds'), found: b('#shiny-found'), pm: b('.pm'), plus: b('#shiny-plus'), tabs: b('.bottom .tabs') };
  });
  assert.ok(r.odds.bottom <= r.pm.top + 1, `odds line not under −/+ (${r.odds.bottom} vs ${r.pm.top})`);
  assert.ok(r.found.bottom <= r.pm.top + 1, 'Found it! not under −/+');
  assert.ok(r.count.top >= 0, 'count on screen');
  assert.ok(r.plus.bottom <= r.tabs.top + 1, '+ above the tabs');
  await ctx.close();
});
const shinyAt = (game, hunt, extra = {}) => ({ storage: { game, shiny: JSON.stringify({ hunt, found: [] }), ...extra } });
const oddsText = page => page.textContent('#view-shiny .sh-odds');
const moreToggle = async (page, mod) => { await page.click('#shiny-more'); await page.click(`.sheet [data-mod="${mod}"]`); };
test('shiny odds: Masuda and Shiny Charm by generation, kept with the hunt', async browser => {
  let { ctx, page } = await open(browser, shinyAt('white', { g: 'white', i: 592, n: 'Frillish', c: 0 }));
  await page.click('#open-shiny');
  await page.click('#shiny-more');
  assert.strictEqual(await page.locator('.sheet [data-mod="ch"]').count(), 0, 'no Shiny Charm in Black/White');
  await page.click('.sheet [data-mod="m"]');
  assert.match(await oddsText(page), /1\/1365\b/);
  assert.strictEqual(JSON.parse(await page.evaluate(() => localStorage.getItem('shiny'))).hunt.m, true);
  await ctx.close();
  ({ ctx, page } = await open(browser, shinyAt('black-2', { g: 'black-2', i: 592, n: 'Frillish', c: 0 })));
  await page.click('#open-shiny');
  await moreToggle(page, 'ch'); assert.match(await oddsText(page), /1\/2731\b/);
  await moreToggle(page, 'm'); assert.match(await oddsText(page), /1\/1024\b/);
  await ctx.close();
  ({ ctx, page } = await open(browser, shinyAt('x', { g: 'x', i: 25, n: 'Pikachu', c: 0, m: true, ch: true })));
  await page.click('#open-shiny'); assert.match(await oddsText(page), /1\/512\b/);
  await ctx.close();
  ({ ctx, page } = await open(browser, shinyAt('lets-go-pikachu', { g: 'lets-go-pikachu', i: 25, n: 'Pikachu', c: 0 })));
  await page.click('#open-shiny'); await page.click('#shiny-more');
  assert.strictEqual(await page.locator('.sheet [data-mod="m"]').count(), 0, 'no breeding in Let\'s Go');
  await page.click('.sheet [data-mod="ch"]'); assert.match(await oddsText(page), /1\/1365\b/);
  await ctx.close();
  ({ ctx, page } = await open(browser, shinyAt('diamond', { g: 'diamond', i: 25, n: 'Pikachu', c: 0 })));
  await page.click('#open-shiny'); await moreToggle(page, 'm'); assert.match(await oddsText(page), /1\/1638\b/);
  await ctx.close();
});
test('shiny odds: the chance it would have shown by now follows the count', async browser => {
  const { ctx, page } = await open(browser, shinyAt('white', { g: 'white', i: 592, n: 'Frillish', c: 1234 }));
  await page.click('#open-shiny');
  assert.match(await page.textContent('#view-shiny .sh-chance'), /14%/);
  await page.click('#shiny-plus');
  assert.match(await page.textContent('#view-shiny .sh-chance'), /14%/);
  await ctx.close();
});
test('shiny keys: on a wide screen Space and + count, − takes one off, not while typing', async browser => {
  const { ctx, page } = await open(browser, { viewport: { width: 1280, height: 800 }, ...shinyAt('white', { g: 'white', i: 592, n: 'Frillish', c: 0 }) });
  await page.click('#open-shiny'); await page.waitForSelector('#shiny-count');
  await page.keyboard.press('Space'); await page.keyboard.press('Space'); await page.keyboard.press('+'); await page.keyboard.press('-');
  assert.strictEqual(await page.textContent('#shiny-count'), '2');
  await page.click('#shiny-more'); await page.keyboard.press('Space');
  assert.strictEqual(await page.textContent('#shiny-count'), '2', 'not with a sheet open');
  await ctx.close();
});
test('backup code keeps the shiny hunt and the Found list; the team code does not', async browser => {
  const s = { hunt: { g: 'white', i: 592, n: 'Frillish', c: 321, m: true }, found: [{ g: 'white', i: 133, n: 'Eevee', c: 800, d: '2026-12-01' }] };
  let { ctx, page } = await open(browser, { storage: { game: 'white', shiny: JSON.stringify(s) } });
  await page.evaluate(() => { location.hash = 'more'; }); await page.waitForSelector('#code-out');
  const code = await page.inputValue('#code-out');
  await ctx.close();
  ({ ctx, page } = await open(browser, { storage: { game: 'white', shiny: JSON.stringify({ hunt: null, found: [{ g: 'red', i: 1, n: 'Bulbasaur', c: 5, d: '2026-11-01' }] }) } }));
  await page.evaluate(() => { location.hash = 'more'; }); await page.waitForSelector('#code-in');
  await page.fill('#code-in', code); await page.click('#code-load');
  const got = JSON.parse(await page.evaluate(() => localStorage.getItem('shiny')));
  assert.deepStrictEqual([got.hunt.i, got.hunt.c, got.hunt.m], [592, 321, true]);
  assert.deepStrictEqual(got.found.map(f => f.n).sort(), ['Bulbasaur', 'Eevee']);
  await page.fill('#code-in', code); await page.click('#code-load');
  assert.strictEqual(JSON.parse(await page.evaluate(() => localStorage.getItem('shiny'))).found.length, 2, 'no duplicates');
  const team = await page.evaluate(() => makeCode());
  assert.ok(!JSON.parse(atob(team.replace(/^PDX1\./, ''))).s, 'team code carries no shiny data');
  await ctx.close();
});
test('shiny hero: on a wide screen − and + sit under the card, not over it, with the key hint', async browser => {
  const { ctx, page } = await open(browser, { viewport: { width: 1280, height: 800 }, storage: shinySeed({ g: 'white', i: 592, n: 'Frillish', c: 1234 }, 3) });
  await page.click('#open-shiny'); await page.waitForSelector('#shiny-count');
  const [hero, pm] = await page.$$eval('.sh-hero, .pm', es => es.map(e => e.getBoundingClientRect()));
  assert.ok(pm.top >= hero.bottom, `pm ${pm.top} under hero ${hero.bottom}`);
  assert.ok(await page.locator('.sh-keys').isVisible(), 'key hint shown');
  await ctx.close();
});
test('shiny hero: a real iPhone (notch, home bar, Large text) still shows the count and odds above −/+', async browser => {
  const { ctx, page } = await open(browser, { viewport: { width: 430, height: 932 }, storage: { ...shinySeed({ g: 'white', i: 622, n: 'Golett', c: 150 }, 0), zoom: '1.15' } });
  await page.addStyleTag({ content: ':root { --safe-t: 59px !important; --safe-b: 34px !important; }' });
  await page.click('#open-shiny'); await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const b = s => document.querySelector(s).getBoundingClientRect();
    return { odds: b('.sh-chance'), count: b('#shiny-count'), pm: b('.pm'), plus: b('#shiny-plus'), tabs: b('.bottom .tabs') };
  });
  assert.ok(r.odds.bottom <= r.pm.top + 1, `odds ${r.odds.bottom} above −/+ ${r.pm.top}`);
  assert.ok(r.count.top >= 0, 'count on screen');
  assert.ok(r.plus.bottom <= r.tabs.top + 1, '+ above the tabs');
  await ctx.close();
});
test('Dex: a ✦ marks the Pokémon you found shiny in this game', async browser => {
  const s = { hunt: null, found: [{ g: 'white', i: 495, n: 'Snivy', c: 800, d: '2026-12-01' }, { g: 'black', i: 498, n: 'Tepig', c: 5, d: '2026-12-02' }] };
  const { ctx, page } = await open(browser, { storage: { game: 'white', shiny: JSON.stringify(s) } });
  await page.fill('#q', 'snivy'); await page.waitForTimeout(150);
  assert.strictEqual(await page.locator('#list .shy').count(), 1, 'Snivy has the mark');
  await page.fill('#q', 'tepig'); await page.waitForTimeout(150);
  assert.strictEqual(await page.locator('#list .row').count(), 1, 'Tepig listed');
  assert.strictEqual(await page.locator('#list .shy').count(), 0, 'Tepig was found in another game');
  await ctx.close();
});
test('shiny hero: a hunt from another game still shows its card without a picture of this game', async browser => {
  const { ctx, page } = await open(browser, { storage: { game: 'red', shiny: JSON.stringify({ hunt: { g: 'white', i: 25, n: 'Pikachu', c: 3 }, found: [] }) } });
  await page.click('#open-shiny');
  const hero = page.locator('#view-shiny .sh-hero');
  assert.match(await hero.textContent(), /Pikachu/);
  assert.match(await hero.textContent(), /White/);
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('shiny: reset asks first and can be undone; − stops at 0', async browser => {
  const { ctx, page } = await open(browser, { storage: { game: 'white', shiny: JSON.stringify({ hunt: { g: 'white', i: 495, n: 'Snivy', c: 1284 }, found: [] }) } });
  await page.click('#open-shiny');
  await page.click('#shiny-more');
  await page.click('.sheet [data-act="reset"]');
  assert.strictEqual(await page.textContent('#shiny-count'), '1,284', 'not reset before confirming (and grouped)');
  await page.click('.sheet [data-ok]');
  assert.strictEqual(await page.textContent('#shiny-count'), '0');
  await page.click('#shiny-undo');
  assert.strictEqual(await page.textContent('#shiny-count'), '1,284');
  await ctx.close();
  const b = await open(browser, { storage: { game: 'white', shiny: JSON.stringify({ hunt: { g: 'white', i: 495, n: 'Snivy', c: 0 }, found: [] }) } });
  await b.page.click('#open-shiny'); await b.page.click('#shiny-minus');
  assert.strictEqual(await b.page.textContent('#shiny-count'), '0');
  await b.ctx.close();
});
test('shiny: Red has no shinies, but a hunt from White keeps counting there; odds by generation', async browser => {
  const { ctx, page } = await open(browser);
  await pick(page, 'red');
  await page.click('#open-shiny');
  assert.match(await page.textContent('#view-shiny'), /Red has no shiny/);
  await page.evaluate(() => localStorage.setItem('shiny', JSON.stringify({ hunt: { g: 'white', i: 495, n: 'Snivy', c: 5 }, found: [] })));
  await page.evaluate(() => { location.hash = ''; location.hash = 'shiny'; });
  await page.click('#shiny-plus');
  assert.strictEqual(await page.textContent('#shiny-count'), '6');
  assert.deepStrictEqual(await page.evaluate(() => [1, 2, 5, 6, 7, 8].map(shinyOdds)), [0, 8192, 8192, 4096, 4096, 4096]);
  await ctx.close();
});
test('shiny: a broken saved value opens the empty card without errors', async browser => {
  const { ctx, page } = await open(browser, { storage: { game: 'white', shiny: '{not json' } });
  await page.click('#open-shiny');
  assert.ok(await page.locator('#view-shiny .empty-card').count());
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('shiny: changing Pokémon asks once when the count is above 0; the back link returns', async browser => {
  const { ctx, page } = await open(browser, { storage: { game: 'white', shiny: JSON.stringify({ hunt: { g: 'white', i: 495, n: 'Snivy', c: 7 }, found: [] }) } });
  await page.click('#open-shiny');
  await page.click('#shiny-more');
  await page.click('.sheet [data-act="change"]');
  await page.fill('#shiny-q', 'tepig');
  await page.click('#view-shiny [data-hunt="498"]');
  assert.match(await page.textContent('.sheet'), /Tepig/);
  await page.click('.sheet [data-ok]');
  await page.waitForSelector('#shiny-count');
  assert.strictEqual(await page.textContent('#shiny-count'), '0');
  await page.click('#shiny-back');
  await page.waitForSelector('#view-list:not([hidden])');
  await ctx.close();
});

test('shiny: counts are grouped in the app language, in the card, the reset question and the badge', async browser => {
  const st = lang => ({ game: 'white', lang, shiny: JSON.stringify({ hunt: { g: 'white', i: 495, n: 'Snivy', c: 1284 }, found: [{ g: 'white', i: 495, n: 'Snivy', c: 12345, d: '2026-11-02T10:00:00Z' }] }) });
  const a = await open(browser, { lang: 'en', storage: st('en') });
  await a.page.click('#open-shiny');
  assert.strictEqual(await a.page.textContent('#shiny-count'), '1,284');
  assert.strictEqual(await a.page.textContent('#shiny-n'), '1,284');
  assert.match(await a.page.textContent('.found-list'), /after 12,345/);
  await a.page.click('#shiny-more'); await a.page.click('.sheet [data-act="reset"]');
  assert.match(await a.page.textContent('.sheet'), /Snivy is at 1,284\. Reset to 0\?/);
  await a.ctx.close();
  const v = await open(browser, { lang: 'vi', storage: st('vi') });
  await v.page.click('#open-shiny');
  assert.strictEqual(await v.page.textContent('#shiny-count'), '1.284');
  await v.ctx.close();
});
test('shiny: Undo only restores the hunt it was made for', async browser => {
  const { ctx, page } = await open(browser, { storage: { game: 'white', shiny: JSON.stringify({ hunt: { g: 'white', i: 495, n: 'Snivy', c: 1284 }, found: [] }) } });
  await page.click('#open-shiny');
  await page.click('#shiny-more'); await page.click('.sheet [data-act="reset"]'); await page.click('.sheet [data-ok]');
  assert.ok(await page.locator('#shiny-undo').count());
  await page.click('#shiny-more'); await page.click('.sheet [data-act="change"]');
  await page.fill('#shiny-q', 'tepig');
  await page.click('#view-shiny [data-hunt="498"]');
  await page.waitForSelector('#shiny-count');
  assert.strictEqual(await page.locator('#shiny-undo').count(), 0, 'no Undo after the hunt changed');
  assert.strictEqual(await page.textContent('#shiny-count'), '0');
  await ctx.close();
});

test('Look up: Types | Items switch, #items opens Items', async browser => {
  const { ctx, page } = await open(browser);
  await page.click('#tab-types');
  await page.waitForSelector('#type-pick button');
  await page.click('[data-looktab="items"]');
  await page.waitForSelector('#item-list .irow');
  assert.ok(await page.isVisible('#item-list'));
  assert.ok(!(await page.isVisible('#type-pick')));
  await page.reload();
  await page.waitForSelector('#item-list .irow');
  await page.evaluate(() => { location.hash = 'types'; });
  await page.waitForSelector('#type-pick', { state: 'visible' });
  await page.evaluate(() => { location.hash = 'items'; });
  await page.waitForSelector('#item-list .irow');
  await page.click('[data-looktab="types"]');
  await page.waitForSelector('#type-pick', { state: 'visible' });
  assert.ok(!(await page.isVisible('#item-list')));
  await ctx.close();
});
test('Items: search finds a TM by move name, label and number', async browser => {
  const { ctx, page } = await open(browser);
  await page.evaluate(() => { location.hash = 'items'; });
  await page.waitForSelector('#item-list .irow');
  for (const q of ['earthquake', 'tm26', 'tm 26', 'TM026', '26']) {
    await page.fill('#item-q', q);
    assert.strictEqual(await page.locator('#item-list .irow').first().getAttribute('data-item'), 'TM26', q);
  }
  await page.fill('#item-q', 'zzzz');
  assert.match(await page.textContent('#item-list'), /No item matches “zzzz”/);
  await ctx.close();
});
test('Items: kind chips filter, and chips with nothing in this game are hidden', async browser => {
  const { ctx, page } = await open(browser);
  await page.evaluate(() => { location.hash = 'items'; });
  await page.waitForSelector('#item-list .irow');
  await page.waitForSelector('#item-kinds [data-kind="evolution"]');
  await page.click('[data-kind="evolution"]');
  const names = await page.$$eval('#item-list .irow', rs => rs.map(r => r.dataset.item));
  assert.ok(names.includes('Leaf Stone') && !names.includes('TM01'));
  assert.ok(await page.$$eval('#item-list .irow', rs => rs.every(r => r.dataset.kind === 'evolution')));
  await pick(page, 'red'); await page.evaluate(() => { location.hash = 'items'; });
  await page.waitForSelector('#item-list .irow');
  await page.waitForSelector('#item-kinds [data-kind="evolution"]');
  assert.strictEqual(await page.locator('#item-kinds [data-kind="held"]').count(), 0);
  await ctx.close();
});
test('Items: switching game clears the search and redraws the list', async browser => {
  const { ctx, page } = await open(browser);
  await page.evaluate(() => { location.hash = 'items'; });
  await page.waitForSelector('#item-list .irow');
  await page.fill('#item-q', 'surf');
  await pick(page, 'red');
  await page.evaluate(() => { location.hash = 'items'; });
  await page.waitForSelector('#item-list .irow');
  assert.strictEqual(await page.inputValue('#item-q'), '');
  assert.ok(await page.locator('#item-list [data-item="HM03"]').count());
  assert.strictEqual(await page.locator('#item-list [data-item="TM95"]').count(), 0);
  await ctx.close();
});

/* ---- Item card ---- */
const itemsTab = async page => { await page.evaluate(() => { location.hash = 'items'; }); await page.waitForSelector('#item-list .irow'); await page.waitForSelector('#item-kinds [data-kind="evolution"]'); };
const openItem = async (page, name) => { await page.click(`#item-list [data-item="${name}"]`); await page.waitForSelector('#item-list .icard'); return page.locator('#item-list .icard'); };
test('Item card: a TM shows the move and who in the team can learn it', async browser => {
  const { ctx, page } = await withTeam(browser, [530, 495]);
  await itemsTab(page);
  const card = await openItem(page, 'TM26');
  const text = await card.textContent();
  assert.ok(text.includes('Earthquake'), 'move name');
  assert.match(await card.locator('.ty').first().textContent(), /Ground/i);
  assert.strictEqual(await page.locator('#item-list .icard').count(), 1);
  assert.ok(await card.locator('.iteam .mon', { hasText: 'Excadrill' }).count(), 'Excadrill listed');
  assert.match(await card.locator('.iteam').textContent(), /same type/);
  assert.strictEqual(await card.locator('.iteam .mon', { hasText: 'Snivy' }).count(), 0, 'Snivy cannot learn it');
  assert.match(text, /Relic Castle/, 'a place line');
  await page.click('#item-all');
  await page.waitForSelector('.ilearn-all .mon');
  assert.ok(await page.locator('.ilearn-all .mon').count() > 20);
  assert.ok(await page.locator('.ilearn-all .mon', { hasText: 'Excadrill' }).count());
  await page.locator('.ilearn-all .mon').first().click();
  await page.waitForSelector('#view-detail', { state: 'visible' });
  assert.ok(await page.isVisible('#view-detail'));
  await ctx.close();
});
test('Item card: empty team, evolution item, bag item', async browser => {
  const { ctx, page } = await open(browser);
  await itemsTab(page);
  let card = await openItem(page, 'TM26');
  assert.match(await card.textContent(), /Add Pokémon to your team/);
  card = await openItem(page, 'Leaf Stone');
  assert.strictEqual(await page.locator('#item-list .icard').count(), 1, 'one card at a time');
  assert.ok((await card.textContent()).includes('Pansage → Simisage'));
  card = await openItem(page, 'Rare Candy');
  const t = await card.textContent();
  assert.match(t, /one more level/);
  assert.ok(!/Where/.test(t), 'no Where heading');
  await page.click('#item-list [data-item="Rare Candy"]');
  assert.strictEqual(await page.locator('#item-list .icard').count(), 0, 'tapping again closes');
  await ctx.close();
});
test('Item card: HM field use, TR used up, TM reusable by generation', async browser => {
  const { ctx, page } = await open(browser);
  await pick(page, 'firered'); await itemsTab(page);
  let t = await (await openItem(page, 'HM01')).textContent();
  assert.ok(!/Used up|Can be used again/.test(t));
  assert.match(t, /small trees/);
  t = await (await openItem(page, 'TM01')).textContent();
  assert.match(t, /Used up when taught/);
  await pick(page, 'white'); await itemsTab(page);
  t = await (await openItem(page, 'TM26')).textContent();
  assert.match(t, /Can be used again/);
  await pick(page, 'sword'); await itemsTab(page);
  await page.fill('#item-q', 'TR01');
  t = await (await openItem(page, 'TR01')).textContent();
  assert.match(t, /Used up when taught/);
  await ctx.close();
});
test('Item card: language switch redraws the open card', async browser => {
  const { ctx, page } = await open(browser);
  await itemsTab(page);
  await page.fill('#item-q', 'rare candy');
  await openItem(page, 'Rare Candy');
  await page.click('#open-more');
  await page.click('[data-lang="vi"]');
  await page.click('#tab-types');
  await page.waitForSelector('#item-list .icard');
  const t = await page.textContent('#item-list .icard');
  assert.match(t, /lên ngay một level/);
  assert.ok((await page.textContent('#item-list .irow')).includes('Rare Candy'));
  await ctx.close();
});
test('Item card: items file fails → machines still open, retry loads the rest', async browser => {
  const { ctx, page } = await open(browser, { serviceWorkers: 'block' });
  const block = r => r.abort();
  await page.route('**/data/items-white-*.json', block);
  await page.evaluate(() => { location.hash = 'items'; });
  await page.waitForSelector('#item-retry', { timeout: 6000 });
  const card = await openItem(page, 'TM26');
  assert.ok((await card.textContent()).includes('Earthquake'));
  await page.unroute('**/data/items-white-*.json', block);
  await page.click('#item-retry');
  await page.waitForSelector('#item-list [data-item="Rare Candy"]');
  await ctx.close();
});
test('Look up remembers Types or Items for the session', async browser => {
  const { ctx, page } = await open(browser);
  await page.click('#tab-types');
  await page.click('[data-looktab="items"]');
  await page.waitForSelector('#item-list .irow');
  await page.click('#tab-dex');
  await page.waitForSelector('#list .row');
  await page.click('#tab-types');
  await page.waitForSelector('#item-list .irow');
  assert.ok(!(await page.isVisible('#type-pick')));
  await ctx.close();
});
test('Items: Sword TM00 and TR00 can be found by number', async browser => {
  const { ctx, page } = await open(browser);
  await pick(page, 'sword'); await itemsTab(page);
  await page.fill('#item-q', 'tm00');
  assert.deepStrictEqual(await page.$$eval('#item-list .irow', rs => rs.map(r => r.dataset.item)), ['TM00']);
  await page.fill('#item-q', 'tr 000');
  assert.deepStrictEqual(await page.$$eval('#item-list .irow', rs => rs.map(r => r.dataset.item)), ['TR00']);
  await ctx.close();
});

/* ---- Final review fixes ---- */
test('final fix 1: an open item card clears the tab bar', async browser => {
  const { ctx, page } = await open(browser, { serviceWorkers: 'block' });
  await itemsTab(page);
  const names = await page.$$eval('#item-list .irow', rs => rs.map(r => r.dataset.item));
  await page.click(`#item-list [data-item="${names[names.length - 1].replace(/"/g, '\\"')}"]`);
  await page.waitForSelector('#item-list .icard');
  await page.waitForTimeout(700);
  const r = await page.evaluate(() => ({ cardBottom: document.querySelector('#item-list .icard').getBoundingClientRect().bottom, barTop: document.querySelector('.bottom nav, .bottom').getBoundingClientRect().top, sm: parseFloat(getComputedStyle(document.querySelector('#item-list .icard')).scrollMarginBottom) }));
  assert.ok(r.sm >= 110, 'scroll-margin-bottom ' + r.sm);
  assert.ok(r.cardBottom <= r.barTop + 1, `card bottom ${r.cardBottom} vs bar top ${r.barTop}`);
  await ctx.close();
});
test('final fix 2: Enter in the item search dismisses the keyboard', async browser => {
  const { ctx, page } = await open(browser);
  await itemsTab(page);
  await page.focus('#item-q');
  await page.keyboard.press('Enter');
  assert.strictEqual(await page.evaluate(() => document.activeElement.id), '', 'item-q blurred');
  await ctx.close();
});
test('screens: item search has no inner box; an open row drops its repeated sentence', async browser => {
  const { ctx, page } = await open(browser);
  await itemsTab(page);
  const css = await page.evaluate(() => { const s = getComputedStyle(document.getElementById('item-q')); return s.borderTopWidth + ' ' + s.backgroundColor; });
  assert.strictEqual(css, '0px rgba(0, 0, 0, 0)', 'item-q blends into the search bar');
  await page.waitForSelector('#item-list [data-item="Rare Candy"]', { timeout: 8000 });
  await page.click('#item-list [data-item="Rare Candy"]');
  assert.strictEqual(await page.locator('#item-list [data-item="Rare Candy"] .id').isVisible(), false, 'sentence shown once, in the card');
  await ctx.close();
});
test('items polish: TMs before HMs; a kind chip closes the open card; All keeps focus; TM100 on one line', async browser => {
  const { ctx, page } = await withTeam(browser, [530]);
  await itemsTab(page);
  const labels = await page.$$eval('#item-list .irow.mach .in', es => es.map(e => e.textContent));
  assert.strictEqual(labels[0], 'TM01', 'TMs first, got ' + labels.slice(0, 3));
  assert.ok(labels.indexOf('HM01') > labels.indexOf('TM95'), 'HMs after the TMs');
  await openItem(page, 'TM26');
  await page.focus('#item-all'); await page.keyboard.press('Enter');
  assert.strictEqual(await page.evaluate(() => document.activeElement && document.activeElement.id), 'item-all', 'focus stays on All');
  await page.click('#item-kinds [data-kind="evolution"]');
  await page.click('#item-kinds [data-kind="all"]');
  assert.strictEqual(await page.locator('#item-list .icard').count(), 0, 'card closed by the kind chip');
  await pick(page, 'x');
  await page.evaluate(() => { location.hash = 'items'; }); await page.waitForSelector('#item-list [data-item="TM100"]');
  const h = await page.$eval('#item-list [data-item="TM100"] .in', e => e.getBoundingClientRect().height);
  assert.ok(h < 26, 'TM100 on one line, height ' + h);
  await ctx.close();
});
test('items polish: the same-type note is readable on the Light look', async browser => {
  const { ctx, page } = await open(browser, { storage: { game: 'white', look: 'light', 'party:white': '[530]' } });
  await itemsTab(page);
  await openItem(page, 'TM26');
  const c = await page.$eval('.istab', e => getComputedStyle(e).color);
  const [r, g, b] = c.match(/\d+/g).map(Number);
  const L = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
  const lum = .2126 * L(r) + .7152 * L(g) + .0722 * L(b);
  assert.ok((1.05) / (lum + .05) >= 4.5, 'contrast on white ' + ((1.05) / (lum + .05)).toFixed(2));
  await ctx.close();
});
test('final fix 3: a slow items file still fills the list without Retry', async browser => {
  const { ctx, page } = await open(browser, { serviceWorkers: 'block' });
  await page.route('**/data/items-white-*.json', async r => { await new Promise(x => setTimeout(x, 4500)); r.continue(); });
  await page.evaluate(() => { location.hash = 'items'; });
  await page.waitForSelector('#item-retry', { timeout: 6000 });
  await page.waitForSelector('#item-list [data-item="Rare Candy"]', { timeout: 8000 });
  assert.strictEqual(await page.locator('#item-retry').count(), 0, 'retry line gone');
  await ctx.close();
});
test('final fix 4: King’s Rock and Up-Grade cards show their evolution condition', async browser => {
  const { ctx, page } = await open(browser);
  await itemsTab(page);
  let card = await openItem(page, "King's Rock");
  let t = await card.textContent();
  assert.match(t, /Poliwhirl → Politoed: Trade · holding/, t);
  assert.match(t, /Slowpoke → Slowking: Trade · holding/, t);
  await page.click('#item-list .irow[data-item="King\'s Rock"]');
  card = await openItem(page, 'Up-Grade');
  t = await card.textContent();
  assert.match(t, /Porygon → Porygon2: Trade · holding/, t);
  await ctx.close();
});
test('final fix 5: a Pokémon page opened from an item card highlights Look up', async browser => {
  const { ctx, page } = await withTeam(browser, [530, 495]);
  await itemsTab(page);
  const card = await openItem(page, 'TM26');
  await card.locator('.iteam .mon', { hasText: 'Excadrill' }).click();
  await page.waitForSelector('#back');
  assert.strictEqual(await page.getAttribute('#tab-types', 'aria-selected'), 'true');
  await ctx.close();
});

/* QR backup: the link in the QR opens the app on another phone with the code ready to restore. The caught list
   travels as a bit set so a long list still fits a QR a camera can read. */
test('backup QR: a link that opens the app on another phone with the backup ready to restore', async browser => {
  const caughtIds = Array.from({ length: 300 }, (_, k) => 495 + (k % 155)).filter((v, k, a) => a.indexOf(v) === k);
  const s = { hunt: { g: 'white', i: 592, n: 'Frillish', c: 42 }, found: [{ g: 'white', i: 495, n: 'Snivy', c: 900, d: '2026-12-01' }] };
  let { ctx, page } = await open(browser, { storage: { game: 'white', 'party:white': JSON.stringify([495, 498, 501]), 'caught:white': JSON.stringify(caughtIds), shiny: JSON.stringify(s) } });
  await page.evaluate(() => { location.hash = 'more'; }); await page.waitForSelector('#code-qr');
  await page.click('#code-qr');
  await page.waitForSelector('.sheet .qr svg');
  const link = await page.getAttribute('.sheet .qr', 'data-link');
  assert.ok(link.startsWith(URL + '#import=PDX1.'), link.slice(0, 60));
  assert.ok(link.length < 900, 'short enough for a readable QR: ' + link.length);
  const n = await page.$eval('.sheet .qr svg', svg => svg.viewBox.baseVal.width);
  assert.ok(n >= 21 && n < 120, 'a real QR grid, got ' + n);
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
  /* a phone that never opened the app: the code's game opens and Options shows the code, ready to restore */
  ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => { if (!localStorage.getItem('lang')) localStorage.setItem('lang', 'en'); });
  page = await ctx.newPage(); page.errors = []; page.on('pageerror', e => page.errors.push(e.message));
  await page.goto(link);
  await page.waitForSelector('#code-in');
  assert.strictEqual(await page.evaluate(() => location.hash), '#more', 'the long code leaves the address bar');
  assert.strictEqual(await page.inputValue('#code-in'), decodeURIComponent(link.split('#import=')[1]));
  assert.ok(/Restore/.test(await page.textContent('#opt-msg')), 'says what to do');
  await page.click('#code-load');
  const got = await page.evaluate(() => ({ t: JSON.parse(localStorage.getItem('party:white')), c: JSON.parse(localStorage.getItem('caught:white')), s: JSON.parse(localStorage.getItem('shiny')) }));
  assert.deepStrictEqual(got.t, [495, 498, 501]);
  assert.deepStrictEqual(got.c.sort((a, b) => a - b), caughtIds.slice().sort((a, b) => a - b));
  assert.deepStrictEqual([got.s.hunt.c, got.s.found[0].n], [42, 'Snivy']);
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('backup QR: a broken link says the code cannot be read and keeps the app working', async browser => {
  const { ctx, page } = await open(browser);
  await page.goto(URL + '#import=PDX1.notacode');
  await page.waitForSelector('#code-in');
  await page.click('#code-load');
  assert.ok(/cannot|can't|not/i.test(await page.textContent('#opt-msg')));
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});

/* Types on the Pokémon page: an ability that changes a matchup gets its own row, with the new multiplier */
const abRows = async (page, id) => {
  await page.evaluate(i => { location.hash = 'p' + i; }, id);
  await page.waitForSelector(`#view-detail[data-mon="${id}"] #s-types, #s-types`);
  return page.$$eval('#s-types .trow[data-k="ab"]', rs => rs.map(r => r.textContent.replace(/\s+/g, ' ').trim()));
};
test('types: Levitate shows Ground ×0, Wonder Guard says only super-effective moves hit', async browser => {
  const { ctx, page } = await open(browser);
  const gengar = await abRows(page, 94);
  assert.ok(gengar.some(r => /Levitate/.test(r) && /Ground\s*×0/.test(r)), JSON.stringify(gengar));
  const shed = await abRows(page, 292);
  assert.ok(shed.some(r => /Wonder Guard/.test(r) && /super-effective/.test(r)), JSON.stringify(shed));
  assert.deepStrictEqual(await abRows(page, 495), [], 'Snivy: no ability changes a matchup');
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('types: ability rows follow the game (Lightning Rod blocks Electric from Gen V; none before Gen III)', async browser => {
  const { ctx, page } = await open(browser);
  assert.ok((await abRows(page, 309)).some(r => /Lightning Rod/.test(r) && /Electric\s*×0/.test(r)), 'White Electrike');
  await pick(page, 'emerald');
  assert.deepStrictEqual(await abRows(page, 309), [], 'Emerald: Lightning Rod only draws moves');
  assert.ok((await abRows(page, 94)).some(r => /Levitate/.test(r)), 'Emerald Gengar still has Levitate');
  await pick(page, 'red');
  assert.deepStrictEqual(await abRows(page, 94), [], 'Red has no abilities');
  await ctx.close();
});

/* Team details (Mockup B, chosen by the owner 2026-12-09): tap a team member to set its moves, ability, nature and item */
const openSet = async (page, id) => {
  await page.evaluate(() => { location.hash = 'team'; });
  await page.click(`#view-team [data-set="${id}"]`);
  await page.waitForSelector('.panel');
};
const addMove = async (page, name) => {
  await page.click('.panel [data-addmove]');
  await page.fill('#set-mq', name);
  await page.click(`#set-ml [data-pickmove]:has-text("${name}")`);
  await page.waitForSelector('.panel [data-addmove], .panel .smv');
};
test('team details: tap a member, choose moves, ability, nature and item; the row shows the moves', async browser => {
  const { ctx, page } = await withTeam(browser, [530, 495]);
  await openSet(page, 530);
  assert.ok(/Excadrill/.test(await page.textContent('.panel .p-name')));
  await addMove(page, 'Earthquake');
  await addMove(page, 'Rock Slide');
  assert.deepStrictEqual(await page.$$eval('.panel .smv .mn', e => e.map(x => x.textContent)), ['Earthquake', 'Rock Slide']);
  await page.click('.panel [data-abil]:has-text("Mold Breaker")');
  assert.strictEqual(await page.getAttribute('.panel [data-abil]:has-text("Mold Breaker")', 'aria-pressed'), 'true');
  await page.click('.panel [data-up="0"]');    // Attack
  await page.click('.panel [data-down="3"]');  // Sp. Atk
  assert.ok(/Adamant/.test(await page.textContent('.panel .nat-name')));
  await page.selectOption('#set-item', 'Soft Sand');
  await page.click('.panel [data-done]');
  assert.strictEqual(await page.locator('.panel').count(), 0);
  assert.ok(/Earthquake · Rock Slide/.test(await page.textContent('#view-team [data-set="530"]')));
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('set:white'))['530']);
  assert.deepStrictEqual([saved.m.length, saved.n, saved.h], [2, 3, 'Soft Sand']);
  /* it stays after a reload, and the panel shows it again */
  await page.reload(); await page.waitForSelector('#view-team .set-row');
  await openSet(page, 530);
  assert.deepStrictEqual(await page.$$eval('.panel .smv .mn', e => e.map(x => x.textContent)), ['Earthquake', 'Rock Slide']);
  assert.strictEqual(await page.inputValue('#set-item'), 'Soft Sand');
  await page.click('.panel [data-dropmove="0"]');
  assert.deepStrictEqual(await page.$$eval('.panel .smv .mn', e => e.map(x => x.textContent)), ['Rock Slide']);
  /* the panel can open the Pokémon page */
  await page.click('.panel [data-id="530"]');
  await page.waitForSelector('#view-detail:not([hidden]) #s-types');
  assert.strictEqual(await page.locator('.panel').count(), 0);
  assert.deepStrictEqual(page.errors, []);
  await ctx.close();
});
test('team details: the move list has only moves it learns in this game, and stops at 4', async browser => {
  const { ctx, page } = await withTeam(browser, [530]);
  await openSet(page, 530);
  await page.click('.panel [data-addmove]');
  const names = await page.$$eval('#set-ml [data-pickmove] .mn', e => e.map(x => x.textContent));
  assert.ok(names.includes('Earthquake') && names.includes('Metal Claw'), 'level-up and TM moves');
  assert.ok(!names.includes('Thunderbolt') && !names.includes('Surf'), 'nothing it cannot learn');
  await page.click('.panel [data-back]');
  for (const n of ['Earthquake', 'Rock Slide', 'X-Scissor', 'Swords Dance']) await addMove(page, n);
  assert.strictEqual(await page.locator('.panel [data-addmove]').count(), 0, 'no fifth move');
  await ctx.close();
});
test('team details: Gen I has moves only; Gen II adds the held item', async browser => {
  const { ctx, page } = await open(browser);
  await pick(page, 'red');
  await page.evaluate(() => localStorage.setItem('party:red', '[6]'));
  await page.reload(); await page.waitForSelector('#list .row');
  await openSet(page, 6);
  assert.strictEqual(await page.locator('.panel [data-addmove]').count(), 1);
  assert.strictEqual(await page.locator('.panel [data-abil], .panel [data-up], #set-item').count(), 0);
  await page.click('.panel [data-done]');
  await pick(page, 'crystal');
  await page.evaluate(() => localStorage.setItem('party:crystal', '[6]'));
  await page.reload(); await page.waitForSelector('#list .row');
  await openSet(page, 6);
  assert.strictEqual(await page.locator('#set-item').count(), 1);
  assert.strictEqual(await page.locator('.panel [data-abil], .panel [data-up]').count(), 0);
  await ctx.close();
});
test('team details: chosen moves decide who hits what, and they travel in the backup code', async browser => {
  let { ctx, page } = await withTeam(browser, [530]);
  await page.evaluate(() => { location.hash = 'team'; });
  await page.waitForSelector('#view-team .cover');
  const whoFor = type => page.$$eval('#view-team .cover .ty', (bs, ty) => { const b = bs.find(x => x.textContent.trim().toLowerCase() === ty.toLowerCase()); return b ? b.nextElementSibling.textContent : ''; }, type);
  assert.ok(/Excadrill/.test(await whoFor('ELECTRIC')), 'own Ground type hits Electric');
  await openSet(page, 530); await addMove(page, 'Rock Slide'); await page.click('.panel [data-done]');
  assert.ok(/Excadrill/.test(await whoFor('FLYING')), 'Rock Slide hits Flying');
  assert.ok(!/Excadrill/.test(await whoFor('ELECTRIC')), 'counted by its moves now');
  await page.evaluate(() => { location.hash = 'more'; }); await page.waitForSelector('#code-out');
  const code = await page.inputValue('#code-out');
  await ctx.close();
  ({ ctx, page } = await open(browser));
  await page.evaluate(() => { location.hash = 'more'; }); await page.waitForSelector('#code-in');
  await page.fill('#code-in', code); await page.click('#code-load');
  const got = await page.evaluate(() => JSON.parse(localStorage.getItem('set:white')));
  assert.strictEqual(got['530'].m.length, 1);
  await ctx.close();
});

/* reported on an iPhone 2026-12-09: swiping the move list moved the page behind it, and after a search the keyboard
   stayed up over the panel */
test('team details: the move list scrolls inside the panel, not the page behind; picking a move lets go of the keyboard', async browser => {
  const { ctx, page } = await withTeam(browser, [612, 530, 495, 498, 501, 523]);
  await openSet(page, 612);
  await page.click('.panel [data-addmove]');
  const body = await page.$eval('.panel .p-body', b => ({ sh: b.scrollHeight, ch: b.clientHeight, oy: getComputedStyle(b).overflowY }));
  assert.ok(body.sh > body.ch, `the list is taller than the panel (${body.sh} > ${body.ch})`);
  const before = await page.evaluate(() => window.scrollY);
  await page.hover('#set-ml li:nth-child(3)');
  await page.mouse.wheel(0, 600);
  await page.waitForFunction(() => document.querySelector('.panel .p-body').scrollTop > 0);
  assert.strictEqual(await page.evaluate(() => window.scrollY), before, 'the page behind stays put');
  assert.strictEqual(await page.evaluate(() => getComputedStyle(document.documentElement).overflow), 'hidden', 'page locked while the panel is open');
  await page.click('#set-mq'); await page.fill('#set-mq', 'Swords');
  await page.click('#set-ml [data-pickmove]:has-text("Swords Dance")');
  assert.ok(!/INPUT|TEXTAREA/.test(await page.evaluate(() => document.activeElement && document.activeElement.tagName)), 'nothing keeps the keyboard up');
  const r = await page.$eval('.panel', p => { const b = p.getBoundingClientRect(); return { top: b.top, bottom: b.bottom }; });
  assert.ok(r.top >= 0 && r.bottom <= 844, 'the panel stays on screen');
  await page.click('.panel [data-done]');
  assert.notStrictEqual(await page.evaluate(() => getComputedStyle(document.documentElement).overflow), 'hidden', 'unlocked again');
  await ctx.close();
});
test('panel follows the visible area when the on-screen keyboard shrinks it', async browser => {
  const { ctx, page } = await withTeam(browser, [612]);
  await openSet(page, 612);
  await page.click('.panel [data-addmove]');
  await page.setViewportSize({ width: 390, height: 450 });   // what is left above an iPhone keyboard
  await page.waitForFunction(() => document.querySelector('.panel').getBoundingClientRect().bottom <= visualViewport.height + 1);
  const r = await page.$eval('#set-mq', e => e.getBoundingClientRect().top);
  assert.ok(r >= 0 && r < 450, 'the search box is in view: ' + r);
  await ctx.close();
});

/* reported on an iPhone with Large text 2026-12-09: "Seismitoa / d" broke inside the name; the team rows had too much text */
const nameLines = (page, sel) => page.$$eval(sel, els => els.map(e => {
  const r = e.getBoundingClientRect(), row = e.closest('.row'), ev = row.querySelector('.ev');
  const v = ev && ev.getBoundingClientRect(), hit = v && v.width && r.right > v.left + 1 && v.right > r.left + 1 && r.bottom > v.top + 1 && v.bottom > r.top + 1;
  return { n: e.textContent, lines: e.getClientRects().length, over: hit || r.right > row.getBoundingClientRect().right };
}));
test('names never break inside a word, even at the largest text size', async browser => {
  const { ctx, page } = await open(browser, { storage: { game: 'white', zoom: '1.3', 'party:white': '[537,500,610,604,612,553]', 'caught:white': '[537,500,610,604,612,553]' } });
  await page.waitForSelector('#list .row');
  for (const r of await nameLines(page, '#list .row .nmt')) assert.ok(r.lines === 1 && !r.over, JSON.stringify(r));
  await page.evaluate(() => { location.hash = 'team'; }); await page.waitForSelector('#view-team .set-row');
  for (const r of await nameLines(page, '#view-team .row .nmt')) assert.ok(r.lines === 1 && !r.over, JSON.stringify(r));
  await ctx.close();
});
test('places list: at the largest text size the place name and its count never overlap', async browser => {
  const { ctx, page } = await open(browser, { storage: { game: 'white', zoom: '1.3' } });
  await page.evaluate(() => { location.hash = 'places'; }); await page.waitForSelector('#view-places .prow');
  const bad = await page.$$eval('#view-places .prow', rs => rs.map(r => { const [a, b] = [...r.children].map(s => { const g = document.createRange(); g.selectNodeContents(s); return [...g.getClientRects()].reduce((m, x) => ({ left: Math.min(m.left, x.left), right: Math.max(m.right, x.right) }), { left: 1e9, right: -1e9 }); }); return { n: r.firstElementChild.textContent, gap: b.left - a.right }; }).filter(x => x.gap < 0));
  assert.deepStrictEqual(bad.slice(0, 3), []);
  await ctx.close();
});
test('places list: each place shows caught/total, nothing wordier', async browser => {
  const { ctx, page } = await open(browser, { storage: { game: 'white', 'caught:white': '[495]' } });
  await page.evaluate(() => { location.hash = 'places'; }); await page.waitForSelector('#view-places .prow');
  const counts = await page.$$eval('#view-places .prow span:last-child', s => s.map(x => x.textContent));
  assert.ok(counts.every(c => /^(✔ )?\d+\/\d+$/.test(c)), counts.slice(0, 5).join(' | '));
  assert.ok(counts.some(c => /^[1-9]\d*\/\d+$/.test(c)), 'a place with Snivy caught shows its count');
  await ctx.close();
});
test('team rows stay short: no per-row hint or move count until moves are chosen', async browser => {
  const { ctx, page } = await withTeam(browser, [537, 530]);
  await page.evaluate(() => { location.hash = 'team'; }); await page.waitForSelector('#view-team .set-row');
  const txt = await page.textContent('#view-team [data-set="537"]');
  assert.ok(!/Tap|0\/4|moves/i.test(txt), txt);
  assert.strictEqual(await page.locator('#view-team .set-hint').count(), 1, 'one short hint while nothing is set');
  await openSet(page, 530); await addMove(page, 'Earthquake'); await page.click('.panel [data-done]');
  assert.strictEqual(await page.locator('#view-team .set-hint').count(), 0, 'no hint once the player knows');
  await ctx.close();
});

(async () => {
  const server = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', ROOT], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const browser = await chromium.launch();
  let failed = 0;
  for (const [name, fn] of tests) {
    if (process.env.ONLY && !new RegExp(process.env.ONLY).test(name)) continue;   // ONLY=<regex> runs the tests whose name matches
    TEST_LANG = /^(Ask|review|vi:|tidy|photo|paste|final review)/.test(name) ? 'vi' : 'en';
    try {
      await Promise.race([fn(browser), new Promise((_, no) => setTimeout(() => no(new Error('timed out after 30s')), 30000))]);
      console.log('PASS  ' + name);
    } catch (e) { failed++; console.log('FAIL  ' + name + '\n      ' + String(e.message).split('\n').slice(0, 12).join('\n      ')); }
  }
  await browser.close();
  server.kill();
  console.log(`\n${tests.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
