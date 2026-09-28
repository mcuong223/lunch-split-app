// UI theo mùa — trang trí nhẹ vào các dịp lễ trong năm.
//
// Cấu hình bằng env var VITE_SEASON_THEME:
//   auto (mặc định khi không set) — tự chọn theo ngày hiện tại
//   none                         — tắt hẳn, giao diện teal như thường
//   <tên mùa>                    — ghim một mùa (để preview/test)
// Tên hợp lệ = các key của SEASON_PRESETS bên dưới.
//
// Giá trị trong bảng app_settings trên Supabase GHI ĐÈ env — xem useSeason.ts.
//
// ⚠️ TAILWIND JIT: mọi class ở file này PHẢI là chuỗi literal hoàn chỉnh.
// Không bao giờ `bg-${hue}-200/30` hay 'bg-' + hue — content scanner của Tailwind
// là regex trên text thô, nó sẽ không sinh ra class được ghép động.
// Đây cũng là lý do env var là enum KEY của preset, không phải tên màu:
// giá trị trong .env / Vercel dashboard thì scanner không thấy được.

export type SeasonId =
  | 'none'
  | 'newyear'
  | 'tet'
  | 'valentine'
  | 'womensday'
  | 'hungkings'
  | 'reunification'
  | 'nationalday'
  | 'midautumn'
  | 'vnwomensday'
  | 'halloween'
  | 'christmas'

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

