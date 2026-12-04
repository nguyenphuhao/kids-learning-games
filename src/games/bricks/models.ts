// Mô hình mẫu để bé lắp theo (tự thiết kế từ các loại gạch trong bricks.ts).
// Mỗi mô hình là danh sách gạch theo thứ tự lắp (từ dưới lên); chỉ ghi ô (x, z), hướng xoay, loại, màu —
// tầng y tự tính bằng cách thả lần lượt từng viên xuống (gạch rơi tới mặt cao nhất bên dưới, như khi bé lắp).
// Viên nào không nằm trên bàn nền thì ô giữa chân gạch (ô bé chạm, xem placeAt) phải có gạch đỡ ngay bên dưới,
// để ở chế độ Nhìn ảnh bé lắp được bằng cách chạm lên mặt gạch (không phải chạm vào khoảng không).
//
// Ba cách lắp theo mẫu (xem BrickGame.tsx):
//   Từng bước: mỗi lần hiện một viên gạch nhấp nháy ở đúng chỗ, khay tự chọn đúng loại gạch và màu.
//   Mẫu mờ:    cả mô hình hiện mờ trên bàn nền; bé tự chọn gạch, màu và lắp vào các chỗ mờ.
//   Nhìn ảnh:  chỉ có ảnh mô hình ở góc màn hình; bé tự xây giống (đặt ở đâu trên bàn cũng được).

import { brickType, footprint, heightMap, sameBrick, type Brick } from './bricks'

export type GuideMode = 'steps' | 'ghost' | 'picture'
export type ModelId =
  | 'duck' | 'house' | 'tree' | 'car' | 'rocket' | 'tower'
  | 'castle' | 'train' | 'plane' | 'ship' | 'dino' | 'house2'
  | 'gate' | 'heli' | 'tank'
  | 'jet' | 'fighter' | 'seaplane'

type Piece = [type: string, x: number, z: number, rot: number, color: string]
/** Dễ: 6–17 viên; Khó: 30–60 viên. */
export type Model = { id: ModelId; level: 'easy' | 'hard'; pieces: Piece[] }

const RED = '#e3000b'
const ORANGE = '#ff7f00'
const YELLOW = '#ffd500'
const LIME = '#a5ca18'
const GREEN = '#00852b'
const SKY = '#62b6e6'
const BLUE = '#0055bf'
const BROWN = '#7c4a2d'
const WHITE = '#ffffff'
const GRAY = '#9ba19d'
const BLACK = '#1b1b1b'
const PURPLE = '#8a4fbf'
const PINK = '#f28cbd'

