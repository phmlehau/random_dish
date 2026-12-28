import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Plus, RotateCcw, Search, Shuffle, Sparkles, X } from 'lucide-react'
import { FoodPlace } from '../types'
import { getRandomStickerForCard, pickRandomSticker, STICKERS } from '../data/stickerPack'

interface LuckyWheelTabProps {
  places: FoodPlace[]
  vetoedIds: string[]
  areaShortName: string
  onSelectResult: (place: FoodPlace, mode: 'wheel') => void
}

// Rich mystic jewel-tone palette for the dark velvet wheel
const SLICE_COLORS = [
  '#BE123C',
  '#7E22CE',
  '#B45309',
  '#0F766E',
  '#4338CA',
  '#9D174D',
  '#6D28D9',
  '#C2410C',
  '#1D4ED8',
  '#9F1239',
]

type WheelFilter = 'all' | 'nuoc' | 'mat' | 'kho' | 'lau_nuong' | 'an_vat'
type WheelSizeMode = 'all' | 20 | 10

export const LuckyWheelTab: React.FC<LuckyWheelTabProps> = ({
  places,
  vetoedIds,
  areaShortName,
  onSelectResult,
}) => {
  const [filter, setFilter] = useState<WheelFilter>('all')
  const [sizeMode, setSizeMode] = useState<WheelSizeMode>('all')
  const [excludedIds, setExcludedIds] = useState<string[]>([])
  const [excludeSearch, setExcludeSearch] = useState('')
  const [customItems, setCustomItems] = useState<FoodPlace[]>([])
  const [customInput, setCustomInput] = useState('')
  const [rotation, setRotation] = useState(0)
  const [isSpinning, setIsSpinning] = useState(false)
  const [seedOffset, setSeedOffset] = useState(0)
  const [tickerPlace, setTickerPlace] = useState<FoodPlace | null>(null)
  const [spinSticker, setSpinSticker] = useState<string>(STICKERS.hungry)

  const tickerTimerRef = useRef<number | null>(null)

  const allMatchingCandidates = useMemo(() => {
    const base = places.filter((p) => !vetoedIds.includes(p.id))
    const filtered = base.filter((p) => {
      if (filter === 'all') return true
      if (filter === 'mat') return p.temp === 'mat'
      return p.category === filter
    })
    const rotated =
      filtered.length > 0
        ? [
            ...filtered.slice(seedOffset % filtered.length),
            ...filtered.slice(0, seedOffset % filtered.length),
          ]
        : []
    return [...customItems, ...rotated]
  }, [places, vetoedIds, filter, customItems, seedOffset])

  const candidates = useMemo(() => {
    if (sizeMode === 'all') return allMatchingCandidates
    return allMatchingCandidates.slice(0, sizeMode)
  }, [allMatchingCandidates, sizeMode])

  const activeSlices = useMemo(
    () => candidates.filter((c) => !excludedIds.includes(c.id)),
    [candidates, excludedIds]
  )

  useEffect(() => {
    setExcludedIds([])
  }, [filter, seedOffset, sizeMode])

  useEffect(() => {
    return () => {
      if (tickerTimerRef.current) window.clearTimeout(tickerTimerRef.current)
    }
  }, [])

  const handleToggleExclude = (id: string) => {
    if (isSpinning) return
    setExcludedIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : activeSlices.length > 2
          ? [...prev, id]
          : prev
    )
  }

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = customInput.trim()
    if (!trimmed) return
    const item: FoodPlace = {
      id: `custom-wheel-${Date.now()}`,
      name: trimmed,
      dishType: 'Món tự thêm vào vòng quay',
      category: 'kho',
      address: `Tìm quán "${trimmed}" tại ${areaShortName}`,
      area: areaShortName,
      priceLevel: 2,
      temp: 'ca_hai',
      hunger: 'vua',
      vibeTags: ['Tự thêm'],
      emoji: '🔮',
      accentColor: '#9333EA',
      source: 'curated',
    }
    setCustomItems((prev) => [item, ...prev])
    setCustomInput('')
  }

  const visualSlices = useMemo(() => {
    if (activeSlices.length <= 36) return activeSlices
    const step = activeSlices.length / 36
    return Array.from({ length: 36 }, (_, i) => activeSlices[Math.floor(i * step)])
  }, [activeSlices])

  const handleSpin = () => {
    if (isSpinning || activeSlices.length < 2) return
    setIsSpinning(true)

    const winnerIdx = Math.floor(Math.random() * activeSlices.length)
    const winner = activeSlices[winnerIdx]

    const visualCount = visualSlices.length
    const sliceDeg = 360 / visualCount
    const visualWinnerIdx =
      activeSlices.length <= 36
        ? winnerIdx
        : Math.min(visualCount - 1, Math.floor((winnerIdx / activeSlices.length) * visualCount))

    const targetMod = (360 - (visualWinnerIdx * sliceDeg + sliceDeg / 2) + 360) % 360
    const currentMod = ((rotation % 360) + 360) % 360
    const delta = (targetMod - currentMod + 360) % 360
    const extraSpins = 6 * 360
    const nextRotation = rotation + extraSpins + delta

    setRotation(nextRotation)

    const startTime = Date.now()
    const duration = 3900

    const tick = () => {
      const elapsed = Date.now() - startTime
      const progress = Math.min(1, elapsed / duration)

      if (progress >= 1) {
        setTickerPlace(winner)
        setIsSpinning(false)
        onSelectResult(winner, 'wheel')
        return
      }

      const randomPlace = activeSlices[Math.floor(Math.random() * activeSlices.length)]
      setTickerPlace(progress > 0.94 ? winner : randomPlace)
      setSpinSticker(pickRandomSticker())

      const nextDelay = Math.round(45 + Math.pow(progress, 2.4) * 260)
      tickerTimerRef.current = window.setTimeout(tick, nextDelay)
    }

    tick()
  }

  const radius = 138
  const center = 150
  const showTextOnWheel = visualSlices.length <= 16

  const visibleExcludeList = useMemo(() => {
    const q = excludeSearch.trim().toLowerCase()
    if (!q) return candidates
    return candidates.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.dishType.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q)
    )
  }, [candidates, excludeSearch])

  return (
    <div className="space-y-4">
      {/* Quick style filters */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {(
          [
            ['all', '✨ Tất cả'],
            ['nuoc', '🍜 Đồ nước'],
            ['mat', '🧊 Mát / Lạnh'],
            ['kho', '🍛 Đồ khô'],
            ['lau_nuong', '🍲 Lẩu / Nướng'],
            ['an_vat', '🥟 Ăn vặt'],
          ] as [WheelFilter, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setFilter(id)}
            disabled={isSpinning}
            className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition cursor-pointer ${
              filter === id
                ? 'bg-rose-500/25 text-rose-200 border-rose-400/60'
                : 'bg-[#1A102B]/70 text-[#C4B4D6] border-purple-300/15'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Wheel Size Switcher */}
      <div className="glass-soft p-1.5 rounded-2xl grid grid-cols-3 gap-1">
        <button
          onClick={() => setSizeMode('all')}
          disabled={isSpinning}
          className={`py-2 px-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
            sizeMode === 'all'
              ? 'bg-gradient-to-r from-rose-500 to-purple-600 text-white shadow-sm'
              : 'text-[#C4B4D6] hover:bg-white/8'
          }`}
        >
          🔮 Tất cả ({allMatchingCandidates.length})
        </button>
        <button
          onClick={() => setSizeMode(20)}
          disabled={isSpinning}
          className={`py-2 px-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
            sizeMode === 20
              ? 'bg-gradient-to-r from-rose-500 to-purple-600 text-white shadow-sm'
              : 'text-[#C4B4D6] hover:bg-white/8'
          }`}
        >
          20 quán
        </button>
        <button
          onClick={() => setSizeMode(10)}
          disabled={isSpinning}
          className={`py-2 px-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
            sizeMode === 10
              ? 'bg-gradient-to-r from-rose-500 to-purple-600 text-white shadow-sm'
              : 'text-[#C4B4D6] hover:bg-white/8'
          }`}
        >
          10 quán
        </button>
      </div>

      {/* Wheel Container */}
      <div className="glass-panel rounded-3xl p-4 flex flex-col items-center">
        {/* Live Ticker Bar with Diverse Cat Mascot */}
        <div className="w-full mb-3 px-3 py-2 rounded-2xl bg-black/25 border border-purple-300/20 min-h-[58px] flex items-center gap-2.5">
          <img
            src={
              isSpinning
                ? spinSticker
                : tickerPlace
                  ? getRandomStickerForCard(tickerPlace.id)
                  : STICKERS.hungry
            }
            alt="Mèo cổ vũ vòng quay"
            className={`w-12 h-12 rounded-2xl object-cover bg-white border-2 border-pink-300/75 shrink-0 ${
              isSpinning ? 'animate-bounce' : 'animate-sticker-bob'
            }`}
          />
          <div className="min-w-0 flex-1 text-left">
            {tickerPlace ? (
              <>
                <div className="text-sm font-extrabold text-[#FFF1F2] truncate">
                  {tickerPlace.emoji} {tickerPlace.name}
                </div>
                <div className="text-[11px] text-[#DFCEF0] truncate">
                  📍 {tickerPlace.address}
                </div>
              </>
            ) : (
              <div className="text-xs font-bold text-[#E9D5FF] leading-snug">
                Vòng xoay đang sẵn sàng quay trong{' '}
                <span className="text-rose-300 font-extrabold">{activeSlices.length} quán</span> có địa chỉ rõ ràng nè~ 🐾
              </div>
            )}
          </div>
        </div>

        <div className="relative flex items-center justify-center my-1">
          {/* Glowing Pointer */}
          <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 drop-shadow-[0_0_12px_rgba(244,63,94,0.85)]">
            <svg width="28" height="32" viewBox="0 0 28 32">
              <path
                d="M14 30 L2 6 Q14 0 26 6 Z"
                fill="#F43F5E"
                stroke="#FDE68A"
                strokeWidth="2"
              />
            </svg>
          </div>

          {visualSlices.length >= 2 ? (
            <div
              className="w-[288px] h-[288px] rounded-full border-4 border-purple-300/35 mystic-glow overflow-hidden"
              style={{
                transform: `rotate(${rotation}deg)`,
                transition: isSpinning
                  ? 'transform 3.95s cubic-bezier(0.14, 0.86, 0.16, 1)'
                  : 'none',
              }}
            >
              <svg viewBox="0 0 300 300" className="w-full h-full">
                {visualSlices.map((slice, idx) => {
                  const total = visualSlices.length
                  const angle = 360 / total
                  const startAngle = idx * angle - 90
                  const endAngle = (idx + 1) * angle - 90
                  const startRad = (startAngle * Math.PI) / 180
                  const endRad = (endAngle * Math.PI) / 180

                  const x1 = center + radius * Math.cos(startRad)
                  const y1 = center + radius * Math.sin(startRad)
                  const x2 = center + radius * Math.cos(endRad)
                  const y2 = center + radius * Math.sin(endRad)
                  const largeArc = angle > 180 ? 1 : 0

                  const pathData = `M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`
                  const midAngle = startAngle + angle / 2
                  const shortLabel =
                    slice.name.length > 13 ? slice.name.slice(0, 12) + '…' : slice.name

                  return (
                    <g key={`${slice.id}-${idx}`}>
                      <path
                        d={pathData}
                        fill={SLICE_COLORS[idx % SLICE_COLORS.length]}
                        stroke="rgba(255,255,255,0.22)"
                        strokeWidth={total > 20 ? '1' : '1.8'}
                      />
                      <g transform={`rotate(${midAngle}, ${center}, ${center})`}>
                        {showTextOnWheel ? (
                          <text
                            x={center + radius * 0.62}
                            y={center + 3.5}
                            fill="#FFF7ED"
                            fontSize={total > 12 ? '8.5' : total > 8 ? '10' : '11.5'}
                            fontWeight="800"
                            textAnchor="middle"
                            style={{ textShadow: '0 1px 3px rgba(0,0,0,0.6)' }}
                          >
                            {slice.emoji} {shortLabel}
                          </text>
                        ) : (
                          <text
                            x={center + radius * 0.8}
                            y={center + 4}
                            fontSize={total > 26 ? '11' : '13'}
                            textAnchor="middle"
                          >
                            {slice.emoji}
                          </text>
                        )}
                      </g>
                    </g>
                  )
                })}
                {/* Center Mystical Hub */}
                <circle
                  cx={center}
                  cy={center}
                  r="29"
                  fill="#12091E"
                  stroke="#FDE68A"
                  strokeWidth="2.5"
                />
                <text
                  x={center}
                  y={center - 1}
                  textAnchor="middle"
                  fontSize="13"
                  fontWeight="900"
                  fill="#FDA4AF"
                >
                  {activeSlices.length}
                </text>
                <text
                  x={center}
                  y={center + 11}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="800"
                  fill="#FDE68A"
                >
                  QUÁN
                </text>
              </svg>
            </div>
          ) : (
            <div className="w-[260px] h-[260px] rounded-full bg-white/5 border-2 border-dashed border-purple-300/25 flex flex-col items-center justify-center text-center p-6">
              <span className="text-3xl mb-2">🔮</span>
              <span className="text-xs font-bold text-[#C4B4D6]">
                Cần ít nhất 2 quán để quay. Thử chọn "Tất cả" hoặc thêm món bên dưới!
              </span>
            </div>
          )}
        </div>

        {/* Spin Buttons */}
        <div className="w-full flex gap-2 mt-4">
          <button
            onClick={handleSpin}
            disabled={isSpinning || activeSlices.length < 2}
            className="flex-1 py-3.5 px-4 rounded-2xl bg-gradient-to-r from-rose-500 via-fuchsia-600 to-purple-600 hover:from-rose-400 hover:to-purple-500 text-white font-extrabold text-sm shadow-lg shadow-rose-500/30 flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            {isSpinning
              ? `Đang triệu hồi trong ${activeSlices.length} quán...`
              : `Quay Định Mệnh (${activeSlices.length} quán)!`}
          </button>
          {sizeMode !== 'all' && (
            <button
              onClick={() => setSeedOffset((s) => s + Number(sizeMode))}
              disabled={isSpinning}
              title="Đổi nhóm quán khác trong khu vực"
              className="px-3.5 py-3.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-purple-300/20 text-rose-200 font-bold text-xs flex items-center gap-1 transition cursor-pointer"
            >
              <Shuffle className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Exclusion Mode */}
      <div className="glass-panel rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-extrabold text-[#FAF5FF] uppercase tracking-wide">
              🚫 Chế độ Loại Trừ (“Gì cũng được, trừ...”)
            </h3>
            <p className="text-[11px] text-[#B8A8C9] mt-0.5">
              Đang quay <b className="text-rose-300">{activeSlices.length}/{candidates.length}</b> quán · Chạm để gạch bỏ
            </p>
          </div>
          {excludedIds.length > 0 && (
            <button
              onClick={() => setExcludedIds([])}
              className="text-[11px] font-bold text-rose-300 flex items-center gap-1 cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              Khôi phục ({excludedIds.length})
            </button>
          )}
        </div>

        {candidates.length > 10 && (
          <div className="relative">
            <input
              type="text"
              value={excludeSearch}
              onChange={(e) => setExcludeSearch(e.target.value)}
              placeholder="Tìm tên quán / món để gạch bỏ nhanh (VD: phở, ốc, trà sữa)..."
              className="w-full pl-8 pr-3 py-2 text-xs bg-black/35 border border-purple-300/20 rounded-xl text-[#FAF5FF] placeholder:text-[#8E7CA8] focus:outline-none focus:border-rose-400"
            />
            <Search className="w-3.5 h-3.5 text-[#9B8AB5] absolute left-2.5 top-1/2 -translate-y-1/2" />
          </div>
        )}

        <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto pr-1">
          {visibleExcludeList.map((item) => {
            const excluded = excludedIds.includes(item.id)
            return (
              <button
                key={item.id}
                onClick={() => handleToggleExclude(item.id)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition cursor-pointer ${
                  excluded
                    ? 'bg-white/4 text-[#6B5C82] border-white/8 line-through'
                    : 'bg-[#221436]/80 text-[#F3E8FF] border-purple-300/20 hover:border-rose-400/50'
                }`}
              >
                <span>{item.emoji}</span>
                <span className="max-w-[155px] truncate">{item.name}</span>
                <X className={`w-3 h-3 ${excluded ? 'text-[#6B5C82]' : 'text-rose-400'}`} />
              </button>
            )
          })}
        </div>

        <form onSubmit={handleAddCustom} className="flex gap-2 pt-1">
          <input
            type="text"
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            placeholder="Thêm nhanh quán / món khác vào vòng quay..."
            className="flex-1 px-3 py-2 text-xs bg-black/35 border border-purple-300/20 rounded-xl text-[#FAF5FF] placeholder:text-[#8E7CA8] focus:outline-none focus:border-rose-400"
          />
          <button
            type="submit"
            className="px-3 py-2 rounded-xl bg-rose-500/25 border border-rose-400/40 text-rose-200 text-xs font-bold flex items-center gap-1 hover:bg-rose-500/35 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Thêm
          </button>
        </form>
      </div>
    </div>
  )
}
