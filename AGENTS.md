# AGENTS.md

Quy định cho agent (Claude Code, Codex…) khi làm việc trong repo này.

## Giao diện màn chơi: toàn màn hình, nút kiểu kính mờ (liquid glass)

Chưa áp dụng hết: hiện mới có trò Quả địa cầu tìm cờ (`src/games/globe/`) làm theo kiểu này. Các trò khác sẽ chuyển dần sau; khi làm trò mới hoặc sửa giao diện một trò, theo quy định dưới đây.

- Vùng chơi phủ cả màn hình (không có khung bo góc, không chừa lề quanh vùng chơi).
- Mọi nút và thẻ nằm trong khung toàn màn hình đó, nổi lên trên vùng chơi: nút ←, chia sẻ, nhạc của `PlayScreen`; câu hỏi, mức chơi (`GameTop`); thanh sao; các thẻ phụ của trò (ví dụ thẻ 3 lá cờ, thẻ xem cờ của trò Quả địa cầu).
- Nút và thẻ dùng kiểu kính mờ: nền trong suốt nhẹ có lớp tối bên dưới để chữ trắng đọc được trên mọi nền, `backdrop-filter: blur() saturate()`, viền sáng mảnh, vệt sáng phía trên (inset shadow), chữ trắng có bóng nhẹ.
- Chỗ trống giữa các nút không chặn ngón tay: khung chứa nút để `pointer-events: none`, chỉ nút và thẻ bấm được mới `pointer-events: auto`.
- Chừa vùng an toàn của máy (`env(safe-area-inset-*)`) cho các nút sát mép.
- Mẫu tham khảo: phần "Toàn màn hình + kính mờ" trong `src/games/globe/globe.css`. Khi áp dụng cho nhiều trò, nên chuyển các lớp kính mờ dùng chung sang `src/games/shared/` thay vì chép lại từng trò.
