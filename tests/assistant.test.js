/* Checks for the assistant's data and advice, without a browser. Run: python3 src/build.py && node tests/assistant.test.js
   Reads the built game files in data/. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const cache = {};
/* the built data file of one game: data/<key>-<hash>.json (exactly that key, so 'white' never picks 'white-2') */
function load(key) {
  if (cache[key]) return cache[key];
  const file = fs.readdirSync(DATA_DIR).find(f => new RegExp('^' + key + '-[0-9a-f]{10}\\.json$').test(f));
  if (!file) throw new Error('no built data for ' + key);
  return (cache[key] = JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8')));
}
/* the cross-game table: data/where-<hash>.json */
function loadWhere() {
  if (cache.where) return cache.where;
  const file = fs.readdirSync(DATA_DIR).find(f => /^where-[0-9a-f]{10}\.json$/.test(f));
  if (!file) throw new Error('no built where table');
  return (cache.where = JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8')));
}
/* one game's item places: data/items-<key>-<hash>.json */
function loadItems(key) {
  if (cache['items:' + key]) return cache['items:' + key];
  const file = fs.readdirSync(DATA_DIR).find(f => new RegExp('^items-' + key + '-[0-9a-f]{10}\\.json$').test(f));
  if (!file) throw new Error('no built item places for ' + key);
  return (cache['items:' + key] = JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8')));
}
/* index of a move in a game's move list, by its English name */
function mv(data, name) {
  const i = data.moves.findIndex(m => m[0] === name);
  if (i < 0) throw new Error(`${name} is not in ${data.name}`);
  return i;
}

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test('where table: species per game, easiest normal encounter, no event-only rows', () => {
  const T = loadWhere(), G = T.games;
  assert.strictEqual(Object.keys(G).length, 32);
  assert.ok(G.white.ids.includes(25) && !G.white.w[25], 'Pikachu exists in White but has no encounter there');
  const hg = G.heartgold.w[25];
  assert.deepStrictEqual([G.heartgold.locs[hg[0]], G.heartgold.meths[hg[1]], hg[2]], ['Viridian Forest', 'Tall grass / cave', 4]);
  assert.ok(!G.emerald.w[151], 'Mew at Faraway Island needs an event ticket');
  assert.ok(!G.ruby.w[385] && G.ruby.locs[G.ruby.w[25][0]] === 'Safari Zone', 'bonus-disc gifts are not routes; the wild row is');
  assert.ok(!G.firered.ids.includes(448) && G['lets-go-pikachu'].ids.length < 160);
  assert.ok(T.regional.includes(52) && T.regional.includes(77) && !T.regional.includes(25));   // Meowth, Ponyta
});
test('move effects: setup, stat drops, ailments, healing, False Swipe', () => {
  const W = load('white');
  const fx = n => W.moves[mv(W, n)][6] || {};
  assert.deepStrictEqual(fx('Dragon Dance'), { s: [[1, 1], [5, 1]], u: 1 });   // Attack, Speed
  assert.deepStrictEqual(fx('Scary Face').s, [[5, -2]]);
  assert.ok(!fx('Scary Face').u);
  assert.strictEqual(fx('Thunder Wave').a, 1);
  assert.strictEqual(fx('Recover').h, 50);
  assert.strictEqual(fx('False Swipe').k, 1);
  assert.strictEqual(W.moves[mv(W, 'Tackle')][6], undefined);
});
test('Gen I stat indexes use the single Special stat', () => {
  const R = load('red');
  assert.deepStrictEqual(R.moves[mv(R, 'Amnesia')][6], { s: [[3, 2]], u: 1 });   // HP, Attack, Defense, Special, Speed
});

test('held items follow the generation', () => {
  const names = k => load(k).items.map(i => i[0]);
  assert.deepStrictEqual(load('red').items, []);
  assert.ok(names('gold').includes('Leftovers'));
  assert.ok(!names('firered').includes('Eviolite'));
  assert.ok(names('white').includes('Eviolite') && names('white').includes('Dragon Fang'));
  assert.ok(!names('white').includes('Pixie Plate') && !names('white').some(n => /Fairy/.test(n)));
  const W = load('white'), fang = W.items.find(i => i[0] === 'Dragon Fang');
  assert.strictEqual(W.types[fang[2]], 'Dragon');
  assert.ok(names('x').includes('Pixie Plate'));
});

let Advise = null;
let En, Say;
try { En = require('../src/assistant/en.js'); Say = require('../src/assistant/say.js'); } catch (e) { En = Say = new Proxy({}, { get: () => { throw new Error('src/assistant/en.js or say.js missing'); } }); }
test('en: English answer words match the Vietnamese helpers', () => {
  assert.strictEqual(En.types(['Ice']), 'Ice type');
  assert.strictEqual(En.types(['Ice', 'Dragon']), 'Ice and Dragon types');
  assert.strictEqual(En.attack(147), 'hits very hard');
  assert.strictEqual(En.attack(115), 'hits hard');
  assert.strictEqual(En.attack(95), 'hits fairly hard');
  assert.strictEqual(En.attack(70), 'hits weakly');
  assert.strictEqual(En.speed(97), 'is fairly fast');
  assert.strictEqual(En.speed(40), 'is slow');
  assert.strictEqual(En.say('good', 'Iris'), '👍 Strong against: Iris');
  assert.strictEqual(En.say('care', 'x'), '⚠️ Watch out: x');
  assert.strictEqual(En.say('where', 'x'), '📍 Catch at: x');
  assert.strictEqual(En.say('tip', 'x'), '💡 Tip: x');
  assert.strictEqual(En.list(['A', 'B', 'C']), 'A, B and C');
  assert.strictEqual(En.method('Use Dusk Stone'), 'Use Dusk Stone');
  for (const k of Object.keys(Vi)) assert.ok(k in En, 'En has ' + k);
});
test('say: one sentence table, two languages, same placeholders', () => {
  const holes = x => (String(x).match(/\{\w+\}/g) || []).sort().join();
  for (const [k, [en, vi]] of Object.entries(Say.TABLE)) { assert.ok(en && vi, k); assert.strictEqual(holes(en), holes(vi), k); }
  Say.lang = 'en'; assert.strictEqual(Say.words(), En); assert.strictEqual(Say.s('decision.hold', { item: 'Leftovers' }), 'Hold Leftovers');
  Say.lang = 'vi'; assert.strictEqual(Say.words(), Vi); assert.strictEqual(Say.s('decision.hold', { item: 'Leftovers' }), 'Cầm Leftovers');
  assert.throws(() => Say.s('no.such.key'));
});
let I18n;
try { I18n = require('../src/i18n.js'); } catch (e) { I18n = new Proxy({}, { get: () => { throw new Error('src/i18n.js missing'); } }); }
test('lang: first language from the phone, then the stored choice; both word lists have the same keys', () => {
  assert.strictEqual(I18n.init({}, 'vi-VN').lang, 'vi');
  assert.strictEqual(I18n.init({}, 'en-US').lang, 'en');
  assert.strictEqual(I18n.init({ lang: 'en' }, 'vi-VN').lang, 'en');
  assert.strictEqual(I18n.init({ lang: 'xx' }, 'fr').lang, 'en');
  const holes = k => (String(k).match(/\{\w+\}/g) || []).sort().join();
  for (const [a, b] of [[I18n.EN, I18n.VI], [I18n.VI, I18n.EN]])
    for (const k of Object.keys(a)) { assert.ok(k in b, k + ' in both'); assert.strictEqual(holes(a[k]), holes(b[k]), k + ' placeholders'); }
  I18n.init({ lang: 'vi' }, 'en');
  assert.strictEqual(I18n.t('tab.places'), 'Nơi bắt');
  I18n.init({ lang: 'en' }, 'en');
  assert.strictEqual(I18n.t('tab.places'), 'Where');
});
let Vi;
try { Vi = require('../src/assistant/vi.js'); } catch (e) { Vi = new Proxy({}, { get: () => { throw new Error('src/assistant/vi.js missing'); } }); }
test('vi: Vietnamese type names, stat words and evolution methods', () => {
  assert.strictEqual(Vi.types(['Ice', 'Dragon']), 'hệ Băng và Rồng');
  assert.strictEqual(Vi.types(['Ground']), 'hệ Đất');
  assert.strictEqual(Vi.attack(147), 'đánh cực mạnh');
  assert.strictEqual(Vi.attack(95), 'đánh khá mạnh');
  assert.strictEqual(Vi.speed(97), 'khá nhanh');
  assert.strictEqual(Vi.speed(40), 'chậm');
  assert.strictEqual(Vi.method('Use Dusk Stone'), 'dùng Dusk Stone');
  assert.strictEqual(Vi.method('Level up · high friendship (220+), at night'), 'lên level · khi rất thân, ban đêm');
  assert.strictEqual(Vi.method('Trade · holding Metal Coat'), 'trao đổi · cầm Metal Coat');
  assert.strictEqual(Vi.say('good', 'Iris'), '👍 Mạnh khi gặp: Iris');
});
try { Advise = require('../src/assistant/advise.js'); } catch (e) { Advise = new Proxy({}, { get: () => { throw new Error('src/assistant/advise.js missing'); } }); }
const axew = W => W.mons.find(m => m.n === 'Axew');
test('photo A: learn Dragon Dance, forget Scary Face', () => {
  const W = load('white'), ids = ['Scary Face', 'Slash', 'False Swipe', 'Dragon Claw', 'Dragon Dance'].map(n => mv(W, n));
  const a = Advise.moves(W, { mon: axew(W), moves: ids.slice(0, 4), newMove: ids[4] });
  assert.strictEqual(a.learn, true);
  assert.strictEqual(W.moves[a.forget][0], 'Scary Face');
  assert.strictEqual(W.moves[a.keep][0], 'Dragon Claw');
  assert.strictEqual(a.decision, 'Học Dragon Dance · bỏ Scary Face');
  assert.ok(a.reasons.length >= 2 && a.reasons.length <= 4);
  assert.ok(a.reasons.some(r => /Tấn công và Tốc độ/.test(r)), JSON.stringify(a.reasons));
});
test('photo B: do not learn Taunt', () => {
  const W = load('white'), ids = ['Dragon Dance', 'Slash', 'False Swipe', 'Dragon Claw', 'Taunt'].map(n => mv(W, n));
  const a = Advise.moves(W, { mon: axew(W), moves: ids.slice(0, 4), newMove: ids[4] });
  assert.strictEqual(a.learn, false);
  assert.strictEqual(a.forget, -1);
  assert.strictEqual(a.decision, 'Giữ nguyên chiêu · bỏ qua Taunt');
});
test('a move list alone names the weakest move and what comes later', () => {
  const W = load('white'), ids = ['Scary Face', 'Slash', 'False Swipe', 'Dragon Claw'].map(n => mv(W, n));
  const a = Advise.moves(W, { mon: axew(W), moves: ids });
  assert.strictEqual(a.learn, null);
  assert.strictEqual(W.moves[a.forget][0], 'Scary Face');
  assert.strictEqual(a.decision, 'Chiêu yếu nhất: Scary Face');
  assert.ok(a.later[0].startsWith('Dragon Dance (Lv'));
});
test('before Gen IV a Fire move is special: a physical attacker gains little from it', () => {
  const R = load('red'), mon = R.mons.find(m => m.n === 'Machoke');
  const ids = ['Karate Chop', 'Low Kick', 'Leer', 'Focus Energy'].map(n => mv(R, n));
  const a = Advise.moves(R, { mon, moves: ids, newMove: mv(R, 'Fire Punch') });
  assert.ok(a.reasons.some(r => /Fire Punch/.test(r) && /đặc biệt/.test(r)));
});
test('a move that hits the next boss super-effectively is called out', () => {
  const W = load('white'), mon = W.mons.find(m => m.n === 'Drilbur');
  const elesa = W.bosses.findIndex(b => b[1] === 'Elesa');
  const ids = ['Scratch', 'Fury Swipes', 'Rapid Spin', 'Hone Claws'].map(n => mv(W, n));
  const plain = Advise.moves(W, { mon, moves: ids, newMove: mv(W, 'Dig') });
  const vs = Advise.moves(W, { mon, moves: ids, newMove: mv(W, 'Dig'), boss: elesa });
  assert.ok(vs.reasons.join(' ').includes('Elesa'));
  assert.ok(!plain.reasons.join(' ').includes('Elesa'));
  assert.ok(vs.reasons.length <= 4);
});

let Read = null;
try { Read = require('../src/assistant/read.js'); } catch (e) { Read = new Proxy({}, { get: () => { throw new Error('src/assistant/read.js missing'); } }); }
/* text PaddleOCR read from the owner's two photos (White, Axew), 2026-12-02 */
const A = ['Should a move be deleted and', 'replaced with Dragon Dance?', 'Scary Face Slash', 'UPP10/10 NORMALPP19/20', 'False Swipe Dragon Cla', 'MALPP40/40 DRAGONPP9/15', 'Dragon Dance'];
const B = ['Dragon Dance Slash', 'PP19/20 SRL PP20/20', 'False Swipe Dragon Claw', 'PP40/40 DRAGON PP14/15', 'Taunt'];
const names = (W, ids) => ids.map(i => W.moves[i][0]);
test('photo A: four moves and the new one, no false Withdraw or Rain Dance', () => {
  const W = load('white'), r = Read.moveScreen(W, A);
  assert.strictEqual(r.kind, 'replace');
  assert.deepStrictEqual(names(W, r.moves), ['Scary Face', 'Slash', 'False Swipe', 'Dragon Claw']);
  assert.strictEqual(W.moves[r.newMove][0], 'Dragon Dance');
});
test('photo B: the fifth box is the new move', () => {
  const W = load('white'), r = Read.moveScreen(W, B);
  assert.strictEqual(r.kind, 'replace');
  assert.deepStrictEqual(names(W, r.moves), ['Dragon Dance', 'Slash', 'False Swipe', 'Dragon Claw']);
  assert.strictEqual(W.moves[r.newMove][0], 'Taunt');
});
test('a move list of four', () => {
  const W = load('white'), r = Read.moveScreen(W, B.slice(0, 4));
  assert.strictEqual(r.kind, 'list');
  assert.strictEqual(r.newMove, -1);
  assert.strictEqual(r.moves.length, 4);
});
test('nothing readable', () => {
  assert.deepStrictEqual(Read.moveScreen(load('white'), ['PP 10/10', 'qwzx']), { moves: [], newMove: -1, kind: 'none', foreign: [] });
  assert.strictEqual(Read.looksLikeMoveScreen(['qwzx']), false);
  assert.strictEqual(Read.looksLikeMoveScreen(B), true);
});
const FR = ['KNOWN MOVES', 'MENU', 'PICK', 'RANGSUN', 'FIRE', 'FLYING', 'FIRE FLAMETHROWER', 'PP 4/15', 'POWER', '60', 'FLYING WING ATTACK', 'ACCURACY', '100', 'PP13/35', 'EFFECT', 'NORMAL MEGA PUNCH', 'The foe is struck', 'PP 9/20', 'with large, imposing', 'STEEL METAL CLAW', 'wings spread wide.', 'PP14/35', 'NORMAL SLASH', 'START', 'PP20/20'];
test('photo: a FireRed KNOWN MOVES screen (the friend\'s photo)', () => {
  for (const key of ['firered', 'white']) {
    const D = load(key), r = Read.moveScreen(D, FR);
    assert.deepStrictEqual(names(D, r.moves), ['Flamethrower', 'Wing Attack', 'Mega Punch', 'Metal Claw'], key);
    assert.strictEqual(D.moves[r.newMove][0], 'Slash', key);
    assert.deepStrictEqual(r.foreign, [], key);
  }
  const F = load('firered'), r = Read.moveScreen(F, FR);
  assert.strictEqual(F.mons.find(m => m.i === Read.guessMons(F, [...r.moves, r.newMove], { lines: FR })[0]).n, 'Charizard');
  assert.strictEqual(Read.screenGen(FR), 3);
  assert.strictEqual(Read.screenGen(A), 0);
  const W = load('white');
  assert.ok(names(W, Read.moveScreen(W, ['NORMALSLASH']).moves).includes('Slash'), 'a name glued to a type label in capitals');
});
test('photo review: a guess from all-but-one moves is sure only for one family, a name read, or a team member', () => {
  const F = load('firered'), r = Read.moveScreen(F, FR);
  assert.strictEqual(Read.guessMons(F, [...r.moves, r.newMove], { lines: FR }).sure, true, 'only the Charizard line fits');
  const W = load('white'), set = ['Tackle', 'Growl', 'Tail Whip', 'Dragon Dance'].map(n => mv(W, n));   // nobody learns all four
  const loose = Read.guessMons(W, set);
  assert.ok(loose.length >= 2 && loose.sure === false, 'Ponyta, Eevee, Zigzagoon…: not sure');
  const team = Read.guessMons(W, set, { team: [W.mons.find(m => m.n === 'Eevee').i] });
  assert.strictEqual(team.sure, true);
  assert.strictEqual(Read.guessMons(W, Read.moveScreen(W, A).moves).sure, true, 'all moves learnable: sure as before');
});
test('a Gen V move read while Red is selected is not used', () => {
  const R = load('red'), r = Read.moveScreen(R, ['Dragon Claw Slash', 'Leer Bite']);
  assert.ok(!names(R, r.moves).includes('Dragon Claw'));
  assert.ok(names(R, r.moves).includes('Slash'));
});
test('which Pokémon: a name read, then team member, then lowest stage', () => {
  const W = load('white'), r = Read.moveScreen(W, A);
  const all = [...r.moves, r.newMove];
  const id = n => W.mons.find(m => m.n === n).i;
  assert.deepStrictEqual(Read.guessMons(W, all).slice(0, 3), [id('Axew'), id('Fraxure'), id('Haxorus')]);
  assert.strictEqual(Read.guessMons(W, all, { team: [id('Haxorus')] })[0], id('Haxorus'));
  assert.strictEqual(Read.guessMons(W, all, { lines: ['Fraxure', ...A] })[0], id('Fraxure'));
});

test('Axew in White: Dragon Fang and Eviolite', () => {
  const W = load('white'), a = Advise.items(W, { mon: axew(W), moves: ['Dragon Claw', 'Slash'].map(n => mv(W, n)) });
  assert.strictEqual(a.kind, 'items');
  assert.deepStrictEqual(a.items.slice(0, 2).sort(), ['Dragon Fang', 'Eviolite']);
  assert.ok(a.items.length >= 2 && a.items.length <= 3);
  assert.strictEqual(a.decision, `Cầm ${a.items[0]}`);
  assert.strictEqual(a.reasons.length, a.items.length);
});
test('a fully evolved Pokémon never gets Eviolite', () => {
  const W = load('white'), a = Advise.items(W, { mon: W.mons.find(m => m.n === 'Haxorus') });
  assert.ok(!a.items.includes('Eviolite'));
  assert.ok(a.items.includes('Dragon Fang'));
});
test('Red has no held items', () => {
  const R = load('red'), a = Advise.items(R, { mon: R.mons.find(m => m.n === 'Pikachu') });
  assert.deepStrictEqual(a.items, []);
  assert.strictEqual(a.decision, 'Không có item cầm trong Red');
});
test('FireRed: no Eviolite yet', () => {
  const F = load('firered'), a = Advise.items(F, { mon: F.mons.find(m => m.n === 'Charmeleon') });
  assert.ok(!a.items.includes('Eviolite') && a.items.includes('Charcoal'));
});
test('a friendship evolution suggests Soothe Bell', () => {
  const W = load('white'), a = Advise.items(W, { mon: W.mons.find(m => m.n === 'Woobat') });
  assert.ok(a.items.includes('Soothe Bell'));
});

test('next boss from team levels, or the owner\'s choice', () => {
  const W = load('white');
  const lenora = W.bosses.findIndex(b => b[1] === 'Lenora');
  assert.strictEqual(Advise.nextBoss(W, { levels: [16, 17, 15] }), lenora);
  assert.strictEqual(Advise.nextBoss(W, { levels: [16], chosen: 5 }), 5);
  assert.strictEqual(Advise.nextBoss(W, {}), 0);
  assert.strictEqual(Advise.nextBoss({ ...W, bosses: [] }, {}), -1);
});
test('a team weak to the boss gets a caught Pokémon that beats it', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i;
  const elesa = W.bosses.findIndex(b => b[1] === 'Elesa');
  const a = Advise.team(W, { team: [id('Tranquill'), id('Dewott'), id('Pidove')], caught: [id('Drilbur'), id('Roggenrola')], boss: elesa });
  assert.strictEqual(a.kind, 'team');
  assert.ok([id('Drilbur'), id('Roggenrola')].includes(a.swapIn));
  assert.ok([id('Tranquill'), id('Dewott'), id('Pidove')].includes(a.swapOut));
  assert.strictEqual(a.decision, `Đổi ${W.mons.find(m => m.i === a.swapOut).n} lấy ${W.mons.find(m => m.i === a.swapIn).n}`);
  assert.ok(a.reasons.join(' ').includes('hệ Điện'));
});
test('with nothing useful caught, a catchable Pokémon is suggested', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i;
  const elesa = W.bosses.findIndex(b => b[1] === 'Elesa');
  const a = Advise.team(W, { team: [id('Tranquill'), id('Dewott'), id('Pidove')], caught: [], boss: elesa });
  const pick = W.mons.find(m => m.i === a.swapIn);
  assert.ok(pick && pick.e && !pick.x, 'a catchable, non-legendary Pokémon');
  const top = Math.max(...W.bosses[elesa][5].map(x => x[1]));
  assert.ok(Math.min(...pick.e.map(r => r[2])) <= top, `${pick.n} should be catchable by the time of Elesa`);
  const place = W.locs[pick.e[0][0]];
  assert.ok(a.reasons.join(' ').includes(place), 'names where to catch it');
});
test('a team that already beats the boss is left alone', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i;
  const elesa = W.bosses.findIndex(b => b[1] === 'Elesa');
  const a = Advise.team(W, { team: [id('Excadrill'), id('Krokorok'), id('Palpitoad')], caught: [], boss: elesa });
  assert.strictEqual(a.decision, 'Đội đã sẵn sàng gặp Elesa');
  assert.strictEqual(a.swapIn, null);
  assert.strictEqual(a.swapOut, null);
});
test('an empty team asks for one', () => {
  const W = load('white'), a = Advise.team(W, { team: [], caught: [], boss: 0 });
  assert.strictEqual(a.swapIn, null);
  assert.strictEqual(a.decision, 'Hãy thêm đội trước');
});

