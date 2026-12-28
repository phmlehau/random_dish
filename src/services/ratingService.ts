import { onValue, ref, set, Unsubscribe } from 'firebase/database'
import { FoodPlace } from '../types'
import { getChatDatabase } from './chatService'

export interface CoupleRating {
  placeId: string
  placeName: string
  stars: number // 1..5
  note?: string
  ratedBy: string
  updatedAt: number
}

const STORAGE_RATINGS_KEY = 'chon_mon_couple_ratings_v1'

function safeKey(placeId: string): string {
  return placeId.replace(/[.#$/[\]]/g, '_')
}

export function loadLocalRatings(): Record<string, CoupleRating> {
  try {
    const raw = localStorage.getItem(STORAGE_RATINGS_KEY)
    return raw ? (JSON.parse(raw) as Record<string, CoupleRating>) : {}
  } catch {
    return {}
  }
}

export function saveLocalRatings(map: Record<string, CoupleRating>): void {
  try {
    localStorage.setItem(STORAGE_RATINGS_KEY, JSON.stringify(map))
  } catch {
    // ignore
  }
}

export function subscribeCoupleRatings(
  cb: (ratings: Record<string, CoupleRating>) => void
): Unsubscribe {
  const db = getChatDatabase()
  if (!db) {
    cb(loadLocalRatings())
    return () => undefined
  }
  return onValue(ref(db, 'coupleRatings'), (snap) => {
    const val = snap.val() as Record<string, CoupleRating> | null
    const merged: Record<string, CoupleRating> = { ...loadLocalRatings() }
    if (val) {
      Object.values(val).forEach((item) => {
        if (item && item.placeId) {
          merged[item.placeId] = item
        }
      })
    }
    saveLocalRatings(merged)
    cb(merged)
  })
}

export async function saveCoupleRating(rating: CoupleRating): Promise<void> {
  const local = loadLocalRatings()
  local[rating.placeId] = rating
  saveLocalRatings(local)

  const db = getChatDatabase()
  if (!db) return
  await set(ref(db, `coupleRatings/${safeKey(rating.placeId)}`), rating)
}

export function buildShopeeFoodReviewUrl(place: Pick<FoodPlace, 'name' | 'area'>): string {
  const q = `site:shopeefood.vn ${place.name} ${place.area || ''}`.trim()
  return `https://www.google.com/search?q=${encodeURIComponent(q)}`
}

export function buildGrabFoodReviewUrl(place: Pick<FoodPlace, 'name' | 'area'>): string {
  const q = `site:food.grab.com ${place.name} ${place.area || ''}`.trim()
  return `https://www.google.com/search?q=${encodeURIComponent(q)}`
}
