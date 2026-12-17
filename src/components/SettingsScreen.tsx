import { useEffect, useState } from 'react'
import { X, Check, Loader2, Sparkles } from 'lucide-react'
import { setSetting } from '../lib/supabase'
import {
  UPVOTE_MANA_KEY,
  DOWNVOTE_MANA_KEY,
  DEFAULT_UPVOTE_MANA,
  DEFAULT_DOWNVOTE_MANA,
} from '../hooks/useAppSettings'

interface Props {
  upvoteMana: number
  downvoteMana: number
  onClose: () => void
  onChanged: () => void
}

const inputCls = 'w-full border-2 border-slate-100 dark:border-slate-600 hover:border-teal-200 dark:hover:border-teal-600 focus:border-teal-400 dark:focus:border-teal-500 rounded-xl px-3 py-2.5 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-300 dark:placeholder:text-slate-500 bg-slate-50/50 dark:bg-slate-700/50 focus:bg-white dark:focus:bg-slate-700 transition-all duration-150 focus:outline-none tabular-nums'

export default function SettingsScreen({ upvoteMana, downvoteMana, onClose, onChanged }: Props) {
  const [upInput, setUpInput] = useState(String(upvoteMana))
  const [downInput, setDownInput] = useState(String(downvoteMana))
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { setUpInput(String(upvoteMana)) }, [upvoteMana])
  useEffect(() => { setDownInput(String(downvoteMana)) }, [downvoteMana])

  const upParsed = parseInt(upInput, 10)
  const downParsed = parseInt(downInput, 10)
  const upValid = Number.isFinite(upParsed) && upParsed > 0
  const downValid = Number.isFinite(downParsed) && downParsed > 0
  const canSave = upValid && downValid

  async function handleSave() {
    if (!canSave) return
    setSaving(true); setError(''); setSaved(false)
    try {
      await Promise.all([
        setSetting(UPVOTE_MANA_KEY, String(upParsed)),
        setSetting(DOWNVOTE_MANA_KEY, String(downParsed)),
      ])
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
          <p className="text-xs text-slate-400 dark:text-slate-500">Lưu dùng chung cho cả team.</p>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-xl mx-auto px-4 py-4 space-y-4">
          <section className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-teal-500" />
                <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">Mana vòng quay quán ăn</h2>
              </div>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                Mỗi người có 1 "ngân sách" mana/ngày — khi vote nhiều quán, mana sẽ tự chia đều cho từng quán. Vote nhiều = ảnh hưởng mỗi quán ít đi.
              </p>
            </div>

            <div className="p-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                  Mana upvote / người / ngày
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={9999}
                    value={upInput}
                    onChange={e => setUpInput(e.target.value)}
                    className={`${inputCls} max-w-[8rem]`}
                  />
                  <span className="text-xs text-slate-500 dark:text-slate-400">mana (mặc định {DEFAULT_UPVOTE_MANA})</span>
                </div>
                {!upValid && <p className="text-xs text-rose-500 mt-1">Nhập số nguyên dương.</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                  Mana downvote / người / ngày
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={9999}
                    value={downInput}
                    onChange={e => setDownInput(e.target.value)}
                    className={`${inputCls} max-w-[8rem]`}
                  />
                  <span className="text-xs text-slate-500 dark:text-slate-400">mana (mặc định {DEFAULT_DOWNVOTE_MANA})</span>
                </div>
                {!downValid && <p className="text-xs text-rose-500 mt-1">Nhập số nguyên dương.</p>}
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
