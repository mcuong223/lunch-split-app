import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronUp, ChevronRight, Dice5, Plus, Pencil, Trash2, Check, X, Loader2, Sparkles, ArrowUp, ArrowDown, RefreshCw, Info } from 'lucide-react'
import { useRestaurants } from '../hooks/useRestaurants'
import {
  addRestaurantVote,
  removeRestaurantVote,
  createRestaurant,
  updateRestaurant,
  deleteRestaurant,
  saveSpinResult,
  setRestaurantDownvote,
  removeRestaurantDownvote,
} from '../lib/supabase'
import type { RestaurantWithVotes } from '../types'

function formatSpunAt(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
}

interface Props {
  today: string
  currentUser: string
  upvoteLimit: number | null  // null = không giới hạn
}

const inputCls = 'w-full border-2 border-slate-100 dark:border-slate-600 hover:border-teal-200 dark:hover:border-teal-600 focus:border-teal-400 dark:focus:border-teal-500 rounded-xl px-3 py-2 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-300 dark:placeholder:text-slate-500 bg-slate-50/50 dark:bg-slate-700/50 focus:bg-white dark:focus:bg-slate-700 transition-all duration-150 focus:outline-none'

// Score = max(0, upvotes - downvotes). Dùng làm "số vé" cho weighted random.
function scoreOf(r: RestaurantWithVotes): number {
  return Math.max(0, r.voters.length - r.downvoters.length)
}

// Weighted pick theo score. Nếu tổng score = 0 → bốc đều.
function pickWeighted(items: RestaurantWithVotes[]): RestaurantWithVotes {
  const total = items.reduce((s, r) => s + scoreOf(r), 0)
  if (total === 0) return items[Math.floor(Math.random() * items.length)]
  let r = Math.random() * total
  for (const item of items) {
    r -= scoreOf(item)
    if (r < 0) return item
  }
  return items[items.length - 1]
}

