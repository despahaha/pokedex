# Mẫu "Đội hình chi tiết" (chỉ là bản vẽ, chưa phải code thật)

Mở bằng trình duyệt: `team-a.html`, `team-b.html`, `team-b-sheet.html`. Nút "Giao diện" trên thanh trên đổi dark/navy/light (hoặc thêm `?look=light` vào đường dẫn). Ảnh chụp: `*-dark.png`, `*-light.png` (390×844). Ảnh Pokémon tải từ mạng; phông Be Vietnam Pro đọc từ thư mục repo (nếu mở ở máy khác sẽ dùng phông hệ thống).

## Mẫu A "gọn"
Mỗi Pokémon là một thẻ: ảnh, tên, hệ, lưới 2×2 chiêu (màu theo hệ, kèm VL/ĐB và sức mạnh), một dòng mờ "ability · tính cách · item", nút Sửa.
- Ưu: nhìn một lần thấy cả đội; không cần bấm gì để biết chiêu; người chơi mới hiểu ngay.
- Nhược: trang rất dài (6 thẻ ≈ 3 màn hình iPhone), phải cuộn mới tới phần Độ phủ chiêu; dòng ability · nature · item nhỏ, dễ chật khi tên dài; màn hình đầy màu.

## Mẫu B "chạm để mở"
Danh sách giữ như hiện tại, thêm 4 chấm "đã chọn mấy chiêu". Chạm vào một con thì mở bảng trượt từ dưới lên: Chiêu (4 ô, ô trống ghi "Thêm chiêu"), Ability (chip), Tính cách (chọn "tăng" một chỉ số, "giảm" một chỉ số, tên nature hiện ra tự động), Item cầm.
- Ưu: trang Đội vẫn ngắn, quen mắt, Độ phủ chiêu nằm ngay dưới; chỉnh một con tập trung, dễ bấm bằng ngón cái; ít thông tin thừa với người chỉ muốn xem đội.
- Nhược: phải bấm mới thấy chiêu; thêm một bước học ("chạm vào để chỉnh"); cần làm bảng trượt + bộ chọn chiêu/item (nhiều việc hơn).

## Đề xuất: Mẫu B
Giữ trang Đội đơn giản như bây giờ, chi tiết chỉ hiện khi cần. Có thể lấy một ý của A: dưới tên mỗi con hiện chữ nhỏ tên 4 chiêu thay vì chỉ chấm, nếu muốn nhìn nhanh không cần mở.

## Dữ liệu đã có và phần mới
Đã có trong app (data/<game>.json): bộ chiêu của game (tên, hệ, loại VL/ĐB/trạng thái, sức mạnh, chính xác, PP), danh sách TM và chiêu học theo level của từng Pokémon (learnset theo game), ability của từng loài (kể cả ẩn), danh sách item (items-<game>.json), bảng hệ khắc nhau để tính độ phủ.
Cần làm mới: bảng 25 nature (+/− chỉ số, 5 nature trung tính; nhỏ, nhúng thẳng vào code); lưu chi tiết từng con (chiêu, ability, nature, item) theo game; ô chọn chiêu chỉ liệt kê chiêu con đó học được; phần tính độ phủ từ chiêu (hiện tại chỉ tính theo hệ Pokémon) và danh sách hệ chưa ai đánh mạnh. Lưu ý chiêu học qua trứng/Move Tutor hiện chưa có dữ liệu.

## Mã sao lưu
Mã hiện là `PDX1.` + base64 của `{g, t, c, s}`. Thêm trường tuỳ chọn, ví dụ `d: { "<id>": [ability, nature, item, [m1..m4]] }` (id số, chiêu/item lưu theo chỉ số trong bảng của game, nature 0–24); mã cũ không có `d` vẫn đọc được, nên không hỏng bản sao lưu cũ. Mã chia sẻ đội nên có `d` (đội đầy đủ ≈ 6×~20 byte), nhưng cần kiểm tra chỉ số hợp lệ như `readCode` đang làm.
