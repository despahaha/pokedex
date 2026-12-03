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
