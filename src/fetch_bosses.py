"""Fetches the boss trainers of every supported game and writes src/bosses/<version-group>.json.

Source: Pokémon Database (https://pokemondb.net), the "Gym Leaders & Elite Four" page of each
game (Sun/Moon and Ultra Sun/Ultra Moon: "Kahunas & Elite Four"; Sword/Shield: "Gym Leaders").

Run from the repository root:  python3 src/fetch_bosses.py  [--cache DIR]
--cache keeps the downloaded pages in DIR and reuses them on the next run (handy while editing).
Python 3 standard library only. Pages are fetched one per second.

Each file is a JSON array, in the order the player meets the trainers:
  {"group": "Gyms" | "Trials" | "Elite Four" | "Champion" | "Team Plasma" | ... | "Post-game",
   "name": "Cilan", "where": "Gym 1 · Striaton City · Trio Badge",
   "note": "If your starter is Oshawott", "versions": ["black"] (only when not in every version),
   "type": "Grass", "team": [["Lillipup", 12], ["Pansage", 14]]}
"""
import csv, html, json, os, re, sys, time, urllib.request
from html.parser import HTMLParser

SRC = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(SRC, 'bosses')
sys.path.insert(0, SRC)
sys.dont_write_bytecode = True   # do not leave src/__pycache__ behind
from games import GAMES  # noqa: E402  (PokeAPI version identifiers of each version group)

SITE = 'https://pokemondb.net/'
# PokeAPI version group -> page on pokemondb.net
PAGES = {
    'red-blue': 'red-blue/gymleaders-elitefour',
    'yellow': 'yellow/gymleaders-elitefour',
    'gold-silver': 'gold-silver/gymleaders-elitefour',
    'crystal': 'crystal/gymleaders-elitefour',
    'ruby-sapphire': 'ruby-sapphire/gymleaders-elitefour',
    'emerald': 'emerald/gymleaders-elitefour',
    'firered-leafgreen': 'firered-leafgreen/gymleaders-elitefour',
    'diamond-pearl': 'diamond-pearl/gymleaders-elitefour',
    'platinum': 'platinum/gymleaders-elitefour',
    'heartgold-soulsilver': 'heartgold-soulsilver/gymleaders-elitefour',
    'black-white': 'black-white/gymleaders-elitefour',
    'black-2-white-2': 'black-white-2/gymleaders-elitefour',
    'x-y': 'x-y/gymleaders-elitefour',
    'omega-ruby-alpha-sapphire': 'omega-ruby-alpha-sapphire/gymleaders-elitefour',
    'sun-moon': 'sun-moon/kahunas-elitefour',
    'ultra-sun-ultra-moon': 'ultra-sun-ultra-moon/kahunas-elitefour',
    'lets-go-pikachu-lets-go-eevee': 'lets-go-pikachu-eevee/gymleaders-elitefour',
    'sword-shield': 'sword-shield/gymleaders',
}

# In Generation II the eight Kanto gyms (#9-16) are only open after beating the Champion.
KANTO_AFTER_CHAMPION = {'gold-silver', 'crystal', 'heartgold-soulsilver'}

# Games whose Champion is only fought after the story ends, once the Elite Four are beaten again
# (Black/White page: "Later on, you can rematch the Elite Four and take on the Champion.").
CHAMPION_AFTER_STORY = {'black-white'}

# "Other trainers" the page lists without a team prefix ("Team Plasma N") that do belong to a team.
TEAM_OF = {'Archer': 'Team Rocket'}

# Facts the page does not print next to the trainer. Each rule: (version group, trainer name,
# a species the team must contain) -> versions. N uses the legendary the player did not catch.
VERSION_RULES = [
    ('black-white', 'N', 'Zekrom', ['black']),
    ('black-white', 'N', 'Reshiram', ['white']),
]


# ---------------------------------------------------------------- fetching

_last_fetch = [0.0]

