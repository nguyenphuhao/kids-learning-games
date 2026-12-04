// Biểu tượng của từng nước (công trình, tượng, cảnh nổi tiếng), hiện sau khi bé chọn đúng cờ.
// Nước chưa có biểu tượng thì thẻ chỉ hiện lá cờ và tên nước.
//
// Ảnh: Pexels (giấy phép Pexels, dùng miễn phí: https://www.pexels.com/license/), cắt vuông 480 px,
// lưu ở public/assets/symbols/<mã nước>.jpg. `source` là trang gốc của từng ảnh.
// Thêm biểu tượng mới: tải ảnh, xem lại đúng là công trình đó, rồi thêm một dòng ở đây.

import type { Lang } from '../../i18n/strings'

export type CountrySymbol = { name: Record<Lang, string>; image: string; source: string }

const sym = (code: string, vi: string, en: string, source: string): [string, CountrySymbol[]] => [
  code,
  [{ name: { vi, en }, image: `/assets/symbols/${code}.jpg`, source }],
]

const PX = 'https://www.pexels.com/photo/'

export const SYMBOLS: Record<string, CountrySymbol[]> = Object.fromEntries([
  sym('VN', 'Vịnh Hạ Long', 'Ha Long Bay', `${PX}7276634/`),
  sym('US', 'Tượng Nữ thần Tự do', 'Statue of Liberty', `${PX}356844/`),
  sym('JP', 'Núi Phú Sĩ', 'Mount Fuji', `${PX}248195/`),
  sym('KR', 'Cung Gyeongbok', 'Gyeongbokgung Palace', `${PX}gyeongbokgung-palace-pavilion-in-seoul-south-korea-30711603/`),
  sym('FR', 'Tháp Eiffel', 'Eiffel Tower', `${PX}1461974/`),
  sym('BR', 'Tượng Chúa Cứu Thế', 'Christ the Redeemer', `${PX}christ-the-redeemer-in-brazil-8571271/`),
  sym('CA', 'Tháp CN', 'CN Tower', `${PX}cn-tower-443416/`),
  sym('GB', 'Tháp Big Ben', 'Big Ben', `${PX}london-big-ben-at-3-30-796312/`),
  sym('DE', 'Cổng Brandenburg', 'Brandenburg Gate', `${PX}brandenburg-gate-in-berlin-during-daytime-29067925/`),
  sym('IN', 'Lăng Taj Mahal', 'Taj Mahal', `${PX}taj-mahal-12412157/`),
  sym('TH', 'Chùa Wat Arun', 'Wat Arun', `${PX}wat-arun-temple-in-bangkok-thailand-11392617/`),
  sym('CH', 'Núi Matterhorn', 'Matterhorn', `${PX}view-of-the-matterhorn-in-swiss-alps-18861249/`),
  sym('SE', 'Tòa thị chính Stockholm', 'Stockholm City Hall', `${PX}stockholm-city-hall-by-river-16246702/`),
  sym('GR', 'Đền Parthenon', 'Parthenon', `${PX}acropolis-of-athens-20139253/`),
  sym('MX', 'Kim tự tháp Chichén Itzá', 'Chichén Itzá pyramid', `${PX}temple-of-kukulcan-step-pyramid-in-maya-city-of-chichen-itza-16987138/`),
  sym('AR', 'Đài tưởng niệm Obelisco', 'Obelisco of Buenos Aires', `${PX}obelisk-in-buenos-aires-15942554/`),
  sym('EG', 'Kim tự tháp Giza', 'Pyramids of Giza', `${PX}piramides-de-egipto-28013732/`),
  sym('ZA', 'Núi Bàn', 'Table Mountain', `${PX}scenic-view-of-table-mountain-in-cape-town-32275918/`),
  sym('SG', 'Tượng Sư tử biển Merlion', 'Merlion', `${PX}30570494/`),
  sym('CN', 'Vạn Lý Trường Thành', 'Great Wall of China', `${PX}3892425/`),
])

export const symbolsOf = (code: string): CountrySymbol[] => SYMBOLS[code] ?? []
