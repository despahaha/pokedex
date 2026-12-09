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


def ask_items(gen):
    """The held items Ask may suggest in this generation. In Gen II a bug makes Dragon Fang do nothing and
    Dragon Scale boost Dragon moves instead, so Dragon Scale takes its place there."""
    out = [it for it in ITEMS if it['since'] <= gen]
    if gen == 2:
        out = [boost('Dragon Scale', 'Dragon') if it['name'] == 'Dragon Fang' else it for it in out]
    return out

# ---------------------------------------------------------------- the Look up → Items table
# One entry per non-machine item the Items list may show. An item without an entry is not listed (build.py prints it).
#   kind          'evolution' | 'held' | 'key' | 'bag'
#   since/until   first and last generation the entry holds for (until optional)
#   en, vi        the one sentence, our own words (an evolution item may have none yet)
#   held          (en, vi) for the second, held use of an item that also evolves Pokémon (Metal Coat, King's Rock...)
#   gens          [(fromGen, en, vi)]: a different sentence from that generation on
#   kind_by_gen   [(fromGen, kind)]: the kind changes from that generation on (Exp. Share: held, then key)
#   held_until    the last generation the held part holds for (Dragon Scale boosts Dragon moves only in Gen II)
LOOKUP = {it['name']: dict(kind='held', since=it['since'], en=it['text'], vi=it['vi']) for it in ITEMS}
# Metal Coat also evolves Onix and Scyther: listed under Evolution, its boost sentence is the held part
LOOKUP['Metal Coat'] = dict(kind='evolution', since=2, held=(LOOKUP['Metal Coat']['en'], LOOKUP['Metal Coat']['vi']))


def _add(name, kind, since, en, vi, **kw): LOOKUP[name] = dict(kind=kind, since=since, en=en, vi=vi, **kw)
VI_STAT = {'HP': 'HP', 'Attack': 'Tấn công', 'Defense': 'Phòng thủ', 'Sp. Atk': 'Tấn công đặc biệt',
           'Sp. Def': 'Phòng thủ đặc biệt', 'Speed': 'Tốc độ', 'Special': 'Đặc biệt'}

# In Gold/Silver/Crystal a bug makes Dragon Fang do nothing and Dragon Scale boost Dragon moves instead (Ask's ITEMS
# sentence is unchanged; only the Items card says so).
LOOKUP['Dragon Fang'] = dict(kind='held', since=2,
    en='In this game Dragon Fang does nothing when held, because of a bug.',
    vi='Trong game này Dragon Fang cầm vào không có tác dụng gì, do lỗi của game.',
    gens=[(3, LOOKUP['Dragon Fang']['en'], LOOKUP['Dragon Fang']['vi'])])

