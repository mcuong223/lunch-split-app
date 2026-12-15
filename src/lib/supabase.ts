import { createClient } from '@supabase/supabase-js'
import type { Member, Dish, DebtGroup, MemberSpending, Restaurant, RestaurantWithVotes, SpinResult } from '../types'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// ─── Meals ────────────────────────────────────────────────────────────────────

export async function generateMealName(date: string): Promise<string> {
  const { count } = await supabase
    .from('meals')
    .select('*', { count: 'exact', head: true })
    .eq('date', date)

  const [year, month, day] = date.split('-')
  const label = `${day}/${month}/${year}`
  if (!count || count === 0) return label
  return `${label} - ${String(count + 1).padStart(2, '0')}`
}

export async function deleteMeal(mealId: string): Promise<void> {
  const { error } = await supabase.from('meals').delete().eq('id', mealId)
  if (error) throw error
}

export async function markPaid(participantId: string) {
  const { error } = await supabase
    .from('meal_participants')
    .update({ is_paid: true, paid_at: new Date().toISOString() })
    .eq('id', participantId)
  if (error) throw error
}

export async function markUnpaid(participantId: string) {
  const { error } = await supabase
    .from('meal_participants')
    .update({ is_paid: false, paid_at: null })
    .eq('id', participantId)
  if (error) throw error
}

// ─── Members ──────────────────────────────────────────────────────────────────

export async function createMember(name: string): Promise<Member> {
  const { data, error } = await supabase
    .from('members')
    .insert({ name: name.trim() })
    .select()
    .single()
  if (error) throw error
  return data as Member
}

export async function updateMember(
  id: string,
  updates: Partial<Pick<Member, 'momo_phone' | 'qr_image_url' | 'is_active'>>
): Promise<void> {
  const { error } = await supabase.from('members').update(updates).eq('id', id)
  if (error) throw error
}

// Đổi tên phải đi qua RPC để cập nhật luôn tên trong meals/participants/votes
export async function renameMember(id: string, newName: string): Promise<void> {
  const { error } = await supabase.rpc('rename_member', { p_id: id, p_new_name: newName.trim() })
  if (error) throw error
}

export async function deleteMember(id: string): Promise<void> {
  const { error } = await supabase.from('members').delete().eq('id', id)
  if (error) throw error
}

// ─── Dishes ───────────────────────────────────────────────────────────────────

export async function fetchDishes(): Promise<Dish[]> {
  const { data } = await supabase.from('dishes').select('*').order('name')
  return (data as Dish[]) ?? []
}

export async function upsertDishPrice(
  entries: Array<{ name: string; latest_price: number }>
): Promise<void> {
  if (entries.length === 0) return
  const { error } = await supabase
    .from('dishes')
    .upsert(entries, { onConflict: 'name' })
  if (error) throw error
}

// ─── Debts ────────────────────────────────────────────────────────────────────

export async function fetchUnpaidDebts(): Promise<DebtGroup[]> {
  const { data, error } = await supabase
    .from('meal_participants')
    .select('id, name, amount_owed, meals!inner(id, name, date, payer_name)')
    .eq('is_paid', false)
    .gt('amount_owed', 0)
  if (error) throw error

  const map = new Map<string, DebtGroup>()
  for (const row of (data ?? []) as any[]) {
    const debtor: string = row.name
    const creditor: string = row.meals.payer_name
    if (debtor === creditor) continue
    const key = `${debtor}||${creditor}`
    if (!map.has(key)) map.set(key, { debtor, creditor, total: 0, items: [] })
    const g = map.get(key)!
    g.total += row.amount_owed
    g.items.push({
      participantId: row.id,
      mealName: row.meals.name,
      mealDate: row.meals.date,
      amount: row.amount_owed,
    })
  }
  return Array.from(map.values())
}

export async function fetchMemberSpending(): Promise<MemberSpending[]> {
  const { data, error } = await supabase
    .from('meal_participants')
    .select('name, amount_owed, meals!inner(date)')
    .gt('amount_owed', 0)
  if (error) throw error

  const map = new Map<string, MemberSpending>()
  for (const row of (data ?? []) as any[]) {
    const mealDate: string = row.meals.date
    const current = map.get(row.name)
    if (current) {
      current.total += row.amount_owed
      current.mealCount += 1
      if (mealDate < current.firstMealDate) current.firstMealDate = mealDate
    } else {
      map.set(row.name, {
        name: row.name,
        total: row.amount_owed,
        mealCount: 1,
        firstMealDate: mealDate,
      })
    }
  }
  return Array.from(map.values()).sort((a, b) => b.total - a.total)
}

export async function markPaidBulk(participantIds: string[]): Promise<void> {
  if (participantIds.length === 0) return
  const { error } = await supabase
    .from('meal_participants')
    .update({ is_paid: true, paid_at: new Date().toISOString() })
    .in('id', participantIds)
  if (error) throw error
}

// ─── Restaurants (vòng quay chọn quán) ────────────────────────────────────────