def fetch(path, cache=None):
    if cache:
        fn = os.path.join(cache, path.replace('/', '_') + '.html')
        if os.path.exists(fn):
            return open(fn, encoding='utf-8').read()
    wait = 1.0 - (time.time() - _last_fetch[0])
    if wait > 0:
        time.sleep(wait)
    req = urllib.request.Request(SITE + path, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=30) as r:
        text = r.read().decode('utf-8')
    _last_fetch[0] = time.time()
    if cache:
        os.makedirs(cache, exist_ok=True)
        open(fn, 'w', encoding='utf-8').write(text)
    return text


# ---------------------------------------------------------------- parsing

class BossPage(HTMLParser):
    """Collects the intro lists and, per <h2> section, each trainer card with its Pokémon.

    Markup (regular on every page):
      <h2>Gym #1, Striaton City</h2>
      <div class="infocard-list-trainer-pkmn">
        <span class="infocard trainer-head"> ... <span class="ent-name">Cilan</span><br>
          <small>(Oshawott as starter)<br> Trio Badge<br> <span class="itype grass">Grass type Pokémon</span></small></span>
        <div class="infocard trainer-pkmn"> ... <a class="ent-name">Lillipup</a><br> [<small>Alolan ..</small><br>]
          <small>Level 12</small> ... </div>
    """

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.sections = []          # [{'title': str, 'trainers': [...]}]
        self.intro_lists = []       # [[li text, ...], ...] from the intro panel
        self.trainer = None         # trainer card being read
        self.mon = None             # Pokémon card being read
        self.span_depth = 0
        self.head_depth = None      # span depth of the open trainer-head
        self.capture = None         # what the current text belongs to
        self.skip_depth = None      # inside "Rematch details"
        self.in_intro = False
        self.div_depth = 0
        self.intro_depth = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        cls = (a.get('class') or '').split()
        if tag == 'div':
            self.div_depth += 1
            if 'panel-intro' in cls:
                self.in_intro, self.intro_depth = True, self.div_depth
            if 'trainer-pkmn' in cls and self.trainer is not None:
                self.mon = {'name': '', 'smalls': []}
                self.trainer['mons'].append(self.mon)
        elif tag == 'ul' and self.in_intro:
            self.intro_lists.append([])
        elif tag == 'li' and self.in_intro and self.intro_lists:
            self.intro_lists[-1].append('')
            self.capture = 'li'
        elif tag == 'h2':
            self.sections.append({'title': '', 'trainers': []})
            self.capture = 'h2'
        elif tag == 'span':
            self.span_depth += 1
            if 'trainer-head' in cls:
                self.trainer = {'name': '', 'lines': [''], 'mons': []}
                self.sections[-1]['trainers'].append(self.trainer)
                self.head_depth = self.span_depth
            elif self.head_depth is not None:
                if 'ent-name' in cls:
                    self.capture = 'tname'
                elif 'text-muted' in cls:
                    self.skip_depth = self.span_depth
        elif tag == 'small' and self.head_depth is not None:
            self.capture = 'tline'
        elif tag == 'br' and self.capture == 'tline':
            self.trainer['lines'].append('')
        elif self.mon is not None and tag == 'a' and 'ent-name' in cls:
            self.capture = 'mname'
        elif self.mon is not None and tag == 'small':
            self.mon['smalls'].append('')
            self.capture = 'msmall'

    def handle_endtag(self, tag):
        if tag == 'div':
            if self.in_intro and self.div_depth == self.intro_depth:
                self.in_intro = False
            if self.mon is not None:
                self.mon = None
            self.div_depth -= 1
        elif tag == 'span':
            if self.skip_depth == self.span_depth:
                self.skip_depth = None
            if self.head_depth == self.span_depth:
                self.head_depth = None
                self.capture = None
            elif self.capture == 'tname':
                self.capture = None
            self.span_depth -= 1
        elif self.capture in self.ENDS.get(tag, ()):
            self.capture = None

    ENDS = {'h2': ('h2',), 'li': ('li',), 'a': ('mname',), 'small': ('tline', 'msmall')}

    def handle_data(self, data):
        if self.skip_depth is not None:
            return
        c = self.capture
        if c == 'h2':
            self.sections[-1]['title'] += data
        elif c == 'li':
            self.intro_lists[-1][-1] += data
        elif c == 'tname':
            self.trainer['name'] += data
        elif c == 'tline':
            self.trainer['lines'][-1] += data
        elif c == 'mname':
            self.mon['name'] += data
        elif c == 'msmall':
            self.mon['smalls'][-1] += data


