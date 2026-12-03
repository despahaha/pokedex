/* "Where do I get item X?": the places of the selected game's important items (data/items-<key>-*.json, built by
   build.py from Bulbapedia's item pages) as a short answer. Runs in the page (built in by build.py) and in Node tests. */
const ItemWhere = (() => {
  const Sy = typeof Say !== 'undefined' ? Say : require('./say.js');
  const S = (k, v) => Sy.s(k, v);
  const SHOWN = 3, LINES = 4;

  /* [name, kind, first generation, places here, move index for a TM/HM] from the game data */
  const entry = (data, name) => (data.itemNames || []).find(x => x[0] === name);
  /* "TM78 (Bulldoze)" for a TM or HM of this game, else the name */
  function label(data, name) {
    const e = entry(data, name);
    return e && e.length > 4 ? `${name} (${data.moves[e[4]][0]})` : name;
  }
  const money = p => '₽' + p.toLocaleString('en-US');
  /* "Gym 5 · Driftveil City" for a boss of this game */
  const bossAt = (data, who) => { const b = (data.bosses || []).find(x => x[1] === who); return b && b[2] ? b[2] : ''; };

  /* one place in a few words: "Nimbasa City, a gift"; "prize for beating Clay (Gym 5 · Driftveil City)" */
  function short(data, [place, how, , price]) {
    if (how === 'prize') { const at = bossAt(data, place); return S('iw.prize', { who: place }) + (at ? ` (${at})` : ''); }
    if (how === 'held') return S('iw.held', { who: place });
    if (how === 'gift') return place + ', ' + S('iw.gift');
    if (how === 'buy') return place + ', ' + (price ? S('iw.buy', { price: money(price) }) : S('iw.buyAt'));
    return place;
  }
  /* the same with Bulbapedia's note, kept in English: "Nimbasa City, a gift (from the Day-Care Man …)" */
  const full = (data, p) => short(data, p) + (p[2] ? ` (${p[2]})` : '');

  /* The card for "where do I get …": `names` are item names or TM labels (several for "rod" or "bike"); `file` is
     this game's item places, or null when they couldn't be loaded. */
  function answer(data, file, names) {
    const card = (decision, reasons = []) => ({ kind: 'itemwhere', decision, reasons });
    const game = data.name, first = names[0];
    if (!file) return card(S('iw.missing'));
    if (/^TR\d+$/.test(first)) return card(S('iw.tr'));
    const places = n => (file.items && file.items[n]) || [];
    const had = names.filter(n => places(n).length);
    if (had.length > 1) {
      const list = had.map(n => `${label(data, n)}: ${short(data, places(n)[0])}`).join('; ');
      return card(S('iw.several', { game, list }), had.map(n => `${label(data, n)}: ${places(n).map(p => full(data, p)).join('; ')}`));
    }
    const name = had[0] || first, e = entry(data, name);
    if (/^(TM|HM)\d+$/.test(name) && !e) return card(S('iw.noTm', { x: name, game }));
    const x = label(data, name), at = places(name);
    if (!at.length) {
      if (e && e[2] > data.gen) return card(S('iw.later', { x, game, g: e[2] }));
      return card(S('iw.none', { x, game }), [S('iw.noneWhy')]);
    }
    const decision = S('iw.at', { x, game, places: at.slice(0, SHOWN).map(p => short(data, p)).join('; ') });
    // the places beyond the first few, and any place whose note says more
    const more = at.filter((p, i) => i >= SHOWN || p[2]).map(p => full(data, p));
    const reasons = more.length > LINES ? [...more.slice(0, LINES), S('iw.more', { n: more.length - LINES })] : more;
    return card(decision, reasons);
  }

  return { answer, label };
})();
if (typeof module === 'object' && module.exports) module.exports = ItemWhere;