export async function fetchRestaurantsWithVotes(voteDate: string): Promise<RestaurantWithVotes[]> {
  const [restaurantsRes, votesRes, downvotesRes] = await Promise.all([
    supabase.from('restaurants').select('*').order('name', { ascending: true }),
    supabase.from('restaurant_votes').select('restaurant_id, voter_name').eq('vote_date', voteDate),
    supabase.from('restaurant_downvotes').select('restaurant_id, voter_name').eq('vote_date', voteDate),
  ])
  if (restaurantsRes.error) throw restaurantsRes.error
  if (votesRes.error) throw votesRes.error
  if (downvotesRes.error) throw downvotesRes.error

  const upMap = new Map<string, string[]>()
  for (const v of (votesRes.data ?? []) as Array<{ restaurant_id: string; voter_name: string }>) {
    const list = upMap.get(v.restaurant_id) ?? []
    list.push(v.voter_name)
    upMap.set(v.restaurant_id, list)
  }

  const downMap = new Map<string, string[]>()
  for (const v of (downvotesRes.data ?? []) as Array<{ restaurant_id: string; voter_name: string }>) {
    const list = downMap.get(v.restaurant_id) ?? []
    list.push(v.voter_name)
    downMap.set(v.restaurant_id, list)
  }

  return ((restaurantsRes.data as Restaurant[]) ?? []).map(r => ({
    ...r,
    voters: upMap.get(r.id) ?? [],
    downvoters: downMap.get(r.id) ?? [],
  }))
}

export async function createRestaurant(name: string, note: string | null): Promise<Restaurant> {
  const { data, error } = await supabase
    .from('restaurants')
    .insert({ name: name.trim(), note: note?.trim() || null })
    .select()
    .single()
  if (error) throw error
  return data as Restaurant
}

export async function updateRestaurant(
  id: string,
  updates: Partial<Pick<Restaurant, 'name' | 'note'>>
): Promise<void> {
  const patch: Record<string, unknown> = {}
  if (updates.name !== undefined) patch.name = updates.name.trim()
  if (updates.note !== undefined) patch.note = updates.note?.trim() || null
  const { error } = await supabase.from('restaurants').update(patch).eq('id', id)
  if (error) throw error
}

export async function deleteRestaurant(id: string): Promise<void> {
  const { error } = await supabase.from('restaurants').delete().eq('id', id)
  if (error) throw error
}

export async function addRestaurantVote(
  restaurantId: string,
  voterName: string,
  voteDate: string
): Promise<void> {
  const { error } = await supabase
    .from('restaurant_votes')
    .insert({ restaurant_id: restaurantId, voter_name: voterName, vote_date: voteDate })
  if (error && error.code !== '23505') throw error  // ignore duplicate
}

export async function removeRestaurantVote(
  restaurantId: string,
  voterName: string,
  voteDate: string
): Promise<void> {
  const { error } = await supabase
    .from('restaurant_votes')
    .delete()
    .eq('restaurant_id', restaurantId)
    .eq('voter_name', voterName)
    .eq('vote_date', voteDate)
  if (error) throw error
}

export async function setRestaurantDownvote(
  restaurantId: string,
  voterName: string,
  voteDate: string
): Promise<void> {
  // PK = (voter_name, vote_date) — upsert tự động chuyển downvote sang quán khác.
  const { error } = await supabase
    .from('restaurant_downvotes')
    .upsert(
      { voter_name: voterName, vote_date: voteDate, restaurant_id: restaurantId },
      { onConflict: 'voter_name,vote_date' }
    )
  if (error) throw error
}

export async function removeRestaurantDownvote(
  voterName: string,
  voteDate: string
): Promise<void> {
  const { error } = await supabase
    .from('restaurant_downvotes')
    .delete()
    .eq('voter_name', voterName)
    .eq('vote_date', voteDate)
  if (error) throw error
}

export async function fetchSpinResult(voteDate: string): Promise<SpinResult | null> {
  const { data, error } = await supabase
    .from('restaurant_spin_results')
    .select('restaurant_id, spun_by, spun_at, restaurants!inner(name, note)')
    .eq('vote_date', voteDate)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  const row = data as unknown as {
    restaurant_id: string
    spun_by: string
    spun_at: string
    restaurants: { name: string; note: string | null }
  }
  return {
    restaurant_id: row.restaurant_id,
    restaurant_name: row.restaurants.name,
    restaurant_note: row.restaurants.note,
    spun_by: row.spun_by,
    spun_at: row.spun_at,
  }
}

export async function saveSpinResult(
  voteDate: string,
  restaurantId: string,
  spunBy: string
): Promise<void> {
  const { error } = await supabase
    .from('restaurant_spin_results')
    .upsert(
      {
        vote_date: voteDate,
        restaurant_id: restaurantId,
        spun_by: spunBy,
        spun_at: new Date().toISOString(),
      },
      { onConflict: 'vote_date' }
    )
  if (error) throw error
}

// ─── Storage ──────────────────────────────────────────────────────────────────

export async function uploadQrCode(memberId: string, file: File): Promise<string> {
  const ext = file.name.split('.').pop() ?? 'png'
  const path = `${memberId}.${ext}`
  const { error } = await supabase.storage
    .from('qr-codes')
    .upload(path, file, { upsert: true, contentType: file.type })
  if (error) throw error
  const { data } = supabase.storage.from('qr-codes').getPublicUrl(path)
  // Cache-bust so updated QR shows immediately
  return `${data.publicUrl}?t=${Date.now()}`
}

// ─── App settings ─────────────────────────────────────────────────────────────

export async function getSetting(key: string): Promise<string | null> {
  const { data } = await supabase
    .from('app_settings')
    .select('value')
    .eq('key', key)
    .maybeSingle()
  return data?.value ?? null
}

export async function setSetting(key: string, value: string): Promise<void> {
  const { error } = await supabase
    .from('app_settings')
    .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' })
  if (error) throw error
}

export async function clearSetting(key: string): Promise<void> {
  const { error } = await supabase.from('app_settings').delete().eq('key', key)
  if (error) throw error
}
