// 195 nước của trò "Quả địa cầu tìm cờ": 193 nước thành viên Liên Hợp Quốc và 2 quan sát viên
// (Vatican, Palestine). Gồm 100 nước của trò Lái xe tìm cờ (flag-drive/countries.ts, có giọng đọc
// flags-find-<MÃ>) và 95 nước thêm ở dưới (chưa có giọng đọc, chỉ hiện chữ).
//
// Danh sách thành viên LHQ đối chiếu với Wikidata (thuộc tính P463 = Q1065, tháng 12/2026).
// Tên tiếng Việt của 95 nước thêm lấy từ trường NAME_VI của Natural Earth; vài tên đổi sang cách viết
// thường gặp hơn (Guinée → Guinea, Bénin → Benin, Tchad → Chad, Guiné-Bissau → Guinea-Bissau,
// Mauritanie → Mauritania, Cộng hòa Dân chủ Nhân dân Triều Tiên → Triều Tiên).
// Hình cờ: bộ flag-icons (MIT), public/assets/flags/<MÃ>.svg.

import { clash, COUNTRIES, type Country } from '../flag-drive/countries'
import labels from './labels.json'

const c = (code: string, vi: string, en: string): Country => ({ code, name: { vi, en } })

export const EXTRA: Country[] = [
  // Châu Á
  c('KP', 'Triều Tiên', 'North Korea'),
  c('TL', 'Đông Timor', 'East Timor'),
  c('AF', 'Afghanistan', 'Afghanistan'),
  c('UZ', 'Uzbekistan', 'Uzbekistan'),
  c('TJ', 'Tajikistan', 'Tajikistan'),
  c('KG', 'Kyrgyzstan', 'Kyrgyzstan'),
  c('TM', 'Turkmenistan', 'Turkmenistan'),
  c('GE', 'Gruzia', 'Georgia'),
  c('AM', 'Armenia', 'Armenia'),
  c('AZ', 'Azerbaijan', 'Azerbaijan'),
  c('IQ', 'Iraq', 'Iraq'),
  c('SY', 'Syria', 'Syria'),
  c('PS', 'Palestine', 'Palestine'),
  c('AE', 'Các Tiểu vương quốc Ả Rập Thống nhất', 'the United Arab Emirates'),
  c('OM', 'Oman', 'Oman'),
  c('YE', 'Yemen', 'Yemen'),
  c('BH', 'Bahrain', 'Bahrain'),
  c('MV', 'Maldives', 'the Maldives'),
  // Châu Âu
  c('BY', 'Belarus', 'Belarus'),
  c('MD', 'Moldova', 'Moldova'),
  c('MK', 'Bắc Macedonia', 'North Macedonia'),
  c('ME', 'Montenegro', 'Montenegro'),
  c('BA', 'Bosna và Hercegovina', 'Bosnia and Herzegovina'),
  c('AD', 'Andorra', 'Andorra'),
  c('MC', 'Monaco', 'Monaco'),
  c('SM', 'San Marino', 'San Marino'),
  c('VA', 'Thành Vatican', 'Vatican City'),
  c('LI', 'Liechtenstein', 'Liechtenstein'),
  // Châu Mỹ
  c('GT', 'Guatemala', 'Guatemala'),
  c('BZ', 'Belize', 'Belize'),
  c('HN', 'Honduras', 'Honduras'),
  c('SV', 'El Salvador', 'El Salvador'),
  c('NI', 'Nicaragua', 'Nicaragua'),
  c('HT', 'Haiti', 'Haiti'),
  c('DO', 'Cộng hòa Dominica', 'the Dominican Republic'),
  c('TT', 'Trinidad và Tobago', 'Trinidad and Tobago'),
  c('BB', 'Barbados', 'Barbados'),
  c('GD', 'Grenada', 'Grenada'),
  c('VC', 'Saint Vincent và Grenadines', 'Saint Vincent and the Grenadines'),
  c('LC', 'Saint Lucia', 'Saint Lucia'),
  c('DM', 'Dominica', 'Dominica'),
  c('AG', 'Antigua và Barbuda', 'Antigua and Barbuda'),
  c('KN', 'Saint Kitts và Nevis', 'Saint Kitts and Nevis'),
  c('GY', 'Guyana', 'Guyana'),
  c('SR', 'Suriname', 'Suriname'),
  // Châu Phi
  c('LY', 'Libya', 'Libya'),
  c('SD', 'Sudan', 'Sudan'),
  c('SS', 'Nam Sudan', 'South Sudan'),
  c('ER', 'Eritrea', 'Eritrea'),
  c('DJ', 'Djibouti', 'Djibouti'),
  c('SO', 'Somalia', 'Somalia'),
  c('UG', 'Uganda', 'Uganda'),
  c('RW', 'Rwanda', 'Rwanda'),
  c('BI', 'Burundi', 'Burundi'),
  c('CD', 'Cộng hòa Dân chủ Congo', 'the Democratic Republic of the Congo'),
  c('CG', 'Cộng hòa Congo', 'the Republic of the Congo'),
  c('CF', 'Cộng hòa Trung Phi', 'the Central African Republic'),
  c('TD', 'Chad', 'Chad'),
  c('NE', 'Niger', 'Niger'),
  c('ML', 'Mali', 'Mali'),
  c('MR', 'Mauritania', 'Mauritania'),
  c('BF', 'Burkina Faso', 'Burkina Faso'),
  c('GM', 'Gambia', 'the Gambia'),
  c('GW', 'Guinea-Bissau', 'Guinea-Bissau'),
  c('GN', 'Guinea', 'Guinea'),
  c('SL', 'Sierra Leone', 'Sierra Leone'),
  c('LR', 'Liberia', 'Liberia'),
  c('TG', 'Togo', 'Togo'),
  c('BJ', 'Benin', 'Benin'),
  c('GQ', 'Guinea Xích Đạo', 'Equatorial Guinea'),
  c('GA', 'Gabon', 'Gabon'),
  c('ST', 'São Tomé và Príncipe', 'São Tomé and Príncipe'),
  c('CV', 'Cabo Verde', 'Cape Verde'),
  c('AO', 'Angola', 'Angola'),
  c('ZM', 'Zambia', 'Zambia'),
  c('MW', 'Malawi', 'Malawi'),
  c('MZ', 'Mozambique', 'Mozambique'),
  c('ZW', 'Zimbabwe', 'Zimbabwe'),
  c('BW', 'Botswana', 'Botswana'),
  c('NA', 'Namibia', 'Namibia'),
  c('SZ', 'Eswatini', 'Eswatini'),
  c('LS', 'Lesotho', 'Lesotho'),
  c('KM', 'Comoros', 'the Comoros'),
  c('MU', 'Mauritius', 'Mauritius'),
  c('SC', 'Seychelles', 'Seychelles'),
  // Châu Đại Dương
  c('SB', 'Quần đảo Solomon', 'the Solomon Islands'),
  c('VU', 'Vanuatu', 'Vanuatu'),
  c('WS', 'Samoa', 'Samoa'),
  c('TO', 'Tonga', 'Tonga'),
  c('KI', 'Kiribati', 'Kiribati'),
  c('TV', 'Tuvalu', 'Tuvalu'),
  c('NR', 'Nauru', 'Nauru'),
  c('PW', 'Palau', 'Palau'),
  c('FM', 'Micronesia', 'Micronesia'),
  c('MH', 'Quần đảo Marshall', 'the Marshall Islands'),
]

