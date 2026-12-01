import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronUp, ChevronRight, Dice5, Plus, Pencil, Trash2, Check, X, Loader2, Sparkles, ArrowUp, RefreshCw } from 'lucide-react'
import { useRestaurants } from '../hooks/useRestaurants'
import {
  addRestaurantVote,
  removeRestaurantVote,
  createRestaurant,
  updateRestaurant,
  deleteRestaurant,
  saveSpinResult,
} from '../lib/supabase'
import type { RestaurantWithVotes } from '../types'

function formatSpunAt(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
}

interface Props {
  today: string
  currentUser: string
}

const inputCls = 'w-full border-2 border-slate-100 dark:border-slate-600 hover:border-teal-200 dark:hover:border-teal-600 focus:border-teal-400 dark:focus:border-teal-500 rounded-xl px-3 py-2 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-300 dark:placeholder:text-slate-500 bg-slate-50/50 dark:bg-slate-700/50 focus:bg-white dark:focus:bg-slate-700 transition-all duration-150 focus:outline-none'

// Random weighted pick: ưu tiên các quán có upvote; nếu tất cả 0 vote → đều.
function pickWeighted(items: RestaurantWithVotes[]): RestaurantWithVotes {
  const total = items.reduce((s, r) => s + r.voters.length, 0)
  if (total === 0) return items[Math.floor(Math.random() * items.length)]
  let r = Math.random() * total
  for (const item of items) {
    r -= item.voters.length
    if (r < 0) return item
  }
  return items[items.length - 1]
}

