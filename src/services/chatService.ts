import { initializeApp, getApps, deleteApp, FirebaseApp } from 'firebase/app'
import {
  Database,
  getDatabase,
  onValue,
  push,
  ref,
  remove,
  set,
  update,
  query,
  limitToLast,
  Unsubscribe,
} from 'firebase/database'
import { ChatMessage, FoodPlace, FriendContact, FriendRequest, UserProfile } from '../types'
import { STICKERS } from '../data/stickerPack'
import { sendRemotePushToFriend } from './pushService'

export interface FirebaseConfigInput {
  apiKey: string
  authDomain?: string
  databaseURL: string
  projectId: string
  storageBucket?: string
  messagingSenderId?: string
  appId?: string
}

const STORAGE_PROFILE_KEY = 'chon_mon_user_profile_v1'
const STORAGE_FB_CONFIG_KEY = 'chon_mon_firebase_config_v1'

let cachedApp: FirebaseApp | null = null
let cachedDb: Database | null = null

export function generateFriendCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let suffix = ''
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)]
  }
  return `MEO-${suffix}`
}

export function normalizeFriendCode(raw: string): string {
  const trimmed = raw.trim().toUpperCase()
  // Extract from invite URL if someone scanned a full URL like https://.../?addFriend=MEO-ABCD
  try {
    if (trimmed.startsWith('HTTP')) {
      const url = new URL(raw.trim())
      const param = url.searchParams.get('addFriend')
      if (param) return param.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '')
    }
  } catch {
    // ignore URL parse error
  }
  const clean = trimmed.replace(/[^A-Z0-9-]/g, '')
  if (/^[A-Z0-9]{4}$/.test(clean)) return `MEO-${clean}`
  return clean
}

export function loadOrCreateProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(STORAGE_PROFILE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as UserProfile
      if (parsed.code) return parsed
    }
  } catch {
    // ignore
  }
  const created: UserProfile = {
    code: generateFriendCode(),
    name: 'Bé Mèo',
    avatarSticker: STICKERS.couple,
  }
  localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(created))
  return created
}

export function saveProfile(profile: UserProfile): void {
  localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(profile))
}

const DEFAULT_FIREBASE_CONFIG: FirebaseConfigInput = {
  apiKey: 'AIzaSyDnsYDvUJrvju8r4OZ1Qcx-Y6JORbgMvm0',
  authDomain: 'luv-3000.firebaseapp.com',
  databaseURL: 'https://luv-3000-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'luv-3000',
  storageBucket: 'luv-3000.firebasestorage.app',
  messagingSenderId: '722360611070',
  appId: '1:722360611070:web:ca04309d8635f5912a35af',
}

export function getEnvFirebaseConfig(): FirebaseConfigInput | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim()
  const databaseURL = import.meta.env.VITE_FIREBASE_DATABASE_URL?.trim()
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim()
  if (apiKey && databaseURL && projectId) {
    return {
      apiKey,
      databaseURL,
      projectId,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim(),
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim(),
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim(),
      appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim(),
    }
  }
  return DEFAULT_FIREBASE_CONFIG
}

