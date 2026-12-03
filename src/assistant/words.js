/* Words players use, for the Ask tab's question reader (from docs/superpowers/research/2026-12-02-player-questions.md).
   Vietnamese is stored without diacritics, as Understand.fold() leaves it. */
const Words = {
  /* words that point to each kind of question, with a weight (English and Vietnamese, accents removed). The kind with
     the highest total wins; understand.js adds weight for the names it found. */
  kinds: {
    // "đem"/"mang" alone are left out: they fold to "dem" (night) and "mang" (network)
    transfer: [['transfer', 4], ['bring', 3], ['move over', 3], ['from another game', 5], ['another game', 3], ['other game', 3],
      ['trade from', 3], ['chuyen', 3], ['tu game khac', 5], ['o game khac', 5], ['game khac', 3], ['qua game', 3], ['sang game', 3], ['trao doi', 1]],
    team_rate: [['rate', 2], ['rating', 2], ['review', 2], ['danh gia', 3], ['cham', 2], ['how good is my team', 3], ['is my team good', 3],
      ['look through my team', 2], ['look thourgh my team', 2], ['my team', 1], ['doi hinh', 1]],
    team_fit: [['swap', 3], ['replace', 2], ['switch', 2], ['add', 2], ['put', 2], ['fit', 3], ['fits', 3], ['6th', 3], ['sixth', 3], ['slot', 2],
      ['team member', 2], ['member', 2], ['in my team', 2], ['to my team', 2], ['thay', 2], ['them', 2], ['hop', 3], ['vao doi', 3], ['ghep', 2], ['should i add', 3], ['who should i add', 5], ['who to add', 5]],
    worth: [['worth', 3], ['any good', 3], ['viable', 3], ['should i train', 3], ['should i use', 3], ['keep', 1], ['vs', 3], ['or', 1],
      ['better', 1], ['final evolution', 3], ['final form', 3], ['dang cuoi', 3], ['nuoi', 3], ['manh khong', 3], ['co manh', 3], ['tot khong', 3], ['good', 3]],
    boss: [['beat', 3], ['defeat', 3], ['how to beat', 3], ['ready for', 3], ['ready', 1], ['use', 1], ['uses', 2], ['leader', 2], ['gym', 1],
      ['danh', 2], ['dap', 2], ['ha', 1], ['the nao', 1], ['dung con gi', 2]],
    level: [['what level', 2], ['level should', 3], ['level cap', 3], ['level caps', 3], ['underleveled', 3], ['level bao nhieu', 3], ['lv bao nhieu', 3],
      ['can level', 3], ['cap do', 2]],
    move: [['learn', 2], ['teach', 3], ['forget', 3], ['delete', 3], ['move', 2], ['moves', 1], ['skill', 3], ['lap skill', 3],
      ['hoc', 2], ['chieu', 3], ['quen', 3], ['chieu nao', 2], ['change', 2]],
    /* a whole set of moves for a Pokémon, without a photo (understand.js adds weight when no move is named) */
    moveset: [['best moves', 4], ['best move', 3], ['best moveset', 4], ['moveset', 4], ['all moves', 4], ['all move', 4], ['strongest moves', 4],
      ['strongest move', 3], ['good moves', 3], ['chieu manh nhat', 4], ['bo chieu', 3], ['hoc chieu gi', 3], ['chieu gi', 2], ['skill gi', 3]],
    /* where to get an item: counts only with an item named (understand.js) */
    itemwhere: [['where', 3], ['find', 3], ['get', 2], ['obtain', 4], ['buy', 4], ['how do i get', 4], ['o dau', 3], ['lay', 3],
      ['kiem', 3], ['mua', 4], ['co duoc', 3], ['tim', 2]],
    item: [['hold', 4], ['holding', 4], ['held', 4], ['item', 4], ['items', 4], ['cam', 3], ['vat pham', 4], ['give', 1]],
    catch: [['where', 3], ['find', 3], ['catch', 3], ['get a', 2], ['get', 1], ['location', 3], ['rare', 3], ['spawn', 3], ['encounter', 2],
      ['bat', 3], ['o dau', 3], ['tim', 2], ['gap', 2], ['hiem', 3], ['ti le', 3], ['xuat hien', 3], ['how early', 3]],
    evolve: [['evolve', 4], ['evolves', 4], ['evolution', 3], ['evo', 3], ['tien hoa', 4]],
    matchup: [['weak', 3], ['weakness', 3], ['weak to', 4], ['strong against', 4], ['good against', 4], ['effective', 3], ['resist', 3],
      ['counter', 2], ['beats', 2], ['khac', 4], ['khac he', 4], ['yeu', 3], ['yeu he', 4], ['manh voi', 3]],
    info: [['stats', 4], ['stat', 3], ['base stats', 4], ['ability', 4], ['abilities', 4], ['what type is', 4], ['chi so', 4], ['dac tinh', 4],
      ['what moves will', 4], ['learn later', 3], ['can learn', 2]],
  },
  /* other names for items (folded): Vietnamese names and short forms. "rod" and "Bicycle" stand for a group below */
  itemAliases: {
    'da lua': 'Fire Stone', 'da nuoc': 'Water Stone', 'da sam': 'Thunder Stone', 'da dien': 'Thunder Stone', 'da la': 'Leaf Stone',
    'da mat trang': 'Moon Stone', 'da trang': 'Moon Stone', 'da mat troi': 'Sun Stone', 'da sang': 'Shiny Stone', 'da toi': 'Dusk Stone',
    'da binh minh': 'Dawn Stone', 'da bang': 'Ice Stone', 'xe dap': 'Bicycle', bike: 'Bicycle', bikes: 'Bicycle',
    'can cau': 'rod', rod: 'rod', rods: 'rod', 'fishing rod': 'rod',
  },
  /* an item that stands for all of its kind in the game: the ones the selected game has are asked about */
  itemGroups: {
    Bicycle: ['Bicycle', 'Mach Bike', 'Acro Bike', 'Rotom Bike'],
    rod: ['Old Rod', 'Good Rod', 'Super Rod', 'Fishing Rod'],
  },
  /* item names that are also everyday words: they count only in a "where do I get" question */
  itemPlain: ['Tea', 'Up-Grade', 'Protector'],
  /* Vietnamese type names; only read after "he" (hệ), since most are also everyday words once the accents are gone */
  types: {
    thuong: 'Normal', lua: 'Fire', nuoc: 'Water', co: 'Grass', dien: 'Electric', bang: 'Ice', 'giac dau': 'Fighting',
    doc: 'Poison', dat: 'Ground', bay: 'Flying', 'tam linh': 'Psychic', bo: 'Bug', da: 'Rock', ma: 'Ghost', rong: 'Dragon',
    'bong toi': 'Dark', thep: 'Steel', tien: 'Fairy',
  },
  /* other names for Pokémon: Japanese names from the old anime dub, and Vietnamese nicknames */
  aliases: {
    'ca chep': 'Magikarp', 'chuot dien': 'Pikachu', 'rong map': 'Dragonite',
    fushigidane: 'Bulbasaur', fushigisou: 'Ivysaur', fushigibana: 'Venusaur', hitokage: 'Charmander', lizardo: 'Charmeleon',
    lizardon: 'Charizard', zenigame: 'Squirtle', kameil: 'Wartortle', kamex: 'Blastoise', koiking: 'Magikarp',
    kabigon: 'Snorlax', eievui: 'Eevee', purin: 'Jigglypuff', nyarth: 'Meowth', koduck: 'Psyduck', gangar: 'Gengar',
    iwark: 'Onix', chicorita: 'Chikorita', hinoarashi: 'Cyndaquil', waninoko: 'Totodile', yadon: 'Slowpoke',
  },
  groups: {
    e4: ['elite four', 'elite 4', 'e4', 'tu thien vuong', 'tu thien'],
    champion: ['champion', 'nha vo dich', 'vo dich'],
    next: ['next gym', 'next boss', 'next leader', 'gym tiep', 'gym toi', 'boss tiep', 'boss toi', 'gym sap toi', 'boss sap toi'],
  },
  pronouns: ['it', 'its', 'him', 'her', 'this one', 'that one', 'no', 'con nay', 'con do', 'con no', 'em no'],
  /* everyday words that are never read as a near-miss of a name ("ability" is not Agility, "little" not Flittle) */
  common: ['ability', 'abilities', 'change', 'changes', 'little', 'route', 'team', 'level', 'levels', 'evolve', 'move', 'moves', 'item', 'items',
    'where', 'which', 'should', 'would', 'could', 'about', 'against', 'better', 'catch', 'weak', 'strong', 'train', 'learn', 'teach', 'hold',
    'rate', 'speed', 'attack', 'stats', 'type', 'types', 'will', 'what', 'when', 'this', 'that', 'there', 'boss', 'leader', 'city', 'town',
    'good', 'best', 'worth', 'using', 'keep', 'more', 'most', 'here', 'help', 'them', 'then', 'than', 'does', 'beat', 'need', 'ready', 'find',
    'give', 'nen', 'khong', 'doi', 'hinh', 'cua', 'toi', 'con', 'nao', 'hiem', 'with', 'into', 'your', 'have', 'from', 'they', 'thing'],
  /* words before a boss's name that show it is the boss being asked about (for names that are also English words, like Will) */
  /* game names as typed (folded) → game key; long ones are names on their own, short ones (everyday words like Red,
     Moon or X) count only after a word that points at a game */
  games: {
    long: [['heartgold', 'heartgold'], ['heart gold', 'heartgold'], ['soulsilver', 'soulsilver'], ['soul silver', 'soulsilver'],
      ['firered', 'firered'], ['fire red', 'firered'], ['leafgreen', 'leafgreen'], ['leaf green', 'leafgreen'],
      ['black 2', 'black-2'], ['white 2', 'white-2'], ['omega ruby', 'omega-ruby'], ['alpha sapphire', 'alpha-sapphire'],
      ['ultra sun', 'ultra-sun'], ['ultra moon', 'ultra-moon'], ['lets go pikachu', 'lets-go-pikachu'], ['let s go pikachu', 'lets-go-pikachu'],
      ['lets go eevee', 'lets-go-eevee'], ['let s go eevee', 'lets-go-eevee']],
    short: [['red', 'red'], ['blue', 'blue'], ['yellow', 'yellow'], ['gold', 'gold'], ['silver', 'silver'], ['crystal', 'crystal'],
      ['ruby', 'ruby'], ['sapphire', 'sapphire'], ['emerald', 'emerald'], ['diamond', 'diamond'], ['pearl', 'pearl'], ['platinum', 'platinum'],
      ['black', 'black'], ['white', 'white'], ['x', 'x'], ['y', 'y'], ['sun', 'sun'], ['moon', 'moon'], ['sword', 'sword'], ['shield', 'shield'],
      ['hg', 'heartgold'], ['ss', 'soulsilver'], ['frlg', 'firered'], ['fr', 'firered'], ['lg', 'leafgreen'], ['b2', 'black-2'], ['w2', 'white-2']],
    from: ['from', 'tu', 'ben', 'o'],
    to: ['to', 'into', 'sang', 'qua', 'vao'],
    // may stand between the pointing word and the name: "từ bản HeartGold", "from Pokémon FireRed"
    filler: ['game', 'ban', 'pokemon', 'the'],
    itemWords: ['stone', 'scissor', 'belt', 'powder', 'band', 'orb', 'flute', 'wing', 'berry', 'ball', 'shard', 'scarf', 'glasses', 'herb', 'apricorn', 'plate', 'gem', 'mail', 'ribbon'],
  },
  beat: ['beat', 'vs', 'against', 'fight', 'defeat', 'battle', 'danh', 'dap', 'ha', 'gap'],
  team: ['my team', 'team', 'party', 'squad', 'doi hinh', 'doi cua toi', 'doi toi', 'doi minh', 'dan'],
};
if (typeof module === 'object' && module.exports) module.exports = Words;
