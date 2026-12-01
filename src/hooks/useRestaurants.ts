import { useEffect, useState, useCallback } from 'react'
import { fetchRestaurantsWithVotes, fetchSpinResult } from '../lib/supabase'
import type { RestaurantWithVotes, SpinResult } from '../types'

export function useRestaurants(voteDate: string) {
  const [items, setItems] = useState<RestaurantWithVotes[] | null>(null)
  const [spinResult, setSpinResult] = useState<SpinResult | null>(null)

  const refetch = useCallback(async () => {
    const [data, spin] = await Promise.all([
      fetchRestaurantsWithVotes(voteDate),
      fetchSpinResult(voteDate),
    ])
    setItems(data)
    setSpinResult(spin)
  }, [voteDate])

  useEffect(() => { refetch() }, [refetch])

  return { items: items ?? [], spinResult, loading: items === null, refetch }
}