# ---- held items with no ITEMS sentence (HELD_EXTRA in fetch_items.py)
for _n, _s, _en, _vi in [
    ('Life Orb', 4, 'Life Orb makes its attacks hit harder, but it loses a little HP with each one.',
     'Life Orb làm đòn tấn công của nó mạnh hơn, nhưng mỗi lần đánh nó mất một ít HP.'),
    ('Focus Sash', 4, 'At full HP, Focus Sash saves it from one knockout hit, then is used up.',
     'Đang đầy máu thì Focus Sash giữ nó lại 1 HP qua một đòn hạ gục, rồi mất.'),
    ('Focus Band', 2, 'Focus Band sometimes lets it hang on with 1 HP instead of fainting.',
     'Focus Band đôi khi giúp nó trụ lại với 1 HP thay vì bị hạ.'),
    ('Expert Belt', 4, 'Expert Belt makes its super-effective moves hit harder.',
     'Expert Belt làm các chiêu khắc hệ đối thủ của nó mạnh hơn.'),
    ('Assault Vest', 6, 'Assault Vest raises its Sp. Def, but it can only use attacking moves.',
     'Assault Vest tăng Phòng thủ đặc biệt, nhưng nó chỉ dùng được chiêu tấn công.'),
    ('Rocky Helmet', 5, 'Rocky Helmet hurts any Pokémon that hits it with a contact move.',
     'Rocky Helmet gây sát thương cho đối thủ dùng chiêu tiếp xúc đánh vào nó.'),
    ('Light Clay', 4, 'Light Clay makes the Reflect or Light Screen it puts up last longer.',
     'Light Clay làm Reflect hay Light Screen mà nó dựng lên kéo dài hơn.'),
    ('Shell Bell', 3, 'Shell Bell heals it a little each time it deals damage.',
     'Shell Bell hồi cho nó một ít HP mỗi khi nó gây sát thương.'),
    ('Black Sludge', 4, 'Black Sludge heals a Poison-type holder each turn, but hurts any other holder.',
     'Black Sludge hồi HP mỗi lượt cho Pokémon hệ Độc cầm nó, nhưng gây hại nếu Pokémon không phải hệ Độc cầm nó.'),
    ('Toxic Orb', 4, 'Toxic Orb badly poisons its holder at the end of a turn, which helps some Abilities.',
     'Toxic Orb làm Pokémon cầm nó bị nhiễm độc nặng cuối lượt, có lợi cho vài đặc tính.'),
    ('Flame Orb', 4, 'Flame Orb burns its holder at the end of a turn, which helps some Abilities.',
     'Flame Orb làm Pokémon cầm nó bị bỏng cuối lượt, có lợi cho vài đặc tính.'),
    ('Muscle Band', 4, 'Muscle Band makes its physical moves hit a little harder.',
     'Muscle Band làm chiêu vật lý của nó mạnh hơn một chút.'),
    ('Wise Glasses', 4, 'Wise Glasses make its special moves hit a little harder.',
     'Wise Glasses làm chiêu đặc biệt của nó mạnh hơn một chút.'),
    ('Big Root', 4, 'Big Root makes its HP-draining moves heal it more.',
     'Big Root làm các chiêu hút HP hồi cho nó nhiều hơn.'),
    ('White Herb', 3, 'White Herb undoes its lowered stats once, then is used up.',
     'White Herb trả lại các chỉ số bị giảm của nó một lần, rồi mất.'),
    ('Power Herb', 4, 'Power Herb lets it use a two-turn move in a single turn, once.',
     'Power Herb cho nó dùng chiêu hai lượt chỉ trong một lượt, một lần.'),
    ('Bright Powder', 2, 'Bright Powder makes moves aimed at it miss more often.',
     'Bright Powder làm chiêu nhắm vào nó dễ trượt hơn.'),
    ('Weakness Policy', 6, 'Weakness Policy sharply raises Attack and Sp. Atk when a super-effective move hits it.',
     'Weakness Policy tăng mạnh Tấn công và Tấn công đặc biệt khi nó trúng chiêu khắc hệ.'),
    ('Amulet Coin', 2, 'Amulet Coin doubles the prize money from a battle its holder takes part in.',
     'Amulet Coin nhân đôi tiền thưởng của trận mà Pokémon cầm nó có ra trận.'),
    ('Macho Brace', 3, 'Macho Brace doubles the effort points (EVs) it earns, but halves its Speed.',
     'Macho Brace nhân đôi EV nó nhận được, nhưng giảm một nửa Tốc độ.'),
]: _add(_n, 'held', _s, _en, _vi)
# Gen III-IV: infatuation only; from Gen V also Taunt, Encore, Torment, Disable and Heal Block
_add('Mental Herb', 'held', 3, 'Mental Herb cures its infatuation once, then is used up.',
     'Mental Herb chữa cho nó khỏi mê đắm (Attract) một lần, rồi mất.',
     gens=[(5, 'Mental Herb frees it once from infatuation, Taunt, Encore and similar effects.',
            'Mental Herb giải cho nó một lần khỏi mê đắm, Taunt, Encore và các hiệu ứng tương tự.')])
# not in Gen I (that is Exp. All); held up to Gen V; a key item for the whole team in Gen VI-VII; gone in Sword/Shield
_add('Exp. Share', 'held', 2, "Exp. Share gives its holder part of the experience, even if it didn't battle.",
     'Exp. Share cho Pokémon cầm nó một phần kinh nghiệm, dù nó không ra trận.', until=7,
     kind_by_gen=[(6, 'key')],
     gens=[(6, 'Exp. Share is a switch: while it is on, your whole team gets experience from battles.',
            'Exp. Share là công tắc: khi bật, cả đội đều nhận kinh nghiệm sau mỗi trận.')])

