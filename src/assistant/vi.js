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
  /* how a Pokémon is met (the common ways; rare ones keep the game's words) */
  const METH = { 'Tall grass / cave': 'cỏ cao / hang', 'Rock Smash': 'đập đá (Rock Smash)', Gift: 'được tặng', 'Gift egg': 'trứng được tặng',
    'Fixed encounter (once)': 'gặp cố định (một lần)', 'Rustling grass': 'cỏ rung', 'Dust cloud in cave': 'bụi trong hang',
    'Shadow on bridge': 'bóng trên cầu', 'Dark grass (double battles)': 'cỏ sẫm (đấu đôi)', 'Fishing (Old Rod)': 'câu cá (Old Rod)',
    'Fishing (Good Rod)': 'câu cá (Good Rod)', 'Fishing (Super Rod)': 'câu cá (Super Rod)', 'Fishing in rippling water': 'câu ở chỗ nước gợn',
    Surfing: 'lướt nước (Surf)', 'Rippling water (Surf)': 'nước gợn (Surf)', 'In-game trade': 'đổi với người trong game',
    'Headbutt trees': 'húc cây (Headbutt)', 'Headbutt trees (rare)': 'húc cây (Headbutt, hiếm)', 'Headbutt trees (common)': 'húc cây (Headbutt)',
    'Roaming (grass)': 'đi lang thang (cỏ)', 'Roaming (water)': 'đi lang thang (nước)', 'Honey tree': 'cây mật',
    'Seen in the overworld': 'thấy trên bản đồ', 'Seen on the water': 'thấy trên mặt nước', 'Flying overhead': 'bay trên trời',
    'Rare overworld spawn': 'hiếm, thấy trên bản đồ', 'SOS battle': 'gọi đồng đội (SOS)', 'Berry tree': 'cây berry',
    'Wandering in the overworld': 'đi lang thang trên bản đồ', 'Wandering on the water': 'đi lang thang trên mặt nước' };
  const meth = t => METH[t] || t;
  const TIME = { Morning: 'sáng', Day: 'ngày', Night: 'đêm', Monday: 'Thứ Hai', Tuesday: 'Thứ Ba', Wednesday: 'Thứ Tư', Thursday: 'Thứ Năm',
    Friday: 'Thứ Sáu', Saturday: 'Thứ Bảy', Sunday: 'Chủ Nhật', Spring: 'xuân', Summer: 'hạ', Autumn: 'thu', Winter: 'đông' };
  /* an encounter's condition: times, days, seasons and swarms in Vietnamese; the rare story conditions as in the game */
  const note = t => String(t).split(' · ').map(p => p === 'During a swarm' ? 'khi có bầy (swarm)'
    : /^[A-Z][a-z]+(, [A-Z][a-z]+)* only$/.test(p) && p.replace(/ only$/, '').split(', ').every(w => TIME[w])
      ? 'chỉ ' + p.replace(/ only$/, '').split(', ').map(w => TIME[w]).join(', ') : p).join(' · ');
  return { TYPES, type, stat, meth, note, types, list, attack, speed, LABEL, line, say, method };
})();
if (typeof module === 'object' && module.exports) module.exports = Vi;
