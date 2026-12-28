export type FoodCategory =
  | 'nuoc'
  | 'kho'
  | 'lau_nuong'
  | 'han_nhat'
  | 'an_vat'
  | 'au'
  | 'cafe'

export type PriceLevel = 1 | 2 | 3
export type TempType = 'nong' | 'mat' | 'ca_hai'
export type HungerLevel = 'nhe' | 'vua' | 'no_cang'

export interface MenuItem {
  id: string
  name: string
  price: number
  tag?: 'best_seller' | 'must_try' | 'drink' | 'custom'
  description?: string
}

export interface FoodPlace {
  id: string
  name: string
  dishType: string
  category: FoodCategory
  address: string
  area: string
  lat?: number
  lng?: number
  distanceKm?: number
  priceLevel: PriceLevel
  temp: TempType
  hunger: HungerLevel
  vibeTags: string[]
  emoji: string
  accentColor: string
  source: 'map' | 'favorite' | 'curated' | 'street_food'
  isStreetFood?: boolean
  searchKeyword?: string
  googleMapsUrl?: string
  websiteUrl?: string
  note?: string
  openingHours?: string
  menu?: MenuItem[]
}

export interface SelectedArea {
  name: string
  shortName: string
  lat: number
  lng: number
  radiusMeters: number
}

export interface HistoryEntry {
  id: string
  place: FoodPlace
  chosenAt: string
  mode: 'swipe' | 'wheel' | 'mood' | 'manual'
  vetoesUsed: number
  diaryNote?: string
  paidBy?: string
}

export interface SavedLocationSlot {
  key: 'my_home' | 'partner_home' | 'work'
  label: string
  emoji: string
  area: SelectedArea
}

export type AppTab = 'swipe' | 'wheel' | 'mood' | 'chat' | 'favorites'

export interface UserProfile {
  code: string
  name: string
  avatarSticker: string
}

export interface FriendRequest {
  fromCode: string
  fromName: string
  fromAvatar: string
  createdAt: number
}

export interface FriendContact {
  code: string
  name: string
  avatarSticker: string
  roomId: string
  since: number
  lastMessage?: string
  lastAt?: number
}

export interface ChatMessage {
  id: string
  senderCode: string
  senderName: string
  senderAvatar: string
  type: 'text' | 'sticker' | 'place' | 'system'
  text?: string
  stickerUrl?: string
  place?: Pick<FoodPlace, 'id' | 'name' | 'dishType' | 'address' | 'area' | 'emoji' | 'lat' | 'lng' | 'priceLevel' | 'category' | 'googleMapsUrl'>
  createdAt: number
}

export const CATEGORY_META: Record<
  FoodCategory,
  { label: string; emoji: string; color: string; bg: string }
> = {
  nuoc: { label: 'Món nước', emoji: '🍜', color: '#EA580C', bg: '#FFF7ED' },
  kho: { label: 'Cơm & Món khô', emoji: '🍛', color: '#D97706', bg: '#FFFBEB' },
  lau_nuong: { label: 'Lẩu & Nướng', emoji: '🍲', color: '#DC2626', bg: '#FEF2F2' },
  han_nhat: { label: 'Hàn - Nhật - Á', emoji: '🍣', color: '#E11D48', bg: '#FFF1F2' },
  an_vat: { label: 'Ăn vặt & Ốc', emoji: '🥟', color: '#9333EA', bg: '#FAF5FF' },
  au: { label: 'Đồ Âu & Fastfood', emoji: '🍕', color: '#2563EB', bg: '#EFF6FF' },
  cafe: { label: 'Trà sữa & Cafe', emoji: '🧋', color: '#059669', bg: '#ECFDF5' },
}

export const PRICE_META: Record<PriceLevel, { label: string; range: string; short: string }> = {
  1: { label: 'Bình dân', range: '35k – 65k/người', short: '$' },
  2: { label: 'Vừa túi', range: '70k – 160k/người', short: '$$' },
  3: { label: 'Hẹn hò sang xịn', range: '170k+/người', short: '$$$' },
}
