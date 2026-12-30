import React, { lazy, Suspense, useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import {
  ArrowLeft,
  Bell,
  BellRing,
  Camera,
  Check,
  Copy,
  Database,
  ExternalLink,
  MapPin,
  QrCode,
  Send,
  Smile,
  UserPlus,
  Utensils,
  X,
} from 'lucide-react'
import {
  ChatMessage,
  FoodPlace,
  FriendContact,
  FriendRequest,
  UserProfile,
} from '../types'
import { ALL_CARD_STICKERS, resolveStickerUrl, STICKERS } from '../data/stickerPack'
import { buildGoogleMapsSearchUrl } from '../services/mapService'
import {
  acceptFriendRequest,
  buildRoomId,
  clearCustomFirebaseConfig,
  getChatDatabase,
  getEnvFirebaseConfig,
  normalizeFriendCode,
  parseFirebaseConfigText,
  rejectFriendRequest,
  saveAndInitFirebaseConfig,
  saveProfile,
  sendChatMessage,
  sendFriendRequest,
  subscribeChatMessages,
  syncUserProfileToCloud,
} from '../services/chatService'
const QrScannerModal = lazy(() =>
  import('./QrScannerModal').then((m) => ({ default: m.QrScannerModal }))
)
import {
  enablePhoneNotifications,
  getNotificationPermissionState,
  isRemotePushConfigured,
  PushConfig,
} from '../services/pushService'

interface ChatFriendsTabProps {
  myProfile: UserProfile
  friends: FriendContact[]
  incomingRequests: FriendRequest[]
  shareablePlaces: FoodPlace[]
  pushConfig: PushConfig
  prefilledFriendCode?: string | null
  onClearPrefilledCode: () => void
  onUpdateProfile: (profile: UserProfile) => void
  onFirebaseConnected: () => void
  onMarkChatSeen: (roomId: string) => void
  onOpenPushSettings: () => void
  onShowToast: (msg: string) => void
}

const DEMO_FRIEND: FriendContact = {
  code: 'MEO-DEMO',
  name: 'Bé Mèo (Chat Thử)',
  avatarSticker: STICKERS.couple,
  roomId: 'demo-local',
  since: Date.now(),
  lastMessage: 'Bấm vào đây để thử gửi sticker mèo & thẻ quán ăn nè~ 🐾',
  lastAt: Date.now(),
}

export const ChatFriendsTab: React.FC<ChatFriendsTabProps> = ({
  myProfile,
  friends,
  incomingRequests,
  shareablePlaces,
  pushConfig,
  prefilledFriendCode,
  onClearPrefilledCode,
  onUpdateProfile,
  onFirebaseConnected,
  onMarkChatSeen,
  onOpenPushSettings,
  onShowToast,
}) => {
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermissionState()
  )
  const [enablingPush, setEnablingPush] = useState(false)
  const [isFirebaseReady, setIsFirebaseReady] = useState<boolean>(() => Boolean(getChatDatabase()))
  const [showFirebaseSetup, setShowFirebaseSetup] = useState(false)
  const [fbConfigText, setFbConfigText] = useState('')
  const [fbError, setFbError] = useState<string | null>(null)

  const [showMyQr, setShowMyQr] = useState(false)
  const [qrDataUrl, setQrDataUrl] = useState<string>('')
  const [showScanner, setShowScanner] = useState(false)

  const [friendCodeInput, setFriendCodeInput] = useState('')
  const [isSendingReq, setIsSendingReq] = useState(false)
  const [copiedCode, setCopiedCode] = useState(false)

  const [editingName, setEditingName] = useState(false)
  const [nameDraft, setNameDraft] = useState(myProfile.name)

  // Active Chat Room state
  const [activeFriend, setActiveFriend] = useState<FriendContact | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [isLoadingMsgs, setIsLoadingMsgs] = useState(false)
  const [chatReadError, setChatReadError] = useState<string | null>(null)
  const [demoMessages, setDemoMessages] = useState<ChatMessage[]>([
    {
      id: 'demo-1',
      senderCode: 'MEO-DEMO',
      senderName: 'Bé Mèo',
      senderAvatar: STICKERS.blush,
      type: 'text',
      text: 'Nay anh tính dẫn em đi ăn gì nè? Đừng bảo tùy nha~ 😋',
      createdAt: Date.now() - 60000,
    },
    {
      id: 'demo-2',
      senderCode: 'MEO-DEMO',
      senderName: 'Bé Mèo',
      senderAvatar: STICKERS.hungry,
      type: 'sticker',
      stickerUrl: STICKERS.hungry,
      createdAt: Date.now() - 40000,
    },
  ])
  const [chatText, setChatText] = useState('')
  const [showStickerTray, setShowStickerTray] = useState(false)
  const [showPlaceTray, setShowPlaceTray] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement | null>(null)
  const onMarkChatSeenRef = useRef(onMarkChatSeen)
  onMarkChatSeenRef.current = onMarkChatSeen

  const activeRoomId = activeFriend
    ? activeFriend.roomId === 'demo-local'
      ? 'demo-local'
      : activeFriend.roomId || buildRoomId(myProfile.code, activeFriend.code)
    : null

  // Prefill friend code if opened via QR link ?addFriend=MEO-XXXX
  useEffect(() => {
    if (prefilledFriendCode) {
      setFriendCodeInput(prefilledFriendCode)
      onClearPrefilledCode()
    }
  }, [prefilledFriendCode, onClearPrefilledCode])

  // Generate QR code encoding invite URL + code (works on both root & GitHub Pages subpath!)
  useEffect(() => {
    const basePath = `${window.location.origin}${window.location.pathname}`
    const inviteUrl = `${basePath}?addFriend=${encodeURIComponent(myProfile.code)}`
    QRCode.toDataURL(inviteUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#1F1033', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => undefined)
  }, [myProfile.code])

  // Subscribe to active chat room messages (stable dependency on activeRoomId ONLY — avoids re-subscribe loops!)
  useEffect(() => {
    if (!activeRoomId) {
      setMessages([])
      setIsLoadingMsgs(false)
      setChatReadError(null)
      return
    }
    if (activeRoomId === 'demo-local') {
      setIsLoadingMsgs(false)
      setChatReadError(null)
      return
    }

    setIsLoadingMsgs(true)
    setChatReadError(null)
    onMarkChatSeenRef.current(activeRoomId)

    const unsub = subscribeChatMessages(
      activeRoomId,
      (list) => {
        setMessages(list)
        setIsLoadingMsgs(false)
        setChatReadError(null)
        onMarkChatSeenRef.current(activeRoomId)
      },
      (errMsg) => {
        setIsLoadingMsgs(false)
        setChatReadError(errMsg)
      }
    )
    return () => unsub()
  }, [activeRoomId])

  const displayedMessages = activeRoomId === 'demo-local' ? demoMessages : messages

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [displayedMessages.length, activeRoomId])

  const handleSaveName = async () => {
    const trimmed = nameDraft.trim() || 'Bé Mèo'
    const next = { ...myProfile, name: trimmed }
    saveProfile(next)
    onUpdateProfile(next)
    setEditingName(false)
    await syncUserProfileToCloud(next)
    onShowToast('✨ Đã cập nhật tên hiển thị!')
  }

  const handleCycleAvatar = async () => {
    const idx = ALL_CARD_STICKERS.indexOf(myProfile.avatarSticker)
    const nextSticker = ALL_CARD_STICKERS[(idx + 1) % ALL_CARD_STICKERS.length]
    const next = { ...myProfile, avatarSticker: nextSticker }
    saveProfile(next)
    onUpdateProfile(next)
    await syncUserProfileToCloud(next)
  }

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(myProfile.code)
      setCopiedCode(true)
      setTimeout(() => setCopiedCode(false), 1800)
      onShowToast(`📋 Đã copy mã bạn bè: ${myProfile.code}`)
    } catch {
      // ignore
    }
  }

  const handleSendRequest = async (codeToUse?: string) => {
    const code = normalizeFriendCode(codeToUse ?? friendCodeInput)
    if (!code) return
    setIsSendingReq(true)
    try {
      const res = await sendFriendRequest(myProfile, code)
      onShowToast(res.message)
      if (res.ok) setFriendCodeInput('')
    } catch {
      onShowToast('Không gửi được lời mời — kiểm tra lại cấu hình Firebase Realtime Database nhé!')
    } finally {
      setIsSendingReq(false)
    }
  }

  const handleAcceptRequest = async (req: FriendRequest) => {
    const friend = await acceptFriendRequest(myProfile, req)
    if (friend) {
      onShowToast(`💖 Đã kết bạn với ${friend.name}! Nhắn tin luôn nào~`)
      setActiveFriend(friend)
    }
  }

  const handleConnectFirebase = async (e: React.FormEvent) => {
    e.preventDefault()
    setFbError(null)
    const parsed = parseFirebaseConfigText(fbConfigText)
    if (!parsed) {
      setFbError(
        'Chưa đọc được cấu hình! Hãy dán đoạn firebaseConfig có đủ apiKey, databaseURL và projectId từ Firebase Console.'
      )
      return
    }
    try {
      await saveAndInitFirebaseConfig(parsed)
      await syncUserProfileToCloud(myProfile)
      setIsFirebaseReady(true)
      setShowFirebaseSetup(false)
      setFbConfigText('')
      onFirebaseConnected()
      onShowToast('🎉 Kết nối Firebase thành công! Giờ 2 máy có thể quét QR kết bạn & chat realtime!')
    } catch {
      setFbError('Kết nối Firebase thất bại. Hãy kiểm tra lại databaseURL và quyền Realtime Database (Test mode).')
    }
  }

  const handleSendPayload = async (
    payload:
      | { type: 'text'; text: string }
      | { type: 'sticker'; stickerUrl: string }
      | { type: 'place'; place: FoodPlace }
  ) => {
    if (!activeFriend) return
    if (payload.type === 'text' && !payload.text.trim()) return

    if (activeFriend.roomId === 'demo-local') {
      const newMsg: ChatMessage = {
        id: `demo-${Date.now()}`,
        senderCode: myProfile.code,
        senderName: myProfile.name,
        senderAvatar: myProfile.avatarSticker,
        type: payload.type,
        text: payload.type === 'text' ? payload.text.trim() : undefined,
        stickerUrl: payload.type === 'sticker' ? payload.stickerUrl : undefined,
        place:
          payload.type === 'place'
            ? {
                id: payload.place.id,
                name: payload.place.name,
                dishType: payload.place.dishType,
                address: payload.place.address,
                area: payload.place.area,
                emoji: payload.place.emoji,
                lat: payload.place.lat,
                lng: payload.place.lng,
                priceLevel: payload.place.priceLevel,
                category: payload.place.category,
                googleMapsUrl: payload.place.googleMapsUrl,
              }
            : undefined,
        createdAt: Date.now(),
      }
      setDemoMessages((prev) => [...prev, newMsg])
      setChatText('')
      setShowStickerTray(false)
      setShowPlaceTray(false)
      return
    }

    try {
      await sendChatMessage(myProfile, activeFriend, payload)
      setChatText('')
      setShowStickerTray(false)
      setShowPlaceTray(false)
    } catch {
      onShowToast('Lỗi gửi tin nhắn — kiểm tra kết nối mạng hoặc Firebase nhé!')
    }
  }

  // ==================== ACTIVE CHAT ROOM VIEW ====================
  if (activeFriend) {
    return (
      <div className="glass-panel rounded-3xl overflow-hidden flex flex-col h-[calc(100dvh-230px)] min-h-[430px]">
        {/* Chat Room Header */}
        <div className="px-3.5 py-2.5 bg-black/35 border-b border-purple-300/20 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setActiveFriend(null)}
              className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <img
              src={resolveStickerUrl(activeFriend.avatarSticker || STICKERS.couple)}
              alt={activeFriend.name}
              className="w-9 h-9 rounded-xl object-cover bg-white border border-pink-300/80 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-[#FAF5FF] truncate">
                {activeFriend.name}
              </div>
              <div className="text-[10px] text-[#DFCEF0] font-semibold">
                {activeFriend.roomId === 'demo-local'
                  ? 'Phòng thử nghiệm trên máy này'
                  : `Mã: ${activeFriend.code} · Trực tuyến 💚`}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={async () => {
              await handleSendPayload({
                type: 'text',
                text: '🆘 Đói quá rồi đi ăn thôi người yêu ơi!! Chọn món lẹ đi~ 🍜',
              })
              await handleSendPayload({ type: 'sticker', stickerUrl: STICKERS.hungry })
              onShowToast('🆘 Đã bắn tín hiệu ĐÓI QUÁ sang máy người ấy!')
            }}
            className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 text-white text-[10px] font-extrabold shrink-0 shadow-sm cursor-pointer active:scale-95 transition"
            title="Gửi tín hiệu khẩn cấp: Em đói rồi!"
          >
            🆘 Đói rồi!
          </button>
        </div>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-2.5">
          {chatReadError && (
            <div className="p-3 rounded-2xl bg-rose-500/20 border border-rose-400/40 text-rose-100 text-xs font-semibold text-center">
              ⚠️ Lỗi đọc tin nhắn: {chatReadError}
            </div>
          )}

          {isLoadingMsgs && displayedMessages.length === 0 && (
            <div className="text-center py-8 text-xs font-bold text-[#DFCEF0] animate-pulse">
              🐾 Đang tải tin nhắn...
            </div>
          )}

          {!isLoadingMsgs && !chatReadError && displayedMessages.length === 0 && (
            <div className="text-center py-8 space-y-2">
              <img
                src={STICKERS.couple}
                alt="Chào nhau nào"
                className="w-16 h-16 rounded-2xl object-cover bg-white border border-pink-300/75 mx-auto"
              />
              <p className="text-xs font-bold text-[#DFCEF0]">
                Chưa có tin nhắn nào — gửi lời chào hoặc sticker mèo rủ nhau đi ăn thôi~ 🐾
              </p>
            </div>
          )}

          {displayedMessages.map((msg) => {
            if (msg.type === 'system') {
              return (
                <div key={msg.id} className="text-center py-1">
                  <span className="inline-block px-3 py-1 rounded-full bg-purple-500/20 border border-purple-300/25 text-[11px] font-semibold text-[#F3E8FF]">
                    {msg.text}
                  </span>
                </div>
              )
            }

            const isMine = msg.senderCode === myProfile.code
            const timeStr = new Date(msg.createdAt).toLocaleTimeString('vi-VN', {
              hour: '2-digit',
              minute: '2-digit',
            })

            return (
              <div
                key={msg.id}
                className={`flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}
              >
                {!isMine && (
                  <img
                    src={resolveStickerUrl(msg.senderAvatar || activeFriend.avatarSticker || STICKERS.blush)}
                    alt=""
                    className="w-7 h-7 rounded-xl object-cover bg-white border border-pink-200/70 shrink-0"
                  />
                )}

                <div className={`max-w-[78%] space-y-0.5 ${isMine ? 'items-end' : 'items-start'} flex flex-col`}>
                  {msg.type === 'text' && (
                    <div
                      className={`px-3.5 py-2 rounded-2xl text-xs font-semibold leading-relaxed break-words shadow-sm ${
                        isMine
                          ? 'bg-gradient-to-r from-rose-500 to-purple-600 text-white rounded-br-md'
                          : 'bg-black/45 border border-purple-300/20 text-[#FAF5FF] rounded-bl-md'
                      }`}
                    >
                      {msg.text}
                    </div>
                  )}

                  {msg.type === 'sticker' && msg.stickerUrl && (
                    <img
                      src={resolveStickerUrl(msg.stickerUrl)}
                      alt="Sticker mèo"
                      className="w-24 h-24 rounded-2xl object-cover bg-white border-2 border-pink-200/85 shadow-md"
                    />
                  )}

                  {msg.type === 'place' && msg.place && (
                    <a
                      href={buildGoogleMapsSearchUrl({
                        ...msg.place,
                        source: 'map',
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block p-3 rounded-2xl bg-black/45 border border-rose-300/40 hover:border-rose-300 text-left space-y-1 shadow-md"
                    >
                      <div className="text-[10px] font-extrabold uppercase text-rose-300">
                        🍜 Rủ đi ăn quán này nè!
                      </div>
                      <div className="text-xs font-extrabold text-white">
                        {msg.place.emoji} {msg.place.name}
                      </div>
                      <div className="text-[11px] text-rose-200">{msg.place.dishType}</div>
                      <div className="text-[11px] text-sky-200 flex items-center gap-1 pt-0.5">
                        <MapPin className="w-3 h-3 text-rose-400 shrink-0" />
                        <span className="line-clamp-2">{msg.place.address}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </div>
                    </a>
                  )}

                  <span className="text-[9px] text-[#BBA8D1] px-1">{timeStr}</span>
                </div>
              </div>
            )
          })}
          <div ref={messagesEndRef} />
        </div>

        {/* Sticker Tray (All 14 Cute Cat Stickers!) */}
        {showStickerTray && (
          <div className="px-3 py-2.5 bg-black/50 border-t border-purple-300/20 grid grid-cols-5 gap-2 max-h-44 overflow-y-auto shrink-0">
            {ALL_CARD_STICKERS.map((src) => (
              <button
                key={src}
                type="button"
                onClick={() => handleSendPayload({ type: 'sticker', stickerUrl: src })}
                className="aspect-square rounded-2xl overflow-hidden bg-white border border-pink-200/70 hover:scale-105 active:scale-95 transition cursor-pointer"
              >
                <img src={src} alt="Sticker" className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        )}

        {/* Quick Share Restaurant Tray */}
        {showPlaceTray && (
          <div className="px-3 py-2.5 bg-black/50 border-t border-purple-300/20 space-y-1.5 max-h-44 overflow-y-auto shrink-0">
            <div className="text-[11px] font-extrabold text-rose-200">
              🍜 Chọn quán để gửi rủ người ấy đi ăn:
            </div>
            {shareablePlaces.slice(0, 12).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSendPayload({ type: 'place', place: p })}
                className="w-full text-left px-2.5 py-2 rounded-xl bg-white/8 hover:bg-rose-500/25 border border-purple-300/15 flex items-center justify-between gap-2 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">
                    {p.emoji} {p.name}
                  </div>
                  <div className="text-[10px] text-[#DFCEF0] truncate">📍 {p.address}</div>
                </div>
                <span className="px-2 py-1 rounded-lg bg-rose-500 text-white text-[10px] font-extrabold shrink-0">
                  Gửi
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            handleSendPayload({ type: 'text', text: chatText })
          }}
          className="px-3 py-2.5 bg-black/40 border-t border-purple-300/20 flex items-center gap-1.5 shrink-0"
        >
          <button
            type="button"
            onClick={() => {
              setShowStickerTray((s) => !s)
              setShowPlaceTray(false)
            }}
            title="Gửi 14 sticker mèo"
            className={`p-2 rounded-xl border transition cursor-pointer ${
              showStickerTray
                ? 'bg-rose-500 text-white border-rose-300'
                : 'bg-white/10 text-pink-200 border-purple-300/20 hover:bg-white/20'
            }`}
          >
            <Smile className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setShowPlaceTray((s) => !s)
              setShowStickerTray(false)
            }}
            title="Gửi thẻ quán ăn rủ đi ăn"
            className={`p-2 rounded-xl border transition cursor-pointer ${
              showPlaceTray
                ? 'bg-amber-500 text-white border-amber-300'
                : 'bg-white/10 text-amber-200 border-purple-300/20 hover:bg-white/20'
            }`}
          >
            <Utensils className="w-4 h-4" />
          </button>
          <input
            type="text"
            value={chatText}
            onChange={(e) => setChatText(e.target.value)}
            placeholder="Nhắn tin rủ đi ăn..."
            className="flex-1 min-w-0 px-3 py-2 text-xs bg-black/35 border border-purple-300/20 rounded-xl text-white placeholder:text-[#9E8BB8] focus:outline-none focus:border-rose-400"
          />
          <button
            type="submit"
            disabled={!chatText.trim()}
            className="p-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-purple-600 text-white disabled:opacity-40 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    )
  }

  // ==================== FRIENDS & QR CODE HUB VIEW ====================
  const remotePushReady = isRemotePushConfigured(pushConfig)

  const handleEnablePhonePush = async () => {
    setEnablingPush(true)
    try {
      const res = await enablePhoneNotifications(myProfile.code, pushConfig)
      setNotifPerm(res.permission)
      onShowToast(res.message)
    } finally {
      setEnablingPush(false)
    }
  }

  return (
    <div className="space-y-3.5">
      {/* Phone Push Notification Activation Bar */}
      <div className="glass-panel rounded-2xl p-3 flex items-center justify-between gap-2.5 border-rose-300/30">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              notifPerm === 'granted' && remotePushReady
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                : 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
            }`}
          >
            {notifPerm === 'granted' ? (
              <BellRing className="w-4 h-4" />
            ) : (
              <Bell className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-[#FAF5FF] truncate">
              {notifPerm === 'granted' && remotePushReady
                ? 'Thông báo đẩy điện thoại: Đã bật'
                : notifPerm === 'granted'
                  ? 'Thông báo khi mở app: Đã bật'
                  : 'Bật thông báo lên điện thoại'}
            </div>
            <div className="text-[10px] text-[#DFCEF0] leading-snug">
              {notifPerm === 'granted' && remotePushReady
                ? 'Báo tin nhắn & 🆘 Đói rồi kể cả khi tắt hẳn app!'
                : notifPerm === 'granted'
                  ? 'Gắn OneSignal + Worker trong Cài đặt để báo cả lúc khóa máy'
                  : 'Nhận chuông & banner khi người yêu nhắn tin hoặc rủ đi ăn'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {notifPerm !== 'granted' ? (
            <button
              type="button"
              onClick={handleEnablePhonePush}
              disabled={enablingPush}
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-purple-600 text-white text-[11px] font-extrabold cursor-pointer shadow-sm disabled:opacity-50"
            >
              {enablingPush ? 'Đang bật...' : 'Bật ngay'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenPushSettings}
              className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-purple-300/25 text-[10px] font-extrabold text-pink-200 cursor-pointer"
            >
              {remotePushReady ? 'Kiểm tra' : 'Cài Push'}
            </button>
          )}
        </div>
      </div>

      {/* My Profile & Friend Code Card */}
      <div className="glass-panel rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handleCycleAvatar}
              title="Chạm để đổi ảnh đại diện mèo"
              className="w-13 h-13 rounded-2xl overflow-hidden bg-white border-2 border-pink-300/80 shrink-0 cursor-pointer active:scale-95 transition"
            >
              <img
                src={resolveStickerUrl(myProfile.avatarSticker)}
                alt="Avatar"
                className="w-full h-full object-cover"
              />
            </button>
            <div className="min-w-0">
              {editingName ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    maxLength={24}
                    className="w-32 px-2 py-1 text-xs bg-black/40 border border-rose-400 rounded-lg text-white"
                  />
                  <button
                    type="button"
                    onClick={handleSaveName}
                    className="px-2 py-1 rounded-lg bg-emerald-500 text-white text-[10px] font-bold cursor-pointer"
                  >
                    Lưu
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(myProfile.name)
                    setEditingName(true)
                  }}
                  className="text-sm font-extrabold text-[#FAF5FF] hover:underline truncate block cursor-pointer"
                >
                  {myProfile.name} ✏️
                </button>
              )}

              <div className="flex items-center gap-1.5 mt-1">
                <span className="px-2 py-0.5 rounded-lg bg-rose-500/20 border border-rose-400/35 text-rose-200 text-xs font-extrabold tracking-wider">
                  {myProfile.code}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="text-[11px] text-sky-300 hover:underline flex items-center gap-0.5 cursor-pointer"
                >
                  {copiedCode ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedCode ? 'Đã copy' : 'Copy mã'}
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowFirebaseSetup((s) => !s)}
            title="Cài đặt kết nối Firebase"
            className={`px-2.5 py-1.5 rounded-xl border text-[10px] font-extrabold flex items-center gap-1 shrink-0 cursor-pointer ${
              isFirebaseReady
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                : 'bg-amber-500/20 border-amber-400/40 text-amber-200'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            {isFirebaseReady ? 'Online' : 'Kết nối'}
          </button>
        </div>

        {/* 2 Big QR Actions */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setShowMyQr((s) => !s)}
            className="py-2.5 px-3 rounded-2xl bg-gradient-to-r from-rose-500 to-purple-600 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
          >
            <QrCode className="w-4 h-4" />
            {showMyQr ? 'Ẩn Mã QR của tôi' : 'Hiện Mã QR của tôi'}
          </button>
          <button
            type="button"
            onClick={() => setShowScanner(true)}
            className="py-2.5 px-3 rounded-2xl bg-white/12 hover:bg-white/20 border border-purple-300/25 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Camera className="w-4 h-4 text-rose-300" />
            Quét QR Kết Bạn
          </button>
        </div>

        {/* Collapsible My QR Code Display */}
        {showMyQr && qrDataUrl && (
          <div className="bg-black/35 rounded-2xl border border-purple-300/20 p-4 text-center space-y-2.5 animate-pop-in">
            <div className="inline-block p-3 bg-white rounded-2xl shadow-lg">
              <img src={qrDataUrl} alt="Mã QR kết bạn" className="w-44 h-44" />
            </div>
            <div className="text-xs font-extrabold text-[#FAF5FF]">
              Mã bạn bè: <span className="text-rose-300 tracking-widest">{myProfile.code}</span>
            </div>
            <p className="text-[11px] text-[#DFCEF0]">
              Đưa người ấy quét mã QR này (bằng nút <b>Quét QR</b> trong app hoặc Camera thường) → bạn bấm <b>Chấp nhận</b> là nhắn tin được ngay!
            </p>
          </div>
        )}

        {/* Manual Friend Code Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            handleSendRequest()
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={friendCodeInput}
            onChange={(e) => setFriendCodeInput(e.target.value)}
            placeholder="Hoặc nhập mã bạn bè (VD: MEO-8K2P)..."
            className="flex-1 px-3 py-2 text-xs bg-black/35 border border-purple-300/20 rounded-xl text-white placeholder:text-[#9E8BB8] uppercase focus:outline-none focus:border-rose-400"
          />
          <button
            type="submit"
            disabled={isSendingReq || !friendCodeInput.trim()}
            className="px-3.5 py-2 rounded-xl bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/45 text-rose-100 text-xs font-extrabold flex items-center gap-1 cursor-pointer disabled:opacity-50"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Kết bạn
          </button>
        </form>
      </div>

      {/* Firebase Connection Setup Panel (shown when not yet configured or when clicked) */}
      {(!isFirebaseReady || showFirebaseSetup) && (
        <div className="glass-panel rounded-3xl p-4 space-y-3 border-amber-400/35">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-xs font-extrabold text-amber-200 flex items-center gap-1.5">
                <Database className="w-4 h-4" />
                {isFirebaseReady
                  ? 'Đã kết nối Firebase Realtime Chat'
                  : 'Kích hoạt Chat giữa 2 điện thoại (Firebase miễn phí)'}
              </h3>
              <p className="text-[11px] text-[#DFCEF0] mt-1 leading-relaxed">
                Để 2 điện thoại quét QR kết bạn & nhắn tin realtime, vào <b>console.firebase.google.com</b> → Tạo project → Bật <b>Realtime Database (Test mode)</b> → Copy đoạn <b>firebaseConfig</b> dán vào dưới đây (hoặc gắn vào Netlify Env):
              </p>
            </div>
            {isFirebaseReady && (
              <button
                onClick={() => setShowFirebaseSetup(false)}
                className="p-1 text-[#C4B4D6] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {!getEnvFirebaseConfig() && (
            <form onSubmit={handleConnectFirebase} className="space-y-2">
              <textarea
                rows={4}
                value={fbConfigText}
                onChange={(e) => setFbConfigText(e.target.value)}
                placeholder={'Dán đoạn firebaseConfig từ Firebase Console vào đây...\nVD: { apiKey: "...", databaseURL: "https://...-default-rtdb.firebaseio.com", projectId: "..." }'}
                className="w-full p-2.5 text-[11px] font-mono bg-black/45 border border-purple-300/25 rounded-xl text-white placeholder:text-[#8E7CA8] focus:outline-none focus:border-amber-400"
              />
              {fbError && <div className="text-[11px] text-rose-300 font-semibold">{fbError}</div>}
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 text-white text-xs font-extrabold cursor-pointer"
                >
                  Lưu & Kết nối Firebase ngay
                </button>
                {isFirebaseReady && (
                  <button
                    type="button"
                    onClick={async () => {
                      await clearCustomFirebaseConfig()
                      setIsFirebaseReady(false)
                      onShowToast('Đã ngắt cấu hình Firebase cục bộ')
                    }}
                    className="px-3 py-2 rounded-xl bg-white/10 text-xs font-bold text-rose-200 cursor-pointer"
                  >
                    Ngắt
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      )}

      {/* Incoming Friend Requests (Accept / Reject) */}
      {incomingRequests.length > 0 && (
        <div className="glass-panel rounded-3xl p-4 space-y-2.5 border-rose-400/50 mystic-glow">
          <div className="text-xs font-extrabold text-rose-200 uppercase">
            💌 Lời mời kết bạn ({incomingRequests.length})
          </div>
          {incomingRequests.map((req) => (
            <div
              key={req.fromCode}
              className="p-3 rounded-2xl bg-black/35 border border-rose-300/30 flex items-center justify-between gap-2.5"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={resolveStickerUrl(req.fromAvatar || STICKERS.shyPeek)}
                  alt={req.fromName}
                  className="w-10 h-10 rounded-xl object-cover bg-white border border-pink-300/75 shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-white truncate">{req.fromName}</div>
                  <div className="text-[10px] text-rose-200 font-bold">Mã: {req.fromCode}</div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleAcceptRequest(req)}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-extrabold cursor-pointer"
                >
                  Chấp nhận
                </button>
                <button
                  type="button"
                  onClick={() => rejectFriendRequest(myProfile.code, req.fromCode)}
                  className="p-1.5 rounded-xl bg-white/10 hover:bg-rose-500/30 text-rose-200 cursor-pointer"
                  title="Từ chối"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Friends List */}
      <div className="glass-panel rounded-3xl p-4 space-y-2.5">
        <div className="text-xs font-extrabold text-[#FAF5FF] uppercase tracking-wide">
          💬 Danh sách Bạn Bè ({friends.length})
        </div>

        {friends.map((f) => (
          <button
            key={f.code}
            type="button"
            onClick={() => setActiveFriend(f)}
            className="w-full p-3 rounded-2xl bg-black/30 hover:bg-rose-500/20 border border-purple-300/20 hover:border-rose-400/50 flex items-center gap-3 transition text-left cursor-pointer"
          >
            <img
              src={resolveStickerUrl(f.avatarSticker || STICKERS.couple)}
              alt={f.name}
              className="w-11 h-11 rounded-2xl object-cover bg-white border-2 border-pink-200/80 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-extrabold text-white truncate">{f.name}</span>
                <span className="text-[10px] text-rose-200 font-bold shrink-0">{f.code}</span>
              </div>
              <div className="text-xs text-[#DFCEF0] truncate mt-0.5">
                {f.lastMessage || 'Chạm để nhắn tin cùng nhau~'}
              </div>
            </div>
          </button>
        ))}

        {/* Demo room so user can try stickers & restaurant cards immediately even before pasting Firebase config */}
        {!isFirebaseReady && (
          <button
            type="button"
            onClick={() => setActiveFriend(DEMO_FRIEND)}
            className="w-full p-3 rounded-2xl bg-purple-500/15 hover:bg-purple-500/25 border border-dashed border-purple-300/35 flex items-center gap-3 transition text-left cursor-pointer"
          >
            <img
              src={DEMO_FRIEND.avatarSticker}
              alt="Chat thử"
              className="w-11 h-11 rounded-2xl object-cover bg-white border-2 border-pink-200/80 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-extrabold text-white truncate">{DEMO_FRIEND.name}</div>
              <div className="text-xs text-[#DFCEF0] truncate mt-0.5">
                {DEMO_FRIEND.lastMessage}
              </div>
            </div>
          </button>
        )}

        {isFirebaseReady && friends.length === 0 && (
          <div className="text-center py-4 space-y-2">
            <img
              src={STICKERS.shyPeek}
              alt="Chưa có bạn bè"
              className="w-16 h-16 rounded-2xl object-cover bg-white border border-pink-300/75 mx-auto"
            />
            <p className="text-xs text-[#DFCEF0]">
              Chưa có bạn bè nào — bấm <b>Hiện Mã QR của tôi</b> hoặc <b>Quét QR Kết Bạn</b> ở trên nha!
            </p>
          </div>
        )}
      </div>

      {/* Camera QR Scanner Modal (Lazy-loaded 360KB library only when opening scanner!) */}
      {showScanner && (
        <Suspense fallback={null}>
          <QrScannerModal
            isOpen={showScanner}
            onClose={() => setShowScanner(false)}
            onScanSuccess={(decoded) => {
              const code = normalizeFriendCode(decoded)
              setFriendCodeInput(code)
              handleSendRequest(code)
            }}
          />
        </Suspense>
      )}
    </div>
  )
}