export const ALL_COUNTRIES: Country[] = [...COUNTRIES, ...EXTRA]

/** Nước có câu "Lấy cờ …" thu sẵn (100 nước của trò Lái xe tìm cờ). */
const VOICED = new Set(COUNTRIES.map((x) => x.code))
export const hasVoice = (code: string) => VOICED.has(code)

export type Place = { lon: number; lat: number }
const LABELS = labels as Record<string, number[]>
export const placeOf = (code: string): Place => {
  const [lon, lat] = LABELS[code]
  return { lon, lat }
}

function shuffle<T>(list: T[]): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const CHOICES = 3

// Cặp cờ dễ nhầm có thêm một nước trong 95 nước mới (các cặp của 100 nước cũ nằm trong flag-drive/countries.ts).
const MORE_LOOKALIKES: [string, string][] = [
  ['ID', 'MC'], ['PL', 'MC'], ['RO', 'TD'], ['RO', 'AD'], ['RO', 'MD'], ['TD', 'AD'], ['TD', 'MD'], ['AD', 'MD'],
  ['SN', 'ML'], ['ML', 'GN'], ['SN', 'GN'], ['IN', 'NE'], ['SV', 'NI'], ['QA', 'BH'], ['HT', 'LI'],
  ['EG', 'YE'], ['EG', 'SY'], ['EG', 'IQ'], ['YE', 'SY'], ['YE', 'IQ'], ['SY', 'IQ'],
  ['JO', 'PS'], ['KW', 'PS'], ['SD', 'PS'], ['JO', 'SD'], ['KW', 'AE'], ['AE', 'PS'],
]
const lookalike = (a: string, b: string) =>
  clash(a, b) || MORE_LOOKALIKES.some(([x, y]) => (a === x && b === y) || (a === y && b === x))

/**
 * Ba lá cờ cho câu hỏi "Cờ của nước này là lá nào?": cờ đúng và 2 cờ của nước khác, không lấy cặp
 * cờ dễ nhầm (Indonesia / Monaco…) để bé nhỏ phân biệt được.
 */
export function makeChoices(code: string): Country[] {
  const target = ALL_COUNTRIES.find((x) => x.code === code)!
  const options: Country[] = [target]
  for (const x of shuffle(ALL_COUNTRIES)) {
    if (options.length === CHOICES) break
    if (options.includes(x)) continue
    if (options.some((o) => lookalike(o.code, x.code))) continue
    options.push(x)
  }
  return shuffle(options)
}

export const countryOf = (code: string) => ALL_COUNTRIES.find((x) => x.code === code)
