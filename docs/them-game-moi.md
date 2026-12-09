# Có thêm được game mới không? (Brilliant Diamond / Shining Pearl, Legends: Arceus, Scarlet / Violet, DLC, Legends: Z-A)


## Kết luận ngắn

- **Scarlet/Violet làm được trong một buổi**, và là lựa chọn đáng làm nhất. Thiếu duy nhất: nơi bắt (PokeAPI không có) và trùm (phải tự tải/viết).
- **Brilliant Diamond/Shining Pearl làm được nhưng hụt**: danh sách TM chỉ có 17 dòng thay vì 92+, không có nơi bắt, không có trùm.
- **Legends: Arceus làm được ở mức Pokédex + chiêu thức**, không TM (đúng game, game này không có TM), không nơi bắt, không trùm. Nhưng cách app tính "dex" và Pokémon sẽ hơi lệch (xem mục 3).
- **Teal Mask / Indigo Disk: gần như không tách riêng được**. PokeAPI không có chiêu thức riêng cho hai DLC (0 dòng), chỉ có TM và Pokédex Kitakami/Blueberry. Nên gộp vào Scarlet/Violet như Sword/Shield đã gộp Isle of Armor/Crown Tundra.
- **Legends: Z-A chưa làm được**: 0 dòng chiêu thức, 0 nơi bắt. Chỉ có 107 TM và Pokédex Lumiose (232) + Hyperspace (132). App xác định "game này có Pokémon nào" bằng chiêu lên cấp, nên sẽ ra danh sách rỗng.

## 1. Một game được khai báo thế nào

Chỉ cần thêm một dòng vào `src/games.py` (bảng `GAMES`, `/home/user/pokedex-repo/src/games.py` dòng 15 trở đi). Không phải sửa `build.py` để game chạy được. Mỗi dòng có:

