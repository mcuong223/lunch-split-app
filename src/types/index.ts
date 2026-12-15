export interface Meal {
  id: string
  name: string
  date: string
  payer_name: string
  total_amount: number
  created_at: string
}

export interface MealParticipant {
  id: string
  meal_id: string
  name: string
  dish: string | null
  amount_owed: number
  is_paid: boolean
  paid_at: string | null
  created_at: string
}

export interface MealWithParticipants extends Meal {
  meal_participants: MealParticipant[]
}

export interface Member {
  id: string
  name: string
  momo_phone: string | null
  qr_image_url: string | null
  is_active: boolean
  created_at: string
}

export interface Dish {
  id: string
  name: string
  latest_price: number  // full VND, e.g. 35000
  updated_at: string
}

export interface MemberSpending {
  name: string
  total: number  // full VND, sum of amount_owed across all meal_participants
  mealCount: number
  firstMealDate: string  // YYYY-MM-DD, earliest meal date this member joined
}

export interface Restaurant {
  id: string
  name: string
  note: string | null
  created_at: string
}

export interface RestaurantWithVotes extends Restaurant {
  voters: string[]      // tên người đã upvote trong vote_date
  downvoters: string[]  // tên người đã downvote trong vote_date
}

export interface SpinResult {
  restaurant_id: string
  restaurant_name: string
  restaurant_note: string | null
  spun_by: string
  spun_at: string  // ISO timestamp
}

export interface DebtGroup {
  debtor: string
  creditor: string
  total: number  // full VND
  items: Array<{
    participantId: string
    mealName: string
    mealDate: string
    amount: number
  }>
}
