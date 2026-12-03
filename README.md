# Pokédex

Sổ tay cho người chơi Pokémon (tiếng Anh hoặc tiếng Việt), hỗ trợ 32 phiên bản từ Red/Blue tới Sword/Shield: tiến hóa, nơi bắt, chiêu thức, khắc hệ, đội hình trùm, quản lý đội và theo dõi Pokémon đã bắt, theo đúng luật của game bạn chọn.
Ứng dụng web cài được (PWA), chạy offline sau lần mở đầu tiên.

**Mở ứng dụng:** https://despahaha.github.io/pokedex/

Cài lên iPhone: mở link bằng Safari → Chia sẻ → "Thêm vào Màn hình chính".

## Trên máy tính

Khi cửa sổ trình duyệt rộng (từ 960 px, ví dụ Safari toàn màn hình trên MacBook), các tab nằm bên trái và trang Pokémon mở ngay bên phải danh sách. Kéo cửa sổ hẹp lại (để đặt cạnh emulator) thì app trở về giao diện điện thoại.

## Ngôn ngữ

Ứng dụng có tiếng Anh và tiếng Việt: Options → Language (Ngôn ngữ). Lần đầu mở theo ngôn ngữ của điện thoại. Tên Pokémon, chiêu, địa điểm và item luôn giữ tiếng Anh như trong game.

## Tab Ask

Bấm **+** để chọn ảnh chụp màn hình game hoặc chụp mới (hoặc dán ảnh vào ô hỏi), hay gõ câu hỏi bằng tiếng Anh hoặc tiếng Việt (có dấu hay không dấu đều được), ví dụ "rate my team", "should I replace one with Krookodile", "bắt Krookodile ở đâu", "drilbur nen tien hoa luon khong", "khắc hệ rồng là hệ gì", "đem Pikachu từ game khác sang được không" (app chỉ game nào bắt được và cách chuyển sang, kèm điều kiện như cần hai máy DS), "TM28 ở đâu", "lấy xe đạp ở đâu" (chỗ lấy TM/HM, đá tiến hoá, item cầm và item quan trọng trong game đang chọn). Tab Ask trả lời theo ngôn ngữ đã chọn, ngắn gọn: một câu kết luận rồi vài dòng 👍 Mạnh khi gặp, ⚠️ Cẩn thận, 📍 Bắt ở, 💡 Mẹo (ví dụ "is axew good" → "Có, đáng nuôi"; "Fraxure best moves" → bộ 4 chiêu kèm lý do). Thẻ trả lời ghi app hiểu câu là gì; bấm "Không phải ý này?" nếu hiểu sai. Ứng dụng tự tính lời khuyên từ dữ liệu của game đang chọn: nên học hay bỏ chiêu nào, bộ chiêu mạnh nhất, nên cầm item gì, đội đã sẵn sàng cho boss kế tiếp chưa. Ảnh được đọc ngay trên điện thoại và không bao giờ được lưu hay gửi đi. Lần đọc ảnh đầu tiên tải bộ đọc chữ khoảng 40 MB.

Có thể tải thêm một AI nhỏ chạy trên máy (Options → Assistant, khoảng 0,7 GB, Built with Llama) để hỏi thêm câu tự do. Câu trả lời của AI (tiếng Anh) có ghi "Có thể sai"; lời khuyên chính luôn do ứng dụng tính.

## Cấu trúc

| Đường dẫn | Nội dung |
|---|---|
| `index.html`, `sw.js`, `manifest.webmanifest`, `fonts.css`, `fonts/`, `icons/` | Ứng dụng đã dựng, GitHub Pages phục vụ trực tiếp |
| `src/games.py` | Danh sách game được hỗ trợ |
| `src/page.html`, `src/style.css` | Giao diện và logic |
| `src/assistant/`, `src/items.py`, `assistant/ocr-glue.js` | Tab Ask: lời khuyên, đọc ảnh, AI tuỳ chọn |
| `src/sprites.js` | Bộ vẽ hình pixel minh họa |
| `src/build.py` | Dựng dữ liệu riêng cho từng game (`data/`), trang, manifest và service worker |
| `src/fetch_bosses.py` | Tải đội hình trùm của từng game về `src/bosses/` |
| `src/fetch_items.py` | Tải chỗ lấy item quan trọng của từng game từ Bulbapedia về `src/item_places.json` (chạy lại khi cần cập nhật: `python3 src/fetch_items.py`, rồi dựng lại) |
| `src/fetch_data.sh` | Tải bảng dữ liệu PokeAPI về `src/data/` (không commit) |
| `src/make_icons.js` | Vẽ lại biểu tượng ứng dụng (cần Playwright) |
| `tests/app.test.js`, `tests/widget.test.js`, `tests/assistant.test.js` | Bộ kiểm tra tự động |

## Dựng lại sau khi sửa

```bash
sh src/fetch_data.sh
```

```bash
python3 src/build.py
```

Sửa giao diện trong `src/page.html`, không sửa trực tiếp `index.html` vì file này được tạo lại mỗi lần dựng.

## Ghi chú

- Dữ liệu từ [PokeAPI](https://pokeapi.co), áp dụng luật của từng đời game.
- Đội hình trùm và danh sách White Forest lấy từ [Pokémon Database](https://pokemondb.net).
- Chỗ lấy item lấy từ [Bulbapedia](https://bulbapedia.bulbagarden.net) theo giấy phép [CC BY-NC-SA 2.5](https://creativecommons.org/licenses/by-nc-sa/2.5/); file `src/item_places.json` cũng theo giấy phép đó.
- Nơi bắt chưa gồm các đợt bầy đàn (swarm) và Dream World.
- Đọc ảnh dùng [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) qua [Guten OCR](https://github.com/gutenye/ocr); AI tuỳ chọn là Llama 3.2 1B qua [WebLLM](https://github.com/mlc-ai/web-llm).
- Hình Pokémon là sprite theo đời của game đang chọn (kèm bản shiny), tải trực tiếp từ kho [PokeAPI/sprites](https://github.com/PokeAPI/sprites) khi xem (© The Pokémon Company, không lưu trong repo này). Khi không tải được, ứng dụng hiện linh vật tự vẽ.
