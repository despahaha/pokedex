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
/* index of a move in a game's move list, by its English name */
function mv(data, name) {
  const i = data.moves.findIndex(m => m[0] === name);
  if (i < 0) throw new Error(`${name} is not in ${data.name}`);
  return i;
}

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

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

let failed = 0;
for (const [name, fn] of tests) {
  try { fn(); console.log('ok   ', name); }
  catch (e) { failed++; console.log('FAIL ', name, '\n     ', e.message.split('\n').join('\n      ')); }
}
console.log(`\n${tests.length - failed}/${tests.length} passed`);
process.exit(failed ? 1 : 0);