# ---- key items (KEY_ITEMS in fetch_items.py; the places data says which games have each)
for _n, _s, _en, _vi, _kw in [
    ('Bicycle', 1, 'Bicycle lets you ride around much faster than walking.', 'Bicycle cho bạn đạp xe, đi nhanh hơn đi bộ nhiều.', {}),
    ('Mach Bike', 3, 'Mach Bike is a fast bike that can ride up muddy slopes.', 'Mach Bike là xe đạp chạy nhanh, leo được dốc bùn.', {}),
    ('Acro Bike', 3, 'Acro Bike is a bike that can hop and ride along narrow rails.', 'Acro Bike là xe đạp nhảy được và chạy trên thanh ray hẹp.', {}),
    ('Rotom Bike', 8, 'Rotom Bike lets you ride fast; once upgraded, it can cross water too.', 'Rotom Bike cho bạn chạy xe nhanh; khi được nâng cấp thì đi được cả trên nước.', {}),
    ('Old Rod', 1, 'Old Rod lets you fish, but it only hooks weak Pokémon.', 'Old Rod để câu cá, nhưng chỉ câu được Pokémon yếu.', {}),
    ('Good Rod', 1, 'Good Rod lets you fish up stronger Pokémon than the Old Rod.', 'Good Rod câu được Pokémon mạnh hơn Old Rod.', {}),
    ('Super Rod', 1, 'Super Rod lets you fish up the strongest Pokémon in the water.', 'Super Rod câu được những Pokémon mạnh nhất dưới nước.', {}),
    ('Fishing Rod', 7, 'Fishing Rod lets you fish for wild Pokémon in the water.', 'Fishing Rod để câu Pokémon hoang dã dưới nước.', {}),
    ('Itemfinder', 1, 'Itemfinder tells you when a hidden item is close by.', 'Itemfinder báo cho bạn khi có item giấu ở gần.', dict(until=3)),
    ('Dowsing Machine', 4, 'Dowsing Machine points you toward hidden items nearby.', 'Dowsing Machine chỉ hướng tới item giấu ở gần.', {}),
    ('Silph Scope', 1, 'Silph Scope reveals the ghosts in Pokémon Tower so you can battle them.', 'Silph Scope cho thấy mặt thật của bóng ma trong Pokémon Tower để đấu với chúng.', {}),
    ('Poké Flute', 1, 'Poké Flute plays a tune that wakes up a sleeping Snorlax.', 'Poké Flute thổi một điệu nhạc đánh thức Snorlax đang ngủ.', {}),
    ('Card Key', 1, 'Card Key opens locked doors in a building the story takes you through.', 'Card Key mở các cửa khoá trong toà nhà mà cốt truyện dẫn bạn vào.', {}),
    ('Lift Key', 1, "Lift Key gets the elevator working in Team Rocket's hideout.", 'Lift Key làm thang máy trong căn cứ của Team Rocket chạy được.', {}),
    ('Secret Potion', 2, 'Secret Potion is a medicine the story has you give to an ailing Pokémon.', 'Secret Potion là thuốc mà cốt truyện cần bạn đưa cho một Pokémon đang ốm.', {}),
    ('Tea', 3, 'Give Tea to the thirsty gate guards so they let you into Saffron City.', 'Đưa Tea cho lính gác cổng đang khát để được vào Saffron City.', {}),
    ('Squirt Bottle', 2, 'Squirt Bottle sprays water on the odd tree that blocks the road.', 'Squirt Bottle tưới nước lên cái cây lạ đang chắn đường.', {}),
    ('Coin Case', 1, 'Coin Case holds the coins you play with at the Game Corner.', 'Coin Case đựng xu để chơi ở Game Corner.', {}),
    ('S.S. Ticket', 1, 'S.S. Ticket lets you board the ship the story sends you on.', 'S.S. Ticket cho bạn lên con tàu trong cốt truyện.', {}),
    ('Basement Key', 2, 'Basement Key opens a locked door to an underground area.', 'Basement Key mở cánh cửa khoá dẫn xuống một khu dưới lòng đất.', {}),
    ('Clear Bell', 2, 'Clear Bell opens the way to a legendary Pokémon in the story.', 'Clear Bell mở đường tới một Pokémon huyền thoại trong cốt truyện.', {}),
    ('Tidal Bell', 4, 'Tidal Bell opens the way to a legendary Pokémon in the story.', 'Tidal Bell mở đường tới một Pokémon huyền thoại trong cốt truyện.', {}),
    ('Rainbow Wing', 2, 'Rainbow Wing is a rainbow feather you need with you to meet Ho-Oh.', 'Rainbow Wing là chiếc lông cầu vồng, cần mang theo để gặp Ho-Oh.', {}),
    ('Silver Wing', 2, 'Silver Wing is a silver feather you need with you to meet Lugia.', 'Silver Wing là chiếc lông bạc, cần mang theo để gặp Lugia.', {}),
    ('Go-Goggles', 3, 'Go-Goggles let you walk through the desert sandstorm.', 'Go-Goggles giúp bạn đi xuyên qua bão cát trên sa mạc.', {}),
    ('Devon Scope', 3, 'Devon Scope reveals the invisible Kecleon that block your way.', 'Devon Scope làm hiện ra những con Kecleon tàng hình đang chắn đường.', {}),
    ('Wailmer Pail', 3, 'Wailmer Pail waters Berry plants so they grow better.', 'Wailmer Pail tưới cây Berry để cây lớn tốt hơn.', {}),
    ('Sprayduck', 4, 'Sprayduck waters Berry plants so they grow better.', 'Sprayduck tưới cây Berry để cây lớn tốt hơn.', {}),
    ('Vs. Seeker', 3, 'Vs. Seeker finds Trainers nearby who want a rematch.', 'Vs. Seeker tìm các Trainer gần đó muốn đấu lại.', {}),
    ('Poké Radar', 4, 'Poké Radar makes grass shake where wild Pokémon hide; long chains can find shiny ones.', 'Poké Radar làm bụi cỏ rung ở chỗ Pokémon hoang dã nấp; nối chuỗi dài có thể gặp Pokémon shiny.', {}),
    ('Explorer Kit', 4, 'Explorer Kit lets you go into the Underground to dig for treasure.', 'Explorer Kit cho bạn xuống Underground để đào kho báu.', {}),
    ('Mega Ring', 6, 'Mega Ring lets a Pokémon holding its Mega Stone Mega Evolve in battle.', 'Mega Ring cho Pokémon đang cầm Mega Stone của nó Mega Evolve trong trận.', {}),
    ('Z-Ring', 7, 'Z-Ring lets a Pokémon holding a Z-Crystal use a Z-Move once per battle.', 'Z-Ring cho Pokémon cầm Z-Crystal dùng một Z-Move, mỗi trận một lần.', {}),
    ('Dynamax Band', 8, 'Dynamax Band lets your Pokémon Dynamax in battles that allow it.', 'Dynamax Band cho Pokémon của bạn Dynamax trong những trận cho phép.', {}),
    ('Gracidea', 4, 'Gracidea turns Shaymin into its Sky Forme during the day.', 'Gracidea đổi Shaymin sang Sky Forme vào ban ngày.', {}),
]: _add(_n, 'key', _s, _en, _vi, **_kw)