test('typed questions go to the right advisor', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i;
  assert.deepStrictEqual(Advise.route(W, 'what should Axew hold?', {}), { kind: 'items', mon: id('Axew') });
  assert.deepStrictEqual(Advise.route(W, 'should it forget slash', { lastMon: id('Axew') }), { kind: 'moves', mon: id('Axew') });
  assert.strictEqual(Advise.route(W, 'who should I swap in for Elesa?', {}).kind, 'team');
  assert.deepStrictEqual(Advise.route(W, 'what item for it?', {}), { kind: 'which', mon: null });
  assert.strictEqual(Advise.route(W, 'is Axew cute?', {}).kind, 'free');
  assert.strictEqual(Advise.route(W, 'WHAT SHOULD HAXORUS HOLD', {}).mon, id('Haxorus'));
});
test('the model\'s facts carry the app\'s decision', () => {
  const W = load('white'), ids = ['Scary Face', 'Slash', 'False Swipe', 'Dragon Claw', 'Dragon Dance'].map(n => mv(W, n));
  const a = Advise.moves(W, { mon: axew(W), moves: ids.slice(0, 4), newMove: ids[4] });
  const f = Advise.facts(W, a, { mon: axew(W).i, boss: 5 });
  assert.ok(f.includes('Pokémon White') && f.includes(a.decision) && f.includes(a.reasons[0]));
  assert.ok(f.includes('Axew') && f.includes('Elesa'));
});

