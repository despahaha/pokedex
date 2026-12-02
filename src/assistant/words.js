/* Words players use, for the Ask tab's question reader (from docs/superpowers/research/2026-12-02-player-questions.md).
   Vietnamese is stored without diacritics, as Understand.fold() leaves it. */
const Words = {
  /* filled per kind of question: English and Vietnamese words that point to it (see understand.js) */
  kinds: {},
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
  team: ['my team', 'team', 'party', 'squad', 'doi hinh', 'doi cua toi', 'doi toi', 'doi minh', 'dan'],
};
if (typeof module === 'object' && module.exports) module.exports = Words;