# ---- evolution items: what kind of item it is and how it is used; the card adds who evolves with it
for _n, _s, _en, _vi in [
    ('Fire Stone', 1, 'Fire Stone is an evolution stone with a flame inside; use it from the bag.', 'Fire Stone là đá tiến hoá có ngọn lửa bên trong; dùng từ túi đồ.'),
    ('Water Stone', 1, 'Water Stone is a clear blue evolution stone; use it from the bag.', 'Water Stone là đá tiến hoá màu xanh nước biển; dùng từ túi đồ.'),
    ('Thunder Stone', 1, 'Thunder Stone is an evolution stone with a lightning mark; use it from the bag.', 'Thunder Stone là đá tiến hoá có hình tia sét; dùng từ túi đồ.'),
    ('Leaf Stone', 1, 'Leaf Stone is an evolution stone with a leaf mark; use it from the bag.', 'Leaf Stone là đá tiến hoá có hình chiếc lá; dùng từ túi đồ.'),
    ('Moon Stone', 1, 'Moon Stone is a moon-themed evolution stone; use it from the bag.', 'Moon Stone là đá tiến hoá mang hình ảnh mặt trăng; dùng từ túi đồ.'),
    ('Sun Stone', 2, 'Sun Stone is a sun-shaped evolution stone; use it from the bag.', 'Sun Stone là đá tiến hoá hình mặt trời; dùng từ túi đồ.'),
    ('Shiny Stone', 4, 'Shiny Stone is a bright, gleaming evolution stone; use it from the bag.', 'Shiny Stone là đá tiến hoá sáng bóng; dùng từ túi đồ.'),
    ('Dusk Stone', 4, 'Dusk Stone is a shadowy evolution stone; use it from the bag.', 'Dusk Stone là đá tiến hoá màu u tối; dùng từ túi đồ.'),
    ('Dawn Stone', 4, 'Dawn Stone is a sparkling evolution stone; for some Pokémon it works on one gender only.', 'Dawn Stone là đá tiến hoá lấp lánh; với vài Pokémon chỉ có tác dụng với một giới tính.'),
    ('Ice Stone', 7, 'Ice Stone is an icy evolution stone; use it from the bag.', 'Ice Stone là đá tiến hoá lạnh như băng; dùng từ túi đồ.'),
    ('Oval Stone', 4, 'Oval Stone is a smooth egg-shaped stone to hold while leveling up by day.', 'Oval Stone là viên đá tròn nhẵn, cho Pokémon cầm khi lên level vào ban ngày.'),
    ('Razor Claw', 4, 'Razor Claw is a sharp claw to hold while leveling up at night.', 'Razor Claw là móng vuốt sắc, cho Pokémon cầm khi lên level vào ban đêm.'),
    ('Razor Fang', 4, 'Razor Fang is a sharp fang to hold while leveling up at night.', 'Razor Fang là chiếc nanh sắc, cho Pokémon cầm khi lên level vào ban đêm.'),
    ("King's Rock", 2, "King's Rock is a small crown to hold while being traded.", "King's Rock là chiếc vương miện nhỏ, cho Pokémon cầm rồi trao đổi."),
    ('Metal Coat', 2, 'Metal Coat is a metal coating to hold while being traded.', 'Metal Coat là lớp phủ kim loại, cho Pokémon cầm rồi trao đổi.'),
    ('Dragon Scale', 2, 'Dragon Scale is a hard scale to hold while being traded.', 'Dragon Scale là chiếc vảy cứng, cho Pokémon cầm rồi trao đổi.'),
    ('Up-Grade', 2, 'Up-Grade is a computer device to hold while being traded.', 'Up-Grade là thiết bị máy tính, cho Pokémon cầm rồi trao đổi.'),
    ('Dubious Disc', 4, 'Dubious Disc is a strange data disc to hold while being traded.', 'Dubious Disc là đĩa dữ liệu kỳ lạ, cho Pokémon cầm rồi trao đổi.'),
    ('Deep Sea Tooth', 3, 'Deep Sea Tooth is a sharp fang from the deep sea to hold while being traded.', 'Deep Sea Tooth là chiếc nanh sắc từ biển sâu, cho Pokémon cầm rồi trao đổi.'),
    ('Deep Sea Scale', 3, 'Deep Sea Scale is a shiny scale from the deep sea to hold while being traded.', 'Deep Sea Scale là chiếc vảy óng ánh từ biển sâu, cho Pokémon cầm rồi trao đổi.'),
    ('Protector', 4, 'Protector is a heavy piece of armor to hold while being traded.', 'Protector là miếng giáp nặng, cho Pokémon cầm rồi trao đổi.'),
    ('Electirizer', 4, 'Electirizer is an electric box to hold while being traded.', 'Electirizer là chiếc hộp chứa điện, cho Pokémon cầm rồi trao đổi.'),
    ('Magmarizer', 4, 'Magmarizer is a red-hot box to hold while being traded.', 'Magmarizer là chiếc hộp nóng rực, cho Pokémon cầm rồi trao đổi.'),
    ('Reaper Cloth', 4, 'Reaper Cloth is a ghostly cloth to hold while being traded.', 'Reaper Cloth là tấm vải ma quái, cho Pokémon cầm rồi trao đổi.'),
    ('Prism Scale', 5, 'Prism Scale is a rainbow-colored scale to hold while being traded.', 'Prism Scale là chiếc vảy bảy màu, cho Pokémon cầm rồi trao đổi.'),
    ('Sachet', 6, 'Sachet is a little perfume pouch to hold while being traded.', 'Sachet là túi thơm nhỏ, cho Pokémon cầm rồi trao đổi.'),
    ('Whipped Dream', 6, 'Whipped Dream is a soft whipped cream to hold while being traded.', 'Whipped Dream là kem đánh bông mềm, cho Pokémon cầm rồi trao đổi.'),
    ('Tart Apple', 8, 'Tart Apple is a sour apple you use from the bag.', 'Tart Apple là quả táo chua; dùng từ túi đồ.'),
    ('Sweet Apple', 8, 'Sweet Apple is a sugary apple you use from the bag.', 'Sweet Apple là quả táo ngọt; dùng từ túi đồ.'),
    ('Cracked Pot', 8, 'Cracked Pot is a cracked teapot you use from the bag.', 'Cracked Pot là chiếc ấm trà bị nứt; dùng từ túi đồ.'),
    ('Chipped Pot', 8, 'Chipped Pot is a chipped antique teapot you use from the bag.', 'Chipped Pot là chiếc ấm trà cổ bị mẻ; dùng từ túi đồ.'),
]: LOOKUP[_n] = dict(LOOKUP.get(_n, {}), kind='evolution', since=_s, en=_en, vi=_vi)
# Milcery holds a Sweet while the player spins around (Sword/Shield)
for _n, _shape, _vshape in [('Strawberry Sweet', 'strawberry-shaped', 'hình quả dâu'), ('Berry Sweet', 'berry-shaped', 'hình quả mọng'),
                            ('Love Sweet', 'heart-shaped', 'hình trái tim'), ('Star Sweet', 'star-shaped', 'hình ngôi sao'),
                            ('Clover Sweet', 'clover-shaped', 'hình cỏ ba lá'), ('Flower Sweet', 'flower-shaped', 'hình bông hoa'),
                            ('Ribbon Sweet', 'ribbon-shaped', 'hình chiếc nơ')]:
    _add(_n, 'evolution', 8, f'{_n} is a {_shape} candy to hold; then spin your trainer around.',
         f'{_n} là viên kẹo {_vshape} cho Pokémon cầm; rồi xoay nhân vật của bạn vài vòng.')