export const MODELS: Model[] = [
  {
    id: 'duck',
    level: 'easy',
    pieces: [
      ['2x4', 0, 0, 0, YELLOW],
      ['1x2', 4, 0, 1, ORANGE],
      ['2x4', 0, 0, 0, YELLOW],
      ['1x2', 4, 0, 1, ORANGE],
      ['1x2', 0, 0, 1, YELLOW],
      ['2x2', 2, 0, 0, YELLOW],
      ['1x2', 4, 0, 1, ORANGE],
      ['round1x1', 3, 0, 0, BLACK],
      ['round1x1', 3, 1, 0, BLACK],
    ],
  },
  {
    id: 'house',
    level: 'easy',
    pieces: [
      ['2x2', 1, 1, 0, WHITE],
      ['1x4', 0, 0, 0, RED],
      ['1x4', 0, 3, 0, RED],
      ['1x2', 0, 1, 1, RED],
      ['1x2', 3, 1, 1, RED],
      ['2x2', 1, 1, 0, WHITE],
      ['1x4', 0, 0, 0, WHITE],
      ['1x1', 0, 3, 0, WHITE],
      ['1x1', 1, 3, 0, SKY],
      ['1x1', 2, 3, 0, SKY],
      ['1x1', 3, 3, 0, WHITE],
      ['1x2', 0, 1, 1, WHITE],
      ['1x2', 3, 1, 1, WHITE],
      ['slope2x2', 0, 0, 2, BLUE],
      ['slope2x2', 2, 0, 2, BLUE],
      ['slope2x2', 0, 2, 0, BLUE],
      ['slope2x2', 2, 2, 0, BLUE],
    ],
  },
  {
    id: 'tree',
    level: 'easy',
    pieces: [
      ['round1x1', 2, 2, 0, BROWN],
      ['round1x1', 2, 2, 0, BROWN],
      ['2x4', 1, 2, 0, GREEN],
      ['2x4', 2, 1, 1, GREEN],
      ['2x2', 2, 2, 0, LIME],
      ['round1x1', 2, 2, 0, RED],
    ],
  },
  {
    id: 'car',
    level: 'easy',
    pieces: [
      ['round1x1', 0, 0, 0, BLACK],
      ['round1x1', 3, 0, 0, BLACK],
      ['round1x1', 0, 1, 0, BLACK],
      ['round1x1', 3, 1, 0, BLACK],
      ['2x2', 1, 0, 0, GRAY],
      ['2x4', 0, 0, 0, RED],
      ['2x2', 1, 0, 0, SKY],
      ['1x1', 3, 0, 0, YELLOW],
      ['1x1', 3, 1, 0, YELLOW],
      ['plate2x2', 1, 0, 0, RED],
    ],
  },
  {
    id: 'rocket',
    level: 'easy',
    pieces: [
      ['2x4', 0, 1, 0, RED],
      ['2x2', 1, 1, 0, WHITE],
      ['2x2', 1, 1, 0, WHITE],
      ['2x2', 1, 1, 0, BLUE],
      ['2x2', 1, 1, 0, WHITE],
      ['plate2x2', 1, 1, 0, RED],
      ['round1x1', 1, 1, 0, RED],
    ],
  },
  {
    id: 'tower',
    level: 'easy',
    pieces: [
      ['2x4', 0, 0, 0, GRAY],
      ['2x4', 0, 2, 0, GRAY],
      ['2x4', 0, 0, 1, GRAY],
      ['2x4', 2, 0, 1, GRAY],
      ['2x4', 0, 0, 0, GRAY],
      ['2x4', 0, 2, 0, GRAY],
      ['1x1', 0, 0, 0, RED],
      ['1x1', 3, 0, 0, RED],
      ['1x1', 0, 3, 0, RED],
      ['1x1', 3, 3, 0, RED],
    ],
  },
  // ---------- Khó ----------
  {
    // Lâu đài: 4 tháp góc 2×2 cao 4 tầng, tường 1 núm dày cao 3 tầng, cửa gỗ, răng cưa trên tường, mái tháp đỏ, cờ vàng.
    id: 'castle',
    level: 'hard',
    pieces: [
      ...[GRAY, GRAY, GRAY].flatMap((c, i): Piece[] => [
        ['2x2', 0, 0, 0, c],
        ['2x2', 6, 0, 0, c],
        ['2x2', 0, 6, 0, c],
        ['2x2', 6, 6, 0, c],
        ['1x4', 2, 0, 0, c],
        i < 2 ? ['1x4', 2, 7, 0, BROWN] : ['1x4', 2, 7, 0, c],
        ['1x4', 0, 2, 1, c],
        ['1x4', 7, 2, 1, c],
      ]),
      ['2x2', 0, 0, 0, GRAY],
      ['2x2', 6, 0, 0, GRAY],
      ['2x2', 0, 6, 0, GRAY],
      ['2x2', 6, 6, 0, GRAY],
      ['1x1', 2, 0, 0, GRAY],
      ['1x1', 5, 0, 0, GRAY],
      ['1x1', 2, 7, 0, GRAY],
      ['1x1', 5, 7, 0, GRAY],
      ['1x1', 0, 2, 0, GRAY],
      ['1x1', 0, 5, 0, GRAY],
      ['1x1', 7, 2, 0, GRAY],
      ['1x1', 7, 5, 0, GRAY],
      ['slope2x2', 0, 0, 2, RED],
      ['slope2x2', 6, 0, 2, RED],
      ['slope2x2', 0, 6, 0, RED],
      ['slope2x2', 6, 6, 0, RED],
      ['round1x1', 0, 7, 0, YELLOW],
      ['round1x1', 7, 7, 0, YELLOW],
    ],
  },
  {
    // Tàu hoả: đường ray, đầu máy đỏ có buồng lái và ống khói, toa khách vàng, toa chở gỗ.
    id: 'train',
    level: 'hard',
    pieces: [
      ['plate2x4', 0, 0, 0, BROWN],
      ['plate2x4', 4, 0, 0, BROWN],
      ['plate2x4', 8, 0, 0, BROWN],
      ['plate2x2', 12, 0, 0, BROWN],
      ...[0, 5, 10].flatMap((x): Piece[] => [
        ['round1x1', x, 0, 0, BLACK],
        ['round1x1', x + 3, 0, 0, BLACK],
        ['round1x1', x, 1, 0, BLACK],
        ['round1x1', x + 3, 1, 0, BLACK],
        ['2x2', x + 1, 0, 0, GRAY],
      ]),
      ['2x4', 0, 0, 0, RED],
      ['2x2', 0, 0, 0, RED],
      ['2x2', 2, 0, 0, BLACK],
      ['2x2', 0, 0, 0, SKY],
      ['round1x1', 3, 0, 0, GRAY],
      ['round1x1', 3, 1, 0, YELLOW],
      ['round1x1', 3, 0, 0, BLACK],
      ['plate2x2', 0, 0, 0, RED],
      ['2x4', 5, 0, 0, YELLOW],
      ['2x2', 5, 0, 0, SKY],
      ['2x2', 7, 0, 0, SKY],
      ['plate2x4', 5, 0, 0, BLUE],
      ['2x4', 10, 0, 0, GREEN],
      ['round1x1', 10, 0, 0, BROWN],
      ['round1x1', 11, 1, 0, BROWN],
      ['round1x1', 12, 0, 0, BROWN],
      ['round1x1', 13, 1, 0, BROWN],
    ],
  },
  {
    // Máy bay hai tầng cánh: thân trắng, cánh xanh có cột chống, buồng lái kính, mũi đỏ, đuôi đỏ.
    id: 'plane',
    level: 'hard',
    pieces: [
      ['2x4', 0, 4, 0, WHITE],
      ['2x4', 4, 4, 0, WHITE],
      ['2x4', 8, 4, 0, WHITE],
      ['round1x1', 5, 1, 0, BLACK],
      ['round1x1', 5, 7, 0, BLACK],
      ['2x4', 0, 4, 0, WHITE],
      ['1x2', 4, 4, 1, WHITE],
      ['2x2', 5, 4, 0, BLUE],
      ['2x4', 7, 4, 0, WHITE],
      ['1x2', 11, 4, 1, RED],
      ['2x4', 5, 0, 1, BLUE],
      ['2x4', 5, 6, 1, BLUE],
      ['1x4', 0, 3, 1, RED],
      ['1x2', 1, 4, 1, WHITE],
      ['2x4', 2, 4, 0, WHITE],
      ['2x2', 6, 4, 0, WHITE],
      ['slope2x2', 8, 4, 3, SKY],
      ['slope2x2', 10, 4, 3, RED],
      ['round1x1', 5, 1, 0, GRAY],
      ['round1x1', 5, 7, 0, GRAY],
      ['2x4', 5, 0, 1, BLUE],
      ['2x2', 5, 4, 0, BLUE],
      ['2x4', 5, 6, 1, BLUE],
      ['1x1', 0, 4, 0, RED],
      ['1x1', 0, 5, 0, RED],
      ['1x1', 0, 4, 0, RED],
      ['round1x1', 5, 0, 0, RED],
      ['round1x1', 5, 9, 0, GREEN],
      ['round1x1', 6, 2, 0, YELLOW],
      ['round1x1', 6, 7, 0, YELLOW],
    ],
  },
  {
    // Tàu thuỷ trên mặt nước: thân đỏ trắng, mũi nhọn, cabin vàng có cửa kính, hai ống khói, phao cứu sinh.
    id: 'ship',
    level: 'hard',
    pieces: [
      ...[0, 2, 4].flatMap((z): Piece[] => [
        ['plate2x4', 0, z, 0, SKY],
        ['plate2x4', 4, z, 0, SKY],
        ['plate2x4', 8, z, 0, SKY],
      ]),
      ['2x4', 1, 1, 0, RED],
      ['2x4', 5, 1, 0, RED],
      ['2x2', 9, 1, 0, RED],
      ['2x4', 1, 3, 0, RED],
      ['2x4', 5, 3, 0, RED],
      ['2x2', 9, 3, 0, RED],
      ['2x4', 1, 1, 0, WHITE],
      ['2x4', 5, 1, 0, WHITE],
      ['2x4', 1, 3, 0, WHITE],
      ['2x4', 5, 3, 0, WHITE],
      ['slope2x2', 9, 1, 3, WHITE],
      ['slope2x2', 9, 3, 3, WHITE],
      ['2x4', 2, 2, 0, YELLOW],
      ['2x2', 6, 2, 0, YELLOW],
      ['2x4', 2, 2, 0, SKY],
      ['2x2', 6, 2, 0, SKY],
      ['plate2x4', 2, 2, 0, BLUE],
      ['plate2x2', 6, 2, 0, BLUE],
      ['round1x1', 3, 2, 0, RED],
      ['round1x1', 5, 3, 0, RED],
      ['round1x1', 3, 2, 0, BLACK],
      ['round1x1', 5, 3, 0, BLACK],
      ['round1x1', 1, 1, 0, ORANGE],
      ['round1x1', 1, 4, 0, ORANGE],
      ['round1x1', 8, 1, 0, ORANGE],
      ['round1x1', 8, 4, 0, ORANGE],
    ],
  },
  {
    // Khủng long cổ dài: bốn chân, thân xanh lá, đuôi chạm đất, cổ cao dần, đầu có mắt, gai lưng cam.
    id: 'dino',
    level: 'hard',
    pieces: [
      ['2x2', 4, 0, 0, GREEN],
      ['2x2', 4, 2, 0, GREEN],
      ['2x2', 8, 0, 0, GREEN],
      ['2x2', 8, 2, 0, GREEN],
      ['2x4', 0, 1, 0, GREEN],
      ['2x2', 4, 0, 0, GREEN],
      ['2x2', 4, 2, 0, GREEN],
      ['2x2', 8, 0, 0, GREEN],
      ['2x2', 8, 2, 0, GREEN],
      ['2x3', 1, 1, 0, GREEN],
      ['2x4', 3, 0, 0, GREEN],
      ['2x4', 7, 0, 0, GREEN],
      ['2x4', 3, 2, 0, GREEN],
      ['2x4', 7, 2, 0, GREEN],
      ['round1x1', 1, 1, 0, ORANGE],
      ['round1x1', 2, 2, 0, ORANGE],
      ['2x4', 3, 0, 0, LIME],
      ['2x4', 3, 2, 0, LIME],
      ['2x2', 7, 0, 0, LIME],
      ['2x2', 7, 2, 0, LIME],
      ['2x4', 9, 1, 0, GREEN],
      ['slope2x2', 3, 1, 1, ORANGE],
      ['slope2x2', 5, 1, 1, ORANGE],
      ['slope2x2', 7, 1, 1, ORANGE],
      ['2x2', 11, 1, 0, GREEN],
      ['2x2', 12, 1, 0, GREEN],
      ['2x3', 12, 1, 0, GREEN],
      ['round1x1', 14, 1, 0, BLACK],
      ['round1x1', 14, 2, 0, BLACK],
      ['plate2x2', 12, 1, 0, LIME],
    ],
  },
  {
    // Nhà hai tầng: tầng dưới trắng có cửa gỗ và cửa sổ, viền đỏ, tầng trên vàng có hai cửa sổ, mái xanh,
    // lối đi lát đá, bụi cây và hoa. Mặt trước dày 2 núm (hàng trong màu tường) để mái phía trước có chỗ đỡ.
    id: 'house2',
    level: 'hard',
    pieces: [
      ['plate2x2', 4, 4, 0, GRAY],
      ['round1x1', 0, 5, 0, GREEN],
      ['round1x1', 7, 5, 0, GREEN],
      ['round1x1', 1, 4, 0, PINK],
      ['round1x1', 6, 4, 0, PURPLE],
      ...(
        [
          [WHITE, [['1x4', 0, WHITE], ['1x2', 4, BROWN], ['1x2', 6, WHITE]]],
          [WHITE, [['1x1', 0, WHITE], ['1x2', 1, SKY], ['1x1', 3, WHITE], ['1x2', 4, BROWN], ['1x2', 6, WHITE]]],
          [RED, [['1x4', 0, RED], ['1x4', 4, RED]]],
          [YELLOW, [['1x2', 0, YELLOW], ['1x2', 2, SKY], ['1x2', 4, SKY], ['1x2', 6, YELLOW]]],
          [YELLOW, [['1x4', 0, YELLOW], ['1x4', 4, YELLOW]]],
        ] as [string, [string, number, string][]][]
      ).flatMap(([c, face]): Piece[] => [
        ['1x4', 0, 0, 0, c],
        ['1x4', 4, 0, 0, c],
        ['1x1', 0, 1, 0, c],
        ['1x1', 7, 1, 0, c],
        ['1x4', 0, 2, 0, c],
        ['1x4', 4, 2, 0, c],
        ...face.map(([type, x, color]): Piece => [type, x, 3, 0, color]),
      ]),
      ['slope2x2', 0, 0, 2, BLUE],
      ['slope2x2', 2, 0, 2, BLUE],
      ['slope2x2', 4, 0, 2, BLUE],
      ['slope2x2', 6, 0, 2, BLUE],
      ['slope2x2', 0, 2, 0, BLUE],
      ['slope2x2', 2, 2, 0, BLUE],
      ['slope2x2', 4, 2, 0, BLUE],
      ['slope2x2', 6, 2, 0, BLUE],
    ],
  },
  {
    // Cổng thành: hai tháp vuông, cổng vòm lớn ở giữa, cửa sổ, vòm nhỏ trang trí, mái nhọn, chóp nón trên tháp,
    // hàng rào và lối đi lát đá trước cổng.
    id: 'gate',
    level: 'hard',
    pieces: [
      ['2x2', 0, 0, 0, GRAY],
      ['2x2', 8, 0, 0, GRAY],
      ['arch1x6', 2, 0, 0, WHITE],
      ['arch1x6', 2, 1, 0, WHITE],
      ['2x2', 0, 0, 0, GRAY],
      ['2x2', 8, 0, 0, GRAY],
      ['tile2x2', 4, 2, 0, GRAY],
      ['tile2x2', 4, 4, 0, GRAY],
      ['fence1x4', 0, 3, 0, BROWN],
      ['fence1x4', 6, 3, 0, BROWN],
      ['2x4', 0, 0, 0, WHITE],
      ['2x2', 4, 0, 0, WHITE],
      ['2x4', 6, 0, 0, WHITE],
      ['1x4', 0, 0, 0, WHITE],
      ['1x2', 4, 0, 0, WHITE],
      ['1x4', 6, 0, 0, WHITE],
      ['1x1', 0, 1, 0, WHITE],
      ['window1x2', 1, 1, 0, BLUE],
      ['1x4', 3, 1, 0, WHITE],
      ['window1x2', 7, 1, 0, BLUE],
      ['1x1', 9, 1, 0, WHITE],
      ['1x4', 0, 0, 0, WHITE],
      ['1x2', 4, 0, 0, WHITE],
      ['1x4', 6, 0, 0, WHITE],
      ['1x2', 0, 1, 0, WHITE],
      ['1x1', 2, 1, 0, WHITE],
      ['arch1x4', 3, 1, 0, WHITE],
      ['1x1', 7, 1, 0, WHITE],
      ['1x2', 8, 1, 0, WHITE],
      ['2x2', 0, 0, 0, GRAY],
      ['2x2', 8, 0, 0, GRAY],
      ['peak2x2', 2, 0, 0, RED],
      ['peak2x2', 4, 0, 0, RED],
      ['peak2x2', 6, 0, 0, RED],
      ['slopeInv2x2', 0, 0, 0, GRAY],
      ['slopeInv2x2', 8, 0, 0, GRAY],
      ['round2x2', 0, 0, 0, RED],
      ['round2x2', 8, 0, 0, RED],
      ['cone1x1', 0, 0, 0, RED],
      ['cone1x1', 1, 1, 0, RED],
      ['cone1x1', 8, 0, 0, RED],
      ['cone1x1', 9, 1, 0, RED],
    ],
  },
  {
    // Trực thăng trên bãi đáp: càng đáp, thân đỏ, kính buồng lái, cửa sổ, đuôi dài, cánh quạt lớn trên nóc.
    id: 'heli',
    level: 'hard',
    pieces: [
      ['plate2x4', 0, 1, 0, GRAY],
      ['plate2x4', 4, 1, 0, GRAY],
      ['plate2x4', 0, 3, 0, GRAY],
      ['plate2x4', 4, 3, 0, GRAY],
      ['plate2x4', 0, 5, 0, GRAY],
      ['plate2x4', 4, 5, 0, GRAY],
      ['tile2x2', 6, 1, 0, YELLOW],
      ['tile2x2', 6, 5, 0, YELLOW],
      ['bar1x4', 0, 3, 0, BLACK],
      ['bar1x4', 4, 3, 0, BLACK],
      ['bar1x4', 0, 4, 0, BLACK],
      ['bar1x4', 4, 4, 0, BLACK],
      ['2x4', 0, 3, 0, RED],
      ['2x4', 4, 3, 0, RED],
      ['slope2x2', 0, 3, 1, SKY],
      ['window1x2', 2, 3, 0, RED],
      ['window1x2', 2, 4, 0, RED],
      ['2x2', 4, 3, 0, RED],
      ['2x2', 6, 3, 0, RED],
      ['plate2x4', 2, 3, 0, RED],
      ['1x4', 6, 3, 0, RED],
      ['1x4', 8, 3, 0, WHITE],
      ['1x2', 10, 3, 1, RED],
      ['round1x1', 3, 3, 0, GRAY],
      ['rotor', 1, 1, 0, BLACK],
      ['round1x1', 11, 3, 0, BLACK],
    ],
  },
  {
    // Xe tăng: bánh xe hai bên, xích đen, thân xanh lá, mũi dốc, tháp pháo, nòng súng dài, nắp và ăng-ten.
    id: 'tank',
    level: 'hard',
    pieces: [
      ['wheel', 0, 0, 1, BLACK],
      ['wheel', 2, 0, 1, BLACK],
      ['wheel', 4, 0, 1, BLACK],
      ['wheel', 6, 0, 1, BLACK],
      ['wheel', 0, 7, 1, BLACK],
      ['wheel', 2, 7, 1, BLACK],
      ['wheel', 4, 7, 1, BLACK],
      ['wheel', 6, 7, 1, BLACK],
      ['2x4', 0, 1, 0, BLACK],
      ['2x4', 4, 1, 0, BLACK],
      ['2x4', 0, 5, 0, BLACK],
      ['2x4', 4, 5, 0, BLACK],
      ['2x4', 0, 3, 0, GRAY],
      ['2x4', 4, 3, 0, GRAY],
      ['2x4', 0, 1, 0, BLACK],
      ['2x4', 4, 1, 0, BLACK],
      ['2x4', 0, 5, 0, BLACK],
      ['2x4', 4, 5, 0, BLACK],
      ['2x4', 0, 3, 0, GRAY],
      ['2x4', 4, 3, 0, GRAY],
      ['2x4', 0, 1, 0, GREEN],
      ['2x4', 0, 3, 0, GREEN],
      ['2x4', 0, 5, 0, GREEN],
      ['2x2', 4, 1, 0, GREEN],
      ['2x2', 4, 3, 0, GREEN],
      ['2x2', 4, 5, 0, GREEN],
      ['slope2x2', 6, 1, 3, GREEN],
      ['slope2x2', 6, 3, 3, GREEN],
      ['slope2x2', 6, 5, 3, GREEN],
      ['2x4', 1, 2, 0, LIME],
      ['2x4', 1, 4, 0, LIME],
      ['bar1x4', 3, 3, 0, GRAY],
      ['round2x2', 1, 3, 0, GREEN],
      ['round1x1', 4, 2, 0, BLACK],
      ['round1x1', 1, 5, 0, BLACK],
      ['round1x1', 1, 5, 0, BLACK],
      ['cone1x1', 1, 5, 0, BLACK],
    ],
  },
  {
    // Máy bay chở khách: thân trắng dài, hai hàng cửa sổ, buồng lái kính, cánh có hai động cơ đỡ bên dưới,
    // đuôi xanh có cánh ngang và cánh đứng.
    id: 'jet',
    level: 'hard',
    pieces: [
      ['2x4', 0, 4, 0, WHITE],
      ['2x4', 4, 4, 0, WHITE],
      ['2x4', 8, 4, 0, WHITE],
      ['2x2', 12, 4, 0, WHITE],
      ['round2x2', 6, 1, 0, GRAY],
      ['round2x2', 6, 7, 0, GRAY],
      ['2x4', 0, 4, 0, WHITE],
      ['window1x2', 4, 4, 0, BLUE],
      ['window1x2', 4, 5, 0, BLUE],
      ['2x2', 6, 4, 0, WHITE],
      ['2x4', 6, 0, 1, WHITE],
      ['2x4', 6, 6, 1, WHITE],
      ['window1x2', 8, 4, 0, BLUE],
      ['window1x2', 8, 5, 0, BLUE],
      ['window1x2', 10, 4, 0, BLUE],
      ['window1x2', 10, 5, 0, BLUE],
      ['slope2x2', 12, 4, 3, SKY],
      ['1x4', 0, 3, 1, BLUE],
      ['plate2x2', 2, 4, 0, BLUE],
      ['plate2x4', 4, 4, 0, BLUE],
      ['plate2x4', 8, 4, 0, BLUE],
      ['round1x1', 6, 0, 0, BLUE],
      ['round1x1', 6, 9, 0, BLUE],
      ['1x1', 0, 4, 0, BLUE],
      ['slope1x2', 0, 4, 3, BLUE],
    ],
  },
  {
    // Máy bay chiến đấu: thân xám, mũi nhọn, kính buồng lái, cánh rộng có tên lửa trắng, hai cánh đuôi đỏ.
    id: 'fighter',
    level: 'hard',
    pieces: [
      ['round1x1', 2, 1, 0, BLACK],
      ['round1x1', 4, 1, 0, BLACK],
      ['round1x1', 2, 7, 0, BLACK],
      ['round1x1', 4, 7, 0, BLACK],
      ['2x4', 0, 4, 0, GRAY],
      ['2x4', 4, 4, 0, GRAY],
      ['2x2', 8, 4, 0, GRAY],
      ['slope2x2', 10, 4, 3, GRAY],
      ['2x4', 2, 0, 1, GRAY],
      ['2x4', 4, 0, 1, GRAY],
      ['2x4', 2, 6, 1, GRAY],
      ['2x4', 4, 6, 1, GRAY],
      ['2x2', 0, 4, 0, GRAY],
      ['2x4', 2, 4, 0, GRAY],
      ['slope2x2', 6, 4, 3, SKY],
      ['slope2x2', 8, 4, 3, GRAY],
      ['1x4', 0, 3, 1, GRAY],
      ['plate2x4', 2, 4, 0, GRAY],
      ['bar1x4', 3, 0, 1, WHITE],
      ['bar1x4', 3, 6, 1, WHITE],
      ['1x1', 0, 3, 0, RED],
      ['1x1', 0, 6, 0, RED],
      ['round1x1', 5, 0, 0, RED],
      ['round1x1', 5, 9, 0, RED],
    ],
  },
  {
    // Thuỷ phi cơ đậu trên mặt nước: hai phao trắng, cột chống, thân vàng, mũi đỏ có cánh quạt,
    // cánh đỏ phía trên, kính buồng lái, đuôi vểnh lên.
    id: 'seaplane',
    level: 'hard',
    pieces: [
      ...[0, 2, 4, 6].flatMap((z): Piece[] => [
        ['plate2x4', 0, z, 0, SKY],
        ['plate2x4', 4, z, 0, SKY],
        ['plate2x4', 8, z, 0, SKY],
      ]),
      ['2x4', 3, 1, 0, WHITE],
      ['2x4', 3, 5, 0, WHITE],
      ['2x4', 2, 3, 0, GRAY],
      ['2x2', 6, 3, 0, GRAY],
      ['round1x1', 4, 1, 0, GRAY],
      ['round1x1', 4, 5, 0, GRAY],
      ['2x4', 1, 3, 0, YELLOW],
      ['slope2x2', 5, 3, 3, SKY],
      ['round2x2', 7, 3, 0, RED],
      ['cone1x1', 8, 3, 0, GRAY],
      ['2x4', 4, 0, 1, RED],
      ['2x4', 4, 4, 1, RED],
      ['1x4', 0, 3, 0, YELLOW],
      ['1x4', 0, 4, 0, YELLOW],
      ['1x4', 0, 2, 1, RED],
      ['slope1x2', 0, 3, 3, RED],
    ],
  },
]

