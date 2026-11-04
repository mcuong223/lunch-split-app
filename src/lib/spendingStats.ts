import type { MemberSpending } from '../types'

const MS_PER_DAY = 1000 * 60 * 60 * 24
const DAYS_PER_MONTH = 30.44

export function monthlyAverage(s: MemberSpending): number {
  const first = new Date(s.firstMealDate + 'T00:00:00')
  const now = new Date()
  const days = Math.max(1, (now.getTime() - first.getTime()) / MS_PER_DAY)
  const months = Math.max(1, days / DAYS_PER_MONTH)
  return Math.round(s.total / months)
}

export function formatMonthly(amount: number): string {
  if (amount >= 1_000_000) {
    const m = amount / 1_000_000
    return `${m >= 10 ? m.toFixed(0) : m.toFixed(1)} tr/tháng`
  }
  if (amount >= 1000) return `${Math.round(amount / 1000)}k/tháng`
  return `${amount}đ/tháng`
}

export function formatFirstDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-')
  return `${d}/${m}/${y}`
}
