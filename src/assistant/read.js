/* Turns the text read from a photo of the game screen into this game's moves and Pokémon. Reading errors are
   expected ("Dragon Cla", "NORMAU"), so names are matched loosely, but only against the selected game's own names.
   Runs in the page (built in by build.py) and in Node tests. */
const Read = (() => {
  const norm = s => s.toLowerCase().replace(/[^a-z]/g, '');
  /* smallest edit distance between `pat` and any stretch of `text`, and where that stretch ends */
  function subDist(pat, text) {
    let prev = new Array(text.length + 1).fill(0);
    for (let i = 1; i <= pat.length; i++) {
      const cur = [i];
      for (let j = 1; j <= text.length; j++)
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (pat[i - 1] === text[j - 1] ? 0 : 1));
      prev = cur;
    }
    const dist = Math.min(...prev);
    return { dist, end: prev.indexOf(dist) };
  }
  const allowed = n => n >= 9 ? 2 : n >= 6 ? 1 : 0;

  /* The names found in one line, left to right, with where they sit in the letters-only line. Where two readings
     overlap, the closer one wins, then the longer ("replaced with Dragon Dance" is Dragon Dance, not Withdraw or Rain Dance). */
  function hitsIn(line, names, slack = allowed) {
    const s = norm(line), hits = [];
    names.forEach((name, idx) => {
      const p = norm(name);
      if (p.length < 4) return;
      const { dist, end } = subDist(p, s);
      if (dist <= slack(p.length)) hits.push({ idx, dist, len: p.length, from: end - p.length, to: end });
    });
    hits.sort((a, b) => a.dist - b.dist || b.len - a.len);
    const kept = [];
    for (const h of hits) if (!kept.some(k => h.from < k.to - 1 && k.from < h.to - 1)) kept.push(h);
    return kept.sort((a, b) => a.from - b.from);
  }
  const namesIn = (line, names, slack) => hitsIn(line, names, slack).map(h => h.idx);
  /* for each letter of the line (as norm() keeps them): whether it follows a lowercase letter in the same word, so a name
     found there is part of an ordinary word ("impo|sing" is not Sing); capitals glued together ("NORMALSLASH") still count */
  function inWord(line) {
    const out = [];
    let prev = null;
    for (const ch of line) {
      if (/[A-Za-z]/.test(ch)) { out.push(prev !== null && prev === prev.toLowerCase()); prev = ch; }
      else if (!/[^\x00-\x7f]/.test(ch)) prev = null;    // a letter like é is dropped by norm() but stays inside its word
    }
    return out;
  }
  /* labels on the move screens, never a move: POWER is not Powder */
  const LABELS = new Set(['power', 'accuracy', 'effect', 'category', 'appeal', 'jam', 'knownmoves', 'pick', 'menu', 'start', 'info']);

  /* The move-replace screen (four moves plus the new one) or a move list (four moves). Every line is also checked
     against the moves this game lacks (data.otherMoves): `foreign` lists those found, so a photo from another game is
     told apart from a misread, and "Night Slash" is never shortened to "Slash". */
  function moveScreen(data, lines) {
    const own = data.moves.length, allNames = [...data.moves.map(m => m[0]), ...(data.otherMoves || [])];
    const moves = [], foreign = [];
    let newMove = -1;
    for (const line of lines) {
      if (LABELS.has(norm(line.replace(/\d+/g, '')))) continue;
      const inside = inWord(line);
      const hits = hitsIn(line, allNames).filter(h => !(inside[h.from] && inside[h.from + 1]));   // a loose match may start a letter early
      // "…replaced with Dragon Dance?": the name after the words is the new move (not a move called Withdraw)
      const cue = /replace|\bwith\b/i.exec(line);
      const after = cue ? norm(line.slice(0, cue.index + cue[0].length)).length - 1 : Infinity;
      for (const h of hits) {
        if (h.idx >= own) { if (!foreign.includes(allNames[h.idx])) foreign.push(allNames[h.idx]); }
        else if (h.from >= after) newMove = h.idx;
        else if (!moves.includes(h.idx)) moves.push(h.idx);
      }
    }
    if (newMove >= 0) {
      const at = moves.indexOf(newMove);
      if (at >= 0) moves.splice(at, 1);          // the new move's own box, below the four
    } else if (moves.length === 5) newMove = moves.pop();
    const kind = newMove >= 0 ? 'replace' : moves.length ? 'list' : 'none';
    return { moves, newMove, kind, foreign };
  }

  /* The party screen: Pokémon names (a line that is mostly one name), nicknames (a short word that is no name), and
     the levels that could be read ("43 130/130": level, then HP). Which level belongs to whom is not known. */
  function partyScreen(data, lines) {
    const names = data.mons.map(m => m.n), moveNames = data.moves.map(m => m[0]);
    const mons = [], nicknames = [], levels = [];
    for (const raw of lines) {
      const line = raw.trim();
      const whole = hitsIn(line, names, n => n >= 6 ? 1 : 0).filter(h => h.len >= norm(line).length - 2);
      if (whole.length) { const id = data.mons[whole[0].idx].i; if (!mons.includes(id)) mons.push(id); continue; }
      if (/^[A-Za-z][A-Za-z'’.\- ]{2,11}$/.test(line) && !hitsIn(line, moveNames).length) { nicknames.push(line); continue; }
      const lv = /(?:^|[^\d])(\d{1,3})\s+\d{2,3}/.exec(line);
      if (lv && +lv[1] >= 2 && +lv[1] <= 100) levels.push(+lv[1]);
    }
    return { mons, nicknames, levels };
  }

  /* The generation a screen's look gives away, or 0: "KNOWN MOVES" is the Gen III summary and move screen. */
  const screenGen = lines => lines.some(l => { const n = norm(l); return n.length <= 14 && subDist('knownmoves', n).dist <= 2; }) ? 3 : 0;

  /* Whether the text looks like a move screen at all (PP counts), whatever game it is from. */
  const looksLikeMoveScreen = lines => lines.filter(l => /PP\s*\d+\s*\/\s*\d+/i.test(l)).length >= 2;

  /* its level-up moves and TMs, plus the level-up moves of its earlier forms (a Raichu can still know Growl) */
  function learnable(data, mon) {
    const set = new Set(mon.lm.map(x => x[1]));
    for (let p = mon, n = 0; p && p.f && n < 3; n++) { p = data.mons.find(x => x.i === p.f); if (p) p.lm.forEach(x => set.add(x[1])); }
    const bits = BigInt('0x' + (mon.tm || '0'));
    data.tms.forEach(([, idx], i) => { if (bits >> BigInt(i) & 1n) set.add(idx); });
    return set;
  }
  function stage(data, mon) {
    let n = 0, m = mon;
    while (m && m.f && n < 3) { m = data.mons.find(x => x.i === m.f); n++; }
    return n;
  }

  /* Which Pokémon the moves belong to, best first (mon ids): a name read on the screen, then team members who can
     learn every move, then every other Pokémon that can, earliest evolution stage first. */
  function guessMons(data, moves, { team = [], lines = [] } = {}) {
    // a move from a move tutor or an event is not in the data (Charizard's Mega Punch in FireRed): when nobody learns them
    // all, the Pokémon that learn all but one
    let can = data.mons.filter(m => { const L = learnable(data, m); return moves.every(i => L.has(i)); });
    const loose = !can.length && moves.length >= 4;
    if (loose) can = data.mons.filter(m => { const L = learnable(data, m); return moves.filter(i => !L.has(i)).length === 1; });
    const named = new Set();
    const monNames = can.map(m => m.n);
    for (const line of lines) namesIn(line, monNames, n => n >= 6 ? 1 : 0).forEach(i => named.add(can[i].i));
    const rank = m => named.has(m.i) ? 0 : team.includes(m.i) ? 1 : 2;
    const out = can.slice().sort((a, b) => rank(a) - rank(b) || stage(data, a) - stage(data, b) || a.i - b.i).map(m => m.i);
    // a guess from all-but-one moves is sure only when it points at one evolution family, a name read, or a team member
    const root = m => { let r = m; for (let n = 0; r.f && n < 3; n++) r = data.mons.find(x => x.i === r.f) || { f: 0, i: r.f }; return r.i; };
    out.sure = !loose || new Set(can.map(root)).size === 1 || (can.length > 0 && rank(can.find(m => m.i === out[0])) < 2);
    return out;
  }

  return { moveScreen, partyScreen, looksLikeMoveScreen, screenGen, guessMons, namesIn, _learnable: learnable };
})();
if (typeof module === 'object' && module.exports) module.exports = Read;
