import { useMemo, useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { monthlyAverage, formatMonthly, formatFirstDate } from '../lib/spendingStats'
import type { DebtGroup, MemberSpending } from '../types'
import MemberName from './MemberName'

interface Props {
  groups: DebtGroup[]
  spending: MemberSpending[]
  currentUser?: string
}

type Tab = 'debtor' | 'creditor' | 'spender'

interface Entry {
  name: string
  total: number
  count: number
  countLabel: string
}

function aggregate(groups: DebtGroup[], key: 'debtor' | 'creditor'): Entry[] {
  const map = new Map<string, Entry>()
  for (const g of groups) {
    const name = g[key]
    const current = map.get(name)
    if (current) {
      current.total += g.total
      current.count += 1
    } else {
      map.set(name, { name, total: g.total, count: 1, countLabel: '' })
    }
  }
  const entries = Array.from(map.values())
  for (const e of entries) e.countLabel = `${e.count} khoản`
  return entries.sort((a, b) => b.total - a.total)
}

function spendingToEntries(spending: MemberSpending[]): Entry[] {
  return spending
    .map(s => ({
      name: s.name,
      total: s.total,
      count: s.mealCount,
      countLabel: `${s.mealCount} bữa · ~${formatMonthly(monthlyAverage(s))} · từ ${formatFirstDate(s.firstMealDate)}`,
    }))
    .sort((a, b) => b.total - a.total)
}

function medalFor(rank: number): string | null {
  if (rank === 0) return '🥇'
  if (rank === 1) return '🥈'
  if (rank === 2) return '🥉'
  return null
}

function Leaderboard({
  entries,
  variant,
  currentUser,
}: {
  entries: Entry[]
  variant: Tab
  currentUser?: string
}) {
  if (entries.length === 0) {
    return (
      <div className="px-4 py-6 text-center text-sm text-slate-400 dark:text-slate-500">
        Chưa có ai trong bảng
      </div>
    )
  }

  const maxTotal = entries[0].total
  const accent =
    variant === 'debtor'
      ? {
          bar: 'from-rose-400 to-rose-500 dark:from-rose-500 dark:to-rose-600',
          amount: 'text-rose-600 dark:text-rose-400',
        }
      : variant === 'creditor'
      ? {
          bar: 'from-teal-400 to-teal-500 dark:from-teal-500 dark:to-teal-600',
          amount: 'text-teal-600 dark:text-teal-400',
        }
      : {
          bar: 'from-amber-400 to-amber-500 dark:from-amber-500 dark:to-amber-600',
          amount: 'text-amber-600 dark:text-amber-400',
        }

  return (
    <ol className="p-1">
      {entries.map((e, i) => {
        const medal = medalFor(i)
        const pct = maxTotal > 0 ? Math.max(6, Math.round((e.total / maxTotal) * 100)) : 0
        const isMe = currentUser && e.name === currentUser
        return (
          <li
            key={e.name}
            className={`relative px-3 py-2 rounded-xl overflow-hidden ${isMe ? 'bg-amber-50/60 dark:bg-amber-900/15 ring-1 ring-amber-200/70 dark:ring-amber-700/40' : ''}`}
          >
            {/* Progress bar */}
            <div
              aria-hidden="true"
              className={`absolute inset-y-0 left-0 bg-gradient-to-r ${accent.bar} opacity-10 dark:opacity-20`}
              style={{ width: `${pct}%` }}
            />
            <div className="relative flex items-center gap-2.5">
              <span
                className={`flex-shrink-0 w-7 h-7 flex items-center justify-center text-sm font-bold tabular-nums
                  ${medal
                    ? 'text-base'
                    : 'rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 text-xs'
                  }`}
              >
                {medal ?? i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-200 truncate">
                    <MemberName name={e.name} />
                  </span>
                  {isMe && (
                    <span className="text-[10px] font-bold uppercase tracking-wide text-amber-600 dark:text-amber-400 flex-shrink-0">
                      bạn
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 dark:text-slate-500">
                  {e.countLabel}
                </p>
              </div>
              <span className={`text-sm font-bold tabular-nums ${accent.amount}`}>
                {e.total.toLocaleString('vi-VN')}đ
              </span>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export default function HallOfFame({ groups, spending, currentUser }: Props) {
  const [collapsed, setCollapsed] = useState(false)
  const [tab, setTab] = useState<Tab>('debtor')

  const debtors = useMemo(() => aggregate(groups, 'debtor'), [groups])
  const creditors = useMemo(() => aggregate(groups, 'creditor'), [groups])
  const spenders = useMemo(() => spendingToEntries(spending), [spending])

  if (groups.length === 0 && spenders.length === 0) return null

  const entries = tab === 'debtor' ? debtors : tab === 'creditor' ? creditors : spenders

  return (
    <section className="mb-4">
      <button
        type="button"
        onClick={() => setCollapsed(v => !v)}
        className="w-full flex items-center justify-between px-1 py-2 cursor-pointer group"
      >
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="text-base">🏆</span>
          <span className="text-sm font-bold text-slate-700 dark:text-slate-200">Bảng danh vọng</span>
        </div>
        {collapsed
          ? <ChevronDown className="w-4 h-4 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors" />
          : <ChevronUp className="w-4 h-4 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors" />
        }
      </button>

      {!collapsed && (
        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 overflow-hidden">
          <div className="flex border-b border-slate-100 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setTab('debtor')}
              className={`flex-1 py-2 text-xs font-semibold transition-colors cursor-pointer
                ${tab === 'debtor'
                  ? 'text-rose-600 dark:text-rose-400 border-b-2 border-rose-500'
                  : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'
                }`}
            >
              Top con nợ
            </button>
            <button
              type="button"
              onClick={() => setTab('creditor')}
              className={`flex-1 py-2 text-xs font-semibold transition-colors cursor-pointer
                ${tab === 'creditor'
                  ? 'text-teal-600 dark:text-teal-400 border-b-2 border-teal-500'
                  : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'
                }`}
            >
              Top chủ nợ
            </button>
            <button
              type="button"
              onClick={() => setTab('spender')}
              className={`flex-1 py-2 text-xs font-semibold transition-colors cursor-pointer
                ${tab === 'spender'
                  ? 'text-amber-600 dark:text-amber-400 border-b-2 border-amber-500'
                  : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'
                }`}
            >
              Hốc trưởng
            </button>
          </div>

          <Leaderboard entries={entries} variant={tab} currentUser={currentUser} />
        </div>
      )}
    </section>
  )
}