# the held use of items that also evolve Pokémon (Metal Coat's is set above); Dragon Scale's only in Gen II
_FLINCH = '{} sometimes makes the target flinch when its attacks hit.', '{} đôi khi làm đối thủ chùn bước (flinch) khi trúng đòn của nó.'
LOOKUP["King's Rock"]['held'] = tuple(s.format("King's Rock") for s in _FLINCH)
LOOKUP['Razor Fang']['held'] = tuple(s.format('Razor Fang') for s in _FLINCH)
LOOKUP['Razor Claw']['held'] = ('Razor Claw makes its critical hits more likely.', 'Razor Claw tăng cơ hội đánh chí mạng của nó.')
LOOKUP['Deep Sea Tooth']['held'] = ("Deep Sea Tooth doubles Clamperl's Sp. Atk while Clamperl holds it.",
                                    'Deep Sea Tooth nhân đôi Tấn công đặc biệt của Clamperl khi Clamperl cầm nó.')
LOOKUP['Deep Sea Scale']['held'] = ("Deep Sea Scale doubles Clamperl's Sp. Def while Clamperl holds it.",
                                    'Deep Sea Scale nhân đôi Phòng thủ đặc biệt của Clamperl khi Clamperl cầm nó.')
LOOKUP['Dragon Scale'].update(held=('Dragon Scale makes its Dragon-type moves hit harder.', 'Dragon Scale làm các chiêu hệ Rồng của nó mạnh hơn.'),
                              held_until=2)

# ---- bag items (BAG below). Vitamins: Gen I-II raise "stat experience" until it is high; Gen III-VII add 10 EVs
# while the stat has under 100; Gen VIII up to 252.
def _vitamin(name, stat, since=1, early=None):
    vs = VI_STAT[stat]
    e_en, e_vi = early or (stat, vs)
    gens = [(3, f'{name} adds 10 {stat} effort points (EVs), but not past 100.', f'{name} cộng 10 EV vào {vs}, nhưng không vượt quá 100.'),
            (8, f'{name} adds 10 {stat} effort points (EVs), up to the full 252.', f'{name} cộng 10 EV vào {vs}, tối đa tới 252.')]
    if since >= 3: _add(name, 'bag', since, gens[0][1], gens[0][2], gens=gens[1:]); return
    _add(name, 'bag', since, f"{name} raises a Pokémon's {e_en} a little; it stops working once that stat is well trained.",
         f'{name} tăng {e_vi} của Pokémon một chút; khi chỉ số đó đã luyện nhiều thì không còn tác dụng.', gens=gens)
