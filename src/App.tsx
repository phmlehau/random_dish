import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CloudSun,
  Crosshair,
  Disc3,
  Flame,
  Heart,
  Loader2,
  MapPin,
  Menu,
  MessageCircle,
  ShieldAlert,
} from 'lucide-react'
import {
  AppTab,
  FoodPlace,
  FriendContact,
  FriendRequest,
  HistoryEntry,
  MenuItem,
  SavedLocationSlot,
  SelectedArea,
  UserProfile,
} from './types'
import { FUNNY_VETO_LINES, getSeedPlacesForArea, PRESET_AREAS } from './data/curatedPlaces'
import { HEADER_STICKER_CYCLE } from './data/stickerPack'
import {
  fetchNearbyPlacesOverpass,
  getHighAccuracyGpsPosition,
  needsExactAddressResolution,
  reverseGeocodeExactAddress,
  reverseGeocodeNominatim,
} from './services/mapService'
import {
  fetchLiveWeather,
  LiveWeather,
  WEATHER_PRESETS,
  WeatherCondition,
} from './services/weatherService'
import {
  loadOrCreateProfile,
  normalizeFriendCode,
  sendChatMessage,
  subscribeFriends,
  subscribeIncomingRequests,
  syncUserProfileToCloud,
} from './services/chatService'
import {
  CoupleRating,
  loadLocalRatings,
  saveCoupleRating,
  subscribeCoupleRatings,
} from './services/ratingService'
import {
  isPlaceDisliked,
  playCuteNotificationChime,
  pushSharedCoupleData,
  subscribeSharedCoupleData,
} from './services/coupleSyncService'
import {
  initOneSignalPush,
  loadLocalPushConfig,
  PushConfig,
  savePushConfig,
  showLocalPhoneNotification,
  subscribeSharedPushConfig,
} from './services/pushService'
import type { WallpaperConfig } from './components/WallpaperModal'
import { SwipeMatchTab } from './components/SwipeMatchTab'

// Lazy-load secondary tabs & modals so initial mobile load stays super tiny & fast!
const AreaMapModal = lazy(() =>
  import('./components/AreaMapModal').then((m) => ({ default: m.AreaMapModal }))
)
const DecisionModal = lazy(() =>
  import('./components/DecisionModal').then((m) => ({ default: m.DecisionModal }))
)
const MenuDrawerModal = lazy(() =>
  import('./components/MenuDrawerModal').then((m) => ({ default: m.MenuDrawerModal }))
)
const WallpaperModal = lazy(() =>
  import('./components/WallpaperModal').then((m) => ({ default: m.WallpaperModal }))
)
const LuckyWheelTab = lazy(() =>
  import('./components/LuckyWheelTab').then((m) => ({ default: m.LuckyWheelTab }))
)
const MoodWeatherTab = lazy(() =>
  import('./components/MoodWeatherTab').then((m) => ({ default: m.MoodWeatherTab }))
)
const ChatFriendsTab = lazy(() =>
  import('./components/ChatFriendsTab').then((m) => ({ default: m.ChatFriendsTab }))
)
const FavoritesHistoryTab = lazy(() =>
  import('./components/FavoritesHistoryTab').then((m) => ({ default: m.FavoritesHistoryTab }))
)

function isLightHexColor(hex: string): boolean {
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return true
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.45
}

