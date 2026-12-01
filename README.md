# Pokédex

Sổ tay cho người chơi Pokémon (giao diện tiếng Anh), hỗ trợ 32 phiên bản từ Red/Blue tới Sword/Shield: tiến hóa, nơi bắt, chiêu thức, khắc hệ, đội hình trùm, quản lý đội và theo dõi Pokémon đã bắt, theo đúng luật của game bạn chọn.
Ứng dụng web cài được (PWA), chạy offline sau lần mở đầu tiên.

**Mở ứng dụng:** https://despahaha.github.io/pokedex/

Cài lên iPhone: mở link bằng Safari → Chia sẻ → "Thêm vào Màn hình chính".

## Cấu trúc

| Đường dẫn | Nội dung |
|---|---|
| `index.html`, `sw.js`, `manifest.webmanifest`, `fonts.css`, `fonts/`, `icons/` | Ứng dụng đã dựng, GitHub Pages phục vụ trực tiếp |
| `src/games.py` | Danh sách game được hỗ trợ |
| `src/page.html`, `src/style.css` | Giao diện và logic |
| `src/sprites.js` | Bộ vẽ hình pixel minh họa |
| `src/build.py` | Dựng dữ liệu riêng cho từng game (`data/`), trang, manifest và service worker |
| `src/fetch_bosses.py` | Tải đội hình trùm của từng game về `src/bosses/` |
| `src/fetch_data.sh` | Tải bảng dữ liệu PokeAPI về `src/data/` (không commit) |
| `src/make_icons.js` | Vẽ lại biểu tượng ứng dụng (cần Playwright) |
| `tests/app.test.js`, `tests/widget.test.js` | Bộ kiểm tra tự động |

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
- Nơi bắt chưa gồm các đợt bầy đàn (swarm) và Dream World.
- Hình Pokémon là sprite theo đời của game đang chọn (kèm bản shiny), tải trực tiếp từ kho [PokeAPI/sprites](https://github.com/PokeAPI/sprites) khi xem (© The Pokémon Company, không lưu trong repo này). Khi không tải được, ứng dụng hiện linh vật tự vẽ.
