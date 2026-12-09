# Pokédex

Sổ tay cho người chơi Pokémon, hỗ trợ **32 phiên bản game chính từ Red/Blue tới Sword/Shield**: tiến hóa, nơi bắt, chiêu thức, khắc hệ, trùm, quản lý đội, theo đúng luật của game người dùng chọn.
Là một PWA tĩnh, chạy trên GitHub Pages: https://despahaha.github.io/pokedex/

## Người dùng

- Chủ repo dùng ứng dụng trên iPhone và đang tập dùng Claude Code. **Trò chuyện bằng tiếng Việt**, giải thích bằng lời thường, tránh thuật ngữ khi không cần.
- **Ứng dụng có hai thứ tiếng, English và Tiếng Việt** (chủ repo chốt ngày 2026-12-03, thiết kế ở `docs/superpowers/specs/2026-12-03-language-switch-design.md`): Options → Language đổi ngay toàn bộ app, kể cả câu trả lời tab Ask; lần đầu theo ngôn ngữ điện thoại, sau đó nhớ lựa chọn (`localStorage` `lang`). **Mọi chữ mới phải có cả hai thứ tiếng:** chữ giao diện thêm vào `src/i18n.js` (EN và VI cùng một khoá, dùng `t('khoá', {biến})`), câu trả lời tab Ask thêm vào bảng `src/assistant/say.js` (`S('khoá', {biến})`, cặp [English, Tiếng Việt]). Tên Pokémon, chiêu, địa điểm, item, đặc tính, huy hiệu, và nhãn hệ có màu luôn giữ tiếng Anh như trong game.
- Ứng dụng phải dùng được **không cần Developer Mode** trên iPhone. Đây là lý do dự án tồn tại, đừng đề xuất hướng nào cần bật nó.
- Chủ repo dự định **giới thiệu ứng dụng cho mọi người**, nên mọi thứ phải dùng được bởi người lạ không cần hướng dẫn.

## Cấu trúc

| Đường dẫn | Vai trò |
|---|---|
| `src/games.py` | Danh sách game: phiên bản, nhóm phiên bản PokeAPI, Pokédex vùng, thư mục hình theo đời, màu nhãn. **Thêm game ở đây.** |
| `src/build.py` | Đọc CSV của PokeAPI, dựng dữ liệu riêng cho từng game, tạo `index.html`, `data/`, `widget-data/`, `manifest.webmanifest`, `sw.js` |
| `src/page.html` | Khung trang và toàn bộ logic (HTML, JS). **Sửa ở đây.** |
| `src/style.css` | Toàn bộ kiểu dáng; bộ dựng chèn vào chỗ `/*STYLE*/` |
| `src/sprites.js` | Bộ vẽ linh vật pixel dự phòng (dùng khi hình thật không tải được), chèn vào chỗ `/*SPRITES*/` |
| `src/icons.js` | Biểu tượng pixel 16×16 tự vẽ cho tab và thanh trên (`icon(name)` trả về SVG, không dùng hình của game), chèn vào chỗ `/*ICONS*/` |
| `src/i18n.js` | Chữ giao diện của app bằng hai thứ tiếng và nút đổi ngôn ngữ (`I18n`, `t`). Bộ dựng chèn ở chỗ `/*I18N*/`, chạy trước mọi script khác |
| `src/assistant/` | Tab Ask: `say.js` (bảng câu trả lời [English, Tiếng Việt]), `vi.js` / `en.js` (từ cho câu trả lời mỗi thứ tiếng: tên hệ, chữ thay số, nhãn 👍⚠️📍💡), `advise.js` (12 loại câu trả lời, app tự tính), `transfer.js` (chuyển Pokémon từ game khác: luật nối các game và tìm đường trên bảng `data/where-*.json`), `itemwhere.js` (lấy item ở đâu: đọc `data/items-<game>-*.json`), `understand.js` (hiểu câu gõ: tìm tên trong dữ liệu game, đoán loại câu), `words.js` (từ khoá Anh/Việt, tên hệ tiếng Việt, tên gọi khác), `read.js` (ghép chữ đọc từ ảnh), `photo.js` (đọc ảnh), `model.js` (AI tuỳ chọn + Options → Assistant), `ask.js` (giao diện). Bộ dựng chèn các file này vào chỗ `/*ASSISTANT*/` |
| `src/items.py` | `ITEMS` (item cầm cho tab Ask, giữ nguyên) và dữ liệu cho Look up → Items: `LOOKUP` (danh sách item quan trọng với câu EN/VI do mình tự viết, loại theo đời, biến thể theo đời), `BAG`, `LETS_GO_BAG`, `EXTRA_BAG` (Exp. All chỉ ở Red/Blue/Yellow), `ONLY` (item chỉ có ở vài game), hàm `resolve`, `bag_list` |
| `assistant/ocr-glue.js` | Phần nối của bộ đọc chữ PaddleOCR (`@gutenye/ocr-browser@1.4.9`, đóng gói bằng esbuild, cách đóng gói ghi ở đầu file). Commit sẵn |
| `src/fetch_data.sh` | Tải CSV về `src/data/` (thư mục này không commit); cũng tải `item_game_indices.csv` (item có ở đời nào) và `item_prose.csv` (chỉ để kiểm tra mình không chép lời mô tả) |
| `src/fetch_bosses.py` | Tải đội hình trùm từ pokemondb.net, ghi `src/bosses/<nhóm phiên bản>.json` (commit sẵn) |
| `src/fetch_items.py`, `src/item_places.json` | Tải trang item của Bulbapedia (khoảng 230 trang, qua MediaWiki API, mỗi giây một trang) và ghi chỗ lấy item theo từng game vào `src/item_places.json` (commit sẵn, giấy phép CC BY-NC-SA 2.5). Kiểm tra bộ đọc: `python3 tests/fetch_items_test.py` |
| `src/make_icons.js` | Vẽ lại `icons/*.png` (cần Playwright) |
| `tests/app.test.js` | Bộ kiểm tra tự động chạy trên bản đã dựng |
| `tests/widget.test.js` | Kiểm tra logic của script widget với API Scriptable giả lập |
| `tests/assistant.test.js` | Kiểm tra dữ liệu và lời khuyên của tab Ask, không cần trình duyệt (cũng kiểm mọi khoá `t()` có đủ EN và VI) |
| `tests/items_data_test.py` | Kiểm tra dữ liệu item của Look up → Items: câu mô tả tự viết (không chép), loại theo đời, item chỉ hiện ở game có nó |
| `tests/questions.json` | Bộ câu hỏi mẫu (Anh, Việt có dấu và không dấu) kèm loại câu và tên đúng; mọi câu phải được hiểu đúng |
| `widget/pokedex-widget.js` | Script widget cho ứng dụng Scriptable |
| `index.html`, `sw.js`, `manifest.webmanifest`, `data/`, `widget-data/`, `widget.json` | **File sinh ra, không sửa tay.** Mỗi lần dựng sẽ bị ghi đè |
| `fonts/`, `fonts.css`, `icons/` | Tài nguyên tĩnh, commit sẵn |
| `pokedex-pwa/index.html` | Trang chuyển hướng từ địa chỉ cũ. Giữ nguyên |
| `docs/superpowers/specs/` | Thiết kế đã chốt của từng thay đổi lớn |