const STORAGE_KEYS = {
  AREA: 'het_tuy_selected_area_v1',
  FAVORITES: 'het_tuy_favorites_v1',
  HISTORY: 'het_tuy_history_v1',
  MAX_VETOES: 'het_tuy_max_vetoes_v1',
  CUSTOM_MENUS: 'het_tuy_custom_menus_v1',
  WALLPAPER: 'het_tuy_wallpaper_v1',
  HIDDEN_PLACES: 'het_tuy_hidden_places_v1',
  SAVED_LOCATIONS: 'chon_mon_saved_locations_v1',
  ANNIVERSARY: 'chon_mon_anniversary_v1',
  DISLIKE_PRESETS: 'chon_mon_dislike_presets_v1',
  DISLIKE_CUSTOM: 'chon_mon_dislike_custom_v1',
  CHAT_SEEN: 'chon_mon_chat_seen_v1',
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('swipe')
  const [selectedArea, setSelectedArea] = useState<SelectedArea>(() =>
    loadJson<SelectedArea>(STORAGE_KEYS.AREA, PRESET_AREAS[0])
  )
  const [mapPlaces, setMapPlaces] = useState<FoodPlace[]>(() =>
    getSeedPlacesForArea(PRESET_AREAS[0].shortName)
  )
  const [isLoadingPlaces, setIsLoadingPlaces] = useState(false)
  const [isLocatingHeader, setIsLocatingHeader] = useState(false)
  const [mapStatusText, setMapStatusText] = useState('Đang tải danh sách quán quanh vị trí của bạn...')

  const [weather, setWeather] = useState<LiveWeather>({
    ...WEATHER_PRESETS.mild,
    temperature: 28,
    isLive: false,
  })

  const [favorites, setFavorites] = useState<FoodPlace[]>(() =>
    loadJson<FoodPlace[]>(STORAGE_KEYS.FAVORITES, [])
  )
  const [history, setHistory] = useState<HistoryEntry[]>(() =>
    loadJson<HistoryEntry[]>(STORAGE_KEYS.HISTORY, [])
  )
  const [customMenusByPlace, setCustomMenusByPlace] = useState<Record<string, MenuItem[]>>(() =>
    loadJson<Record<string, MenuItem[]>>(STORAGE_KEYS.CUSTOM_MENUS, {})
  )
  const [menuPlace, setMenuPlace] = useState<FoodPlace | null>(null)

  // Wallpaper, card transparency & text style state
  const [wallpaper, setWallpaper] = useState<WallpaperConfig>(() => {
    const saved = loadJson<Partial<WallpaperConfig>>(STORAGE_KEYS.WALLPAPER, {})
    return {
      imageUrl: saved.imageUrl ?? null,
      opacity: typeof saved.opacity === 'number' ? saved.opacity : 0.85,
      blur: typeof saved.blur === 'number' ? saved.blur : 0,
      cardOpacity: typeof saved.cardOpacity === 'number' ? saved.cardOpacity : 0.34,
      cardBlur: typeof saved.cardBlur === 'number' ? saved.cardBlur : 0,
      textColor: saved.textColor || '#FAF5FF',
      textBoldness: typeof saved.textBoldness === 'number' ? saved.textBoldness : 2,
      fitMode: saved.fitMode === 'cover' ? 'cover' : 'contain',
      zoom: typeof saved.zoom === 'number' ? saved.zoom : 1,
      posX: typeof saved.posX === 'number' ? saved.posX : 50,
      posY: typeof saved.posY === 'number' ? saved.posY : 50,
    }
  })
  const [isWallpaperModalOpen, setIsWallpaperModalOpen] = useState(false)
  const [headerStickerIdx, setHeaderStickerIdx] = useState(0)

  // Chat, Friends & PWA Install state
  const [myProfile, setMyProfile] = useState<UserProfile>(() => loadOrCreateProfile())
  const [friends, setFriends] = useState<FriendContact[]>([])
  const [incomingRequests, setIncomingRequests] = useState<FriendRequest[]>([])
  const [fbSessionKey, setFbSessionKey] = useState(0)
  const [prefilledFriendCode, setPrefilledFriendCode] = useState<string | null>(null)
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<any>(null)
  const [coupleRatings, setCoupleRatings] = useState<Record<string, CoupleRating>>(() =>
    loadLocalRatings()
  )
  const [savedLocations, setSavedLocations] = useState<Record<string, SavedLocationSlot>>(() =>
    loadJson<Record<string, SavedLocationSlot>>(STORAGE_KEYS.SAVED_LOCATIONS, {})
  )
  const [anniversaryDate, setAnniversaryDate] = useState<string>(() =>
    loadJson<string>(STORAGE_KEYS.ANNIVERSARY, '')
  )
  const [dislikedPresetIds, setDislikedPresetIds] = useState<string[]>(() =>
    loadJson<string[]>(STORAGE_KEYS.DISLIKE_PRESETS, [])
  )
  const [customDislikes, setCustomDislikes] = useState<string[]>(() =>
    loadJson<string[]>(STORAGE_KEYS.DISLIKE_CUSTOM, [])
  )
  const [chatSeenAt, setChatSeenAt] = useState<Record<string, number>>(() =>
    loadJson<Record<string, number>>(STORAGE_KEYS.CHAT_SEEN, {})
  )
  const [pushConfig, setPushConfig] = useState<PushConfig>(() => loadLocalPushConfig())
  const [settingsInitialSection, setSettingsInitialSection] = useState<'appearance' | 'general'>(
    'appearance'
  )
  const lastChimeAtRef = useRef<number>(Date.now())

  const [avoidRecentEnabled, setAvoidRecentEnabled] = useState(true)
  const [includeFavoritesInPool, setIncludeFavoritesInPool] = useState(true)
  const [venueMode, setVenueMode] = useState<'all' | 'street' | 'sitdown'>('all')
  const [hiddenPlaceIds, setHiddenPlaceIds] = useState<string[]>(() =>
    loadJson<string[]>(STORAGE_KEYS.HIDDEN_PLACES, [])
  )

  // Red Card / Veto State
  const [maxVetoes, setMaxVetoes] = useState<number>(() =>
    loadJson<number>(STORAGE_KEYS.MAX_VETOES, 2)
  )
  const [vetoesUsed, setVetoesUsed] = useState(0)
  const [vetoedIds, setVetoedIds] = useState<string[]>([])

  // Modals & Toast
  const [isMapModalOpen, setIsMapModalOpen] = useState(false)
  const [decision, setDecision] = useState<{
    place: FoodPlace
    mode: 'swipe' | 'wheel' | 'mood' | 'manual'
  } | null>(null)
  const [toastMsg, setToastMsg] = useState<string | null>(null)

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg)
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev))
    }, 3800)
  }, [])

  // Smoothly dismiss the 0ms HTML launch splash screen once React is ready
  useEffect(() => {
    const splash = document.getElementById('app-splash')
    if (!splash) return
    const t1 = window.setTimeout(() => {
      splash.classList.add('splash-hide')
    }, 650)
    const t2 = window.setTimeout(() => {
      splash.remove()
    }, 1080)
    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
    }
  }, [])

  // Persist user data
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.AREA, JSON.stringify(selectedArea))
  }, [selectedArea])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.FAVORITES, JSON.stringify(favorites))
  }, [favorites])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(history))
  }, [history])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.MAX_VETOES, JSON.stringify(maxVetoes))
  }, [maxVetoes])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CUSTOM_MENUS, JSON.stringify(customMenusByPlace))
  }, [customMenusByPlace])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.HIDDEN_PLACES, JSON.stringify(hiddenPlaceIds))
  }, [hiddenPlaceIds])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SAVED_LOCATIONS, JSON.stringify(savedLocations))
  }, [savedLocations])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ANNIVERSARY, JSON.stringify(anniversaryDate))
  }, [anniversaryDate])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.DISLIKE_PRESETS, JSON.stringify(dislikedPresetIds))
  }, [dislikedPresetIds])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.DISLIKE_CUSTOM, JSON.stringify(customDislikes))
  }, [customDislikes])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CHAT_SEEN, JSON.stringify(chatSeenAt))
  }, [chatSeenAt])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.WALLPAPER, JSON.stringify(wallpaper))
    } catch {
      // ignore if dataURL exceeds localStorage quota
    }
    const alpha = Math.min(0.85, Math.max(0.05, wallpaper.cardOpacity ?? 0.34))
    const cBlur = Math.max(0, wallpaper.cardBlur ?? 0)
    const tColor = wallpaper.textColor || '#FAF5FF'
    const boldness = wallpaper.textBoldness ?? 2
    const lightText = isLightHexColor(tColor)
    const shadowRgb = lightText ? '0, 0, 0' : '255, 255, 255'

    const textWeightMap: Record<number, number> = { 1: 500, 2: 600, 3: 700, 4: 800 }
    const headingWeightMap: Record<number, number> = { 1: 600, 2: 700, 3: 800, 4: 900 }
    const shadowMap: Record<number, string> = {
      1: `0 1px 4px rgba(${shadowRgb}, 0.45)`,
      2: `0 1px 8px rgba(${shadowRgb}, 0.78), 0 0 2px rgba(${shadowRgb}, 0.65)`,
      3: `0 1px 10px rgba(${shadowRgb}, 0.92), 0 0 4px rgba(${shadowRgb}, 0.85)`,
      4: `0 0 3px rgba(${shadowRgb}, 1), 0 1px 12px rgba(${shadowRgb}, 0.98), 0 0 6px rgba(${shadowRgb}, 0.95)`,
    }

    const root = document.documentElement.style
    root.setProperty('--card-alpha', String(alpha))
    root.setProperty('--card-soft-alpha', String(Math.max(0.04, Math.round(alpha * 0.82 * 100) / 100)))
    root.setProperty('--card-chrome-alpha', String(Math.min(0.88, Math.round((alpha + 0.08) * 100) / 100)))
    root.setProperty('--card-blur', `${cBlur}px`)
    root.setProperty('--app-text-color', tColor)
    root.setProperty('--app-text-weight', String(textWeightMap[boldness] ?? 600))
    root.setProperty('--app-heading-weight', String(headingWeightMap[boldness] ?? 800))
    root.setProperty('--app-text-shadow', shadowMap[boldness] ?? shadowMap[2])
  }, [wallpaper])

  const areaFetchAbortRef = useRef<AbortController | null>(null)

  // Load real places + live weather whenever selectedArea changes (with instant abort of stale requests!)
  const refreshAreaData = useCallback(async (area: SelectedArea) => {
    if (areaFetchAbortRef.current) {
      areaFetchAbortRef.current.abort()
    }
    const controller = new AbortController()
    areaFetchAbortRef.current = controller

    setIsLoadingPlaces(true)
    setMapStatusText(`Đang quét quán quanh ${area.shortName}...`)

    fetchLiveWeather(area.lat, area.lng).then((w) => {
      if (!controller.signal.aborted) setWeather(w)
    })

    try {
      const osmPlaces = await fetchNearbyPlacesOverpass(
        area.lat,
        area.lng,
        area.radiusMeters,
        area.shortName,
        controller.signal
      )

      if (controller.signal.aborted) return

      if (osmPlaces.length >= 1) {
        setMapPlaces(osmPlaces)
        setMapStatusText(`Đã lọc ${osmPlaces.length} quán có địa chỉ rõ ràng quanh ${area.shortName}`)
      } else {
        const seed = getSeedPlacesForArea(area.shortName)
        setMapPlaces(seed)
        setMapStatusText(`Khu vực ít dữ liệu số nhà — thử tăng bán kính lên 3–5 km nhé!`)
      }
    } catch (err: any) {
      if (err?.name === 'AbortError' || controller.signal.aborted) return
      const seed = getSeedPlacesForArea(area.shortName)
      setMapPlaces(seed)
      setMapStatusText(`Máy chủ bản đồ hơi chậm — thử bấm đổi bán kính hoặc quét lại nhé!`)
    } finally {
      if (!controller.signal.aborted) {
        setIsLoadingPlaces(false)
      }
    }
  }, [])

  useEffect(() => {
    refreshAreaData(selectedArea)
  }, [selectedArea, refreshAreaData])

  // Detect ?addFriend=MEO-XXXX in URL (when scanned by phone camera!)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const addCode = params.get('addFriend')
    if (addCode) {
      const normalized = normalizeFriendCode(addCode)
      if (normalized) {
        setPrefilledFriendCode(normalized)
        setActiveTab('chat')
        showToast(`📷 Đã nhận mã kết bạn ${normalized}! Bấm "Kết bạn" để gửi lời mời nhé~`)
      }
      window.history.replaceState({}, '', window.location.pathname)
    }
  }, [showToast])

  // Capture PWA Install prompt (Android/Chrome/Edge)
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault()
      setDeferredInstallPrompt(e)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  // Subscribe to Firebase incoming friend requests, friends list & couple star ratings
  useEffect(() => {
    syncUserProfileToCloud(myProfile).catch(() => undefined)
    const unsubReq = subscribeIncomingRequests(myProfile.code, setIncomingRequests)
    const unsubFriends = subscribeFriends(myProfile.code, setFriends)
    const unsubRatings = subscribeCoupleRatings(setCoupleRatings)
    const unsubPushCfg = subscribeSharedPushConfig(setPushConfig)
    return () => {
      unsubReq()
      unsubFriends()
      unsubRatings()
      unsubPushCfg()
    }
  }, [myProfile.code, fbSessionKey])

  // Initialize OneSignal Web Push whenever App ID or user code is ready
  useEffect(() => {
    if (pushConfig.oneSignalAppId && myProfile.code) {
      initOneSignalPush(pushConfig, myProfile.code)
    }
  }, [pushConfig.oneSignalAppId, myProfile.code])

  // Recently eaten place IDs (last 3 days)
  const recentPlaceIds = useMemo(() => {
    if (!avoidRecentEnabled) return new Set<string>()
    const threeDaysAgo = Date.now() - 3 * 24 * 60 * 60 * 1000
    return new Set(
      history
        .filter((h) => new Date(h.chosenAt).getTime() >= threeDaysAgo)
        .map((h) => h.place.id)
    )
  }, [history, avoidRecentEnabled])

  const primaryFriend = friends[0] || null

  // Sync shared Couple Favorites, Date Diary History & Anniversary Date via Firebase
  useEffect(() => {
    if (!primaryFriend) return
    const unsub = subscribeSharedCoupleData(primaryFriend.roomId, (shared) => {
      if (shared.favorites && shared.favorites.length > 0) {
        setFavorites((prev) => {
          const byId = new Map<string, FoodPlace>()
          shared.favorites!.forEach((f) => byId.set(f.id, f))
          prev.forEach((f) => {
            if (!byId.has(f.id)) byId.set(f.id, f)
          })
          return Array.from(byId.values())
        })
      }
      if (shared.history && shared.history.length > 0) {
        setHistory((prev) => {
          const byId = new Map<string, HistoryEntry>()
          shared.history!.forEach((h) => byId.set(h.id, h))
          prev.forEach((h) => {
            if (!byId.has(h.id)) byId.set(h.id, h)
          })
          return Array.from(byId.values())
            .sort((a, b) => new Date(b.chosenAt).getTime() - new Date(a.chosenAt).getTime())
            .slice(0, 60)
        })
      }
      if (shared.anniversaryDate) {
        setAnniversaryDate(shared.anniversaryDate)
      }
    })
    return () => unsub()
  }, [primaryFriend?.roomId])

  // Unread chat count & cute chime notification on incoming messages
  const unreadChatCount = useMemo(() => {
    return friends.filter((f) => {
      const seen = chatSeenAt[f.roomId] || 0
      return Boolean(f.lastAt && f.lastAt > seen)
    }).length
  }, [friends, chatSeenAt])

  useEffect(() => {
    let newest = 0
    let newestFriend: FriendContact | null = null
    for (const f of friends) {
      if ((f.lastAt || 0) > newest) {
        newest = f.lastAt || 0
        newestFriend = f
      }
    }
    if (newest > lastChimeAtRef.current && (activeTab !== 'chat' || document.hidden)) {
      lastChimeAtRef.current = newest
      playCuteNotificationChime()
      if (newestFriend) {
        showLocalPhoneNotification({
          title: `💬 ${newestFriend.name}`,
          body: newestFriend.lastMessage || 'Có tin nhắn mới từ người yêu nè~ 🐾',
          tag: `chat-${newestFriend.roomId}`,
        }).catch(() => undefined)
      }
    }
  }, [friends, activeTab])

  const handleMarkChatSeen = useCallback((roomId: string) => {
    const now = Date.now()
    setChatSeenAt((prev) => {
      if (now - (prev[roomId] || 0) < 1500) return prev
      return { ...prev, [roomId]: now }
    })
  }, [])

  const loveDaysCount = useMemo(() => {
    if (!anniversaryDate) return null
    const parts = anniversaryDate.split('-').map(Number)
    if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null
    const start = new Date(parts[0], parts[1] - 1, parts[2])
    const now = new Date()
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const diff = Math.round((today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))
    return diff >= 0 ? diff + 1 : null
  }, [anniversaryDate])

  // Combined active pool of ONLY places with clear, verified addresses (excluding user-deleted & disliked blacklist)
  const allAreaPlaces = useMemo(() => {
    const hiddenSet = new Set(hiddenPlaceIds)
    const map = new Map<string, FoodPlace>()
    if (includeFavoritesInPool) {
      favorites.forEach((f) => {
        if (!hiddenSet.has(f.id) && !isPlaceDisliked(f, dislikedPresetIds, customDislikes)) {
          map.set(f.id, f)
        }
      })
    }
    mapPlaces.forEach((p) => {
      if (
        !hiddenSet.has(p.id) &&
        !map.has(p.id) &&
        !isPlaceDisliked(p, dislikedPresetIds, customDislikes)
      ) {
        map.set(p.id, p)
      }
    })

    const all = Array.from(map.values())
    const withoutRecent = all.filter((p) => !recentPlaceIds.has(p.id))
    return withoutRecent.length >= 3 ? withoutRecent : all
  }, [
    favorites,
    mapPlaces,
    includeFavoritesInPool,
    recentPlaceIds,
    hiddenPlaceIds,
    dislikedPresetIds,
    customDislikes,
  ])

  const streetFoodCount = useMemo(
    () => allAreaPlaces.filter((p) => p.isStreetFood).length,
    [allAreaPlaces]
  )
  const sitdownCount = useMemo(
    () => allAreaPlaces.filter((p) => !p.isStreetFood).length,
    [allAreaPlaces]
  )

  const activePlaces = useMemo(() => {
    if (venueMode === 'street') {
      const onlyStreet = allAreaPlaces.filter((p) => p.isStreetFood)
      return onlyStreet.length > 0 ? onlyStreet : allAreaPlaces
    }
    if (venueMode === 'sitdown') {
      const onlySitdown = allAreaPlaces.filter((p) => !p.isStreetFood)
      return onlySitdown.length > 0 ? onlySitdown : allAreaPlaces
    }
    return allAreaPlaces
  }, [allAreaPlaces, venueMode])

  const vetoesRemaining = Math.max(0, maxVetoes - vetoesUsed)

  const handleQuickHeaderGps = useCallback(async () => {
    if (!navigator.geolocation) {
      showToast('Trình duyệt không hỗ trợ định vị GPS — bấm vào ô địa chỉ để nhập số nhà nhé!')
      return
    }
    setIsLocatingHeader(true)
    showToast('📡 Đang xác định vị trí của bạn...')
    try {
      const fix = await getHighAccuracyGpsPosition()
      const geo = await reverseGeocodeNominatim(fix.lat, fix.lng)
      setSelectedArea((prev) => ({
        lat: fix.lat,
        lng: fix.lng,
        radiusMeters: prev.radiusMeters,
        name: geo.name,
        shortName: geo.shortName,
      }))
      setIsLocatingHeader(false)
      if (fix.isCoarse) {
        const distLabel =
          fix.accuracyMeters >= 1000
            ? `${(fix.accuracyMeters / 1000).toFixed(1)} km`
            : `${fix.accuracyMeters} m`
        showToast(
          `⚠️ Sai số GPS ~${distLabel} (định vị qua Wi-Fi/PC) — kéo ghim trên bản đồ cho chuẩn nhé!`
        )
        setIsMapModalOpen(true)
      } else {
        showToast(`🎯 Đã định vị chuẩn (±${fix.accuracyMeters} m): ${geo.name}`)
      }
    } catch (err: any) {
      setIsLocatingHeader(false)
      showToast(
        err?.message ||
          'Chưa lấy được GPS (hãy cấp quyền vị trí hoặc bấm vào ô địa chỉ để gõ số nhà!)'
      )
    }
  }, [showToast])

  const handleEnsureExactAddress = useCallback(async (place: FoodPlace) => {
    if (
      !needsExactAddressResolution(place) ||
      typeof place.lat !== 'number' ||
      typeof place.lng !== 'number'
    ) {
      return
    }
    const resolved = await reverseGeocodeExactAddress(place.lat, place.lng)
    if (!resolved) return

    setMapPlaces((prev) =>
      prev.map((p) => (p.id === place.id ? { ...p, address: resolved } : p))
    )
    setDecision((prev) =>
      prev && prev.place.id === place.id
        ? { ...prev, place: { ...prev.place, address: resolved } }
        : prev
    )
    setMenuPlace((prev) =>
      prev && prev.id === place.id ? { ...prev, address: resolved } : prev
    )
  }, [])

  const handleSelectResult = (place: FoodPlace, mode: 'swipe' | 'wheel' | 'mood' | 'manual') => {
    setDecision({ place, mode })
    if (needsExactAddressResolution(place)) {
      handleEnsureExactAddress(place)
    }
  }

  const handleConfirmGo = (place: FoodPlace, paidBy?: string) => {
    const entry: HistoryEntry = {
      id: `hist-${Date.now()}`,
      place,
      chosenAt: new Date().toISOString(),
      mode: decision?.mode ?? 'manual',
      vetoesUsed,
      paidBy,
    }
    setHistory((prev) => {
      const next = [entry, ...prev].slice(0, 60)
      if (primaryFriend) {
        pushSharedCoupleData(primaryFriend.roomId, { history: next }).catch(() => undefined)
      }
      return next
    })
    setDecision(null)
    setVetoesUsed(0)
    setVetoedIds([])
    showToast(`✨ Đã chốt "${place.name}"! Chúc 2 đứa hẹn hò ăn thật ngon nha!`)
  }

  const handleVetoPlace = (place: FoodPlace) => {
    if (vetoesRemaining <= 0) return
    const nextUsed = vetoesUsed + 1
    setVetoesUsed(nextUsed)
    const nextVetoed = [...vetoedIds, place.id]
    setVetoedIds(nextVetoed)

    const line = FUNNY_VETO_LINES[Math.min(nextUsed - 1, FUNNY_VETO_LINES.length - 2)]
    showToast(line)

    const remainingPool = activePlaces.filter((p) => !nextVetoed.includes(p.id))
    if (remainingPool.length > 0) {
      const replacement = remainingPool[Math.floor(Math.random() * remainingPool.length)]
      setDecision({ place: replacement, mode: decision?.mode ?? 'wheel' })
      if (needsExactAddressResolution(replacement)) {
        handleEnsureExactAddress(replacement)
      }
    } else {
      setDecision(null)
    }
  }

  const handleHideBadPlace = useCallback(
    (place: FoodPlace) => {
      setHiddenPlaceIds((prev) => (prev.includes(place.id) ? prev : [...prev, place.id]))
      setDecision((prev) => (prev && prev.place.id === place.id ? null : prev))
      showToast(`🗑️ Đã xóa "${place.name}" khỏi danh sách quán!`)
    },
    [showToast]
  )

  const handleToggleFavorite = (place: FoodPlace) => {
    setFavorites((prev) => {
      const exists = prev.some((f) => f.id === place.id)
      const next = exists
        ? prev.filter((f) => f.id !== place.id)
        : [{ ...place, source: 'favorite' as const }, ...prev]
      showToast(
        exists
          ? `Đã bỏ "${place.name}" khỏi Quán Tủ`
          : `🥀 Đã lưu "${place.name}" vào Quán Tủ của 2 đứa!`
      )
      if (primaryFriend) {
        pushSharedCoupleData(primaryFriend.roomId, { favorites: next }).catch(() => undefined)
      }
      return next
    })
  }

  const handleOverrideWeather = (cond: WeatherCondition) => {
    const preset = WEATHER_PRESETS[cond]
    setWeather((prev) => ({
      ...prev,
      condition: cond,
      label: preset.label,
      emoji: preset.emoji,
      foodSuggestion: preset.foodSuggestion,
      recommendedTemp: preset.recommendedTemp,
      recommendedCategories: preset.recommendedCategories,
      temperature: prev.isLive ? prev.temperature : preset.defaultTemp,
    }))
  }

  return (
    <div className="min-h-[100dvh] bg-[#090610] text-[#F5EEFF] flex justify-center relative overflow-x-hidden">
      {/* FULLSCREEN MOBILE-OPTIMIZED WALLPAPER LAYER (GPU-lightweight, with default starry night backdrop!) */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden flex justify-center">
        <div className="w-full max-w-[480px] h-[100dvh] relative overflow-hidden">
          {wallpaper.imageUrl ? (
            <>
              {/* Lightweight ambient backdrop when showing full uncropped photo (contain mode) */}
              {wallpaper.fitMode !== 'cover' && (
                <img
                  src={wallpaper.imageUrl}
                  alt=""
                  aria-hidden="true"
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover scale-105 opacity-25"
                />
              )}
              <img
                src={wallpaper.imageUrl}
                alt="Ảnh nền"
                decoding="async"
                className={`relative w-full h-full ${
                  wallpaper.fitMode === 'cover' ? 'object-cover' : 'object-contain'
                }`}
                style={{
                  opacity: wallpaper.opacity,
                  filter: wallpaper.blur > 0 ? `blur(${wallpaper.blur}px)` : 'none',
                  objectPosition: `${wallpaper.posX ?? 50}% ${wallpaper.posY ?? 50}%`,
                  transform:
                    (wallpaper.zoom ?? 1) !== 1
                      ? `scale(${wallpaper.zoom}) translateZ(0)`
                      : 'translateZ(0)',
                }}
              />
            </>
          ) : (
            <img
              src={`${import.meta.env.BASE_URL}bg-default.svg`}
              alt=""
              aria-hidden="true"
              className="w-full h-full object-cover opacity-95"
            />
          )}
        </div>

        {/* Static Dreamy Mystic Ambient Gradients (zero filter:blur / zero 60fps mobile GPU drain) */}
        <div
          className="absolute inset-0"
          style={{
            background: wallpaper.imageUrl
              ? 'radial-gradient(circle at 12% 10%, rgba(225,29,72,0.22) 0%, transparent 45%), radial-gradient(circle at 88% 45%, rgba(147,51,234,0.22) 0%, transparent 48%), linear-gradient(180deg, rgba(9,6,16,0.34) 0%, rgba(14,8,24,0.16) 45%, rgba(9,6,16,0.44) 100%)'
              : 'radial-gradient(circle at 12% 10%, rgba(225,29,72,0.28) 0%, transparent 48%), radial-gradient(circle at 88% 42%, rgba(147,51,234,0.28) 0%, transparent 50%), radial-gradient(ellipse at top, rgba(38,18,64,0.55) 0%, rgba(9,6,16,0.92) 78%)',
          }}
        />
      </div>

      {/* App Shell */}
      <div
        className="w-full max-w-[480px] min-h-[100dvh] flex flex-col relative z-10 sm:border-x sm:border-purple-300/15 app-theme-text"
        data-custom-text={wallpaper.textColor.toLowerCase() !== '#faf5ff' ? 'true' : 'false'}
        data-weight-boost={wallpaper.textBoldness !== 2 ? 'true' : 'false'}
        data-card-blur={(wallpaper.cardBlur ?? 0) > 0 ? 'true' : 'false'}
      >
        {/* Sticky Top Translucent Velvet Header */}
        <header className="sticky top-0 z-30 glass-chrome border-b border-purple-300/18 px-4 pt-3.5 pb-3 space-y-2.5 shadow-[0_8px_28px_rgba(0,0,0,0.32)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setHeaderStickerIdx((i) => (i + 1) % HEADER_STICKER_CYCLE.length)}
                title="Chạm để đổi bé mèo sticker!"
                className="w-11 h-11 rounded-2xl overflow-hidden bg-white border-2 border-pink-300/80 shadow-lg shadow-rose-500/30 shrink-0 animate-sticker-bob cursor-pointer active:scale-90 transition"
              >
                <img
                  src={HEADER_STICKER_CYCLE[headerStickerIdx].src}
                  alt="Sticker mèo dễ thương"
                  className="w-full h-full object-cover"
                />
              </button>
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h1 className="font-mystic text-2xl font-bold tracking-wide text-transparent bg-clip-text bg-gradient-to-r from-[#FFF1F2] via-[#FBCFE8] to-[#D8B4FE] leading-none">
                    Chọn món ăn nào
                  </h1>
                  {loveDaysCount !== null && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-500/25 border border-rose-300/45 text-[10px] font-extrabold text-pink-200 leading-none">
                      💕 {loveDaysCount} ngày
                    </span>
                  )}
                </div>
                <p className="text-[10px] font-medium text-[#DFCEF0] mt-0.5 tracking-wide">
                  {HEADER_STICKER_CYCLE[headerStickerIdx].caption}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Red Card Veto Counter Pill */}
              <button
                onClick={() => setIsWallpaperModalOpen(true)}
                title="Số Thẻ Đỏ (lượt đổi ý) còn lại của buổi ăn này"
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer ${
                  vetoesRemaining > 0
                    ? 'bg-rose-500/18 border-rose-400/40 text-rose-200 hover:bg-rose-500/25'
                    : 'bg-white/8 border-white/15 text-neutral-400'
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                <span>
                  {vetoesRemaining}/{maxVetoes}
                </span>
              </button>

              {/* Hamburger ☰ Menu / Settings Button */}
              <button
                onClick={() => setIsWallpaperModalOpen(true)}
                title="Mở Cài đặt (Ảnh nền, Màu chữ, Độ trong, Luật chơi)"
                aria-label="Mở menu cài đặt"
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-purple-300/25 text-[#FAF5FF] transition cursor-pointer"
              >
                <Menu className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Exact Location + 1-Tap GPS + Live Weather Bar */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setIsMapModalOpen(true)}
              className="flex-1 min-w-0 px-3 py-2 rounded-2xl bg-[#160D26]/45 hover:bg-[#231538]/60 border border-purple-300/20 hover:border-rose-400/50 flex items-center justify-between gap-2 transition cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <MapPin className="w-4 h-4 text-rose-400 shrink-0" />
                <div className="min-w-0 text-left">
                  <div className="text-xs font-extrabold text-[#FAF5FF] truncate mystic-text-shadow">
                    {selectedArea.name || selectedArea.shortName}
                  </div>
                  <div className="text-[10px] text-[#D8C7EB] truncate">
                    {isLoadingPlaces
                      ? 'Đang triệu hồi quán quanh bạn...'
                      : `${activePlaces.length} quán trong ${selectedArea.radiusMeters / 1000} km · Chạm đổi vị trí`}
                  </div>
                </div>
              </div>
              {isLoadingPlaces && (
                <Loader2 className="w-4 h-4 text-rose-400 animate-spin shrink-0" />
              )}
            </button>

            <button
              onClick={handleQuickHeaderGps}
              disabled={isLocatingHeader}
              title="Định vị GPS chính xác địa chỉ nơi bạn đang ở"
              className="px-2.5 py-2 rounded-2xl bg-rose-500/20 border border-rose-400/35 hover:bg-rose-500/30 text-rose-100 flex flex-col items-center justify-center shrink-0 transition cursor-pointer disabled:opacity-60"
            >
              {isLocatingHeader ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Crosshair className="w-4 h-4" />
              )}
              <span className="text-[9px] font-extrabold leading-tight mt-0.5">Vị trí tôi</span>
            </button>

            <button
              onClick={() => setActiveTab('mood')}
              title="Xem gợi ý món theo thời tiết hiện tại"
              className="px-2.5 py-2 rounded-2xl bg-[#160D26]/45 hover:bg-[#231538]/60 border border-purple-300/20 hover:border-purple-400/45 flex items-center gap-1.5 shrink-0 transition cursor-pointer"
            >
              <span className="text-lg leading-none">{weather.emoji}</span>
              <div className="text-left">
                <div className="text-xs font-extrabold text-[#FAF5FF] leading-tight">
                  {weather.temperature}°C
                </div>
                <div className="text-[10px] font-semibold text-[#B8A8C9] leading-tight max-w-[58px] truncate">
                  {weather.condition === 'rainy'
                    ? 'Đang mưa'
                    : weather.condition === 'sunny_hot'
                      ? 'Nắng nóng'
                      : weather.condition === 'cool'
                        ? 'Se lạnh'
                        : 'Trời mát'}
                </div>
              </div>
            </button>
          </div>

          {/* Venue Type Quick Bar: All vs Street Food vs Sit-down */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              onClick={() => setVenueMode('all')}
              className={`py-1.5 px-2 rounded-xl text-[11px] font-extrabold border transition cursor-pointer truncate ${
                venueMode === 'all'
                  ? 'bg-gradient-to-r from-rose-500 to-purple-600 text-white border-rose-400/50 shadow-md shadow-rose-500/20'
                  : 'bg-[#1A102B]/65 text-[#C9B9DB] border-purple-300/15 hover:border-purple-300/35'
              }`}
            >
              ✨ Tất cả ({allAreaPlaces.length})
            </button>
            <button
              onClick={() => setVenueMode('street')}
              className={`py-1.5 px-2 rounded-xl text-[11px] font-extrabold border transition cursor-pointer truncate ${
                venueMode === 'street'
                  ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-white border-amber-300/50 shadow-md shadow-amber-500/20'
                  : 'bg-[#1A102B]/65 text-[#C9B9DB] border-purple-300/15 hover:border-amber-400/40'
              }`}
            >
              🛵 Vỉa hè ({streetFoodCount})
            </button>
            <button
              onClick={() => setVenueMode('sitdown')}
              className={`py-1.5 px-2 rounded-xl text-[11px] font-extrabold border transition cursor-pointer truncate ${
                venueMode === 'sitdown'
                  ? 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white border-indigo-300/50 shadow-md shadow-indigo-500/20'
                  : 'bg-[#1A102B]/65 text-[#C9B9DB] border-purple-300/15 hover:border-indigo-400/40'
              }`}
            >
              🌙 Ngồi mát ({sitdownCount})
            </button>
          </div>
        </header>

        {/* Floating Toast */}
        {toastMsg && (
          <div className="mx-4 mt-3 px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-[#2D143B]/95 to-[#45122D]/95 border border-rose-400/40 text-[#FFF1F2] text-xs font-bold shadow-xl backdrop-blur-md animate-pop-in text-center">
            {toastMsg}
          </div>
        )}

        {/* Anti-repeat subtle info */}
        {avoidRecentEnabled && recentPlaceIds.size > 0 && (
          <div className="mx-4 mt-2.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-[11px] font-semibold flex items-center justify-between backdrop-blur-xs">
            <span>🌙 Đã tự ẩn {recentPlaceIds.size} quán vừa ăn 3 ngày qua để đổi gió</span>
          </div>
        )}

        {/* Main Active Tab View */}
        <main className="flex-1 px-3.5 sm:px-4 pt-3 pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
          {isLoadingPlaces && (activeTab === 'swipe' || activeTab === 'wheel' || activeTab === 'mood') && (
            <div className="mb-3 px-3.5 py-2.5 rounded-2xl glass-panel border-rose-400/40 flex items-center gap-2.5 animate-pulse">
              <Loader2 className="w-4 h-4 text-rose-400 animate-spin shrink-0" />
              <div className="text-xs font-bold text-[#FAF5FF] truncate">
                Đang quét quán mới quanh {selectedArea.shortName}...
              </div>
            </div>
          )}
          {activeTab === 'swipe' && (
            <SwipeMatchTab
              places={activePlaces}
              vetoedIds={vetoedIds}
              ratings={coupleRatings}
              myProfile={myProfile}
              primaryFriend={primaryFriend}
              areaShortName={selectedArea.shortName}
              onGoToChat={() => setActiveTab('chat')}
              onSelectResult={handleSelectResult}
              onOpenMenu={(p) => {
                setMenuPlace(p)
                handleEnsureExactAddress(p)
              }}
              onEnsureAddress={handleEnsureExactAddress}
              onDeletePlace={handleHideBadPlace}
            />
          )}

          <Suspense
            fallback={
              <div className="glass-panel rounded-3xl py-14 flex flex-col items-center justify-center gap-2 text-xs font-bold text-[#DFCEF0]">
                <Loader2 className="w-5 h-5 text-rose-400 animate-spin" />
                <span>Đang mở nhanh...</span>
              </div>
            }
          >
            {activeTab === 'wheel' && (
              <LuckyWheelTab
                places={activePlaces}
                vetoedIds={vetoedIds}
                areaShortName={selectedArea.shortName}
                onSelectResult={handleSelectResult}
              />
            )}

            {activeTab === 'mood' && (
              <MoodWeatherTab
                places={activePlaces}
                vetoedIds={vetoedIds}
                weather={weather}
                areaShortName={selectedArea.shortName}
                onOverrideWeather={handleOverrideWeather}
                onSelectResult={handleSelectResult}
                onOpenMenu={(p) => {
                  setMenuPlace(p)
                  handleEnsureExactAddress(p)
                }}
              />
            )}

            {activeTab === 'chat' && (
              <ChatFriendsTab
                myProfile={myProfile}
                friends={friends}
                incomingRequests={incomingRequests}
                shareablePlaces={[...favorites, ...activePlaces]}
                pushConfig={pushConfig}
                prefilledFriendCode={prefilledFriendCode}
                onClearPrefilledCode={() => setPrefilledFriendCode(null)}
                onUpdateProfile={setMyProfile}
                onFirebaseConnected={() => setFbSessionKey((k) => k + 1)}
                onMarkChatSeen={handleMarkChatSeen}
                onOpenPushSettings={() => {
                  setSettingsInitialSection('general')
                  setIsWallpaperModalOpen(true)
                }}
                onShowToast={showToast}
              />
            )}

            {activeTab === 'favorites' && (
              <FavoritesHistoryTab
                favorites={favorites}
                history={history}
                areaShortName={selectedArea.shortName}
                avoidRecentEnabled={avoidRecentEnabled}
                includeFavoritesInPool={includeFavoritesInPool}
                maxVetoes={maxVetoes}
                vetoesUsed={vetoesUsed}
                isSyncedCouple={Boolean(primaryFriend)}
                onToggleAvoidRecent={setAvoidRecentEnabled}
                onToggleIncludeFavorites={setIncludeFavoritesInPool}
                onAddFavorite={(p) => {
                  setFavorites((prev) => {
                    const next = [p, ...prev]
                    if (primaryFriend) {
                      pushSharedCoupleData(primaryFriend.roomId, { favorites: next }).catch(() => undefined)
                    }
                    return next
                  })
                  showToast(`🥀 Đã thêm "${p.name}" vào Quán Tủ!`)
                }}
                onRemoveFavorite={(id) =>
                  setFavorites((prev) => {
                    const next = prev.filter((p) => p.id !== id)
                    if (primaryFriend) {
                      pushSharedCoupleData(primaryFriend.roomId, { favorites: next }).catch(() => undefined)
                    }
                    return next
                  })
                }
                onUpdateDiaryNote={(entryId, note) => {
                  setHistory((prev) => {
                    const next = prev.map((h) => (h.id === entryId ? { ...h, diaryNote: note } : h))
                    if (primaryFriend) {
                      pushSharedCoupleData(primaryFriend.roomId, { history: next }).catch(() => undefined)
                    }
                    return next
                  })
                  showToast('📝 Đã lưu nhật ký hẹn hò!')
                }}
                onClearHistory={() => {
                  setHistory([])
                  if (primaryFriend) {
                    pushSharedCoupleData(primaryFriend.roomId, { history: [] }).catch(() => undefined)
                  }
                  showToast('Đã dọn sạch lịch sử đi ăn!')
                }}
                onPickPlace={handleSelectResult}
                onOpenMenu={(p) => {
                  setMenuPlace(p)
                  handleEnsureExactAddress(p)
                }}
                onChangeMaxVetoes={(val) => {
                  setMaxVetoes(val)
                  setVetoesUsed(0)
                  setVetoedIds([])
                }}
                onResetSessionVetoes={() => {
                  setVetoesUsed(0)
                  setVetoedIds([])
                  showToast('🟥 Đã nạp đầy Thẻ Đỏ cho buổi hẹn mới!')
                }}
              />
            )}
          </Suspense>
        </main>

        {/* Bottom Translucent Velvet Navigation Bar (5 Tabs) */}
        <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] z-30 glass-chrome border-t border-purple-300/18 px-1.5 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] grid grid-cols-5 gap-1 shadow-[0_-8px_28px_rgba(0,0,0,0.4)]">
          {(
            [
              ['swipe', 'Quẹt', Flame],
              ['wheel', 'Quay', Disc3],
              ['mood', 'Thời Tiết', CloudSun],
              ['chat', 'Nhắn Tin', MessageCircle],
              ['favorites', 'Quán Tủ', Heart],
            ] as [AppTab, string, React.FC<{ className?: string }>][]
          ).map(([id, label, Icon]) => {
            const active = activeTab === id
            return (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`py-2 px-0.5 rounded-2xl flex flex-col items-center justify-center gap-1 transition cursor-pointer relative ${
                  active
                    ? 'text-rose-300 bg-gradient-to-b from-rose-500/20 to-purple-600/20 border border-rose-400/30 shadow-sm'
                    : 'text-[#9F8DB8] hover:text-[#FAF5FF]'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.5]' : 'stroke-[2]'}`} />
                <span className="text-[10px] font-extrabold leading-none">{label}</span>
                {id === 'chat' && incomingRequests.length + unreadChatCount > 0 && (
                  <span className="absolute top-1 right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-extrabold flex items-center justify-center shadow-sm animate-bounce">
                    {incomingRequests.length + unreadChatCount}
                  </span>
                )}
                {id === 'favorites' && favorites.length > 0 && (
                  <span className="absolute top-1 right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-purple-500 text-white text-[9px] font-extrabold flex items-center justify-center shadow-sm">
                    {favorites.length}
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        {/* Lazy-loaded Modals (mounted ONLY when opened — saves ~250KB+ on initial phone startup!) */}
        <Suspense fallback={null}>
          {isMapModalOpen && (
            <AreaMapModal
              isOpen={isMapModalOpen}
              onClose={() => setIsMapModalOpen(false)}
              selectedArea={selectedArea}
              places={mapPlaces.filter((p) => !hiddenPlaceIds.includes(p.id))}
              isLoadingPlaces={isLoadingPlaces}
              mapStatusText={mapStatusText}
              savedLocations={savedLocations}
              onSaveLocationSlot={(key, area) => {
                const labels = {
                  my_home: { label: 'Nhà Anh', emoji: '🏠' },
                  partner_home: { label: 'Nhà Em', emoji: '🏡' },
                  work: { label: 'Công ty', emoji: '🏢' },
                }[key]
                setSavedLocations((prev) => ({
                  ...prev,
                  [key]: { key, label: labels.label, emoji: labels.emoji, area },
                }))
                showToast(`${labels.emoji} Đã lưu "${area.shortName}" làm ${labels.label}!`)
              }}
              onSelectArea={(nextArea) => {
                setSelectedArea(nextArea)
                setMapPlaces([])
              }}
              onDeletePlace={handleHideBadPlace}
            />
          )}

          {decision && (
            <DecisionModal
              place={decision.place}
              mode={decision.mode}
              weather={weather}
              vetoesRemaining={vetoesRemaining}
              maxVetoes={maxVetoes}
              isFavorite={favorites.some((f) => f.id === decision.place.id)}
              customMenuItems={customMenusByPlace[decision.place.id] || []}
              rating={coupleRatings[decision.place.id]}
              onRatePlace={async (place, stars, note) => {
                const next: CoupleRating = {
                  placeId: place.id,
                  placeName: place.name,
                  stars,
                  note,
                  ratedBy: myProfile.name,
                  updatedAt: Date.now(),
                }
                setCoupleRatings((prev) => ({ ...prev, [place.id]: next }))
                await saveCoupleRating(next)
                showToast(`⭐ Đã chấm ${stars} sao cho "${place.name}" (đã đồng bộ 2 máy)!`)
              }}
              onClose={() => setDecision(null)}
              onConfirmGo={handleConfirmGo}
              onVeto={handleVetoPlace}
              onToggleFavorite={handleToggleFavorite}
              onOpenMenu={(p) => {
                setMenuPlace(p)
                handleEnsureExactAddress(p)
              }}
              onEnsureAddress={handleEnsureExactAddress}
              onDeletePlace={handleHideBadPlace}
              onShareToChat={async (p) => {
                if (friends.length > 0) {
                  try {
                    await sendChatMessage(myProfile, friends[0], { type: 'place', place: p })
                    setDecision(null)
                    setActiveTab('chat')
                    showToast(`💬 Đã gửi quán "${p.name}" rủ ${friends[0].name} đi ăn!`)
                  } catch {
                    showToast('Không gửi được tin nhắn — kiểm tra kết nối Firebase nhé!')
                  }
                } else {
                  setDecision(null)
                  setActiveTab('chat')
                  showToast('💬 Hãy quét mã QR kết bạn trước rồi gửi quán rủ đi ăn nhé!')
                }
              }}
            />
          )}

          {menuPlace && (
            <MenuDrawerModal
              place={menuPlace}
              customItems={customMenusByPlace[menuPlace.id] || []}
              onClose={() => setMenuPlace(null)}
              onAddCustomDish={(placeId, item) => {
                setCustomMenusByPlace((prev) => ({
                  ...prev,
                  [placeId]: [item, ...(prev[placeId] || [])],
                }))
                showToast(`🥀 Đã lưu món "${item.name}" vào menu quán!`)
              }}
              onRemoveCustomDish={(placeId, itemId) => {
                setCustomMenusByPlace((prev) => ({
                  ...prev,
                  [placeId]: (prev[placeId] || []).filter((i) => i.id !== itemId),
                }))
              }}
              onChooseThisPlace={(p) => {
                setDecision({ place: p, mode: 'manual' })
              }}
            />
          )}

          {isWallpaperModalOpen && (
            <WallpaperModal
              isOpen={isWallpaperModalOpen}
              initialSection={settingsInitialSection}
              config={wallpaper}
              myCode={myProfile.code}
              pushConfig={pushConfig}
              avoidRecentEnabled={avoidRecentEnabled}
              includeFavoritesInPool={includeFavoritesInPool}
              maxVetoes={maxVetoes}
              vetoesUsed={vetoesUsed}
              hiddenCount={hiddenPlaceIds.length}
              canInstallPwa={Boolean(deferredInstallPrompt)}
              anniversaryDate={anniversaryDate}
              dislikedPresetIds={dislikedPresetIds}
              customDislikes={customDislikes}
              onSavePushConfig={async (nextCfg) => {
                setPushConfig(nextCfg)
                await savePushConfig(nextCfg)
                if (nextCfg.oneSignalAppId) {
                  initOneSignalPush(nextCfg, myProfile.code)
                }
              }}
              onShowToast={showToast}
              onChangeAnniversaryDate={(date) => {
                setAnniversaryDate(date)
                if (primaryFriend) {
                  pushSharedCoupleData(primaryFriend.roomId, { anniversaryDate: date }).catch(() => undefined)
                }
              }}
              onToggleDislikePreset={(id) => {
                setDislikedPresetIds((prev) =>
                  prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
                )
              }}
              onAddCustomDislike={(kw) => {
                setCustomDislikes((prev) => (prev.includes(kw) ? prev : [...prev, kw]))
                showToast(`🚫 App sẽ tự động né món "${kw}"!`)
              }}
              onRemoveCustomDislike={(kw) => {
                setCustomDislikes((prev) => prev.filter((x) => x !== kw))
              }}
              onInstallPwa={async () => {
                if (!deferredInstallPrompt) return
                deferredInstallPrompt.prompt()
                await deferredInstallPrompt.userChoice
                setDeferredInstallPrompt(null)
              }}
              onClose={() => {
                setIsWallpaperModalOpen(false)
                setSettingsInitialSection('appearance')
              }}
              onChange={setWallpaper}
              onToggleAvoidRecent={setAvoidRecentEnabled}
              onToggleIncludeFavorites={setIncludeFavoritesInPool}
              onChangeMaxVetoes={(val) => {
                setMaxVetoes(val)
                setVetoesUsed(0)
                setVetoedIds([])
              }}
              onResetSessionVetoes={() => {
                setVetoesUsed(0)
                setVetoedIds([])
                showToast('🟥 Đã nạp đầy Thẻ Đỏ cho buổi hẹn mới!')
              }}
              onRestoreHiddenPlaces={() => {
                setHiddenPlaceIds([])
                showToast('✨ Đã khôi phục toàn bộ quán từng ẩn!')
              }}
            />
          )}
        </Suspense>
      </div>
    </div>
  )
}

export default App
