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
  function find(tokens, list, tag) {
    const keys = list.map(squash), hits = [];
    for (let i = 0; i < tokens.length; i++) {
      let s = '';
      for (let j = i; j < Math.min(tokens.length, i + 4); j++) {
        s += tokens[j];
        keys.forEach((k, idx) => {
          if (!k || Math.abs(k.length - s.length) > slack(k.length)) return;
          const d = k === s ? 0 : slack(k.length) ? editDist(s, k) : 1;
          if (d <= slack(k.length)) hits.push({ tag, idx, from: i, to: j + 1, dist: d, len: k.length });
        });
      }
    }
    return hits;
  }
  /* one reading per stretch of words: the closest, then the one covering more words, then the longer name */
  function settle(hits) {
    hits.sort((a, b) => a.dist - b.dist || (b.to - b.from) - (a.to - a.from) || b.len - a.len);
    const kept = [];
    for (const h of hits) if (!kept.some(k => h.from < k.to && k.from < h.to)) kept.push(h);
    return kept.sort((a, b) => a.from - b.from);
  }
  const has = (padded, phrases) => phrases.some(p => padded.includes(' ' + p + ' '));
  /* a place's short name: "Castelia City (Game Freak)" can be asked about as "castelia" */
  const shortPlace = l => l.replace(/\s*\(.*\)$/, '').replace(/ (City|Town)$/, '');

  function names(data, text, { lastMon = null, team = [] } = {}) {
    let folded = fold(text);
    folded = folded.replace(/\bduong (\d+)\b/g, 'route $1');            // "đường 6" = Route 6
    const padded = ' ' + folded + ' ', tokens = folded.split(' ').filter(Boolean);
    const monNames = data.mons.map(m => m.n), others = data.otherMons || [];
    const places = data.locs.map(shortPlace);
    const hits = settle([
      ...find(tokens, monNames, 'mon'), ...find(tokens, others, 'other'),
      ...find(tokens, data.moves.map(m => m[0]), 'move'), ...find(tokens, data.otherMoves || [], 'othermove'),
      ...find(tokens, data.bosses.map(b => b[1]), 'boss'), ...find(tokens, places, 'place'),
    ]);
    const of = tag => hits.filter(h => h.tag === tag);
    const mons = of('mon').map(h => data.mons[h.idx].i);
    for (const [alias, name] of Object.entries(W.aliases)) {
      const m = has(padded, [alias]) && data.mons.find(x => x.n === name);
      if (m && !mons.includes(m.i)) mons.push(m.i);
    }
    if (!mons.length && lastMon != null && has(padded, W.pronouns)) mons.push(lastMon);
    const notInGame = of('other').map(h => others[h.idx]);

    // types: an English type name as its own word (not part of a move or name read above), or a Vietnamese one after "he"
    const covered = new Set(hits.flatMap(h => Array.from({ length: h.to - h.from }, (_, k) => h.from + k)));
    let type = -1;
    tokens.forEach((t, i) => { if (type < 0 && !covered.has(i)) { const k = data.types.findIndex(n => n.toLowerCase() === t); if (k >= 0) type = k; } });
    if (type < 0) {
      const vi = Object.entries(W.types).map(([v, en]) => [padded.indexOf(' he ' + v + ' '), en])
        .filter(([at, en]) => at >= 0 && data.types.includes(en)).sort((x, y) => x[0] - y[0])[0];
      if (vi) type = data.types.indexOf(vi[1]);
    }

    // bosses: a name, or a group word (the Elite Four member of a named type, else the first one; the champion; gym N)
    let boss = of('boss').length ? of('boss')[0].idx : -1;
    if (boss < 0 && has(padded, W.groups.e4)) {
      const e4 = data.bosses.map((b, i) => i).filter(i => /^Elite Four/.test(data.bosses[i][2]));
      boss = e4.find(i => type >= 0 && data.bosses[i][4] === type) ?? e4[0] ?? -1;
    }
    if (boss < 0 && has(padded, W.groups.champion)) boss = data.bosses.findIndex(b => /champion/i.test(b[0]));
    const gym = /\bgym (?:thu )?(\d)\b/.exec(folded);
    if (boss < 0 && gym) boss = data.bosses.findIndex(b => b[2].startsWith('Gym ' + gym[1] + ' '));

    return {
      mons, mon: mons.length ? mons[0] : null, boss,
      move: of('move').length ? of('move')[0].idx : -1,
      type, place: of('place').length ? of('place')[0].idx : -1, notInGame,
      myTeam: has(padded, W.team), nextBoss: has(padded, W.groups.next),
    };
  }

  return { fold, names, _editDist: editDist };
})();
if (typeof module === 'object' && module.exports) module.exports = Understand;