export function getSavedFirebaseConfig(): FirebaseConfigInput | null {
  const envCfg = getEnvFirebaseConfig()
  if (envCfg) return envCfg
  try {
    const raw = localStorage.getItem(STORAGE_FB_CONFIG_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as FirebaseConfigInput
    if (parsed.apiKey && parsed.databaseURL && parsed.projectId) {
      return parsed
    }
  } catch {
    // ignore
  }
  return null
}

export function parseFirebaseConfigText(rawText: string): FirebaseConfigInput | null {
  const trimmed = rawText.trim()
  if (!trimmed) return null

  // Allow pasting either strict JSON OR the JS snippet copied straight from Firebase Console!
  try {
    const direct = JSON.parse(trimmed)
    if (direct.apiKey && direct.databaseURL && direct.projectId) return direct
  } catch {
    // Extract key-value pairs from JS object literal
    const extract = (key: string): string => {
      const match = trimmed.match(new RegExp(`${key}\\s*[:=]\\s*["'\`]([^"'\`]+)["'\`]`))
      return match ? match[1].trim() : ''
    }
    const apiKey = extract('apiKey')
    const databaseURL = extract('databaseURL')
    const projectId = extract('projectId')
    if (apiKey && databaseURL && projectId) {
      return {
        apiKey,
        databaseURL,
        projectId,
        authDomain: extract('authDomain') || undefined,
        storageBucket: extract('storageBucket') || undefined,
        messagingSenderId: extract('messagingSenderId') || undefined,
        appId: extract('appId') || undefined,
      }
    }
  }
  return null
}

export async function saveAndInitFirebaseConfig(cfg: FirebaseConfigInput): Promise<Database> {
  localStorage.setItem(STORAGE_FB_CONFIG_KEY, JSON.stringify(cfg))
  if (cachedApp) {
    try {
      await deleteApp(cachedApp)
    } catch {
      // ignore
    }
    cachedApp = null
    cachedDb = null
  }
  const db = getChatDatabase()
  if (!db) throw new Error('Cấu hình Firebase chưa hợp lệ')
  return db
}

export async function clearCustomFirebaseConfig(): Promise<void> {
  localStorage.removeItem(STORAGE_FB_CONFIG_KEY)
  if (cachedApp) {
    try {
      await deleteApp(cachedApp)
    } catch {
      // ignore
    }
    cachedApp = null
    cachedDb = null
  }
}

export function getChatDatabase(): Database | null {
  if (cachedDb) return cachedDb
  const cfg = getSavedFirebaseConfig()
  if (!cfg) return null

  try {
    const existing = getApps().find((a) => a.name === 'chon-mon-chat')
    cachedApp = existing || initializeApp(cfg, 'chon-mon-chat')
    cachedDb = getDatabase(cachedApp)
    return cachedDb
  } catch {
    return null
  }
}

export function buildRoomId(codeA: string, codeB: string): string {
  return [codeA.toUpperCase(), codeB.toUpperCase()].sort().join('__')
}

export async function syncUserProfileToCloud(profile: UserProfile): Promise<void> {
  const db = getChatDatabase()
  if (!db) return
  await set(ref(db, `users/${profile.code}`), {
    code: profile.code,
    name: profile.name,
    avatarSticker: profile.avatarSticker,
    updatedAt: Date.now(),
  })
}

export async function sendFriendRequest(
  myProfile: UserProfile,
  targetCodeRaw: string
): Promise<{ ok: boolean; message: string }> {
  const db = getChatDatabase()
  if (!db) {
    return {
      ok: false,
      message: 'Chưa kết nối Firebase! Hãy dán cấu hình Firebase miễn phí ở mục kết nối để kết bạn giữa 2 máy.',
    }
  }

  const targetCode = normalizeFriendCode(targetCodeRaw)
  if (!targetCode || targetCode.length < 4) {
    return { ok: false, message: 'Mã bạn bè không hợp lệ (VD: MEO-8K2P).' }
  }
  if (targetCode === myProfile.code) {
    return { ok: false, message: 'Đây là mã của chính bạn mà~ 🐾 Hãy quét mã của người ấy nhé!' }
  }

  await syncUserProfileToCloud(myProfile)

  const req: FriendRequest = {
    fromCode: myProfile.code,
    fromName: myProfile.name,
    fromAvatar: myProfile.avatarSticker,
    createdAt: Date.now(),
  }

  await set(ref(db, `friendRequests/${targetCode}/${myProfile.code}`), req)
  await set(ref(db, `sentRequests/${myProfile.code}/${targetCode}`), {
    toCode: targetCode,
    createdAt: Date.now(),
  })

  sendRemotePushToFriend({
    toCode: targetCode,
    title: '💌 Lời mời kết bạn mới!',
    body: `${myProfile.name} (${myProfile.code}) muốn kết bạn rủ đi ăn cùng bạn nè~`,
  }).catch(() => undefined)

  return {
    ok: true,
    message: `💌 Đã gửi lời mời kết bạn tới ${targetCode}! Chờ người ấy bấm Chấp nhận nhé~`,
  }
}

export function subscribeIncomingRequests(
  myCode: string,
  cb: (requests: FriendRequest[]) => void
): Unsubscribe {
  const db = getChatDatabase()
  if (!db) {
    cb([])
    return () => undefined
  }
  return onValue(ref(db, `friendRequests/${myCode}`), (snap) => {
    const val = snap.val() as Record<string, FriendRequest> | null
    if (!val) {
      cb([])
      return
    }
    const list = Object.values(val).sort((a, b) => b.createdAt - a.createdAt)
    cb(list)
  })
}

export async function acceptFriendRequest(
  myProfile: UserProfile,
  req: FriendRequest
): Promise<FriendContact | null> {
  const db = getChatDatabase()
  if (!db) return null

  const roomId = buildRoomId(myProfile.code, req.fromCode)
  const now = Date.now()

  const friendForMe: FriendContact = {
    code: req.fromCode,
    name: req.fromName,
    avatarSticker: req.fromAvatar,
    roomId,
    since: now,
    lastMessage: '🎉 Đã kết bạn! Rủ nhau đi ăn thôi nào~',
    lastAt: now,
  }

  const meForFriend: FriendContact = {
    code: myProfile.code,
    name: myProfile.name,
    avatarSticker: myProfile.avatarSticker,
    roomId,
    since: now,
    lastMessage: '🎉 Đã kết bạn! Rủ nhau đi ăn thôi nào~',
    lastAt: now,
  }

  await set(ref(db, `friends/${myProfile.code}/${req.fromCode}`), friendForMe)
  await set(ref(db, `friends/${req.fromCode}/${myProfile.code}`), meForFriend)
  await remove(ref(db, `friendRequests/${myProfile.code}/${req.fromCode}`))
  await remove(ref(db, `sentRequests/${req.fromCode}/${myProfile.code}`))

  // Welcome message in the chat room
  const msgRef = push(ref(db, `chats/${roomId}/messages`))
  const welcomeMsg: ChatMessage = {
    id: msgRef.key || `sys-${now}`,
    senderCode: 'SYSTEM',
    senderName: 'Chọn món ăn nào',
    senderAvatar: STICKERS.party,
    type: 'system',
    text: `💖 ${myProfile.name} và ${req.fromName} đã trở thành bạn bè! Giờ có thể nhắn tin, gửi sticker mèo & rủ nhau đi ăn rồi nè~`,
    createdAt: now,
  }
  await set(msgRef, welcomeMsg)

  sendRemotePushToFriend({
    toCode: req.fromCode,
    title: '💖 Đã kết bạn thành công!',
    body: `${myProfile.name} vừa chấp nhận lời mời! Vào nhắn tin rủ nhau đi ăn thôi~`,
  }).catch(() => undefined)

  return friendForMe
}

export async function rejectFriendRequest(myCode: string, fromCode: string): Promise<void> {
  const db = getChatDatabase()
  if (!db) return
  await remove(ref(db, `friendRequests/${myCode}/${fromCode}`))
  await remove(ref(db, `sentRequests/${fromCode}/${myCode}`))
}

export function subscribeFriends(
  myCode: string,
  cb: (friends: FriendContact[]) => void
): Unsubscribe {
  const db = getChatDatabase()
  if (!db) {
    cb([])
    return () => undefined
  }
  return onValue(ref(db, `friends/${myCode}`), (snap) => {
    const val = snap.val() as Record<string, FriendContact> | null
    if (!val) {
      cb([])
      return
    }
    const list = Object.values(val).sort((a, b) => (b.lastAt || b.since) - (a.lastAt || a.since))
    cb(list)
  })
}

export function subscribeChatMessages(
  roomId: string,
  cb: (messages: ChatMessage[]) => void,
  onError?: (errorMessage: string) => void
): Unsubscribe {
  const db = getChatDatabase()
  if (!db) {
    cb([])
    return () => undefined
  }
  const q = query(ref(db, `chats/${roomId}/messages`), limitToLast(100))
  return onValue(
    q,
    (snap) => {
      const val = snap.val() as Record<string, ChatMessage> | null
      if (!val) {
        cb([])
        return
      }
      const list = Object.entries(val)
        .map(([key, item]) => ({
          ...item,
          id: item?.id || key,
          createdAt: typeof item?.createdAt === 'number' ? item.createdAt : 0,
        }))
        .sort((a, b) => a.createdAt - b.createdAt)
      cb(list)
    },
    (err) => {
      onError?.(err?.message || 'Không đọc được tin nhắn từ Firebase')
    }
  )
}

export async function sendChatMessage(
  myProfile: UserProfile,
  friend: FriendContact,
  payload:
    | { type: 'text'; text: string }
    | { type: 'sticker'; stickerUrl: string }
    | { type: 'place'; place: FoodPlace }
): Promise<void> {
  const db = getChatDatabase()
  if (!db) return

  const safeRoomId = friend.roomId || buildRoomId(myProfile.code, friend.code)
  const now = Date.now()
  const msgRef = push(ref(db, `chats/${safeRoomId}/messages`))

  let preview = ''
  const msg: ChatMessage = {
    id: msgRef.key || `msg-${now}`,
    senderCode: myProfile.code,
    senderName: myProfile.name,
    senderAvatar: myProfile.avatarSticker,
    type: payload.type,
    createdAt: now,
  }

  if (payload.type === 'text') {
    msg.text = payload.text.trim()
    preview = msg.text
  } else if (payload.type === 'sticker') {
    msg.stickerUrl = payload.stickerUrl
    preview = '🐾 Đã gửi 1 sticker mèo'
  } else if (payload.type === 'place') {
    const p = payload.place
    msg.place = {
      id: p.id,
      name: p.name,
      dishType: p.dishType,
      address: p.address,
      area: p.area,
      emoji: p.emoji,
      lat: p.lat,
      lng: p.lng,
      priceLevel: p.priceLevel,
      category: p.category,
      googleMapsUrl: p.googleMapsUrl,
    }
    preview = `🍜 Rủ đi ăn: ${p.name}`
  }

  // Strip any undefined fields so Firebase Realtime Database never rejects set()
  const cleanMsg = JSON.parse(JSON.stringify(msg))
  await set(msgRef, cleanMsg)

  await update(ref(db, `friends/${myProfile.code}/${friend.code}`), {
    roomId: safeRoomId,
    lastMessage: preview,
    lastAt: now,
  })
  await update(ref(db, `friends/${friend.code}/${myProfile.code}`), {
    roomId: safeRoomId,
    name: myProfile.name,
    avatarSticker: myProfile.avatarSticker,
    lastMessage: preview,
    lastAt: now,
  })

  // Trigger remote phone Push notification (OneSignal via Cloudflare Worker)
  sendRemotePushToFriend({
    toCode: friend.code,
    title: `💬 ${myProfile.name}`,
    body: preview,
  }).catch(() => undefined)
}
