# What players ask during a playthrough — research notes (2026-12-02)

Three research passes for the Ask tab (summaries of subagent reports; quotes are real phrasings as found, typos kept). Used to build the question test set (`tests/questions.json`); the owner's own held-out questions are kept apart.

Limits: Reddit could not be opened (titles and search snippets only); Facebook could not be scraped (snippets only); Google "People also ask" not reachable. GameFAQs, Smogon, Voz, GameVN were read in full.

## English: forums (GameFAQs, Reddit titles)

1. Rate my team / which 6 (very high): "how would you peeps rate my team?", "Rate my team plz", "What 6 pokemon should I use? I am stuck between 7", "Which Pokémon should I add to my team?", "Cannot decide on my team for White", "what should my 6th team member be"
2. Beat a boss (very high): "How do I beat Elesa?", "How do I beat (the second gym leader)? I can't seem to survive takedown or retailiate.", "How tf do I beat ghestis' hydreigon in Pokémon white?"
3. Is X worth using (high): "Is Throh worth using?", "Should I use Lilligant? Just caught one at Pinwheel Forest", "Is Snivy worth keeping?", "Is Zoroark good to have against the Elite 4?", "Swanna vs Swoobat", "chandelure or darmanitan", "is it worth training dragonite in-game"
4. Teach this move (high): "Should I teach Camerupt this move?", "Who should I teach Brick Break to?", "Should I teach my Pignite HM-Strength?", "Move set for my Umbreon", "which move should I delete?"
5. Item/TM location (high, no data): "Where can I find the EXP share?", "Where can I find (fire stone & water stone)?", "Where Do You Find The Everstone?"
6. Where to catch / rarity (medium-high): "Where can I find emolga? Or the electric/flying type pokemon.", "How early can I find a pikachu?", "how rare a each pokemon is for each route?", "how do I get water Pokemon?"
7. Level needed (medium-high): "What level should my party be going into the Elite 4?", "Am I ready for the E4?", "pokemon white level caps"
8. When to evolve (medium): "When should I Evolve my Pikachu in Pokémon Red?", "What Lvl should you evolve Nidorino ??", "do i have to evolve my pokemon?", "pokemon white when should i evolve lampent"
9. How X evolves (medium): "How do i evolve eevee into espeon and umbreon?", "how to evolve karrablast without trading", "what pokemon evolves with a dusk stone"
10. Held item (medium): "What item should i put on my darmanitan?", "volcarona hold item", "best held item for infernape"
11. Nature/ability (low-medium), story progress (medium, no data), version exclusives, HM carriers (low)

## English: search autocomplete and guides (keyword style)

"pokemon white what level does sandile evolve", "when does zorua evolve", "pokemon white where to find axew", "pokemon white best team with oshawott", "pokemon white elesa team", "pokemon white how to beat elesa", "n final team", "what level does serperior learn leaf storm", "can zorua learn flamethrower", "pokemon white haxorus best moveset", "what is weak to psychic", "pokemon white dragon weakness", "what pokemon is good against electric", "pokemon white is munna good", "is throh good". Players rarely repeat the game name when the app already knows it.

Experienced-player criteria (Smogon BW in-game tiers): availability (how early, encounter rate, backtracking/HM), typing vs major battles, stats (low Speed ranked lower), movepool (level-up + TMs; detour TMs count against), contribution to major battles. Good answers name level milestones ("evolve Drilbur at 33 to learn Earthquake earlier"), which gyms it wins or struggles with, shared weaknesses and coverage gaps, redundancy, and one concrete swap available now.

## Vietnamese (Voz, GameVN; Facebook/YouTube/TikTok snippets)

Pattern: "con [Name] …" + ở đâu / mấy / gì / không(ko) / sao; "cho (em/mình) hỏi", "mấy bác/thím", "mn", "ạ/vậy/nhỉ". Names are English.