// Nguyên tắc chọn màu: TRÁNH cam/amber làm màu chính, vì app đã dùng cam cho
// nút CTA và amber cho banner quá hạn — trùng màu thì không ai nhận ra là có
// đổi mùa. Halloween là ngoại lệ có chủ đích: cam là màu đặc trưng của nó, và
// glyph 🎃👻 đủ rõ để không nhầm với trạng thái bình thường của app.
export const SEASON_PRESETS: Record<SeasonId, SeasonPreset> = {
  none: {
    id: 'none', label: '', emoji: '', scatter: [], garland: '', orb: '', strip: '',
    pageBg: 'bg-gradient-to-br from-teal-50/80 via-white to-emerald-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900',
    logoGradient: 'bg-gradient-to-br from-teal-500 to-teal-700',
    logoShadow: 'shadow-teal-200 dark:shadow-teal-900',
    blobA: 'bg-teal-200/20 dark:bg-teal-900/20',
    blobB: 'bg-emerald-200/20 dark:bg-emerald-900/20',
  },

  // Tết Dương lịch — pháo hoa đêm giao thừa: tím đêm + vàng kim.
  newyear: {
    id: 'newyear', label: 'Tết Dương lịch', emoji: '🎊', garland: '✨', orb: '',
    scatter: ['🎊', '🍾', '✨', '🎈', '🍾', '🎊'],
    strip: 'bg-gradient-to-r from-indigo-600 via-amber-400 to-indigo-600',
    pageBg: 'bg-gradient-to-br from-indigo-50/70 via-white to-amber-50/50 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/40',
    logoGradient: 'bg-gradient-to-br from-indigo-600 to-violet-700',
    logoShadow: 'shadow-indigo-200 dark:shadow-indigo-900',
    blobA: 'bg-indigo-300/30 dark:bg-indigo-500/10',
    blobB: 'bg-amber-300/30 dark:bg-amber-500/10',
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

  // Valentine lấy fuchsia để tách khỏi rose-đỏ của Tết. Hai lễ gần nhau và có
  // năm cửa sổ Tết trùm lên 14/2 — khi đó Tết thắng, xem activeSeasonFor().
  valentine: {
    id: 'valentine', label: 'Valentine', emoji: '💖', garland: '💗', orb: '',
    scatter: ['💖', '🌹', '💝', '💗', '🌹', '💖'],
    strip: 'bg-gradient-to-r from-fuchsia-500 via-pink-400 to-fuchsia-500',
    pageBg: 'bg-gradient-to-br from-fuchsia-50/70 via-white to-pink-50/60 dark:from-slate-900 dark:via-slate-900 dark:to-fuchsia-950/40',
    logoGradient: 'bg-gradient-to-br from-fuchsia-500 to-pink-600',
    logoShadow: 'shadow-fuchsia-200 dark:shadow-fuchsia-900',
    blobA: 'bg-fuchsia-300/30 dark:bg-fuchsia-500/10',
    blobB: 'bg-pink-300/30 dark:bg-pink-500/10',
  },

  // 8/3 — tím + vàng mimosa.
  womensday: {
    id: 'womensday', label: 'Quốc tế Phụ nữ', emoji: '🌷', garland: '🌷', orb: '',
    scatter: ['🌷', '💐', '🌼', '🌷', '💐', '🌼'],
    strip: 'bg-gradient-to-r from-violet-500 via-yellow-400 to-violet-500',
    pageBg: 'bg-gradient-to-br from-violet-50/70 via-white to-yellow-50/50 dark:from-slate-900 dark:via-slate-900 dark:to-violet-950/40',
    logoGradient: 'bg-gradient-to-br from-violet-500 to-purple-700',
    logoShadow: 'shadow-violet-200 dark:shadow-violet-900',
    blobA: 'bg-violet-300/30 dark:bg-violet-500/10',
    blobB: 'bg-yellow-300/30 dark:bg-yellow-500/10',
  },

  // Giỗ tổ Hùng Vương — xanh lá bánh chưng, trầm và trang nghiêm.
  hungkings: {
    id: 'hungkings', label: 'Giỗ tổ Hùng Vương', emoji: '👑', garland: '🌿', orb: '',
    scatter: ['👑', '🌿', '🍃', '👑', '🌾', '🌿'],
    strip: 'bg-gradient-to-r from-emerald-700 via-red-600 to-emerald-700',
    pageBg: 'bg-gradient-to-br from-emerald-50/70 via-white to-lime-50/50 dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/40',
    logoGradient: 'bg-gradient-to-br from-emerald-600 to-emerald-800',
    logoShadow: 'shadow-emerald-200 dark:shadow-emerald-900',
    blobA: 'bg-emerald-300/30 dark:bg-emerald-500/10',
    blobB: 'bg-lime-300/30 dark:bg-lime-500/10',
  },

  // 30/4-1/5 và 2/9 dùng chung hệ đỏ-vàng cờ nước. Giống nhau là CÓ CHỦ ĐÍCH:
  // đều là quốc lễ nên cùng bộ màu mới đúng. Phân biệt bằng glyph và nhãn.
  reunification: {
    id: 'reunification', label: 'Thống nhất & Lao động', emoji: '⭐', garland: '⭐', orb: '',
    scatter: ['⭐', '🎏', '🎉', '⭐', '🎏', '⭐'],
    strip: 'bg-gradient-to-r from-red-600 via-yellow-400 to-red-600',
    pageBg: 'bg-gradient-to-br from-red-50/70 via-white to-yellow-50/50 dark:from-slate-900 dark:via-slate-900 dark:to-red-950/40',
    logoGradient: 'bg-gradient-to-br from-red-600 to-red-800',
    logoShadow: 'shadow-red-200 dark:shadow-red-900',
    blobA: 'bg-red-300/30 dark:bg-red-500/10',
    blobB: 'bg-yellow-300/30 dark:bg-yellow-500/10',
  },

  nationalday: {
    id: 'nationalday', label: 'Quốc khánh', emoji: '⭐', garland: '⭐', orb: '',
    scatter: ['⭐', '🎊', '🎈', '⭐', '🎊', '⭐'],
    strip: 'bg-gradient-to-r from-red-600 via-yellow-400 to-red-600',
    pageBg: 'bg-gradient-to-br from-red-50/70 via-white to-yellow-50/50 dark:from-slate-900 dark:via-slate-900 dark:to-red-950/40',
    logoGradient: 'bg-gradient-to-br from-red-600 to-red-800',
    logoShadow: 'shadow-red-200 dark:shadow-red-900',
    blobA: 'bg-red-300/30 dark:bg-red-500/10',
    blobB: 'bg-yellow-300/30 dark:bg-yellow-500/10',
  },

  // Đỏ đèn lồng + vàng kim. Preset duy nhất có `orb` (trăng rằm).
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

  // 20/10 — cùng họ "ngày của phái nữ" với 8/3 nhưng nghiêng hồng-tím để tách ra.
  vnwomensday: {
    id: 'vnwomensday', label: 'Phụ nữ Việt Nam', emoji: '🌺', garland: '🌺', orb: '',
    scatter: ['🌺', '💐', '🎀', '🌺', '💜', '🎀'],
    strip: 'bg-gradient-to-r from-rose-400 via-violet-500 to-rose-400',
    pageBg: 'bg-gradient-to-br from-rose-50/60 via-white to-violet-50/60 dark:from-slate-900 dark:via-slate-900 dark:to-violet-950/40',
    logoGradient: 'bg-gradient-to-br from-rose-400 to-violet-600',
    logoShadow: 'shadow-rose-200 dark:shadow-violet-900',
    blobA: 'bg-rose-300/30 dark:bg-rose-500/10',
    blobB: 'bg-violet-300/30 dark:bg-violet-500/10',
  },

  halloween: {
    id: 'halloween', label: 'Halloween', emoji: '🎃', garland: '🎃', orb: '',
    scatter: ['🎃', '👻', '🍬', '🦇', '🎃', '👻'],
    strip: 'bg-gradient-to-r from-orange-500 via-purple-700 to-orange-500',
    pageBg: 'bg-gradient-to-br from-orange-50/60 via-white to-purple-50/60 dark:from-slate-900 dark:via-slate-900 dark:to-purple-950/50',
    logoGradient: 'bg-gradient-to-br from-orange-500 to-purple-700',
    logoShadow: 'shadow-orange-200 dark:shadow-purple-900',
    blobA: 'bg-orange-300/30 dark:bg-orange-500/10',
    blobB: 'bg-purple-300/30 dark:bg-purple-500/10',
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
}

// ─────────────────────────── Ngày lễ ───────────────────────────

type LunarId = 'tet' | 'midautumn' | 'hungkings'

// Ngày DƯƠNG LỊCH của các lễ ÂM LỊCH, giờ địa phương.
// ⚠️ HARDCODE — cần đối chiếu lịch VN khi bổ sung năm mới. VN tính lịch âm ở
// UTC+7 còn TQ ở UTC+8 nên các ngày này có năm lệch 1 ngày so với listing của TQ.
// Tết = mồng 1 tháng Giêng · Giỗ tổ = 10/3 · Trung thu = 15/8 (âm lịch).
const LUNAR: Partial<Record<number, Record<LunarId, string>>> = {
  2026: { tet: '02-17', hungkings: '04-26', midautumn: '09-25' },
  2027: { tet: '02-06', hungkings: '04-16', midautumn: '09-15' },
  2028: { tet: '01-26', hungkings: '04-04', midautumn: '10-03' },
  2029: { tet: '02-13', hungkings: '04-23', midautumn: '09-22' },
  2030: { tet: '02-03', hungkings: '04-12', midautumn: '09-12' },
}

// Số ngày trang trí trước/sau ngày lễ (bao gồm cả 2 đầu).
// Thứ tự trong mảng = ĐỘ ƯU TIÊN khi hai cửa sổ trùng nhau.
const LUNAR_WINDOWS: { id: LunarId; before: number; after: number }[] = [
  { id: 'tet', before: 10, after: 6 }, // đưa ông Táo → hết Tết
  { id: 'midautumn', before: 7, after: 1 },
  { id: 'hungkings', before: 2, after: 1 },
]

// Lễ dương lịch: khoảng ngày cố định mỗi năm, bao gồm cả hai đầu.
// Các cửa sổ ở đây không cái nào chồng nhau nên thứ tự chỉ để dễ đọc.
// Lễ âm lịch được xét TRƯỚC (xem activeSeasonFor) nên Tết luôn thắng Valentine
// trong những năm cửa sổ Tết trùm lên 14/2 — đúng thứ tự ưu tiên mong muốn.
const SOLAR: { id: SeasonId; from: string; to: string }[] = [
  { id: 'newyear', from: '12-30', to: '01-02' }, // vắt qua giao thừa
  { id: 'valentine', from: '02-13', to: '02-15' },
  { id: 'womensday', from: '03-07', to: '03-09' },
  { id: 'reunification', from: '04-29', to: '05-02' },
  { id: 'nationalday', from: '09-01', to: '09-03' },
  { id: 'vnwomensday', from: '10-19', to: '10-21' },
  { id: 'halloween', from: '10-29', to: '11-01' },
  { id: 'christmas', from: '12-10', to: '12-26' },
]

function dayStart(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

// new Date(y, m, d) tự normalise ngày ngoài range nên ±offset không cần tính tháng.
function stamp(year: number, mmdd: string, offsetDays = 0): number {
  const [m, d] = mmdd.split('-').map(Number)
  return new Date(year, m - 1, d + offsetDays).getTime()
}

/** Mùa nào đang active vào `date` ở chế độ auto. */
export function activeSeasonFor(date: Date): SeasonId {
  const y = date.getFullYear()
  const t = dayStart(date)

  const lunar = LUNAR[y]
  if (lunar) {
    for (const w of LUNAR_WINDOWS) {
      const day = lunar[w.id]
      if (t >= stamp(y, day, -w.before) && t <= stamp(y, day, w.after)) return w.id
    }
  } else if (import.meta.env.DEV) {
    console.warn(`[season] Chưa có dữ liệu âm lịch cho năm ${y} — chỉ còn lễ dương lịch hoạt động. Bổ sung vào LUNAR trong src/lib/season.ts.`)
  }

  for (const s of SOLAR) {
    const from = stamp(y, s.from)
    const to = stamp(y, s.to)
    // from > to nghĩa là cửa sổ vắt qua giao thừa (vd 30/12 → 02/01): khi đó
    // khớp nếu ngày nằm ở một trong hai đầu năm.
    const hit = from <= to ? t >= from && t <= to : t >= from || t <= to
    if (hit) return s.id
  }

  return 'none'
}

/**
 * `setting` là giá trị env / DB thô; mọi giá trị không nhận diện được → auto.
 * Không bao giờ throw — đây là thẩm mỹ, không được phép làm trắng trang.
 */
export function resolveSeason(setting: string | undefined, date: Date): SeasonPreset {
  const raw = (setting ?? 'auto').trim().toLowerCase()
  if (raw !== 'auto' && raw in SEASON_PRESETS) return SEASON_PRESETS[raw as SeasonId]
  if (raw !== 'auto' && raw !== '' && import.meta.env.DEV) {
    console.warn(`[season] Giá trị "${setting}" không hợp lệ — dùng auto.`)
  }
  return SEASON_PRESETS[activeSeasonFor(date)]
}

/** Giá trị hợp lệ để lưu DB / nhận từ query param. Suy ra từ preset nên không lệch. */
export const SEASON_SETTINGS: string[] = ['auto', ...Object.keys(SEASON_PRESETS)]

export function isSeasonSetting(v: string): boolean {
  return v === 'auto' || v in SEASON_PRESETS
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
