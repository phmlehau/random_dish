import React, { useEffect, useState } from 'react'
import confetti from 'canvas-confetti'
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Heart,
  MapPin,
  MessageCircle,
  Navigation,
  ShieldAlert,
  Sparkles,
  Star,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react'
import { CATEGORY_META, FoodPlace, MenuItem, PRICE_META } from '../types'
import {
  buildGoogleMapsDirectionUrl,
  buildGoogleMapsSearchUrl,
  formatDistance,
  needsExactAddressResolution,
} from '../services/mapService'
import { FUNNY_VETO_LINES } from '../data/curatedPlaces'
import { LiveWeather } from '../services/weatherService'
import { formatVnd, getResolvedMenuForPlace } from '../data/menuCatalog'
import { getRandomStickerForCard, STICKERS } from '../data/stickerPack'
import {
  buildGrabFoodReviewUrl,
  buildShopeeFoodReviewUrl,
  CoupleRating,
} from '../services/ratingService'
import { WHO_PAYS_OPTIONS } from '../services/coupleSyncService'

interface DecisionModalProps {
  place: FoodPlace | null
  mode: 'swipe' | 'wheel' | 'mood' | 'manual'
  weather: LiveWeather
  vetoesRemaining: number
  maxVetoes: number
  isFavorite: boolean
  customMenuItems: MenuItem[]
  rating?: CoupleRating
  onRatePlace: (place: FoodPlace, stars: number, note?: string) => void
  onClose: () => void
  onConfirmGo: (place: FoodPlace, paidBy?: string) => void
  onVeto: (place: FoodPlace) => void
  onToggleFavorite: (place: FoodPlace) => void
  onOpenMenu: (place: FoodPlace) => void
  onEnsureAddress: (place: FoodPlace) => void
  onDeletePlace: (place: FoodPlace) => void
  onShareToChat?: (place: FoodPlace) => void
}

const MODE_LABELS: Record<'swipe' | 'wheel' | 'mood' | 'manual', string> = {
  swipe: '💘 2 Đứa Đã Match Lá Bài Này!',
  wheel: '🔮 Vòng Xoay Định Mệnh Đã Phán!',
  mood: '🌙 Trợ Lý Thời Tiết & Gu Ăn Chốt!',
  manual: '🥀 Đã Chọn Từ Quán Tủ!',
}