/* ---- fixes from the final review ---- */
test('review: an empty move list with only a new move does not throw', () => {
  const W = load('white');
  const a = Advise.moves(W, { mon: axew(W), moves: [], newMove: mv(W, 'Dragon Dance') });
  assert.strictEqual(a.learn, true);
  assert.strictEqual(a.forget, -1);
  assert.strictEqual(a.decision, 'Học Dragon Dance');
});
test('review: a move named "Withdraw" is not taken for the new move', () => {
  const W = load('white');
  const r = Read.moveScreen(W, ['Should a move be deleted and', 'replaced with Water Gun?', 'Tackle Withdraw', 'NORMAL PP35/35 WATER PP40/40', 'Tail Whip Bubble', 'NORMAL PP30/30 WATER PP30/30', 'Water Gun']);
  assert.deepStrictEqual(names(W, r.moves), ['Tackle', 'Withdraw', 'Tail Whip', 'Bubble']);
  assert.strictEqual(W.moves[r.newMove][0], 'Water Gun');
  const F = load('firered');
  const f = Read.moveScreen(F, ['Tackle', 'Withdraw', 'Tail Whip', 'Bubble']);
  assert.strictEqual(f.newMove, -1);
  assert.strictEqual(f.moves.length, 4);
});
test('review: a move this game lacks means the photo is from another game', () => {
  const F = load('firered');
  const r = Read.moveScreen(F, ['Should a move be deleted and', 'replaced with Dragon Dance?', 'Night Slash Dragon Claw', 'DARK PP15/15 DRAGON PP15/15', 'Scary Face X-Scissor', 'NORMAL PP10/10 BUG PP15/15', 'Dragon Dance']);
  assert.deepStrictEqual(r.foreign, ['Night Slash', 'X-Scissor']);
  assert.ok(!names(F, r.moves).includes('Slash'), 'Night Slash is not read as Slash');
  assert.deepStrictEqual(Read.moveScreen(load('white'), A).foreign, []);
  assert.deepStrictEqual(Read.moveScreen(load('white'), B).foreign, []);
});
test('review: an evolved Pokémon keeps the moves of its earlier forms', () => {
  const W = load('white'), raichu = W.mons.find(m => m.n === 'Raichu');
  assert.ok(Read._learnable(W, raichu).has(mv(W, 'Growl')));
  const ids = ['Growl', 'Thunder Shock', 'Quick Attack', 'Thunderbolt'].map(n => mv(W, n));
  assert.ok(Read.guessMons(W, ids).includes(raichu.i));
});
test('review: Let\'s Go has no held items', () => {
  const G = load('lets-go-pikachu');
  assert.deepStrictEqual(G.items, []);
  const a = Advise.items(G, { mon: G.mons.find(m => m.n === 'Pikachu') });
  assert.strictEqual(a.decision, `Không có item cầm trong ${G.name}`);
  assert.ok(!/thế hệ sau/.test(a.reasons[0]));
});
test('review: team levels are estimated, and a boss named in the question is used', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i;
  assert.deepStrictEqual(Advise.teamLevels(W, [id('Tranquill'), id('Dewott'), id('Unfezant')]), [21, 17, 32]);
  assert.strictEqual(Advise.nextBoss(W, { levels: Advise.teamLevels(W, [id('Tranquill'), id('Dewott')]) }), W.bosses.findIndex(b => b[1] === 'Burgh'));
  const elesa = W.bosses.findIndex(b => b[1] === 'Elesa');
  assert.deepStrictEqual(Advise.route(W, 'who should I swap in for Elesa?', {}), { kind: 'team', mon: null, boss: elesa });
});
/* text PaddleOCR read from the owner's party screen photo (White), 2026-12-02; "PEPPR" is the nickname PEPPA (Emboar) */
const PARTY = ['Fraxure', 'Sigilyph', '114114', 'Lu.35 10Er10', 'Eelektross', 'PEPPR', '43 130/130', '.38 13717', 'Seismitoad', 'Conkeldurr', '138/138', '40 1461E', 'ST', 'SE'];
test('party screen: names, nicknames and the levels that could be read', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i;
  const p = Read.partyScreen(W, PARTY);
  assert.deepStrictEqual(p.mons, ['Fraxure', 'Sigilyph', 'Eelektross', 'Seismitoad', 'Conkeldurr'].map(id));
  assert.deepStrictEqual(p.nicknames, ['PEPPR']);
  assert.deepStrictEqual(p.levels.slice().sort((a, b) => a - b), [35, 38, 40, 43]);
  assert.strictEqual(Read.partyScreen(W, A).mons.length < 2, true, 'a move screen is not a party');
  assert.strictEqual(Read.moveScreen(W, PARTY).moves.length < 3, true, 'a party is not a move screen');
});
test('next boss counts a boss whose strongest Pokémon matches the team\'s level', () => {
  const W = load('white');
  assert.strictEqual(W.bosses[Advise.nextBoss(W, { levels: [35, 38, 40, 43] })][1], 'Iris');
});

/* the summary screen as the phone read it: a blurred type label in front of each move name */
const SUMMARY = ['Pokémon of same gender.', 'Dragon Dance', 'PP 20/20', 'WAUUI Dragon Pulse', 'PP 10/10', 'NORMAU False Swipe', 'PP 40/40', 'DRAGON Dragon Claw', 'PP 15/15', 'Item', 'Lucky Egg'];
test('summary screen: blurred type labels are not taken for another game\'s moves', () => {
  const W = load('white'), r = Read.moveScreen(W, SUMMARY);
  assert.deepStrictEqual(names(W, r.moves), ['Dragon Dance', 'Dragon Pulse', 'False Swipe', 'Dragon Claw']);
  assert.strictEqual(r.kind, 'list');
  assert.deepStrictEqual(r.foreign, []);
  const id = n => W.mons.find(m => m.n === n).i;
  assert.strictEqual(Read.guessMons(W, r.moves, { team: [id('Sigilyph'), id('Fraxure')], lines: SUMMARY })[0], id('Fraxure'));
});

let Understand = null;
try { Understand = require('../src/assistant/understand.js'); } catch (e) { Understand = new Proxy({}, { get: () => { throw new Error('src/assistant/understand.js missing'); } }); }
test('names: typos, aliases, pronouns, other games', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i;
  assert.deepStrictEqual(Understand.names(W, 'Should i replace wirh krookodile').mons, [id('Krookodile')]);
  assert.strictEqual(Understand.names(W, 'where to find a larvesta').mon, id('Larvesta'));
  assert.strictEqual(Understand.names(W, 'cá chép lv mấy tiến hóa').mon, id('Magikarp'));
  assert.strictEqual(Understand.names(W, 'ca chep lv may tien hoa').mon, id('Magikarp'));
  assert.strictEqual(Understand.names(W, 'what should it hold', { lastMon: id('Fraxure') }).mon, id('Fraxure'));
  assert.deepStrictEqual(Understand.names(W, 'where to catch greninja').notInGame, ['Greninja']);
  assert.strictEqual(W.bosses[Understand.names(W, 'is my team ready for iris').boss][1], 'Iris');
  assert.strictEqual(W.bosses[Understand.names(W, 'build đội hình đánh tứ thiên vương').boss][2], 'Elite Four 1');
  assert.strictEqual(W.types[Understand.names(W, 'không có hệ đá thì đấm sao được hệ điện').type], 'Rock');
  assert.strictEqual(W.moves[Understand.names(W, 'should fraxure forget false swipe').move][0], 'False Swipe');
  assert.strictEqual(W.locs[Understand.names(W, 'con hiếm ở route 6').place], 'Route 6');
  assert.strictEqual(Understand.names(W, 'rate my team').myTeam, true);
  assert.strictEqual(Understand.fold('Bắt Krookodile ở đâu?'), 'bat krookodile o dau');
});

