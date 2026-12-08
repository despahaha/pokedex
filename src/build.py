"""Builds the Pokédex PWA from PokeAPI CSV data, one data file per supported game.

Run src/fetch_data.sh once, then: python3 src/build.py

Each game's file follows that game's own rules: the types that existed then (15 in Gen I, 17 in Gen II-V,
18 from Gen VI), its type chart, base stats (Gen I has a single Special stat), abilities, move power and
category, TM/HM/TR numbering, evolution methods, regional Pokédex, encounters, and the sprites of its era.
"""
import csv, json, sys, os, re, hashlib, itertools
from collections import defaultdict

SRC = os.path.dirname(os.path.abspath(__file__)) + '/'
ROOT = os.path.dirname(SRC[:-1]) + '/'
D = SRC + 'data/'
sys.path.insert(0, SRC)
from games import GAMES, LEGACY_GAME
from items import ITEMS, LOOKUP, BAG, LETS_GO_BAG, resolve
# where to get the important items, per game (src/fetch_items.py reads it from Bulbapedia once; the build stays offline)
ITEM_PLACES = json.load(open(SRC + 'item_places.json', encoding='utf-8'))['items'] if os.path.exists(SRC + 'item_places.json') else {}

def rd(n): return list(csv.DictReader(open(D + n + '.csv', encoding='utf-8')))
EN = '9'
def en(table, key):
    return {r[key]: r['name'] for r in rd(table) if r['local_language_id'] == EN}
def gen_of_vg(vgid): return int(VG[vgid]['generation_id'])
def natural(s): return [int(x) if x.isdigit() else x.lower() for x in re.split(r'(\d+)', s)]

# ---------------------------------------------------------------- shared tables
VG = {r['id']: r for r in rd('version_groups')}
VG_ID = {r['identifier']: r['id'] for r in VG.values()}
VG_ORDER = {r['id']: int(r['order']) for r in VG.values()}
VERSIONS = {r['identifier']: r for r in rd('versions')}
VERSION_NAME = en('version_names', 'version_id')
ALL_TYPES = [r for r in rd('types') if int(r['id']) <= 18]
TYPE_GEN = {r['id']: int(r['generation_id']) for r in ALL_TYPES}
TYPE_NAME = {r['id']: r['identifier'].capitalize() for r in ALL_TYPES}

sp_names = [r for r in rd('pokemon_species_names') if r['local_language_id'] == EN]
NAMES = {r['pokemon_species_id']: r['name'] for r in sp_names}
GENUS = {r['pokemon_species_id']: r['genus'] for r in sp_names}
NAME2ID = {v: int(k) for k, v in NAMES.items()}
SPECIES = {r['id']: r for r in rd('pokemon_species')}
POKEMON = {r['id']: r for r in rd('pokemon') if r['is_default'] == '1'}   # default form of each species: id == species id
P2S = {r['id']: r['species_id'] for r in rd('pokemon')}
ITEM = en('item_names', 'item_id')
# PokeAPI's spelling → the games' ("Upgrade" is Up-Grade; a curly apostrophe is a plain one), as src/fetch_items.py
def item_fix(n): return {'Upgrade': 'Up-Grade'}.get(n, n).replace('\u2019', "'")
ITEM_ID = {item_fix(v): k for k, v in ITEM.items()}
MOVE_NAME = en('move_names', 'move_id')
ABIL_NAME = en('ability_names', 'ability_id')
LOC_NAME = en('location_names', 'location_id')
REGION = en('region_names', 'region_id')
ABIL_GEN = {r['id']: int(r['generation_id']) for r in rd('abilities')}
POKEDEX = {r['identifier']: r for r in rd('pokedexes')}
DEXNUM = defaultdict(dict)                       # pokedex id -> species id -> number
for r in rd('pokemon_dex_numbers'): DEXNUM[r['pokedex_id']][r['species_id']] = int(r['pokedex_number'])
EGG_NAME = en('egg_group_prose', 'egg_group_id')
EGG = sorted(set(EGG_NAME.values()))
SP_EGGS = defaultdict(list)
for r in rd('pokemon_egg_groups'): SP_EGGS[r['species_id']].append(EGG.index(EGG_NAME[r['egg_group_id']]))
GROWTH = ['', 'Slow', 'Medium Fast', 'Fast', 'Medium Slow', 'Erratic', 'Fluctuating']

def latest_past(rows, key_fields, gen):
    """Rows of a *_past table hold values that applied up to and including their generation_id.
    For a game of generation `gen`, the value in force is the row with the smallest generation_id >= gen."""
    best = {}
    for r in rows:
        g = int(r['generation_id'])
        if g < gen: continue
        k = tuple(r[f] for f in key_fields)
        if k not in best or g < int(best[k]['generation_id']): best[k] = r
    return best

TYPES_NOW = defaultdict(dict)
for r in rd('pokemon_types'): TYPES_NOW[r['pokemon_id']][int(r['slot'])] = r['type_id']
TYPES_PAST = rd('pokemon_types_past')
EFF_NOW = {(r['damage_type_id'], r['target_type_id']): int(r['damage_factor']) for r in rd('type_efficacy')}
EFF_PAST = rd('type_efficacy_past')
STATS_NOW = defaultdict(dict); EV_NOW = defaultdict(dict)
for r in rd('pokemon_stats'):
    STATS_NOW[r['pokemon_id']][int(r['stat_id'])] = int(r['base_stat'])
    EV_NOW[r['pokemon_id']][int(r['stat_id'])] = int(r['effort'])
STATS_PAST = rd('pokemon_stats_past')
ABIL_NOW = defaultdict(dict)
for r in rd('pokemon_abilities'): ABIL_NOW[r['pokemon_id']][int(r['slot'])] = r['ability_id']
ABIL_PAST = rd('pokemon_abilities_past')

