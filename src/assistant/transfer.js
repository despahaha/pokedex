/* "Can I bring X from another game?": the links between games (hand-written from how the games connect) and a search
   over the cross-game table (data/where-*.json, built by build.py) for the easiest way into the selected game.
   Runs in the page (built in by build.py) and in Node tests. */
const Transfer = (() => {
  const Sy = typeof Say !== 'undefined' ? Say : require('./say.js');
  const Ad = typeof Advise !== 'undefined' ? Advise : require('./advise.js');
  const S = (k, v) => Sy.s(k, v);
  const list = xs => Sy.words().list(xs);

  const GROUPS = {
    g1: ['red', 'blue', 'yellow'], g2: ['gold', 'silver', 'crystal'], rse: ['ruby', 'sapphire', 'emerald'], frlg: ['firered', 'leafgreen'],
    g4: ['diamond', 'pearl', 'platinum', 'heartgold', 'soulsilver'], g5: ['black', 'white', 'black-2', 'white-2'],
    g6: ['x', 'y', 'omega-ruby', 'alpha-sapphire'], g7: ['sun', 'moon', 'ultra-sun', 'ultra-moon'],
    lg: ['lets-go-pikachu', 'lets-go-eevee'], swsh: ['sword', 'shield'],
  };
  const groupOf = k => Object.keys(GROUPS).find(g => GROUPS[g].includes(k));
  const HW = { g1: 'gb', g2: 'gb', rse: 'gba', frlg: 'gba', g4: 'ds', g5: 'ds', g6: '3ds', g7: '3ds', lg: 'switch', swsh: 'switch' };
  /* one-way links between groups (a trade inside a group is both ways) */
  const ONE_WAY = [
    ['g1', 'g2', 'capsule'], ['g2', 'g1', 'capsule'], ['frlg', 'rse', 'trade3'], ['rse', 'frlg', 'trade3'],
    ['rse', 'g4', 'palpark'], ['frlg', 'g4', 'palpark'], ['g4', 'g5', 'poketransfer'],
    ['g5', 'g6', 'transporter'], ['g5', 'g7', 'transporter'], ['g6', 'g7', 'bank'],
    ['g5', 'swsh', 'transporterhome'], ['g6', 'swsh', 'bankhome'], ['g7', 'swsh', 'bankhome'], ['lg', 'swsh', 'home'],
  ];
  /* the link that moves a Pokémon from game a to game b in one hop, or null */
  function link(a, b) {
    const ga = groupOf(a), gb = groupOf(b);
    if (!ga || !gb || a === b) return null;
    if (ga === gb) return 'trade';
    const l = ONE_WAY.find(([x, y]) => x === ga && y === gb);
    return l ? l[2] : null;
  }
  const condKey = (id, to) => id === 'trade' ? 'tr.l.trade.' + HW[groupOf(to)] : 'tr.l.' + id;

  /* the first national number of each generation after 1: a species past the bound came out later */
  const BOUNDS = [151, 251, 386, 493, 649, 721, 809, 905];
  const genOf = id => BOUNDS.findIndex(b => id <= b) + 1 || 9;
  const KEYS = Object.values(GROUPS).flat();

  /* the shortest chain of hops from src to target that species `id` may take: every game it reaches must have it */
  function path(T, src, target, id) {
    const has = k => T.games[k] && T.games[k].ids.includes(id);
    const prev = { [src]: null }, queue = [src];
    while (queue.length) {
      const a = queue.shift();
      if (a === target) break;
      for (const b of KEYS) if (!(b in prev) && has(b) && link(a, b)) { prev[b] = a; queue.push(b); }
    }
    if (!(target in prev)) return null;
    const chain = [];
    for (let k = target; k !== src; k = prev[k]) chain.unshift([prev[k], k]);
    // a middle stop is any game of its group that has the species; the last stop is the target itself
    return chain.map(([a, b], i) => ({ link: link(a, b), to: i === chain.length - 1 ? [b] : GROUPS[groupOf(b)].filter(has) }));
  }

  /* Routes into `target` for any of `ids` (the species and its earlier forms), best first: fewer hops, then a source
     nearer in generation (its own group first), then the lower level, then the games' order. One per source game. */
  function routes(T, target, ids, { from } = {}) {
    const tg = T.games[target];
    if (!tg) return [];
    const out = [];
    for (const src of KEYS) {
      if (src === target || (from && src !== from)) continue;
      const g = T.games[src];
      if (!g) continue;
      let best = null;
      for (const id of ids) {
        const row = g.w[id];
        if (!row) continue;
        const hops = path(T, src, target, id);
        if (!hops) continue;
        const r = { src, id, lv: row[2], place: g.locs[row[0]], meth: g.meths[row[1]], note: row.length > 3 ? g.notes[row[3]] : '', hops };
        if (!best || rank(T, target, r) < rank(T, target, best)) best = r;
      }
      if (best) out.push(best);
    }
    return out.sort((a, b) => rank(T, target, a) - rank(T, target, b));
  }
  function rank(T, target, r) {
    const near = groupOf(r.src) === groupOf(target) ? 0 : 1 + Math.abs(T.games[r.src].gen - T.games[target].gen);
    // a catch with something to do first (beat Red, a cartridge in the slot) goes after a plain one at the same distance
    return r.hops.length * 1e6 + near * 1e4 + (r.note ? 5e3 : 0) + (r.lv || 0) * 10 + KEYS.indexOf(r.src) / 100;
  }

  const gameName = (T, k) => T.games[k].name;
  function stopName(T, to) {
    const grp = GROUPS[groupOf(to[0])];
    return to.length > 1 && to.length === grp.length ? S('tr.anyGen', { g: T.games[to[0]].gen }) : to.map(k => gameName(T, k)).join('/');
  }
  /* "Pikachu: catch Pikachu in HeartGold (Viridian Forest, Lv 4) → Poké Transfer to White" */
  function routeText(T, x, r) {
    const steps = r.hops.map(h => S('tr.step', { how: S('tr.n.' + h.link), to: stopName(T, h.to) })).join(' → ');
    // a plain wild meeting needs no word; a gift or a one-time meeting says so ("Littleroot Town, Gift, Lv 5")
    const how = /tall grass|seen in the overworld/i.test(r.meth) ? '' : ', ' + Sy.words().meth(r.meth);
    const at = r.place + how + (r.lv ? ', Lv ' + r.lv : '');
    return S('tr.route', { x, y: T.names[r.id], src: gameName(T, r.src), place: at, steps });
  }
  function routeReasons(T, x, target, r) {
    const out = r.note ? [S('tr.need', { note: Sy.words().note(r.note) })] : [];
    out.push(...r.hops.map(h => S(condKey(h.link, h.to[0]))));
    if (T.names[r.id] !== x) out.push(S('tr.evolve', { x }));
    const askedId = +Object.keys(T.names).find(k => T.names[k] === x);
    if ((T.regional.includes(r.id) || T.regional.includes(askedId)) && (groupOf(r.src) === 'g7' || groupOf(target) === 'swsh')) out.push(S('tr.form'));
    return out;
  }

  /* the species and its earlier forms in a game's data */
  function line(data, id) {
    const chain = [];
    for (let m = data.mons.find(m => m.i === id), k = 0; m && k < 4; m = m.f && data.mons.find(p => p.i === m.f), k++) chain.push(m);
    return chain;
  }
  /* can it (or an earlier form) be had in this game at all: any encounter, gift or in-game trade */
  const here = (data, id) => line(data, id).some(m => (m.e || []).length);

  /* The card for "bring X into the selected game": `mon` is a national number or a name. */
  function answer(T, data, mon, { from } = {}) {
    const id = typeof mon === 'number' ? mon : +Object.keys(T.names).find(k => T.names[k].toLowerCase() === String(mon).toLowerCase());
    const x = T.names[id] || String(mon), target = data.key, game = data.name, tg = T.games[target];
    if (!tg.ids.includes(id)) {
      const g = genOf(id);
      return { kind: 'transfer', decision: g > tg.gen ? S('tr.later', { x, game, g }) : S('tr.notList', { x, game }), reasons: [] };
    }
    // itself or an earlier form is found here (wild, gift or in-game trade): the catch answer says where
    const chain = line(data, id), here = chain.some(m => (m.e || []).length);
    // unless the player named the game to bring it from, that is all there is to say
    if (here && !(from && from !== target && T.games[from])) return Ad.catchMon(data, { mon: id });
    const ids = chain.map(m => m.i);
    const all = routes(T, target, ids);
    if (from && from !== target && T.games[from]) {
      const mine = routes(T, target, ids, { from });
      if (mine.length) return { kind: 'transfer', decision: routeText(T, x, mine[0]), reasons: [...routeReasons(T, x, target, mine[0]), ...(here ? [S('tr.hereToo', { x, game })] : [])] };
      const fg = T.games[from], src = gameName(T, from), missing = !ids.some(i => fg.w[i]);
      // the game can't have it, or the game can't send to this one: say the one that is true
      const decision = missing ? S('tr.notThereHead', { x, src }) : S('tr.fromCant', { src, game });
      const reasons = missing ? [] : [fg.gen <= 2 && tg.gen >= 3 ? S('tr.whyOld') : S('tr.whyDown')];
      if (here) reasons.push(S('tr.hereToo', { x, game }));
      if (all.length) reasons.push(S('tr.instead', { route: routeText(T, x, all[0]) }));
      return { kind: 'transfer', decision, reasons };
    }
    if (!all.length) {
      if (groupOf(target) === 'lg' && (id <= 151 || id === 808 || id === 809)) return { kind: 'transfer', decision: S('tr.lgGo', { x }), reasons: [] };
      return { kind: 'transfer', decision: S('tr.none', { x, game }), reasons: [S('tr.noneWhy')] };
    }
    const best = all[0], reasons = routeReasons(T, x, target, best);
    const also = all.slice(1).filter(r => r.hops.length === best.hops.length).slice(0, 3).map(r => `${gameName(T, r.src)} (${r.place})`);
    if (also.length) reasons.push(S('tr.also', { list: list(also) }));
    return { kind: 'transfer', decision: routeText(T, x, best), reasons };
  }

  return { link, routes, answer, here, groupOf };
})();
if (typeof module === 'object' && module.exports) module.exports = Transfer;
