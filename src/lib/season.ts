// UI theo mùa — Trung thu / Giáng sinh / Tết.
//
// Cấu hình bằng env var VITE_SEASON_THEME:
//   auto (mặc định khi không set) — tự chọn theo ngày hiện tại
//   none                         — tắt hẳn, giao diện teal như thường
//   midautumn | christmas | tet  — ghim một mùa (để preview/test)
//
// ⚠️ TAILWIND JIT: mọi class ở file này PHẢI là chuỗi literal hoàn chỉnh.
// Không bao giờ `bg-${hue}-200/30` hay 'bg-' + hue — content scanner của Tailwind
// là regex trên text thô, nó sẽ không sinh ra class được ghép động.
// Đây cũng là lý do env var là enum KEY của preset, không phải tên màu:
// giá trị trong .env / Vercel dashboard thì scanner không thấy được.

export type SeasonId = 'none' | 'midautumn' | 'christmas' | 'tet'

export interface SeasonPreset {
  id: SeasonId
  label: string        // tiếng Việt, cho title của badge
  emoji: string        // glyph badge ở header; '' = không có badge
  scatter: string[]    // các glyph rải rác trong body; [] = không có
  strip: string        // chuỗi class HOÀN CHỈNH cho dải gradient mép trên header
  garland: string      // glyph lặp thành dây treo mép trên header; '' = không có
  orb: string          // chuỗi class HOÀN CHỈNH cho đĩa trang trí (trăng); '' = không có
  pageBg: string       // chuỗi gradient HOÀN CHỈNH, gồm cả dark:
  logoGradient: string // chỉ phần 'bg-gradient-to-br from-X to-Y'
  logoShadow: string   // chỉ phần màu shadow, mỗi site tự chọn shadow-sm/lg
  blobA: string        // chỉ màu của blob
  blobB: string
}

export const SEASON_PRESETS: Record<SeasonId, SeasonPreset> = {
  none: {
    id: 'none', label: '', emoji: '', scatter: [], garland: '', orb: '', strip: '',
    pageBg: 'bg-gradient-to-br from-teal-50/80 via-white to-emerald-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900',
    logoGradient: 'bg-gradient-to-br from-teal-500 to-teal-700',
    logoShadow: 'shadow-teal-200 dark:shadow-teal-900',
    blobA: 'bg-teal-200/20 dark:bg-teal-900/20',
    blobB: 'bg-emerald-200/20 dark:bg-emerald-900/20',
  },
  // Đỏ đèn lồng + vàng kim. Cố ý TRÁNH cam/amber làm màu chính vì app đã dùng
  // cam cho nút CTA và amber cho banner quá hạn — trùng màu thì không ai nhận
  // ra là có đổi mùa. Vàng kim chỉ dùng cho trăng và điểm nhấn.
  midautumn: {
    id: 'midautumn', label: 'Trung thu', emoji: '🏮', garland: '🏮',
    scatter: ['🏮', '🥮', '🌕', '🏮', '🥮', '🏮'],
    strip: 'bg-gradient-to-r from-red-600 via-amber-400 to-red-600',
    orb: 'bg-gradient-to-b from-amber-50 to-amber-200 shadow-[0_0_70px_28px_rgba(251,191,36,0.28)] dark:from-amber-100 dark:to-amber-300 dark:shadow-[0_0_70px_28px_rgba(251,191,36,0.16)]',
    pageBg: 'bg-gradient-to-br from-red-50/70 via-white to-amber-50/60 dark:from-slate-900 dark:via-slate-900 dark:to-red-950/40',
    logoGradient: 'bg-gradient-to-br from-red-600 to-amber-400',
    logoShadow: 'shadow-red-200 dark:shadow-red-900',
    blobA: 'bg-red-300/30 dark:bg-red-500/10',
    blobB: 'bg-amber-300/35 dark:bg-amber-500/10',
  },
  christmas: {
    id: 'christmas', label: 'Giáng sinh', emoji: '🎄', garland: '❄️', orb: '',
    scatter: ['❄️', '🎄', '🎁', '❄️', '🎄', '❄️'],
    strip: 'bg-gradient-to-r from-red-600 via-emerald-500 to-red-600',
    pageBg: 'bg-gradient-to-br from-red-50/70 via-white to-emerald-50/60 dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/40',
    logoGradient: 'bg-gradient-to-br from-red-500 to-rose-700',
    logoShadow: 'shadow-red-200 dark:shadow-red-900',
    blobA: 'bg-red-300/30 dark:bg-red-500/10',
    blobB: 'bg-emerald-300/30 dark:bg-emerald-500/10',
  },
  // Tết nghiêng hồng đào để không trùng với đỏ-vàng của Trung thu.
  tet: {
    id: 'tet', label: 'Tết Nguyên đán', emoji: '🌸', garland: '🌸', orb: '',
    scatter: ['🌸', '🍊', '🌸', '🧨', '🌸', '🍊'],
    strip: 'bg-gradient-to-r from-rose-500 via-red-500 to-rose-500',
    pageBg: 'bg-gradient-to-br from-rose-50/80 via-white to-red-50/50 dark:from-slate-900 dark:via-slate-900 dark:to-rose-950/40',
    logoGradient: 'bg-gradient-to-br from-rose-500 to-red-700',
    logoShadow: 'shadow-rose-200 dark:shadow-rose-900',
    blobA: 'bg-rose-300/35 dark:bg-rose-500/10',
    blobB: 'bg-red-300/30 dark:bg-red-500/10',
  },
}