export default function RestaurantSpinner({ today, currentUser }: Props) {
  const { items, spinResult, loading, refetch } = useRestaurants(today)
  const [collapsed, setCollapsed] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [spinOpen, setSpinOpen] = useState(false)
  const [toast, setToast] = useState('')
  const [refreshing, setRefreshing] = useState(false)

  function flashToast(msg: string) {
    setToast(msg)
    setTimeout(() => setToast(''), 2500)
  }

  async function handleRefresh() {
    setRefreshing(true)
    try { await refetch() } finally { setRefreshing(false) }
  }

  function handleOpenSpin() {
    if (!canSpin) return
    if (!currentUser) { flashToast('Chọn tên bạn ở góc trên để quay'); return }
    if (spinResult) {
      const ok = window.confirm(
        `Hôm nay đã quay ra "${spinResult.restaurant_name}" (quay bởi ${spinResult.spun_by} lúc ${formatSpunAt(spinResult.spun_at)}). Quay lại sẽ đè kết quả cũ. Tiếp tục?`
      )
      if (!ok) return
    }
    setSpinOpen(true)
  }

  // Sort: votes desc, then name asc
  const sorted = [...items].sort((a, b) => {
    if (b.voters.length !== a.voters.length) return b.voters.length - a.voters.length
    return a.name.localeCompare(b.name, 'vi')
  })

  const totalVotes = items.reduce((s, r) => s + r.voters.length, 0)
  const canSpin = items.length >= 2

  async function toggleVote(r: RestaurantWithVotes) {
    if (!currentUser) { flashToast('Chọn tên bạn ở góc trên để vote'); return }
    const voted = r.voters.includes(currentUser)
    try {
      if (voted) await removeRestaurantVote(r.id, currentUser, today)
      else await addRestaurantVote(r.id, currentUser, today)
      refetch()
    } catch {
      flashToast('Có lỗi khi vote, thử lại nhé')
    }
  }

  return (
    <section className="mb-4">
      <button
        type="button"
        onClick={() => setCollapsed(v => !v)}
        aria-expanded={!collapsed}
        className="w-full flex items-center justify-between px-1 py-2 cursor-pointer group"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span aria-hidden="true" className="text-base flex-shrink-0">🎯</span>
          <span className="text-sm font-bold text-slate-700 dark:text-slate-200 flex-shrink-0">Vòng quay quán ăn</span>
          {spinResult && (
            <span className="text-[11px] font-semibold text-pink-700 dark:text-pink-300 bg-pink-50 dark:bg-pink-900/30 px-2 py-0.5 rounded-full truncate max-w-[12rem]">
              🏆 {spinResult.restaurant_name}
            </span>
          )}
          {totalVotes > 0 && (
            <span className="text-[11px] font-semibold text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-900/30 px-2 py-0.5 rounded-full flex-shrink-0">
              {totalVotes} vote
            </span>
          )}
        </div>
        {collapsed
          ? <ChevronDown className="w-4 h-4 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors" />
          : <ChevronUp className="w-4 h-4 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors" />
        }
      </button>

      {!collapsed && (
        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 overflow-hidden">
          {/* Winner banner (persisted result) */}
          {spinResult && (
            <div className="p-3 border-b border-pink-100 dark:border-pink-900/40 bg-gradient-to-r from-fuchsia-50 to-pink-50 dark:from-fuchsia-900/15 dark:to-pink-900/15">
              <div className="flex items-start gap-2">
                <Sparkles className="w-4 h-4 text-pink-500 flex-shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-pink-600 dark:text-pink-400">Hôm nay ăn</p>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 break-words">{spinResult.restaurant_name}</p>
                  {spinResult.restaurant_note && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 break-words mt-0.5">{spinResult.restaurant_note}</p>
                  )}
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                    Quay bởi <span className="font-semibold text-slate-600 dark:text-slate-300">{spinResult.spun_by}</span> · {formatSpunAt(spinResult.spun_at)}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Header row with spin button */}
          <div className="flex items-center justify-between gap-2 p-3 border-b border-slate-100 dark:border-slate-700">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Vote những quán bạn muốn hôm nay — quay số sẽ ưu tiên quán nhiều vote hơn.
            </p>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <button
                type="button"
                onClick={handleRefresh}
                disabled={refreshing}
                aria-label="Làm mới danh sách và vote"
                title="Làm mới"
                className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 hover:text-teal-600 dark:hover:bg-slate-700 dark:hover:text-teal-400 border border-slate-200 dark:border-slate-600 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={handleOpenSpin}
                disabled={!canSpin}
                className="inline-flex items-center gap-1.5 text-sm bg-gradient-to-r from-fuchsia-500 to-pink-500 hover:from-fuchsia-600 hover:to-pink-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold px-3.5 py-2 rounded-xl transition-all duration-200 cursor-pointer shadow-md shadow-pink-200 dark:shadow-pink-900/40 hover:shadow-pink-300 hover:-translate-y-0.5"
              >
                <Dice5 className="w-4 h-4" />
                {spinResult ? 'Quay lại' : 'Quay'}
              </button>
            </div>
          </div>

          {/* Toast */}
          {toast && (
            <div className="px-3 py-2 text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/30 border-b border-amber-100 dark:border-amber-800/50">
              {toast}
            </div>
          )}

          {/* List */}
          {loading ? (
            <div className="p-6 flex justify-center">
              <Loader2 className="w-5 h-5 text-slate-300 animate-spin" />
            </div>
          ) : sorted.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">Chưa có quán nào</p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Thêm quán đầu tiên ở bên dưới</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-700">
              {sorted.map(r => (
                <RestaurantRow
                  key={r.id}
                  restaurant={r}
                  currentUser={currentUser}
                  editing={editingId === r.id}
                  onToggleVote={() => toggleVote(r)}
                  onStartEdit={() => setEditingId(r.id)}
                  onCancelEdit={() => setEditingId(null)}
                  onSaved={() => { setEditingId(null); refetch() }}
                  onDeleted={() => refetch()}
                />
              ))}
            </ul>
          )}

          {/* Add row */}
          <div className="border-t border-slate-100 dark:border-slate-700">
            {adding ? (
              <AddRestaurantForm
                onCancel={() => setAdding(false)}
                onSaved={() => { setAdding(false); refetch() }}
              />
            ) : (
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="w-full px-4 py-3 text-sm font-semibold text-teal-600 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-900/20 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Thêm quán
              </button>
            )}
          </div>
        </div>
      )}

      {spinOpen && (
        <SpinWheelModal
          items={items}
          today={today}
          currentUser={currentUser}
          onSaved={refetch}
          onClose={() => setSpinOpen(false)}
        />
      )}
    </section>
  )
}

