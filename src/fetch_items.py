"""Fetches where to get the important items of every supported game and writes src/item_places.json.

Source: Bulbapedia (https://bulbapedia.bulbagarden.net), each item's own page: the "Acquisition" table of an item, the
per-game rows of a TM or HM. Bulbapedia's text is under CC BY-NC-SA 2.5; the stored file says so.

Run from the repository root:  python3 src/fetch_items.py  [--cache DIR]
--cache keeps the downloaded pages in DIR and reuses them on the next run (handy while editing).
Python 3 standard library only. Pages are fetched one per second through the MediaWiki API.

The app never contacts Bulbapedia: build.py reads the stored file.
"""
import collections, json, os, re, sys, time, urllib.parse, urllib.request

SRC = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SRC)
sys.dont_write_bytecode = True   # do not leave src/__pycache__ behind

API = 'https://bulbapedia.bulbagarden.net/w/api.php'
AGENT = 'pokedex-build/1.0'   # a plain agent: Cloudflare turns away one with spaces or accents

# ---------------------------------------------------------------- game codes
# Bulbapedia's {{gameabbrevN|CODE}} and {{sup/N|CODE}}: the same letter means different games in different
# generations (S is Silver, Sapphire or Sun), so codes are looked up with their generation. Codes for games the app
# doesn't have map to nothing.
_G = {
    1: {'RB': 'red blue', 'RBY': 'red blue yellow', 'RGBY': 'red blue yellow', 'RGB': 'red blue', 'R': 'red', 'B': 'blue',
        'Y': 'yellow'},
    2: {'GS': 'gold silver', 'GSC': 'gold silver crystal', 'G': 'gold', 'S': 'silver', 'C': 'crystal'},
    3: {'RS': 'ruby sapphire', 'RuSa': 'ruby sapphire', 'RSE': 'ruby sapphire emerald', 'RuSaEm': 'ruby sapphire emerald',
        'R': 'ruby', 'Ru': 'ruby', 'S': 'sapphire', 'Sa': 'sapphire', 'E': 'emerald', 'Em': 'emerald',
        'FRLG': 'firered leafgreen', 'FR': 'firered', 'LG': 'leafgreen',
        'RSEFRLG': 'ruby sapphire emerald firered leafgreen', 'FRLGE': 'firered leafgreen emerald'},
    4: {'DP': 'diamond pearl', 'DPPt': 'diamond pearl platinum', 'D': 'diamond', 'P': 'pearl', 'Pt': 'platinum',
        'HGSS': 'heartgold soulsilver', 'HG': 'heartgold', 'SS': 'soulsilver', 'PtHGSS': 'platinum heartgold soulsilver',
        'DPPtHGSS': 'diamond pearl platinum heartgold soulsilver', 'DPHGSS': 'diamond pearl heartgold soulsilver'},
    5: {'BW': 'black white', 'BlWh': 'black white', 'B2W2': 'black-2 white-2', 'Bl2Wh2': 'black-2 white-2',
        'BWB2W2': 'black white black-2 white-2', 'BlWhBl2Wh2': 'black white black-2 white-2',
        'B': 'black', 'Bl': 'black', 'W': 'white', 'Wh': 'white', 'B2': 'black-2', 'Bl2': 'black-2', 'W2': 'white-2',
        'Wh2': 'white-2', 'BB2': 'black black-2', 'BlBl2': 'black black-2', 'WW2': 'white white-2', 'WhWh2': 'white white-2'},
    6: {'XY': 'x y', 'X': 'x', 'Y': 'y', 'ORAS': 'omega-ruby alpha-sapphire', 'OR': 'omega-ruby', 'AS': 'alpha-sapphire',
        'XYORAS': 'x y omega-ruby alpha-sapphire'},
    7: {'SM': 'sun moon', 'S': 'sun', 'Su': 'sun', 'M': 'moon', 'Mo': 'moon', 'USUM': 'ultra-sun ultra-moon',
        'US': 'ultra-sun', 'UM': 'ultra-moon', 'SMUSUM': 'sun moon ultra-sun ultra-moon', 'SUS': 'sun ultra-sun',
        'MUM': 'moon ultra-moon', 'PE': 'lets-go-pikachu lets-go-eevee', 'P': 'lets-go-pikachu', 'E': 'lets-go-eevee',
        'SMUSUMPE': 'sun moon ultra-sun ultra-moon lets-go-pikachu lets-go-eevee'},
    8: {'SwSh': 'sword shield', 'Sw': 'sword', 'Sh': 'shield', 'SwShBDSP': 'sword shield', 'SwShBDSPLA': 'sword shield',
        'SwShLA': 'sword shield'},
}
CODES = {(g, c): v.split() for g, codes in _G.items() for c, v in codes.items()}
DLC = {'IA': 'Isle of Armor', 'CT': 'Crown Tundra'}

