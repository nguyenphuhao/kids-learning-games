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

## Cảnh 3D: engine, mô hình và ảnh chất liệu

Đừng ghép nhân vật, xe, nhà từ hình khối (hộp, trụ, cầu) khi cần trông đẹp: kết quả trông như hình ghép. Dùng mô hình 3D và ảnh chất liệu miễn phí (CC0) dưới đây.

### Ba màn demo so sánh engine

Không có trong danh sách trò, chỉ tải khi mở link (cả trên bản build):

- `/#demo-r3f`: React Three Fiber, hành tinh nhỏ và nhân vật ghép hình khối (`src/demos/r3f/`). Nhẹ nhất (khoảng 59 kB gzip, chưa tính three.js).
- `/#demo-babylon`: Babylon.js và vật lý Havok, khu vườn ném bóng đổ tháp gỗ (`src/demos/babylon/`). Khoảng 343 kB gzip code, 669 kB gzip wasm Havok, cộng 2,6 MB ảnh.
- `/#demo-playcanvas`: PlayCanvas (chỉ engine), thị trấn Kenney lái xe đụng thùng (`src/demos/playcanvas/`). Khoảng 538 kB gzip code, cộng khoảng 2,1 MB mô hình và dùng chung ảnh trời, cỏ của demo Babylon.

### Nguồn tài nguyên

- **Poly Haven** (https://polyhaven.com, CC0): ảnh trời HDR, ảnh chất liệu (cỏ, gỗ, đường…), một số mô hình đồ vật (thùng, rào, đèn đường; không có xe chạy được, không có nhà).
  - Danh sách và link tải qua API: `https://api.polyhaven.com/assets?t=textures|hdris|models&c=<nhóm>` và `https://api.polyhaven.com/files/<id>`.
  - Ảnh chất liệu lấy bản 1k, gồm `Diffuse`, `nor_gl` (pháp tuyến), `arm` (che sáng, độ nhám, kim loại). Nên thu nhỏ và nén lại bằng Python PIL trước khi đưa vào `public/`.
  - Mô hình bản 1k vẫn nặng (vài MB đến hàng chục MB), cân nhắc trước khi dùng.
- **Kenney** (https://kenney.nl, CC0): mô hình phong cách hoạt hình bóng bẩy, nhẹ: Car Kit, City Kit (Roads, Suburban), Nature Kit…
  - Tải từ phiên cloud: gửi kèm User-Agent trình duyệt. `GET https://kenney.nl/download-link/<hex của "assets/<tên-bộ>">` trả JSON có `url` tới file zip (đây là luồng "Continue without donating" của trang).
  - File `.glb` đọc ảnh `Textures/colormap.png` theo đường dẫn tương đối, nên phải chép cả thư mục `Textures/`.
  - City Kit: 1 ô = 1 đơn vị, phóng lên khoảng 5 lần cho vừa xe. Car Kit đúng tỉ lệ thật (xe dài khoảng 2,5 m), đầu xe hướng +z, bánh xe là các nút `wheel-front-left`…
- **Poly Pizza**: bị Cloudflare chặn từ phiên cloud. Không tìm cách vượt chặn; nếu cần mô hình ở đây thì nhờ người dùng tự tải về rồi gửi lên.
- Mỗi thư mục tài nguyên có `LICENSE.txt` ghi nguồn từng file. Làm tương tự khi thêm tài nguyên mới.

### Lưu ý khi viết code

- Babylon.js: import từng file (`@babylonjs/core/...`) cho nhẹ, nhưng phải import thêm các file có side effect, nếu không sẽ lỗi lúc chạy: `Physics/joinedPhysicsEngineComponent`, `Culling/ray`, `Materials/standardMaterial`, `Lights/Shadows/shadowGeneratorSceneComponent`. File wasm Havok lấy bằng `import url from '@babylonjs/havok/lib/esm/HavokPhysics.wasm?url'`.
- PlayCanvas: ammo.js (vật lý của PlayCanvas) không có bản dùng được trên npm, nên demo tự viết vật lý đơn giản. Ánh sáng trời: `EnvLighting.generateSkyboxCubemap` và `EnvLighting.generateAtlas` từ ảnh `.hdr`.
- Môi trường cloud đặt `NODE_ENV=production`, nên `npm install` bỏ qua devDependencies (mất `vite`, `@types/node`…). Dùng `npm install --include=dev`.
- Kiểm tra cảnh 3D bằng Playwright với Chromium chạy WebGL phần mềm: `chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })`. Cách này chậm, không đo được độ mượt thật.