## Dựng và kiểm tra

```bash
sh src/fetch_data.sh
```

```bash
python3 src/build.py
```

Sau khi dựng, chạy bộ kiểm tra trước khi đẩy lên (cần Playwright và mạng tới `raw.githubusercontent.com`):

```bash
node tests/app.test.js
```

```bash
node tests/widget.test.js
```

```bash
node tests/assistant.test.js
```

```bash
python3 tests/items_data_test.py
```

```bash
python3 tests/fetch_items_test.py
```

Bộ kiểm tra mở ứng dụng ở khung iPhone với tư cách người đang chơi White (`open()`), hoặc người mở lần đầu (`open(browser, { fresh: true })`).

Khi thêm tính năng: viết bài kiểm tra trước, chạy cho thấy nó thất bại, rồi mới sửa `src/`. Với thay đổi về hình thức, chụp thêm ảnh ở cả ba nền (Dark, Navy, Light) để xem bằng mắt. Khi đổi cách tính dữ liệu, so dữ liệu White mới với bản đang chạy (White phải khớp tuyệt đối, trừ khi thay đổi đó là chủ ý).

## Xuất bản

GitHub Pages phục vụ nhánh `main`, thư mục gốc. Đẩy lên `main` là trang cập nhật sau khoảng một phút.
`sw.js` tự đổi tên bộ nhớ đệm theo nội dung trang, và luôn hỏi lại máy chủ khi mở trang (`cache: 'no-cache'`, vì GitHub Pages cho trình duyệt giữ trang 10 phút), nên người dùng nhận bản mới ở lần mở kế tiếp khi có mạng. File dữ liệu game có tên kèm mã băm (`data/white-<băm>.json`), được lưu trên máy khi mở lần đầu và bản cũ bị dọn khi dữ liệu đổi.

**Không đổi địa chỉ ứng dụng** (tên repo, thư mục, tên miền riêng). Đổi địa chỉ làm hỏng bản đã cài trên iPhone.

## Quyết định đã chốt

