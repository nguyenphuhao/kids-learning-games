# AGENTS.md

Quy định cho agent (Claude Code, Codex…) khi làm việc trong repo này.

## Giao diện màn chơi: toàn màn hình, nút kiểu kính mờ (liquid glass)

Mọi trò đã làm theo kiểu này. Các trò dùng `.g-game` / `.flag-drive` bật `immersive: true` trong `src/games/registry.tsx` và dùng phần chung; các trò three.js (Quả địa cầu, Thời tiết vui, Lắp gạch 3D…) tự làm theo kiểu riêng. Khi làm trò mới hoặc sửa giao diện một trò, theo quy định dưới đây.

- Vùng chơi phủ cả màn hình (không có khung bo góc, không chừa lề quanh vùng chơi).
- Mọi nút và thẻ nằm trong khung toàn màn hình đó, nổi lên trên vùng chơi: nút ←, chia sẻ, nhạc của `PlayScreen`; câu hỏi, mức chơi (`GameTop`); thanh sao; các thẻ phụ của trò (ví dụ thẻ 3 lá cờ, thẻ xem cờ của trò Quả địa cầu).
- Nút và thẻ dùng kiểu kính mờ: nền trong suốt nhẹ có lớp tối bên dưới để chữ trắng đọc được trên mọi nền, `backdrop-filter: blur() saturate()`, viền sáng mảnh, vệt sáng phía trên (inset shadow), chữ trắng có bóng nhẹ.
- Chỗ trống giữa các nút không chặn ngón tay: khung chứa nút để `pointer-events: none`, chỉ nút và thẻ bấm được mới `pointer-events: auto`.
- Chừa vùng an toàn của máy (`env(safe-area-inset-*)`) cho các nút sát mép.
- Phần dùng chung nằm ở `src/games/shared/glass.css` (biến kính mờ, lớp `.glass`, khung toàn màn hình, câu hỏi, mức chơi, sao, nút trả lời của `.g-game`). Trò mới dùng lại các lớp này thay vì chép lại.
