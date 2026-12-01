import { useState, type ReactNode } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'

// Hiện tại không có sự kiện nào đang chạy — component trả null để không chiếm
// chỗ. Khi có sinh nhật / vinh danh mới, drop ảnh vào src/assets/{birthdays,
// recognitions}, import rồi dùng cú pháp:
//
//   import xyzImg from '../assets/birthdays/<file>.webp'
//
//   <div className="min-[1600px]:…">
//     <div className="min-[1600px]:sticky …">
//       <Spotlight emoji="🎂" title="Sinh nhật vui vẻ">
//         <SpotlightImage src={xyzImg} alt="…" width={396} height={297} />
//       </Spotlight>
//     </div>
//   </div>
//
// (Giữ lại Spotlight + SpotlightImage phía dưới để tái sử dụng — đừng xoá.)

function Spotlight({ emoji, title, children }: { emoji: string; title: string; children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)

  return (
    <section className="mb-4">
      <button
        type="button"
        onClick={() => setCollapsed(v => !v)}
        aria-expanded={!collapsed}
        className="w-full flex items-center justify-between px-1 py-2 cursor-pointer group"
      >
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="text-base">{emoji}</span>
          <span className="text-sm font-bold text-slate-700 dark:text-slate-200">{title}</span>
        </div>
        {collapsed
          ? <ChevronDown className="w-4 h-4 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors" />
          : <ChevronUp className="w-4 h-4 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors" />
        }
      </button>

      {!collapsed && <div className="space-y-3">{children}</div>}
    </section>
  )
}

function SpotlightImage({ src, alt, width, height }: { src: string; alt: string; width: number; height: number }) {
  return (
    <div className="rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 overflow-hidden">
      <img src={src} alt={alt} width={width} height={height} className="block w-full h-auto" />
    </div>
  )
}

export default function Highlights() {
  return null
}

// Export helpers để lần sau thêm sự kiện mới chỉ cần import lại và paste.
export { Spotlight, SpotlightImage }