ABBR = re.compile(r'\{\{gameabbrev(\d|ss)\|([^}|]+)\}\}')


def games_of(game_cell):
    """App game keys named in a table's game cell, in the order named."""
    out = []
    for g, code in ABBR.findall(game_cell):
        if g == 'ss': continue
        for k in CODES.get((int(g), code.strip()), []):
            if k not in out: out.append(k)
    return out


def gen_of(game_cell):
    m = re.search(r'\{\{gameabbrev(\d)\|', game_cell)
    return int(m.group(1)) if m else 0


def dlc_of(game_cell):
    """'Isle of Armor' / 'Crown Tundra' when the row is a Sword/Shield expansion's, else ''."""
    for g, code in ABBR.findall(game_cell):
        if code.strip() in DLC: return DLC[code.strip()]
    return ''


# ---------------------------------------------------------------- page structure
def core_section(wikitext):
    """The text under "In the core series games" up to the next level-2 heading, without the event distributions."""
    m = re.search(r'^==\s*In the core series games\s*==\s*$', wikitext, re.M)
    if not m: return ''
    rest = wikitext[m.end():]
    n = re.search(r'^==[^=].*==\s*$', rest, re.M)
    core = rest[:n.start()] if n else rest
    d = re.search(r'^=+[^=\n]*Distribution[^=\n]*=+\s*$', core, re.M)
    return core[:d.start()] if d else core


def split_top(s, seps='|'):
    """Split at the given characters, but not inside {{ }}, [[ ]], ( ) or an HTML tag."""
    parts, cur, depth, i = [], '', 0, 0
    while i < len(s):
        two = s[i:i + 2]
        if two in ('{{', '[['): depth += 1; cur += two; i += 2; continue
        if two in ('}}', ']]'): depth -= 1; cur += two; i += 2; continue
        c = s[i]
        if c == '<':  # an HTML tag such as </sup> is never split
            j = s.find('>', i)
            if j > i: cur += s[i:j + 1]; i = j + 1; continue
        if c == '(': depth += 1
        elif c == ')': depth -= 1
        if c in seps and depth <= 0: parts.append(cur); cur = ''
        else: cur += c
        i += 1
    parts.append(cur)
    return parts


def table_rows(core):
    """(game cell, place cells, kind) for each row: kind 'ia' (cells: finite, repeatable), 'key' (one cell),
    'tm' (place, buy, sell), 'hm' (place, badge)."""
    rows = []
    for m in re.finditer(r'\{\{ItemAvailability/(key)?head\|[^}]*\}\}', core):
        end = core.find('\n|}', m.end())
        body = core[m.end():end if end >= 0 else len(core)]
        for chunk in re.split(r'\n\|-[^\n]*', body):
            cells = [l[1:].strip() for l in chunk.split('\n') if l.startswith('|') and not l.startswith(('|-', '|}'))]
            if len(cells) >= 2 and ABBR.search(cells[0]):
                rows.append((cells[0], cells[1:], 'key' if m.group(1) else 'ia'))
    for m in re.finditer(r'^\{\{(TM|HM)table/row\|(.*)\}\}\s*$', core, re.M):
        parts = split_top(m.group(2))
        rows.append((parts[0], parts[1:4] if m.group(1) == 'TM' else parts[1:3], m.group(1).lower()))
    return rows


