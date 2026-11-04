import { useEffect, useState, useCallback } from 'react'
import { fetchMemberSpending } from '../lib/supabase'
import type { MemberSpending } from '../types'

export function useMemberSpending(refreshKey: number) {
  const [entries, setEntries] = useState<MemberSpending[] | null>(null)

  const fetch = useCallback(async () => {
    const data = await fetchMemberSpending()
    setEntries(data)
  }, [])

  useEffect(() => { fetch() }, [fetch, refreshKey])

  return { entries: entries ?? [], loading: entries === null }
}