- Catch: "Mấy bác cho hỏi trong Emerald có bắt được con Muk không vậy. Nếu có thì bắt ở đâu", "Con này bắt ở đâu trong Pokemon Emerald?", "Chỉ mình vị trí con này bắt ở đâu ?", "có mew ở bản này không vậy"
- Evolve: "Riolu tiến hóa ở level bao nhiêu", "Cá chép lv mấy tiến hóa thành gyarados vậy ạ", "con này cấp bao nhiêu tiến hóa", "có vài con Pokemon phải Trade mới Tiến hóa được đúng không"
- Should evolve: "Nên tiến hoá Pokemon nào?", "nên nuôi up tiến hóa luôn, hay để sau này đi bắt nhỉ? Có khác gì nhau ko?"
- Team: "đang cầm: Venusaur, Raichu, Nidoking, Arcanine thì thêm 2 slot gì để đập E4 đây mấy thím?", "build đội hình đánh tứ thiên?", "nên ghép team thế nào để ... đấu Gym"
- Moves: "2 con Nidoking, Arcanine nên lắp skill gì cho nó nhỉ?", "Nên học chiêu gì", "hỏi cách build move"
- Matchups: "không có con hệ đá/đất thì đấm sao được hệ điện", "1 Ice để hạ dragon và 1 psychic để hạ ghost", "dùng con gì", "con nào mạnh hơn"
- Items: "Item này nên dùng con nào vậy mn", "cách lên held item ... cho con này"
- Rarity: "Pokemon ... hiếm có tỉ lệ xuất hiện dưới 10% khó bắt thế nào?"
- Without diacritics: "ko", "dc/đc", "v" (vậy), "bt" (biết), "mn", "bat o dau", "tien hoa"

Glossary (VI → EN): hệ/thuộc tính = type; Thường Normal, Lửa Fire, Nước Water, Cỏ Grass, Điện Electric, Băng Ice, Giác Đấu Fighting, Độc Poison, Đất Ground, Bay Flying, Tâm Linh Psychic, Bọ Bug, Đá Rock, Ma Ghost, Rồng Dragon, Bóng Tối Dark, Thép Steel, Tiên Fairy; khắc hệ/khắc chế/tương khắc/khắc tinh = type matchup, bị khắc = weak to, hạ/đấm/vả = beat; chiêu/chiêu thức/skill/move, lắp skill/học chiêu = teach, bộ chiêu = moveset; đặc tính/abi = ability; cầm/giữ/held + item/vật phẩm/đồ = held item, đá tiến hóa = evolution stone; tiến hóa/evo = evolve; level/lv/cấp = level, cày/up lv = grind; chỉ số = stats; bản tính = nature; đội hình/team/dàn, slot; bắt/thu phục = catch, tỉ lệ (xuất hiện/gặp) = encounter rate, hiếm = rare, khác màu/shiny; hoang dã = wild, map/vùng = area; gym/gym leader/trùm = boss, E4/tứ thiên vương = Elite Four, nhà vô địch = champion; trade/trao đổi; bản = version.

Other names: older fans use Japanese names from the VTV/HTV3 dub (Hitokage = Charmander, Fushigidane = Bulbasaur, Zenigame = Squirtle, Pikachu same); casual nicknames: cá chép = Magikarp, rồng mập = Dragonite, chuột điện = Pikachu.

Sources: smogon.com/ingame/guides/bw_ingametiers; gamefaqs.gamespot.com Pokémon White answers (how-do-i-beat-elesa, how-do-i-beat-the-elite-four, what-6-pokemon-should-i-use) and boards; pokemondb.net/pokebase tag counts; suggestqueries.google.com (≈75 queries); voz.vn threads (dong-game-pokemon-chinh…, hoi-ve-tien-hoa-pokemon, hall-of-fame-pokemon…); forum.gamevn.com ban-luan-ve-pokemon-emerald; vi.wikipedia Lối chơi Pokémon.