test('question set: every question gets the right kind and names', () => {
  const W = load('white'), id = n => { const m = W.mons.find(x => x.n === n); if (!m) throw new Error(n + ' not in White'); return m.i; };
  const qs = JSON.parse(fs.readFileSync(path.join(__dirname, 'questions.json'), 'utf8'));
  const wrong = qs.filter(c => {
    const p = Understand.parse(W, c.q, { lastMon: id('Fraxure'), team: [561, 534, 537, 500, 604, 611] });
    return p.kind !== c.kind || (c.mon && p.mon !== id(c.mon)) || (c.boss && (W.bosses[p.boss] || [])[1] !== c.boss)
      || (c.move && (W.moves[p.move] || [])[0] !== c.move) || (c.type && W.types[p.type] !== c.type) || (c.place && W.locs[p.place] !== c.place)
      // and nothing the question doesn't name: no stray move, place or other-game Pokémon read from ordinary words
      || (!c.move && p.move >= 0 && !p.typeLike) || (!c.place && p.place >= 0) || p.notInGame.length;
  });
  assert.ok(qs.length >= 80, qs.length + ' questions');
  assert.deepStrictEqual(wrong.map(c => `${c.q} → ${JSON.stringify((({ kind, mon, boss, move, type, place }) => ({ kind, mon, boss, move, type, place }))(Understand.parse(W, c.q, { lastMon: id('Fraxure'), team: [561, 534, 537, 500, 604, 611] })))}`), []);
});
test('vague questions are not sure', () => {
  const W = load('white');
  for (const q of ['help', '?', 'rate', 'pokemon']) assert.strictEqual(Understand.parse(W, q, {}).sure, false, q);
  assert.ok(Understand.parse(W, 'rate', {}).choices.includes('team_rate'));
  assert.ok(Understand.parse(W, 'rate', {}).choices.length >= 3, 'enough choices to pick from');
  const team = { team: [561, 534, 537, 500, 604, 611] };
  for (const q of ['Should i replace wirh krookodile', 'Rate my team and should i replace one with krookodile', 'Look thourgh my team rate if i shou', 'bat krookodile o dau'])
    assert.strictEqual(Understand.parse(W, q, team).sure, true, q);
});

test('next bosses skip the other starter gyms', () => {
  const W = load('white');
  assert.deepStrictEqual(Advise.nextBosses(W, 0).map(i => W.bosses[i][1]), ['Cilan', 'Lenora', 'Burgh']);
  assert.deepStrictEqual(Advise.nextBosses(W, 8).map(i => W.bosses[i][1]), ['Brycen', 'Iris', 'Shauntal']);
});
test('rate my team: the owner\'s team over the next three bosses', () => {
  const W = load('white'), team = [561, 534, 537, 500, 604, 611];
  const a = Advise.rateTeam(W, { team, boss: 8 });
  assert.strictEqual(a.kind, 'team_rate');
  assert.deepStrictEqual(a.perBoss.map(p => W.bosses[p.boss][1]), ['Brycen', 'Iris', 'Shauntal']);
  assert.strictEqual(a.decision, a.perBoss.map(p => `${W.bosses[p.boss][1]} ${p.ready ? '✓' : '⚠'}`).join(' · '));
  assert.ok(a.reasons.some(r => /hệ Băng/.test(r)), 'Sigilyph, Fraxure and Seismitoad… take double from Ice');
  assert.ok(a.reasons.filter(r => /^(👍|⚠️|📍|💡) /.test(r)).length <= 4);
  assert.ok(a.reasons.length >= 2 && a.reasons.length <= 6);
});

test('how to beat Iris with the owner\'s team', () => {
  const W = load('white'), iris = W.bosses.findIndex(b => b[1] === 'Iris');
  const a = Advise.beatBoss(W, { boss: iris, team: [561, 534, 537, 500, 604, 611] });
  assert.strictEqual(a.kind, 'boss');
  assert.ok(a.decision.startsWith('Iris dùng hệ Rồng') && a.decision.endsWith('mạnh nhất Lv 43'), a.decision);
  assert.ok(a.reasons.some(r => /Fraxure/.test(r)), 'Fraxure hits Dragons hard');
});
test('what level for the Elite Four', () => {
  const W = load('white');
  const a = Advise.levelFor(W, { boss: 10, levels: [43, 38] });
  assert.strictEqual(a.kind, 'level');
  assert.strictEqual(a.decision, 'Nên đạt khoảng Lv 50 để gặp Shauntal');
});

test('team fit: Krookodile for the owner\'s team', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i, team = [561, 534, 537, 500, 604, 611];
  const a = Advise.teamFit(W, { team, boss: 8, mon: id('Krookodile') });
  assert.strictEqual(a.kind, 'team_fit');
  assert.ok(/^(Nên đổi \w+ lấy Krookodile|Giữ đội: Krookodile không tốt hơn con nào)$/.test(a.decision), a.decision);
  assert.ok(a.reasons.some(r => /Krokorok/.test(r) && /Lv 40/.test(r)), 'not wild: evolves from Krokorok at Lv 40');
});
test('vi: Krookodile for the owner\'s team, per boss, where to get it now', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i, team = [561, 534, 537, 500, 604, 611];
  const a = Advise.teamFit(W, { team, boss: 8, mon: id('Krookodile') });
  assert.strictEqual(a.decision, 'Nên đổi Sigilyph lấy Krookodile');
  assert.ok(a.reasons.some(r => r.startsWith('👍 Mạnh khi gặp: Shauntal')), JSON.stringify(a.reasons));
  assert.ok(a.reasons.some(r => r.startsWith('⚠️ Cẩn thận: Brycen')), JSON.stringify(a.reasons));
  assert.ok(a.reasons.some(r => r.startsWith('📍 Bắt ở:') && /Krokorok/.test(r) && /Relic Castle/.test(r) && /Lv 40/.test(r)), JSON.stringify(a.reasons));
  assert.ok(a.reasons.some(r => r.startsWith('💡 Mẹo:') && /Seismitoad/.test(r) && /Đất/.test(r)), JSON.stringify(a.reasons));
  assert.ok(!a.reasons.some(r => /^(It|Nó) /.test(r)));
  assert.ok(a.reasons.length <= 5);
  assert.ok(a.reasons.filter(r => /^(👍|⚠️|📍|💡) /.test(r)).length <= 4);
  // tidy: one idea per line, no repeated words
  assert.ok(!/kém/.test(a.reasons.find(r => r.startsWith('👍'))), 'the 👍 line holds only strengths');
  assert.ok(a.reasons.includes('Sigilyph là con đấu kém nhất đội trước Brycen, Iris và Shauntal.'), JSON.stringify(a.reasons));
  assert.ok(a.reasons.includes('⚠️ Cẩn thận: Brycen (hệ Băng) và Jellicent của Shauntal (hệ Nước) đánh Krookodile gấp đôi'), JSON.stringify(a.reasons));
  const h = Advise.teamFit(W, { team, boss: 8, mon: id('Haxorus'), out: id('Fraxure') }).reasons;
  assert.ok(!h.some(r => /không đánh gấp đôi con nào/.test(r)), 'Haxorus does hit Iris: never say it hits nothing');
  assert.ok(!h.some(r => r.startsWith('👍') && /Iris/.test(r)) && h.some(r => r.startsWith('⚠️') && /Rồng đấu Rồng/.test(r)), 'Iris said once, under ⚠️');
  const src = Advise.sourceNear(W, id('Krookodile'), 8);
  assert.strictEqual(src.form.n, 'Krokorok');
  assert.strictEqual(W.locs[src.row[0]], 'Relic Castle');
});
test('tidy review: a Dragon-vs-Dragon strength still counts for the decision and keeps its count', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i;
  const a = Advise.teamFit(W, { team: [35, 344], boss: 8, mon: id('Axew') });   // a team where Iris (Dragon) is Axew's only strength
  assert.strictEqual(a.decision, 'Axew hợp làm thành viên thứ 3', a.decision + '\n' + a.reasons.join('\n'));
  assert.ok(a.reasons.some(r => r.startsWith('⚠️') && /Iris \(đánh gấp đôi 3 con\): Rồng đấu Rồng/.test(r)), a.reasons.join('\n'));
});
test('team fit: a Pokémon already on the team', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i;
  assert.strictEqual(Advise.teamFit(W, { team: [561, 534], boss: 8, mon: id('Sigilyph') }).decision, 'Sigilyph đã có trong đội');
});
test('team fit without a name suggests a Pokémon, as before', () => {
  const W = load('white'), a = Advise.teamFit(W, { team: [520, 502, 519], caught: [529, 524], boss: 5 });
  assert.strictEqual(a.kind, 'team_fit');
  assert.ok(/^Đổi /.test(a.decision), a.decision);
});

