# Gợi ý phát triển Pokédex (ngày 2026-12-09)

Ghi lại để chủ repo (hoặc phiên Claude sau) làm tiếp khi có thời gian. Mỗi mục có: vì sao đáng làm, làm đến đâu là đủ, và độ khó ước chừng.

## Đã làm trong ngày 2026-12-09

- Look up → **Items**: TM/HM/TR, đá tiến hoá, item cầm, item quan trọng, gần 70 item trong túi; thẻ TM cho biết con nào trong đội ★ học được.
- **Shiny hunt** mới: thẻ lớn như trang Pokémon, nút −/+ nhỏ luôn nằm trên thanh tab.
- Tỉ lệ shiny theo **Masuda** và **Shiny Charm**, đúng từng đời game; dòng "khả năng đã ra tới giờ".
- **Phím tắt** trên máy tính khi chơi bằng giả lập: Space / + / ↑ để đếm, − / ↓ để bớt.
- **Mã sao lưu chứa luôn bộ đếm shiny**, nên đổi máy không mất số đã đếm. Mã đội chia sẻ cho bạn bè thì không chứa shiny.
- Sửa lỗi:
  - Gen II gợi ý Dragon Scale thay vì Dragon Fang (lỗi của chính game);
  - TM xếp trước HM;
  - bấm nút lọc thì đóng thẻ đang mở;
  - rút gọn mấy câu mô tả quá dài;
  - chữ xanh dễ đọc hơn ở giao diện sáng;
  - TM100 không còn bị xuống dòng.

## Đã làm thêm cuối ngày 2026-12-09 (theo ý chủ repo)

- **Shiny hunt vừa khít iPhone thật**: app đo chỗ trống thật (tai thỏ, thanh home, cỡ chữ Lớn) rồi thu hình lại, nên số đếm không còn bị −/+ che.
- **Dấu ✦ trong Dex** cho con đã ra shiny ở game đang chơi.
- **Sao lưu bằng mã QR**: Options → Sao lưu → Hiện mã QR. Máy kia quét bằng camera, app mở với mã đã điền sẵn, chỉ cần bấm Khôi phục.
- **Ability trong khắc hệ**: trang Pokémon, mục Hệ, thêm hàng cho ability đổi khắc hệ (Levitate → Ground ×0…).
- **Đội hình chi tiết (Mẫu B, chủ repo chọn)**: ở tab Đội, chạm một con để chọn 4 chiêu, đặc tính, tính cách và item cầm. Phần "Dùng con nào để đấu" tính theo chiêu đã chọn. Có trong mã sao lưu và mã QR. Bản vẽ ở `docs/mau-doi-hinh/`.
- **Điều tra thêm game mới**: `docs/them-game-moi.md`.

## Tham khảo các app tương tự

Các app đếm shiny trên iPhone mà tôi tham khảo: Shiny Chain, ShinyHunt, Pokétch, PokeCount, Auto Shiny Counter. Những gì chúng thường có:
- chọn cách săn (gặp ngoài cỏ, ấp trứng, Masuda, soft reset);
- tính Shiny Charm vào tỉ lệ;
- nút −1;
- hỏi lại trước khi đếm về 0;
- đếm thời gian săn;
- nhiều lượt săn cùng lúc (thường phải trả tiền).

Các app Pokédex đồng hành: RouteDex, PikaDex, Cinnabar Lab, ProDex, CTA Dex. Những gì chúng thường có:
- danh sách theo từng route kèm cách bắt;
- đội hình có chiêu, ability, nature, item cho từng con;
- bảng độ phủ hệ của cả đội;
- danh sách "living dex" và shiny dex để đánh dấu.

Một nhận xét người dùng hay gặp: bảng khắc hệ không tính **Levitate** và các ability tương tự.

App của mình đã có:
- nơi bắt theo route;
- đội ★ cùng bảng ai đánh được hệ nào và điểm yếu chung;
- Look up Types và Items;
- bộ đếm shiny, nay đã có Masuda/Charm và sao lưu;
- tab Ask đọc ảnh chụp màn hình game.

Điểm mạnh riêng của app mình: miễn phí, không quảng cáo, chạy offline, có tiếng Việt và đúng luật theo từng game. Các app kia phần lớn bán gói Pro.