export const DecisionModal: React.FC<DecisionModalProps> = ({
  place,
  mode,
  weather,
  vetoesRemaining,
  maxVetoes,
  isFavorite,
  customMenuItems,
  rating,
  onRatePlace,
  onClose,
  onConfirmGo,
  onVeto,
  onToggleFavorite,
  onOpenMenu,
  onEnsureAddress,
  onDeletePlace,
  onShareToChat,
}) => {
  const [copied, setCopied] = useState(false)
  const [shakeBlocked, setShakeBlocked] = useState(false)
  const [vetoNotice, setVetoNotice] = useState<string | null>(null)
  const [whoPaysResult, setWhoPaysResult] = useState<string | null>(null)
  const [isRollingPay, setIsRollingPay] = useState(false)

  const handleRollWhoPays = () => {
    if (isRollingPay) return
    setIsRollingPay(true)
    let ticks = 0
    const interval = window.setInterval(() => {
      const pick = WHO_PAYS_OPTIONS[Math.floor(Math.random() * WHO_PAYS_OPTIONS.length)]
      setWhoPaysResult(pick.label)
      ticks++
      if (ticks >= 12) {
        window.clearInterval(interval)
        setIsRollingPay(false)
        confetti({
          particleCount: 40,
          spread: 55,
          origin: { y: 0.7 },
        })
      }
    }, 95)
  }

  useEffect(() => {
    if (!place) return
    if (needsExactAddressResolution(place)) {
      onEnsureAddress(place)
    }
  }, [place?.id, place?.address])

  useEffect(() => {
    if (!place) return
    setCopied(false)
    setVetoNotice(null)
    confetti({
      particleCount: 75,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#F43F5E', '#A855F7', '#FDE68A', '#FB7185'],
    })
  }, [place?.id])

  if (!place) return null

  const catMeta = CATEGORY_META[place.category]
  const priceMeta = PRICE_META[place.priceLevel]
  const dirUrl = buildGoogleMapsDirectionUrl(place)
  const searchUrl = buildGoogleMapsSearchUrl(place)
  const resolvedMenu = getResolvedMenuForPlace(place, customMenuItems)

  const handleCopyAddress = async () => {
    try {
      await navigator.clipboard.writeText(`${place.name} - ${place.address}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // ignore
    }
  }

  const handleVetoClick = () => {
    if (vetoesRemaining <= 0) {
      setShakeBlocked(true)
      setVetoNotice(FUNNY_VETO_LINES[FUNNY_VETO_LINES.length - 1])
      setTimeout(() => setShakeBlocked(false), 450)
      return
    }
    onVeto(place)
  }

  const weatherMatch =
    weather.recommendedTemp === 'ca_hai' ||
    place.temp === 'ca_hai' ||
    place.temp === weather.recommendedTemp ||
    weather.recommendedCategories.includes(place.category)

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
      <div
        className={`w-full max-w-[440px] max-h-[92vh] glass-panel rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col animate-pop-in mystic-glow ${
          shakeBlocked ? 'animate-shake' : ''
        }`}
      >
        {/* Top Banner */}
        <div
          className="relative px-5 pt-5 pb-6 text-white shrink-0"
          style={{
            background: `linear-gradient(135deg, rgba(24,10,42,0.95) 0%, ${place.accentColor}CC 100%)`,
          }}
        >
          <button
            onClick={onClose}
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-black/35 hover:bg-black/55 border border-white/15 flex items-center justify-center transition cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4 text-white" />
          </button>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/35 border border-white/15 backdrop-blur-xs text-xs font-bold mb-3">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            {MODE_LABELS[mode]}
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-15 h-15 rounded-2xl bg-[#150B24]/80 border border-purple-300/25 shadow-lg flex items-center justify-center text-3xl shrink-0">
                {place.emoji}
              </div>
              <div className="min-w-0">
                <h2 className="text-xl font-extrabold leading-tight break-words">{place.name}</h2>
                <p className="text-sm text-rose-100/90 font-medium mt-1">{place.dishType}</p>
              </div>
            </div>
            <img
              src={mode === 'swipe' ? STICKERS.party : getRandomStickerForCard(place.id, 3)}
              alt="Mèo chúc mừng chốt món"
              className="w-15 h-15 rounded-2xl object-cover bg-white border-2 border-pink-200/85 shadow-lg shrink-0 animate-sticker-bob"
            />
          </div>
        </div>

        {/* Details Body */}
        <div className="p-5 space-y-3.5 overflow-y-auto">
          <div className="flex flex-wrap gap-1.5">
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-purple-500/20 border border-purple-400/30 text-purple-200">
              {catMeta.emoji} {catMeta.label}
            </span>
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-400/18 border border-amber-300/30 text-amber-200">
              💰 {priceMeta.label} ({priceMeta.range})
            </span>
            {place.isStreetFood && (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/20 border border-amber-400/35 text-amber-200">
                🛵 Vỉa hè / Bình dân
              </span>
            )}
            {typeof place.distanceKm === 'number' && (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-sky-500/20 border border-sky-400/30 text-sky-200">
                📍 Cách {formatDistance(place.distanceKm)}
              </span>
            )}
            {weatherMatch && (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/20 border border-emerald-400/30 text-emerald-200">
                {weather.emoji} Hợp trời {weather.temperature}°C
              </span>
            )}
          </div>

          {/* Clickable Address Card -> Opens Google Maps directly! */}
          <div className="bg-black/28 border border-purple-300/20 rounded-2xl p-3.5">
            <div className="flex items-start justify-between gap-2">
              <a
                href={searchUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Bấm để mở quán này trên Google Maps"
                className="flex items-start gap-2 min-w-0 flex-1 group"
              >
                <MapPin className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-[#BBA8D1] flex items-center gap-1">
                    <span>
                      {place.source === 'street_food'
                        ? 'Tìm quán vỉa hè gần vị trí bạn'
                        : 'Địa chỉ cụ thể · Bấm mở GG Maps'}
                    </span>
                    <ExternalLink className="w-3 h-3 text-sky-300" />
                  </div>
                  <div className="text-sm font-semibold text-[#FAF5FF] group-hover:text-sky-200 group-hover:underline mt-0.5 break-words transition">
                    {needsExactAddressResolution(place)
                      ? 'Đang lấy số nhà & tên đường chính xác...'
                      : place.address}
                  </div>
                  {place.openingHours && (
                    <div className="text-xs text-[#B8A8C9] mt-1">🕒 Giờ mở: {place.openingHours}</div>
                  )}
                </div>
              </a>
              <button
                onClick={handleCopyAddress}
                className="shrink-0 px-2.5 py-1.5 rounded-lg bg-white/10 border border-purple-300/20 text-xs font-bold text-[#F3E8FF] hover:border-rose-400 transition flex items-center gap-1 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Đã copy
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>
          </div>

          {/* ShopeeFood / GrabFood Real Star Lookup + Couple 5-Star Rating */}
          <div className="bg-black/30 border border-purple-300/20 rounded-2xl p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold text-[#FAF5FF]">
                ⭐ Xem số sao & đánh giá thật của quán:
              </span>
              <div className="flex items-center gap-1.5">
                <a
                  href={buildShopeeFoodReviewUrl(place)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2 py-1 rounded-lg bg-orange-500/25 border border-orange-400/45 text-orange-200 hover:bg-orange-500/35 text-[10px] font-extrabold flex items-center gap-1"
                >
                  ShopeeFood <ExternalLink className="w-2.5 h-2.5" />
                </a>
                <a
                  href={buildGrabFoodReviewUrl(place)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2 py-1 rounded-lg bg-emerald-500/25 border border-emerald-400/45 text-emerald-200 hover:bg-emerald-500/35 text-[10px] font-extrabold flex items-center gap-1"
                >
                  GrabFood <ExternalLink className="w-2.5 h-2.5" />
                </a>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-purple-300/15">
              <span className="text-[11px] font-bold text-[#DFCEF0]">
                {rating
                  ? `2 đứa chấm: ${rating.stars}/5⭐ (${rating.ratedBy})`
                  : 'Chấm điểm riêng của 2 đứa:'}
              </span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onRatePlace(place, s)}
                    className="p-0.5 hover:scale-115 active:scale-95 transition cursor-pointer"
                    title={`Chấm ${s} sao cho quán này`}
                  >
                    <Star
                      className={`w-4 h-4 ${
                        (rating?.stars || 0) >= s
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-[#7F6D99]'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Signature Menu Preview */}
          <div className="bg-black/35 border border-purple-300/18 rounded-2xl p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-extrabold text-[#FAF5FF] flex items-center gap-1.5">
                <UtensilsCrossed className="w-3.5 h-3.5 text-rose-400" />
                {resolvedMenu.isCurated ? 'Món nổi bật tại quán' : 'Menu tham khảo'}
              </div>
              <button
                onClick={() => onOpenMenu(place)}
                className="text-[11px] font-extrabold text-rose-300 hover:underline cursor-pointer"
              >
                Xem full Menu & Tính tiền →
              </button>
            </div>
            <div className="space-y-1">
              {resolvedMenu.items.slice(0, 3).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 text-xs bg-white/6 px-2.5 py-1.5 rounded-xl border border-purple-300/10"
                >
                  <span className="font-semibold text-[#F3E8FF] truncate">{item.name}</span>
                  <span className="font-extrabold text-rose-300 shrink-0">
                    {formatVnd(item.price)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Google Maps, Menu & Share to Chat Actions */}
          <div className="grid grid-cols-3 gap-2">
            <a
              href={dirUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="py-2.5 px-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-[11px] flex items-center justify-center gap-1 shadow-sm transition"
            >
              <Navigation className="w-3.5 h-3.5 shrink-0" />
              {place.source === 'street_food' ? 'Tìm gần nhất' : 'Chỉ đường'}
            </a>
            <button
              onClick={() => onOpenMenu(place)}
              className="py-2.5 px-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-bold text-[11px] flex items-center justify-center gap-1 border border-rose-400/35 transition cursor-pointer"
            >
              <UtensilsCrossed className="w-3.5 h-3.5 shrink-0" />
              Xem Menu
            </button>
            {onShareToChat ? (
              <button
                onClick={() => onShareToChat(place)}
                className="py-2.5 px-2 rounded-xl bg-purple-500/25 hover:bg-purple-500/35 text-purple-100 font-bold text-[11px] flex items-center justify-center gap-1 border border-purple-400/40 transition cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                Gửi Chat
              </button>
            ) : (
              <a
                href={searchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2.5 px-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 text-purple-200 font-bold text-[11px] flex items-center justify-center gap-1 border border-purple-400/35 transition"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                Review
              </a>
            )}
          </div>

          {/* Mini-Game: Who Pays Today? */}
          <div className="bg-black/30 border border-amber-300/25 rounded-2xl p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-extrabold text-amber-200">
                🎲 Mini-game: Hôm nay ai bao?
              </div>
              <div className="text-xs font-bold text-[#FAF5FF] mt-0.5 truncate">
                {whoPaysResult || 'Bấm quay thử kèo trả tiền siêu vui~'}
              </div>
            </div>
            <button
              type="button"
              onClick={handleRollWhoPays}
              disabled={isRollingPay}
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 text-white text-[11px] font-extrabold shrink-0 cursor-pointer disabled:opacity-60"
            >
              {isRollingPay ? 'Đang quay...' : whoPaysResult ? 'Quay lại' : 'Quay kèo!'}
            </button>
          </div>

          {/* Confirm + Save Favorite */}
          <div className="flex gap-2">
            <button
              onClick={() => onConfirmGo(place, whoPaysResult || undefined)}
              className="flex-1 py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-extrabold text-sm shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <CheckCircle2 className="w-5 h-5" />
              Chốt đơn! Lên xe đi ăn
            </button>
            <button
              onClick={() => onToggleFavorite(place)}
              title={isFavorite ? 'Bỏ khỏi Quán tủ' : 'Lưu vào Quán tủ của 2 đứa'}
              className={`px-4 rounded-2xl border-2 flex items-center justify-center transition cursor-pointer ${
                isFavorite
                  ? 'bg-rose-500/25 border-rose-400 text-rose-300'
                  : 'bg-white/8 border-purple-300/20 text-[#C4B4D6] hover:border-rose-400/50 hover:text-rose-300'
              }`}
            >
              <Heart className={`w-5 h-5 ${isFavorite ? 'fill-rose-400 text-rose-400' : ''}`} />
            </button>
          </div>

          {/* Red Card / Veto & Delete Bad Place Section */}
          <div className="pt-2 border-t border-purple-300/15 space-y-2">
            {vetoNotice && (
              <div className="text-xs font-semibold text-rose-200 bg-rose-500/20 border border-rose-400/35 rounded-xl px-3 py-2 flex items-center gap-2">
                <img
                  src={STICKERS.pout}
                  alt="Mèo dỗi phồng má"
                  className="w-9 h-9 rounded-xl object-cover bg-white border border-pink-200/70 shrink-0"
                />
                <span>{vetoNotice}</span>
              </div>
            )}
            <div className="flex gap-2">
              <button
                onClick={handleVetoClick}
                className={`flex-1 py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer border ${
                  vetoesRemaining > 0
                    ? 'bg-rose-500/18 hover:bg-rose-500/28 text-rose-200 border-rose-400/40'
                    : 'bg-white/6 text-[#8E7CA8] border-white/10'
                }`}
              >
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {vetoesRemaining > 0
                    ? `🟥 Thẻ Đỏ — Đổi món (${vetoesRemaining}/${maxVetoes})`
                    : '🚫 Hết Thẻ Đỏ — Đi ăn thôi!'}
                </span>
              </button>
              <button
                onClick={() => onDeletePlace(place)}
                title="Xóa quán này khỏi app nếu không tìm thấy hoặc đã đóng cửa"
                className="px-3 py-2.5 rounded-xl bg-white/8 hover:bg-rose-500/25 border border-white/15 text-[#D8C5EC] hover:text-rose-200 text-xs font-bold flex items-center gap-1 transition cursor-pointer shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Xóa quán
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
