import { useEffect, useState, useCallback } from 'react'
import { fetchRestaurantsWithVotes } from '../lib/supabase'
import type { RestaurantWithVotes } from '../types'

export function useRestaurants(voteDate: string) {
  const [items, setItems] = useState<RestaurantWithVotes[] | null>(null)

  const refetch = useCallback(async () => {
    const data = await fetchRestaurantsWithVotes(voteDate)
    setItems(data)
  }, [voteDate])

  useEffect(() => { refetch() }, [refetch])

  return { items: items ?? [], loading: items === null, refetch }
}