_vitamin('HP Up', 'HP'); _vitamin('Protein', 'Attack'); _vitamin('Iron', 'Defense'); _vitamin('Carbos', 'Speed')
_vitamin('Calcium', 'Sp. Atk', early=('Special', 'Đặc biệt'))   # Gen I: the one Special stat
LOOKUP['Calcium']['gens'].insert(0, (2, "Calcium raises a Pokémon's Sp. Atk and Sp. Def a little; it stops working once they are well trained.",
                                     'Calcium tăng Tấn công đặc biệt và Phòng thủ đặc biệt một chút; luyện nhiều rồi thì hết tác dụng.'))
_vitamin('Zinc', 'Sp. Def', since=3)
_add('Rare Candy', 'bag', 1, 'Rare Candy gives a Pokémon one more level straight away.', 'Rare Candy cho Pokémon lên ngay một level.')
_add('PP Up', 'bag', 1, 'PP Up gives one move more PP; each move can take up to three.', 'PP Up tăng PP tối đa của một chiêu; mỗi chiêu nhận được tối đa ba cái.')
_add('PP Max', 'bag', 3, "PP Max raises one move's PP as high as it can go.", 'PP Max nâng PP của một chiêu lên mức cao nhất.')
_add('Exp. All', 'bag', 1, 'Exp. All shares the experience from each battle among your whole team.',
     'Exp. All chia kinh nghiệm của mỗi trận cho cả đội.', until=1, kind_by_gen=[(1, 'key')])
for _n, _steps in [('Repel', 100), ('Super Repel', 200), ('Max Repel', 250)]:
    _add(_n, 'bag', 1, f'{_n} keeps wild Pokémon weaker than your lead away for {_steps} steps.',
         f'{_n} đuổi Pokémon hoang dã yếu hơn con đứng đầu đội trong {_steps} bước.')
_add('Escape Rope', 'bag', 1, 'Escape Rope takes you straight out of a cave or dungeon; it is used up.',
     'Escape Rope đưa bạn ra khỏi hang động hay nơi tương tự ngay lập tức; dùng xong là mất.', kind_by_gen=[(8, 'key')],
     gens=[(8, 'Escape Rope takes you straight out of a cave or dungeon, and you keep it.',
            'Escape Rope đưa bạn ra khỏi hang động hay nơi tương tự ngay lập tức, và dùng lại được mãi.')])
for _n in ('Poké Doll', 'Fluffy Tail'):
    _add(_n, 'bag', 1 if _n == 'Poké Doll' else 3, f'Use a {_n} in a battle with a wild Pokémon to get away for sure.',
         f'Dùng {_n} khi đấu với Pokémon hoang dã để chắc chắn chạy thoát.')
_add('Honey', 'bag', 4, 'Spread Honey on a honey tree, or use it in grass to draw out a wild Pokémon.',
     'Phết Honey lên cây mật, hoặc dùng trong bụi cỏ để dụ Pokémon hoang dã ra.',
     gens=[(5, 'Use Honey in grass or a cave to draw out a wild Pokémon at once.',
            'Dùng Honey trong bụi cỏ hay hang động để dụ ngay một Pokémon hoang dã ra.')])
_add('Heart Scale', 'bag', 3, 'Give a Heart Scale to the move relearner so a Pokémon can relearn a forgotten move.',
     'Đưa Heart Scale cho người nhắc chiêu để Pokémon học lại một chiêu đã quên.')
for _n, _en, _vi in [
    ('Nugget', 'Nugget is a lump of gold with no use but selling; shops pay well for it.', 'Nugget là cục vàng, không dùng được gì, chỉ để bán lấy nhiều tiền.'),
    ('Big Nugget', 'Big Nugget is a big lump of gold that sells for more than a Nugget.', 'Big Nugget là cục vàng lớn, bán được nhiều tiền hơn Nugget.'),
    ('Pearl', 'Pearl is a small pearl with no use but selling at a shop.', 'Pearl là viên ngọc trai nhỏ, chỉ để bán.'),
    ('Big Pearl', 'Big Pearl is a large pearl that sells for more than a Pearl.', 'Big Pearl là viên ngọc trai lớn, bán được nhiều tiền hơn Pearl.'),
    ('Pearl String', 'Pearl String is a string of big pearls that sells for a lot.', 'Pearl String là chuỗi ngọc trai lớn, bán được nhiều tiền.'),
    ('Stardust', 'Stardust is a pinch of sparkly sand whose only use is selling it.', 'Stardust là nhúm cát lấp lánh, chỉ để bán.'),
    ('Star Piece', 'Star Piece is a red gem chip that sells for a good price.', 'Star Piece là mảnh đá quý màu đỏ, bán được giá.'),
    ('Comet Shard', 'Comet Shard is a piece of a comet that sells for a lot.', 'Comet Shard là mảnh sao chổi, bán được nhiều tiền.'),
    ('Tiny Mushroom', 'Tiny Mushroom is a small mushroom that sells for a little money.', 'Tiny Mushroom là cây nấm nhỏ, bán được ít tiền.'),
    ('Big Mushroom', 'Big Mushroom is a large mushroom you can sell at a shop.', 'Big Mushroom là cây nấm lớn, đem bán ở cửa hàng được.'),
    ('Balm Mushroom', 'Balm Mushroom is a sweet-smelling mushroom that sells for a lot.', 'Balm Mushroom là cây nấm thơm, bán được nhiều tiền.'),
    ('Rare Bone', 'Rare Bone is an old bone that sells for a good price.', 'Rare Bone là khúc xương cổ, bán được giá.'),
    ('Relic Copper', 'Relic Copper is an ancient copper coin; sell it for money.', 'Relic Copper là đồng xu đồng cổ; đem bán lấy tiền.'),
    ('Relic Silver', 'Relic Silver is an ancient silver coin; sell it for money.', 'Relic Silver là đồng xu bạc cổ; đem bán lấy tiền.'),
    ('Relic Gold', 'Relic Gold is an ancient gold coin; sell it for money.', 'Relic Gold là đồng xu vàng cổ; đem bán lấy tiền.'),
    ('Relic Vase', 'Relic Vase is an ancient vase; sell it for money.', 'Relic Vase là chiếc bình cổ; đem bán lấy tiền.'),
    ('Relic Band', 'Relic Band is an ancient bracelet; sell it for money.', 'Relic Band là chiếc vòng tay cổ; đem bán lấy tiền.'),
    ('Relic Statue', 'Relic Statue is an ancient statue; sell it for a lot of money.', 'Relic Statue là bức tượng cổ; đem bán được nhiều tiền.'),
    ('Relic Crown', 'Relic Crown is an ancient crown; sell it for a great deal of money.', 'Relic Crown là chiếc vương miện cổ; đem bán được rất nhiều tiền.'),
]: _add(_n, 'bag', 1, _en, _vi)
for _n, _other in [('Shoal Salt', 'Shoal Shell'), ('Shoal Shell', 'Shoal Salt')]:
    _add(_n, 'bag', 3, f'Four {_n} plus four {_other} can be traded for a Shell Bell.',
         f'Bốn {_n} cùng bốn {_other} đổi được một Shell Bell.')