MOVES_ROWS = defaultdict(list)                   # version group id -> pokemon_moves rows
for r in rd('pokemon_moves'): MOVES_ROWS[r['version_group_id']].append(r)
MV = {r['id']: r for r in rd('moves')}
META = {r['move_id']: r for r in rd('move_meta')}
STAT_CHANGES = defaultdict(list)                 # move id -> [(PokeAPI stat id, change)]
for r in rd('move_meta_stat_changes'): STAT_CHANGES[r['move_id']].append((int(r['stat_id']), int(r['change'])))
CHANGELOG = defaultdict(list)
for r in rd('move_changelog'): CHANGELOG[r['move_id']].append(r)
MACHINES = defaultdict(list)
for r in rd('machines'): MACHINES[r['version_group_id']].append((int(r['machine_number']), r['move_id']))
ITEM_GEN = defaultdict(set)      # item id -> generations whose games have it (PokeAPI item_game_indices)
for r in rd('item_game_indices'): ITEM_GEN[r['item_id']].add(int(r['generation_id']))
EVO_PAIRS = {}                   # game key -> item name -> [[from species, to species]] among that game's Pokémon
EVOLUTION = defaultdict(list)
for r in rd('pokemon_evolution'): EVOLUTION[r['evolved_species_id']].append(r)

SLOTS = {r['id']: r for r in rd('encounter_slots')}
METHOD = {r['id']: r for r in rd('encounter_methods')}
METHOD_PROSE = en('encounter_method_prose', 'encounter_method_id')
AREA = {r['id']: r for r in rd('location_areas')}
COND_VALUE = {r['id']: r for r in rd('encounter_condition_values')}
COND_PROSE = en('encounter_condition_value_prose', 'encounter_condition_value_id')
ENC_COND = defaultdict(list)
for r in rd('encounter_condition_value_map'): ENC_COND[r['encounter_id']].append(r['encounter_condition_value_id'])
ENCOUNTERS = defaultdict(list)                   # version id -> encounter rows
for r in rd('encounters'): ENCOUNTERS[r['version_id']].append(r)

# Friendlier names for the common ways of finding Pokémon; anything else uses PokeAPI's description.
METHOD_LABEL = {
    'walk': 'Tall grass / cave', 'dark-grass': 'Dark grass (double battles)', 'grass-spots': 'Rustling grass',
    'cave-spots': 'Dust cloud in cave', 'bridge-spots': 'Shadow on bridge', 'surf': 'Surfing',
    'surf-spots': 'Rippling water (Surf)', 'old-rod': 'Fishing (Old Rod)', 'good-rod': 'Fishing (Good Rod)',
    'super-rod': 'Fishing (Super Rod)', 'super-rod-spots': 'Fishing in rippling water', 'rock-smash': 'Rock Smash',
    'headbutt': 'Headbutt trees', 'headbutt-low': 'Headbutt trees (rare)', 'headbutt-normal': 'Headbutt trees',
    'headbutt-high': 'Headbutt trees (common)', 'gift': 'Gift', 'gift-egg': 'Gift egg', 'static': 'Fixed encounter (once)',
    'npc-trade': 'In-game trade', 'sos': 'SOS battle', 'hidden-grotto': 'Hidden Grotto', 'honey-tree': 'Honey tree',
    'pokeflute': 'Wake with the Poké Flute', 'roaming-grass': 'Roaming (grass)', 'roaming-water': 'Roaming (water)',
    'overworld': 'Seen in the overworld', 'overworld-water': 'Seen on the water', 'overworld-flying': 'Flying overhead',
    'yellow-flowers': 'Yellow flowers', 'purple-flowers': 'Purple flowers', 'red-flowers': 'Red flowers',
    'rough-terrain': 'Rough terrain', 'seaweed': 'Diving in seaweed', 'island-scan': 'Island Scan',
    'bubbling-spots': 'Bubbling fishing spot', 'berry-trees': 'Berry tree', 'max-raid': 'Max Raid battle',
    'dynamax-adventure': 'Dynamax Adventure', 'overworld-dirt': 'Popping out of the ground', 'chase-water': 'Chases you in the water',
    'overworld-special': 'Rare overworld spawn', 'overworld-flying-special': 'Rare spawn in the sky', 'overworld-water-special': 'Rare spawn on the water', 'wanderer': 'Wandering in the overworld', 'wanderer-water': 'Wandering on the water',
}
# Conditions that only say *when* something appears. Shown as "Morning, Night only" when it is not all the time.
WHEN = {'2': {'time-morning': 'Morning', 'time-day': 'Day', 'time-night': 'Night'},
        '6': {'season-spring': 'Spring', 'season-summer': 'Summer', 'season-autumn': 'Autumn', 'season-winter': 'Winter'},
        '12': None, '25': None}
# Conditions that are bookkeeping rather than something a player acts on. Merged and never shown.
SILENT = {'17', '18', '19', '20', '21', '22', '23', '24', '26', '27', '28', '29', '30'}
AREA_FIX = {'nacrene-museum': 'Nacrene City (Nacrene Museum)', 'game-freak-hq-1f': 'Castelia City (Game Freak)'}
LOC_FIX = {('black-white', 'Team Flare Secret HQ'): 'Roaming Unova'}   # a PokeAPI location-id mix-up for the Black/White roamers

# White Forest (White only) is not in PokeAPI. Species from pokemondb.net/location/unova-white-forest (Gen 5, all Lv 5).
EXTRA_ENCOUNTERS = {
    'white': [('White Forest', 'walk', 'only while the matching resident lives in White Forest', n) for n in
              ['Pidgey', 'Nidoran♀', 'Nidoran♂', 'Oddish', 'Abra', 'Machop', 'Bellsprout', 'Magnemite', 'Gastly', 'Rhyhorn',
               'Porygon', 'Togepi', 'Mareep', 'Hoppip', 'Elekid', 'Magby', 'Wurmple', 'Seedot', 'Ralts', 'Slakoth', 'Whismur',
               'Azurill', 'Aron', 'Trapinch', 'Bagon', 'Starly', 'Shinx', 'Budew', 'Happiny']]
           + [('White Forest', 'surf', 'only while the matching resident lives in White Forest', n) for n in
              ['Wooper', 'Lotad', 'Surskit', 'Corphish']],
}

