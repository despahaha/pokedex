"""Held items the assistant can suggest, written for this app (no PokeAPI prose).

name    the item's English name
since   the first generation the item exists in (held items start in Generation II)
kind    what the item is for; the item advisor picks by kind
type    for kind 'boost': the type of move it powers up
text    one plain sentence on what it does, in English; vi the same in Vietnamese (the Ask tab follows the language)
"""

# the Ask tab answers in Vietnamese (the owner's choice); type names in Vietnamese, item names as in the game
VI = {'Normal': 'Thường', 'Fire': 'Lửa', 'Water': 'Nước', 'Grass': 'Cỏ', 'Electric': 'Điện', 'Ice': 'Băng', 'Fighting': 'Giác Đấu',
      'Poison': 'Độc', 'Ground': 'Đất', 'Flying': 'Bay', 'Psychic': 'Tâm Linh', 'Bug': 'Bọ', 'Rock': 'Đá', 'Ghost': 'Ma',
      'Dragon': 'Rồng', 'Dark': 'Bóng Tối', 'Steel': 'Thép', 'Fairy': 'Tiên'}

def boost(name, type_, since=2):
    return dict(name=name, since=since, kind='boost', type=type_,
                text=f'{name} makes its {type_}-type moves hit harder.',
                vi=f'{name} làm các chiêu hệ {VI[type_]} của nó mạnh hơn.')

ITEMS = [
    boost('Black Belt', 'Fighting'), boost('Black Glasses', 'Dark'), boost('Charcoal', 'Fire'),
    boost('Dragon Fang', 'Dragon'), boost('Hard Stone', 'Rock'), boost('Magnet', 'Electric'),
    boost('Metal Coat', 'Steel'), boost('Miracle Seed', 'Grass'), boost('Mystic Water', 'Water'),
    boost('Never-Melt Ice', 'Ice'), boost('Poison Barb', 'Poison'), boost('Sharp Beak', 'Flying'),
    boost('Silk Scarf', 'Normal', since=3), boost('Silver Powder', 'Bug'), boost('Soft Sand', 'Ground'),
    boost('Spell Tag', 'Ghost'), boost('Twisted Spoon', 'Psychic'), boost('Pixie Plate', 'Fairy', since=6),
    dict(name='Leftovers', since=2, kind='leftovers', text='Leftovers gives back a little HP at the end of every turn.', vi='Leftovers hồi một ít HP cuối mỗi lượt.'),
    dict(name='Lucky Egg', since=2, kind='lucky-egg', text='Lucky Egg earns more experience from every battle, so it levels up faster.', vi='Lucky Egg cho thêm kinh nghiệm sau mỗi trận, nên lên level nhanh hơn.'),
    dict(name='Everstone', since=2, kind='everstone', text='Everstone stops it evolving, so it keeps learning moves at its earlier levels.', vi='Everstone giữ nó không tiến hoá, để học chiêu ở level sớm hơn.'),
    dict(name='Quick Claw', since=2, kind='quick-claw', text='Quick Claw sometimes lets it move first.', vi='Quick Claw đôi khi cho nó ra đòn trước.'),
    dict(name='Scope Lens', since=2, kind='scope-lens', text='Scope Lens makes critical hits more likely.', vi='Scope Lens tăng cơ hội đánh chí mạng.'),
    dict(name='Soothe Bell', since=3, kind='soothe-bell', text='Soothe Bell makes it grow fond of you faster, for evolutions that need friendship.', vi='Soothe Bell làm nó thân với bạn nhanh hơn, cho các tiến hoá cần độ thân.'),
    dict(name='Choice Band', since=3, kind='choice', text='Choice Band boosts its physical attacks, but locks it into one move until it switches out.', vi='Choice Band tăng sức đánh vật lý, nhưng chỉ dùng được một chiêu cho tới khi rút ra.'),
    dict(name='Choice Specs', since=4, kind='choice', text='Choice Specs boosts its special attacks, but locks it into one move until it switches out.', vi='Choice Specs tăng sức đánh đặc biệt, nhưng chỉ dùng được một chiêu cho tới khi rút ra.'),
    dict(name='Choice Scarf', since=4, kind='choice', text='Choice Scarf makes it faster, but locks it into one move until it switches out.', vi='Choice Scarf làm nó nhanh hơn, nhưng chỉ dùng được một chiêu cho tới khi rút ra.'),
    dict(name='Eviolite', since=5, kind='eviolite', text='Eviolite makes a Pokémon that can still evolve much harder to knock out.', vi='Eviolite làm Pokémon còn tiến hoá được trở nên rất khó bị hạ.'),
]


# ---------------------------------------------------------------- the Look up → Items table
# One entry per non-machine item the Items list may show. An item without an entry is not listed (build.py prints it).
#   kind          'evolution' | 'held' | 'key' | 'bag'
#   since/until   first and last generation the entry holds for (until optional)
#   en, vi        the one sentence, our own words (an evolution item may have none yet)
#   held          (en, vi) for the second, held use of an item that also evolves Pokémon (Metal Coat, King's Rock...)
#   gens          [(fromGen, en, vi)]: a different sentence from that generation on
#   kind_by_gen   [(fromGen, kind)]: the kind changes from that generation on (Exp. Share: held, then key)
LOOKUP = {it['name']: dict(kind='held', since=it['since'], en=it['text'], vi=it['vi']) for it in ITEMS}
# Metal Coat also evolves Onix and Scyther: listed under Evolution, its boost sentence is the held part
LOOKUP['Metal Coat'] = dict(kind='evolution', since=2, held=(LOOKUP['Metal Coat']['en'], LOOKUP['Metal Coat']['vi']))

