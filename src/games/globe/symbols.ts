// Biểu tượng của từng nước (công trình, tượng, hình ảnh nổi tiếng), hiện sau khi bé chọn đúng cờ.
// Ví dụ: Mỹ: Nữ thần Tự do; Singapore: tượng Sư tử biển Merlion; Trung Quốc: Vạn Lý Trường Thành.
//
// CHƯA CÓ NỘI DUNG: danh sách biểu tượng và hình ảnh đang chờ chọn nguồn hình. Nước chưa có biểu
// tượng thì thẻ chỉ hiện lá cờ và tên nước.
// Mỗi biểu tượng cần: tên VI/EN, đường dẫn hình trong public/, và link nguồn kiểm chứng.

import type { Lang } from '../../i18n/strings'

export type CountrySymbol = { name: Record<Lang, string>; image: string; source: string }

export const SYMBOLS: Record<string, CountrySymbol[]> = {}

export const symbolsOf = (code: string): CountrySymbol[] => SYMBOLS[code] ?? []