def split_places(cell):
    """The places in one cell: line breaks first, then commas and slashes outside {{ }}, [[ ]] and ( )."""
    out = []
    for seg in re.split(r'<br\s*/?>|<hr\s*/?>', cell):
        seg = seg.strip()
        if not seg: continue
        # "Held by wild A, wild B, and wild C (5% chance each)" is one way, not three places
        # a held list is one way; a prize line is a list of people only with "or" or a slash ("A, B, or C", "A/B"),
        # else its commas part places ("Prize for defeating Morty, Battle Frontier")
        if LIST_HEAD.match(seg) and not seg.startswith('[[Route]]') and (
                'defeating' not in seg or len(split_top(seg, ',')) == 1 or re.search(r'\sor\s', seg)):
            out.append(seg); continue
        out += [p.strip() for p in split_top(seg, ',/') if p.strip()]
    return out


SUP = re.compile(r'\{\{sup/(\d)\|([^}|]+)\}\}')
# a list of names after one head ("Held by A, B and C", "Prize for defeating A or B", "Routes A and B"): one-game notes belong to one name
LIST_HEAD = re.compile(r"((?:'')?(?:Held by|(?:Prize|Reward) for defeating)\s+|\[\[Route\]\]s\s+)(.*)$", re.S)


def split_names(body):
    """The names of a list: at commas, slashes, "and" and "or" outside brackets and tags."""
    marked, depth, i = '', 0, 0
    while i < len(body):
        two = body[i:i + 2]
        if two in ('{{', '[['): depth += 1; marked += two; i += 2; continue
        if two in ('}}', ']]'): depth -= 1; marked += two; i += 2; continue
        c = body[i]
        if c == '<':
            j = body.find('>', i)
            if j > i: marked += body[i:j + 1]; i = j + 1; continue
        if c == '(': depth += 1
        elif c == ')': depth -= 1
        w = re.match(r'\s+(?:and|or)\s+', body[i:]) if depth <= 0 else None
        if w: marked += '\x00'; i += w.end(); continue
        marked += '\x00' if c in ',/' and depth <= 0 else c
        i += 1
    return [n.strip() for n in marked.split('\x00') if n.strip()]


def list_per_game(part, games, gen):
    """Game → the list rebuilt with the names that game has, or None when the part is no list."""
    m = LIST_HEAD.match(part.strip())
    if not m: return None
    head, body = m.group(1), m.group(2)
    note = ''
    n = re.search(r'\s*(\([^()]*\beach\b[^()]*\))\s*$', body)   # "(5% chance each)" is for every name
    if n: note, body = ' ' + n.group(1), body[:n.start()]
    names = split_names(body)
    if len(names) < 2: return None
    joiner = ' or ' if 'defeating' in head else ' and '
    out = {}
    for g in games:
        mine = [x for x in names if (lambda o: o is None or g in o)(only_games(re.sub(r'\([^()]*\)', '', x), gen))]
        if not mine: continue
        h = '[[Route]] ' if head.startswith('[[Route]]') and len(mine) == 1 else head
        out[g] = h + (mine[0] if len(mine) == 1 else ', '.join(mine[:-1]) + joiner + mine[-1]) + note
    return out


def only_games(part, gen):
    """The app games a one-game note ({{sup/5|W}}) limits the part to, or None when it has none."""
    found = SUP.findall(part)
    if not found: return None
    out = set()
    for g, code in found:
        out.update(CODES.get((int(g), code.strip()), []))
    return out


# ---------------------------------------------------------------- wiki text to plain text
NOT_COVERED = re.compile(r'japan|jp only|e-reader|event|transfer|dream radar|pok[eé]walker|dream world|global link|'
                         r'mystery gift|serial code|pok[eé]mon home|pok[eé]mon go', re.I)
FIRST = {'kal', 'p', 'tc', 'a', 'm', 'i', 'si', 'jo', 'ka', 'al', 'gal', 'ga', 'obp', 'gdis', 'steven', 'ho', 'e', 'pkmn2', 'rtn',
         'jo2', 'hoenn', 'kanto', 'ra', 'player2'}
NOTHING = {'dotw', 'sup/t', 'sup/s', 'tt*', 'gameabbrevss'}
DROPS = collections.Counter()   # parts left out, by reason (the report of a run)


