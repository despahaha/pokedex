"""Checks the per-game Items list in data/items-<game>-<hash>.json (built by src/build.py).
Plain asserts; prints PASS / FAIL / SKIP per test and exits non-zero on any FAIL.
A test that needs the sentences Task 2 writes calls need_task2() and is SKIPped until then."""
import glob, json, os, re, sys, traceback

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'src'))
sys.dont_write_bytecode = True


class Skip(Exception): pass


def need_task2(): raise Skip('needs Task 2 sentences')


FILES = {}
for p in glob.glob(os.path.join(ROOT, 'data', 'items-*.json')):
    m = re.match(r'items-(.+)-[0-9a-f]{10}\.json$', os.path.basename(p))
    if m: FILES[m.group(1)] = p


def games(): return sorted(FILES)


def load(key): return json.load(open(FILES[key], encoding='utf-8'))


def entry(key, name):
    return next((e for e in load(key)['list'] if e['n'] == name), None)


def test_every_entry_has_both_languages():
    keys = games()
    assert len(keys) == 32, len(keys)
    for k in keys:
        d = load(k)
        assert d['v'] == 2 and 'list' in d, k
        for e in d['list']:
            assert e['k'] in ('evolution', 'held', 'key', 'bag'), (k, e)
            if e['k'] == 'evolution':
                assert bool(e.get('en')) == bool(e.get('vi')), (k, e)
            else:
                assert e.get('en') and e.get('vi'), (k, e)
            if 'held' in e: assert e['held'].get('en') and e['held'].get('vi'), (k, e)


def test_bag_items_present():                       # Rare Candy has no sentence before Task 2
    need_task2()
    for k in games(): assert entry(k, 'Rare Candy')['k'] == 'bag', k
    assert entry('white', 'Ability Capsule') is None and entry('x', 'Ability Capsule')


def test_exp_share_kind_by_generation():
    need_task2()
    assert entry('black', 'Exp. Share')['k'] == 'held'
    assert entry('x', 'Exp. Share')['k'] == 'key'
    assert entry('red', 'Exp. All')['k'] == 'key'


def test_kind_and_text_by_generation_mechanism():  # the resolver Task 2's table relies on, with a made-up table
    from items import resolve
    t = {'X': dict(kind='held', since=2, en='a', vi='A', kind_by_gen=[(6, 'key')], gens=[(5, 'b', 'B')]),
         'Y': dict(kind='bag', since=3, until=5, en='c', vi='C')}
    assert resolve('X', 1, t) is None
    assert resolve('X', 4, t) == {'kind': 'held', 'en': 'a', 'vi': 'A'}
    assert resolve('X', 5, t) == {'kind': 'held', 'en': 'b', 'vi': 'B'}
    assert resolve('X', 6, t) == {'kind': 'key', 'en': 'b', 'vi': 'B'}
    assert resolve('Y', 5, t) and resolve('Y', 6, t) is None and resolve('Y', 2, t) is None


def test_no_held_in_red_or_lets_go():
    for k in ('red', 'blue', 'yellow', 'lets-go-pikachu', 'lets-go-eevee'):
        bad = [e['n'] for e in load(k)['list'] if e['k'] == 'held' or 'held' in e]
        assert not bad, (k, bad)
    assert any(e['k'] == 'held' for e in load('white')['list'])      # and Gen II+ games do have them


def test_leaf_stone_evolves_pansage_in_white():   # present (without a sentence) and its pair is structural
    e = entry('white', 'Leaf Stone')
    assert e and e['k'] == 'evolution' and [511, 512] in e['evo'], e


def test_metal_coat_has_both_uses():
    e = entry('gold', 'Metal Coat')
    assert e['k'] == 'evolution' and [95, 208] in e['evo'], e
    assert e['held']['en'] and e['held']['vi'], e


def test_places_unchanged():
    d = load('white')
    assert isinstance(d['items']['TM26'], list) and d['items']['TM26']


def test_items_only_where_they_exist():
    assert entry('red', 'Metal Coat') is None and entry('gold', 'Eviolite') is None
    assert entry('white', 'Eviolite') and entry('white', 'Pixie Plate') is None


if __name__ == '__main__':
    fails = 0
    for name, fn in sorted((n, f) for n, f in globals().items() if n.startswith('test_')):
        try:
            fn(); print('PASS', name)
        except Skip as s:
            print('SKIP', name, '-', s)
        except Exception:
            fails += 1; print('FAIL', name); traceback.print_exc(limit=2)
    sys.exit(1 if fails else 0)
