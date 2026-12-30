import { onValue, ref, set, update, Unsubscribe } from 'firebase/database'
import { FoodPlace, HistoryEntry, UserProfile } from '../types'
import { getChatDatabase } from './chatService'

export interface OnlineSwipeRoom {
  roomId: string
  createdBy: string
  createdAt: number
  areaName: string
  deck: FoodPlace[]
  swipes: Record<string, Record<string, boolean>> // userCode -> placeId -> liked
}

export interface DislikePreset {
  id: string
  label: string
  emoji: string
  keywords: string[]
}

export const DISLIKE_PRESETS: DislikePreset[] = [
  { id: 'mam_tom', label: 'Mắm tôm', emoji: '🥢', keywords: ['mắm tôm', 'bún đậu', 'bún riêu'] },
  { id: 'hai_san', label: 'Hải sản / Ốc', emoji: '🐚', keywords: ['ốc', 'hải sản', 'seafood', 'cua', 'ghẹ', 'tôm', 'mực', 'nghêu', 'sò'] },
  { id: 'do_cay', label: 'Đồ cay', emoji: '🌶️', keywords: ['mì cay', 'cay', 'tứ xuyên', 'tokbokki', 'thái', 'tomyum', 'sa tế'] },
  { id: 'noi_tang', label: 'Nội tạng / Phá lấu', emoji: '🍲', keywords: ['phá lấu', 'cháo lòng', 'lòng', 'tiết canh', 'dồi'] },
  { id: 'do_song', label: 'Đồ sống / Sashimi', emoji: '🍣', keywords: ['sashimi', 'sushi', 'gỏi cá', 'hàu sống'] },
  { id: 'dau_mo', label: 'Đồ chiên dầu mỡ', emoji: '🍟', keywords: ['gà rán', 'kfc', 'jollibee', 'popeyes', 'lotteria', 'chiên', 'cá viên', 'bột chiên'] },
  { id: 'cafe_tra', label: 'Cafe / Trà sữa', emoji: '🧋', keywords: ['cafe', 'coffee', 'cà phê', 'trà sữa', 'highlands', 'phúc long', 'katinat', 'mixue'] },
]

export function isPlaceDisliked(
  place: Pick<FoodPlace, 'name' | 'dishType' | 'category'>,
  selectedPresetIds: string[],
  customKeywords: string[]
): boolean {
  if (selectedPresetIds.length === 0 && customKeywords.length === 0) return false
  const haystack = `${place.name} ${place.dishType}`.toLowerCase()

  for (const id of selectedPresetIds) {
    if (id === 'cafe_tra' && place.category === 'cafe') return true
    const preset = DISLIKE_PRESETS.find((p) => p.id === id)
    if (preset && preset.keywords.some((kw) => haystack.includes(kw))) {
      return true
    }
  }

  for (const raw of customKeywords) {
    const kw = raw.trim().toLowerCase()
    if (kw.length >= 2 && haystack.includes(kw)) return true
  }

  return false
}

// ==================== ONLINE 2-PHONE SWIPE ROOM (Firebase) ====================

export async function startOnlineSwipeRoom(
  roomId: string,
  myProfile: UserProfile,
  areaName: string,
  places: FoodPlace[]
): Promise<void> {
  const db = getChatDatabase()
  if (!db) return

  const deck = [...places].sort(() => Math.random() - 0.5).slice(0, 14)
  const room: OnlineSwipeRoom = {
    roomId,
    createdBy: myProfile.code,
    createdAt: Date.now(),
    areaName,
    deck,
    swipes: {},
  }
  const cleanRoom = JSON.parse(JSON.stringify(room))
  await set(ref(db, `swipeRooms/${roomId}`), cleanRoom)
}

export async function recordOnlineSwipe(
  roomId: string,
  myCode: string,
  placeId: string,
  liked: boolean
): Promise<void> {
  const db = getChatDatabase()
  if (!db) return
  const safeId = placeId.replace(/[.#$/[\]]/g, '_')
  await set(ref(db, `swipeRooms/${roomId}/swipes/${myCode}/${safeId}`), liked)
}

export function subscribeOnlineSwipeRoom(
  roomId: string,
  cb: (room: OnlineSwipeRoom | null) => void
): Unsubscribe {
  const db = getChatDatabase()
  if (!db) {
    cb(null)
    return () => undefined
  }
  return onValue(ref(db, `swipeRooms/${roomId}`), (snap) => {
    const val = snap.val() as OnlineSwipeRoom | null
    cb(val)
  })
}

export function getSafePlaceKey(placeId: string): string {
  return placeId.replace(/[.#$/[\]]/g, '_')
}

// ==================== SHARED COUPLE FAVORITES & DIARY SYNC ====================

export function subscribeSharedCoupleData(
  roomId: string,
  cb: (data: {
    favorites?: FoodPlace[]
    history?: HistoryEntry[]
    anniversaryDate?: string
  }) => void
): Unsubscribe {
  const db = getChatDatabase()
  if (!db) return () => undefined
  return onValue(ref(db, `coupleSpace/${roomId}`), (snap) => {
    const val = snap.val()
    if (!val) return
    cb({
      favorites: Array.isArray(val.favorites) ? val.favorites : undefined,
      history: Array.isArray(val.history) ? val.history : undefined,
      anniversaryDate: typeof val.anniversaryDate === 'string' ? val.anniversaryDate : undefined,
    })
  })
}

export async function pushSharedCoupleData(
  roomId: string,
  patch: {
    favorites?: FoodPlace[]
    history?: HistoryEntry[]
    anniversaryDate?: string
  }
): Promise<void> {
  const db = getChatDatabase()
  if (!db) return
  const cleanPatch = JSON.parse(
    JSON.stringify({
      ...patch,
      updatedAt: Date.now(),
    })
  )
  await update(ref(db, `coupleSpace/${roomId}`), cleanPatch)
}

// ==================== CUTE SOFT CHIME SOUND (Web Audio API) ====================

export function playCuteNotificationChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const now = ctx.currentTime

    const notes = [880, 1174.66] // A5 -> D6 sweet ding-ding
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now + idx * 0.11)
      gain.gain.setValueAtTime(0.001, now + idx * 0.11)
      gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.11 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.24)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + idx * 0.11)
      osc.stop(now + idx * 0.11 + 0.26)
    })
  } catch {
    // ignore audio autoplay restrictions
  }
}

export const WHO_PAYS_OPTIONS = [
  { label: '💖 Anh bao trọn gói 100%!', color: '#F43F5E' },
  { label: '🧋 Anh trả bữa chính, em bao trà sữa!', color: '#A855F7' },
  { label: '🤝 Chia đôi 50/50 công bằng!', color: '#3B82F6' },
  { label: '👑 Hôm nay em khao anh nè!', color: '#EC4899' },
  { label: '🛵 Anh bao ăn, em trả tiền gửi xe!', color: '#F59E0B' },
  { label: '✊ Oẳn tù tì 3 ván — ai thua trả!', color: '#10B981' },
  { label: '😘 Anh trả + được ôm 10 cái!', color: '#E11D48' },
]