def _template(inner):
    args = [a.strip() for a in split_top(inner)]
    name, pos = args[0], [a for a in args[1:] if not re.match(r'^\w+\s*=', a)]
    low = name.lower()
    a1 = pos[0] if pos else ''
    if low.startswith('sup/') or low.startswith('gameabbrev') or low in NOTHING: return ''
    if low == 'rt': return 'Route ' + a1
    if low == 'dl' or low == 'color2': return pos[-1] if pos else ''
    if low == 'wild': return 'wild ' + a1
    if low == 'pkmn': return pos[-1] if pos else ''
    if low == 'prof': return 'Professor ' + a1
    if low == 'badge': return a1 + ' Badge'
    if low == 'safari': return 'Safari Zone'
    if low == 'player': return 'the player'
    if low == 't': return 'Team ' + a1
    if low == 'type': return a1 + '-type'
    if low == 'pdollar': return '₽'
    if low == 'ci': return a1 + ' City'
    if low == 'fb' or low == 'game': return pos[-1] if low == 'fb' else a1
    if low == 'watt': return a1 + ' W'
    if low == 'tt': return '' if a1 == '*' else a1
    if low in FIRST: return a1
    return None


def clean(part):
    """Plain text of one place, or None when it is about something the app doesn't cover or still holds unknown
    markup."""
    s = part
    if NOT_COVERED.search(s): DROPS['not covered'] += 1; return None
    if re.search(r'<sup>[^<]*(JP|Japan)[^<]*</sup>', s, re.I): DROPS['not covered'] += 1; return None
    s = re.sub(r'<sup>.*?</sup>', '', s)
    s = re.sub(r'\[\[(?:File|Image):[^\]]*\]\]', '', s)
    s = re.sub(r'\[\[([^\[\]|]*\|)?([^\[\]|]*)\]\]', r'\2', s)
    while True:
        m = re.search(r'\{\{([^{}]*)\}\}', s)
        if not m: break
        r = _template(m.group(1))
        if r is None:
            DROPS['template ' + split_top(m.group(1))[0].strip()] += 1
            return None
        s = s[:m.start()] + r + s[m.end():]
    s = s.replace("'''", '').replace("''", '')
    s = re.sub(r'<[^>]+>', '', s).replace('&nbsp;', ' ')
    if NOT_COVERED.search(s): DROPS['not covered'] += 1; return None
    s = re.sub(r'\s+', ' ', s).strip(' ,;')
    s = re.sub(r'\(\s*\)', '', s).strip()
    return s


# ---------------------------------------------------------------- how it is got
SHOP = re.compile(r'Mart|Department Store|Store|Shop|Market|Boutique')


def _note(text):
    """'Nimbasa City (from the Day-Care Man …)' → ('Nimbasa City', 'from the Day-Care Man …')."""
    if not text.endswith(')'): return text, ''
    depth = 0
    for i in range(len(text) - 1, -1, -1):
        if text[i] == ')': depth += 1
        elif text[i] == '(':
            depth -= 1
            if depth == 0:
                place = text[:i].strip()
                return (place, text[i + 1:-1].strip()) if place else (text, '')
    return text, ''


def _price(buy):
    """(₽ price, note): '₽10,000' → (10000, ''); '4000 C' / '4,000 Coins' → (0, '4000 coins'); '48 BP' → (0, '48 BP')."""
    b = clean(buy or '') or ''
    num = re.sub(r'[^\d]', '', b)
    if not num: return 0, ''
    if '₽' in b: return int(num), ''
    if re.search(r'\bBP\b|Battle Point', b): return 0, num + ' BP'
    if re.search(r'\bC\b|coin', b, re.I): return 0, num + ' coins'
    return 0, ''


def classify(text, kind, col, buy='', single=False):
    """[place, how, note, price, repeat] for one cleaned place; how is found, gift, prize, buy, held or other."""
    repeat = 1 if kind == 'ia' and col == 1 else 0
    m = re.match(r'(?:Prize|Reward) for defeating (.+)$', text)
    if m:
        who, note = _note(m.group(1))
        return [who, 'prize', note, 0, 0]
    m = re.match(r'Held by (.+)$', text)
    if m:
        who, note = _note(m.group(1))
        return [who, 'held', note, 0, repeat]
    place, note = _note(text)
    if note.lower().startswith('from ') or place.startswith('From ') or place.startswith('Gift'):
        return [place, 'gift', note, 0, repeat]
    if 'Pickup' in place: return [place, 'other', note, 0, repeat]
    if re.fullmatch(r'[\d,]+ (BP|Battle Points|coins|Coins|Poké Coupons|Pts\.?|W|Watts)', note): return [place, 'buy', note, 0, repeat]
    if kind == 'tm' and (single or SHOP.search(place)):
        price, pnote = _price(buy)
        if price or pnote: return [place, 'buy', note or pnote, price, 0]
    if re.match(r'Purchased?\b', place) and not re.search(r'Mom', place): return [place, 'buy', note, 0, repeat]
    return [place, 'found', note, 0, repeat]