def clean(s):
    return re.sub(r'\s+', ' ', html.unescape(s)).strip()


# ---------------------------------------------------------------- species names

def load_species():
    path = os.path.join(SRC, 'data', 'pokemon_species_names.csv')
    with open(path, encoding='utf-8') as f:
        return {r['name'] for r in csv.DictReader(f) if r['local_language_id'] == '9'}

SPECIES = load_species()
FORM_WORDS = r'(Alolan|Galarian|Hisuian|Paldean|Mega|Primal|Gigantamax|Dynamax|Partner|Totem)'

def species_name(raw, unmapped):
    """The PokeAPI English species name for a name as the page prints it."""
    name = clean(raw)
    candidates = [
        name,
        name.replace("'", '’'),                                  # Farfetch’d, Sirfetch’d
        re.sub(r'\s*\(.*\)$', '', name),                              # Lycanroc (Midday)
        re.sub(r'^%s\s+' % FORM_WORDS, '', name),                     # Alolan Raichu
        re.sub(r'\s+(X|Y)$', '', re.sub(r'^Mega\s+', '', name)),      # Mega Charizard X
    ]
    m = re.match(r'^Nidoran\s*[-_ ]?\(?(F|M|female|male|♀|♂)\)?$', name, re.I)
    if m:
        candidates.insert(0, 'Nidoran♀' if m.group(1).lower() in ('f', 'female', '♀') else 'Nidoran♂')
    for c in candidates:
        if c in SPECIES:
            return c
    unmapped.add(name)
    return name


# ---------------------------------------------------------------- building entries

def version_ids(vg):
    return [g['key'] for g in GAMES if g['vg'] == vg]

def version_from_text(text, vg):
    """'Pokemon Black' / 'Pokémon Ultra Moon only' / "Let's Go Pikachu" -> ['black'] etc., else None."""
    t = re.sub(r'^pok[eé]mon\s+', '', text.strip().lower())
    t = re.sub(r'\s+only$', '', t).replace("'", '').replace(' ', '-')
    return [t] if t in version_ids(vg) else None

def read_note(text, vg):
    """(note, versions) from the text the page puts in parentheses under a trainer's name."""
    inner = text.strip()[1:-1].strip()
    m = re.match(r'^(.+?) as starter$', inner)
    if m:
        return 'If your starter is ' + m.group(1), None
    m = re.match(r'^(\w+) (?:→|->) (\w+)$', inner)
    if m:
        return "If the rival's %s evolved into %s" % (m.group(1), m.group(2)), None
    versions = version_from_text(inner, vg)
    if versions:
        game = re.sub(r'^Pok[eé]mon\s+', '', inner)
        return 'Pokémon %s only' % game, versions
    return inner, None

