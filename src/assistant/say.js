/* The Ask answers' sentences in English and Vietnamese: one table, so the advisor keeps one logic. Say.words() gives
   the helpers of the current language (En or Vi), Say.s(key, vars) a sentence. The language is I18n's in the page and
   Say.lang in Node tests. */
const Say = (() => {
  const W = { en: typeof En !== 'undefined' ? En : require('./en.js'), vi: typeof Vi !== 'undefined' ? Vi : require('./vi.js') };
  /* key: [English, Vietnamese] */
  const TABLE = {
    'decision.hold': ['Hold {item}', 'Cầm {item}'],
  };
  const api = { lang: 'vi', TABLE };
  api.current = () => (typeof I18n !== 'undefined' && I18n.lang) || api.lang;
  api.words = () => W[api.current() === 'en' ? 'en' : 'vi'];
  api.s = (key, vars = {}) => {
    const row = TABLE[key];
    if (!row) throw new Error('no sentence ' + key);
    return row[api.current() === 'en' ? 0 : 1].replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  };
  return api;
})();
if (typeof module === 'object' && module.exports) module.exports = Say;