test('worth: Drilbur is worth training in White', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i;
  const a = Advise.worth(W, { mon: id('Drilbur'), boss: 3 });
  assert.strictEqual(a.kind, 'worth');
  assert.strictEqual(a.verdict, 'good', JSON.stringify(a));
  assert.strictEqual(a.decision, 'Có, đáng nuôi');
  assert.ok(a.reasons.some(r => /Excadrill/.test(r) && /Lv 31/.test(r)));
});
test('vi: "is axew good" reads like sample B', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i;
  const a = Advise.worth(W, { mon: id('Axew'), boss: 8 });
  assert.strictEqual(a.decision, 'Có, đáng nuôi');
  assert.ok(/^Axew tiến hoá thành Haxorus \(Lv 48\), đánh cực mạnh và khá nhanh\.$/.test(a.reasons[0]), a.reasons[0]);
  assert.ok(a.reasons.some(r => r.startsWith('⚠️ Cẩn thận: Iris') && /Rồng đấu Rồng/.test(r)), JSON.stringify(a.reasons));
  assert.ok(a.reasons.some(r => r.startsWith('📍 Bắt ở:') && /Lv 30/.test(r)), JSON.stringify(a.reasons));
  assert.ok(!a.reasons.some(r => /Dragon Claw/.test(r)), 'no tip about a move it already has when caught');
  assert.ok(!a.reasons.some(r => /^👍 .*Iris/.test(r)), 'Iris is explained once, under Cẩn thận');
  assert.ok(a.reasons.filter(r => /^(👍|⚠️|📍|💡) /.test(r)).length <= 4);
  assert.ok(!/\d{3}/.test(a.reasons.join(' ')), 'no base-stat numbers');
});
test('worth: Swanna vs Swoobat picks one with a reason', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i;
  const a = Advise.worth(W, { mon: id('Swanna'), other: id('Swoobat'), boss: 7 });
  assert.ok(/^(Chọn Swanna hơn Swoobat|Chọn Swoobat hơn Swanna)$/.test(a.decision), a.decision);
  assert.ok(a.reasons.length >= 2);
});
test('worth: a late, slow Pokémon is not "good"', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i;
  assert.notStrictEqual(Advise.worth(W, { mon: id('Shuckle'), boss: 9 }).verdict, 'good');
});

test('move typed: Dragon Dance for Fraxure is good; Fraxure can\'t learn Surf', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i;
  const a = Advise.moveFor(W, { mon: id('Fraxure'), move: mv(W, 'Dragon Dance') });
  assert.strictEqual(a.kind, 'move');
  assert.strictEqual(a.good, true);
  assert.strictEqual(a.decision, 'Dragon Dance là chiêu tốt cho Fraxure');
  assert.ok(a.reasons.some(r => /Lv \d+/.test(r)), 'says how it learns it');
  assert.strictEqual(Advise.moveFor(W, { mon: id('Fraxure'), move: mv(W, 'Surf') }).decision, 'Fraxure không học được Surf trong White');
});
test('move typed: a weak off-type move for a strong attacker', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i;
  const a = Advise.moveFor(W, { mon: id('Emboar'), move: mv(W, 'Tail Whip') });
  assert.strictEqual(a.good, false);
  assert.strictEqual(a.decision, 'Tail Whip không đáng giữ chỗ trên Emboar');
});

test('where to catch: wild, evolved-only, the other version', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i;
  const a = Advise.catchMon(W, { mon: id('Sandile') });
  assert.strictEqual(a.kind, 'catch');
  assert.strictEqual(a.decision, 'Sandile: Route 4 (Lv 15–18)');
  assert.ok(a.reasons.some(r => /Relic Castle/.test(r) && /%/.test(r)));
  assert.ok(a.reasons.some(r => /cỏ cao/.test(r)), 'methods in Vietnamese');
  assert.strictEqual(Advise.catchMon(W, { mon: id('Krookodile') }).decision, 'Krookodile: tiến hoá Krokorok ở Lv 40');
  const ex = W.mons.find(m => m.bo);
  assert.strictEqual(Advise.catchMon(W, { mon: ex.i }).decision, `${ex.n} chỉ có trong ${ex.bo}`);
});
test('rare on Route 6', () => {
  const W = load('white'), a = Advise.rareAt(W, { place: W.locs.indexOf('Route 6') });
  assert.strictEqual(a.kind, 'catch');
  assert.ok(a.decision.startsWith('Con hiếm ở Route 6: '), a.decision);
  for (const n of ['Politoed', 'Unfezant', 'Leavanny']) assert.ok(a.decision.includes(n), n);
  assert.ok(!a.decision.includes('Audino'));
});

test('evolve: Drilbur should wait for Earthquake; Lampent learns before the stone', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i;
  const d = Advise.evolve(W, { mon: id('Drilbur') });
  assert.strictEqual(d.kind, 'evolve');
  assert.strictEqual(d.decision, 'Drilbur tiến hoá ở Lv 31 thành Excadrill');
  assert.ok(d.reasons.some(r => r.includes('Lv 33') && r.includes('Earthquake')), JSON.stringify(d.reasons));
  const l = Advise.evolve(W, { mon: id('Lampent') });
  assert.strictEqual(l.decision, 'Lampent tiến hoá thành Chandelure: dùng Dusk Stone');
  assert.ok(l.reasons.some(r => /không học thêm chiêu bằng level/.test(r)), JSON.stringify(l.reasons));
  assert.strictEqual(Advise.evolve(W, { mon: id('Haxorus') }).decision, 'Haxorus không tiến hoá');
});

test('matchups and facts', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i;
  const s = Advise.matchup(W, { mon: id('Seismitoad') });
  assert.strictEqual(s.kind, 'matchup');
  assert.strictEqual(s.decision, 'Seismitoad yếu với hệ Cỏ (×4)');
  assert.ok(Advise.matchup(W, { type: W.types.indexOf('Dragon') }).decision.startsWith('Đánh hệ Rồng bằng '));
  const f = Advise.info(W, { mon: id('Fraxure'), move: mv(W, 'Outrage') });
  assert.strictEqual(f.kind, 'info');
  assert.strictEqual(f.decision, 'Fraxure học Outrage ở Lv 60');
  assert.ok(Advise.info(W, { mon: id('Eelektross') }).reasons.some(r => /Levitate/.test(r)));
  const e = Advise.matchup(W, { mon: id('Eelektross') });
  assert.strictEqual(e.decision, 'Eelektross không yếu với hệ nào', 'Levitate: Ground moves miss it');
  assert.ok(e.reasons.some(r => /Levitate/.test(r)));
  const all = [Advise.info(W, { mon: id('Eelektross') }), Advise.matchup(W, { mon: id('Haxorus'), other: id('Krookodile') }), Advise.info(W, { mon: id('Fraxure'), move: mv(W, 'Dragon Claw') })];
  for (const a of all) assert.ok(!/\b(the|and|is|learns|weak|resists|Final form|Moves by level|Abilities)\b/.test(a.decision + ' ' + a.reasons.join(' ')), a.decision + ' | ' + a.reasons.join(' | '));
});