export default function RestaurantSpinner({ today, currentUser, upvoteLimit }: Props) {
  const { items, spinResult, loading, refetch } = useRestaurants(today)
  const [collapsed, setCollapsed] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [spinOpen, setSpinOpen] = useState(false)
  const [infoOpen, setInfoOpen] = useState(false)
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

  // Sort: score desc → upvotes desc → name asc
  const sorted = [...items].sort((a, b) => {
    const sa = scoreOf(a), sb = scoreOf(b)
    if (sb !== sa) return sb - sa
    if (b.voters.length !== a.voters.length) return b.voters.length - a.voters.length
    return a.name.localeCompare(b.name, 'vi')
  })

  const totalVotes = items.reduce((s, r) => s + r.voters.length, 0)
  const totalDownvotes = items.reduce((s, r) => s + r.downvoters.length, 0)
  const voterCount = (() => {
    const s = new Set<string>()
    for (const r of items) {
      for (const v of r.voters) s.add(v)
      for (const v of r.downvoters) s.add(v)
    }
    return s.size
  })()
  const canSpin = items.length >= 2

  const myUpvoteCount = currentUser
    ? items.reduce((s, r) => s + (r.voters.includes(currentUser) ? 1 : 0), 0)
    : 0

  async function toggleVote(r: RestaurantWithVotes) {
    if (!currentUser) { flashToast('Chọn tên bạn ở góc trên để vote'); return }
    const voted = r.voters.includes(currentUser)
    if (!voted && upvoteLimit !== null && myUpvoteCount >= upvoteLimit) {
      flashToast(`Đã đạt giới hạn ${upvoteLimit} upvote/ngày. Bỏ bớt quán khác trước nhé.`)
      return
    }
    try {
      if (voted) await removeRestaurantVote(r.id, currentUser, today)
      else await addRestaurantVote(r.id, currentUser, today)
      refetch()
    } catch {
      flashToast('Có lỗi khi vote, thử lại nhé')
    }
  }

  async function toggleDownvote(r: RestaurantWithVotes) {
    if (!currentUser) { flashToast('Chọn tên bạn ở góc trên để downvote'); return }
    const alreadyHere = r.downvoters.includes(currentUser)
    try {
      if (alreadyHere) {
        await removeRestaurantDownvote(currentUser, today)
      } else {
        // Upsert theo (voter_name, vote_date) — tự chuyển downvote nếu đã có.
        const switching = items.some(x => x.id !== r.id && x.downvoters.includes(currentUser))
        await setRestaurantDownvote(r.id, currentUser, today)
        if (switching) flashToast(`Đã chuyển downvote sang "${r.name}"`)
      }
      refetch()
    } catch {
      flashToast('Có lỗi khi downvote, thử lại nhé')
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
          {voterCount > 0 && (
            <span
              className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 px-2 py-0.5 rounded-full flex-shrink-0"
              title="Số người đã vote (sẽ đi ăn)"
            >
              {voterCount} người
            </span>
          )}
          {totalVotes > 0 && (
            <span className="text-[11px] font-semibold text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-900/30 px-2 py-0.5 rounded-full flex-shrink-0">
              {totalVotes} vote
            </span>
          )}
          {totalDownvotes > 0 && (
            <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/30 px-2 py-0.5 rounded-full flex-shrink-0">
              −{totalDownvotes} vote
            </span>
          )}
          {currentUser && upvoteLimit !== null && (
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0 tabular-nums
                ${myUpvoteCount >= upvoteLimit
                  ? 'text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-900/40'
                  : 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/30'
                }`}
              title={`Bạn đã dùng ${myUpvoteCount}/${upvoteLimit} upvote hôm nay`}
            >
              Bạn {myUpvoteCount}/{upvoteLimit}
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
            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-start gap-1">
              <span>Vote quán muốn hôm nay — quay số ưu tiên quán nhiều vote hơn.</span>
              <button
                type="button"
                onClick={() => setInfoOpen(true)}
                aria-label="Giải thích cách quay số"
                title="Cách quay số"
                className="flex-shrink-0 w-5 h-5 flex items-center justify-center rounded-full text-slate-400 hover:text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-900/30 dark:hover:text-teal-400 transition-colors cursor-pointer"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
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
            <ul className="grid grid-cols-1 sm:grid-cols-2">
              {sorted.map(r => (
                <RestaurantRow
                  key={r.id}
                  restaurant={r}
                  currentUser={currentUser}
                  editing={editingId === r.id}
                  onToggleVote={() => toggleVote(r)}
                  onToggleDownvote={() => toggleDownvote(r)}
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

      {infoOpen && <InfoModal items={items} upvoteLimit={upvoteLimit} onClose={() => setInfoOpen(false)} />}
    </section>
  )
}

// ─── Restaurant row ───────────────────────────────────────────────────────────

interface RowProps {
  restaurant: RestaurantWithVotes
  currentUser: string
  editing: boolean
  onToggleVote: () => void
  onToggleDownvote: () => void
  onStartEdit: () => void
  onCancelEdit: () => void
  onSaved: () => void
  onDeleted: () => void
}

function RestaurantRow({ restaurant, currentUser, editing, onToggleVote, onToggleDownvote, onStartEdit, onCancelEdit, onSaved, onDeleted }: RowProps) {
  const [deleting, setDeleting] = useState(false)
  const voted = Boolean(currentUser) && restaurant.voters.includes(currentUser)
  const downvoted = Boolean(currentUser) && restaurant.downvoters.includes(currentUser)
  const upCount = restaurant.voters.length
  const downCount = restaurant.downvoters.length
  const score = Math.max(0, upCount - downCount)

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
      <li className="p-3 border-b border-slate-100 dark:border-slate-700 sm:col-span-2">
        <EditRestaurantForm restaurant={restaurant} onCancel={onCancelEdit} onSaved={onSaved} />
      </li>
    )
  }

  return (
    <li className="p-3 flex items-start gap-2.5 border-b border-slate-100 dark:border-slate-700 sm:odd:border-r sm:odd:border-r-slate-100 dark:sm:odd:border-r-slate-700">
      <div className="flex flex-col gap-1 flex-shrink-0">
        <button
          type="button"
          onClick={onToggleVote}
          aria-label={voted ? 'Bỏ vote' : 'Vote'}
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-sm font-bold tabular-nums transition-all duration-150 cursor-pointer border
            ${voted
              ? 'bg-gradient-to-r from-teal-500 to-teal-600 text-white border-teal-500 shadow-sm shadow-teal-200 dark:shadow-teal-900 hover:from-teal-600 hover:to-teal-700'
              : 'bg-slate-50 dark:bg-slate-700/50 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-600 hover:bg-teal-50 hover:text-teal-600 hover:border-teal-200 dark:hover:bg-teal-900/30 dark:hover:text-teal-400 dark:hover:border-teal-800'
            }`}
        >
          <ArrowUp className="w-3.5 h-3.5" />
          {upCount}
        </button>
        <button
          type="button"
          onClick={onToggleDownvote}
          aria-label={downvoted ? 'Bỏ downvote' : 'Downvote (1 lần/ngày)'}
          title={downvoted ? 'Bỏ downvote' : 'Downvote (1 lần/ngày)'}
          className={`inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-xs font-bold tabular-nums transition-all duration-150 cursor-pointer border
            ${downvoted
              ? 'bg-rose-500 text-white border-rose-500 shadow-sm shadow-rose-200 dark:shadow-rose-900 hover:bg-rose-600'
              : 'bg-slate-50 dark:bg-slate-700/50 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-600 hover:bg-rose-50 hover:text-rose-500 hover:border-rose-200 dark:hover:bg-rose-900/30 dark:hover:text-rose-400 dark:hover:border-rose-800'
            }`}
        >
          <ArrowDown className="w-3 h-3" />
          {downCount}
        </button>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-1.5 min-w-0">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
            {restaurant.name}
          </p>
          {(upCount > 0 || downCount > 0) && (
            <span
              className={`flex-shrink-0 text-[10px] font-bold tabular-nums ${score > 0 ? 'text-teal-600 dark:text-teal-400' : 'text-slate-400 dark:text-slate-500'}`}
              title="Điểm = upvote − downvote (min 0)"
            >
              {score} vé
            </span>
          )}
        </div>
        {restaurant.note && (
          <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate">{restaurant.note}</p>
        )}
        {(upCount > 0 || downCount > 0) && (
          <div className="mt-1 flex flex-wrap gap-1">
            {restaurant.voters.map(v => (
              <span
                key={`up-${v}`}
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full inline-flex items-center gap-0.5
                  ${v === currentUser
                    ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
                    : 'bg-teal-50 dark:bg-teal-900/30 text-teal-600 dark:text-teal-400'
                  }`}
              >
                <ArrowUp className="w-2.5 h-2.5" />
                {v}
              </span>
            ))}
            {restaurant.downvoters.map(v => (
              <span
                key={`down-${v}`}
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full inline-flex items-center gap-0.5
                  ${v === currentUser
                    ? 'bg-rose-200 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200'
                    : 'bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400'
                  }`}
              >
                <ArrowDown className="w-2.5 h-2.5" />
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
  // Score = max(0, up - down). Có quán nào score > 0 → chỉ quay trong nhóm đó;
  // tất cả 0 (hoặc bị downvote triệt tiêu hết) → quay đều toàn bộ.
  const qualified = items.filter(r => scoreOf(r) > 0)
  const pool = qualified.length > 0 ? qualified : items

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

  const totalScore = pool.reduce((s, r) => s + scoreOf(r), 0)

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
                {qualified.length > 0
                  ? `${pool.length} quán · ${totalScore} vé — tỷ lệ theo số vé`
                  : `${pool.length} quán · không ai có điểm — quay đều`}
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

// ─── Info modal (giải thích weighted random) ──────────────────────────────────

function InfoModal({ items, upvoteLimit, onClose }: { items: RestaurantWithVotes[]; upvoteLimit: number | null; onClose: () => void }) {
  // Sort vé desc → up desc → tên asc. Hiện tất cả quán có vote để tránh
  // dữ liệu minh hoạ lệch với thực tế (không slice).
  const realData = items
    .filter(r => r.voters.length > 0 || r.downvoters.length > 0)
    .map(r => ({ name: r.name, up: r.voters.length, down: r.downvoters.length }))
    .sort((a, b) => {
      const ta = Math.max(0, a.up - a.down)
      const tb = Math.max(0, b.up - b.down)
      if (tb !== ta) return tb - ta
      if (b.up !== a.up) return b.up - a.up
      return a.name.localeCompare(b.name, 'vi')
    })

  const hasReal = realData.length > 0
  const demo = hasReal
    ? realData
    : [
        { name: 'Phúc Lộc Thọ', up: 3, down: 0 },
        { name: 'Hạ Long', up: 2, down: 1 },
        { name: 'Bún Bò',  up: 1, down: 2 },
      ]

  const rows = demo.map(x => ({ ...x, tickets: Math.max(0, x.up - x.down) }))
  const total = rows.reduce((s, x) => s + x.tickets, 0)

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-slate-800 rounded-3xl shadow-2xl max-h-[90vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-700 bg-white/95 dark:bg-slate-800/95 backdrop-blur">
          <div className="flex items-center gap-2">
            <Info className="w-5 h-5 text-teal-500" />
            <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">Vòng quay hoạt động thế nào?</h3>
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

        <div className="p-4 space-y-5 text-sm text-slate-600 dark:text-slate-300">
          {/* Step 1 — formula */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 text-xs font-bold flex items-center justify-center">1</span>
              <p className="font-semibold text-slate-800 dark:text-slate-100">Mỗi quán có "điểm vé"</p>
            </div>
            <div className="flex items-center justify-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-700/50 font-mono text-sm">
              <span>vé</span>
              <span className="text-slate-400">=</span>
              <span>max(0,</span>
              <span className="inline-flex items-center gap-0.5 text-teal-600 dark:text-teal-400 font-bold">
                <ArrowUp className="w-3.5 h-3.5" />up
              </span>
              <span className="text-slate-400">−</span>
              <span className="inline-flex items-center gap-0.5 text-rose-500 font-bold">
                <ArrowDown className="w-3.5 h-3.5" />down
              </span>
              <span>)</span>
            </div>
          </div>

          {/* Step 2 — tickets visualization */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 text-xs font-bold flex items-center justify-center">2</span>
              <p className="font-semibold text-slate-800 dark:text-slate-100">Tất cả vé đổ vào một "thùng"</p>
            </div>
            <div className="space-y-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-700/40">
              {rows.map(x => (
                <div key={x.name} className="flex items-center gap-2 text-xs">
                  <div className="w-24 min-w-0">
                    <p className="truncate font-semibold text-slate-700 dark:text-slate-200">{x.name}</p>
                    <p className="text-[10px] tabular-nums text-slate-400 dark:text-slate-500">
                      <span className="text-teal-600 dark:text-teal-400">↑{x.up}</span>
                      <span className="mx-0.5">·</span>
                      <span className="text-rose-500">↓{x.down}</span>
                    </p>
                  </div>
                  <div className="flex-1 flex items-center flex-wrap gap-0.5 min-h-[20px]">
                    {x.tickets > 0 ? (
                      Array.from({ length: x.tickets }, (_, i) => (
                        <span
                          key={i}
                          aria-hidden="true"
                          className="w-4 h-4 rounded bg-gradient-to-br from-teal-400 to-teal-500 shadow-sm shadow-teal-200 dark:shadow-teal-900"
                        />
                      ))
                    ) : (
                      <span className="text-[10px] italic text-slate-400 dark:text-slate-500">bị loại</span>
                    )}
                  </div>
                  <span className={`text-xs font-bold tabular-nums w-12 text-right ${x.tickets > 0 ? 'text-slate-700 dark:text-slate-200' : 'text-slate-400'}`}>
                    {x.tickets} vé
                  </span>
                </div>
              ))}
              <div className="pt-2 mt-2 border-t border-slate-200 dark:border-slate-600 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Thùng vé</span>
                <span className="font-bold tabular-nums text-teal-600 dark:text-teal-400">{total} vé</span>
              </div>
            </div>
          </div>

          {/* Step 3 — probability bars */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 text-xs font-bold flex items-center justify-center">3</span>
              <p className="font-semibold text-slate-800 dark:text-slate-100">Bốc 1 vé ngẫu nhiên → quán đó thắng</p>
            </div>
            {total > 0 ? (
              <div className="space-y-1.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-700/40">
                {rows.filter(x => x.tickets > 0).map(x => {
                  const pct = Math.round((x.tickets / total) * 100)
                  return (
                    <div key={x.name} className="flex items-center gap-2 text-xs">
                      <span className="w-24 truncate text-slate-700 dark:text-slate-200">{x.name}</span>
                      <div className="flex-1 h-5 rounded-full bg-white dark:bg-slate-800 overflow-hidden border border-slate-200 dark:border-slate-600">
                        <div
                          className="h-full bg-gradient-to-r from-teal-400 to-teal-500 flex items-center justify-end pr-1.5"
                          style={{ width: `${pct}%` }}
                        >
                          {pct >= 20 && <span className="text-[10px] font-bold text-white">{pct}%</span>}
                        </div>
                      </div>
                      {pct < 20 && <span className="text-[10px] font-bold tabular-nums w-8 text-right text-slate-500">{pct}%</span>}
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="p-3 rounded-xl bg-slate-50 dark:bg-slate-700/40 text-xs text-slate-500 dark:text-slate-400 text-center">
                Không có vé nào → quay đều toàn bộ danh sách.
              </p>
            )}
          </div>

          {/* Rules recap */}
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800/40">
            <p className="text-xs font-semibold text-amber-800 dark:text-amber-300 mb-1">Luật vote</p>
            <ul className="text-xs text-amber-700 dark:text-amber-400 space-y-0.5 list-disc list-inside">
              <li>
                Upvote: {upvoteLimit === null
                  ? 'nhiều quán tuỳ ý, mỗi quán 1 lần / ngày.'
                  : <>tối đa <b>{upvoteLimit} quán / ngày</b> cho mỗi người.</>
                }
              </li>
              <li>Downvote: <b>chỉ 1 quán / ngày</b> — bấm sang quán khác sẽ chuyển.</li>
              <li>Kết quả quay lưu theo ngày, mọi người cùng thấy một kết quả.</li>
            </ul>
          </div>

          <p className="text-[11px] text-center text-slate-400 dark:text-slate-500 italic">
            {hasReal ? 'Dữ liệu minh hoạ lấy từ vote hôm nay.' : 'Dữ liệu minh hoạ là ví dụ — khi có vote thật, chỗ này hiện dữ liệu hôm nay.'}
          </p>
        </div>
      </div>
    </div>
  )
}
