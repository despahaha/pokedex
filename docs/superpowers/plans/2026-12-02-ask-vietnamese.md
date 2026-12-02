# Ask in Vietnamese Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The whole Ask tab speaks Vietnamese, every answer follows the owner's chosen plain style (sample B), the Krookodile answer's four flaws are fixed, and "best moves for X" gets a recommended moveset.

**Architecture:** A small `src/assistant/vi.js` holds Vietnamese type names, stat words, labels and the line helper; `advise.js` writes its decisions and reasons in Vietnamese through it; `ask.js` draws a reason that starts with an icon and a label as a bold label. A new kind `moveset` is added to the question reader and the answers.

**Tech Stack:** plain browser JS (built into the page by `src/build.py`), Python build, Node `assert`, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-02-ask-vietnamese-design.md`

## Global Constraints

- Whole Ask tab in Vietnamese; other tabs unchanged (English).
- Pokémon, move and place names stay English; type names Vietnamese: Normal Thường, Fire Lửa, Water Nước, Grass Cỏ, Electric Điện, Ice Băng, Fighting Giác Đấu, Poison Độc, Ground Đất, Flying Bay, Psychic Tâm Linh, Bug Bọ, Rock Đá, Ghost Ma, Dragon Rồng, Dark Bóng Tối, Steel Thép, Fairy Tiên — written "hệ Băng".
- Answer = one plain conclusion (`decision`) + at most 4 reasons; a reason may be `"<icon> <label>: <text>"` with icon/label exactly 👍 Mạnh khi gặp · ⚠️ Cẩn thận · 📍 Bắt ở · 💡 Mẹo; plain reasons allowed for explanations.
- Numbers become words: better attacking stat ≥130 "đánh cực mạnh", ≥110 "đánh rất mạnh", ≥90 "đánh khá mạnh", else "đánh yếu"; Speed ≥100 "rất nhanh", ≥80 "khá nhanh", ≥60 "tốc độ vừa", else "chậm".
- The optional model still answers free questions in English; its bubble note reads "Trợ lý · Có thể sai".
- Answers keep `{ kind, decision, reasons }`; names only from the data; TDD; all three suites pass at the end of every task; work on a branch, one independent review before release.

## Review Focus

- A conclusion that contradicts a line (strong and weak vs the same boss) → one line that explains why ("Rồng đấu Rồng: hai bên đều đánh gấp đôi"). (Task 4)
- A tip about something the player already has (a move learned below the level X is met at) → never shown. (Task 4)
- Mixed-language cards (English labels or English method text like "Use Dusk Stone" inside Vietnamese) → translated. (Task 1, Task 5)
- "best moves" for a Pokémon with photo moves known → the photo's four moves are judged, not a fresh set. (Task 6)
- A moveset that lists a move above the Pokémon's level (not a TM) → never. (Task 6)

---

### Task 1: Vietnamese helpers and the Ask tab's words

**Files:** Create `src/assistant/vi.js`; Modify `src/assistant/ask.js`, `src/build.py` (inject `vi.js` first), `src/style.css`, `tests/app.test.js`

**Interfaces:**
- Produces global `Vi` (+ `module.exports`): `Vi.type(name) → string` ("Băng"), `Vi.types(names[]) → string` ("hệ Băng và Rồng"), `Vi.attack(n) → string`, `Vi.speed(n) → string`, `Vi.list(xs) → string` (", " and " và "), `Vi.line(icon, label, text) → string` (`${icon} ${label}: ${text}`), `Vi.LABEL = { good: ['👍','Mạnh khi gặp'], care: ['⚠️','Cẩn thận'], where: ['📍','Bắt ở'], tip: ['💡','Mẹo'] }`, `Vi.method(text) → string` (English evolution-method text to Vietnamese: "Use X" → "dùng X", "Level up · high friendship (220+)" → "lên level khi rất thân", "…, daytime" → "…, ban ngày", "…, at night" → "…, ban đêm", "Level up · at X" → "lên level tại X", "Trade" → "trao đổi", otherwise unchanged).
- `ask.js` kind labels (exact): team_rate "Chấm đội", team_fit "Hợp đội", worth "Có đáng nuôi", boss "Đánh boss", level "Level cần có", move "Chiêu", item "Item", catch "Nơi bắt", evolve "Tiến hoá", matchup "Khắc hệ", info "Thông tin", moveset "Bộ chiêu". "Not this?" → "Không phải ý này?"; "Did you mean…" → "Ý bạn là…"; placeholder `${name} nên cầm item gì?`; follow-ups: "Có đáng nuôi không?", "Có hợp đội không?", "Bắt ở đâu?", "Nên thêm con nào?", "Chấm đội", "Khi nào tiến hoá?", "Nên cầm item gì?"; other notices in Vietnamese; bubble note "Trợ lý · Có thể sai".
- Card: a reason matching `/^(\S+) ([^:]{2,20}): (.+)$/` is drawn as icon + `<b>label:</b>` + text.

- [ ] **Step 1:** Update the existing Ask end-to-end tests to the Vietnamese texts (understood lines "Hợp đội · Krookodile", "Nơi bắt · Krookodile", "Tiến hoá · Krookodile", "Chấm đội"; placeholder "Fraxure nên cầm item gì?"; free question without model → card includes "chiêu, item, đội hình"; bubble includes "Có thể sai"; boss chip "vs Iris" stays) and add `Vi` unit tests in `tests/assistant.test.js`: `Vi.types(['Ice','Dragon']) === 'hệ Băng và Rồng'`, `Vi.attack(147) === 'đánh cực mạnh'`, `Vi.speed(97) === 'khá nhanh'`, `Vi.method('Use Dusk Stone') === 'dùng Dusk Stone'`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement `vi.js` and the Ask texts and card label drawing. **Step 4:** All suites pass. **Step 5:** Commit "Ask: Vietnamese words for the tab".

---

### Task 2: Photo, item and team answers in Vietnamese

**Files:** Modify `src/assistant/advise.js` (`moves`, `items`, `team`), `src/items.py` (Vietnamese `text`), `tests/assistant.test.js`, `tests/app.test.js`

**Interfaces:** Decisions (exact): `Học ${new} · bỏ ${old}`, `Giữ nguyên chiêu · bỏ qua ${new}`, `Chiêu yếu nhất: ${m}`, `Học ${new}`; `Cầm ${item}`, `Không có item cầm trong ${game}`; `Đổi ${out} lấy ${in}`, `Đội đã sẵn sàng gặp ${boss}`, `Hãy thêm đội trước`, `Chưa có boss để chuẩn bị`, `Không có lựa chọn tốt hơn cho ${boss}`.

- [ ] **Step 1:** Change the existing assertions to these decisions (photo A "Học Dragon Dance · bỏ Scary Face", photo B "Giữ nguyên chiêu · bỏ qua Taunt", items "Cầm …", Red "Không có item cầm trong Red", Elesa "Đội đã sẵn sàng gặp Elesa", swap `/^Đổi /`) and assert reasons mention "hệ" names in Vietnamese where types appear (photo A reasons include "Tấn công và Tốc độ").
- [ ] **Step 2:** FAIL. **Step 3:** Rewrite the sentences (keep the scoring). **Step 4:** Pass. **Step 5:** Commit "Ask: photo, item and team answers in Vietnamese".

---

### Task 3: Team answers and the Krookodile fixes

**Files:** Modify `src/assistant/advise.js` (`rateTeam`, `beatBoss`, `levelFor`, `teamFit`, `whereFrom`); Test `tests/assistant.test.js`

**Interfaces:**
- Decisions: rateTeam keeps `Brycen ✓ · Iris ✓ · Shauntal ⚠`; beatBoss `${boss} dùng ${Vi.types(types)}, mạnh nhất Lv ${ace}`; levelFor `Nên đạt khoảng Lv ${ace} để gặp ${boss}`; teamFit `Nên đổi ${out} lấy ${x}`, `Giữ đội: ${x} không tốt hơn con nào`, `Giữ ${out}: ${x} không tốt hơn trước ${bosses}`, `${x} hợp làm thành viên thứ ${n}`, `${x} đã có trong đội`.
- teamFit reasons (fixes): `👍 Mạnh khi gặp: ${boss} (${n} con)` per boss where X hits ×2; `⚠️ Cẩn thận: ${boss}: hệ ${T} đánh ${x} gấp đôi` per boss it fears; `📍 Bắt ở: …` from the line's form whose lowest wild level is closest to (and at most ace+2 of) the boss ahead, plus "rồi tiến hoá ở Lv N" when it is an earlier form; `💡 Mẹo: đội đã có ${member} cùng hệ ${T}` when a member shares a type; no sentence starting with a pronoun.
- `Advise.sourceNear(data, mon, boss) → { form, row } | null` (the form and wild row described above).

- [ ] **Step 1: Failing tests**

```js
test('vi: Krookodile for the owner\'s team, per boss, where to get it now', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i, team = [561, 534, 537, 500, 604, 611];
  const a = Advise.teamFit(W, { team, boss: 8, mon: id('Krookodile') });
  assert.strictEqual(a.decision, 'Nên đổi Sigilyph lấy Krookodile');
  assert.ok(a.reasons.some(r => r.startsWith('👍 Mạnh khi gặp: Shauntal')));
  assert.ok(a.reasons.some(r => r.startsWith('⚠️ Cẩn thận: Brycen')));
  assert.ok(a.reasons.some(r => r.startsWith('📍 Bắt ở:') && /Krokorok/.test(r) && /Relic Castle/.test(r) && /Lv 40/.test(r)));
  assert.ok(a.reasons.some(r => r.startsWith('💡 Mẹo:') && /Seismitoad/.test(r) && /Đất/.test(r)));
  assert.ok(!a.reasons.some(r => /^(It|Nó) /.test(r)));
  assert.ok(a.reasons.length <= 4);
});
```

plus the existing team tests changed to the Vietnamese decisions (Iris `startsWith('Iris dùng hệ Rồng')`, `endsWith('mạnh nhất Lv 43')`; Shauntal level `Nên đạt khoảng Lv 50 để gặp Shauntal`; Sigilyph "Sigilyph đã có trong đội"; Haxorus vs Fraxure `/^(Nên đổi Fraxure lấy Haxorus|Giữ Fraxure: Haxorus không tốt hơn trước .+)$/`).

- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** Pass. **Step 5:** Commit "Ask: team answers in Vietnamese; clearer team fit".

---

### Task 4: Worth, typed move, catch and rare answers (sample B)

**Files:** Modify `src/assistant/advise.js` (`worth`, `moveFor`, `catchMon`, `rareAt`); Test `tests/assistant.test.js`

**Interfaces:**
- worth decisions: `Có, đáng nuôi`, `Tạm được`, `Không nên nuôi`; with `other`: `Chọn ${x} hơn ${y}`. First reason (plain): `${X} tiến hoá thành ${F} (Lv N), ${Vi.attack} và ${Vi.speed}.` (or without evolution `${X} ${Vi.attack} và ${Vi.speed}.`); then 👍 the bosses it hits; ⚠️ the bosses it fears — when a boss is in both, one line `⚠️ Cẩn thận: ${boss}: ${T} đấu ${T}, hai bên đều đánh gấp đôi, nên ra đòn trước`; 📍 earliest catchable form, level, and "gần level bạn bây giờ" / "muộn hơn chỗ bạn đang chơi"; 💡 the first strong move it learns **above** the level it is met at (never below). At most 4 icon lines.
- moveFor: `${M} là chiêu tốt cho ${X}`, `${M} không đáng giữ chỗ trên ${X}`, `${X} không học được ${M} trong ${game}`.
- catchMon: `${X}: ${place} (Lv a–b)`, `${X}: tiến hoá ${pre} ở Lv N`, `${X} chỉ có trong ${bo}`, `${X}: đổi với người trong game ở ${place}`, `${X} không có ngoài tự nhiên trong ${game}`. rareAt: `Con hiếm ở ${place}: ${names}`, `${place} không có con hiếm`.

- [ ] **Step 1: Failing tests** — the owner's example:

```js
test('vi: "is axew good" reads like sample B', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i;
  const a = Advise.worth(W, { mon: id('Axew'), boss: 8 });
  assert.strictEqual(a.decision, 'Có, đáng nuôi');
  assert.ok(/^Axew tiến hoá thành Haxorus \(Lv 48\), đánh cực mạnh và khá nhanh\.$/.test(a.reasons[0]), a.reasons[0]);
  assert.ok(a.reasons.some(r => r.startsWith('⚠️ Cẩn thận: Iris') && /Rồng đấu Rồng/.test(r)));
  assert.ok(a.reasons.some(r => r.startsWith('📍 Bắt ở:') && /Lv 30/.test(r)));
  assert.ok(!a.reasons.some(r => /Dragon Claw/.test(r)), 'no tip about a move it already has when caught');
});
```

and the existing worth/move/catch/rare tests changed to the Vietnamese decisions ("Có, đáng nuôi" for Drilbur; `/^(Chọn Swanna hơn Swoobat|Chọn Swoobat hơn Swanna)$/`; "Dragon Dance là chiêu tốt cho Fraxure"; "Fraxure không học được Surf trong White"; "Tail Whip không đáng giữ chỗ trên Emboar"; "Sandile: Route 4 (Lv 15–18)"; "Krookodile: tiến hoá Krokorok ở Lv 40"; `${ex.n} chỉ có trong ${ex.bo}`; HeartGold Pikachu "Pikachu: Viridian Forest (Lv 4–7)"; rare `startsWith('Con hiếm ở Route 6: ')`).

- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** Pass. **Step 5:** Commit "Ask: worth, move and catch answers in plain Vietnamese".

---

### Task 5: Evolution, matchups and facts in Vietnamese

**Files:** Modify `src/assistant/advise.js` (`evolve`, `typeMatchups`, `info`); Test `tests/assistant.test.js`

**Interfaces:** evolve `${X} tiến hoá ở Lv N thành ${Y}`, `${X} tiến hoá thành ${Y}: ${Vi.method(text)}`, `${X} không tiến hoá`; reasons "Chờ tới Lv L để học M sớm hơn (Y học ở Lv L')", "Sau khi tiến hoá, Y không học thêm chiêu bằng level: hãy học … trước", "Chỉ số tổng: A → B". matchup `${X} yếu với ${Vi.types(...)}` ("(×4)" kept), `${X} không yếu với hệ nào`, `Đánh hệ ${T} bằng ${Vi.types(...)}` (wording "bằng hệ …"), `${X} đấu ${Y}: ${who} có lợi thế` / `… ngang nhau về hệ`; info `${X}: ${Vi.types(t)} · chỉ số tổng ${n}`, `${X} học ${M} ở Lv L`, `${X} học ${M} bằng ${TM}`, `${X} không học được ${M} trong ${game}`.

- [ ] **Step 1:** Change the existing assertions: "Drilbur tiến hoá ở Lv 31 thành Excadrill" with a reason containing "Lv 33" and "Earthquake"; "Lampent tiến hoá thành Chandelure: dùng Dusk Stone" with a reason containing "không học thêm chiêu bằng level"; "Haxorus không tiến hoá"; "Seismitoad yếu với hệ Cỏ (×4)"; `startsWith('Đánh hệ Rồng bằng ')`; "Fraxure học Outrage ở Lv 60"; Eelektross "Eelektross không yếu với hệ nào" with a reason containing "Levitate".
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** Pass. **Step 5:** Commit "Ask: evolution, matchups and facts in Vietnamese".

---

### Task 6: Best moveset (`moveset`)

**Files:** Modify `src/assistant/advise.js`, `src/assistant/understand.js`, `src/assistant/words.js`, `src/assistant/ask.js`, `tests/questions.json`; Test `tests/assistant.test.js`, `tests/app.test.js`

**Interfaces:**
- Produces `Advise.moveset(data, { mon, level, boss = -1 }) → { kind: 'moveset', decision, reasons, moves: number[] }` — candidates: level-up moves at or below `level`, its earlier forms' level-up moves at or below `level`, and TMs (HMs skipped); picks 4 distinct: the best damaging move of each own type (by the existing move score), then the damaging move that hits the most main types of `nextBosses(boss)` ×2 among types not yet covered, then a boost of its better attacking stat or Speed if one exists, then the next best damaging move of a new type; `decision` exactly `Bộ chiêu cho ${X}: ${A}, ${B}, ${C}, ${D}`; reasons: one per move `${M}: ${why in a few words} (${how learned})`, last `💡 Mẹo: sẽ học ${M} (Lv L)` for the best own-type move above `level` if any. At most 5 reasons.
- Kind `moveset` added to `Understand` kinds with words: best moves, best moveset, moveset, all moves, all move, strongest moves, chieu manh nhat, bo chieu, nen hoc chieu gi (move kind keeps learn/teach/forget with a named move). In `ask.js`: `moveset` with photo moves known for that Pokémon → the photo move advisor; else `Advise.moveset` with `level` = the Pokémon's estimated level (`Advise.teamLevels(DATA, [mon])[0]`) or the boss ahead's top level.

- [ ] **Step 1: Failing tests**

```js
test('vi: best moveset for Fraxure at Lv 43', () => {
  const W = load('white'), id = n => W.mons.find(m => m.n === n).i;
  const a = Advise.moveset(W, { mon: id('Fraxure'), level: 43, boss: 8 });
  assert.strictEqual(a.kind, 'moveset');
  assert.strictEqual(new Set(a.moves).size, 4);
  const names = a.moves.map(i => W.moves[i][0]);
  assert.ok(names.includes('Dragon Claw') && names.includes('Dragon Dance'), names.join());
  const fr = W.mons.find(m => m.n === 'Fraxure');
  for (const i of a.moves) { const lv = (fr.lm.find(([, k]) => k === i) || [0])[0]; assert.ok(lv <= 43 || /TM/.test(a.reasons.join(' ')), W.moves[i][0]); }
  assert.ok(a.decision.startsWith('Bộ chiêu cho Fraxure: '));
});
```

questions.json entries: "Fraxure all move", "Fraxure moves", "Fraxure best moves", "fraxure nen hoc chieu gi", "chieu manh nhat cua fraxure" → `moveset` with mon Fraxure ("haxorus nen hoc chieu gi" and "excadrill nên lắp skill gì" move to `moveset`). Browser test: "Fraxure best moves" → understood "Bộ chiêu · Fraxure" and decision `startsWith('Bộ chiêu cho Fraxure')`; after photo A, "axew best moves" → decision "Học Dragon Dance · bỏ Scary Face".

- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** Pass. **Step 5:** Commit "Ask: best moveset for a Pokémon".

---

### Task 7: Docs and release

- [ ] Update `CLAUDE.md` (Ask tab is Vietnamese; answer style; `vi.js`; moveset kind) and `README.md` (examples with Vietnamese answers); run all suites; final review; merge, push, live check ("is axew good" → "Có, đáng nuôi").
