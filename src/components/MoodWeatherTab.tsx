import React, { useMemo, useState } from 'react'
import { CloudRain, ExternalLink, Flame, MapPin, Snowflake, Sparkles, Sun, UtensilsCrossed, Wind } from 'lucide-react'
import { FoodCategory, FoodPlace, HungerLevel, PriceLevel, TempType } from '../types'
import { LiveWeather, WEATHER_PRESETS, WeatherCondition } from '../services/weatherService'
import { buildGoogleMapsSearchUrl } from '../services/mapService'
import { getRandomStickerForCard, getStickerForWeather } from '../data/stickerPack'

interface MoodWeatherTabProps {
  places: FoodPlace[]
  vetoedIds: string[]
  weather: LiveWeather
  areaShortName: string
  onOverrideWeather: (cond: WeatherCondition) => void
  onSelectResult: (place: FoodPlace, mode: 'mood') => void
  onOpenMenu: (place: FoodPlace) => void
}

const FOOD_FORM_OPTIONS: { id: FoodCategory; label: string; emoji: string; desc: string }[] = [
  { id: 'nuoc', label: 'Đồ nước', emoji: '🍜', desc: 'Phở, bún, hủ tiếu, mì' },
  { id: 'kho', label: 'Đồ khô / Cơm', emoji: '🍛', desc: 'Cơm tấm, bún đậu, cuốn' },
  { id: 'lau_nuong', label: 'Lẩu & Nướng', emoji: '🍲', desc: 'Xì xụp, BBQ tụ tập' },
  { id: 'han_nhat', label: 'Hàn - Nhật - Á', emoji: '🍣', desc: 'Sushi, ramen, tokbokki' },
  { id: 'an_vat', label: 'Ăn vặt & Ốc', emoji: '🐚', desc: 'Ốc, bánh tráng, chè, kem' },
  { id: 'au', label: 'Đồ Âu / Nhanh', emoji: '🍕', desc: 'Pizza, pasta, gà rán' },
  { id: 'cafe', label: 'Trà sữa / Cafe', emoji: '🧋', desc: 'Uống mát, bánh ngọt' },
]