test('vi: best moveset for Fraxure at Lv 43', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i;
  const a = Advise.moveset(W, { mon: id('Fraxure'), level: 43, boss: 8 });
  assert.strictEqual(a.kind, 'moveset');
  assert.strictEqual(new Set(a.moves).size, 4);
  const names = a.moves.map(i => W.moves[i][0]);
  assert.ok(names.includes('Dragon Claw') && names.includes('Dragon Dance'), names.join());
  assert.ok(!names.some(n => /Giga Impact|Hyper Beam|False Swipe|Guillotine/.test(n)), names.join());
  const fr = W.mons.find(m => m.n === 'Fraxure'), ax = W.mons.find(m => m.n === 'Axew');
  const bits = BigInt('0x' + fr.tm), tm = i => W.tms.some(([n, j], k) => j === i && /^TM/.test(n) && (bits >> BigInt(k) & 1n));
  for (const i of a.moves) {
    const lv = [...fr.lm, ...ax.lm].filter(([, k]) => k === i).map(([l]) => l);
    assert.ok(lv.some(l => l <= 43) || tm(i), W.moves[i][0] + ' is learnable by Lv 43');
  }
  assert.strictEqual(a.decision, 'Bộ chiêu cho Fraxure: ' + names.join(', '));
  assert.ok(a.reasons.length <= 5);
  assert.ok(a.reasons.some(r => r.startsWith('💡 Mẹo:') && /Outrage/.test(r) && /Lv 60/.test(r)), JSON.stringify(a.reasons));
  assert.ok(a.reasons.slice(0, 4).every((r, k) => r.startsWith(names[k] + ': ')), JSON.stringify(a.reasons));
});
test('final review: evolution methods, ways to meet and times in Vietnamese', () => {
  assert.strictEqual(Vi.method('Level up · high friendship (160+), at night'), 'lên level · khi rất thân, ban đêm');
  assert.strictEqual(Vi.method('Level up · high affection, knowing a Fairy move'), 'lên level · khi rất quý bạn, biết một chiêu hệ Tiên');
  assert.strictEqual(Vi.method('Level 50 · while it rains'), 'lên Lv 50 · khi trời mưa');
  assert.strictEqual(Vi.method('Level 39 · at night'), 'lên Lv 39 · ban đêm');
  assert.strictEqual(Vi.method('Level 39 · daytime'), 'lên Lv 39 · ban ngày');
  assert.strictEqual(Vi.method('Trade for Shelmet'), 'trao đổi lấy Shelmet');
  assert.strictEqual(Vi.method('Level 32 · with a Dark Pokémon in the party'), 'lên Lv 32 · có một Pokémon hệ Bóng Tối trong đội');
  assert.strictEqual(Vi.method('Level up · high Beauty'), 'lên level · khi Beauty cao');
  for (const m of ['Max Raid battle', 'Bubbling fishing spot', 'Red flowers', 'Encountering 5 Pokemon within grass, flowers, or within a cave', 'SOS Battle from bubbling spots', 'Rough terrain', 'Ambushed by a Wild Pokemon from the Sky', 'Diving in seaweed'])
    assert.ok(!/^[A-Z]/.test(Vi.meth(m)) || /^(Max|SOS)/.test(Vi.meth(m)) === false && false, m + ' → ' + Vi.meth(m));
  assert.strictEqual(Vi.meth('Max Raid battle'), 'trận Max Raid');
  assert.strictEqual(Vi.note('The current time is between 04:00 and 19:59 only'), 'chỉ từ 04:00 đến 19:59');
  assert.strictEqual(Vi.note('The current minute is between 20 and 39 only'), 'chỉ khi phút từ 20 đến 39');
});
test('final review: a boss is never both a strength and an unexplained risk', () => {
  const W = load('white');
  for (const m of W.mons) for (const boss of [0, 8]) {
    const r = Advise.worth(W, { mon: m.i, boss }).reasons;
    const good = (r.find(x => x.startsWith('👍')) || '').slice(17), care = r.find(x => x.startsWith('⚠️')) || '';
    // boss names as listed: "A, B và C" in 👍, "Name (" or "Name:" in ⚠️ (so the boss called N is not found inside other words)
    const listed = good.split(/, | và /).map(x => x.trim());
    const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    for (const b of W.bosses.map(b => b[1])) if (listed.includes(b)) assert.ok(!new RegExp(`(^|[ ;:,])${esc(b)}( \\(|:)`).test(care), `${m.n}: ${b} in both\n${r.join('\n')}`);
  }
  const bee = Advise.worth(W, { mon: W.mons.find(m => m.n === 'Beedrill').i, boss: 0 }).reasons.join('\n');
  assert.ok(/Caitlin: hệ Bọ đánh gấp đôi hệ Tâm Linh, nhưng hệ Tâm Linh cũng đánh gấp đôi Beedrill/.test(bee), bee);
});
test('final review: a swap always says who does worse', () => {
  const W = load('white'), team = [561, 534, 537, 500, 604, 611];
  for (const m of W.mons) {
    const a = Advise.teamFit(W, { team, boss: 3, mon: m.i });
    if (a.decision.startsWith('Nên đổi ')) assert.ok(a.reasons.some(r => /kém/.test(r)), a.decision + '\n' + a.reasons.join('\n'));
  }
});
test('final review: a Pokémon with no attacks to suggest gets a full sentence', () => {
  const W = load('white');
  for (const m of W.mons) assert.ok(!/: $/.test(Advise.moveset(W, { mon: m.i, level: 43, boss: 8 }).decision), m.n);
  assert.ok(!/: $/.test(Advise.moveset(W, { mon: W.mons.find(m => m.n === 'Ditto').i, level: 43 }).decision));
});
/* run fn with the answers in English, then back to Vietnamese (the language the older tests were written in) */
const inEnglish = fn => { Say.lang = 'en'; try { return fn(); } finally { Say.lang = 'vi'; } };
test('en: photo, item, team, boss, level and team-fit answers in English', () => inEnglish(() => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i, team = [561, 534, 537, 500, 604, 611];
  const ids = ['Scary Face', 'Slash', 'False Swipe', 'Dragon Claw', 'Dragon Dance'].map(n => mv(W, n));
  const a = Advise.moves(W, { mon: axew(W), moves: ids.slice(0, 4), newMove: ids[4] });
  assert.strictEqual(a.decision, 'Learn Dragon Dance · forget Scary Face');
  assert.ok(a.reasons.some(r => /Attack and Speed/.test(r)), JSON.stringify(a.reasons));
  const k = Advise.teamFit(W, { team, boss: 8, mon: id('Krookodile') });
  assert.strictEqual(k.decision, 'Swap Sigilyph for Krookodile');
  assert.ok(k.reasons.some(r => r.startsWith('👍 Strong against: Shauntal')), JSON.stringify(k.reasons));
  assert.ok(k.reasons.some(r => r.startsWith('⚠️ Watch out: Brycen (Ice type)')), JSON.stringify(k.reasons));
  assert.ok(k.reasons.includes('📍 Catch at: Krokorok at Relic Castle (Lv 34–50), then evolve at Lv 40'), JSON.stringify(k.reasons));
  assert.ok(k.reasons.some(r => r.startsWith('💡 Tip:') && /Seismitoad/.test(r) && /Ground/.test(r)), JSON.stringify(k.reasons));
  const iris = W.bosses.findIndex(b => b[1] === 'Iris');
  assert.strictEqual(Advise.beatBoss(W, { boss: iris, team }).decision, 'Iris uses Dragon type, strongest Lv 43');
  assert.strictEqual(Advise.levelFor(W, { boss: 10, levels: [43] }).decision, 'Aim for about Lv 50 for Shauntal');
  assert.strictEqual(Advise.items(load('red'), { mon: load('red').mons.find(m => m.n === 'Pikachu') }).decision, 'No held items in Red');
  const it = Advise.items(W, { mon: axew(W), moves: ['Dragon Claw', 'Slash'].map(n => mv(W, n)) });
  assert.ok(it.decision.startsWith('Hold ') && it.reasons.every(r => !/[ạảấầẩẫậắằẳẵặđẹẻẽếềểễệịỉọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(r)), JSON.stringify(it.reasons));
  const r = Advise.rateTeam(W, { team, boss: 8 });
  assert.ok(r.reasons.some(x => /Ice type/.test(x)), JSON.stringify(r.reasons));
  const elesa = W.bosses.findIndex(b => b[1] === 'Elesa');
  assert.ok(/^Swap \w+ for \w+$/.test(Advise.team(W, { team: [id('Tranquill'), id('Dewott'), id('Pidove')], caught: [], boss: elesa }).decision));
  for (const x of [a, k, it, r, Advise.beatBoss(W, { boss: iris, team })]) assert.ok(!/[ạảấầẩẫậắằẳẵặđẹẻẽếềểễệịỉọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(x.decision + x.reasons.join(' ')), x.decision + ' | ' + x.reasons.join(' | '));
}));
test('en: worth, move, moveset, catch, rare, evolve, matchups and facts in English', () => inEnglish(() => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i;
  const a = Advise.worth(W, { mon: id('Axew'), boss: 8 });
  assert.strictEqual(a.decision, 'Yes, worth training');
  assert.strictEqual(a.reasons[0], 'Axew evolves into Haxorus (Lv 48), hits very hard and is fairly fast.');
  assert.ok(a.reasons.some(r => r.startsWith('⚠️ Watch out: Iris and N: Dragon vs Dragon')), JSON.stringify(a.reasons));
  assert.ok(a.reasons.some(r => r.startsWith('📍 Catch at:') && /Lv 30/.test(r)));
  assert.ok(!a.reasons.some(r => /Dragon Claw/.test(r)));
  const set = Advise.moveset(W, { mon: id('Fraxure'), level: 43, boss: 8 });
  assert.ok(set.decision.startsWith('Best moves for Fraxure: ') && /Dragon Claw/.test(set.decision) && /Dragon Dance/.test(set.decision), set.decision);
  assert.strictEqual(Advise.moveFor(W, { mon: id('Fraxure'), move: mv(W, 'Dragon Dance') }).decision, 'Dragon Dance is a good move for Fraxure');
  assert.strictEqual(Advise.moveFor(W, { mon: id('Fraxure'), move: mv(W, 'Surf') }).decision, "Fraxure can't learn Surf in White");
  const c = Advise.catchMon(W, { mon: id('Sandile') });
  assert.strictEqual(c.decision, 'Sandile: Route 4 (Lv 15–18)');
  assert.ok(c.reasons.some(r => /Tall grass/.test(r)), JSON.stringify(c.reasons));
  assert.strictEqual(Advise.catchMon(W, { mon: id('Krookodile') }).decision, 'Krookodile: evolve Krokorok at Lv 40');
  assert.ok(Advise.rareAt(W, { place: W.locs.indexOf('Route 6') }).decision.startsWith('Rare at Route 6: '));
  assert.strictEqual(Advise.evolve(W, { mon: id('Drilbur') }).decision, 'Drilbur evolves at Lv 31 into Excadrill');
  assert.strictEqual(Advise.evolve(W, { mon: id('Lampent') }).decision, 'Lampent evolves into Chandelure: Use Dusk Stone');
  assert.strictEqual(Advise.matchup(W, { mon: id('Seismitoad') }).decision, 'Seismitoad is weak to Grass (×4)');
  assert.ok(Advise.matchup(W, { type: W.types.indexOf('Dragon') }).decision.startsWith('Hit Dragon with '));
  assert.strictEqual(Advise.info(W, { mon: id('Fraxure'), move: mv(W, 'Outrage') }).decision, 'Fraxure learns Outrage at Lv 60');
  assert.strictEqual(Advise.worth(W, { mon: id('Swanna'), other: id('Swoobat'), boss: 7 }).decision.slice(0, 5), 'Pick ');
  const VI = /[ạảấầẩẫậắằẳẵặđẹẻẽếềểễệịỉọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i;
  for (const D of [W, load('red')]) for (const m of D.mons) {
    const outs = [Advise.worth(D, { mon: m.i, boss: 0 }), Advise.catchMon(D, { mon: m.i }), Advise.evolve(D, { mon: m.i }), Advise.matchup(D, { mon: m.i }),
      Advise.info(D, { mon: m.i }), Advise.moveset(D, { mon: m.i, level: 30, boss: 0 }), Advise.items(D, { mon: m })];
    for (const o of outs) { const txt = o.decision + ' ' + o.reasons.join(' '); assert.ok(!VI.test(txt) && !/undefined|NaN/.test(txt), D.key + ' ' + m.n + ': ' + txt); }
  }
}));
test('final review: English counts and wording', () => inEnglish(() => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i, team = [561, 534, 537, 500, 604, 611];
  const k = Advise.teamFit(W, { team, boss: 8, mon: id('Krookodile') });
  assert.ok(k.reasons.some(r => /Shauntal \(hits 4 of its Pokémon for double\)/.test(r)), JSON.stringify(k.reasons));
  const d = Advise.teamFit(W, { team, boss: 0, mon: id('Druddigon') });
  assert.ok(d.reasons.some(r => r.startsWith("Druddigon doesn't hit any Pokémon of Cilan")), JSON.stringify(d.reasons));
  const iris = W.bosses.findIndex(b => b[1] === 'Iris');
  assert.ok(Advise.levelFor(W, { boss: iris, levels: [42] }).reasons.some(r => /about 1 level to go/.test(r)));
  const AS = load('alpha-sapphire'), w = Advise.worth(AS, { mon: AS.mons.find(m => m.n === 'Baltoy').i, boss: 0 }).reasons.join(' ');
  assert.ok(!/\b1 more bosses\b/.test(w), w);
}));
test('review: a boss whose name is an English word (Will) only when meant', () => {
  const C = load('crystal');
  assert.strictEqual(C.bosses[Understand.parse(C, 'will my team beat clair', {}).boss][1], 'Clair');
  const l = Understand.parse(C, 'what level will i need for clair', {});
  assert.strictEqual(l.kind, 'level'); assert.strictEqual(C.bosses[l.boss][1], 'Clair');
  assert.strictEqual(C.bosses[Understand.parse(C, 'how do i beat will', {}).boss][1], 'Will');
});
test('review: team fit against the member the player names', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i, team = [561, 534, 537, 500, 604, 611];
  const a = Advise.teamFit(W, { team, boss: 8, mon: id('Haxorus'), out: id('Fraxure') });
  assert.ok(/^(Nên đổi Fraxure lấy Haxorus|Giữ Fraxure: Haxorus không tốt hơn trước .+)$/.test(a.decision), a.decision);
});
test('review: in-game trades are not where you catch a Pokémon', () => {
  const H = load('heartgold'), C = load('crystal');
  assert.strictEqual(Advise.catchMon(H, { mon: H.mons.find(m => m.n === 'Pikachu').i }).decision, 'Pikachu: Viridian Forest (Lv 4–7)');
  assert.ok(!Advise.worth(C, { mon: C.mons.find(m => m.n === 'Onix').i, boss: 0 }).reasons.join(' ').includes('Lv 5–100'));
  const tradeOnly = H.mons.find(m => m.e && m.e.every(e => H.meths[e[1]] === 'In-game trade'));
  if (tradeOnly) assert.ok(Advise.catchMon(H, { mon: tradeOnly.i }).decision.includes('đổi với người trong game'));
});