| Trường | Ý nghĩa | Ví dụ Sword (games.py) |
|---|---|---|
| `key` | tên phiên bản PokeAPI (versions.csv), cũng là tên file dữ liệu và ô lưu trữ | `sword` |
| `vg` | tên nhóm phiên bản PokeAPI (chiêu, TM, tiến hóa) | `sword-shield` |
| `dexes` | Pokédex vùng, kèm nhãn ngắn khi có nhiều | `[('galar',''),('isle-of-armor','IA'),('crown-tundra','CT')]` |
| `extra` | phiên bản phụ có nơi bắt thuộc về game này | `the-isle-of-armor-sword`, ... |
| `sprites` | thư mục hình trong `sprites/pokemon/` (`''` = bộ mặc định) | `''` |
| `label` | màu nhãn tên game | 3 màu hex |
| `no_items` | game không có item cầm (Let's Go) | tùy chọn |

`build.py` dùng các thứ sau cho từng game (đã đọc code):

- **Pokémon có trong game** = loài có chiêu học khi lên cấp (`pokemon_move_method_id == 1`) trong `pokemon_moves.csv` của nhóm phiên bản (`build.py` dòng 160-163). Không có dòng chiêu = game rỗng.
- **Chiêu thức**: `MOVES_ROWS[vgid]` (dòng 89), lịch sử đổi chiêu `move_changelog` theo `VG_ORDER` (dòng 203).
- **TM**: `machines.csv` theo nhóm (dòng 97), nhãn ở `tm_label` (dòng 246-248). Chỉ Sword/Shield được viết riêng (TM / TR); mọi game khác dùng `TM` nếu <=100 và `HM` nếu >100 (cách đánh số cũ).
- **Pokédex vùng**: `pokemon_dex_numbers.csv` theo tên Pokédex (dòng 38-39, 342-345).
- **Nơi bắt**: `encounters.csv` theo `version_id` của key và `extra` (dòng 326-405). Có bảng `EXTRA_ENCOUNTERS` viết tay (dòng 140, chỉ White Forest).
- **Trùm**: file tay `src/bosses/<vg>.json`, có thì dùng, không có thì bỏ qua (dòng 408-418). 18 file hiện có, từ Red/Blue tới Sword/Shield.
- **Hình**: `SPRITE_BASE = https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/` (dòng 151). Game có `sprites=''` dùng ảnh mặc định; ảnh bóng `shiny/` bật khi `gen >= 2` (dòng 447); `sw.js` cache riêng cho host này (dòng 667).
- **Item**: `item_places.json` (Bulbapedia, 230 trang, chỉ đủ cho 32 game hiện có, xem mục 3), `items.py` (`bag_list`, `ask_items(gen)`), file `data/items-<key>-*.json`.
- **Chữ**: giao diện lấy tên game, vùng từ PokeAPI, chữ cố định đã có EN/VI. Tên game, tên Pokémon, chiêu... theo CLAUDE.md luôn giữ tiếng Anh, nên game mới không cần dịch thêm chữ giao diện (trừ các câu "không có nơi bắt" nếu thêm).
- **Số đời**: `GEN_ROMAN` trong build.py dòng 457 đã có tới IX, nên Scarlet/Violet (đời IX) không vỡ.

## 2. Có gì trong CSV PokeAPI (đếm từ `src/data/`)

| Game | version_group | versions | pokemon_moves | machines | encounters | Pokédex vùng (số loài) |
|---|---|---|---|---|---|---|
| Brilliant Diamond / Shining Pearl | 23 | 37, 38 | 24.797 dòng (491 loài) | **17** | **0** | original-sinnoh (151, id 5, đúng là Pokédex gắn với vg 23); extended-sinnoh (210) là của Platinum |
| Legends: Arceus | 24 | 39 | 2.230 dòng (chỉ 2 loại: lên cấp 1.901, tiến hóa 329; 0 TM, 0 trứng) | **0** | **0** | hisui (242) |
| Scarlet / Violet | 25 | 40, 41 | 54.658 dòng (867 dạng) | 229 | **0** | paldea (400) + DLC |
| The Teal Mask | 26 | 42, 52 | **0** | 35 | **0** | kitakami (200) |
| The Indigo Disk | 27 | 43, 53 | **0** | 133 | **0** | blueberry (243) |
| Legends: Z-A | 30 | 47 | **0** | 107 | **0** | lumiose-city (232), hyperspace (132) |
| Mega Dimension | 31 | 48 | **0** | 53 | 0 | hyperspace |
| Champions | 32 | 49 | 19.810 | 0 | 0 | champions (231) (không phải game chính) |

Bảng gốc: `version_groups.csv` (id 23-27, 30-32), `versions.csv` (id 37-43, 47-49, 52-53), `pokedex_version_groups.csv`. Tổng PokeAPI hiện có 1.025 loài, 1.351 hình dạng (`pokemon.csv`) và chiêu thức tới đời IX.

**Hình trên host đang dùng** (kiểm bằng `curl -I`): `25.png`, `shiny/25.png`, `906.png`, `1000.png`, `10300.png`, `other/official-artwork/1000.png`, `other/home/1000.png`, `other/home/shiny/1000.png` đều trả **200**. Nghĩa là toàn bộ loài đời IX có hình thường và hình bóng ở bộ mặc định mà Sword/Shield đang dùng. Hai thư mục riêng theo game (`versions/generation-viii/brilliant-diamond-shining-pearl/`, `versions/generation-viii/icons/`) trả **404**, nên BDSP không có hình theo thời đại và phải dùng bộ mặc định (`sprites=''`), giống Sword/Shield.

## 3. Cái gì sẽ thiếu và app hiện gì

Tôi thử thật: thêm 5 dòng (BD, SP, Legends Arceus, Scarlet, Violet) vào `games.py` của bản sao, chạy `python3 src/build.py`: build **thành công**, ra 37 game. Số liệu từng game:

| Game | Pokémon | Nơi bắt | TM | Chiêu | Trùm | Ghi chú |
|---|---|---|---|---|---|---|
| BD / SP | 488 | 0 | 17 | 498 | 0 | Pokédex thử là extended-sinnoh nên ra 210 số vùng, **phải đổi thành original-sinnoh** (151) |
| Legends: Arceus | 241 | 0 | 0 | 159 | 0 | `TM = 0` đúng với game này |
| Scarlet / Violet | 733 | 0 | 229 | 656 | 0 | 664 loài có số Paldea/DLC |

App sẽ hiện thế này (suy ra từ code đã đọc):

- **Tab "nơi bắt" trống** cho cả 5 game. Với Sword/Shield có 89 địa điểm. Cần một câu giải thích "chưa có dữ liệu nơi bắt" thay vì danh sách trống, hoặc ẩn tab đó cho game này. Chưa có chữ như vậy trong `src/i18n.js`, nên phải thêm cả EN và VI.
- **Trùm trống** (không có `src/bosses/<vg>.json`). `fetch_bosses.py` tải từ pokemondb.net, nên có thể sinh thử, nhưng chưa kiểm pokemondb có đủ cho game mới. Có thể đưa file trống/ngắn tự viết.
- **BDSP**: danh sách TM chỉ 17 dòng, vì PokeAPI chỉ ghi các TM khác bản gốc (số 10, 21, 27, 43, 49, 62, 63, 78, 83, 93-100). Hiển thị tab TM sẽ **sai** (thiếu ~75 TM). Hai cách: ẩn TM cho BDSP, hoặc tự nhập 92 TM + HM từ nguồn ngoài (Bulbapedia).
- **Scarlet/Violet**: 229 TM đúng, nhưng `tm_label` đang gán `HM` cho số >100: sẽ ra TM101-229 thành "HM01-HM129", **sai**. Phải thêm nhánh `scarlet-violet` ở `build.py` dòng 246-248: dùng `TM%03d`. Ngoài ra `build.py` dòng 247 kiểm `g['vg'] == 'sword-shield'` bằng tên cứng.
- **Legends: Arceus**: game này dùng "Alpha Pokémon", Style chiêu, không TM... app không hiểu các khái niệm đó, nhưng danh sách Pokémon, hệ, chỉ số, tiến hóa (có "cr", "m") vẫn hiện. Điều đáng ngại hơn: PokeAPI ghi `1.901` chiêu lên cấp cho nó, nhưng chiêu của Arceus có "Level up" + "Mastery". Chỉ lên cấp được lấy, nên số chiêu sẽ thấp hơn thực tế. Cảnh báo người dùng.
- **Item** (`item_places.json`): file chỉ có 32 khóa game cũ. Game mới sẽ hiện "chưa có vị trí item". Build sandbox vẫn chạy, in "items left out: ..." cho từng game mới (như các game cũ). Chưa có nội dung lấy item.
- **Item cầm / Ask**: `ask_items(gen)`, `bag_list(...)` lấy theo số đời; đời 9 chưa có mục đặc thù (ví dụ Tera Orb, Terastal Shard). Sẽ có item đời 8 hiện ra ở game đời 9, và ngược lại thiếu item mới.
- **Chuyển Pokémon** (`src/assistant/transfer.js` dòng 13-14, `GROUPS`/`ONE_WAY`): game mới không nằm trong nhóm nào, nên `Transfer.link(a, b)` trả `null`: câu hỏi "mang từ X sang game này" sẽ báo không có đường, kể cả khi thực tế qua HOME. Muốn đúng phải viết luật hand-written (đời 8 -> BDSP/LA/SV có HOME, nhiều ngoại lệ).
- **Nhóm trên màn chọn game** (`page.html` dòng 670-675): gom theo `genName`. BDSP và Legends: Arceus thuộc đời VIII như Sword/Shield, nên sẽ bị **nhét vào nhóm "Generation VIII · Galar"** (nhãn lấy theo phần tử đầu). Phải sửa cách gom (nhóm theo vùng, hoặc thêm trường `group`).
- **Số Pokédex vùng**: `page.html` dòng 170 có `state.dex === 'unova'` (tên cũ), nhưng phần đã có đủ nhãn `DATA.dexes[m.ud]`, nên SV (3 Pokédex: '', 'K', 'B') chạy được như Sword (3 dex).
- **Hệ Tera, Mega Z-A, Alpha**: không có trong dữ liệu, bỏ qua.

## 4. Test chạy trên bản thử (copy trong scratchpad)

- `node tests/assistant.test.js`: **92/93 qua**. Hỏng: "where table" (`tests/assistant.test.js` dòng 42 đòi đúng `32` game, ra 37). Chỉ là con số cứng.
- `node tests/app.test.js`: **131 qua, 2 hỏng**:
  - "a first visit asks which game…" (`tests/app.test.js` dòng 301: `keys.length === 32`, và dòng 302-305 đòi game cuối là `shield` và 8 nhóm tiêu đề). Hỏng do con số cứng, đúng như mong đợi; sẽ phải sửa số, tên game cuối và danh sách nhóm.
  - "shiny hero: a real iPhone (notch…)" báo lệch 683,86 so với 676,73 px. Có vẻ liên quan bố cục (đo pixel), chưa kiểm xem game nào thì hỏng và có phải do thêm game hay đã hỏng sẵn. Cần chạy lại bản gốc để so (tôi không chạy bản gốc để khỏi lẫn).
- `tests/widget.test.js`, `tests/items_data_test.py` chưa chạy.
- `src/build.py` ghi đè `index.html`, `data/*`, `sw.js`, v.v.: bản gốc hiện đã có sửa chưa commit (`index.html`, `src/page.html`, `sw.js`, `tests/app.test.js` ở `git status`), nên khi làm thật nên commit hoặc xử lý các thay đổi đó trước.
- Cache của service worker đổi theo hash (dòng 586-624 build.py), nên người dùng đang có app sẽ được cập nhật; trạng thái đã lưu (đội hình, đã bắt, `localStorage` theo `key` game) không bị đụng vì chỉ thêm key mới.

## 5. Khuyến nghị xếp hạng (làm một buổi)

1. **Scarlet / Violet (gộp luôn Teal Mask và Indigo Disk qua `dexes=[paldea, kitakami K, blueberry B]`)**. Rủi ro thấp, giá trị cao nhất, 733 loài, 229 TM, đủ chiêu. Việc cần làm:
   1. Thêm 2 dòng vào `src/games.py` (`vg='scarlet-violet'`, màu nhãn, `sprites=''`). Bản thử đã chạy được.
   2. Sửa `tm_label` trong `build.py` (dòng 246-248): `scarlet-violet` -> `TM%03d`.
   3. Sửa cách gom nhóm ở màn chọn game để vùng Paldea có nhãn riêng (`page.html` dòng 670).
   4. Thêm chữ "chưa có dữ liệu nơi bắt" (EN + VI) vào `src/i18n.js` (và bảng `src/assistant/say.js` nếu Ask nhắc tới), ẩn hoặc báo trên tab nơi bắt.
   5. Thêm các ô còn thiếu: `src/bosses/scarlet-violet.json` (có thể rỗng; hoặc chạy/mở rộng `fetch_bosses.py`), tạm chấp nhận `item_places` thiếu.
   6. Cập nhật `tests/app.test.js` (dòng 301-305), `tests/assistant.test.js` (dòng 42), `CLAUDE.md` (chữ "32 phiên bản", "Red tới Sword/Shield"), chạy lại cả 3 bộ test.
   Ước lượng: 2-3 giờ, kể cả test.
2. **Brilliant Diamond / Shining Pearl**: sau khi xong SV. Khác SV ở chỗ phải đổi dex thành `original-sinnoh`, và **TM thiếu**: phải chọn ẩn tab TM hoặc nhập tay 92 TM + HM. Nhập tay là rủi ro dữ liệu sai (nguồn ngoài). Nếu không nhập, nên ghi rõ "chưa có danh sách TM đầy đủ". Mỗi bản có cùng nhóm phiên bản nên rẻ khi thêm hai dòng.
3. **Legends: Arceus**: làm được kỹ thuật (241 loài), nhưng giá trị thấp và có nhiều chỗ lệch ý nghĩa (không TM, Mastery, không bắt theo cách thường, không có trùm theo kiểu Gym). Có thể làm sau, nhớ ẩn tab TM và nơi bắt.
4. **Legends: Z-A**: **chưa làm** cho tới khi PokeAPI có chiêu thức (0 dòng `pokemon_moves` cho vg 30) và nơi bắt. Có thể kiểm lại sau vài tuần: `curl` lại `pokemon_moves.csv` và `version_groups.csv`.
5. **The Teal Mask / The Indigo Disk riêng lẻ**: không nên (0 dòng chiêu thức); tốt nhất chỉ làm như phần mở rộng trong Scarlet/Violet.
6. **Mega Dimension, Champions**: bỏ qua.

## 6. Rủi ro cho game cũ

- Thấp ở dữ liệu: mỗi game có file riêng (`data/<key>-<hash>.json`), thêm game không đổi dữ liệu 32 game cũ (bản thử build vẫn ra cùng 32 file, hash không đụng tới vì chỉ cộng thêm game). Chưa so sánh từng byte, nhưng `build.py` đã tách game ra từng hàm riêng (`build_game(g)`).
- Chỗ chạm chung: (a) `tm_label` (nếu viết sai nhánh sẽ đổi nhãn TM của game cũ: chỉ thêm nhánh `elif`); (b) gom nhóm màn chọn game (`page.html` 670-675); (c) con số 32 cứng trong 2 file test; (d) `transfer.js` nếu thêm game vào `GROUPS`.
- Dung lượng: mỗi file game SV khoảng vài trăm KB, trang tăng ~360 KB (359.198 byte) cho 37 game theo build thử. Chưa đo thời gian tải trên iPhone.
- Cần mạng tới `raw.githubusercontent.com` khi chạy `app.test.js`. Bản thử chạy ổn.
