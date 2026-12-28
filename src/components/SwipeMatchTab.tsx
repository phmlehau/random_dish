import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Check,
  ExternalLink,
  Heart,
  MapPin,
  RotateCcw,
  Sparkles,
  Star,
  Trash2,
  User,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react'
import { CATEGORY_META, FoodCategory, FoodPlace, PRICE_META } from '../types'
import {
  buildGoogleMapsSearchUrl,
  formatDistance,
  needsExactAddressResolution,
} from '../services/mapService'
import { getShuffledStickerList, STICKERS } from '../data/stickerPack'
import {
  buildGrabFoodReviewUrl,
  buildShopeeFoodReviewUrl,
  CoupleRating,
} from '../services/ratingService'

interface SwipeMatchTabProps {
  places: FoodPlace[]
  vetoedIds: string[]
  ratings: Record<string, CoupleRating>
  onSelectResult: (place: FoodPlace, mode: 'swipe') => void
  onOpenMenu: (place: FoodPlace) => void
  onEnsureAddress: (place: FoodPlace) => void
  onDeletePlace: (place: FoodPlace) => void
}

type StyleFilter = 'all' | 'mat' | 'nong' | FoodCategory

const STYLE_FILTERS: { id: StyleFilter; label: string }[] = [
  { id: 'all', label: '✨ Tất cả' },
  { id: 'nuoc', label: '🍜 Đồ nước' },
  { id: 'mat', label: '🧊 Mát / Lạnh' },
  { id: 'kho', label: '🍛 Đồ khô / Cơm' },
  { id: 'lau_nuong', label: '🍲 Lẩu & Nướng' },
  { id: 'han_nhat', label: '🍣 Hàn / Nhật' },
  { id: 'an_vat', label: '🥟 Ăn vặt' },
  { id: 'au', label: '🍕 Đồ Âu' },
  { id: 'cafe', label: '🧋 Trà sữa / Cafe' },
]

