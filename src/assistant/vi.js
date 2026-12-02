/* Vietnamese words for the Ask tab's answers (the owner's choice: plain Vietnamese, names of Pokémon, moves and places
   kept in English as in the game, type names in Vietnamese). Runs in the page and in Node tests. */
const Vi = (() => {
  const TYPES = { Normal: 'Thường', Fire: 'Lửa', Water: 'Nước', Grass: 'Cỏ', Electric: 'Điện', Ice: 'Băng', Fighting: 'Giác Đấu',
    Poison: 'Độc', Ground: 'Đất', Flying: 'Bay', Psychic: 'Tâm Linh', Bug: 'Bọ', Rock: 'Đá', Ghost: 'Ma', Dragon: 'Rồng',
    Dark: 'Bóng Tối', Steel: 'Thép', Fairy: 'Tiên' };
  const type = n => TYPES[n] || n;
  const STATS = { HP: 'HP', Attack: 'Tấn công', Defense: 'Phòng thủ', 'Sp. Atk': 'Tấn công đặc biệt', 'Sp. Def': 'Phòng thủ đặc biệt',
    Speed: 'Tốc độ', Special: 'Đặc biệt' };
  const stat = n => STATS[n] || n;
  /* "A, B và C" */
  const list = xs => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' và ' + xs[xs.length - 1];
  /* "hệ Băng và Rồng" */
  const types = ns => 'hệ ' + list(ns.map(type));
  /* the better attacking stat and Speed, as words instead of numbers */
  const attack = n => n >= 130 ? 'đánh cực mạnh' : n >= 110 ? 'đánh rất mạnh' : n >= 90 ? 'đánh khá mạnh' : 'đánh yếu';
  const speed = n => n >= 100 ? 'rất nhanh' : n >= 80 ? 'khá nhanh' : n >= 60 ? 'tốc độ vừa' : 'chậm';
  const LABEL = { good: ['👍', 'Mạnh khi gặp'], care: ['⚠️', 'Cẩn thận'], where: ['📍', 'Bắt ở'], tip: ['💡', 'Mẹo'] };
  /* one answer line with an icon and a label, drawn by the Ask card as a bold label */
  const line = (icon, label, text) => `${icon} ${label}: ${text}`;
  const say = (key, text) => line(LABEL[key][0], LABEL[key][1], text);
  /* how it evolves (build.py writes it in English) */
  function method(text) {
    return String(text)
      .replace(/^Level (\d+)/, 'lên Lv $1')
      .replace(/Level up/g, 'lên level')
      .replace(/high friendship \(220\+\)/g, 'khi rất thân')
      .replace(/, daytime/g, ', ban ngày').replace(/, at night/g, ', ban đêm')
      .replace(/^Use /, 'dùng ').replace(/^Trade/, 'trao đổi')
      .replace(/holding /g, 'cầm ').replace(/knowing /g, 'biết chiêu ')
      .replace(/with (.+) in the party/, 'có $1 trong đội').replace(/· at /g, '· tại ')
      .replace(/female only/, 'chỉ con cái').replace(/male only/, 'chỉ con đực')
      .replace(/random, cannot be chosen/, 'ngẫu nhiên');
  }
  return { TYPES, type, stat, types, list, attack, speed, LABEL, line, say, method };
})();
if (typeof module === 'object' && module.exports) module.exports = Vi;