/* the service worker, run with a stand-in for the browser's caches */
function runSW() {
  const src = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  const stores = { 'pokedex-old': new Map(), 'webllm/model': new Map([['m', 1]]), 'pokedex-sprites-v1': new Map(), 'pokedex-data-v1': new Map() };
  const deleted = [], handlers = {};
  const caches = {
    keys: async () => Object.keys(stores),
    delete: async k => { deleted.push(k); delete stores[k]; return true; },
    open: async k => { stores[k] ||= new Map(); const st = stores[k]; return {
      keys: async () => [...st.keys()].map(url => ({ url })), match: async r => st.get(typeof r === 'string' ? r : r.url),
      put: async (r, v) => st.set(typeof r === 'string' ? r : r.url, v), delete: async r => st.delete(r.url), addAll: async () => {} }; },
    match: async () => undefined,
  };
  const self = { addEventListener: (t, f) => { handlers[t] = f; }, location: { href: 'https://example.test/pokedex/sw.js' }, skipWaiting: () => {}, clients: { claim: async () => {} } };
  new Function('self', 'caches', 'location', 'fetch', 'URL', src)(self, caches, self.location, async () => ({ ok: true, clone() { return this; } }), URL);
  return { handlers, stores, deleted };
}
test('review: an app update keeps the downloaded assistant model', async () => {
  const { handlers, stores, deleted } = runSW();
  let done; handlers.activate({ waitUntil: p => { done = p; } }); await done;
  assert.ok(stores['webllm/model'], 'webllm/model survives');
  assert.ok(deleted.includes('pokedex-old'));
});
test('review: the photo reader\'s files are kept for offline use', async () => {
  const { handlers, stores } = runSW();
  for (const url of ['https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort-wasm-simd-threaded.wasm', 'https://cdn.jsdelivr.net/npm/@gutenye/ocr-models@1.4.2/assets/ch_PP-OCRv4_det_infer.onnx']) {
    let p; handlers.fetch({ request: { method: 'GET', url, mode: 'cors' }, respondWith: x => { p = x; } });
    assert.ok(p, 'handled ' + url); await p;
    assert.ok(stores['pokedex-cdn-v1'] && stores['pokedex-cdn-v1'].has(url), 'cached ' + url);
  }
});

