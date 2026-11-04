import { useState, useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Smartphone } from 'lucide-react'
import type { Member } from '../types'

// Module-level cache so every <MemberName> reads members synchronously, with no per-instance fetching.
let byName = new Map<string, Member>()
const listeners = new Set<() => void>()

export function primeMemberCache(members: Member[]) {
  byName = new Map(members.map(m => [m.name.toLowerCase(), m]))
  // Warm the browser image cache so the QR is instant on first hover
  members.forEach(m => { if (m.qr_image_url) new Image().src = m.qr_image_url })
  listeners.forEach(l => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => { listeners.delete(l) }
}

const getMember = (name: string) => byName.get(name.toLowerCase())

interface Props {
  name: string
  className?: string
  children?: ReactNode
}

export default function MemberName({ name, className, children }: Props) {
  // Subscribing to the Map identity re-renders when the cache is replaced
  useSyncExternalStore(subscribe, () => byName)
  const member = getMember(name)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)

  if (!member) return <span className={className}>{children ?? name}</span>

  function show(e: React.MouseEvent<HTMLElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    setPos({ x: Math.min(r.left, window.innerWidth - 176), y: r.bottom + 6 })
  }

  return (
    <span className={className} onMouseEnter={show} onMouseLeave={() => setPos(null)}>
      {children ?? name}
      {pos && createPortal(
        <div
          style={{ left: Math.max(8, pos.x), top: pos.y }}
          className="fixed z-[100] w-40 p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-lg pointer-events-none text-left"
        >
          <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">{member.name}</div>
          <div className="mt-1 flex items-center gap-1 text-[11px] text-pink-600 dark:text-pink-400">
            <Smartphone className="w-3 h-3 flex-shrink-0" />
            {member.momo_phone ?? <span className="italic text-slate-400">Chưa có SĐT MoMo</span>}
          </div>
          {member.qr_image_url && (
            <img src={member.qr_image_url} alt={`QR ${member.name}`} className="mt-2 w-full rounded-lg" />
          )}
        </div>,
        document.body,
      )}
    </span>
  )
}
