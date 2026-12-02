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

  /* words of four or more letters in a line that no matched name covers */
  function leftover(line, hits) {
    const letters = [];
    [...line].forEach((ch, i) => { if (/[a-z]/i.test(ch)) letters.push(i); });
    const covered = new Set();
    for (const h of hits) for (let j = Math.max(0, h.from); j < h.to; j++) covered.add(letters[j]);
    return [...line].map((ch, i) => covered.has(i) ? ' ' : ch).join('').toLowerCase().split(/[^a-z]+/).filter(w => w.length >= 4);
  }

  /* The move-replace screen (four moves plus the new one) or a move list (four moves). `unknown` holds words left
     over in a line of move names: a move this game doesn't have, so the photo is likely from another game. */
  function moveScreen(data, lines) {
    const moveNames = data.moves.map(m => m[0]);
    const skip = new Set(data.types.map(t => t.toLowerCase()));
    const moves = [], unknown = [];
    let newMove = -1;
    for (const line of lines) {
      const hits = hitsIn(line, moveNames);
      // "…replaced with Dragon Dance?": the name after the words is the new move (not a move called Withdraw)
      const cue = /replace|\bwith\b/i.exec(line);
      const after = cue ? norm(line.slice(0, cue.index + cue[0].length)).length - 1 : Infinity;
      for (const h of hits) {
        if (h.from >= after) newMove = h.idx;
        else if (!moves.includes(h.idx)) moves.push(h.idx);
      }
      if (hits.length && !cue) unknown.push(...leftover(line, hits).filter(w => !skip.has(w)));
    }
    if (newMove >= 0) {
      const at = moves.indexOf(newMove);
      if (at >= 0) moves.splice(at, 1);          // the new move's own box, below the four
    } else if (moves.length === 5) newMove = moves.pop();
    const kind = newMove >= 0 ? 'replace' : moves.length ? 'list' : 'none';
    return { moves, newMove, kind, unknown };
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
    const can = data.mons.filter(m => { const L = learnable(data, m); return moves.every(i => L.has(i)); });
    const named = new Set();
    const monNames = can.map(m => m.n);
    for (const line of lines) namesIn(line, monNames, n => n >= 6 ? 1 : 0).forEach(i => named.add(can[i].i));
    const rank = m => named.has(m.i) ? 0 : team.includes(m.i) ? 1 : 2;
    return can.slice().sort((a, b) => rank(a) - rank(b) || stage(data, a) - stage(data, b) || a.i - b.i).map(m => m.i);
  }

  return { moveScreen, partyScreen, looksLikeMoveScreen, guessMons, namesIn, _learnable: learnable };
})();
if (typeof module === 'object' && module.exports) module.exports = Read;