def read_trainer(raw, vg, unmapped):
    """One trainer card -> a dict with the page's facts (not yet placed in the story)."""
    name = clean(raw['name'])
    rematch = bool(re.search(r'\s+-\s+rematch$', name))
    name = re.sub(r'\s+-\s+rematch$', '', name)
    team_group = None
    m = re.match(r'^(Team \w+) (.+)$', name)
    if m:
        team_group, name = m.group(1), m.group(2)
    name = re.sub(r'^Pok[eé]mon Trainer ', '', name)
    t = {'name': name, 'rematch': rematch, 'team_group': team_group or TEAM_OF.get(name),
         'note': '', 'versions': None, 'badge': '', 'type': '', 'location': '', 'team': []}
    for line in map(clean, raw['lines']):
        if not line:
            continue
        if line.startswith('(') and line.endswith(')'):
            t['note'], t['versions'] = read_note(line, vg)
        elif line.endswith(' Badge'):
            t['badge'] = line
        elif line.endswith(' type Pokémon'):
            t['type'] = line[:-len(' type Pokémon')]
        elif line == 'Mixed types':
            pass
        else:
            t['location'] = line
    for mon in raw['mons']:
        level = next((int(m.group(1)) for s in mon['smalls'] for m in [re.match(r'Level (\d+)', clean(s))] if m), None)
        if mon['name'] and level is not None:
            t['team'].append([species_name(mon['name'], unmapped), level])
    for rvg, rname, species, versions in VERSION_RULES:
        if rvg == vg and rname == name and any(s == species for s, _ in t['team']):
            t['versions'] = versions
            t['note'] = 'Pokémon %s only' % ' / '.join(v.replace('-', ' ').title() for v in versions)
    return t

def captain_info(intro_lists, vg):
    """Alola pages list where trial captains are battled: first list = first battle, second = rematch."""
    info = {}
    for which, items in zip((False, True), intro_lists[:2]):
        for li in items:
            m = re.match(r"^([\w']+):\s*(.+?)\s*(?:\(([^)]*only)\))?$", clean(li))
            if m:
                info[(m.group(1), which)] = (short_place(m.group(2)), version_from_text(m.group(3) or '', vg))
    return info

def short_place(text):
    """'find at Konikoni City restaurant, daytime' -> 'Konikoni City restaurant'."""
    text = re.split(r'[;,]', text)[0]
    text = re.sub(r'^find (?:and defeat .+? )?(?:at|in) (?:home in )?(?:the )?', '', text)
    return text[:1].upper() + text[1:]

def max_level(t):
    return max((lv for _, lv in t['team']), default=0)