export const SwipeMatchTab: React.FC<SwipeMatchTabProps> = ({
  places,
  vetoedIds,
  ratings,
  onSelectResult,
  onOpenMenu,
  onEnsureAddress,
  onDeletePlace,
}) => {
  const [coupleMode, setCoupleMode] = useState(true)
  const [styleFilter, setStyleFilter] = useState<StyleFilter>('all')
  const [deck, setDeck] = useState<FoodPlace[]>([])
  const [deckStickers, setDeckStickers] = useState<string[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)

  const [phase, setPhase] = useState<'p1' | 'handoff' | 'p2' | 'done'>('p1')
  const [p1Likes, setP1Likes] = useState<string[]>([])
  const [p2Likes, setP2Likes] = useState<string[]>([])
  const [matches, setMatches] = useState<FoodPlace[]>([])

  const [dragX, setDragX] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const startXRef = useRef<number | null>(null)

  const filteredPool = useMemo(() => {
    const active = places.filter((p) => !vetoedIds.includes(p.id))
    return active.filter((p) => {
      if (styleFilter === 'all') return true
      if (styleFilter === 'mat') return p.temp === 'mat'
      if (styleFilter === 'nong') return p.temp === 'nong'
      return p.category === styleFilter
    })
  }, [places, vetoedIds, styleFilter])

  const resetGame = (pool: FoodPlace[] = filteredPool) => {
    const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, coupleMode ? 12 : 30)
    setDeck(shuffled)
    setDeckStickers(getShuffledStickerList(Math.max(shuffled.length, 14)))
    setCurrentIndex(0)
    setPhase('p1')
    setP1Likes([])
    setP2Likes([])
    setMatches([])
    setDragX(0)
  }

  useEffect(() => {
    resetGame(filteredPool)
  }, [filteredPool.length, styleFilter, coupleMode])

  const currentCard = deck[currentIndex]

  useEffect(() => {
    setDeck((prev) =>
      prev.map((card) => {
        const updated = places.find((p) => p.id === card.id)
        return updated && updated.address !== card.address
          ? { ...card, address: updated.address }
          : card
      })
    )
  }, [places])

  useEffect(() => {
    if (currentCard && needsExactAddressResolution(currentCard)) {
      onEnsureAddress(currentCard)
    }
  }, [currentCard?.id, currentCard?.address])

  const handleSwipe = (liked: boolean) => {
    if (!currentCard) return
    setDragX(0)

    if (!coupleMode) {
      if (liked) {
        onSelectResult(currentCard, 'swipe')
      }
      if (currentIndex + 1 >= deck.length) {
        setPhase('done')
      } else {
        setCurrentIndex((i) => i + 1)
      }
      return
    }

    if (phase === 'p1') {
      const nextP1 = liked ? [...p1Likes, currentCard.id] : p1Likes
      setP1Likes(nextP1)
      if (currentIndex + 1 >= deck.length) {
        setPhase('handoff')
        setCurrentIndex(0)
      } else {
        setCurrentIndex((i) => i + 1)
      }
    } else if (phase === 'p2') {
      const nextP2 = liked ? [...p2Likes, currentCard.id] : p2Likes
      setP2Likes(nextP2)

      const isInstantMatch = liked && p1Likes.includes(currentCard.id)
      const nextMatches = isInstantMatch ? [...matches, currentCard] : matches
      setMatches(nextMatches)

      if (isInstantMatch) {
        onSelectResult(currentCard, 'swipe')
      }

      if (currentIndex + 1 >= deck.length) {
        setPhase('done')
      } else {
        setCurrentIndex((i) => i + 1)
      }
    }
  }

  const handlePointerDown = (e: React.PointerEvent) => {
    startXRef.current = e.clientX
    setIsDragging(true)
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || startXRef.current === null) return
    setDragX(e.clientX - startXRef.current)
  }

  const handlePointerUp = () => {
    if (!isDragging) return
    setIsDragging(false)
    if (dragX > 85) {
      handleSwipe(true)
    } else if (dragX < -85) {
      handleSwipe(false)
    } else {
      setDragX(0)
    }
    startXRef.current = null
  }

  const p1LikedPlaces = deck.filter((p) => p1Likes.includes(p.id))

  return (
    <div className="space-y-3.5">
      {/* Mode Switcher */}
      <div className="glass-soft p-1.5 rounded-2xl grid grid-cols-2 gap-1.5">
        <button
          onClick={() => setCoupleMode(true)}
          className={`py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            coupleMode
              ? 'bg-gradient-to-r from-rose-500 to-purple-600 text-white shadow-md shadow-rose-500/25'
              : 'text-[#C9B9DB] hover:bg-white/8'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          2 Đứa Quẹt Match
        </button>
        <button
          onClick={() => setCoupleMode(false)}
          className={`py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            !coupleMode
              ? 'bg-gradient-to-r from-rose-500 to-purple-600 text-white shadow-md shadow-rose-500/25'
              : 'text-[#C9B9DB] hover:bg-white/8'
          }`}
        >
          <User className="w-3.5 h-3.5" />
          Quẹt Nhanh 1 Người
        </button>
      </div>

      {/* Food Style Filter Chips */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {STYLE_FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => setStyleFilter(f.id)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border backdrop-blur-xs transition cursor-pointer ${
              styleFilter === f.id
                ? 'bg-rose-500/30 text-rose-100 border-rose-400/65 shadow-xs'
                : 'bg-[#160D26]/42 text-[#DFCEF0] border-purple-300/18 hover:border-purple-300/40'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Turn indicator in Couple Mode with Cute Cat Sticker */}
      {coupleMode && (phase === 'p1' || phase === 'p2') && deck.length > 0 && (
        <div
          className={`px-3 py-2 rounded-2xl border backdrop-blur-md flex items-center justify-between text-xs font-bold ${
            phase === 'p1'
              ? 'bg-rose-500/18 border-rose-300/40 text-rose-100'
              : 'bg-purple-500/20 border-purple-300/40 text-purple-100'
          }`}
        >
          <span className="flex items-center gap-2">
            <img
              src={phase === 'p1' ? STICKERS.blush : STICKERS.hungry}
              alt="Sticker mèo dễ thương"
              className="w-7 h-7 rounded-xl object-cover border border-pink-200/70 bg-white shrink-0"
            />
            {phase === 'p1'
              ? 'Lượt 1: Bé quẹt bí mật trước nè~'
              : 'Lượt 2: Anh quẹt tìm món Match nha!'}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-black/35 text-[11px] text-white">
            {Math.min(currentIndex + 1, deck.length)}/{deck.length}
          </span>
        </div>
      )}

      {/* Handoff Screen */}
      {coupleMode && phase === 'handoff' ? (
        <div className="glass-panel rounded-3xl p-6 text-center space-y-4 animate-pop-in">
          <div className="w-24 h-24 rounded-3xl overflow-hidden bg-white border-2 border-pink-300/75 mx-auto mystic-glow animate-sticker-bob">
            <img
              src="/stickers/cat-couple.png"
              alt="Mèo cặp đôi ôm nhau"
              className="w-full h-full object-cover"
            />
          </div>
          <div>
            <h3 className="font-mystic text-2xl font-bold text-[#FFF1F2]">
              Bé đã chấm xong {p1Likes.length} quán rồi nè!
            </h3>
            <p className="text-xs text-[#DFCEF0] mt-1.5 leading-relaxed">
              Giờ đưa máy cho <b>Người Yêu (Lượt 2)</b> quẹt nha. Hễ quẹt trúng quán cả 2 cùng thích là chốt đơn đi ăn liền!
            </p>
          </div>
          <button
            onClick={() => {
              setPhase('p2')
              setCurrentIndex(0)
            }}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-rose-500 to-purple-600 hover:from-rose-400 hover:to-purple-500 text-white font-extrabold text-sm shadow-lg shadow-rose-500/30 transition cursor-pointer"
          >
            Sẵn sàng — Lượt 2 quẹt luôn! 💖
          </button>
        </div>
      ) : deck.length === 0 ? (
        <div className="glass-panel rounded-3xl p-6 text-center space-y-3">
          <div className="text-4xl">🌙</div>
          <p className="text-sm font-bold text-[#FAF5FF]">
            Không có quán nào thuộc kiểu món này ở quanh đây.
          </p>
          <button
            onClick={() => setStyleFilter('all')}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-rose-500 to-purple-600 text-white text-xs font-bold cursor-pointer"
          >
            Xem lại tất cả quán
          </button>
        </div>
      ) : phase === 'done' || !currentCard ? (
        <div className="glass-panel rounded-3xl p-5 text-center space-y-4 animate-pop-in">
          {coupleMode ? (
            matches.length > 0 ? (
              <>
                <div className="w-22 h-22 rounded-3xl overflow-hidden bg-white border-2 border-pink-300/80 mx-auto animate-sticker-bob shadow-lg">
                  <img
                    src={STICKERS.party}
                    alt="Mèo ăn mừng Match"
                    className="w-full h-full object-cover"
                  />
                </div>
                <h3 className="font-mystic text-2xl font-bold text-[#FFF1F2]">
                  2 đứa Match được {matches.length} quán!
                </h3>
                <div className="space-y-2 text-left">
                  {matches.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => onSelectResult(m, 'swipe')}
                      className="w-full p-3 rounded-2xl bg-white/6 border border-purple-300/20 hover:border-rose-400/60 flex items-center justify-between gap-2 transition cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-[#FAF5FF] truncate">
                          {m.emoji} {m.name}
                        </div>
                        <div className="text-xs text-[#B8A8C9] truncate">📍 {m.address}</div>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-500 text-white text-xs font-bold shrink-0">
                        Chốt
                      </span>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="w-20 h-20 rounded-3xl overflow-hidden bg-white border-2 border-pink-300/75 mx-auto animate-sticker-bob">
                  <img
                    src={STICKERS.pout}
                    alt="Mèo dỗi phồng má"
                    className="w-full h-full object-cover"
                  />
                </div>
                <h3 className="text-base font-extrabold text-[#FAF5FF]">
                  Ủa, 2 đứa chưa trùng khớp quán nào!
                </h3>
                <p className="text-xs text-[#B8A8C9]">
                  {p1LikedPlaces.length > 0
                    ? `Nhưng Nàng đã thả tim ${p1LikedPlaces.length} quán — chiều nàng bốc 1 lá bài từ đó nhé!`
                    : 'Cả 2 khó tính ghê! Trộn bộ quán mới hoặc sang Vòng Quay định mệnh thôi!'}
                </p>
                {p1LikedPlaces.length > 0 && (
                  <button
                    onClick={() => {
                      const pick = p1LikedPlaces[Math.floor(Math.random() * p1LikedPlaces.length)]
                      onSelectResult(pick, 'swipe')
                    }}
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-rose-500 to-purple-600 text-white font-extrabold text-sm cursor-pointer shadow-lg shadow-rose-500/25"
                  >
                    👑 Chiều Nàng — Chốt 1 quán nàng đã tim!
                  </button>
                )}
              </>
            )
          ) : (
            <>
              <div className="text-4xl">✨</div>
              <h3 className="text-base font-extrabold text-[#FAF5FF]">
                Đã lướt hết bộ lá bài quán khu này!
              </h3>
            </>
          )}

          <button
            onClick={() => resetGame(filteredPool)}
            className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-rose-200 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer border border-purple-300/15"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Trộn bộ quán mới quẹt lại
          </button>
        </div>
      ) : (
        /* Active Mystical Tarot-Style Swipe Card */
        <div className="space-y-3.5">
          <div className="relative h-[345px] sm:h-[380px] select-none touch-none">
            {deck[currentIndex + 1] && (
              <div className="absolute inset-x-3 top-3 bottom-0 bg-[#1B102C]/22 rounded-3xl border border-purple-300/15 scale-[0.96] opacity-70 pointer-events-none" />
            )}

            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{
                transform: `translateX(${dragX}px) rotate(${dragX * 0.045}deg)`,
                transition: isDragging ? 'none' : 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className="absolute inset-0 glass-panel rounded-3xl overflow-hidden flex flex-col cursor-grab active:cursor-grabbing mystic-glow"
            >
              {dragX > 35 && (
                <div className="absolute top-5 left-5 z-20 px-2.5 py-1.5 rounded-2xl border-2 border-emerald-400 text-emerald-200 font-black text-sm -rotate-12 bg-black/75 backdrop-blur-xs flex items-center gap-1.5">
                  <img src={STICKERS.party} alt="" className="w-7 h-7 rounded-lg bg-white" />
                  CHỐT NGAY!
                </div>
              )}
              {dragX < -35 && (
                <div className="absolute top-5 right-5 z-20 px-2.5 py-1.5 rounded-2xl border-2 border-rose-400 text-rose-200 font-black text-sm rotate-12 bg-black/75 backdrop-blur-xs flex items-center gap-1.5">
                  <img src={STICKERS.pout} alt="" className="w-7 h-7 rounded-lg bg-white" />
                  KHÔNG ĂN!
                </div>
              )}

              {/* Card Hero (live-adjustable transparency!) */}
              <div
                className="relative h-40 px-5 pt-4 pb-5 flex flex-col justify-between text-white overflow-hidden"
                style={{
                  background: `linear-gradient(135deg, rgba(16,9,28,var(--card-alpha)) 0%, color-mix(in srgb, ${currentCard.accentColor} calc(var(--card-alpha) * 100%), transparent) 100%)`,
                }}
              >
                <div className="flex items-center justify-between gap-2 relative z-10">
                  <span className="px-2.5 py-1 rounded-full bg-black/35 border border-white/20 backdrop-blur-xs text-[11px] font-bold">
                    {CATEGORY_META[currentCard.category].emoji}{' '}
                    {CATEGORY_META[currentCard.category].label}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-black/35 border border-white/20 backdrop-blur-xs text-[11px] font-bold">
                    {currentCard.temp === 'nong'
                      ? '🔥 Đồ nóng'
                      : currentCard.temp === 'mat'
                        ? '🧊 Mát / Lạnh'
                        : '✨ Dễ ăn'}
                  </span>
                </div>
                <div className="flex items-end justify-between gap-3 relative z-10">
                  <div className="flex items-end gap-2.5">
                    <div className="text-5xl drop-shadow-[0_6px_16px_rgba(0,0,0,0.65)] leading-none">
                      {currentCard.emoji}
                    </div>
                    <img
                      src={deckStickers[currentIndex] || STICKERS.loveEyes}
                      alt="Sticker mèo dễ thương"
                      className="w-14 h-14 rounded-2xl object-cover bg-white border-2 border-pink-200/90 shadow-lg animate-sticker-bob"
                    />
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {ratings[currentCard.id] && (
                      <span className="px-2 py-0.5 rounded-lg bg-amber-400/90 text-[#1A0D05] text-[10px] font-extrabold shadow-xs flex items-center gap-0.5">
                        <Star className="w-3 h-3 fill-[#1A0D05]" />
                        {ratings[currentCard.id].stars}.0 (2 đứa chấm)
                      </span>
                    )}
                    {currentCard.isStreetFood && (
                      <span className="px-2 py-0.5 rounded-lg bg-amber-400/90 text-[#1A0D05] text-[10px] font-extrabold shadow-xs">
                        🛵 Vỉa hè / Bình dân
                      </span>
                    )}
                    {typeof currentCard.distanceKm === 'number' && (
                      <span className="px-2.5 py-1 rounded-xl bg-black/45 border border-white/20 text-white text-xs font-extrabold backdrop-blur-xs">
                        📍 Cách {formatDistance(currentCard.distanceKm)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Card Body (live-adjustable translucent glass!) */}
              <div className="flex-1 p-5 flex flex-col justify-between glass-card-body">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-xl font-extrabold text-[#FAF5FF] leading-snug line-clamp-2 mystic-text-shadow">
                      {currentCard.name}
                    </h3>
                    <span className="px-2 py-0.5 rounded-lg bg-amber-400/20 border border-amber-300/35 text-amber-200 text-xs font-extrabold shrink-0">
                      {PRICE_META[currentCard.priceLevel].short}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-rose-200 mt-1 mystic-text-shadow">
                    {currentCard.dishType}
                  </p>

                  {/* Clickable Address -> Opens directly on Google Maps! */}
                  <a
                    href={buildGoogleMapsSearchUrl(currentCard)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                    title="Bấm để mở quán này trên Google Maps"
                    className="mt-3 flex items-center justify-between gap-2 text-xs text-[#F3E8FF] bg-black/28 hover:bg-rose-500/20 p-2.5 rounded-xl border border-purple-300/20 hover:border-rose-400/50 transition group"
                  >
                    <span className="flex items-start gap-1.5 min-w-0">
                      <MapPin className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                      <span className="line-clamp-2 leading-relaxed group-hover:underline">
                        {needsExactAddressResolution(currentCard)
                          ? 'Đang lấy số nhà & tên đường chính xác...'
                          : currentCard.address}
                      </span>
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 text-sky-300 shrink-0 opacity-80 group-hover:opacity-100" />
                  </a>
                </div>

                {/* Quick Review Links (ShopeeFood / GrabFood) + Menu + Delete */}
                <div className="flex items-center justify-between gap-1.5 pt-2">
                  <div className="flex items-center gap-1 min-w-0">
                    <a
                      href={buildShopeeFoodReviewUrl(currentCard)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                      className="px-2 py-1 rounded-lg bg-orange-500/20 border border-orange-400/40 text-orange-200 hover:bg-orange-500/30 text-[10px] font-extrabold flex items-center gap-0.5 whitespace-nowrap"
                      title="Xem số sao & đánh giá thật trên ShopeeFood"
                    >
                      ⭐ ShopeeFood
                    </a>
                    <a
                      href={buildGrabFoodReviewUrl(currentCard)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                      className="px-2 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/30 text-[10px] font-extrabold flex items-center gap-0.5 whitespace-nowrap"
                      title="Xem số sao & đánh giá thật trên GrabFood"
                    >
                      ⭐ GrabFood
                    </a>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation()
                        onOpenMenu(currentCard)
                      }}
                      className="px-2.5 py-1 rounded-lg bg-rose-500/25 border border-rose-400/40 text-rose-100 hover:bg-rose-500/35 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      <UtensilsCrossed className="w-3 h-3" />
                      Menu
                    </button>
                    <button
                      type="button"
                      title="Xóa quán này nếu sai địa chỉ hoặc đã đóng cửa"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation()
                        onDeletePlace(currentCard)
                      }}
                      className="p-1.5 rounded-lg bg-white/8 hover:bg-rose-500/30 border border-white/15 text-[#C4B4D6] hover:text-rose-200 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Swipe Action Buttons */}
          <div className="flex items-center justify-center gap-5 pt-1">
            <button
              onClick={() => handleSwipe(false)}
              className="w-15 h-15 rounded-full bg-[#1C102B]/90 border-2 border-rose-400/45 text-rose-400 hover:bg-rose-500/20 hover:scale-105 active:scale-95 shadow-lg shadow-black/40 flex items-center justify-center transition cursor-pointer"
              aria-label="Bỏ qua quán này"
            >
              <X className="w-7 h-7 stroke-[2.8]" />
            </button>

            <button
              onClick={() => onSelectResult(currentCard, 'swipe')}
              className="px-4 py-2.5 rounded-full bg-amber-400/15 border border-amber-300/40 text-amber-200 text-xs font-extrabold hover:bg-amber-400/25 flex items-center gap-1.5 transition cursor-pointer"
              title="Chốt luôn quán này không cần quẹt tiếp"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Chốt luôn!
            </button>

            <button
              onClick={() => handleSwipe(true)}
              className="w-15 h-15 rounded-full bg-gradient-to-br from-rose-500 to-purple-600 hover:from-rose-400 hover:to-purple-500 text-white hover:scale-105 active:scale-95 shadow-lg shadow-rose-500/35 flex items-center justify-center transition cursor-pointer"
              aria-label="Thích quán này"
            >
              {coupleMode ? (
                <Heart className="w-7 h-7 fill-white" />
              ) : (
                <Check className="w-7 h-7 stroke-[3]" />
              )}
            </button>
          </div>
          <p className="text-center text-[11px] text-[#A896C0]">
            Mẹo: Kéo lá bài sang phải để chọn, sang trái để bỏ qua 🌙
          </p>
        </div>
      )}
    </div>
  )
}
