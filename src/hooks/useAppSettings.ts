import { useEffect, useState, useCallback } from 'react'
import { getSetting } from '../lib/supabase'

export const UPVOTE_MANA_KEY = 'restaurant_upvote_mana'
export const DOWNVOTE_MANA_KEY = 'restaurant_downvote_mana'
export const DEFAULT_UPVOTE_MANA = 100
export const DEFAULT_DOWNVOTE_MANA = 30

function parsePositive(v: string | null, fallback: number): number {
  if (!v) return fallback
  const n = parseInt(v, 10)
  return Number.isFinite(n) && n > 0 ? n : fallback
}

export function useManaBudgets() {
  const [upvoteMana, setUpvoteMana] = useState<number>(DEFAULT_UPVOTE_MANA)
  const [downvoteMana, setDownvoteMana] = useState<number>(DEFAULT_DOWNVOTE_MANA)

  const refetch = useCallback(async () => {
    const [u, d] = await Promise.all([
      getSetting(UPVOTE_MANA_KEY),
      getSetting(DOWNVOTE_MANA_KEY),
    ])
    setUpvoteMana(parsePositive(u, DEFAULT_UPVOTE_MANA))
    setDownvoteMana(parsePositive(d, DEFAULT_DOWNVOTE_MANA))
  }, [])

  useEffect(() => { refetch() }, [refetch])

  return { upvoteMana, downvoteMana, refetch }
}
