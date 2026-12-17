import { useEffect, useState } from 'react'
import { X, Check, Loader2, Target } from 'lucide-react'
import { setSetting, clearSetting } from '../lib/supabase'
import { UPVOTE_LIMIT_KEY } from '../hooks/useAppSettings'

interface Props {
  upvoteLimit: number | null
  onClose: () => void
  onChanged: () => void
}

const inputCls = 'w-full border-2 border-slate-100 dark:border-slate-600 hover:border-teal-200 dark:hover:border-teal-600 focus:border-teal-400 dark:focus:border-teal-500 rounded-xl px-3 py-2.5 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-300 dark:placeholder:text-slate-500 bg-slate-50/50 dark:bg-slate-700/50 focus:bg-white dark:focus:bg-slate-700 transition-all duration-150 focus:outline-none tabular-nums'

export default function SettingsScreen({ upvoteLimit, onClose, onChanged }: Props) {
  const [unlimited, setUnlimited] = useState(upvoteLimit === null)
  const [limitInput, setLimitInput] = useState(String(upvoteLimit ?? 3))
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setUnlimited(upvoteLimit === null)
    setLimitInput(String(upvoteLimit ?? 3))
  }, [upvoteLimit])

  const parsed = parseInt(limitInput, 10)
  const validLimit = Number.isFinite(parsed) && parsed > 0
  const canSave = unlimited || validLimit

  async function handleSave() {
    if (!canSave) return
    setSaving(true); setError(''); setSaved(false)
    try {
      if (unlimited) {
        await clearSetting(UPVOTE_LIMIT_KEY)
      } else {
        await setSetting(UPVOTE_LIMIT_KEY, String(parsed))
      }
      onChanged()
      setSaved(true)
      setTimeout(() => setSaved(false), 1800)
    } catch {
      setError('Lưu không thành công, thử lại nhé.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-slate-50 dark:bg-slate-900">
      {/* Header */}
      <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-md border-b border-teal-100/60 dark:border-slate-700 px-4 py-4 flex items-center gap-3 flex-shrink-0">
        <button
          onClick={onClose}
          className="w-8 h-8 flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors cursor-pointer"
          aria-label="Quay lại"
        >
          <X className="w-4 h-4" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-base font-bold text-slate-800 dark:text-slate-100">Cài đặt</h1>
          <p className="text-xs text-slate-400 dark:text-slate-500">
            Lưu dùng chung cho cả team.
          </p>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-xl mx-auto px-4 py-4 space-y-4">
          <section className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-teal-500" />
                <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">Vòng quay quán ăn</h2>
              </div>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                Giới hạn số quán mỗi người được upvote trong 1 ngày (downvote luôn 1/ngày).
              </p>
            </div>

            <div className="p-4 space-y-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={unlimited}
                  onChange={e => setUnlimited(e.target.checked)}
                  className="w-4 h-4 accent-teal-500 cursor-pointer"
                />
                <span className="text-sm text-slate-700 dark:text-slate-200">Không giới hạn upvote</span>
              </label>

              <div className={unlimited ? 'opacity-40 pointer-events-none' : ''}>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                  Giới hạn upvote mỗi người / ngày
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={999}
                    value={limitInput}
                    onChange={e => setLimitInput(e.target.value)}
                    disabled={unlimited}
                    className={`${inputCls} max-w-[7rem]`}
                  />
                  <span className="text-xs text-slate-500 dark:text-slate-400">quán / ngày</span>
                </div>
                {!unlimited && !validLimit && (
                  <p className="text-xs text-rose-500 mt-1">Nhập số nguyên dương.</p>
                )}
              </div>

              {error && <p className="text-xs text-rose-500">{error}</p>}
            </div>
          </section>
        </div>
      </div>

      {/* Footer */}
      <div className="bg-white dark:bg-slate-800 border-t border-slate-100 dark:border-slate-700 flex-shrink-0">
        <div className="max-w-xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <p className="text-xs text-slate-400 dark:text-slate-500">
            {saved ? '✓ Đã lưu' : 'Thay đổi áp dụng ngay cho mọi người.'}
          </p>
          <button
            type="button"
            onClick={handleSave}
            disabled={!canSave || saving}
            className="inline-flex items-center gap-1.5 bg-gradient-to-r from-teal-500 to-teal-600 hover:from-teal-600 hover:to-teal-700 disabled:opacity-40 text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition-all duration-200 cursor-pointer shadow-md shadow-teal-200 dark:shadow-teal-900"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            Lưu
          </button>
        </div>
      </div>
    </div>
  )
}