# Ruby/Sapphire/Emerald: a treasure hunter trades each Shard for a stone; Platinum and Ultra Sun/Moon: move tutors
for _c, _stone in [('Red', 'Fire Stone'), ('Blue', 'Water Stone'), ('Yellow', 'Thunder Stone'), ('Green', 'Leaf Stone')]:
    _n = _c + ' Shard'
    _add(_n, 'bag', 3, f'Trade a {_n} to a treasure hunter for a {_stone}.', f'Đổi {_n} với một người săn kho báu để lấy {_stone}.',
         gens=[(4, f'Move tutors take {_n}s as payment for teaching moves.', f'Người dạy chiêu nhận {_n} làm tiền công dạy chiêu.')])
# Wings (Feathers in Sword/Shield): one effort point each; Pretty Wing is only for selling
for _w, _stat in [('Health', 'HP'), ('Muscle', 'Attack'), ('Resist', 'Defense'), ('Genius', 'Sp. Atk'), ('Clever', 'Sp. Def'), ('Swift', 'Speed')]:
    _add(_w + ' Wing', 'bag', 5, f'{_w} Wing adds one {_stat} effort point (EV).', f'{_w} Wing cộng 1 EV vào {VI_STAT[_stat]}.',
         gens=[(8, f'{_w} Feather adds one {_stat} effort point (EV).', f'{_w} Feather cộng 1 EV vào {VI_STAT[_stat]}.')])
_add('Pretty Wing', 'bag', 5, 'Pretty Wing does nothing when used; it is only for selling.', 'Pretty Wing không có tác dụng gì, chỉ để bán.',
     gens=[(8, 'Pretty Feather does nothing when used; it is only for selling.', 'Pretty Feather không có tác dụng gì, chỉ để bán.')])
_add('Ability Capsule', 'bag', 6, "Ability Capsule switches a Pokémon to its other regular Ability (not a Hidden one).",
     'Ability Capsule đổi đặc tính của Pokémon sang đặc tính thường còn lại (không phải đặc tính ẩn).')
_add('Ability Patch', 'bag', 8, "Ability Patch changes a Pokémon's Ability to its Hidden Ability.",
     'Ability Patch đổi đặc tính của Pokémon sang đặc tính ẩn.')
_add('Bottle Cap', 'bag', 7, 'Bottle Cap: Hyper Training maxes one stat of a level 100 Pokémon.',
     'Bottle Cap: Hyper Training nâng một chỉ số của Pokémon level 100 lên tối đa.')
_add('Gold Bottle Cap', 'bag', 7, 'Gold Bottle Cap: Hyper Training maxes every stat of a level 100 Pokémon.',
     'Gold Bottle Cap: Hyper Training nâng mọi chỉ số của Pokémon level 100 lên tối đa.')
for _n in ('Helix Fossil', 'Dome Fossil', 'Root Fossil', 'Claw Fossil', 'Skull Fossil', 'Armor Fossil',
           'Cover Fossil', 'Plume Fossil', 'Jaw Fossil', 'Sail Fossil'):
    _add(_n, 'bag', 1, f'{_n} is a fossil: have it revived into a Pokémon in this game.',
         f'{_n} là hoá thạch: đem đi hồi sinh thành Pokémon ngay trong game này.')
_add('Old Amber', 'bag', 1, 'Old Amber holds the genes of an ancient Pokémon: have it revived in this game.',
     'Old Amber chứa gen của Pokémon cổ đại: đem đi hồi sinh thành Pokémon ngay trong game này.')