// ─── Restaurant row ───────────────────────────────────────────────────────────

interface RowProps {
  restaurant: RestaurantWithVotes
  currentUser: string
  editing: boolean
  onToggleVote: () => void
  onStartEdit: () => void
  onCancelEdit: () => void
  onSaved: () => void
  onDeleted: () => void
}

function RestaurantRow({ restaurant, currentUser, editing, onToggleVote, onStartEdit, onCancelEdit, onSaved, onDeleted }: RowProps) {
  const [deleting, setDeleting] = useState(false)
  const voted = Boolean(currentUser) && restaurant.voters.includes(currentUser)
  const count = restaurant.voters.length

  async function handleDelete() {
    if (!window.confirm(`Xoá "${restaurant.name}"?`)) return
    setDeleting(true)
    try {
      await deleteRestaurant(restaurant.id)
      onDeleted()
    } finally {
      setDeleting(false)
    }
  }

  if (editing) {
    return (
      <li className="p-3">
        <EditRestaurantForm restaurant={restaurant} onCancel={onCancelEdit} onSaved={onSaved} />
      </li>
    )
  }

  return (
    <li className="p-3 flex items-start gap-2.5">
      <button
        type="button"
        onClick={onToggleVote}
        aria-label={voted ? 'Bỏ vote' : 'Vote'}
        className={`flex-shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-sm font-bold tabular-nums transition-all duration-150 cursor-pointer border
          ${voted
            ? 'bg-gradient-to-r from-teal-500 to-teal-600 text-white border-teal-500 shadow-sm shadow-teal-200 dark:shadow-teal-900 hover:from-teal-600 hover:to-teal-700'
            : 'bg-slate-50 dark:bg-slate-700/50 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-600 hover:bg-teal-50 hover:text-teal-600 hover:border-teal-200 dark:hover:bg-teal-900/30 dark:hover:text-teal-400 dark:hover:border-teal-800'
          }`}
      >
        <ArrowUp className="w-3.5 h-3.5" />
        {count}
      </button>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
          {restaurant.name}
        </p>
        {restaurant.note && (
          <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate">{restaurant.note}</p>
        )}
        {count > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
            {restaurant.voters.map(v => (
              <span
                key={v}
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full
                  ${v === currentUser
                    ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
                    : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                  }`}
              >
                {v}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-0.5 flex-shrink-0">
        <button
          type="button"
          onClick={onStartEdit}
          aria-label="Sửa"
          className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={handleDelete}
          disabled={deleting}
          aria-label="Xoá"
          className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-900/30 dark:hover:text-rose-400 disabled:opacity-40 transition-colors cursor-pointer"
        >
          {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
        </button>
      </div>
    </li>
  )
}

// ─── Forms ────────────────────────────────────────────────────────────────────

function AddRestaurantForm({ onCancel, onSaved }: { onCancel: () => void; onSaved: () => void }) {
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSave() {
    if (!name.trim()) return
    setLoading(true); setError('')
    try {
      await createRestaurant(name.trim(), note.trim() || null)
      onSaved()
    } catch {
      setError('Tên quán đã tồn tại hoặc có lỗi.')
      setLoading(false)
    }
  }

  return (
    <div className="p-3 space-y-2 bg-teal-50/40 dark:bg-teal-900/10">
      <input
        value={name}
        autoFocus
        onChange={e => { setName(e.target.value); setError('') }}
        onKeyDown={e => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') onCancel() }}
        placeholder="Tên quán"
        className={inputCls}
      />
      <input
        value={note}
        onChange={e => setNote(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') onCancel() }}
        placeholder="Ghi chú (tuỳ chọn): địa chỉ, món tủ…"
        className={inputCls}
      />
      {error && <p className="text-xs text-rose-500">{error}</p>}
      <div className="flex gap-2 justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
        >
          Huỷ
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={loading || !name.trim()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-teal-500 to-teal-600 hover:from-teal-600 hover:to-teal-700 disabled:opacity-40 rounded-lg transition-colors cursor-pointer shadow-sm"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
          Lưu
        </button>
      </div>
    </div>
  )
}

function EditRestaurantForm({ restaurant, onCancel, onSaved }: { restaurant: RestaurantWithVotes; onCancel: () => void; onSaved: () => void }) {
  const [name, setName] = useState(restaurant.name)
  const [note, setNote] = useState(restaurant.note ?? '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSave() {
    if (!name.trim()) return
    setLoading(true); setError('')
    try {
      await updateRestaurant(restaurant.id, { name: name.trim(), note: note.trim() || null })
      onSaved()
    } catch {
      setError('Tên quán đã tồn tại hoặc có lỗi.')
      setLoading(false)
    }
  }

  return (
    <div className="space-y-2">
      <input
        value={name}
        autoFocus
        onChange={e => { setName(e.target.value); setError('') }}
        onKeyDown={e => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') onCancel() }}
        placeholder="Tên quán"
        className={inputCls}
      />
      <input
        value={note}
        onChange={e => setNote(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') onCancel() }}
        placeholder="Ghi chú"
        className={inputCls}
      />
      {error && <p className="text-xs text-rose-500">{error}</p>}
      <div className="flex gap-2 justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
        >
          Huỷ
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={loading || !name.trim()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-teal-500 to-teal-600 hover:from-teal-600 hover:to-teal-700 disabled:opacity-40 rounded-lg transition-colors cursor-pointer shadow-sm"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
          Lưu
        </button>
      </div>
    </div>
  )
}

// ─── Spin modal ───────────────────────────────────────────────────────────────

function SpinWheelModal({
  items,
  today,
  currentUser,
  onSaved,
  onClose,
}: {
  items: RestaurantWithVotes[]
  today: string
  currentUser: string
  onSaved: () => void
  onClose: () => void
}) {
  // Nếu có quán được upvote → chỉ quay trong nhóm đó; không có vote nào → quay toàn bộ.
  const voted = items.filter(r => r.voters.length > 0)
  const pool = voted.length > 0 ? voted : items

  const [phase, setPhase] = useState<'idle' | 'spinning' | 'done'>('idle')
  const [display, setDisplay] = useState<string>(pool[0]?.name ?? '')
  const [winner, setWinner] = useState<RestaurantWithVotes | null>(null)
  const [saveError, setSaveError] = useState('')
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => { if (timerRef.current !== null) window.clearTimeout(timerRef.current) }
  }, [])

  function spin() {
    if (pool.length === 0) return
    const winnerItem = pickWeighted(pool)
    setPhase('spinning')
    setWinner(null)
    setSaveError('')

    const totalDuration = 2800
    let elapsed = 0
    let delay = 55

    const tick = () => {
      const current = pool[Math.floor(Math.random() * pool.length)]
      setDisplay(current.name)
      elapsed += delay
      if (elapsed >= totalDuration) {
        setDisplay(winnerItem.name)
        setWinner(winnerItem)
        setPhase('done')
        // Persist winner (upsert theo ngày). Chạy async, không block UI.
        saveSpinResult(today, winnerItem.id, currentUser)
          .then(() => onSaved())
          .catch(() => setSaveError('Không lưu được kết quả — thử quay lại nhé'))
        return
      }
      delay = Math.min(360, delay * 1.09)
      timerRef.current = window.setTimeout(tick, delay)
    }
    timerRef.current = window.setTimeout(tick, delay)
  }

  const totalVotes = pool.reduce((s, r) => s + r.voters.length, 0)

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-slate-800 rounded-3xl shadow-2xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-700">
          <div className="flex items-center gap-2">
            <Dice5 className="w-5 h-5 text-pink-500" />
            <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">Quay quán hôm nay</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Reel */}
        <div className="relative p-6">
          {pool.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">Chưa có quán nào để quay.</p>
            </div>
          ) : (
            <>
              <div className="relative mx-auto h-28 flex items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-50 via-pink-50 to-amber-50 dark:from-fuchsia-900/30 dark:via-pink-900/20 dark:to-amber-900/20 border border-pink-100 dark:border-pink-900/40 overflow-hidden">
                {phase === 'done' && (
                  <>
                    <span className="absolute -top-2 left-4 text-2xl animate-bounce" style={{ animationDelay: '0.1s' }}>🎉</span>
                    <span className="absolute -top-2 right-4 text-2xl animate-bounce" style={{ animationDelay: '0.3s' }}>🎊</span>
                    <span className="absolute -bottom-1 left-10 text-xl animate-bounce" style={{ animationDelay: '0.2s' }}>✨</span>
                    <span className="absolute -bottom-1 right-10 text-xl animate-bounce" style={{ animationDelay: '0.4s' }}>🥳</span>
                  </>
                )}
                <p
                  key={display + phase}
                  className={`relative px-4 text-center text-xl font-extrabold break-words leading-tight
                    ${phase === 'done'
                      ? 'text-transparent bg-clip-text bg-gradient-to-r from-fuchsia-600 to-pink-600 dark:from-fuchsia-400 dark:to-pink-400 animate-[pulse_1s_ease-in-out_infinite]'
                      : phase === 'spinning'
                      ? 'text-slate-700 dark:text-slate-100'
                      : 'text-slate-400 dark:text-slate-500'
                    }`}
                >
                  {phase === 'idle' ? 'Sẵn sàng quay?' : display}
                </p>
              </div>

              <p className="mt-3 text-center text-xs text-slate-400 dark:text-slate-500">
                {voted.length > 0
                  ? `${pool.length} quán · ${totalVotes} vote — tỷ lệ tăng theo vote`
                  : `${pool.length} quán · chưa ai vote — quay đều`}
              </p>

              {phase === 'done' && winner && (
                <div className="mt-4 p-3 rounded-2xl bg-teal-50 dark:bg-teal-900/30 border border-teal-100 dark:border-teal-800/50">
                  <div className="flex items-start gap-2">
                    <Sparkles className="w-4 h-4 text-teal-500 flex-shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold uppercase tracking-widest text-teal-600 dark:text-teal-400">Hôm nay ăn</p>
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 mt-0.5 break-words">{winner.name}</p>
                      {winner.note && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 break-words">{winner.note}</p>
                      )}
                      {winner.voters.length > 0 && (
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                          Vote bởi: {winner.voters.join(', ')}
                        </p>
                      )}
                      <p className="text-[11px] text-teal-600 dark:text-teal-400 mt-1 font-medium">
                        ✓ Đã lưu — mọi người sẽ thấy kết quả này.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {saveError && (
                <div className="mt-3 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800/50 text-xs font-medium text-amber-700 dark:text-amber-300">
                  {saveError}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer actions */}
        <div className="px-4 pb-4 flex gap-2 justify-end">
          {pool.length > 0 && phase !== 'spinning' && (
            <button
              type="button"
              onClick={spin}
              className="inline-flex items-center gap-1.5 bg-gradient-to-r from-fuchsia-500 to-pink-500 hover:from-fuchsia-600 hover:to-pink-600 text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition-all duration-200 cursor-pointer shadow-md shadow-pink-200 dark:shadow-pink-900/40 hover:shadow-pink-300 hover:-translate-y-0.5"
            >
              {phase === 'done' ? <><Dice5 className="w-4 h-4" />Quay lại</> : <><ChevronRight className="w-4 h-4" />Bắt đầu quay</>}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
