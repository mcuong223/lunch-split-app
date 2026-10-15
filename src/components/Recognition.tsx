import { useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import kudosImg from '../assets/recognitions/bravo-kudos-tran-hoang-an.webp'

// Mobile/tablet: nằm đầu main column. Màn rộng (≥1600px): treo sang khoảng trống bên trái
// content container (cần container `relative`), sticky khi cuộn.
export default function Recognition() {
  const [collapsed, setCollapsed] = useState(false)

  return (
    <section className="mb-4 min-[1600px]:mb-0 min-[1600px]:absolute min-[1600px]:top-0 min-[1600px]:bottom-0 min-[1600px]:right-full min-[1600px]:mr-6 min-[1600px]:w-[min(26rem,calc((100vw-64rem)/2-3rem))]">
      <div className="min-[1600px]:sticky min-[1600px]:top-20">
        <button
          type="button"
          onClick={() => setCollapsed(v => !v)}
          aria-expanded={!collapsed}
          className="w-full flex items-center justify-between px-1 py-2 cursor-pointer group"
        >
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="text-base">🎉</span>
            <span className="text-sm font-bold text-slate-700 dark:text-slate-200">Vinh danh</span>
          </div>
          {collapsed
            ? <ChevronDown className="w-4 h-4 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors" />
            : <ChevronUp className="w-4 h-4 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors" />
          }
        </button>

        {!collapsed && (
          <div className="rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 overflow-hidden">
            <img
              src={kudosImg}
              alt="Bravo kudos — Tran Hoang An, Software Engineer: celebrating outstanding contributions and dedication"
              width={1200}
              height={800}
              className="block w-full h-auto"
            />
          </div>
        )}
      </div>
    </section>
  )
}