## Nên làm tiếp (xếp theo lợi ích cho người chơi)

1. ~~**Ability trong khắc hệ**~~ (đã làm ngày 2026-12-09). Ví dụ Levitate miễn hệ Đất, Flash Fire miễn hệ Lửa, Water Absorb, Volt Absorb, Thick Fat.
   - Trang Pokémon đã biết ability, nên chỉ cần thêm một dòng ghi chú ở mục Types: "Nếu có Levitate: miễn Đất".
   - Chỉ cần một bảng nhỏ khoảng 15 ability, theo đời có ability (từ Gen III).
2. **Đồng hồ cho lượt săn shiny** (dễ). Chủ repo tạm gác lại.
   - Lưu thời điểm bắt đầu và tổng thời gian đã săn.
   - Hiện "đã săn 3 giờ 12 phút" dưới tỉ lệ, rồi lưu vào danh sách "Đã ra".
3. **Nhiều lượt săn cùng lúc** (vừa). Chủ repo tạm gác lại.
   - Hiện chỉ có một `hunt`; đổi thành danh sách và có nút chuyển qua lại.
   - Phải giữ đọc được dữ liệu cũ: `hunt` đơn trở thành phần tử đầu của danh sách.
4. ~~**Chi tiết đội hình**~~ (đã làm theo Mẫu B ngày 2026-12-09). Bước sau: tab Ask dùng chiêu đã chọn để gợi ý. Mỗi con trong đội ★ có 4 chiêu, nature và item cầm.
   - Dùng lại dữ liệu chiêu sẵn có.
   - Tab Ask có thể dựa vào đó để gợi ý tốt hơn.
5. ~~**Danh sách đã bắt shiny theo game (shiny dex)**~~ (đã làm: dấu ✦).
   - Dex đã có dấu "đã bắt"; thêm một dấu ✦ cho con đã ra shiny, lấy từ danh sách "Đã ra".
6. ~~**Sao lưu bằng mã QR hoặc đường link**~~ (đã làm ngày 2026-12-09).
   - Hiện phải chép đoạn mã `PDX1.…` sang máy khác.
   - Một mã QR trong Options (vẽ bằng thư viện nhỏ như qrcode-generator), quét bằng camera iPhone để mở link `…/#import=PDX1…`, sẽ tiện cho 6 người bạn.
7. **Thêm Gen IX: Scarlet/Violet** (vừa, 2–3 giờ). Chi tiết ở `docs/them-game-moi.md`. PokeAPI có chiêu, TM, Pokédex và hình, nhưng không có nơi bắt.
   - Riêng phần nơi bắt cần cách làm khác, vì bản đồ mở không có route.
   - Tỉ lệ shiny Gen IX: 1/4096, Masuda +5, Charm +2. Có thêm Sandwich/Outbreak; nếu làm thì thêm công tắc.
8. **Kiểm tra trên iPhone thật** (việc của chủ repo).
   - Mở Shiny hunt và Items trên iPhone thật, ở cả Safari và app ở màn hình chính.
   - Xem nút −/+ có nằm trọn trên thanh tab không; vùng "home indicator" chỉ có trên máy thật.

## Không nên làm

- Chép mô tả từ game, PokeAPI hoặc Bulbapedia. Câu chữ phải tự viết, đúng như đã làm từ trước tới giờ.
- Nhúng hình chính thức vào repo. Chỉ được hot-link.
- Thêm quảng cáo hay theo dõi người dùng. App hiện không gửi dữ liệu của ai đi đâu; nên giữ như vậy.

## Khi tự sửa mà không có Claude

```bash
python3 src/build.py
```
Chạy lệnh này sau mỗi lần sửa `src/`. Nó tạo lại `index.html`, `sw.js` và `data/…`; nhớ commit cả các file đó.

```bash
node tests/app.test.js
```
```bash
node tests/assistant.test.js
```
```bash
node tests/widget.test.js
```
```bash
python3 tests/items_data_test.py
```
Bốn lệnh trên phải qua hết trước khi đẩy lên main. Thêm chữ hiển thị mới thì phải thêm khoá vào cả phần EN và phần VI trong `src/i18n.js`.