# Bag items the spec asks for (candidates only: one is listed once it has a LOOKUP entry and the game has it)
BAG = ['HP Up', 'Protein', 'Iron', 'Calcium', 'Zinc', 'Carbos', 'Rare Candy', 'PP Up', 'PP Max', 'Exp. All',
       'Repel', 'Super Repel', 'Max Repel', 'Escape Rope', 'Poké Doll', 'Fluffy Tail', 'Honey', 'Heart Scale',
       'Nugget', 'Big Nugget', 'Pearl', 'Big Pearl', 'Pearl String', 'Stardust', 'Star Piece', 'Comet Shard',
       'Tiny Mushroom', 'Big Mushroom', 'Balm Mushroom', 'Rare Bone', 'Relic Copper', 'Relic Silver', 'Relic Gold',
       'Relic Vase', 'Relic Band', 'Relic Statue', 'Relic Crown', 'Shoal Salt', 'Shoal Shell',
       'Red Shard', 'Blue Shard', 'Yellow Shard', 'Green Shard',
       'Health Wing', 'Muscle Wing', 'Resist Wing', 'Genius Wing', 'Clever Wing', 'Swift Wing', 'Pretty Wing',
       'Ability Capsule', 'Ability Patch', 'Bottle Cap', 'Gold Bottle Cap',
       'Helix Fossil', 'Dome Fossil', 'Old Amber', 'Root Fossil', 'Claw Fossil', 'Skull Fossil', 'Armor Fossil',
       'Cover Fossil', 'Plume Fossil', 'Jaw Fossil', 'Sail Fossil',
       'Fossilized Bird', 'Fossilized Fish', 'Fossilized Drake', 'Fossilized Dino']

# PokeAPI's item_game_indices cannot tell what Let's Go has. Only these are known to be in it; every other bag item
# is left out there (and printed) rather than guessed.
LETS_GO_BAG = {'HP Up', 'Protein', 'Iron', 'Calcium', 'Zinc', 'Carbos', 'Rare Candy', 'PP Up', 'PP Max',
               'Repel', 'Super Repel', 'Max Repel', 'Escape Rope'}


def resolve(name, gen, table=None):
    """The entry for an item as it is in generation `gen`: {kind, en?, vi?, held?}, or None when it has no entry
    for that generation. Kind and sentence follow kind_by_gen and gens (the latest fromGen not after `gen`)."""
    e = (LOOKUP if table is None else table).get(name)
    if not e or e['since'] > gen or e.get('until', 99) < gen: return None
    out = {'kind': e['kind']}
    for g, k in sorted(e.get('kind_by_gen', [])):
        if g <= gen: out['kind'] = k
    if e.get('en'): out['en'], out['vi'] = e['en'], e['vi']
    for g, en, vi in sorted(e.get('gens', [])):
        if g <= gen: out['en'], out['vi'] = en, vi
    if e.get('held'): out['held'] = e['held']
    return out


# The seven stat feathers: one LOOKUP entry (written once, under the Wing name); the games call them Wings up to
# Generation VII and Feathers in Generation VIII, and PokeAPI always says Feather.
WINGS = ['Health', 'Muscle', 'Resist', 'Genius', 'Clever', 'Swift', 'Pretty']
def canon(name):
    """The LOOKUP/BAG spelling of an item name as any game or PokeAPI spells it."""
    return name[:-len('Feather')] + 'Wing' if name.endswith(' Feather') and name.split()[0] in WINGS else name
def pokeapi_name(name):
    name = canon(name)
    return name[:-len('Wing')] + 'Feather' if name.endswith(' Wing') else name
def shown_name(name, gen):
    """The name a game of generation `gen` shows (`n` in the list; search uses it)."""
    name = canon(name)
    return pokeapi_name(name) if name.endswith(' Wing') and gen >= 8 else name

# Items PokeAPI's item_game_indices does not have: the games that have them, by game key
EXTRA_BAG = {'Exp. All': {'red', 'blue', 'yellow'}}


def bag_list(key, gen, no_items, item_id, item_gen, table=None):
    """([{n, k, en, vi}], left_out) for the candidate bag items of one game. A name is in the game when PokeAPI's
    item_game_indices lists its generation (or EXTRA_BAG names the game); Let's Go only for LETS_GO_BAG. The kind is
    the resolved one (Exp. All is a key item), so it is not always 'bag'. An item with no sentence yet is not listed."""
    out, left = [], []
    for name in BAG:
        if name in EXTRA_BAG: here = key in EXTRA_BAG[name]
        else:
            pid = item_id.get(pokeapi_name(name))
            here = pid is not None and gen in item_gen.get(pid, ())
        if no_items and name not in LETS_GO_BAG: here = False
        if not here: left.append(shown_name(name, gen)); continue
        e = resolve(name, gen, table)
        if e is None or not e.get('en'): continue
        out.append({'n': shown_name(name, gen), 'k': e['kind'], 'en': e['en'], 'vi': e['vi']})
    return out, left
