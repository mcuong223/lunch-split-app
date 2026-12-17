import { useEffect, useState, useCallback } from 'react'
import { getSetting } from '../lib/supabase'

const UPVOTE_LIMIT_KEY = 'restaurant_upvote_limit'

export { UPVOTE_LIMIT_KEY }

// Null = không giới hạn (chưa set hoặc giá trị không hợp lệ).
export function useUpvoteLimit() {
  const [limit, setLimit] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)

  const refetch = useCallback(async () => {
    const v = await getSetting(UPVOTE_LIMIT_KEY)
    const n = v ? parseInt(v, 10) : NaN
    setLimit(Number.isFinite(n) && n > 0 ? n : null)
    setLoading(false)
  }, [])

  useEffect(() => { refetch() }, [refetch])

  return { limit, loading, refetch }
}
