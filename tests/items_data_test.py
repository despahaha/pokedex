"""Checks the per-game Items list in data/items-<game>-<hash>.json (built by src/build.py).
Plain asserts; prints PASS / FAIL / SKIP per test and exits non-zero on any FAIL.
"""
import glob, json, os, re, sys, traceback

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'src'))
sys.dont_write_bytecode = True


class Skip(Exception): pass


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


def test_bag_items_present():
    for k in games(): assert entry(k, 'Rare Candy')['k'] == 'bag', k
    assert entry('white', 'Ability Capsule') is None and entry('x', 'Ability Capsule')


def test_exp_share_kind_by_generation():
    assert entry('black', 'Exp. Share')['k'] == 'held'
    assert entry('x', 'Exp. Share')['k'] == 'key'
    assert entry('red', 'Exp. All')['k'] == 'key'


def test_kind_and_text_by_generation_mechanism():  # the resolver Task 2's table relies on, with a made-up table
    from items import resolve
    t = {'X': dict(kind='held', since=2, en='a', vi='A', kind_by_gen=[(6, 'key')], gens=[(5, 'b', 'B')]),
         'Y': dict(kind='bag', since=3, until=5, en='c', vi='C'),
         'Z': dict(kind='evolution', since=2, en='z', vi='Z', held=('h', 'H'), held_until=2)}
    assert resolve('Z', 2, t)['held'] == ('h', 'H') and 'held' not in resolve('Z', 3, t)
    assert resolve('X', 1, t) is None
    assert resolve('X', 4, t) == {'kind': 'held', 'en': 'a', 'vi': 'A'}
    assert resolve('X', 5, t) == {'kind': 'held', 'en': 'b', 'vi': 'B'}
    assert resolve('X', 6, t) == {'kind': 'key', 'en': 'b', 'vi': 'B'}
    assert resolve('Y', 5, t) and resolve('Y', 6, t) is None and resolve('Y', 2, t) is None


def _ids():
    import csv
    d = os.path.join(ROOT, 'src', 'data')
    names = {r['item_id']: r['name'] for r in csv.DictReader(open(os.path.join(d, 'item_names.csv'), encoding='utf-8')) if r['local_language_id'] == '9'}
    gens = {}
    for r in csv.DictReader(open(os.path.join(d, 'item_game_indices.csv'), encoding='utf-8')):
        gens.setdefault(r['item_id'], set()).add(int(r['generation_id']))
    return {v: k for k, v in names.items()}, gens


def test_wing_aliases_map_to_one_pokeapi_item():
    from items import canon, pokeapi_name, shown_name
    ids, gens = _ids()
    assert ids['Health Feather'] == '606'
    assert pokeapi_name('Health Wing') == pokeapi_name('Health Feather') == 'Health Feather'
    assert canon('Pretty Feather') == 'Pretty Wing' and canon('Pretty Wing') == 'Pretty Wing' and canon('Rare Candy') == 'Rare Candy'
    assert shown_name('Health Feather', 5) == 'Health Wing' and shown_name('Health Wing', 7) == 'Health Wing'
    assert shown_name('Health Wing', 8) == 'Health Feather'
    assert 5 in gens['606'] and 8 in gens['606']


def test_bag_list_mechanism_with_injected_sentences():
    from items import bag_list
    ids, gens = _ids()
    t = {'Exp. All': dict(kind='bag', since=1, until=1, en='a', vi='A', kind_by_gen=[(1, 'key')]),
         'Health Wing': dict(kind='bag', since=5, en='w', vi='W'),
         'Rare Candy': dict(kind='bag', since=1, en='c', vi='C')}
    rows = lambda key, gen, no=False: {r['n']: r for r in bag_list(key, gen, no, ids, gens, t)[0]}
    assert rows('red', 1)['Exp. All']['k'] == 'key'                 # present in Red, resolved kind kept
    assert 'Exp. All' not in rows('gold', 2) and 'Exp. All' not in rows('white', 5)
    assert 'Health Wing' in rows('white', 5) and 'Health Feather' not in rows('white', 5)
    assert 'Health Feather' in rows('sword', 8) and 'Health Wing' not in rows('sword', 8)
    assert rows('white', 5)['Health Wing']['en'] == 'w'            # the sentence is written once
    assert 'Health Wing' not in rows('red', 1)                      # not in the game's generation
    assert 'Rare Candy' in rows('lets-go-eevee', 7, True) and 'Health Wing' not in rows('lets-go-eevee', 7, True)
    left = bag_list('sword', 8, False, ids, gens, t)[1]
    assert 'Health Feather' not in left and 'Exp. All' in left
    assert 'Health Wing' in bag_list('red', 1, False, ids, gens, t)[1]


def test_wings_not_left_out_by_name():
    # in the built game, no Wing/Feather is dropped for lack of a PokeAPI name (they are unlisted only for want of a sentence)
    ids, gens = _ids()
    from items import bag_list
    assert not [n for n in bag_list('white', 5, False, ids, gens)[1] if 'Wing' in n or 'Feather' in n]
    assert not [n for n in bag_list('sword', 8, False, ids, gens)[1] if 'Feather' in n]
    assert 'Exp. All' not in bag_list('red', 1, False, ids, gens)[1]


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