SPRITE_BASE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/'


# ---------------------------------------------------------------- one game
def build_game(g):
    key, vgid = g['key'], VG_ID[g['vg']]
    gen, order = gen_of_vg(vgid), VG_ORDER[vgid]
    version = VERSIONS[key]

    # Which Pokémon exist in this game: those with level-up moves in its version group.
    in_game = sorted({P2S[r['pokemon_id']] for r in MOVES_ROWS[vgid] if r['pokemon_move_method_id'] == '1'}, key=int)
    in_game = [s for s in in_game if s in SPECIES and s in POKEMON]
    in_set = set(in_game)

    # Types that existed, the chart between them, and each Pokémon's typing at the time.
    tids = [t['id'] for t in ALL_TYPES if TYPE_GEN[t['id']] <= gen]
    TI = {t: i for i, t in enumerate(tids)}
    chart = [[EFF_NOW.get((a, d), 100) for d in tids] for a in tids]
    for (a, d), r in latest_past(EFF_PAST, ('damage_type_id', 'target_type_id'), gen).items():
        if a in TI and d in TI: chart[TI[a]][TI[d]] = int(r['damage_factor'])
    types_then = defaultdict(dict)
    for (pid, slot), r in latest_past(TYPES_PAST, ('pokemon_id', 'slot'), gen).items(): types_then[pid][int(slot)] = r['type_id']
    def typing(sid):
        t = dict(TYPES_NOW[sid]); past = types_then.get(sid)
        if past: t = past
        return [TI[t[s]] for s in sorted(t) if t[s] in TI]

    # Base stats (Gen I: HP, Attack, Defense, Special, Speed) and EV yield.
    stats_then = {(pid, int(st)): int(r['base_stat']) for (pid, st), r in latest_past(STATS_PAST, ('pokemon_id', 'stat_id'), gen).items()}
    def stats(sid):
        s = {st: stats_then.get((sid, st), STATS_NOW[sid].get(st)) for st in (1, 2, 3, 4, 5, 6, 9)}
        return [s[1], s[2], s[3], s[9] if s[9] is not None else s[4], s[6]] if gen == 1 else [s[i] for i in (1, 2, 3, 4, 5, 6)]

    # Abilities (from Gen III; hidden abilities from Gen V).
    ABIL = []
    abil_then = latest_past(ABIL_PAST, ('pokemon_id', 'slot'), gen)
    def abilities(sid):
        if gen < 3: return []
        slots = dict(ABIL_NOW[sid])
        for (pid, slot), r in abil_then.items():
            if pid != sid: continue
            if r['ability_id']: slots[int(slot)] = r['ability_id']
            else: slots.pop(int(slot), None)
        out = []
        for slot, aid in sorted(slots.items()):
            if ABIL_GEN.get(aid, 99) > gen or (slot == 3 and gen < 5): continue
            name = ABIL_NAME[aid]
            if name not in ABIL: ABIL.append(name)
            out.append([ABIL.index(name), 1 if slot == 3 else 0])
        return out

    # Moves as they were in this version group: power, accuracy, PP, type and category.
    later = {mid: sorted((r for r in rows if VG_ORDER[r['changed_in_version_group_id']] > order),
                         key=lambda r: VG_ORDER[r['changed_in_version_group_id']]) for mid, rows in CHANGELOG.items()}
    def move_then(mid, field):
        for r in later.get(mid, []):
            if r[field]: return r[field]
        return MV[mid][field]
    PHYSICAL = {'1', '2', '3', '4', '5', '6', '7', '8', '9'}   # before Gen IV a move's type decided physical or special
    # What a status move does, for the assistant: s = stat changes [[index into the game's stats, change]], u = they
    # target the user, a = ailment (1 paralysis, 2 sleep, 3 freeze, 4 burn, 5 poison, 6 confusion), h = heals that %,
    # k = always leaves the foe at least 1 HP. Attacks only keep k: their side effects are chances, not the point.
    def stat_index(stat_id):
        if stat_id > 6: return None                      # accuracy, evasion
        if gen == 1: return {1: 0, 2: 1, 3: 2, 4: 3, 5: 3, 6: 4}[stat_id]
        return stat_id - 1
    def effects(mid, cls):
        fx = {}
        if MV[mid]['effect_id'] == '102': fx['k'] = 1
        if cls != 1: return fx
        meta = META.get(mid, {})
        changes = []
        for sid, ch in STAT_CHANGES.get(mid, []):
            i = stat_index(sid)
            if i is not None and not any(c[0] == i for c in changes): changes.append([i, ch])
        if changes:
            fx['s'] = changes
            if MV[mid]['target_id'] == '7': fx['u'] = 1
        if meta.get('meta_ailment_id', '0') not in ('0', '-1', ''): fx['a'] = int(meta['meta_ailment_id'])
        if int(meta.get('healing') or 0) > 0: fx['h'] = int(meta['healing'])
        return fx
    MOVES, MIDX = [], {}
    def move_idx(mid):
        if mid not in MIDX:
            ty = move_then(mid, 'type_id')
            cls = int(MV[mid]['damage_class_id'])
            if gen < 4 and cls != 1: cls = 2 if ty in PHYSICAL else 3
            num = lambda f: int(move_then(mid, f) or 0)
            MIDX[mid] = len(MOVES)
            row = [MOVE_NAME[mid], TI.get(ty, -1), cls, num('power'), num('accuracy'), num('pp')]
            fx = effects(mid, cls)
            if fx: row.append(fx)
            MOVES.append(row)
        return MIDX[mid]
    machines = sorted(MACHINES[vgid])
    def tm_label(n):
        if g['vg'] == 'sword-shield': return 'TM%02d' % n if n < 100 else 'TR%02d' % (n - 100)
        return 'TM%02d' % n if n <= 100 else 'HM%02d' % (n - 100)
    TMS = [[tm_label(n), move_idx(mid)] for n, mid in machines]
    TM_BIT = {mid: i for i, (_, mid) in enumerate(machines)}
    lvl, tmb = defaultdict(set), defaultdict(int)
    for r in MOVES_ROWS[vgid]:
        sid = P2S[r['pokemon_id']]
        if sid not in in_set or r['pokemon_id'] != sid: continue
        if r['pokemon_move_method_id'] == '1': lvl[sid].add((int(r['level']), move_idx(r['move_id'])))
        elif r['pokemon_move_method_id'] == '4' and r['move_id'] in TM_BIT: tmb[sid] |= 1 << TM_BIT[r['move_id']]

    # Evolution methods in force in this game: the rows from the latest version group not after it.
    friendship = '220+' if gen <= 7 else '160+'
    def describe(sid, r):
        t, extra, short = r['evolution_trigger_id'], [], None
        if r['held_item_id']:
            extra.append('holding ' + ITEM[r['held_item_id']])
            if t == '1': short = 'Hold ' + ITEM[r['held_item_id']]
        if r['minimum_happiness']: extra.append('high friendship (%s)' % friendship); short = 'Friendship'
        if r['minimum_affection']: extra.append('high affection'); short = 'Affection'
        if r['minimum_beauty']: extra.append('high Beauty'); short = 'Beauty'
        if r['time_of_day']: extra.append({'day': 'daytime', 'night': 'at night'}.get(r['time_of_day'], r['time_of_day']))
        if r['known_move_id']: extra.append('knowing ' + MOVE_NAME[r['known_move_id']]); short = 'Know ' + MOVE_NAME[r['known_move_id']]
        if r['known_move_type_id'] and r['known_move_type_id'] in TYPE_NAME:
            extra.append('knowing a %s move' % TYPE_NAME[r['known_move_type_id']]); short = short or TYPE_NAME[r['known_move_type_id']] + ' move'
        if r['location_id']: extra.append('at ' + LOC_NAME.get(r['location_id'], '?')); short = LOC_NAME.get(r['location_id'], short)
        if r['gender_id']: extra.append({'1': 'female only ♀', '2': 'male only ♂'}[r['gender_id']])
        if r['party_species_id']: extra.append('with %s in the party' % NAMES[r['party_species_id']]); short = 'With ' + NAMES[r['party_species_id']]
        if r['party_type_id'] and r['party_type_id'] in TYPE_NAME: extra.append('with a %s Pokémon in the party' % TYPE_NAME[r['party_type_id']])
        if r['needs_overworld_rain'] == '1': extra.append('while it rains')
        if r['turn_upside_down'] == '1': extra.append('holding the console upside down')
        if sid in ('106', '107', '237'):
            extra.append({'106': 'Attack > Defense', '107': 'Attack < Defense', '237': 'Attack = Defense'}[sid])
        if r['percentage_chance']: extra.append('random, cannot be chosen')
        if t == '1':
            if r['minimum_level']: head, s = 'Level ' + r['minimum_level'], 'Lv ' + r['minimum_level']
            else: head, s = 'Level up', short or 'Level up'
        elif t == '2':
            head = 'Trade for ' + NAMES[r['trade_species_id']] if r['trade_species_id'] else 'Trade'
            s = 'Trade'
        elif t == '3':
            head = 'Use ' + ITEM.get(r['trigger_item_id'], 'an item'); s = ITEM.get(r['trigger_item_id'], 'Item')
        elif t == '4':
            head = 'Appears when Nincada evolves at level 20, if there is an empty party slot and a spare Poké Ball'; s = 'Special'
        else:
            head = s = 'Special'
        return s, head + (' · ' + ', '.join(extra) if extra else '')
    def is_alt_form(r):
        return bool(r['region_id']) or any(r[f] and int(r[f]) >= 10000 for f in ('evolved_pokemon_form_id', 'required_pokemon_form_id'))
    edges, evo_pairs = {}, {}
    for sid, rows in EVOLUTION.items():
        if sid not in in_set: continue
        rows = [r for r in rows if not is_alt_form(r) and VG_ORDER.get(r['version_group_id'], 0) <= order]
        if not rows: continue
        newest = max(VG_ORDER[r['version_group_id']] for r in rows)
        seen = []
        for r in rows:
            if VG_ORDER[r['version_group_id']] != newest: continue
            d = describe(sid, r)
            if d not in seen: seen.append(d)
        edges[sid] = seen
        parent = SPECIES[sid]['evolves_from_species_id']
        for r in rows:
            if VG_ORDER[r['version_group_id']] != newest: continue
            for f in ('trigger_item_id', 'held_item_id'):
                nm = r[f] and item_fix(ITEM.get(r[f], ''))
                if nm and parent in in_set:
                    pr = [int(parent), int(sid)]
                    if pr not in evo_pairs.setdefault(nm, []): evo_pairs[nm].append(pr)

    EVO_PAIRS[key] = evo_pairs

    # Regional Pokédex numbers.
    dex_of = {}
    for di, (dex, tag) in enumerate(g['dexes']):
        for sid, n in DEXNUM[POKEDEX[dex]['id']].items():
            if sid in in_set and sid not in dex_of: dex_of[sid] = (n, di)
    region = REGION[POKEDEX[g['dexes'][0][0]]['region_id']]

    # Where to catch it in this version.
    vids = [version['id']] + [VERSIONS[v]['id'] for v in g.get('extra', [])]
    siblings = [v for k, v in VERSIONS.items() if v['version_group_id'] == version['version_group_id'] and k != key]
    when_seen = defaultdict(set)
    rows = [r for v in vids for r in ENCOUNTERS[v]]
    for r in rows:
        for cv in ENC_COND.get(r['id'], []):
            c = COND_VALUE[cv]['encounter_condition_id']
            if c in WHEN: when_seen[c].add(cv)
    agg = {}
    for r in rows:
        sid = P2S[r['pokemon_id']]          # other forms (Basculin's blue stripes, Galarian forms) count as the species
        if sid not in in_set: continue
        a = AREA[r['location_area_id']]
        lname = LOC_NAME.get(a['location_id'], a['identifier'] or '?')
        loc = AREA_FIX.get(a['identifier']) or LOC_FIX.get((g['vg'], lname)) or lname
        m = METHOD[SLOTS[r['encounter_slot_id']]['encounter_method_id']]
        when, other = [], []
        for cv in ENC_COND.get(r['id'], []):
            c = COND_VALUE[cv]['encounter_condition_id']
            if c in WHEN: when.append(cv)
            elif c in SILENT or COND_VALUE[cv]['is_default'] == '1': continue
            else: other.append(COND_PROSE.get(cv, COND_VALUE[cv]['identifier']))
        k = (sid, loc, m['id'], ' · '.join(sorted(other)))
        d = agg.setdefault(k, {'lo': 999, 'hi': 0, 'r': defaultdict(int), 'when': set()})
        d['lo'] = min(d['lo'], int(r['min_level'])); d['hi'] = max(d['hi'], int(r['max_level']))
        # A row with no season (or time) condition applies in every season, so its chance adds to each one.
        per_dim = []
        for c in sorted(when_seen):
            mine = [v for v in when if COND_VALUE[v]['encounter_condition_id'] == c]
            per_dim.append(mine or sorted(when_seen[c]))
        for combo in itertools.product(*per_dim):
            d['r'][(r['location_area_id'], combo)] += int(SLOTS[r['encounter_slot_id']]['rarity'] or 0)
            d['when'].update(combo)
    for loc, mid_ident, note, name in EXTRA_ENCOUNTERS.get(key, []):
        sid = str(NAME2ID[name])
        mid = next(i for i, m in METHOD.items() if m['identifier'] == mid_ident)
        agg[(sid, loc, mid, note)] = {'lo': 5, 'hi': 5, 'r': {}, 'when': set()}
    def when_text(values):
        parts = []
        for c, names in WHEN.items():
            have = {v for v in values if COND_VALUE[v]['encounter_condition_id'] == c}
            if not have or have >= when_seen[c]: continue
            parts.append(', '.join((names or {}).get(COND_VALUE[v]['identifier']) or COND_PROSE.get(v, '') for v in sorted(have, key=int)))
        return ' · '.join(p + ' only' for p in parts)
    locs = sorted({k[1] for k in agg}, key=natural)
    LI = {n: i for i, n in enumerate(locs)}
    used_methods = sorted({k[2] for k in agg}, key=lambda i: int(METHOD[i]['order']))
    MI = {m: i for i, m in enumerate(used_methods)}
    meths = [METHOD_LABEL.get(METHOD[m]['identifier']) or METHOD_PROSE.get(m, METHOD[m]['identifier']) for m in used_methods]
    per = defaultdict(list)
    for (sid, loc, mid, note), d in agg.items():
        vals = [min(100, v) for v in d['r'].values() if v > 0]
        fixed = METHOD[mid]['identifier'] in ('gift', 'gift-egg', 'static', 'npc-trade') or not vals
        notes = ' · '.join(x for x in (note, when_text(d['when'])) if x)
        row = [LI[loc], MI[mid], d['lo'], d['hi'], 0 if fixed else min(vals), 0 if fixed else max(vals)]
        if notes: row.append(notes)
        per[sid].append(row)
    found_in = defaultdict(set)
    for sib in siblings:
        for r in ENCOUNTERS[sib['id']]: found_in[P2S[r['pokemon_id']]].add(VERSION_NAME[sib['id']])

    # One record per Pokémon.
    mons = []
    for sid in in_game:
        sp, pk = SPECIES[sid], POKEMON[sid]
        e = {'i': int(sid), 'n': NAMES[sid], 't': typing(sid), 's': stats(sid),
             'c': int(sp['evolution_chain_id']), 'h': int(sp['shape_id'] or 5), 'k': int(sp['color_id']), 'g': sp['identifier'],
             'ge': GENUS.get(sid, ''), 'ht': int(pk['height']), 'wt': int(pk['weight']), 'a': abilities(sid),
             'cr': int(sp['capture_rate']), 'bx': int(pk['base_experience'] or 0), 'gw': int(sp['growth_rate_id']),
             'ev': [[k - 1, v] for k, v in sorted(EV_NOW[sid].items()) if v and k <= 6] if gen >= 3 else [],
             'lm': [list(x) for x in sorted(lvl[sid])], 'tm': '%x' % tmb[sid]}
        if gen >= 2: e['gr'] = int(sp['gender_rate']); e['eg'] = sorted(SP_EGGS[sid])
        if sp['is_legendary'] == '1' or sp['is_mythical'] == '1': e['x'] = 1
        if sid in dex_of: e['u'], e['ud'] = dex_of[sid]
        parent = sp['evolves_from_species_id']
        if parent and parent in in_set and sid in edges:
            e['f'] = int(parent); e['m'] = [list(x) for x in edges[sid]]
        if sid in per: e['e'] = sorted(per[sid], key=lambda x: (x[2], x[0], x[1]))
        elif found_in.get(sid): e['bo'] = ' / '.join(sorted(found_in[sid]))
        mons.append(e)

    # Boss teams collected by src/fetch_bosses.py, filtered to this version.
    bosses = []
    bfile = SRC + 'bosses/%s.json' % g['vg']
    if os.path.exists(bfile):
        for b in json.load(open(bfile, encoding='utf-8')):
            if b.get('versions') and key not in b['versions']: continue
            team = [[NAME2ID[n], lv] for n, lv in b['team'] if n in NAME2ID and str(NAME2ID[n]) in in_set]
            if not team: continue
            ty = next((TI[t] for t, nm in TYPE_NAME.items() if nm == b.get('type') and t in TI), -1)
            bosses.append([b['group'], b['name'], b.get('where', ''), b.get('note', ''), ty, team])

    # Held items the assistant may suggest: those that exist in this generation, and whose type exists in this game.
    tindex = {TYPE_NAME[t]: i for t, i in TI.items()}
    items = [] if g.get('no_items') else [[it['name'], it['kind'], tindex.get(it.get('type'), -1), it['text'], it['vi']] for it in ITEMS
             if it['since'] <= gen and (it['kind'] != 'boost' or it['type'] in tindex)]

    # Item places: every covered item's name, so a question is understood before the places are loaded, with its kind,
    # its first generation and how many places this game has. TMs and HMs only as this game numbers them, with the move.
    tm_move = dict((lab, mi) for lab, mi in TMS)
    item_names = []
    for name, it in ITEM_PLACES.items():
        here = len(it['games'].get(key, []))
        if it['kind'] in ('tm', 'hm'):
            if name in tm_move: item_names.append([name, it['kind'], it['since'], here, tm_move[name]])
        else:   # Let's Go has no held items: the name stays known (count 0), so the answer can say so
            item_names.append([name, it['kind'], it['since'], 0 if it['kind'] == 'held' and g.get('no_items') else here])

    # every other move name in the series, so the photo reader can tell "a move from another game" from a misread
    in_game_moves = {m[0] for m in MOVES}
    other_moves = sorted({n for n in MOVE_NAME.values() if n not in in_game_moves})
    # and every Pokémon not in this game, so "where is Greninja" can say it isn't here
    in_game_names = {NAMES[sid] for sid in in_game}
    other_mons = sorted({n for n in NAMES.values() if n not in in_game_names})

    sprites = (SPRITE_BASE + g['sprites'] + '/') if g['sprites'] else SPRITE_BASE
    return {
        'key': key, 'name': VERSION_NAME[version['id']], 'gen': gen, 'region': region,
        'dexes': [t for _, t in g['dexes']], 'types': [TYPE_NAME[t] for t in tids], 'chart': chart,
        'stats': ['HP', 'Attack', 'Defense', 'Special', 'Speed'] if gen == 1 else ['HP', 'Attack', 'Defense', 'Sp. Atk', 'Sp. Def', 'Speed'],
        'sprite': sprites, 'shiny': (sprites + 'shiny/') if gen >= 2 else '', 'fallback': SPRITE_BASE,
        'smooth': g['sprites'].startswith('other/'),   # 3D renders, not pixel art: draw them smoothly
        'mons': mons, 'locs': locs, 'meths': meths, 'moves': MOVES, 'tms': TMS, 'abil': ABIL, 'egg': EGG, 'growth': GROWTH,
        'bosses': bosses, 'items': items, 'itemNames': item_names, 'otherMoves': other_moves, 'otherMons': other_mons, 'siblings': [VERSION_NAME[s['id']] for s in siblings],
    }