// ─────────────────────────── Ngày lễ ───────────────────────────

// Ngày dương lịch của các lễ âm lịch, giờ địa phương. HARDCODE — cần đối chiếu
// lịch VN khi bổ sung năm mới. VN tính lịch âm ở UTC+7 còn TQ ở UTC+8, nên các
// ngày này có năm lệch 1 ngày so với listing Chinese New Year / Mid-Autumn.
// Trung thu = 15/8 âm lịch, Tết = mồng 1 âm lịch.
type Festivals = { tet: string; midautumn: string } // 'MM-DD'

const FESTIVALS: Partial<Record<number, Festivals>> = {
  2026: { tet: '02-17', midautumn: '09-25' },
  2027: { tet: '02-06', midautumn: '09-15' },
  2028: { tet: '01-26', midautumn: '10-03' },
  2029: { tet: '02-13', midautumn: '09-22' },
  2030: { tet: '02-03', midautumn: '09-12' },
}

// Số ngày trang trí trước/sau ngày lễ (bao gồm cả 2 đầu).
const WINDOW = {
  tet: { before: 10, after: 6 }, // đưa ông Táo → hết Tết
  midautumn: { before: 7, after: 1 },
}

// Giáng sinh cố định theo dương lịch, không cần bảng.
const CHRISTMAS = { from: '12-10', to: '12-26' }

function dayStart(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

// new Date(y, m, d) tự normalise ngày ngoài range nên ±offset không cần tính tháng.
// Không window nào vắt qua ranh giới năm dương (Tết không bao giờ sớm hơn ~21/01,
// Giáng sinh kết thúc 26/12) nên không cần xử lý year-rollover.
function stamp(year: number, mmdd: string, offsetDays = 0): number {
  const [m, d] = mmdd.split('-').map(Number)
  return new Date(year, m - 1, d + offsetDays).getTime()
}

/** Mùa nào đang active vào `date` ở chế độ auto. */
export function activeSeasonFor(date: Date): SeasonId {
  const y = date.getFullYear()
  const t = dayStart(date)
  const f = FESTIVALS[y]

  if (f) {
    if (t >= stamp(y, f.tet, -WINDOW.tet.before) && t <= stamp(y, f.tet, WINDOW.tet.after)) return 'tet'
    if (t >= stamp(y, f.midautumn, -WINDOW.midautumn.before) && t <= stamp(y, f.midautumn, WINDOW.midautumn.after)) return 'midautumn'
  } else if (import.meta.env.DEV) {
    console.warn(`[season] Chưa có dữ liệu âm lịch cho năm ${y} — chỉ còn Giáng sinh hoạt động. Bổ sung vào FESTIVALS trong src/lib/season.ts.`)
  }

  if (t >= stamp(y, CHRISTMAS.from) && t <= stamp(y, CHRISTMAS.to)) return 'christmas'
  return 'none'
}

/**
 * `setting` là giá trị env thô; mọi giá trị không nhận diện được → auto.
 * Không bao giờ throw — đây là thẩm mỹ, không được phép làm trắng trang.
 */
export function resolveSeason(setting: string | undefined, date: Date): SeasonPreset {
  const raw = (setting ?? 'auto').trim().toLowerCase()
  if (raw !== 'auto' && raw in SEASON_PRESETS) return SEASON_PRESETS[raw as SeasonId]
  if (raw !== 'auto' && raw !== '' && import.meta.env.DEV) {
    console.warn(`[season] VITE_SEASON_THEME="${setting}" không hợp lệ — dùng auto.`)
  }
  return SEASON_PRESETS[activeSeasonFor(date)]
}

/** Danh sách giá trị hợp lệ để lưu DB / nhận từ query param. */
export const SEASON_SETTINGS = ['auto', 'none', 'midautumn', 'christmas', 'tet'] as const

export function isSeasonSetting(v: string): boolean {
  return (SEASON_SETTINGS as readonly string[]).includes(v)
}

/**
 * Preset khởi tạo, resolve đồng bộ từ VITE_SEASON_THEME nên render đầu tiên
 * không phải chờ network. useSeason() sẽ ghi đè bằng giá trị trong app_settings
 * nếu có — .env chỉ là initial value.
 */
export const INITIAL_SEASON: SeasonPreset = resolveSeason(
  import.meta.env.VITE_SEASON_THEME as string | undefined,
  new Date(),
)

if (import.meta.env.DEV) console.debug('[season] initial =', INITIAL_SEASON.id)
