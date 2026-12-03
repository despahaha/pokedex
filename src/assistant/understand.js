/* Reads a typed question: finds the names in it (Pokémon, bosses, moves, types, places) against the selected game's
   own data, tolerating typos and Vietnamese without accents. Names only ever come from the data, never from the model.
   Runs in the page (built in by build.py) and in Node tests. */
const Understand = (() => {
  const W = typeof Words !== 'undefined' ? Words : require('./words.js');

  /* lower case, Vietnamese accents removed (đ → d), punctuation to spaces */
  const fold = text => String(text).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd')
    .toLowerCase().replace(/[^a-z0-9♀♂]+/g, ' ').trim();

  function editDist(a, b) {
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }
  /* short names must match exactly: "Rest", "Natu" and "Ekans" hide inside ordinary words */
  const slack = n => n >= 9 ? 2 : n >= 6 ? 1 : 0;
  const squash = s => fold(s).replace(/ /g, '');

  /* Every name from `list` found in the words of `tokens` (one to four words at a time, joined), as
     { idx, from, to, dist, len } with word positions. */
  const COMMON = new Set(W.common || []);
  function find(tokens, list, tag) {
    const keys = list.map(squash), hits = [];
    for (let i = 0; i < tokens.length; i++) {
      let s = '';
      for (let j = i; j < Math.min(tokens.length, i + 4); j++) {
        s += tokens[j];
        // an everyday word, or a name with a number in it ("Route 6"), must match exactly
        const strict = tokens.slice(i, j + 1).some(t => COMMON.has(t));
        keys.forEach((k, idx) => {
          if (!k || Math.abs(k.length - s.length) > slack(k.length)) return;
          const d = k === s ? 0 : slack(k.length) && !strict && !/\d/.test(k) ? editDist(s, k) : 99;
          if (d <= slack(k.length)) hits.push({ tag, idx, from: i, to: j + 1, dist: d, len: k.length });
        });
      }
    }
    return hits;
  }
  /* one reading per stretch of words: the closest, then the one covering more words, then the longer name; on a full
     tie a move beats a type of the same name ("Psychic"), and the type is still noted from the move */
  const RANK = { move: 0, type: 1 };
  function settle(hits) {
    hits.sort((a, b) => a.dist - b.dist || (b.to - b.from) - (a.to - a.from) || b.len - a.len || (RANK[a.tag] ?? 2) - (RANK[b.tag] ?? 2));
    const kept = [];
    for (const h of hits) if (!kept.some(k => h.from < k.to && k.from < h.to)) kept.push(h);
    return kept.sort((a, b) => a.from - b.from);
  }
  const has = (padded, phrases) => phrases.some(p => padded.includes(' ' + p + ' '));
  /* a place's short name: "Castelia City (Game Freak)" can be asked about as "castelia" */
  const shortPlace = l => l.replace(/\s*\(.*\)$/, '').replace(/ (City|Town)$/, '');

  /* The games a question names, as { from, dest } game keys or nulls. Longer names first, so "white 2" is not "white". */
  function gamesNamed(tokens, taken = new Set()) {
    // `taken`: word positions already read as a move, boss or place ("X Scissor", "Red" the boss); a name followed by an
    // item word ("Moon Stone", "Black Belt") is the item
    const G = W.games, out = { from: null, dest: null }, used = new Set(taken);
    const named = [...G.long.map(g => [...g, true]), ...G.short.map(g => [...g, false])].sort((a, b) => b[0].length - a[0].length);
    for (const [phrase, key, isLong] of named) {
      const words = phrase.split(' ');
      for (let i = 0; i + words.length <= tokens.length; i++) {
        if (words.some((w, j) => tokens[i + j] !== w || used.has(i + j))) continue;
        if (G.itemWords.includes(tokens[i + words.length])) continue;
        let b = i - 1;
        while (b >= 0 && G.filler.includes(tokens[b])) b--;
        const before = b >= 0 ? tokens[b] : '';
        const role = G.to.includes(before) ? 'dest' : G.from.includes(before) || isLong ? 'from' : null;
        if (!role) continue;
        words.forEach((w, j) => used.add(i + j));
        if (!out[role]) out[role] = key;
      }
    }
    return out;
  }

  /* The items a question names, as { names, words, tmMove }: canonical names or TM labels; the word positions they
     take (kind words there don't count); and, for "TM Bulldoze", the move that is that TM. A group name ("rod", "bike")
     becomes the members this game has. */
  function itemsNamed(data, tokens, folded, hits, itemList, aliasKeys) {
    const out = [], words = new Set(), inGame = (data.itemNames || []);
    const take = (h, name) => { for (let j = h.from; j < h.to; j++) words.add(j); if (name && !out.includes(name)) out.push(name); };
    for (const h of hits) {
      if (h.tag === 'item') take(h, itemList[h.idx]);
      if (h.tag === 'ialias') take(h, W.itemAliases[aliasKeys[h.idx]]);
    }
    // "TM78", "tm 78", "TM078", "HM03", "TR01"
    for (const m of folded.matchAll(/\b(tm|hm|tr) ?0*(\d{1,3})\b/g)) {
      const label = m[1].toUpperCase() + String(+m[2]).padStart(2, '0');
      if (!out.includes(label)) out.push(label);
      const at = folded.slice(0, m.index).split(' ').filter(Boolean).length;
      for (let j = at; j < at + (m[0].includes(' ') ? 2 : 1); j++) words.add(j);
    }
    // "TM Bulldoze", "Bulldoze TM", "TM của Bulldoze": the move's TM in this game
    let tmMove = -1;
    for (const h of hits.filter(x => x.tag === 'move')) {
      const before = tokens[h.from - 1] === 'cua' ? h.from - 2 : h.from - 1;
      const at = /^(tm|hm)$/.test(tokens[before] || '') ? before : /^(tm|hm)$/.test(tokens[h.to] || '') ? h.to : -1;
      const tm = inGame.find(x => x.length > 4 && x[4] === h.idx);
      if (at < 0 || !tm) continue;
      if (!out.includes(tm[0])) out.push(tm[0]);
      take(h); words.add(at); if (at === before && tokens[h.from - 1] === 'cua') words.add(h.from - 1);
      tmMove = h.idx;
    }
    // a group stands for the members this game has places for (else itself)
    const names = [];
    for (const n of out) {
      const group = W.itemGroups[n === 'Fishing Rod' ? 'rod' : n];
      const has = group ? group.filter(g => (inGame.find(x => x[0] === g) || [])[3]) : [];
      for (const g of has.length ? has : [group ? (n === 'rod' ? group[0] : n) : n]) if (!names.includes(g)) names.push(g);
    }
    return { names, words, tmMove };
  }

  /* an item read with a typo must be one word for one word, each at most one letter off ("choise scarf", "leftover"):
     ordinary words joined up are not an item ("hardest one" is not Hard Stone, "everyone" is not Everstone) */
  function itemLike(tokens, h, name) {
    if (!h.dist) return true;
    const want = fold(name).split(' '), got = tokens.slice(h.from, h.to);
    return got.length === want.length && got.every((t, j) => editDist(t, want[j]) <= Math.min(1, slack(want[j].length)));
  }

  function names(data, text, { lastMon = null, team = [] } = {}) {
    let folded = fold(text);
    folded = folded.replace(/\bduong (\d+)\b/g, 'route $1');            // "đường 6" = Route 6
    const padded = ' ' + folded + ' ', tokens = folded.split(' ').filter(Boolean);
    const monNames = data.mons.map(m => m.n), others = data.otherMons || [];
    const itemNames = data.itemNames || [], itemList = itemNames.map(x => x[0]), aliasKeys = Object.keys(W.itemAliases || {});
    const places = data.locs.map(shortPlace);
    const hits = settle([
      ...find(tokens, monNames, 'mon'), ...find(tokens, others, 'other'),
      ...find(tokens, data.moves.map(m => m[0]), 'move'), ...find(tokens, data.otherMoves || [], 'othermove'),
      ...find(tokens, data.bosses.map(b => b[1]), 'boss'), ...find(tokens, places, 'place'),
      // type names exactly, so "electric" is the type and not a one-letter-off Electrike
      ...find(tokens, data.types, 'type').filter(h => h.dist === 0),
      // items: their names, and other names for them ("đá lửa", "xe đạp", "rod"); a longer item name wins over a move,
      // type or Pokémon inside it ("Thunder Stone", "Fire Stone")
      ...find(tokens, itemList, 'item').filter(h => itemLike(tokens, h, itemList[h.idx])), ...find(tokens, aliasKeys, 'ialias'),
    ]);
    const of = tag => hits.filter(h => h.tag === tag);
    const items = itemsNamed(data, tokens, folded, hits, itemList, aliasKeys);
    const mons = of('mon').map(h => data.mons[h.idx].i);
    for (const [alias, name] of Object.entries(W.aliases)) {
      const m = has(padded, [alias]) && data.mons.find(x => x.n === name);
      if (m && !mons.includes(m.i)) mons.push(m.i);
    }
    if (!mons.length && lastMon != null && has(padded, W.pronouns)) mons.push(lastMon);
    const notInGame = of('other').map(h => others[h.idx]);

    // types: an English type name read above (or a move that shares its name), else a Vietnamese one after "he"
    let type = of('type').length ? of('type')[0].idx : -1;
    const moveHit = of('move')[0];
    const typeLike = !!moveHit && data.types.includes(data.moves[moveHit.idx][0]);
    if (type < 0 && typeLike) type = data.types.indexOf(data.moves[moveHit.idx][0]);
    if (type < 0) {
      const vi = Object.entries(W.types).map(([v, en]) => [padded.indexOf(' he ' + v + ' '), en])
        .filter(([at, en]) => at >= 0 && data.types.includes(en)).sort((x, y) => x[0] - y[0])[0];
      if (vi) type = data.types.indexOf(vi[1]);
    }

    // bosses: a name, or a group word (the Elite Four member of a named type, else the first one; the champion; gym N)
    // a boss whose name is an everyday word (Will) counts only after "beat/vs/against…", and never over another boss named
    const bossHits = of('boss'), plain = bossHits.filter(h => !COMMON.has(squash(data.bosses[h.idx][1])));
    const meant = bossHits.find(h => h.from > 0 && W.beat.includes(tokens[h.from - 1]));
    let boss = plain.length ? plain[0].idx : meant ? meant.idx : -1;
    if (boss < 0 && has(padded, W.groups.e4)) {
      const e4 = data.bosses.map((b, i) => i).filter(i => /^Elite Four/.test(data.bosses[i][2]));
      boss = e4.find(i => type >= 0 && data.bosses[i][4] === type) ?? e4[0] ?? -1;
    }
    if (boss < 0 && has(padded, W.groups.champion)) boss = data.bosses.findIndex(b => /champion/i.test(b[0]));
    const gym = /\bgym (?:thu )?(\d)\b/.exec(folded);
    if (boss < 0 && gym) boss = data.bosses.findIndex(b => b[2].startsWith('Gym ' + gym[1] + ' '));

    // games named: a source after "from/từ", a destination after "to/sang"; the selected game is never either
    const taken = new Set(hits.filter(h => ['move', 'othermove', 'boss', 'place'].includes(h.tag)).flatMap(h => Array.from({ length: h.to - h.from }, (_, j) => h.from + j)));
    const games = gamesNamed(tokens, taken), other = k => k && k !== data.key ? k : null;
    return {
      items: items.names, itemWords: items.words,
      from: other(games.from), dest: other(games.dest), toGame: !!games.dest,
      mons, mon: mons.length ? mons[0] : null, boss,
      move: hits.filter(h => h.tag === 'move' && !items.words.has(h.from)).length ? hits.filter(h => h.tag === 'move' && !items.words.has(h.from))[0].idx : -1,
      tmMove: items.tmMove,
      type, typeLike, place: of('place').length ? of('place')[0].idx : -1, notInGame,
      myTeam: has(padded, W.team), nextBoss: has(padded, W.groups.next),
    };
  }

  const KINDS = ['team_rate', 'team_fit', 'worth', 'boss', 'level', 'move', 'moveset', 'item', 'catch', 'evolve', 'matchup', 'info', 'transfer', 'itemwhere'];

  /* The kind of question: word weights, then the names found shift them. `sure` needs a clear winner backed by
     enough evidence; otherwise `choices` are offered (or the model picks among them). */
  function parse(data, text, ctx = {}) {
    const n = names(data, text, ctx);
    // the words of an item's name don't point to a kind ("good" in Good Rod, "đạp" in xe đạp)
    const words = fold(text).split(' ').filter((t, i) => !n.itemWords.has(i)).join(' ');
    const padded = ' ' + words + ' ';
    // the same words without plural endings: "weaknesses" → weakness, "resists" → resist
    const single = ' ' + words.split(' ').map(t => t.length > 4 && /sses$/.test(t) ? t.slice(0, -2) : t.length > 3 && /[^s]s$/.test(t) ? t.slice(0, -1) : t).join(' ') + ' ';
    const score = Object.fromEntries(KINDS.map(k => [k, 0]));
    for (const k of KINDS) for (const [w, v] of W.kinds[k] || []) if (padded.includes(' ' + w + ' ') || single.includes(' ' + w + ' ')) score[k] += v;
    // items: "where is TM78", "where to get the move Bulldoze" (a TM in this game); else the kind's words count for nothing
    if (!score.itemwhere) n.items = n.items.filter(x => !(W.itemPlain || []).includes(x));
    if (!n.items.length && n.move >= 0 && n.mon == null && score.itemwhere) {
      const tm = (data.itemNames || []).find(x => x.length > 4 && x[4] === n.move);
      if (tm) { n.items = [tm[0]]; score.itemwhere += 6; }
    }
    // an item with a where word, or alone, is where to get it; beside a Pokémon or another kind's words it is not
    // ("should Excadrill learn TM26", "Onix Metal Coat")
    const alone = n.mon == null && KINDS.every(k => k === 'itemwhere' || score[k] <= 0);
    if (n.items.length && (score.itemwhere > 0 || alone)) { score.itemwhere += 3; score.catch -= 3; if (score.item > 0) score.item += 3; }
    else score.itemwhere = 0;
    // a TM or HM named stands for its move too ("should Excadrill learn TM26")
    if (n.move < 0) {
      const tm = n.items.map(x => (data.itemNames || []).find(e => e[0] === x && e.length > 4)).find(Boolean);
      if (tm) n.move = tm[4];
    }
    const team = ctx.team || [];
    const fitWords = score.team_fit;                          // swap / replace / add / fit … in the words themselves
    const stranger = n.mons.find(id => !team.includes(id));
    const two = n.mons.length >= 2;
    // what the names say
    if (n.move >= 0 && !(n.typeLike && score.move === 0)) score.move += 2;
    // "is Dragon Claw good on Fraxure" judges the move, not the Pokémon
    if (n.move >= 0 && !n.typeLike && /\bgood\b/.test(padded)) { score.worth -= 3; score.move += 2; }
    if (n.move >= 0 && /\b(replace|forget|delete|quen|bo)\b/.test(padded)) score.move += 3;   // "should I replace False Swipe" 
    if (n.move >= 0 && /\b(what level|level may|lv may|at what)\b/.test(padded)) score.info += 5;
    if (n.move >= 0 && /\bcan \w+ learn\b/.test(padded)) score.info += 5;
    if (n.place >= 0) score.catch += 3;
    // a game named as where it comes from, or where it goes: about bringing it over
    if (n.from) score.transfer += 4;
    if (n.toGame) score.transfer += 3;   // "sang White", even when White is the selected game
    if (/ game khac /.test(padded)) score.matchup -= 4;
    if (n.move >= 0 && !n.from && !n.toGame) score.transfer -= 3;   // "chuyển Slash sang X-Scissor" changes a move   // "khác" of "game khác" is not "khắc" (matchup)
    // a set of moves asked for without naming one; "Fraxure moves" alone means the same
    if (score.moveset && n.move < 0) score.moveset += 4;
    if (n.mon != null && n.move < 0 && fold(text).split(' ').length <= 3 && /\b(moves?|chieu)\b/.test(padded)) score.moveset += 6;
    if (n.type >= 0 && n.mon == null) score.matchup += 3;
    if (n.boss >= 0 || n.nextBoss) { score.boss += 2; score.level += score.level ? 2 : 0; }
    if (n.myTeam) { score.team_rate += 1; score.team_fit += 1; }
    if (n.myTeam && (score.team_fit >= 3 || stranger != null && score.team_fit >= 2)) score.team_fit += 3;
    if (fitWords && two && n.mons.some(id => team.includes(id)) && stranger != null) score.team_fit += 3;
    if (stranger != null && score.team_fit >= 2) score.team_fit += 2;   // "should I replace with Krookodile" 
    if (two && !n.mons.some(id => team.includes(id))) score.worth += 2;
    if (/\bfinal\b|dang cuoi/.test(padded)) score.worth += 3;
    if (score.evolve && /\b(what level|level|lv|when|khi nao|bao nhieu|may)\b/.test(padded)) score.evolve += 2;
    if (score.level && score.evolve) score.level -= 3;           // "what level does X evolve" is about evolving
    if (score.level && score.info >= 4) score.level -= 3;        // "what level does X learn Y" is a fact
    if (score.team_rate && score.team_fit >= 5) score.team_rate -= 2;
    const ranked = KINDS.slice().sort((a, b) => score[b] - score[a]);
    const top = ranked[0], best = score[top], second = score[ranked[1]];
    const kind = best > 0 ? top : 'other';
    const sure = best >= 3 && best - second >= 1;
    const choices = ranked.filter(k => score[k] > 0).slice(0, 4);
    if (kind !== 'other' && !choices.includes(kind)) choices.unshift(kind);
    // for a team question the Pokémon asked about is the one not on the team
    const mon = kind === 'team_fit' && stranger != null ? stranger : n.mon;
    // always offer a few kinds to pick from, the likely ones first
    for (const k of ['team_rate', 'catch', 'item', 'evolve', 'worth']) if (choices.length < 4 && !choices.includes(k)) choices.push(k);
    return { ...n, mon, kind, sure, choices, score };
  }

  return { fold, names, parse, KINDS, _editDist: editDist };
})();
if (typeof module === 'object' && module.exports) module.exports = Understand;