let Transfer;
try { Transfer = require('../src/assistant/transfer.js'); } catch (e) { Transfer = new Proxy({}, { get: () => { throw new Error('src/assistant/transfer.js missing'); } }); }
test('transfer: Pikachu into White comes from HeartGold by Poké Transfer', () => inEnglish(() => {
  const r = Transfer.answer(loadWhere(), load('white'), 25, {});
  assert.strictEqual(r.kind, 'transfer');
  assert.match(r.decision, /^Pikachu: catch Pikachu in HeartGold \(Viridian Forest, Lv 4\) → Poké Transfer to White$/);
  assert.match(r.reasons[0], /Route 15/);
  assert.match(r.reasons.join(' '), /Also in: .*SoulSilver/);
}));
test('transfer: a Black exclusive into White is a trade; links are one-way where they should be', () => inEnglish(() => {
  const r = Transfer.answer(loadWhere(), load('white'), 575, {});   // Gothorita
  assert.match(r.decision, /in Black .*→ Trade to White/);
  assert.strictEqual(Transfer.link('white', 'heartgold'), null);
  assert.strictEqual(Transfer.link('red', 'firered'), null);
  assert.strictEqual(Transfer.link('firered', 'emerald'), 'trade3');
  assert.strictEqual(Transfer.link('lets-go-pikachu', 'sword'), 'home');
}));
test('transfer: from FireRed to White is Pal Park then Poké Transfer, with the cartridge condition', () => inEnglish(() => {
  const r = Transfer.answer(loadWhere(), load('white'), 25, { from: 'firered' });
  assert.match(r.decision, /in FireRed .*→ Pal Park to a Gen 4 game → Poké Transfer to White/);
  assert.match(r.reasons[0], /real Gen 3 cartridge/);
}));
test('transfer: impossible cases say why', () => inEnglish(() => {
  const W = loadWhere();
  assert.match(Transfer.answer(W, load('firered'), 448, {}).decision, /Lucario can't be in FireRed: it came out in Gen 4/);
  assert.match(Transfer.answer(W, load('red'), 152, {}).decision, /Chikorita can't be in Red/);
  assert.match(Transfer.answer(W, load('white'), 385, {}).decision, /No normal way to bring Jirachi into White/);
  assert.match(Transfer.answer(W, load('white'), 151, {}).decision, /No normal way to bring Mew into White/);
  const g = Transfer.answer(W, load('firered'), 152, { from: 'gold' });
  assert.match(g.decision, /Gold can't send Pokémon to FireRed/);
  assert.match(g.reasons.join(' '), /Gen 1 and 2 games can't send/);
  assert.match(g.reasons.join(' '), /Emerald/);   // the route that does work
}));
test('transfer: a middle game must have the species', () => {
  const W = loadWhere();
  assert.ok(Transfer.routes(W, 'sword', [448], {}).every(r => r.hops.every(h => h.to.every(k => W.games[k].ids.includes(448)))));
  assert.strictEqual(Transfer.routes(W, 'lets-go-pikachu', [448], {}).length, 0);
});
test('transfer: catchable here gives the catch answer; earlier form says evolve; regional note; Vietnamese', () => {
  const W = loadWhere();
  inEnglish(() => {
    assert.strictEqual(Transfer.answer(W, load('white'), 506, {}).kind, 'catch');   // Lillipup is wild in White
    const raichu = Transfer.answer(W, load('white'), 26, {});   // only earlier forms come from elsewhere
    assert.match(raichu.decision, /^Raichu: catch Pikachu in HeartGold/);
    assert.match(raichu.reasons.join(' '), /Then evolve it into Raichu/);
    assert.match(Transfer.answer(W, load('sword'), 52, { from: 'sun' }).reasons.join(' '), /keeps the form/);
  });
  Say.lang = 'vi';
  assert.match(Transfer.answer(W, load('white'), 25, {}).decision, /^Pikachu: bắt Pikachu ở HeartGold .*Poké Transfer sang White$/);
});

test('understand: transfer questions and game names', () => {
  const W = load('white'), F = load('firered');
  const p = Understand.parse(W, 'đem Pikachu từ HeartGold sang White được không');
  assert.deepStrictEqual([p.kind, p.mon, p.from, p.dest], ['transfer', 25, 'heartgold', null]);
  const q = Understand.parse(W, 'dem pikachu tu heartgold sang white duoc khong');
  assert.deepStrictEqual([q.kind, q.from], ['transfer', 'heartgold']);
  assert.strictEqual(Understand.parse(W, 'can I bring Pikachu from another game').kind, 'transfer');
  assert.strictEqual(Understand.parse(W, 'đem Pikachu từ game khác sang được không').kind, 'transfer');
  assert.strictEqual(Understand.parse(F, 'bring Pikachu into White').dest, 'white');
  assert.deepStrictEqual([Understand.parse(W, 'đem Pikachu sang White được không').kind, Understand.parse(W, 'đem Pikachu sang White').dest], ['transfer', null]);
  assert.strictEqual(Understand.parse(W, 'Pikachu from Fire Red').from, 'firered');
  for (const s of ['where is the Moon Stone', 'should Snivy hold a Black Belt', 'how do I beat Red', 'is X-Scissor good on Scyther', 'Eevee tiến hoá ban đêm'])
    assert.strictEqual(Understand.parse(W, s).from, null, s);
  assert.notStrictEqual(Understand.parse(W, 'Eevee tiến hoá ban đêm thành gì').kind, 'transfer');
});

test('final review: event-only rows are gone, requirements are shown, wrong source says why, gen 5 to Sword is its own link', () => inEnglish(() => {
  const W = loadWhere();
  const dialga = Transfer.answer(W, load('white'), 483, {});
  assert.doesNotMatch(dialga.decision, /Sinjoh/);
  assert.match(dialga.decision, /Spear Pillar/);
  assert.ok(!W.games['ultra-sun'].w[801] && !W.games.crystal.w[251], 'QR-code Magearna and Virtual Console Celebi are events');
  const bulba = Transfer.answer(W, load('diamond'), 1, {});
  assert.match(bulba.reasons.join(' '), /Needs: Defeat Red/);
  const p = Transfer.answer(W, load('white'), 25, { from: 'white-2' });
  assert.match(p.decision, /Pikachu can't be caught in White 2/);
  const s = Transfer.answer(W, load('sword'), 25, { from: 'firered' });
  assert.match(s.decision, /Poké Transporter \+ Bank \+ HOME to Sword/);
  assert.strictEqual(Transfer.link('white', 'sword'), 'transporterhome');
}));
test('final review: items, moves and bosses named after "to/sang/qua" are not games; "ở game khác" is a transfer question', () => {
  const W = load('white'), H = load('heartgold');
  for (const q of ['Should I switch Slash to X Scissor', 'có nên đổi sang X-Scissor không', 'chuyển Slash sang X Scissor', 'đổi qua Moon Stone'])
    assert.deepStrictEqual([Understand.parse(W, q).dest, Understand.parse(W, q).kind === 'transfer'], [null, false], q);
  assert.strictEqual(Understand.parse(H, 'I keep losing to Red').dest, null);
  assert.strictEqual(Understand.parse(W, 'bắt Lucario ở game khác').kind, 'transfer');
  assert.strictEqual(Understand.parse(W, 'Lucario o game khac').kind, 'transfer');
});

test('item places: per-game file and item names in the game data', () => {
  const w = load('white'), fr = load('firered'), lg = load('lets-go-pikachu');
  const tm78 = w.itemNames.find(x => x[0] === 'TM78');
  assert.strictEqual(w.moves[tm78[4]][0], 'Bulldoze');
  assert.ok(!fr.itemNames.some(x => x[0] === 'TM78'), 'FireRed has 50 TMs');
  const dusk = fr.itemNames.find(x => x[0] === 'Dusk Stone');
  assert.ok(dusk && dusk[2] === 4 && dusk[3] === 0, 'known, newer, no places in FireRed');
  const lgLeft = lg.itemNames.find(x => x[0] === 'Leftovers');
  assert.ok(lgLeft && lgLeft[3] === 0, "Let's Go knows the name, with no places: it has no held items");
  const wi = loadItems('white');
  assert.deepStrictEqual(wi.items.TM78[0].slice(0, 2), ['Clay', 'prize']);
  assert.strictEqual(wi.items.Bicycle[0][0], 'Nimbasa City');
  assert.strictEqual(loadItems('firered').items.Leftovers[0][0], 'Routes 12 and 16');
  const raw = fs.readdirSync(DATA_DIR).filter(f => /^items-/.test(f))
    .map(f => Object.values(JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8')).items).flat().map(p => p[0] + ' ' + p[2]).join('\n')).join('\n');
  assert.ok(raw.length && !/\{\{|\}\}|\[\[|\]\]/.test(raw), 'no wiki markup');
  assert.ok(fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8').includes('data/items-white-'));
});

let ItemWhere;
try { ItemWhere = require('../src/assistant/itemwhere.js'); } catch (e) { ItemWhere = new Proxy({}, { get: () => { throw new Error('src/assistant/itemwhere.js missing'); } }); }
test('item answers: places with how they are got', () => inEnglish(() => {
  const w = load('white'), fr = load('firered');
  let a = ItemWhere.answer(w, loadItems('white'), ['TM78']);
  assert.strictEqual(a.decision, 'TM78 (Bulldoze) in White: prize for beating Clay (Gym 5 · Driftveil City · Quake Badge)');
  a = ItemWhere.answer(w, loadItems('white'), ['Bicycle']);
  assert.ok(a.decision.startsWith('Bicycle in White: Nimbasa City, a gift'), a.decision);
  assert.ok(a.reasons.some(r => r.includes('Day-Care Man')), a.reasons.join(' | '));
  a = ItemWhere.answer(fr, loadItems('firered'), ['Moon Stone']);
  assert.ok(/^Moon Stone in FireRed: Mt\. Moon/.test(a.decision), a.decision);
  assert.ok(a.reasons.length <= 5 && (a.reasons.length < 5 || /\+\d+ more/.test(a.reasons[4])), a.reasons.join(' | '));
  // a prize from one of several people: the gym of the one this game's boss list has; each game its own leader
  assert.strictEqual(ItemWhere.answer(w, loadItems('white'), ['TM83']).decision, 'TM83 (Work Up) in White: prize for beating Cilan, Chili or Cress (Gym 1 · Striaton City · Trio Badge)');
  assert.ok(ItemWhere.answer(w, loadItems('white'), ['TM82']).decision.includes('prize for beating Iris (Gym 8'));
  assert.ok(ItemWhere.answer(load('emerald'), loadItems('emerald'), ['TM03']).decision.includes('prize for beating Juan (Gym 8'));
  // a one-game note inside a held list: Ultra Sun keeps the Pokémon that has no note
  assert.ok(/held by wild Grimer/.test(ItemWhere.answer(load('ultra-sun'), loadItems('ultra-sun'), ['Black Sludge']).decision));
}));
test('item answers: not here, newer, no TM, TR, not loaded', () => inEnglish(() => {
  const fr = load('firered'), sw = load('sword');
  assert.strictEqual(ItemWhere.answer(fr, loadItems('firered'), ['Dusk Stone']).decision, "There's no Dusk Stone in FireRed: it came in Gen 4.");
  assert.strictEqual(ItemWhere.answer(fr, loadItems('firered'), ['TM78']).decision, 'FireRed has no TM78.');
  assert.strictEqual(ItemWhere.answer(sw, loadItems('sword'), ['TR01']).decision, "TR places aren't covered yet.");
  assert.ok(/aren't loaded/.test(ItemWhere.answer(fr, null, ['Leftovers']).decision));
  const lg = load('lets-go-pikachu');
  assert.strictEqual(ItemWhere.answer(lg, loadItems('lets-go-pikachu'), ['Leftovers']).decision, lg.name + " has no held items: Pokémon can't hold items there.");
  assert.ok(ItemWhere.answer(fr, loadItems('firered'), ['Old Rod', 'Good Rod', 'Super Rod']).decision.startsWith('In FireRed:'));
}));
test('item answers in Vietnamese', () => {
  const a = ItemWhere.answer(load('white'), loadItems('white'), ['TM78']);
  assert.strictEqual(a.decision, 'TM78 (Bulldoze) trong White: phần thưởng khi thắng Clay (Gym 5 · Driftveil City · Quake Badge)');
  // the words of a stored list are said in Vietnamese: "wild", "and", "or" (names stay English)
  const sea = ItemWhere.answer(load('sun'), loadItems('sun'), ['Deep Sea Scale']).decision;
  assert.ok(sea.includes('Chinchou và Relicanth hoang dã cầm sẵn') && !/\bwild\b|\band\b/.test(sea), sea);
  const tm83 = ItemWhere.answer(load('white'), loadItems('white'), ['TM83']).decision;
  assert.ok(tm83.includes('thắng Cilan, Chili hoặc Cress (Gym 1'), tm83);
  const tm04 = ItemWhere.answer(load('emerald'), loadItems('emerald'), ['TM04']).decision;
  assert.ok(tm04.includes('thắng Tate & Liza (Gym 7'), tm04);
  inEnglish(() => assert.ok(ItemWhere.answer(load('sun'), loadItems('sun'), ['Deep Sea Scale']).decision.includes('held by wild Chinchou and wild Relicanth')));
});

test('understand: item questions', () => {
  const w = load('white'), fr = load('firered'), P = (d, q) => Understand.parse(d, q, {});
  const is = (d, q, items) => { const p = P(d, q); assert.strictEqual(p.kind, 'itemwhere', q); assert.deepStrictEqual(p.items, items, q); };
  is(w, 'where is TM78', ['TM78']);
  // an item named without a where word, beside a Pokémon or another kind's words, is not a where question
  const eq = mv(w, 'Earthquake');
  for (const q of ['should excadrill learn tm earthquake', 'should excadrill learn tm26', 'excadrill có nên học tm26 không']) {
    const p = P(w, q);
    assert.ok(p.kind !== 'itemwhere', q + ' → ' + p.kind);
    assert.strictEqual(p.move, eq, q + ': the TM is its move');
  }
  for (const q of ['excadrill leftovers or life orb', 'does munna need a moon stone', 'onix metal coat', 'kings rock poliwhirl'])
    assert.ok(P(w, q).kind !== 'itemwhere', q + ' → ' + P(w, q).kind);
  assert.strictEqual(P(w, 'fire stone').kind, 'itemwhere', 'an item alone is still where to get it');
  // everyday words are not item names: "hardest one" is not Hard Stone, "everyone" is not Everstone
  for (const q of ['which boss is the hardest one', 'where is the hardest one', 'is everyone ready'])
    assert.deepStrictEqual(P(w, q).items, [], q);
  is(w, 'where do i get leftover', ['Leftovers']);
  is(load('lets-go-pikachu'), 'leftovers ở đâu', ['Leftovers']);
  is(w, 'where is the choise scarf', ['Choice Scarf']);
  is(w, 'where do I get TM Bulldoze', ['TM78']);
  is(w, 'tm của bulldoze ở đâu', ['TM78']);
  is(w, 'where to get the move bulldoze', ['TM78']);
  is(fr, 'where is the good rod', ['Good Rod']);
  is(w, 'lấy xe đạp ở đâu', ['Bicycle']);
  is(fr, 'where can i find a fire stone', ['Fire Stone']);
  is(fr, 'thunderstone ở đâu', ['Thunder Stone']);
  is(fr, 'đá mặt trăng kiếm ở đâu', ['Moon Stone']);
  is(fr, 'cần câu ở đâu', ['Old Rod', 'Good Rod', 'Super Rod']);
  is(w, 'cần câu ở đâu', ['Super Rod']);   // Black/White have only the Super Rod
  is(load('ruby'), 'where do i get a bike', ['Mach Bike', 'Acro Bike']);
  is(fr, 'where do i get leftovers', ['Leftovers']);
  assert.strictEqual(P(fr, 'leftovers cầm cho ai').kind, 'item');
  assert.strictEqual(P(w, 'what should pikachu hold').kind, 'item');
  assert.strictEqual(P(w, 'where is pikachu').kind, 'catch');
  assert.deepStrictEqual(P(w, 'where is pikachu').items, []);
});

test('app strings: every t() key in page.html exists in EN and VI, and every EN key has a VI twin', () => {
  const I18n = require('../src/i18n.js');
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'page.html'), 'utf8');
  const used = new Set();
  for (const m of src.matchAll(/\bt\(\s*['"`]([A-Za-z0-9_.]+)['"`]/g)) used.add(m[1]);
  for (const k of [...used]) if (k.endsWith('.')) used.delete(k);   // built dynamically, e.g. t('look.' + k)
  for (const m of src.matchAll(/data-i18n(?:-attr)?="([^"]+)"/g)) m[1].split(';').forEach(p => used.add(p.includes(':') ? p.split(':')[1] : p));
  const missing = [...used].filter(k => !(k in I18n.EN) || !(k in I18n.VI));
  assert.deepStrictEqual(missing, [], 'keys used but missing in EN or VI');
  const noVi = Object.keys(I18n.EN).filter(k => !(k in I18n.VI));
  assert.deepStrictEqual(noVi, [], 'EN keys without a VI twin');
  const noEn = Object.keys(I18n.VI).filter(k => !(k in I18n.EN));
  assert.deepStrictEqual(noEn, [], 'VI keys without an EN twin');
});

test('app strings: no dropped key is left behind', () => {
  const I18n = require('../src/i18n.js');
  for (const k of ['bosses.note', 'search.more', 'search.none', 'detail.types']) assert.ok(!(k in I18n.EN) && !(k in I18n.VI), k + ' should be gone');
});

let failed = 0;
(async () => {
  for (const [name, fn] of tests) {
    try { await fn(); console.log('ok   ', name); }
    catch (e) { failed++; console.log('FAIL ', name, '\n     ', e.message.split('\n').join('\n      ')); }
  }
  console.log(`\n${tests.length - failed}/${tests.length} passed`);
  process.exit(failed ? 1 : 0);
})();