def parse_page(wikitext):
    """Game key → the places to get the item there, in page order (each row's first column before its second)."""
    out = collections.OrderedDict()
    for game_cell, cells, kind in table_rows(core_section(wikitext)):
        games, gen, dlc = games_of(game_cell), gen_of(game_cell), dlc_of(game_cell)
        if not games: continue
        place_cols = cells[:1] if kind in ('tm', 'hm') else cells
        buy = cells[1] if kind == 'tm' and len(cells) > 1 else ''
        for col, cell in enumerate(place_cols):
            parts = split_places(cell)
            for part in parts:
                per_game = list_per_game(part, games, gen)
                if per_game is not None:
                    for g, text in per_game.items():
                        entry = classify(clean(text) or '', kind, col, buy, single=len(parts) == 1)
                        if not entry[0]: continue
                        if dlc: entry[2] = (entry[2] + '; ' if entry[2] else '') + dlc
                        places = out.setdefault(g, [])
                        if not any(p[0] == entry[0] and p[1] == entry[1] for p in places): places.append(entry)
                    continue
                only = only_games(part, gen)
                text = clean(part)
                if not text: continue
                entry = classify(text, kind, col, buy, single=len(parts) == 1)
                if dlc: entry[2] = (entry[2] + '; ' if entry[2] else '') + dlc
                for g in games:
                    if only is not None and g not in only: continue
                    places = out.setdefault(g, [])
                    if not any(p[0] == entry[0] and p[1] == entry[1] for p in places): places.append(list(entry))
    return dict(out)


# ---------------------------------------------------------------- which items
# held items beyond the ones the assistant suggests (src/items.py), and the key items that open a game up
HELD_EXTRA = ['Life Orb', 'Focus Sash', 'Focus Band', 'Expert Belt', 'Assault Vest', 'Rocky Helmet', 'Light Clay', 'Shell Bell',
              'Black Sludge', 'Toxic Orb', 'Flame Orb', 'Muscle Band', 'Wise Glasses', 'Big Root', 'White Herb', 'Mental Herb',
              'Power Herb', 'Bright Powder', 'Weakness Policy', 'Exp. Share', 'Amulet Coin', 'Macho Brace']
KEY_ITEMS = ['Bicycle', 'Mach Bike', 'Acro Bike', 'Rotom Bike', 'Old Rod', 'Good Rod', 'Super Rod', 'Fishing Rod', 'Itemfinder',
             'Dowsing Machine', 'Silph Scope', 'Poké Flute', 'Card Key', 'Lift Key', 'Secret Potion', 'Tea', 'Squirt Bottle',
             'Coin Case', 'S.S. Ticket', 'Basement Key', 'Clear Bell', 'Tidal Bell', 'Rainbow Wing', 'Silver Wing', 'Go-Goggles',
             'Devon Scope', 'Wailmer Pail', 'Sprayduck', 'Vs. Seeker', 'Poké Radar', 'Explorer Kit', 'Mega Ring', 'Z-Ring',
             'Dynamax Band', 'Gracidea']


# items whose plain title is a list of meanings on Bulbapedia: the item's own page(s)
PAGES = {'Black Belt': ['Black Belt (item)'], 'Card Key': ['Card Key (Kanto)', 'Card Key (Johto)'],
         'Basement Key': ['Basement Key (Johto)', 'Basement Key (Hoenn)']}


def _csv(name):
    import csv
    with open(os.path.join(SRC, 'data', name + '.csv'), encoding='utf-8') as f: return list(csv.DictReader(f))


def tm_label(vg, n):
    """The label of machine number n in a version group, as build.py names it (TRs are None: not covered)."""
    if vg == 'sword-shield': return 'TM%02d' % n if n < 100 else None
    return 'TM%02d' % n if n <= 100 else 'HM%02d' % (n - 100)


