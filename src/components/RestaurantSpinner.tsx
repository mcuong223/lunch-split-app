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
  addRestaurantDownvote,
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
  upvoteMana: number    // ngân sách mana upvote / người / ngày
  downvoteMana: number  // ngân sách mana downvote / người / ngày
}

const inputCls = 'w-full border-2 border-slate-100 dark:border-slate-600 hover:border-teal-200 dark:hover:border-teal-600 focus:border-teal-400 dark:focus:border-teal-500 rounded-xl px-3 py-2 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-300 dark:placeholder:text-slate-500 bg-slate-50/50 dark:bg-slate-700/50 focus:bg-white dark:focus:bg-slate-700 transition-all duration-150 focus:outline-none'

// Factory: trả về bộ helper (manaOf, upManaOf, downManaOf) cho 1 snapshot
// items + ngân sách. Mỗi người có ngân sách cố định, chia đều cho các quán họ
// vote → upManaOf('Cường') = upvoteMana / tổng-số-quán-Cường-đã-up.
// mana_quán = max(0, Σ up_mana − Σ down_mana)
type ManaFn = (r: RestaurantWithVotes) => number
type PerVoterManaFn = (voter: string) => number

interface ManaHelpers {
  manaOf: ManaFn
  upManaOf: PerVoterManaFn
  downManaOf: PerVoterManaFn
}

function makeManaHelpers(
  items: RestaurantWithVotes[],
  upvoteMana: number,
  downvoteMana: number
): ManaHelpers {
  const upCount = new Map<string, number>()
  const downCount = new Map<string, number>()
  for (const r of items) {
    for (const v of r.voters) upCount.set(v, (upCount.get(v) ?? 0) + 1)
    for (const v of r.downvoters) downCount.set(v, (downCount.get(v) ?? 0) + 1)
  }
  // Round tại per-voter level để mana_quán = Σ chip đúng từng mana — tránh lệch
  // do round 2 lần (vd: 3 chip hiển thị 8 nhưng total hiển thị 25 thay vì 24).
  // Mất tối đa ~1 mana/người do rounding — không ảnh hưởng vòng quay.
  const upManaOf: PerVoterManaFn = v => Math.round(upvoteMana / (upCount.get(v) || 1))
  const downManaOf: PerVoterManaFn = v => Math.round(downvoteMana / (downCount.get(v) || 1))
  const manaOf: ManaFn = r => {
    let up = 0
    for (const v of r.voters) up += upManaOf(v)
    let down = 0
    for (const v of r.downvoters) down += downManaOf(v)
    return Math.max(0, up - down)
  }
  return { manaOf, upManaOf, downManaOf }
}

// Weighted pick theo mana. Nếu tổng = 0 → bốc đều.
function pickWeighted(items: RestaurantWithVotes[], manaOf: ManaFn): RestaurantWithVotes {
  const total = items.reduce((s, r) => s + manaOf(r), 0)
  if (total === 0) return items[Math.floor(Math.random() * items.length)]
  let r = Math.random() * total
  for (const item of items) {
    r -= manaOf(item)
    if (r < 0) return item
  }
  return items[items.length - 1]
}

