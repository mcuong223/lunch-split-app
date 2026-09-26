import type { SeasonPreset } from '../lib/season'

// Vị trí rải glyph quanh viewport. Cố ý bám hai mép trái/phải vì cột nội dung
// (max-w-xl / lg:max-w-5xl) nằm giữa và card nền đục sẽ che mất phần ở giữa.
// Mỗi chuỗi PHẢI là literal hoàn chỉnh — xem ghi chú Tailwind JIT trong season.ts.
const SPOTS = [
  'left-4 top-[26%] text-5xl opacity-40 dark:opacity-25',
  'left-12 top-[58%] text-3xl opacity-30 dark:opacity-20',
  'left-6 bottom-[12%] text-4xl opacity-35 dark:opacity-25',
  'right-10 top-[44%] text-4xl opacity-35 dark:opacity-25',
  'right-4 bottom-[28%] text-5xl opacity-45 dark:opacity-30',
  'right-16 bottom-[8%] text-3xl opacity-30 dark:opacity-20',
]

// KHÔNG thêm animation ở đây. Block prefers-reduced-motion trong index.css clamp
// mọi animation-duration về 0.01ms !important, nên keyframe infinite như
// animate-pulse sẽ thành nháy tần số cao — đúng ngược ý định với nhóm user đã
// yêu cầu ít chuyển động. Nếu sau này muốn float/pulse chậm thì thêm riêng
// @media (prefers-reduced-motion: reduce) { animation: none !important } cho class đó.
//
// Lớp này `fixed` nên đứng yên khi cuộn, nội dung trượt qua phía trước — đó là
// hiệu ứng parallax của nền. Đổi sang `absolute` sẽ mất hiệu ứng đó.
// Toàn bộ ở z-[-1] trong stacking context của App root (div có class `isolate`),
// nên luôn nằm sau mọi nội dung.
export default function SeasonDecor({ season }: { season: SeasonPreset }) {
  if (season.id === 'none') return null
  return (
    <div aria-hidden="true" className="fixed inset-0 z-[-1] overflow-hidden pointer-events-none">
      <div className={`absolute -top-32 -right-32 w-96 h-96 rounded-full blur-3xl ${season.blobA}`} />
      <div className={`absolute -bottom-40 -left-32 w-96 h-96 rounded-full blur-3xl ${season.blobB}`} />

      {/* Trăng — chỉ Trung thu có. */}
      {season.orb && (
        <div className={`absolute top-28 right-6 w-24 h-24 rounded-full ${season.orb}`} />
      )}

      {season.scatter.map((glyph, i) => (
        <span key={i} className={`absolute select-none ${SPOTS[i % SPOTS.length]}`}>
          {glyph}
        </span>
      ))}
    </div>
  )
}