export const MoodWeatherTab: React.FC<MoodWeatherTabProps> = ({
  places,
  vetoedIds,
  weather,
  areaShortName,
  onOverrideWeather,
  onSelectResult,
  onOpenMenu,
}) => {
  const [tempPref, setTempPref] = useState<'auto' | TempType>('auto')
  const [selectedForms, setSelectedForms] = useState<FoodCategory[]>([])
  const [hunger, setHunger] = useState<'any' | HungerLevel>('any')
  const [budget, setBudget] = useState<'any' | PriceLevel>('any')

  const toggleForm = (cat: FoodCategory) => {
    setSelectedForms((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    )
  }

  const rankedPlaces = useMemo(() => {
    const active = places.filter((p) => !vetoedIds.includes(p.id))
    const effectiveTemp = tempPref === 'auto' ? weather.recommendedTemp : tempPref

    return active
      .map((place) => {
        let score = 50
        const reasons: string[] = []

        if (effectiveTemp === 'ca_hai' || place.temp === effectiveTemp || place.temp === 'ca_hai') {
          score += 20
          if (place.temp === 'nong' && (weather.condition === 'rainy' || weather.condition === 'cool')) {
            reasons.push('Ấm bụng hợp thời tiết')
          } else if (place.temp === 'mat' && weather.condition === 'sunny_hot') {
            reasons.push('Mát lạnh giải nhiệt')
          }
        } else {
          score -= 12
        }

        if (weather.recommendedCategories.includes(place.category)) {
          score += 12
        }

        if (selectedForms.length > 0) {
          if (selectedForms.includes(place.category)) {
            score += 32
            reasons.push('Đúng dạng món đang thèm')
          } else {
            score -= 25
          }
        }

        if (hunger !== 'any') {
          if (place.hunger === hunger) {
            score += 15
            reasons.push('Vừa đúng độ đói')
          } else {
            score -= 5
          }
        }

        if (budget !== 'any') {
          if (place.priceLevel === budget) {
            score += 15
            reasons.push('Hợp ngân sách')
          } else if (place.priceLevel < budget) {
            score += 6
          } else {
            score -= 14
          }
        }

        if (typeof place.distanceKm === 'number' && place.distanceKm <= 1.5) {
          score += 6
          reasons.push(`Chỉ cách ${place.distanceKm} km`)
        }

        const pct = Math.max(45, Math.min(99, Math.round(score)))
        return { place, score, pct, reasons }
      })
      .sort((a, b) => b.score - a.score)
  }, [places, vetoedIds, weather, tempPref, selectedForms, hunger, budget])

  const handleSmartPick = () => {
    if (rankedPlaces.length === 0) return
    const topSlice = rankedPlaces.slice(0, Math.min(3, rankedPlaces.length))
    const chosen = topSlice[Math.floor(Math.random() * topSlice.length)]
    onSelectResult(chosen.place, 'mood')
  }

  return (
    <div className="space-y-4">
      {/* 1. Live Weather Card with Cute Cat Sticker */}
      <div className="glass-panel rounded-3xl p-4 space-y-3 bg-gradient-to-br from-purple-900/30 via-[#160D26]/45 to-rose-950/35">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
              <span>1. Thời tiết tại {areaShortName}</span>
              {weather.isLive && (
                <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[9px] font-bold">
                  LIVE
                </span>
              )}
            </div>
            <div className="text-base font-extrabold text-[#FAF5FF] mt-0.5 flex items-center gap-1.5">
              <span>{weather.emoji}</span>
              <span>
                {weather.temperature}°C · {weather.label}
              </span>
            </div>
          </div>
          <img
            src={getStickerForWeather(weather.condition)}
            alt="Mèo theo thời tiết"
            className="w-14 h-14 rounded-2xl object-cover bg-white border-2 border-pink-300/80 shadow-md shrink-0 animate-sticker-bob"
          />
        </div>

        <p className="text-xs text-[#DFCEF0] leading-relaxed bg-black/30 rounded-xl px-3 py-2 border border-purple-300/15">
          🔮 {weather.foodSuggestion}
        </p>

        <div className="grid grid-cols-4 gap-1.5">
          {(
            [
              ['sunny_hot', 'Nắng nóng', Sun],
              ['rainy', 'Trời mưa', CloudRain],
              ['cool', 'Se lạnh', Wind],
              ['mild', 'Trời đẹp', Sparkles],
            ] as [WeatherCondition, string, React.FC<{ className?: string }>][]
          ).map(([cond, label, Icon]) => {
            const active = weather.condition === cond
            return (
              <button
                key={cond}
                onClick={() => onOverrideWeather(cond)}
                className={`py-2 px-1.5 rounded-xl text-[11px] font-bold flex flex-col items-center gap-1 border transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-b from-rose-500 to-purple-600 text-white border-rose-300/50 shadow-sm'
                    : 'bg-black/30 text-[#C4B4D6] border-purple-300/15 hover:border-rose-400/40'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* 2. Food Temperature & Form */}
      <div className="glass-panel rounded-3xl p-4 space-y-4">
        <div className="space-y-2">
          <div className="text-xs font-extrabold text-[#FAF5FF]">
            2. Muốn ăn đồ Nóng hay Mát / Lạnh?
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => setTempPref(tempPref === 'nong' ? 'auto' : 'nong')}
              className={`py-2.5 px-2 rounded-2xl border text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                tempPref === 'nong'
                  ? 'bg-gradient-to-r from-orange-500 to-rose-500 text-white border-orange-300/50 shadow-sm'
                  : 'bg-black/30 text-[#D1C1E3] border-purple-300/15'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              Đồ nóng
            </button>
            <button
              onClick={() => setTempPref(tempPref === 'mat' ? 'auto' : 'mat')}
              className={`py-2.5 px-2 rounded-2xl border text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                tempPref === 'mat'
                  ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white border-sky-300/50 shadow-sm'
                  : 'bg-black/30 text-[#D1C1E3] border-purple-300/15'
              }`}
            >
              <Snowflake className="w-3.5 h-3.5" />
              Mát / Lạnh
            </button>
            <button
              onClick={() => setTempPref('auto')}
              className={`py-2.5 px-2 rounded-2xl border text-xs font-bold flex items-center justify-center gap-1 transition cursor-pointer ${
                tempPref === 'auto'
                  ? 'bg-purple-500/30 text-purple-100 border-purple-300/50'
                  : 'bg-black/30 text-[#D1C1E3] border-purple-300/15'
              }`}
            >
              {WEATHER_PRESETS[weather.condition].emoji} Theo trời
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-[#FAF5FF]">
              3. Dạng đồ ăn đang thèm (chọn nhiều được)
            </span>
            {selectedForms.length > 0 && (
              <button
                onClick={() => setSelectedForms([])}
                className="text-[11px] font-bold text-rose-300 cursor-pointer"
              >
                Bỏ chọn
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {FOOD_FORM_OPTIONS.map((opt) => {
              const active = selectedForms.includes(opt.id)
              return (
                <button
                  key={opt.id}
                  onClick={() => toggleForm(opt.id)}
                  className={`p-2.5 rounded-2xl border text-left transition cursor-pointer flex items-center gap-2.5 ${
                    active
                      ? 'bg-rose-500/20 border-rose-400/60 shadow-sm'
                      : 'bg-black/28 border-purple-300/15 hover:border-purple-300/35'
                  }`}
                >
                  <span className="text-2xl shrink-0">{opt.emoji}</span>
                  <div className="min-w-0">
                    <div
                      className={`text-xs font-extrabold truncate ${
                        active ? 'text-rose-200' : 'text-[#FAF5FF]'
                      }`}
                    >
                      {opt.label}
                    </div>
                    <div className="text-[10px] text-[#B8A8C9] truncate">{opt.desc}</div>
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="space-y-1.5">
            <div className="text-xs font-extrabold text-[#FAF5FF]">4. Độ đói hiện tại</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['nhe', '😋 Nhẹ'],
                  ['vua', '🍽️ Vừa'],
                  ['no_cang', '🦖 Đói lắm'],
                ] as [HungerLevel, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setHunger(hunger === id ? 'any' : id)}
                  className={`py-2 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                    hunger === id
                      ? 'bg-rose-500/30 text-rose-100 border-rose-400/60'
                      : 'bg-black/30 text-[#C4B4D6] border-purple-300/15'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-extrabold text-[#FAF5FF]">5. Ngân sách / người</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  [1, '💵 <65k'],
                  [2, '💳 70-160k'],
                  [3, '✨ Sang xịn'],
                ] as [PriceLevel, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setBudget(budget === id ? 'any' : id)}
                  className={`py-2 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                    budget === id
                      ? 'bg-rose-500/30 text-rose-100 border-rose-400/60'
                      : 'bg-black/30 text-[#C4B4D6] border-purple-300/15'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          onClick={handleSmartPick}
          disabled={rankedPlaces.length === 0}
          className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-rose-500 via-fuchsia-600 to-purple-600 hover:from-rose-400 hover:to-purple-500 text-white font-extrabold text-sm shadow-lg shadow-rose-500/30 flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
        >
          <Sparkles className="w-4 h-4" />
          Chốt 1 Quán Chuẩn Gu + Thời Tiết Ngay!
        </button>
      </div>

      {/* Top 3 Recommendations Preview */}
      {rankedPlaces.length > 0 && (
        <div className="glass-panel rounded-3xl p-4 space-y-2.5">
          <h3 className="text-xs font-extrabold text-[#FAF5FF] uppercase tracking-wide">
            🏆 Top 3 quán hợp gu nhất quanh {areaShortName}
          </h3>
          <div className="space-y-2">
            {rankedPlaces.slice(0, 3).map(({ place, pct, reasons }, idx) => (
              <button
                key={place.id}
                onClick={() => onSelectResult(place, 'mood')}
                className="w-full text-left p-3 rounded-2xl bg-black/30 hover:bg-rose-500/15 border border-purple-300/15 hover:border-rose-400/45 transition flex items-start gap-3 cursor-pointer"
              >
                <div className="w-12 h-12 rounded-2xl overflow-hidden bg-white border-2 border-pink-200/75 flex items-center justify-center shrink-0 shadow-xs">
                  <img
                    src={getRandomStickerForCard(place.id, idx + 1)}
                    alt="Sticker mèo"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-extrabold text-[#FAF5FF] truncate">
                      #{idx + 1} {place.name}
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 text-[10px] font-extrabold shrink-0">
                      {pct}% hợp
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-rose-300 truncate">
                    {place.dishType}
                  </div>
                  <a
                    href={buildGoogleMapsSearchUrl(place)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="text-[11px] text-[#D8C5EC] hover:text-sky-300 hover:underline flex items-center gap-1 mt-1 truncate"
                  >
                    <MapPin className="w-3 h-3 text-rose-400 shrink-0" />
                    <span className="truncate">{place.address}</span>
                    <ExternalLink className="w-2.5 h-2.5 text-sky-300 shrink-0" />
                  </a>
                  <div className="flex items-center justify-between gap-2 mt-1.5">
                    <div className="flex flex-wrap gap-1">
                      {reasons.slice(0, 2).map((r, i) => (
                        <span
                          key={i}
                          className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-purple-500/15 border border-purple-300/15 text-[#D8C5EC]"
                        >
                          ✓ {r}
                        </span>
                      ))}
                    </div>
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation()
                        onOpenMenu(place)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.stopPropagation()
                          onOpenMenu(place)
                        }
                      }}
                      className="px-2 py-0.5 rounded-lg bg-rose-500/20 border border-rose-400/35 text-rose-200 text-[10px] font-extrabold flex items-center gap-1 shrink-0 hover:bg-rose-500/30"
                    >
                      <UtensilsCrossed className="w-3 h-3" />
                      Menu
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