# ---------------------------------------------------------------- write everything
def dump(obj): return json.dumps(obj, ensure_ascii=False, separators=(',', ':'))
GEN_ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX']
os.makedirs(ROOT + 'data', exist_ok=True)
os.makedirs(ROOT + 'widget-data', exist_ok=True)
for old in os.listdir(ROOT + 'data'):
    if old.endswith('.json'): os.remove(ROOT + 'data/' + old)
index, built = [], {}
for g in GAMES:
    data = build_game(g)
    blob = dump(data)
    name = '%s-%s.json' % (g['key'], hashlib.sha1(blob.encode()).hexdigest()[:10])
    open(ROOT + 'data/' + name, 'w', encoding='utf-8').write(blob)
    built[g['key']] = (data, blob)
    bg, fg, ol = g['label']
    index.append({'k': g['key'], 'n': data['name'], 'gen': data['gen'], 'genName': 'Generation ' + GEN_ROMAN[data['gen']],
                  'region': data['region'], 'file': name, 'bg': bg, 'fg': fg, 'ol': ol, 'count': len(data['mons'])})
    # widget: names, typing and next evolution only
    kids_of = defaultdict(list)
    for e in data['mons']:
        if 'f' in e: kids_of[e['f']].append(e)
    def next_short(e):
        k = kids_of[e['i']]
        if not k: return ''
        return ' / '.join(c['m'][0][0] for c in k) if len(k) <= 2 else '%d paths' % len(k)
    wmons = {}
    for e in data['mons']: wmons[e['i']] = [e['n'], e['t'], next_short(e)]
    wdata = {'v': 2, 'game': g['key'], 'name': data['name'], 'types': data['types'], 'chart': data['chart'],
             'mons': [wmons.get(i) for i in range(max(wmons) + 1)]}
    json.dump(wdata, open(ROOT + 'widget-data/%s.json' % g['key'], 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('%-16s %4d Pokémon  %4d moves  %3d encounter places  %2d bosses  %6.0f KB' % (
        g['key'], len(data['mons']), len(data['moves']), len(data['locs']), len(data['bosses']), len(blob) / 1024), file=sys.stderr)

# The cross-game table for "bring it from another game": every game's species and the easiest normal encounter of
# each. Rows that only events opened (a ticket, a bonus disc) are left out, so the app never offers a route that
# can't be walked.
EVENT_PLACES = {'Faraway Island', 'Birth Island', 'Navel Rock', 'Southern Island', 'Flower Paradise', 'Newmoon Island',
                'Hall of Origin', 'Liberty Garden', 'Sinjoh Ruins'}
# notes that mean an event, a code or a re-release the app doesn't cover
EVENT_NOTE = re.compile(r'event|qr code|virtual console|password', re.I)
def where_game(d):
    rows, locs, meths, notes = {}, [], [], []
    for m in d['mons']:
        best = None
        for e in m.get('e', []):
            meth, place = d['meths'][e[1]], d['locs'][e[0]]
            if 'trade' in meth.lower() or re.search(r'receiving|bonus disc|event', meth, re.I) or place == '?': continue
            if 3 <= d['gen'] <= 5 and place in EVENT_PLACES: continue
            note = e[6] if len(e) > 6 else ''
            if note and EVENT_NOTE.search(str(note)): continue
            # a row with nothing to do first beats one with a condition; then the lower level
            key = (1 if note else 0, e[2] or 99)
            if best is None or key < best_key: best, best_key = e, key
        if best is None: continue
        place, meth = d['locs'][best[0]], d['meths'][best[1]]
        if place not in locs: locs.append(place)
        if meth not in meths: meths.append(meth)
        note = best[6] if len(best) > 6 and best[6] else ''
        row = [locs.index(place), meths.index(meth), best[2] or 0]
        if note:
            if note not in notes: notes.append(note)
            row.append(notes.index(note))
        rows[str(m['i'])] = row
    return {'name': d['name'], 'gen': d['gen'], 'ids': [m['i'] for m in d['mons']], 'locs': locs, 'meths': meths, 'notes': notes, 'w': rows}
regional = sorted({int(r['species_id']) for r in rd('pokemon') if re.search(r'-(alola|galar)$', r['identifier'])})
where = {'v': 1, 'regional': regional, 'names': {str(k): v for k, v in sorted(NAMES.items())}, 'games': {k: where_game(v[0]) for k, v in built.items()}}
where_blob = dump(where)
where_name = 'where-%s.json' % hashlib.sha1(where_blob.encode()).hexdigest()[:10]
open(ROOT + 'data/' + where_name, 'w', encoding='utf-8').write(where_blob)
print('where table      %6.0f KB' % (len(where_blob) / 1024), file=sys.stderr)

def item_list(k, d):
    """The Items list of one game (machines excluded, the app takes them from the game's tms): [{n, k, en?, vi?, held?,
    evo?}], and the names left out because the data cannot tell. Evolution, held and key items need a place here; bag
    items need the game's generation in item_game_indices; held items never exist in Let's Go or Generation I."""
    gen, no_items = d['gen'], any(g['key'] == k and g.get('no_items') for g in GAMES)
    out, left = [], []
    for name, it in ITEM_PLACES.items():
        if it['kind'] in ('tm', 'hm') or not it['games'].get(k): continue
        e = resolve(name, gen)
        kind = it['kind'] if not e or it['kind'] == 'evolution' else e['kind']
        if e is None and kind != 'evolution':
            continue
        if kind == 'held' and (no_items or gen == 1): continue
        row = {'n': name, 'k': kind}
        if e and e.get('en'): row['en'], row['vi'] = e['en'], e['vi']
        if kind == 'evolution':
            pairs = EVO_PAIRS[k].get(name)
            if pairs: row['evo'] = sorted(pairs)
            if e and e.get('held') and not no_items and gen > 1: row['held'] = {'en': e['held'][0], 'vi': e['held'][1]}
        out.append(row)
    for name in BAG:
        e = resolve(name, gen)
        if name not in ITEM_ID or gen not in ITEM_GEN[ITEM_ID[name]] or (no_items and name not in LETS_GO_BAG):
            left.append(name); continue
        if e is None or e['kind'] != 'bag': continue      # no sentence written yet: not listed
        out.append({'n': name, 'k': 'bag', 'en': e['en'], 'vi': e['vi']})
    for name, e in LOOKUP.items():
        if e['kind'] in ('held', 'key') and e['since'] <= gen and not any(r['n'] == name for r in out) \
                and name not in ITEM_PLACES: left.append(name)
    order = {'evolution': 0, 'held': 1, 'key': 2, 'bag': 3}
    out.sort(key=lambda r: (order[r['k']], r['n']))
    return out, left


# Item places, one small file per game, loaded when a question needs it (the service worker keeps it offline).
item_blobs = {}
for entry in index:
    k, d = entry['k'], built[entry['k']][0]
    names = [x[0] for x in d['itemNames'] if x[3]]
    lst, left = item_list(k, d)
    if left: print('items left out: %s: %s' % (k, ', '.join(left)), file=sys.stderr)
    item_blobs[k] = dump({'v': 2, 'key': k, 'items': {n: ITEM_PLACES[n]['games'][k] for n in names}, 'list': lst})
    entry['items'] = 'items-%s-%s.json' % (k, hashlib.sha1(item_blobs[k].encode()).hexdigest()[:10])
    open(ROOT + 'data/' + entry['items'], 'w', encoding='utf-8').write(item_blobs[k])
print('item places      %6.0f KB largest (%s)' % (max(len(b) for b in item_blobs.values()) / 1024, max(item_blobs, key=lambda k: len(item_blobs[k]))), file=sys.stderr)

# Widgets installed before per-game data existed fetch widget.json: keep it as the original game.
import shutil
shutil.copy(ROOT + 'widget-data/%s.json' % LEGACY_GAME, ROOT + 'widget.json')
widget_js = open(ROOT + 'widget/pokedex-widget.js', encoding='utf-8').read()

page = open(SRC + 'page.html', encoding='utf-8').read()
page = page.replace('/*STYLE*/', open(SRC + 'style.css', encoding='utf-8').read())
page = page.replace('/*ICONS*/', open(SRC + 'icons.js', encoding='utf-8').read())
page = page.replace('/*SPRITES*/', open(SRC + 'sprites.js', encoding='utf-8').read())
# the assistant (Ask tab): advice and photo matching are plain functions shared with tests/assistant.test.js
page = page.replace('/*I18N*/', open(SRC + 'i18n.js', encoding='utf-8').read())
page = page.replace('/*ASSISTANT*/', '\n'.join(open(SRC + 'assistant/' + f, encoding='utf-8').read()
                                              for f in ('vi.js', 'en.js', 'say.js', 'advise.js', 'transfer.js', 'itemwhere.js', 'read.js', 'words.js', 'understand.js', 'photo.js', 'model.js', 'ask.js')))
page = page.replace('/*WIDGET*/', json.dumps(widget_js, ensure_ascii=False).replace('</', '<\\/'))

# claude.ai copy: one game built in, and no outside images (they are blocked there), so the drawn mascots show.
legacy = built[LEGACY_GAME][0]
artifact_index = [x for x in index if x['k'] == LEGACY_GAME]
artifact = page.replace('/*ITEMS_INLINE*/', item_blobs[LEGACY_GAME].replace('</', '<\\/')).replace('/*WHERE*/', 'null').replace('/*WHERE_INLINE*/', where_blob.replace('</', '<\\/')).replace('/*GAMES*/', dump(artifact_index)).replace('/*INLINE*/', dump({**legacy, 'sprite': '', 'shiny': '', 'fallback': ''}).replace('</', '<\\/'))
open(D + 'artifact.html', 'w', encoding='utf-8').write(artifact)

html = page.replace('/*ITEMS_INLINE*/', 'null').replace('/*WHERE*/', json.dumps('data/' + where_name)).replace('/*WHERE_INLINE*/', 'null').replace('/*GAMES*/', dump(index)).replace('/*INLINE*/', 'null')

# ---- installable (PWA) build: full document, local fonts, manifest, service worker ----
body = html
body = re.sub(r'<title>.*?</title>\s*<meta name="claude:viewport-fit-sides" content="cover">', '', body, count=1)
REG = """
<script>
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
</script>
"""
HEAD = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Pokédex</title>
<meta name="theme-color" content="#000000">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Pokédex">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icons/icon-180.png">
<link rel="icon" type="image/png" href="icons/icon-192.png">
<link rel="stylesheet" href="fonts.css">
<style>
:root { color-scheme: light; padding: env(safe-area-inset-top, 0px) 0 env(safe-area-inset-bottom, 0px); }
html { overscroll-behavior-y: none; }
body { margin: 0; }
img { max-width: 100%; }
[hidden] { display: none !important; }
</style>
</head>
<body>
"""
doc = HEAD + body + REG + "</body>\n</html>\n"
open(ROOT + 'index.html', 'w', encoding='utf-8').write(doc)
manifest = {
    'name': 'Pokédex', 'short_name': 'Pokédex', 'lang': 'en',
    'description': 'Pokémon companion for every main game from Red and Blue to Sword and Shield: evolutions, locations, moves, type matchups and bosses.',
    'start_url': './', 'scope': './', 'display': 'standalone', 'orientation': 'any',
    'background_color': '#000000', 'theme_color': '#000000',
    'icons': [
        {'src': 'icons/icon-192.png', 'sizes': '192x192', 'type': 'image/png', 'purpose': 'any'},
        {'src': 'icons/icon-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'any'},
        {'src': 'icons/icon-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'},
    ],
}
json.dump(manifest, open(ROOT + 'manifest.webmanifest', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
fonts = sorted('fonts/' + f for f in os.listdir(ROOT + 'fonts'))
assets = ['./', 'index.html', 'fonts.css', 'manifest.webmanifest', 'widget.json', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'] + fonts + ['assistant/ocr-glue.js']
data_files = ['data/' + x['file'] for x in index] + ['data/' + where_name] + ['data/' + x['items'] for x in index]
ver = hashlib.sha1((doc + open(ROOT + 'fonts.css').read() + open(ROOT + 'assistant/ocr-glue.js').read()).encode()).hexdigest()[:10]
SW = """/* Offline cache. The version changes whenever the page changes, so an update replaces the old copy. */
const CACHE = 'pokedex-%s';
const ASSETS = %s;
/* Pokémon sprites are kept as you view them, in their own cache that survives app updates. */
const SPRITES = 'pokedex-sprites-v1';
/* Each game's data is kept once opened. File names change when the data does, so old ones are pruned. */
const DATA = 'pokedex-data-v1';
const DATA_FILES = %s;
/* The Ask tab's photo reader and the assistant's library, from jsDelivr at pinned versions: kept once fetched, for offline use. */
const CDN = 'pokedex-cdn-v1';
const CDN_FILES = ['https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/', 'https://cdn.jsdelivr.net/npm/@techstark/opencv-js@4.9.0-release.3/',
  'https://cdn.jsdelivr.net/npm/@gutenye/ocr-models@1.4.2/', 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.88/'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  /* only this app's own old caches: the assistant's model (webllm/...) lives in Cache Storage too and must survive updates */
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('pokedex-') && ![CACHE, SPRITES, DATA, CDN].includes(k)).map(k => caches.delete(k))))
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
  if (CDN_FILES.some(p => req.url.startsWith(p))) {
    e.respondWith(caches.open(CDN).then(c => c.match(req.url).then(hit => hit || fetch(req).then(r => {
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
""" % (ver, json.dumps(assets), json.dumps(data_files))
open(ROOT + 'sw.js', 'w').write(SW)
open(ROOT + '.nojekyll', 'w').write('')
print('built', len(doc), 'bytes page,', len(index), 'games, cache', ver)
