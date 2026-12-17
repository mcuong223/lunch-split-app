import { useState, useRef, useEffect } from 'react'
import { Moon, Sun, Users, UserCircle2, Check, X, Settings } from 'lucide-react'
import MemberName, { InactiveTag, activeFirst } from './MemberName'
import type { Member } from '../types'
import type { SeasonPreset } from '../lib/season'

interface Props {
  season: SeasonPreset
  dark: boolean
  onToggleDark: () => void
  onOpenMembers: () => void
  onOpenSettings: () => void
  members: Member[]
  currentUser: string
  onChangeUser: (name: string) => void
}

export default function Header({ season, dark, onToggleDark, onOpenMembers, onOpenSettings, members, currentUser, onChangeUser }: Props) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const now = new Date()
  const dateLabel = now.toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  return (
    <header className="sticky top-0 z-20 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-teal-100/60 dark:border-slate-700/60">
      {season.strip && (
        <div aria-hidden="true" className={`absolute top-0 left-0 right-0 h-[3px] ${season.strip}`} />
      )}
      {season.id !== 'none' && (
        <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none z-[-1]">
          <div className={`absolute -top-10 right-6 w-40 h-40 rounded-full blur-3xl ${season.blobA}`} />
          {/* Hai cụm treo neo vào LỀ NGOÀI của container nội dung, không phải
              vào mép header. Container là max-w-xl / lg:max-w-5xl căn giữa, nên
              right-full / left-full đặt cụm đúng vào dải lề trống hai bên —
              tự co giãn theo viewport, không cần đoán breakpoint, và không bao
              giờ đụng logo/tiêu đề (trái) hay các nút (phải). Màn hẹp hết lề
              thì cụm bị wrapper overflow-hidden của header clip đi. */}
          {season.garland && (
            <div className="absolute -top-2 left-0 right-0 select-none">
              <div className="relative max-w-xl lg:max-w-5xl mx-auto px-4 sm:px-6">
                <div className="absolute right-full flex gap-5 pr-2">
                  <span className="text-[44px] opacity-70 -translate-y-1">{season.garland}</span>
                  <span className="text-[34px] opacity-50 translate-y-2">{season.garland}</span>
                </div>
                <div className="absolute left-full flex gap-5 pl-2">
                  <span className="text-[34px] opacity-50 translate-y-2">{season.garland}</span>
                  <span className="text-[44px] opacity-70 -translate-y-1">{season.garland}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      <div className="max-w-xl lg:max-w-5xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Về đầu trang"
          className="flex items-center gap-2.5 cursor-pointer hover:opacity-80 transition-opacity duration-150"
        >
          <div className={`relative w-8 h-8 ${season.logoGradient} rounded-xl flex items-center justify-center shadow-sm ${season.logoShadow} flex-shrink-0`}>
            <span className="text-white text-base font-extrabold leading-none">T</span>
            {season.emoji && (
              <span aria-hidden="true" title={season.label}
                className="absolute -top-1.5 -right-1.5 text-[18px] leading-none select-none">
                {season.emoji}
              </span>
            )}
          </div>
          <div className="text-left">
            <span className="text-base font-bold text-teal-900 dark:text-teal-100 tracking-tight">Televate</span>
            <p className="text-xs text-teal-600/70 dark:text-teal-400/70 hidden sm:block leading-none mt-0.5">{dateLabel}</p>
          </div>
        </button>

        <div className="flex items-center gap-1.5">
          {/* Identity picker */}
          <div ref={ref} className="relative">
            <button
              type="button"
              onClick={() => setOpen(v => !v)}
              aria-label="Bạn là ai?"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors duration-150 cursor-pointer
                ${currentUser
                  ? 'text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-900/30 border-teal-200 dark:border-teal-800 hover:bg-teal-100 dark:hover:bg-teal-900/50'
                  : 'text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-700 border-slate-200 dark:border-slate-600 hover:bg-slate-200 dark:hover:bg-slate-600'
                }`}
            >
              <UserCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="hidden sm:inline max-w-[72px] truncate">
                {currentUser || 'Bạn là ai?'}
              </span>
              {currentUser && (
                <span
                  role="button"
                  aria-label="Bỏ chọn"
                  onMouseDown={e => { e.stopPropagation(); onChangeUser(''); setOpen(false) }}
                  className="ml-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="w-3 h-3" />
                </span>
              )}
            </button>

            {open && members.length > 0 && (
              <div className="absolute right-0 mt-1 w-44 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-600 z-30 overflow-hidden">
                <div className="px-3 py-2 text-xs font-semibold text-slate-400 dark:text-slate-500 border-b border-slate-100 dark:border-slate-700">
                  Bạn là ai?
                </div>
                <div className="max-h-52 overflow-y-auto">
                  {activeFirst(members).map(m => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => { onChangeUser(m.name); setOpen(false) }}
                      className="w-full px-3 py-2 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-teal-50 dark:hover:bg-teal-900/30 flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      {currentUser === m.name
                        ? <Check className="w-3.5 h-3.5 text-teal-500 flex-shrink-0" />
                        : <span className="w-3.5 h-3.5 flex-shrink-0" />
                      }
                      <span className="truncate"><MemberName name={m.name} /></span>
                      {!m.is_active && <InactiveTag />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenMembers}
            aria-label="Quản lý thành viên"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-900/30 hover:bg-teal-100 dark:hover:bg-teal-900/50 border border-teal-200 dark:border-teal-800 transition-colors duration-150 cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Thành viên</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Cài đặt"
            className="w-8 h-8 flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors duration-150 cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleDark}
            aria-label={dark ? 'Chuyển sang sáng' : 'Chuyển sang tối'}
            className="w-8 h-8 flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors duration-150 cursor-pointer"
          >
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </header>
  )
}