def _texts():
    """(item, where, en, vi) for every sentence in LOOKUP: the base one, each generation variant and the held part."""
    from items import LOOKUP
    for name, e in LOOKUP.items():
        if e.get('en'): yield name, 'base', e['en'], e['vi']
        for g, en, vi in e.get('gens', []): yield name, 'gen %d' % g, en, vi
        if e.get('held'): yield name, 'held', e['held'][0], e['held'][1]


def test_sentences_are_short():
    n = 0
    for name, where, en, vi in _texts():
        n += 1
        assert en and vi and '\n' not in en + vi, (name, where)
        assert len(en) <= 110, (name, where, len(en), en)
        assert len(vi) <= 130, (name, where, len(vi), vi)
    assert n > 150, n


def test_no_copied_prose():
    import csv
    from items import pokeapi_name
    d = os.path.join(ROOT, 'src', 'data')
    ids, _ = _ids()
    prose = {}
    for r in csv.DictReader(open(os.path.join(d, 'item_prose.csv'), encoding='utf-8')):
        if r['local_language_id'] == '9':
            prose[r['item_id']] = [' '.join(x.lower().split()) for x in (r['short_effect'], r['effect']) if x]
    alias = {'Up-Grade': 'Upgrade'}
    checked = 0
    for name, where, en, _ in _texts():
        pid = ids.get(alias.get(name, pokeapi_name(name))) or ids.get(name.replace("'", '\u2019'))
        if pid is None or pid not in prose: continue
        checked += 1
        low = ' '.join(en.lower().split())
        for p in prose[pid]:
            assert low != p, (name, where, en)
            for i in range(max(0, len(low) - 24)):
                assert low[i:i + 25] not in p, (name, where, en, low[i:i + 25])
    assert checked > 150, checked


def test_gen_variants_differ():
    assert entry('black', 'Exp. Share')['en'] != entry('x', 'Exp. Share')['en']
    assert entry('ruby', 'HP Up')['en'] != entry('sword', 'HP Up')['en'] != entry('red', 'HP Up')['en']
    assert entry('gold', 'Dragon Fang')['en'] != entry('ruby', 'Dragon Fang')['en']
    assert entry('ruby', 'Escape Rope')['k'] == 'bag' and entry('sword', 'Escape Rope')['k'] == 'key'
    assert entry('ruby', 'Escape Rope')['en'] != entry('sword', 'Escape Rope')['en']
    assert entry('ruby', 'Mental Herb')['en'] != entry('white', 'Mental Herb')['en']


def test_game_specific_rules():
    assert entry('red', 'Exp. Share') is None and entry('sword', 'Exp. Share') is None
    assert entry('gold', 'Dragon Scale').get('held') and 'held' not in entry('ruby', 'Dragon Scale')
    assert entry('heartgold', 'Itemfinder') is None and entry('heartgold', 'Dowsing Machine')
    assert entry('crystal', 'Itemfinder') and entry('crystal', 'Dowsing Machine') is None
    assert entry('red', 'Helix Fossil') and entry('ruby', 'Helix Fossil') is None and entry('sword', 'Helix Fossil') is None
    assert entry('ruby', 'Root Fossil') and entry('firered', 'Root Fossil') is None
    for k in ('lets-go-pikachu', 'lets-go-eevee'):
        names = {e['n'] for e in load(k)['list'] if e['k'] in ('bag', 'key')}
        assert 'Rare Candy' in names and 'HP Up' not in names and 'Old Amber' in names, (k, names)
    assert entry('platinum', 'Red Shard')['en'] != entry('emerald', 'Red Shard')['en']


def test_vietnamese_wording():                  # who gets hurt must be clear
    from items import LOOKUP
    vi = LOOKUP['Black Sludge']['vi']
    assert 'Độc' in vi and 'Pokémon khác' not in vi, vi
    assert 'đối thủ' in LOOKUP['Rocky Helmet']['vi'], LOOKUP['Rocky Helmet']['vi']


def test_every_listed_item_has_text():           # machines are not in the list; every other item has both texts
    for k in games():
        bad = [e['n'] for e in load(k)['list'] if not (e.get('en') and e.get('vi'))]
        assert not bad, (k, bad)


def test_ask_gen2_dragon_boost_is_dragon_scale():   # Gen II bug: Dragon Fang does nothing, Dragon Scale boosts Dragon
    for k in ('gold', 'silver', 'crystal'):
        f = [p for p in glob.glob(os.path.join(ROOT, 'data', k + '-*.json')) if re.match(r'.*/' + k + r'-[0-9a-f]{10}\.json$', p)]
        items = {i[0]: i for i in json.load(open(f[0], encoding='utf-8'))['items']}
        assert 'Dragon Fang' not in items and items['Dragon Scale'][1] == 'boost', (k, sorted(items))
    f = [p for p in glob.glob(os.path.join(ROOT, 'data', 'ruby-*.json')) if re.match(r'.*/ruby-[0-9a-f]{10}\.json$', p)]
    items = {i[0] for i in json.load(open(f[0], encoding='utf-8'))['items']}
    assert 'Dragon Fang' in items and 'Dragon Scale' not in items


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