export default function RestaurantSpinner({ today, currentUser, upvoteMana, downvoteMana }: Props) {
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

  const { manaOf, upManaOf, downManaOf } = makeManaHelpers(items, upvoteMana, downvoteMana)

  // Sort: mana desc → upvotes desc → name asc
  const sorted = [...items].sort((a, b) => {
    const ma = manaOf(a), mb = manaOf(b)
    if (mb !== ma) return mb - ma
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

  // Mana / 1 vote của currentUser (hiển thị để biết ảnh hưởng đang bị loãng ra sao)
  const myUpCount = currentUser
    ? items.reduce((s, r) => s + (r.voters.includes(currentUser) ? 1 : 0), 0)
    : 0
  const myDownCount = currentUser
    ? items.reduce((s, r) => s + (r.downvoters.includes(currentUser) ? 1 : 0), 0)
    : 0
  const myUpPer = myUpCount > 0 ? Math.round(upvoteMana / myUpCount) : upvoteMana
  const myDownPer = myDownCount > 0 ? Math.round(downvoteMana / myDownCount) : downvoteMana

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

  async function toggleDownvote(r: RestaurantWithVotes) {
    if (!currentUser) { flashToast('Chọn tên bạn ở góc trên để downvote'); return }
    const downvoted = r.downvoters.includes(currentUser)
    try {
      if (downvoted) await removeRestaurantDownvote(r.id, currentUser, today)
      else await addRestaurantDownvote(r.id, currentUser, today)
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
          {currentUser && (myUpCount > 0 || myDownCount > 0) && (
            <span
              className="text-[11px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0 tabular-nums text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/30"
              title={
                `Bạn: ${myUpCount} upvote (mỗi quán nhận ${myUpPer} mana)` +
                (myDownCount > 0 ? ` · ${myDownCount} downvote (mỗi quán −${myDownPer} mana)` : '')
              }
            >
              Bạn
              {myUpCount > 0 && <> ·&nbsp;↑{myUpPer}</>}
              {myDownCount > 0 && <> ·&nbsp;↓{myDownPer}</>}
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
              <span>Mỗi người có {upvoteMana} mana upvote &amp; {downvoteMana} mana downvote/ngày, chia đều cho quán đã vote.</span>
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
                  mana={manaOf(r)}
                  upManaOf={upManaOf}
                  downManaOf={downManaOf}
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
          manaOf={manaOf}
          today={today}
          currentUser={currentUser}
          onSaved={refetch}
          onClose={() => setSpinOpen(false)}
        />
      )}

      {infoOpen && (
        <InfoModal
          items={items}
          manaOf={manaOf}
          upvoteMana={upvoteMana}
          downvoteMana={downvoteMana}
          onClose={() => setInfoOpen(false)}
        />
      )}
    </section>
  )
}

// ─── Restaurant row ───────────────────────────────────────────────────────────

interface RowProps {
  restaurant: RestaurantWithVotes
  mana: number
  upManaOf: PerVoterManaFn
  downManaOf: PerVoterManaFn
  currentUser: string
  editing: boolean
  onToggleVote: () => void
  onToggleDownvote: () => void
  onStartEdit: () => void
  onCancelEdit: () => void
  onSaved: () => void
  onDeleted: () => void
}

function RestaurantRow({ restaurant, mana, upManaOf, downManaOf, currentUser, editing, onToggleVote, onToggleDownvote, onStartEdit, onCancelEdit, onSaved, onDeleted }: RowProps) {
  const [deleting, setDeleting] = useState(false)
  const voted = Boolean(currentUser) && restaurant.voters.includes(currentUser)
  const downvoted = Boolean(currentUser) && restaurant.downvoters.includes(currentUser)
  const upCount = restaurant.voters.length
  const downCount = restaurant.downvoters.length
  const manaRounded = Math.round(mana)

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
          aria-label={downvoted ? 'Bỏ downvote' : 'Downvote'}
          title={downvoted ? 'Bỏ downvote' : 'Downvote (mana chia đều cho các quán bị downvote)'}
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
              className={`flex-shrink-0 text-[10px] font-bold tabular-nums ${manaRounded > 0 ? 'text-teal-600 dark:text-teal-400' : 'text-slate-400 dark:text-slate-500'}`}
              title="Mana = Σ up_mana − Σ down_mana (min 0). Mỗi người có ngân sách mana chia đều cho quán đã vote."
            >
              {manaRounded} mana
            </span>
          )}
        </div>
        {restaurant.note && (
          <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate">{restaurant.note}</p>
        )}
        {(upCount > 0 || downCount > 0) && (
          <div className="mt-1 flex flex-wrap gap-1">
            {restaurant.voters.map(v => {
              const m = Math.round(upManaOf(v))
              return (
                <span
                  key={`up-${v}`}
                  title={`${v} đóng góp ${m} mana upvote cho quán này`}
                  className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full inline-flex items-center gap-0.5
                    ${v === currentUser
                      ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
                      : 'bg-teal-50 dark:bg-teal-900/30 text-teal-600 dark:text-teal-400'
                    }`}
                >
                  <ArrowUp className="w-2.5 h-2.5" />
                  {v}
                  <span className="ml-0.5 tabular-nums opacity-70">+{m}</span>
                </span>
              )
            })}
            {restaurant.downvoters.map(v => {
              const m = Math.round(downManaOf(v))
              return (
                <span
                  key={`down-${v}`}
                  title={`${v} trừ ${m} mana downvote khỏi quán này`}
                  className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full inline-flex items-center gap-0.5
                    ${v === currentUser
                      ? 'bg-rose-200 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200'
                      : 'bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400'
                    }`}
                >
                  <ArrowDown className="w-2.5 h-2.5" />
                  {v}
                  <span className="ml-0.5 tabular-nums opacity-70">−{m}</span>
                </span>
              )
            })}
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
  manaOf,
  today,
  currentUser,
  onSaved,
  onClose,
}: {
  items: RestaurantWithVotes[]
  manaOf: ManaFn
  today: string
  currentUser: string
  onSaved: () => void
  onClose: () => void
}) {
  // Có quán nào mana > 0 → chỉ quay trong nhóm đó. Tất cả 0 (chưa ai vote hoặc
  // bị downvote triệt tiêu hết) → quay đều toàn bộ.
  const qualified = items.filter(r => manaOf(r) > 0)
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
    const winnerItem = pickWeighted(pool, manaOf)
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

  const totalMana = Math.round(pool.reduce((s, r) => s + manaOf(r), 0))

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
                  ? `${pool.length} quán · ${totalMana} mana — tỷ lệ theo mana`
                  : `${pool.length} quán · không ai có mana — quay đều`}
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

// ─── Info modal (giải thích hệ thống mana + weighted random) ──────────────────

function InfoModal({
  items,
  manaOf,
  upvoteMana,
  downvoteMana,
  onClose,
}: {
  items: RestaurantWithVotes[]
  manaOf: ManaFn
  upvoteMana: number
  downvoteMana: number
  onClose: () => void
}) {
  const hasReal = items.some(r => r.voters.length > 0 || r.downvoters.length > 0)

  // Tính mana cho từng quán — real dùng manaOf, demo tự tính với budget hiện tại.
  let rows: Array<{ name: string; up: number; down: number; mana: number }>
  if (hasReal) {
    rows = items
      .filter(r => r.voters.length > 0 || r.downvoters.length > 0)
      .map(r => ({
        name: r.name,
        up: r.voters.length,
        down: r.downvoters.length,
        mana: manaOf(r),
      }))
  } else {
    const demoItems = [
      { name: 'Quán A', voters: ['Alice', 'Bob', 'Charlie'], downvoters: [] as string[] },
      { name: 'Quán B', voters: ['Alice', 'Charlie'], downvoters: [] as string[] },
      { name: 'Quán C', voters: ['Alice'], downvoters: ['Charlie'] },
    ]
    const upCount = new Map<string, number>()
    const downCount = new Map<string, number>()
    for (const r of demoItems) {
      for (const v of r.voters) upCount.set(v, (upCount.get(v) ?? 0) + 1)
      for (const v of r.downvoters) downCount.set(v, (downCount.get(v) ?? 0) + 1)
    }
    rows = demoItems.map(r => {
      let up = 0, down = 0
      for (const v of r.voters) up += Math.round(upvoteMana / (upCount.get(v) || 1))
      for (const v of r.downvoters) down += Math.round(downvoteMana / (downCount.get(v) || 1))
      return { name: r.name, up: r.voters.length, down: r.downvoters.length, mana: Math.max(0, up - down) }
    })
  }

  rows.sort((a, b) => b.mana - a.mana)
  const totalMana = rows.reduce((s, x) => s + x.mana, 0)
  const maxMana = Math.max(1, ...rows.map(r => r.mana))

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
          {/* Step 1 — budget */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 text-xs font-bold flex items-center justify-center">1</span>
              <p className="font-semibold text-slate-800 dark:text-slate-100">Mỗi người có ngân sách mana / ngày</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="p-3 rounded-xl bg-teal-50 dark:bg-teal-900/20 border border-teal-100 dark:border-teal-800/40 text-center">
                <p className="text-[10px] uppercase tracking-widest font-bold text-teal-600 dark:text-teal-400 flex items-center justify-center gap-0.5">
                  <ArrowUp className="w-3 h-3" />upvote
                </p>
                <p className="text-xl font-extrabold text-teal-700 dark:text-teal-300 tabular-nums mt-0.5">{upvoteMana}</p>
                <p className="text-[10px] text-teal-600/70 dark:text-teal-500">mana / ngày</p>
              </div>
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-900/20 border border-rose-100 dark:border-rose-800/40 text-center">
                <p className="text-[10px] uppercase tracking-widest font-bold text-rose-600 dark:text-rose-400 flex items-center justify-center gap-0.5">
                  <ArrowDown className="w-3 h-3" />downvote
                </p>
                <p className="text-xl font-extrabold text-rose-700 dark:text-rose-300 tabular-nums mt-0.5">{downvoteMana}</p>
                <p className="text-[10px] text-rose-600/70 dark:text-rose-500">mana / ngày</p>
              </div>
            </div>
          </div>

          {/* Step 2 — dilution */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 text-xs font-bold flex items-center justify-center">2</span>
              <p className="font-semibold text-slate-800 dark:text-slate-100">Vote nhiều quán = chia loãng</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-700/40 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span>Upvote 1 quán</span>
                <span className="font-bold tabular-nums text-teal-600 dark:text-teal-400">quán đó nhận {upvoteMana} mana</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Upvote 2 quán</span>
                <span className="font-bold tabular-nums text-teal-600 dark:text-teal-400">mỗi quán nhận {Math.round(upvoteMana / 2)} mana</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Upvote 4 quán</span>
                <span className="font-bold tabular-nums text-teal-600 dark:text-teal-400">mỗi quán nhận {Math.round(upvoteMana / 4)} mana</span>
              </div>
              <p className="pt-1 text-[11px] text-slate-500 dark:text-slate-400 italic">
                → Vote rải tay = ảnh hưởng từng quán ít đi. Downvote tương tự với {downvoteMana} mana.
              </p>
            </div>
            <div className="mt-2 flex items-center justify-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-700/50 font-mono text-xs text-slate-600 dark:text-slate-300">
              <span>mana_quán</span>
              <span className="text-slate-400">=</span>
              <span>max(0, Σ ↑mana − Σ ↓mana)</span>
            </div>
          </div>

          {/* Step 3 — mana per restaurant */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 text-xs font-bold flex items-center justify-center">3</span>
              <p className="font-semibold text-slate-800 dark:text-slate-100">Mana của từng quán</p>
            </div>
            <div className="space-y-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-700/40">
              {rows.map(x => {
                const barPct = (x.mana / maxMana) * 100
                return (
                  <div key={x.name} className="flex items-center gap-2 text-xs">
                    <div className="w-24 min-w-0">
                      <p className="truncate font-semibold text-slate-700 dark:text-slate-200">{x.name}</p>
                      <p className="text-[10px] tabular-nums text-slate-400 dark:text-slate-500">
                        <span className="text-teal-600 dark:text-teal-400">↑{x.up}</span>
                        <span className="mx-0.5">·</span>
                        <span className="text-rose-500">↓{x.down}</span>
                      </p>
                    </div>
                    <div className="flex-1 h-5 rounded-full bg-white dark:bg-slate-800 overflow-hidden border border-slate-200 dark:border-slate-600">
                      {x.mana > 0 ? (
                        <div
                          className="h-full bg-gradient-to-r from-teal-400 to-teal-500"
                          style={{ width: `${barPct}%` }}
                        />
                      ) : (
                        <div className="h-full flex items-center justify-center text-[10px] italic text-slate-400">loại</div>
                      )}
                    </div>
                    <span className={`text-xs font-bold tabular-nums w-14 text-right ${x.mana > 0 ? 'text-slate-700 dark:text-slate-200' : 'text-slate-400'}`}>
                      {Math.round(x.mana)} mana
                    </span>
                  </div>
                )
              })}
              <div className="pt-2 mt-2 border-t border-slate-200 dark:border-slate-600 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Tổng thùng</span>
                <span className="font-bold tabular-nums text-teal-600 dark:text-teal-400">{Math.round(totalMana)} mana</span>
              </div>
            </div>
          </div>

          {/* Step 4 — probability */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 text-xs font-bold flex items-center justify-center">4</span>
              <p className="font-semibold text-slate-800 dark:text-slate-100">Random bốc mana → quán đó thắng</p>
            </div>
            {totalMana > 0 ? (
              <div className="space-y-1.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-700/40">
                {rows.filter(x => x.mana > 0).map(x => {
                  const pct = Math.round((x.mana / totalMana) * 100)
                  return (
                    <div key={x.name} className="flex items-center gap-2 text-xs">
                      <span className="w-24 truncate text-slate-700 dark:text-slate-200">{x.name}</span>
                      <div className="flex-1 h-5 rounded-full bg-white dark:bg-slate-800 overflow-hidden border border-slate-200 dark:border-slate-600">
                        <div
                          className="h-full bg-gradient-to-r from-fuchsia-400 to-pink-500 flex items-center justify-end pr-1.5"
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
                Không có mana nào → quay đều toàn bộ danh sách.
              </p>
            )}
          </div>

          {/* Rules recap */}
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800/40">
            <p className="text-xs font-semibold text-amber-800 dark:text-amber-300 mb-1">Luật vote</p>
            <ul className="text-xs text-amber-700 dark:text-amber-400 space-y-0.5 list-disc list-inside">
              <li>Không giới hạn số quán vote — nhưng vote nhiều = mana loãng đều.</li>
              <li>Mỗi quán chỉ 1 upvote + 1 downvote từ mỗi người / ngày.</li>
              <li>Nếu không có mana nào (chưa vote hoặc down triệt tiêu hết) → quay đều.</li>
              <li>Kết quả quay lưu theo ngày, mọi người cùng thấy một kết quả.</li>
            </ul>
          </div>

          <p className="text-[11px] text-center text-slate-400 dark:text-slate-500 italic">
            {hasReal ? 'Dữ liệu minh hoạ lấy từ vote hôm nay.' : 'Ví dụ: Alice vote 3 quán, Bob vote 1 quán, Charlie vote 2 + down 1.'}
          </p>
        </div>
      </div>
    </div>
  )
}