for _n in ('Fossilized Bird', 'Fossilized Fish', 'Fossilized Drake', 'Fossilized Dino'):
    _add(_n, 'bag', 8, f'{_n} is half a fossil: have it revived together with another half.',
         f'{_n} là nửa hoá thạch: ghép với một nửa khác để hồi sinh thành Pokémon.')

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
# is left out there (and printed) rather than guessed. Let's Go has no vitamins (its Candies raise AVs instead); its
# PP Up/PP Max, Repels and Escape Rope are not certain enough to list.
LETS_GO_BAG = {'Rare Candy', 'Nugget', 'Helix Fossil', 'Dome Fossil', 'Old Amber'}

# Games by version group, for the bag items whose generation (all PokeAPI can tell) is wider than the games that
# really have them and use them as the sentence says.
GROUP = {'rb': ('red', 'blue'), 'y': ('yellow',), 'gs': ('gold', 'silver'), 'c': ('crystal',), 'rs': ('ruby', 'sapphire'),
         'e': ('emerald',), 'frlg': ('firered', 'leafgreen'), 'dp': ('diamond', 'pearl'), 'pt': ('platinum',),
         'hgss': ('heartgold', 'soulsilver'), 'bw': ('black', 'white'), 'b2w2': ('black-2', 'white-2'), 'xy': ('x', 'y'),
         'oras': ('omega-ruby', 'alpha-sapphire'), 'sm': ('sun', 'moon'), 'usum': ('ultra-sun', 'ultra-moon'),
         'lgpe': ('lets-go-pikachu', 'lets-go-eevee'), 'swsh': ('sword', 'shield')}
def _in(*groups): return {k for g in groups for k in GROUP[g]}
ONLY = {
    'Heart Scale': _in('rs', 'e', 'dp', 'pt', 'hgss', 'bw', 'b2w2', 'xy', 'oras', 'sm', 'usum'),  # traded to the move relearner
    'Shoal Salt': _in('rs', 'e', 'oras'), 'Shoal Shell': _in('rs', 'e', 'oras'),                  # Shoal Cave's Shell Bell
    'Poké Doll': _in('rb', 'y', 'gs', 'c', 'rs', 'e', 'frlg', 'dp', 'pt', 'hgss'),
    'Fluffy Tail': _in('rs', 'e', 'dp', 'pt'),
    'Honey': _in('dp', 'pt', 'bw', 'b2w2'),
    'Rare Bone': _in('dp', 'pt', 'bw', 'b2w2', 'xy', 'oras', 'sm', 'usum', 'swsh'),
    'Helix Fossil': _in('rb', 'y', 'frlg', 'dp', 'pt', 'lgpe'), 'Dome Fossil': _in('rb', 'y', 'frlg', 'dp', 'pt', 'lgpe'),
    'Old Amber': _in('rb', 'y', 'frlg', 'dp', 'pt', 'lgpe'),
    'Root Fossil': _in('rs', 'e', 'dp', 'pt', 'oras'), 'Claw Fossil': _in('rs', 'e', 'dp', 'pt', 'oras'),
    'Skull Fossil': _in('dp', 'pt'), 'Armor Fossil': _in('dp', 'pt'),
    'Cover Fossil': _in('bw'), 'Plume Fossil': _in('bw'), 'Jaw Fossil': _in('xy'), 'Sail Fossil': _in('xy'),
    'Fossilized Bird': _in('swsh'), 'Fossilized Fish': _in('swsh'), 'Fossilized Drake': _in('swsh'), 'Fossilized Dino': _in('swsh'),
}
for _c in ('Red', 'Blue', 'Yellow', 'Green'): ONLY[_c + ' Shard'] = _in('rs', 'e', 'pt', 'usum')   # traded for stones / to move tutors
for _n in ('Relic Copper', 'Relic Silver', 'Relic Gold', 'Relic Vase', 'Relic Band', 'Relic Statue', 'Relic Crown'):
    ONLY[_n] = _in('bw', 'b2w2')
for _w in ('Health', 'Muscle', 'Resist', 'Genius', 'Clever', 'Swift', 'Pretty'): ONLY[_w + ' Wing'] = _in('bw', 'b2w2', 'swsh')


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
    if e.get('held') and gen <= e.get('held_until', 99): out['held'] = e['held']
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
    item_game_indices lists its generation (or EXTRA_BAG names the game), and ONLY, when it names the item, names the
    game; Let's Go only for LETS_GO_BAG. The kind is
    the resolved one (Exp. All is a key item), so it is not always 'bag'. An item with no sentence yet is not listed."""
    out, left = [], []
    for name in BAG:
        if name in EXTRA_BAG: here = key in EXTRA_BAG[name]
        else:
            pid = item_id.get(pokeapi_name(name))
            here = pid is not None and gen in item_gen.get(pid, ())
        if no_items and name not in LETS_GO_BAG: here = False
        if name in ONLY and key not in ONLY[name]: here = False
        if not here: left.append(shown_name(name, gen)); continue
        e = resolve(name, gen, table)
        if e is None or not e.get('en'): continue
        out.append({'n': shown_name(name, gen), 'k': e['kind'], 'en': e['en'], 'vi': e['vi']})
    return out, left