- **Nhiều game** (chủ repo chốt ngày 2026-12-01): mọi bản có đủ dữ liệu nơi bắt trong PokeAPI, tức Gen I–VII, Let's Go và Sword/Shield, từng phiên bản riêng (Red và Blue là hai lựa chọn). **Chưa đưa Brilliant Diamond/Shining Pearl, Legends: Arceus, Scarlet/Violet, Legends: Z-A**: PokeAPI không có nơi bắt cho các bản đó, và Arceus có luật khác hẳn. Thêm khi có nguồn dữ liệu, và đánh dấu rõ là chưa đầy đủ. Thiết kế ở `docs/superpowers/specs/2026-12-01-multi-game-design.md`.
- **Luật theo đời của game đang chọn**: số hệ (15 ở Gen I, 17 ở Gen II–V, 18 từ Gen VI), bảng khắc hệ, hệ của từng Pokémon, chỉ số gốc (Gen I chỉ có một chỉ số Special), năng lực (từ Gen III, năng lực ẩn từ Gen V), sức mạnh/độ chính xác/hệ của chiêu, chiêu vật lý/đặc biệt theo hệ trước Gen IV, nhãn TM/HM/TR, cách tiến hóa, giới tính và nhóm trứng (từ Gen II). `build.py` áp các bảng `*_past` và `move_changelog` của PokeAPI. Khi thêm dữ liệu mới, luôn kiểm tra nó có khác giữa các đời không.
- **Pokémon có trong một game** = những con có chiêu học theo cấp trong nhóm phiên bản đó (Sword/Shield chỉ có 664 con, Let's Go có 153).
- **Đội và danh sách đã bắt lưu riêng cho từng game** (`party:<game>`, `caught:<game>`). Dữ liệu lưu từ trước khi có nhiều game (`party`, `caught`) được chuyển sang White khi mở app.
- **Nhãn game**: chữ của chính app, mang màu của từng game, có chữ "VERSION" cho Gen I–V. **Không dùng logo game.**
- **Hình theo đời** (chủ repo chốt): Red/Blue/Yellow dùng bộ hình Black/White (hình Game Boy gốc khó nhìn, chủ repo chọn ngày 2026-12-01), Gold/Silver/Crystal hình Game Boy Color, Ruby/Sapphire/Emerald hình GBA, Gen IV–V hình DS; từ Gen VI dùng bộ hình pixel chung. FireRed/LeafGreen dùng hình pixel GBA của chính game (chủ repo xác nhận ngày 2026-12-01 bằng ảnh chụp từ giả lập: muốn đúng hình như trong game, không phải hình 3D). Thẻ Pokémon chỉ hiện **một hình**; nút **✦ Shiny** đổi qua lại giữa bản thường và shiny (đã bỏ nút "Sprites ↗"). Gen I không có shiny nên không có nút. Thứ tự dự phòng: hình của game → bộ hình chung → linh vật tự vẽ.
- **Hình Pokémon hiển thị từ máy chủ PokeAPI, không chép vào repo.** Hình thuộc bản quyền The Pokémon Company, nên **không commit file hình, không nhúng dạng data URI**. Service worker lưu hình đã xem vào bộ nhớ riêng `pokedex-sprites-v1` trên máy người dùng. Bản trên claude.ai bị chặn ảnh ngoài, chỉ có White và chỉ dùng linh vật.
- **Giao diện mới: bố cục dịu, ba nền** (chủ repo chốt ngày 2026-12-08, thiết kế ở `docs/superpowers/specs/2026-12-08-new-look-design.md`; thay phong cách lai ngày 2026-11-15 và kiểu kính ngày 2026-12-04): một bố cục, ba nền chọn ở Options → Background: **Dark** (mặc định), **Navy**, **Light**, lưu `localStorage` `look` và đặt trên `<html data-look>` trước khi vẽ trang (không nháy). Nền đặc, không còn kính hay lớp `.wall`. **Một phông duy nhất, Be Vietnam Pro** (`fonts/`, weight 400/700/800); Press Start 2P và VT323 đã bỏ, chất pixel chỉ còn ở biểu tượng. Tab dưới và thanh trên dùng biểu tượng pixel của `src/icons.js` kèm nhãn nhỏ (mỗi ô cao ít nhất 50 px, nhãn một dòng ở 390 px cả EN và VI). **Ít chữ**: không có dòng chú thích ở đầu Dex, Bosses, Look up, trang Pokémon; số đếm ngắn.
- **Ô tìm kiếm nằm ở đầu tab Dex** (`#q`), lọc danh sách ngay tại chỗ (tên, số, hệ, "lv 17"); không còn ô tìm ở đáy hay danh sách kết quả nổi. Tab Ask vẫn có ô hỏi riêng ở đáy. **Look up** (tên view và `#tab-types` giữ nguyên): chọn 1–2 hệ của một Pokémon, hiện các hàng Yếu ×4 / Yếu ×2 / Chịu ½ / Chịu ¼ / Miễn / Đánh mạnh; không còn bảng khắc hệ. **Trang Pokémon** theo thứ tự Where → Types → Evolution → Moves → Stats → Info, bố cục gọn. **Bộ đếm shiny** (nút lấp lánh ở thanh trên, view `#shiny`): một lượt săn một lần, chọn Pokémon rồi bấm − / +, nút "Found it!" lưu vào danh sách đã ra; lượt đang săn hiện thành **thẻ lớn giống trang Pokémon** (viền màu hệ, hình shiny to, số, tên, game, hệ; "Found it!" dưới hình, ··· ở góc; hình co theo chiều cao màn hình để số đếm, "Found it!" và − / + cùng hiện trên màn hình đầu, kể cả iPhone SE). − / + bằng nhau, thấp (khoảng 1/3 trước đây, chủ repo yêu cầu ngày 2026-12-09) và luôn nằm ngay trên thanh tab khi cuộn danh sách đã ra (`position: sticky`, nằm cuối `#view-shiny`); trên máy tính chúng nằm ngay dưới thẻ; tỉ lệ 1/8192 cho Gen II–V, 1/4096 từ Gen VI, Gen I không có shiny.
- **Không chép lời mô tả Pokédex của game** (flavor text): đó là văn bản có bản quyền. Trang chi tiết chỉ hiện số liệu.
- **Dữ liệu ngoài PokeAPI**: đội hình trùm lấy từ pokemondb.net qua `src/fetch_bosses.py`; danh sách White Forest ghi trực tiếp trong `build.py`. Bulbapedia: trang web chặn, nhưng MediaWiki API (`/w/api.php`) đọc được từ phiên đám mây; User-Agent phải đơn giản (`pokedex-build/1.0`), có dấu cách hay dấu tiếng Việt thì Cloudflare trả 403.
- Đội, danh sách đã bắt và cỡ chữ lưu bằng `localStorage` trên máy người dùng, không có máy chủ. Trang Options có mã sao lưu (`PDX1.…`) ghi kèm game; mã cũ không có game được hiểu là White.
- **Chế độ nền** (xem mục Giao diện mới ở trên): các màu của ba nền là biến CSS trong `src/style.css`, đặt theo `html[data-look]`; không còn `color-mix()`, `backdrop-filter` hay bộ lọc SVG `#lg-bend`.
- **Giao diện máy tính** (chủ repo chốt ngày 2026-12-04, thiết kế ở `docs/superpowers/specs/2026-12-04-desktop-layout-design.md`): từ 960 px trở lên, các tab (biểu tượng kèm nhãn) nằm ở thanh bên trái, nút shiny và Options vẫn ở góc trên phải; trang Pokémon mở ở khung phải, cạnh màn hình đang xem (Dex, Đội, Boss, nơi bắt), mỗi khung tự cuộn, con đang mở được đánh dấu. Các trang khác (Hệ, Hỏi, Tùy chọn, chọn game) là một cột giữa rộng hơn. Dưới 960 px (cửa sổ hẹp cạnh emulator, điện thoại) giữ giao diện điện thoại. Toàn bộ nằm trong một khối `@media (min-width: 960px)` ở cuối `src/style.css` và phần `wideMq` / `PANES` trong `route()`.
- **Chế độ Dock** (`#dock`): khi điện thoại xoay ngang (hoặc bấm nút trong tab Team), ứng dụng hiện đội dạng thẻ lớn với hệ đánh mạnh (HIT) và hệ phải sợ (FEAR), ẩn thanh trên và tab dưới, giữ màn hình không tắt. Thay cho widget iOS, vì PWA không tạo được widget thật.
- **Chuyển Pokémon từ game khác** (chủ repo chốt ngày 2026-12-05, thiết kế ở `docs/superpowers/specs/2026-12-05-transfer-answers-design.md`): loại câu hỏi `transfer` ("Chuyển từ game khác"). `build.py` ghi bảng `data/where-<hash>.json` (mỗi game: loài có trong game, chỗ bắt dễ nhất; bỏ chỗ chỉ mở bằng sự kiện như Faraway Island; tên loài và tên game); trang tải bảng khi hỏi lần đầu, service worker giữ lại để dùng offline; bản claude.ai nhúng sẵn. Luật nối (trao đổi cùng đời, Time Capsule, Pal Park, Poké Transfer, Poké Transporter/Bank, HOME) và điều kiện từng bước nằm trong `transfer.js`/`say.js`, đã đối chiếu Bulbapedia. Trả lời đường dễ nhất trước (ít bước nhất, game gần đời nhất, level thấp nhất) kèm điều kiện và tối đa 3 game khác. Game đang chọn luôn là nơi nhận; tên game chỉ là nơi gửi sau "từ/from/bên/ở" (tên dài như HeartGold thì không cần); nêu nơi nhận khác thì hiện nút "Đổi sang …". Hỏi "nơi bắt" một con mà cả dòng tiến hoá không có trong game cũng trả lời bằng đường chuyển.
- **Lấy item ở đâu** (chủ repo chốt ngày 2026-12-03, thiết kế ở `docs/superpowers/specs/2026-12-03-item-locations-design.md`): loại câu hỏi `itemwhere` ("Lấy item ở đâu"), chỉ item quan trọng (lựa chọn B): TM/HM của game, item tiến hoá, item cầm khi đấu, item quan trọng (xe đạp, cần câu…). Nguồn là trang item của Bulbapedia (không phải trang địa điểm: trang item có đủ quà Gym và giá bán), đọc một lần bằng `src/fetch_items.py`; app không bao giờ gọi Bulbapedia. `build.py` ghi tên item vào file dữ liệu từng game (`itemNames`: tên, loại, đời đầu tiên, số chỗ, chiêu của TM) và chỗ lấy vào `data/items-<game>-<hash>.json`, tải khi hỏi lần đầu (chờ tối đa 3 giây), service worker giữ lại; bản claude.ai nhúng sẵn. Câu trả lời: tối đa 3 chỗ trong câu kết luận, cách lấy (nhặt, được tặng, thắng ai, mua giá bao nhiêu, Pokémon hoang dã cầm), ghi chú của Bulbapedia giữ tiếng Anh trong ngoặc; tối đa 4 dòng thêm rồi "+N chỗ khác". "Xe đạp", "cần câu" hỏi cả nhóm (Mach/Acro Bike, Rotom Bike, Fishing Rod) mà game có. Câu có tên item kèm "ở đâu/lấy/kiếm/mua/where/get/buy" (hoặc chỉ có tên item) mới là loại này; "cầm/hold" vẫn là câu item cầm; tên item cạnh tên Pokémon mà không có từ hỏi chỗ thì không phải loại này, và TM nêu trong câu là chiêu của nó ("Excadrill có nên học TM26"). Tên item đọc sai chính tả chỉ được lệch một chữ mỗi từ ("hardest one" không phải Hard Stone). Let's Go: hỏi item cầm thì trả lời game không có item cầm. Danh sách trong dữ liệu ("Held by A, B and C", "Prize for defeating A, B, or C") tách theo từng tên, mỗi tên giữ ghi chú game riêng. Options ghi nguồn Bulbapedia.
- **Look up → Items** (chủ repo chốt ngày 2026-12-08, thiết kế ở `docs/superpowers/specs/2026-12-08-items-lookup-design.md`): Look up có công tắc **Types | Items** (`#types` / `#items`, nhớ trong phiên). Chủ repo chọn **phạm vi B**: TM/HM/TR, item tiến hoá, item cầm, item quan trọng, cộng khoảng 60 item trong túi (vitamin, Rare Candy, PP Up/Max, Exp. All, Repel, Escape Rope, item bán, Shard, Wing/Feather, Ability Capsule/Patch, Bottle Cap, hoá thạch) và **cách làm 1**: item trong túi chỉ có một câu mô tả, **không có chỗ lấy**. Danh sách có ô tìm (tên item, nhãn/số TM, tên chiêu) và nút lọc theo loại (evolution, held, key, bag); bấm một hàng mở một thẻ: TM hiện chiêu, dùng một lần hay nhiều lần, HM dùng ngoài trận, ★ những con trong đội học được (kèm ghi chú cùng hệ), "All {n}"; item tiến hoá hiện các cặp tiến hoá; item cầm/quan trọng hiện câu mô tả kèm Where tối đa 3 chỗ (`ItemWhere.short` export từ `itemwhere.js`); item trong túi chỉ có câu mô tả. **Câu mô tả (EN và VI, một câu, dưới khoảng 15 từ) là của mình trong `src/items.py`, không bao giờ chép chữ của game, PokeAPI hay Bulbapedia** (`item_prose.csv` chỉ để test kiểm không trùng). Loại item phụ thuộc đời (Exp. All Gen I và Exp. Share từ Gen VI là Key, Exp. Share trước đó là Held); item vừa tiến hoá vừa cầm (Metal Coat, King's Rock…) nằm ở Evolution và thẻ hiện cả hai phần. **Item không bao giờ hiện ở game không có nó hoặc kèm tác dụng của đời khác**; khi dữ liệu không nói rõ thì bỏ ra và `build.py` in danh sách bỏ ra lúc dựng. Dữ liệu: `build.py` ghi vào file item từng game `data/items-<game>-<hash>.json` bản **v2**: `{v:2, key, items:{tên: chỗ lấy}, list:[{n, k, en?, vi?, held?:{en,vi}, evo?:[[idTừ,idĐến]]}]}`; `k` là evolution|held|key|bag; `n` là tên theo cách viết của game (Wing ở Gen V–VII, Feather ở Gen VIII); máy TM/HM **không nằm trong `list`** (lấy từ `DATA.tms`/`MOVES`). Items dùng `loadItems()` có sẵn (không gọi mạng thêm; service worker giữ lại, bản claude.ai nhúng sẵn), không có hình item. Mọi chữ giao diện đi qua `t()`.
- **Tab Ask** (chủ repo chốt ngày 2026-12-02, thiết kế ở `docs/superpowers/specs/2026-12-02-assistant-design.md`): bấm **+** chọn ảnh chụp màn hình game (thư viện ảnh hoặc camera: màn hình học chiêu, danh sách chiêu, hoặc màn hình đội) hoặc gõ câu hỏi; tab không có khung hướng dẫn, chỉ có câu mẫu trong ô nhập (chủ repo chốt); app trả lời ba loại: chiêu (học/bỏ chiêu nào, hay đừng học), item cầm, đội hình cho boss kế tiếp. **App tự tính và tự viết mọi lời khuyên** (`advise.js`); AI chỉ trả lời câu hỏi thêm mà app không tự hiểu, có ghi "Có thể sai", và không bao giờ nói thay app. Lý do: khi thử trên iPhone, mô hình 1B bịa lý do sai ngay cả khi được đưa sẵn lý do.
  - Đọc ảnh: thu nhỏ còn 1280 px (ảnh gốc iPhone làm bộ đọc hết bộ nhớ), PaddleOCR trong trình duyệt, tải ~40 MB lần đầu từ jsDelivr với phiên bản cố định: `onnxruntime-web@1.31.1`, `@techstark/opencv-js@4.9.0-release.3`, `@gutenye/ocr-models@1.4.2` (import map ở đầu `page.html`). Ảnh không bao giờ được lưu hay gửi đi.
  - AI tuỳ chọn: `Llama-3.2-1B-Instruct-q4f16_1-MLC` qua `@mlc-ai/web-llm@0.2.88`, bộ nhớ hội thoại 2048. Đây là mô hình duy nhất chạy ổn định trên iPhone 16 Pro Max khi thử (Gemma 3 1B, Qwen 3.5 2B và các bản 3B làm sập trang; Qwen 2.5 1.5B lúc chạy lúc sập). Tải trong Options → Assistant (~0,7 GB). Có dòng "Built with Llama" theo giấy phép Llama 3.2.
  - Chống sập: trước khi tải bộ đọc hoặc mô hình, app ghi dấu `assistant-reading` / `assistant-loading`; nếu trang chết giữa chừng thì lần mở sau tự tắt phần đó (nút "Try again" trong Options). Mở app không bao giờ tải thư viện AI hay bộ đọc; một câu hỏi không bao giờ tự tải lại 0,7 GB.
  - **Hiểu câu gõ** (chủ repo chốt hướng C1 ngày 2026-12-02, thiết kế ở `docs/superpowers/specs/2026-12-02-ask-brain-design.md`, nghiên cứu ở `docs/superpowers/research/2026-12-02-player-questions.md`): `Understand.parse` tìm tên Pokémon, boss, chiêu, hệ, địa điểm **trong dữ liệu của game** (chịu lỗi gõ, tiếng Việt không dấu, tên Nhật cũ, "nó"), rồi đoán 1 trong 12 loại câu bằng trọng số từ khoá: chấm đội, hợp đội, đáng nuôi, đánh boss, level, chiêu, bộ chiêu, item, nơi bắt/con hiếm, tiến hoá, khắc hệ, thông tin. **Tên luôn lấy từ dữ liệu, không bao giờ từ AI.** Khi không chắc, AI (nếu đã tải) chỉ chọn loại câu trong danh sách; không có AI thì hiện nút "Ý bạn là…". Thẻ trả lời có dòng "app hiểu là…" và nút "Không phải ý này?". Thêm câu mới vào `tests/questions.json` khi sửa từ khoá. Đo AI 1B làm việc hiểu câu: 16/30 đúng hết, nên không dùng AI cho việc đó.
  - **Tab Ask theo ngôn ngữ đã chọn** (trước 2026-12-03 chỉ tiếng Việt; kiểu trả lời giữ nguyên ở cả hai thứ tiếng: tiếng Anh dùng nhãn 👍 Strong against · ⚠️ Watch out · 📍 Catch at · 💡 Tip). Thiết kế gốc (chủ repo chốt ngày 2026-12-02, thiết kế ở `docs/superpowers/specs/2026-12-02-ask-vietnamese-design.md`): cả tab Ask (câu trả lời, nút, câu mẫu, thông báo) bằng tiếng Việt; các tab khác vẫn tiếng Anh. Tên Pokémon, chiêu, địa điểm, item giữ tiếng Anh như trong game; tên hệ dịch ("hệ Băng"). Kiểu trả lời (mẫu B chủ repo chọn): một câu kết luận, rồi tối đa 4 dòng có nhãn 👍 Mạnh khi gặp · ⚠️ Cẩn thận · 📍 Bắt ở · 💡 Mẹo (thẻ in đậm nhãn); số chỉ số đổi thành chữ ("đánh cực mạnh", "khá nhanh"); chỗ trông như mâu thuẫn thì giải thích ("Rồng đấu Rồng"); bỏ mẹo vô ích (chiêu đã có khi bắt). Câu trả lời vẫn là `{ decision, reasons }`. Hợp đội nói từng boss mạnh/yếu, chỗ bắt gần level đang chơi (`Advise.sourceNear`), và con trong đội cùng hệ. **Bộ chiêu** (`Advise.moveset`, "Fraxure best moves", "chiêu mạnh nhất"): 4 chiêu có được ở khoảng level hiện tại (chiêu theo level của nó hoặc dạng trước khi còn chưa tiến hoá, và TM): chiêu mạnh nhất mỗi hệ của nó, một chiêu đánh gấp đôi các boss tới, một chiêu tăng chỉ số, rồi một hệ khác; bỏ chiêu phải nghỉ lượt, tự hạ, hay chỉ dùng được lúc đặc biệt. Có ảnh chiêu thì chấm 4 chiêu trong ảnh. AI tuỳ chọn vẫn trả lời tiếng Anh (mô hình 1B viết tiếng Việt kém). Thẻ trả lời giữ ngôn ngữ lúc viết; (từ 2026-12-08 chỉ còn một phông, Be Vietnam Pro, có đủ dấu tiếng Việt). **Thẻ gọn** (chủ repo chốt, `docs/superpowers/specs/2026-12-02-ask-tidy-card-design.md`): thẻ trả lời ảnh chiêu chỉ ghi "Chiêu · <tên>" và nút "Sửa"; các con có thể là (các dạng tiến hoá) và các chiêu đọc được chỉ hiện khi bấm "Sửa". "Không phải ý này?" mở tối đa 4 loại gần nhất và nút "Khác…". Nút chọn boss nằm dưới phần lý do. Mỗi dòng một ý, không lặp chữ. **Ảnh từ game khác và dán ảnh** (chủ repo chốt 2026-12-03, `docs/superpowers/specs/2026-12-03-ask-photo-other-game-design.md`): bộ đọc bỏ qua nhãn trên màn hình (POWER, ACCURACY, EFFECT…) và chữ nằm giữa một từ thường ("impo|sing" không phải Sing); khi không con nào học đủ các chiêu, lấy con học đủ trừ một chiêu (chiêu từ người dạy chiêu không có trong dữ liệu). Màn hình "KNOWN MOVES" là đời 3 (`Read.screenGen`): nếu game đang chọn khác đời, app tìm các game đời đó khớp với ảnh và hiện nút "Đổi sang …"; bấm thì đổi game ngay trong tab Ask và trả lời lại ảnh đó. Dán ảnh (Ctrl/⌘+V, hoặc giữ ô hỏi → Dán trên iPhone) được đọc như ảnh bấm +. Chạy riêng vài bài kiểm tra trình duyệt: `ONLY='<regex>' node tests/app.test.js`.
  - Kiểm tra: `tests/assistant.test.js` dùng chữ đã đọc được từ hai ảnh thật của chủ repo (Axew, Dragon Dance và Taunt); `tests/app.test.js` thay bộ đọc và AI bằng `window.__pdxOcr` / `window.__pdxLlm`, riêng một bài chạy bộ đọc thật (cần mạng tới jsDelivr).
- **Widget màn hình chính** chạy qua ứng dụng Scriptable. Script nằm ở `widget/pokedex-widget.js` (sửa trực tiếp file này); nó đọc game từ mã đội (hoặc tiền tố `firered:` khi gõ tên, mặc định White) rồi tải `widget-data/<game>.json`. Widget cài trước khi có nhiều game vẫn đọc `widget.json` (bản sao của White). Script **chưa được chạy trên Scriptable thật**: `tests/widget.test.js` chỉ chạy nó với một bản giả lập API.

## Hạn chế đã biết

- Nơi bắt chưa gồm các đợt **swarm**, Dream World và một số sự kiện đặc biệt. Dạng khác của một loài (Basculin sọc xanh, dạng Galar…) được gộp vào loài đó ở phần nơi bắt.
- **Đội hình trùm còn thiếu**: Sword/Shield chỉ có các Gym và Bede (thiếu Champion Cup); Gold/Silver/Crystal thiếu Red ở Mt. Silver; X/Y, Ruby/Sapphire/Emerald, Diamond/Pearl không có rematch hay nhân vật phụ. Một số vị trí trong danh sách là phỏng đoán theo cấp độ: Archer (Let's Go) xếp trước Elite Four, Sophocles (Ultra Sun/Moon) xếp vào Post-game. Giovanni trong FireRed/LeafGreen ghi Rhyhorn 50 đúng như trang nguồn in, có thể là lỗi của trang đó.
- Chưa có chiêu học qua trứng (egg moves) và Move Tutor.
- Ứng dụng phụ thuộc máy chủ hình của PokeAPI; nếu kho đó đổi đường dẫn thì hình quay về linh vật cho tới khi sửa `src/games.py` / `src/build.py`.
- Dạng thay thế (Rotom, Deoxys, dạng Alola/Galar…) chưa được tách thành mục riêng.
- **Bộ đếm shiny không nằm trong mã sao lưu** (`PDX1.…`): nó chỉ nằm trong `localStorage` `shiny` của máy này, nên đổi máy hay xoá dữ liệu trình duyệt là mất số lần đã đếm.
- **Tab Ask**: ảnh màn hình đội đọc được tên và một phần level (level nào của con nào thì không biết); biệt danh được ghép với con trong Team (★) không có trong ảnh, chỉ khi số biệt danh bằng số con còn thiếu. Ảnh đội không tự lưu thành Team. Chuyển game: không tính sự kiện, Pokémon GO (trừ ghi chú GO Park cho Let's Go), Virtual Console, Colosseum/XD; con cần vật từ game khác (Omanyte trong White cần Helix Fossil) vẫn được coi là bắt được. Hiểu câu: không có cốt truyện đi đâu tiếp, chiêu của boss; đặc tính chỉ tính Levitate trong câu khắc hệ. Mới thử đọc ảnh với màn hình học chiêu và màn hình đội của Black/White; câu "replaced with…" của các đời khác chưa thử. Hiệu ứng chiêu trạng thái lấy từ `move_meta` của PokeAPI, không chia theo đời. Chỉ mới thử AI và bộ đọc trên iPhone 16 Pro Max. Lấy item: không ghi item ẩn dưới đất hay không (trang item không nói); giá chỉ ghi khi biết chỗ bán; ghi chú của Bulbapedia để tiếng Anh; không có TR, Mega Stone, Z-Crystal, Berry, thuốc, bóng.
- **Look up → Items**: item trong túi không có chỗ lấy (chỉ có câu mô tả); không có thuốc hồi, Poké Ball, Berry; không có hình item; TR không có phần Where (dữ liệu không có chỗ lấy TR); câu mô tả chỉ do mình viết nên không đầy đủ như trong game. Ảnh chụp ba nền chưa chụp được (môi trường chặn script mở máy chủ cục bộ), chủ repo cần xem bằng mắt.

## Kế hoạch

Đã xong: PWA chạy offline; hai thứ tiếng English / Tiếng Việt (Options → Language); chiêu thức, nơi bắt, trùm, đánh dấu đã bắt; tìm kiếm ở đầu Dex; giao diện mới ba nền với biểu tượng pixel; Look up; bộ đếm shiny; Dock; widget Scriptable; **32 phiên bản game với luật theo đời, hình theo đời và shiny**; **tab Ask đọc ảnh màn hình game và gợi ý chiêu, item, đội hình, có AI tuỳ chọn chạy trên máy**.

Còn lại, theo thứ tự ưu tiên:
1. Chủ repo thử trên iPhone thật: tab Ask (ảnh, câu gõ, tải AI, câu hỏi thêm) trong Safari và trong app ở màn hình chính; bảng chọn game, hình theo đời, shiny.
2. Bổ sung đội hình trùm còn thiếu (Champion Cup của Sword/Shield, Red ở Mt. Silver).
3. Swarm, egg moves, Move Tutor (cần tìm nguồn dữ liệu truy cập được).
4. BDSP, Legends: Arceus, Scarlet/Violet khi có nguồn dữ liệu nơi bắt.
5. Dạng thay thế (Rotom, Deoxys, dạng vùng miền…).