def build(vg, page):
    p = BossPage()
    p.feed(page)
    unmapped = set()
    captains = captain_info(p.intro_lists, vg) if any(s['title'].startswith('Captain') for s in p.sections) else {}

    story, elite, champion, others, rematches, kanto = [], [], [], [], [], []
    for sec in p.sections:
        title = clean(sec['title'])
        seen_here = set()
        for raw in sec['trainers']:
            t = read_trainer(raw, vg, unmapped)
            if not t['team']:
                continue
            entry = {'group': '', 'name': t['name'], 'where': '', 'note': t['note'], 'versions': t['versions'],
                     'type': t['type'], 'team': t['team']}
            parts = []
            m = re.match(r'^(Gym|Kahuna|Captain|Elite Four) #(\d+)(?:, (.+))?$', title)
            kind = m.group(1) if m else title
            if kind == 'Gym':
                entry['group'] = 'Gyms'
                parts = ['Gym ' + m.group(2), m.group(3)]
            elif kind == 'Kahuna':
                entry['group'] = 'Trials'
                parts = ['Grand trial ' + m.group(2), m.group(3)]
            elif kind == 'Captain':
                entry['group'] = 'Trials'
                where, versions = captains.get((t['name'], t['rematch']), ('', None))
                parts = ['Trial captain', where]
                if versions and not entry['versions']:
                    entry['versions'] = versions
                    entry['note'] = 'Pokémon %s only' % versions[0].replace('-', ' ').title()
            elif kind == 'Elite Four':
                entry['group'] = 'Elite Four'
                parts = ['Elite Four ' + m.group(2)]
            elif kind == 'Champion':
                entry['group'] = 'Champion'
                parts = ['Pokémon League']
            else:  # "Other trainers"
                entry['group'] = t['team_group'] or 'Other trainers'
                parts = [t['location']]
            if t['badge'] and not t['rematch']:
                parts.append(t['badge'])
            if t['rematch'] and t['name'] in seen_here:
                parts.insert(0, 'Rematch')   # (Blue takes over Giovanni's gym in Let's Go: not a rematch)
            seen_here.add(t['name'])
            entry['where'] = ' · '.join(x for x in parts if x)
            entry['_kind'] = kind
            if t['rematch']:
                first = next((e for e in story + elite + champion + kanto + others
                              if e['name'] == t['name'] and e['note'] == t['note']), None)
                if first and first['team'] == t['team']:
                    continue  # the page repeats the first team unchanged: nothing new to show
                rematches.append(entry)
            elif kind == 'Gym' and vg in KANTO_AFTER_CHAMPION and int(m.group(2)) > 8:
                kanto.append(entry)
            elif kind in ('Gym', 'Kahuna', 'Captain'):
                story.append(entry)
            elif kind == 'Elite Four':
                elite.append(entry)
            elif kind == 'Champion':
                champion.append(entry)
            else:
                others.append(entry)

    # Trial captains and kahunas are listed apart; interleave them by level. On a tie the kahuna
    # comes first: Sun/Moon captains are battled after their island is beaten.
    if captains:
        story.sort(key=lambda e: (max_level(e), e['_kind'] == 'Captain'))
    # Anything in the story stretch that outlevels the first Elite Four is post-game (e.g. Mina in Sun/Moon).
    e4_top = max(map(max_level, elite), default=None)
    champ_top = max(map(max_level, champion), default=None)
    late_story = [e for e in story if e4_top is not None and max_level(e) > e4_top]
    story = [e for e in story if e not in late_story]
    # "Other trainers" are placed by level: before the Elite Four, before the Champion, or post-game.
    before_e4, before_champ, after = [], [], []
    for e in others:
        lv = max_level(e)
        if e4_top is None and champ_top is None:
            before_e4.append(e)
        elif e4_top is not None and lv <= e4_top:
            before_e4.append(e)
        elif champ_top is not None and lv <= champ_top:
            before_champ.append(e)
        else:
            after.append(e)
    post = kanto + late_story + rematches + after
    for e in post:
        e['group'] = 'Post-game'
    if vg in CHAMPION_AFTER_STORY:
        for e in champion:
            e['note'] = 'After the main story, once the Elite Four are beaten again'
        ordered = story + before_e4 + elite + before_champ + post + champion
    else:
        ordered = story + before_e4 + elite + before_champ + champion + post

    entries = []
    for e in ordered:
        out = {k: e[k] for k in ('group', 'name', 'where', 'note', 'versions', 'type', 'team')}
        if not out['versions']:
            del out['versions']
        entries.append(out)
    return entries, unmapped


def main():
    cache = None
    if '--cache' in sys.argv:
        cache = sys.argv[sys.argv.index('--cache') + 1]
    os.makedirs(OUT, exist_ok=True)
    problems = {}
    for vg, path in PAGES.items():
        try:
            page = fetch(path, cache)
        except Exception as err:  # keep going: one missing page should not stop the rest
            print('%-30s FAILED to fetch %s: %s' % (vg, SITE + path, err))
            continue
        entries, unmapped = build(vg, page)
        with open(os.path.join(OUT, vg + '.json'), 'w', encoding='utf-8') as f:
            # one trainer per line: small, readable diffs when the page changes
            f.write('[\n' + ',\n'.join(json.dumps(e, ensure_ascii=False) for e in entries) + '\n]\n')
        print('%-30s %3d entries  (%s)' % (vg, len(entries), SITE + path))
        if unmapped:
            problems[vg] = sorted(unmapped)
    for vg, names in problems.items():
        print('Unknown species in %s: %s' % (vg, ', '.join(names)))
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