export const modelById = (id: ModelId) => MODELS.find((m) => m.id === id) ?? MODELS[0]

/** Gạch của mô hình, đặt giữa bàn nền `grid`, tầng y tính bằng cách thả lần lượt từng viên. */
export function modelBricks(model: Model, grid: number): Omit<Brick, 'id'>[] {
  let maxX = 0
  let maxZ = 0
  for (const [type, x, z, rot] of model.pieces) {
    const [w, d] = footprint(brickType(type), rot)
    maxX = Math.max(maxX, x + w)
    maxZ = Math.max(maxZ, z + d)
  }
  const ox = Math.floor((grid - maxX) / 2)
  const oz = Math.floor((grid - maxZ) / 2)
  const out: Omit<Brick, 'id'>[] = []
  for (const [type, x, z, rot, color] of model.pieces) {
    const top = heightMap(out, grid)
    const [w, d] = footprint(brickType(type), rot)
    let y = 0
    for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) y = Math.max(y, top[(oz + z + j) * grid + ox + x + i])
    out.push({ type, x: ox + x, z: oz + z, y, rot, color })
  }
  return out
}

/** Các gạch mẫu đã được lắp đúng (Từng bước, Mẫu mờ: đúng chỗ trên bàn). */
export function matchedTargets(targets: Omit<Brick, 'id'>[], bricks: Brick[]): boolean[] {
  const used = new Set<number>()
  return targets.map((t) => {
    const hit = bricks.find((b) => !used.has(b.id) && sameBrick(t, b))
    if (hit) used.add(hit.id)
    return !!hit
  })
}

/** Nhìn ảnh: bé đã xây giống mô hình chưa (ở chỗ nào trên bàn cũng được). */
export function builtAnywhere(targets: Omit<Brick, 'id'>[], bricks: Brick[]): boolean {
  if (!targets.length || bricks.length < targets.length) return false
  const first = targets[0]
  for (const b of bricks) {
    if (b.type !== first.type || b.color !== first.color || b.y !== first.y) continue
    const dx = b.x - first.x
    const dz = b.z - first.z
    const used = new Set<number>()
    const ok = targets.every((t) => {
      const hit = bricks.find((c) => !used.has(c.id) && sameBrick(t, c, dx, dz))
      if (hit) used.add(hit.id)
      return !!hit
    })
    if (ok) return true
  }
  return false
}
