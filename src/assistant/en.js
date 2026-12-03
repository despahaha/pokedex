/* English words for the Ask tab's answers: the same helpers as vi.js, for the English setting. Names from the games
   are used as they are. Runs in the page and in Node tests. */
const En = (() => {
  const type = n => n;
  const stat = n => n;
  /* "A, B and C" */
  const list = xs => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1];
  /* "Ice type", "Ice and Dragon types" */
  const types = ns => list(ns) + (ns.length > 1 ? ' types' : ' type');
  const attack = n => n >= 130 ? 'hits very hard' : n >= 110 ? 'hits hard' : n >= 90 ? 'hits fairly hard' : 'hits weakly';
  const speed = n => n >= 100 ? 'is very fast' : n >= 80 ? 'is fairly fast' : n >= 60 ? 'has average speed' : 'is slow';
  const LABEL = { good: ['👍', 'Strong against'], care: ['⚠️', 'Watch out'], where: ['📍', 'Catch at'], tip: ['💡', 'Tip'] };
  const line = (icon, label, text) => `${icon} ${label}: ${text}`;
  const say = (key, text) => line(LABEL[key][0], LABEL[key][1], text);
  const same = s => s;
  const TYPES = {};
  return { TYPES, type, stat, meth: same, note: same, types, list, attack, speed, LABEL, line, say, method: same };
})();
if (typeof module === 'object' && module.exports) module.exports = En;
