/* Every text the app writes itself, in English and Vietnamese (the owner's choice, 2026-12-03: one switch in Options).
   Names from the games (Pokémon, moves, places, items, abilities, badges) are never translated. Keys are grouped by
   screen. Runs first in the page (build.py puts it at the I18N mark) and in Node tests. */
const I18n = (() => {
  const EN = {
    'top.options': 'Options', 'top.change': 'Change game', 'top.playing': 'Playing {game}. Change game',
    'tabs.label': 'Sections', 'tab.dex': 'Dex', 'tab.types': 'Types', 'tab.places': 'Places', 'tab.bosses': 'Bosses', 'tab.team': 'Team', 'tab.ask': 'Ask',
    'search.ph': 'Search name, number, type, “lv 17”', 'search.label': 'Search Pokémon by name, number, type, ability or evolution level', 'search.clear': 'Clear search',
    'ask.ph': 'Ask about a move, item or team…', 'ask.photo': 'Add a photo of the game screen', 'ask.label': 'Ask a question', 'ask.send': 'Send',
    'opt.lang': 'Language',
  };
  const VI = {
    'top.options': 'Tùy chọn', 'top.change': 'Đổi game', 'top.playing': 'Đang chơi {game}. Đổi game',
    'tabs.label': 'Các mục', 'tab.dex': 'Dex', 'tab.types': 'Hệ', 'tab.places': 'Nơi bắt', 'tab.bosses': 'Boss', 'tab.team': 'Đội', 'tab.ask': 'Hỏi',
    'search.ph': 'Tìm tên, số, hệ, “lv 17”', 'search.label': 'Tìm Pokémon theo tên, số, hệ, đặc tính hoặc level tiến hoá', 'search.clear': 'Xoá ô tìm',
    'ask.ph': 'Hỏi về chiêu, item hay đội hình…', 'ask.photo': 'Thêm ảnh màn hình game', 'ask.label': 'Đặt câu hỏi', 'ask.send': 'Gửi',
    'opt.lang': 'Ngôn ngữ',
  };
  const api = { lang: 'en', EN, VI };
  /* the stored choice, else the phone's language */
  api.init = (stored, phone) => {
    const s = stored && stored.lang;
    api.lang = s === 'en' || s === 'vi' ? s : /^vi\b/i.test(phone || '') ? 'vi' : 'en';
    return api;
  };
  api.t = (key, vars = {}) => {
    const s = (api.lang === 'vi' ? VI : EN)[key] ?? EN[key] ?? key;
    return s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  };
  /* static texts in the page: data-i18n="key" (text) and data-i18n-attr="attr:key;attr:key" */
  api.fill = (root = document) => {
    root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = api.t(el.dataset.i18n); });
    root.querySelectorAll('[data-i18n-attr]').forEach(el => el.dataset.i18nAttr.split(';').forEach(p => { const [a, k] = p.split(':'); el.setAttribute(a, api.t(k)); }));
  };
  api.set = lang => {
    api.lang = lang === 'vi' ? 'vi' : 'en';
    try { localStorage.setItem('lang', api.lang); } catch (e) {}
    document.documentElement.lang = api.lang;
    api.fill();
    window.dispatchEvent(new Event('langchange'));
  };
  return api;
})();
if (typeof module === 'object' && module.exports) module.exports = I18n;
else {
  let stored = {};
  try { stored = { lang: localStorage.getItem('lang') }; } catch (e) {}
  I18n.init(stored, navigator.language);
  document.documentElement.lang = I18n.lang;
  I18n.fill();
}
const t = I18n.t;