def item_list():
    """(name, kind, page title) of every item covered, kinds in the order tm, hm, evolution, held, key."""
    from games import GAMES
    from items import ITEMS
    vgs = {r['identifier']: r for r in _csv('version_groups')}
    ours = {vgs[g['vg']]['id'] for g in GAMES}
    last = max(int(vgs[g['vg']]['order']) for g in GAMES)
    order = {r['id']: int(r['order']) for r in vgs.values()}
    out, seen = [], set()
    def add(name, kind):
        if name and name not in seen: seen.add(name); out.append((name, kind, PAGES.get(name, [name])))
    vg_ident = {r['id']: r['identifier'] for r in vgs.values()}
    labels = sorted({tm_label(vg_ident[r['version_group_id']], int(r['machine_number'])) for r in _csv('machines')
                     if r['version_group_id'] in ours} - {None})
    for l in labels:
        if l.startswith('TM'): add(l, 'tm')
    for l in labels:
        if l.startswith('HM'): add(l, 'hm')
    # PokeAPI's spelling → the games' ("Upgrade" is Up-Grade in every game; a curly apostrophe is a plain one)
    fix = lambda n: {'Upgrade': 'Up-Grade'}.get(n, n).replace('\u2019', "'")
    name = {r['item_id']: fix(r['name']) for r in _csv('item_names') if r['local_language_id'] == '9'}
    evo = set()
    for r in _csv('pokemon_evolution'):
        if order.get(r['version_group_id'], 99) > last: continue
        for f in ('trigger_item_id', 'held_item_id'):
            if r[f]: evo.add(name.get(r[f]))
    for n in sorted(x for x in evo if x): add(n, 'evolution')
    for n in [it['name'] for it in ITEMS] + HELD_EXTRA: add(n, 'held')
    for n in KEY_ITEMS: add(n, 'key')
    return out


# ---------------------------------------------------------------- fetching
def fetch(title, cache=None):
    """The wikitext of a page (following redirects), from the cache directory when it has it."""
    path = cache and os.path.join(cache, re.sub(r'[^\w.-]', '_', title) + '.json')
    if path and os.path.exists(path):
        with open(path, encoding='utf-8') as f: return json.load(f)['parse']['wikitext']['*']
    url = API + '?' + urllib.parse.urlencode({'action': 'parse', 'page': title, 'prop': 'wikitext', 'format': 'json', 'redirects': 1})
    for attempt in range(3):
        try:
            time.sleep(1)
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': AGENT}), timeout=60) as r:
                body = r.read().decode('utf-8')
            break
        except Exception:
            if attempt == 2: raise
            time.sleep(5)
    data = json.loads(body)
    if 'parse' not in data: return ''
    if path:
        os.makedirs(cache, exist_ok=True)
        with open(path, 'w', encoding='utf-8') as f: f.write(body)
    return data['parse']['wikitext']['*']


def main():
    from games import GAMES
    vgs = {r['identifier']: r for r in _csv('version_groups')}
    gen = {g['key']: int(vgs[g['vg']]['generation_id']) for g in GAMES}
    cache = sys.argv[sys.argv.index('--cache') + 1] if '--cache' in sys.argv else None
    items, empty = {}, []
    todo = item_list()
    for i, (name, kind, pages) in enumerate(todo):
        games = {}
        for page in pages:
            for g, p in parse_page(fetch(page, cache)).items():
                if g in gen: games.setdefault(g, []).extend(p)
        if not games: empty.append(name)
        items[name] = {'kind': kind, 'since': min((gen[g] for g in games), default=0), 'games': games}
        print('%3d/%d %-16s %2d games' % (i + 1, len(todo), name, len(games)), file=sys.stderr)
    out = {'source': 'Bulbapedia (bulbapedia.bulbagarden.net), CC BY-NC-SA 2.5; fetched by src/fetch_items.py',
           'fetched': time.strftime('%Y-%m-%d'), 'items': items}
    with open(os.path.join(SRC, 'item_places.json'), 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    print('pages: %d, with no rows for the app\'s games: %d %s' % (len(todo), len(empty), empty), file=sys.stderr)
    print('parts left out: %s' % dict(DROPS.most_common()), file=sys.stderr)


if __name__ == '__main__':
    main()
